import "./compat.mjs";
import { normalize } from "./core.mjs";
import * as pdf from "./vendor/build/pdf.mjs";
pdf.GlobalWorkerOptions.workerSrc = new URL(
  "./pdfworker.mjs",
  import.meta.url,
).href;
export async function openPDF(bytes, name, progress = () => {}) {
  const task = pdf.getDocument({
    data: bytes.slice(),
    isEvalSupported: false,
    useWasm: false,
    disableFontFace: false,
    standardFontDataUrl:
      typeof window === "undefined"
        ? new URL("./vendor/standard_fonts/", import.meta.url).pathname
        : new URL("./vendor/standard_fonts/", import.meta.url).href,
  });
  try {
    const doc = await task.promise;
    if ((await doc.getMetadata()).info?.EncryptFilterName)
      throw Error("Encrypted PDF");
    const labels = await doc.getPageLabels(),
      pages = [],
      bad = [];
    for (let i = 1; i <= doc.numPages; i++) {
      progress(name + " · " + i + " / " + doc.numPages);
      const p = await doc.getPage(i),
        lines = (await p.getTextContent()).items
          .filter((it) => it.str?.trim())
          .map(({ str, transform, width, height }) => ({
            str,
            transform,
            width,
            height,
          }));
      const text = normalize(lines.map((l) => l.str).join(" "));
      if (!/[\p{L}\p{N}]/u.test(text)) bad.push(i);
      const heading = lines
        .filter((l) => l.str.trim().length >= 3)
        .sort((a, b) => b.height - a.height)[0];
      pages.push({
        i,
        label: labels?.[i - 1] || "",
        text,
        lines,
        title: heading?.str.trim().slice(0, 90) || "Untitled page",
      });
      p.cleanup();
    }
    if (bad.length)
      throw Error(
        "No searchable text on PDF page(s) " +
          bad.slice(0, 20).join(", ") +
          (bad.length > 20 ? " and others" : "") +
          ". Scanned or blank pages require a searchable replacement.",
      );
    return { doc, pages, name, bytes };
  } catch (e) {
    await task.destroy().catch(() => {});
    throw Error(
      name +
        " — " +
        (/password|encrypt/i.test(e.message)
          ? "Encrypted or password-protected PDFs cannot be processed."
          : e.message),
    );
  }
}
function shingles(s) {
  const t = s.toLowerCase().match(/[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu) || [];
  return new Set(t.slice(2).map((_, i) => t.slice(i, i + 3).join(" ")));
}
export function compare(a, b) {
  const index = new Map(),
    exact = new Map(),
    B = b.map((p) => shingles(p.text));
  const add = (map, key, i) => {
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(i);
  };
  B.forEach((set, i) => {
    add(exact, b[i].text, i);
    for (const t of set) add(index, t, i);
  });
  const weight = (t) => 1 / (index.get(t)?.length || 1);
  const total = (set) => Array.from(set).reduce((n, t) => n + weight(t), 0);
  const totals = B.map(total);
  const rows = a.map((p, k) => {
    let hits =
      exact.get(p.text)?.map((j) => ({ j, score: 1, exact: true })) || [];
    if (!hits.length) {
      const S = shingles(p.text),
        w = total(S),
        counts = new Map();
      for (const t of S)
        for (const j of index.get(t) || [])
          counts.set(j, (counts.get(j) || 0) + weight(t));
      hits = Array.from(counts, ([j, c]) => ({
        j,
        score: (2 * c) / (w + totals[j]),
      }))
        .filter((h) => h.score >= 0.47)
        .sort((x, y) => y.score - x.score);
    }
    const best = hits[0],
      ambiguous =
        best && (hits[1]?.score >= best.score - 0.08 || best.score < 0.63);
    return {
      k,
      hits: hits.filter((h) => h.score >= best.score - 0.08),
      j: ambiguous ? null : (best?.j ?? null),
      status: !best
        ? "Missing"
        : ambiguous
          ? "Ambiguous"
          : !best.exact
            ? "Changed"
            : k === best.j
              ? "Unchanged"
              : "Moved",
      note: "",
      confirmed: false,
    };
  });
  const used = new Set(),
    conflict = new Set();
  for (const r of rows)
    if (r.j != null) {
      if (used.has(r.j)) conflict.add(r.j);
      used.add(r.j);
    }
  for (const r of rows)
    if (conflict.has(r.j)) {
      r.status = "Ambiguous";
      r.j = null;
    }
  return rows;
}
export function references(input, pages, mode = "physical", brief = false) {
  const refs = new Set(),
    errors = [];
  const list = brief
    ? [
        ...input.matchAll(
          /\b(?:pp?\.?|pages?)\s*(\d+(?:\s*[-–]\s*\d+)?(?:\s*[,;]\s*\d+(?:\s*[-–]\s*\d+)?)*)/gi,
        ),
      ]
        .map((m) => m[1])
        .join(",")
    : input;
  for (const token of list
    .split(/[,;\n]/)
    .map((t) => t.trim())
    .filter(Boolean)) {
    if (mode === "label") {
      const matches = pages.filter((p) => p.label === token);
      if (matches.length === 1) refs.add(matches[0].i - 1);
      else errors.push(token);
    } else {
      const m = /^(\d+)(?:\s*[-–]\s*(\d+))?$/.exec(token);
      if (
        !m ||
        +m[1] < 1 ||
        +(m[2] ?? m[1]) > pages.length ||
        +(m[2] ?? m[1]) < +m[1]
      )
        errors.push(token);
      else for (let i = +m[1]; i <= +(m[2] ?? m[1]); i++) refs.add(i - 1);
    }
  }
  return { refs: [...refs].sort((a, b) => a - b), errors };
}
export function shared(p, q) {
  if (!q) return [];
  const other = new Set(q.lines.map((l) => normalize(l.str)));
  const lines = p.lines.filter(
    (l) => l.str.length >= 18 && other.has(normalize(l.str)),
  );
  const body = lines.filter((l) => l.transform[5] > 0 && l.height >= 11);
  const pool = body.length >= 2 ? body : lines;
  if (!pool.length) return [];
  // Focus on a central group of matching lines, leaving the surrounding text clear.
  const mid = Math.floor(pool.length * 0.48);
  let start = mid;
  while (
    start > 0 &&
    mid - start < 2 &&
    Math.abs(pool[start - 1].transform[5] - pool[start].transform[5]) <
      pool[start].height * 1.7
  )
    start--;
  return pool
    .slice(start, start + 3)
    .filter(
      (l) =>
        Math.abs(l.transform[5] - pool[start].transform[5]) < l.height * 3.4,
    );
}
export async function render(bundle, index, canvas, width, other, show) {
  const p = await bundle.doc.getPage(index + 1);
  const scale = width / p.getViewport({ scale: 1 }).width,
    viewport = p.getViewport({ scale });
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  const ctx = canvas.getContext("2d");
  await p.render({ canvas, canvasContext: ctx, viewport }).promise;
  if (!show) return;
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = "#ffe388a8";
  for (const l of shared(bundle.pages[index], other)) {
    const [a, b, , , x, y] = pdf.Util.transform(
      viewport.transform,
      l.transform,
    );
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(b, a));
    ctx.fillRect(
      -2,
      -l.height * scale * 0.87,
      l.width * scale + 4,
      l.height * scale * 1.1,
    );
    ctx.restore();
  }
}

// Compare line occurrences in each direction, preserving repeated lines.
export function unmatched(from, to) {
  const counts = new Map();
  for (const line of to.lines) {
    const text = normalize(line.str);
    counts.set(text, (counts.get(text) || 0) + 1);
  }
  return from.lines.filter((line) => {
    const text = normalize(line.str);
    if (!counts.get(text)) return true;
    counts.set(text, counts.get(text) - 1);
    return false;
  });
}
