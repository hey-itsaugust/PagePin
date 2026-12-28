import { openPDF, compare, references, render, unmatched } from "./engine.mjs";
import { report } from "./report.mjs";
const $ = (id) => document.getElementById(id),
  esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const icon = (n) => '<i data-lucide="' + n + '"></i>',
  icons = () => lucide.createIcons();
const tag = (s) => '<span class="tag ' + s + '">' + s + "</span>";
const button = (text, id, cls = "border") =>
  '<button id="' + id + '" class="' + cls + '">' + text + "</button>";
let A,
  B,
  rows,
  at = 0,
  filtered = [],
  zoom = 100,
  high = true,
  sync = true,
  map = false,
  demo = true,
  name,
  refs = [],
  epoch = 0,
  timer,
  loading = false,
  preview = null;
const current = () => rows[at],
  right = () => preview ?? current().j;
function notify(s) {
  clearTimeout(timer);
  $("toast").hidden = false;
  $("toast").textContent = s;
  timer = setTimeout(() => ($("toast").hidden = true), 4500);
}
function modal(title, content) {
  $("heading").textContent = title;
  $("form").innerHTML = content;
  $("error").textContent = "";
  $("dialog").showModal();
  icons();
}
const close = () => $("dialog").close();
$("close").onclick = close;
$("dialog").oncancel = (e) => {
  if (loading) e.preventDefault();
};
function busy(t) {
  $("toast").hidden = true;
  modal(t, '<p id="busy">Preparing documents…</p>');
  loading = true;
  $("close").disabled = true;
}
function done() {
  loading = false;
  $("close").disabled = false;
  close();
}
async function load(input, isDemo = false) {
  busy("Comparing bundles");
  let a, b;
  try {
    const status = (s) => ($("busy").textContent = s);
    const read = async (f) =>
      openPDF(new Uint8Array(await f.arrayBuffer()), f.name, status);
    if (isDemo) {
      const file = async (n) =>
        new File(
          [await (await fetch("./demo/" + n + ".pdf")).blob()],
          n + ".pdf",
        );
      input = {
        name: "Hartwell v. Mason",
        a: await file("Original"),
        b: await file("Revised"),
      };
    }
    a = await read(input.a);
    b = await read(input.b);
    const next = compare(a.pages, b.pages);
    if (input.reviews)
      for (const [i, r] of next.entries()) {
        const old = input.reviews[i];
        if (
          !old ||
          (old.j != null && (!Number.isInteger(old.j) || !b.pages[old.j]))
        )
          throw Error("Invalid saved project.");
        Object.assign(r, {
          note: String(old.note || ""),
          confirmed: !!old.confirmed,
          j: old.j,
          manual: !!old.manual,
          status: old.manual ? statusOf(a, b, i, old.j) : r.status,
        });
      }
    const oldA = A,
      oldB = B;
    A = a;
    B = b;
    rows = next;
    name = input.name;
    demo = isDemo || !!input.demo;
    refs = input.refs || [];
    at = isDemo ? 2 : (input.at ?? 0);
    $("name").textContent = name;
    $("demo").hidden = !demo;
    $("query").value = "";
    $("filter").selectedIndex = 0;
    zoom = 100;
    preview = null;
    done();
    switchView(false);
    list(true);
    oldA?.doc.destroy();
    oldB?.doc.destroy();
    if (input.brief || input.manual) referenceDialog(input.brief, input.manual);
  } catch (e) {
    done();
    if (a !== A) a?.doc.destroy();
    if (b !== B) b?.doc.destroy();
    modal(
      "Comparison unavailable",
      "<p>" +
        esc(e.message) +
        "</p>" +
        button("Choose files", "again", "primary"),
    );
    $("again").onclick = newComparison;
  }
}
function statusOf(a, b, k, j) {
  return j == null
    ? "Missing"
    : a.pages[k].text !== b.pages[j].text
      ? "Changed"
      : k === j
        ? "Unchanged"
        : "Moved";
}
function newComparison() {
  modal(
    "New comparison",
    '<p>Use searchable PDFs. Files stay on this device. Save the current project before switching if you need it later.</p><label>Case name<input id="caseName" placeholder="Use original filename"></label><label>Original bundle<input type="file" id="a" accept=".pdf"></label><label>Revised bundle<input type="file" id="b" accept=".pdf"></label><label>Hearing brief (optional)<input type="file" id="brief" accept=".txt,.pdf"></label><label>Original PDF pages (optional)<input id="manual" placeholder="3, 5–8, 12"></label><div class="actions">' +
      button("Open demo", "try") +
      button("Compare bundles", "start", "primary") +
      "</div>",
  );
  $("try").onclick = () => load(null, true);
  $("start").onclick = () => {
    const a = $("a").files[0],
      b = $("b").files[0];
    if (!a || !b) {
      $("error").textContent = "Select both bundles.";
      return;
    }
    load({
      a,
      b,
      name: $("caseName").value.trim() || a.name.replace(/\.pdf$/i, ""),
      brief: $("brief").files[0],
      manual: $("manual").value,
    });
  };
}
$("new").onclick = newComparison;
function list(scroll = false) {
  const q = $("query").value.toLowerCase().trim(),
    f = $("filter").value;
  filtered = rows.filter((r) => {
    const p = A.pages[r.k],
      b = B.pages[r.j];
    return (
      (f === "All statuses" ||
        f === r.status ||
        (f === "Confirmed" && r.confirmed) ||
        (f === "Unreviewed" && !r.confirmed) ||
        (f === "Referenced" && refs.includes(r.k))) &&
      (!q ||
        [p.text, p.i, p.label, b?.text, b?.label, b?.i, r.note]
          .join(" ")
          .toLowerCase()
          .includes(q))
    );
  });
  const confirmed = rows.filter((r) => r.confirmed).length;
  $("count").textContent = filtered.length;
  $("refs").innerHTML =
    icon("bookmark-plus") +
    "References" +
    (refs.length ? " (" + refs.length + ")" : "");
  $("progress").innerHTML =
    '<div class="between"><b>Review progress</b><span>' +
    confirmed +
    " of " +
    rows.length +
    '</span></div><div class="track"><i style="width:' +
    (confirmed * 100) / rows.length +
    '%"></i></div>';
  const top = $("list").scrollTop;
  $("list").innerHTML =
    filtered
      .map(
        (r) =>
          '<button class="evidence" data-index="' +
          r.k +
          '" aria-current="' +
          (r.k === at) +
          '"><span class="row"><b>' +
          esc(A.pages[r.k].title) +
          "</b>" +
          (refs.includes(r.k) ? icon("bookmark") : "") +
          (r.confirmed ? icon("circle-check") : "") +
          (r.note ? icon("sticky-note") : "") +
          '</span><span class="meta">p. ' +
          (r.k + 1) +
          icon("arrow-right") +
          (r.j == null
            ? r.status === "Missing"
              ? "—"
              : r.hits.length + " possible"
            : "p. " + (r.j + 1)) +
          tag(r.status) +
          "</span></button>",
      )
      .join("") || '<p class="blank">No matching pages</p>';
  $("list").scrollTop = top;
  if (scroll)
    $("list")
      .querySelector("[aria-current=true]")
      ?.scrollIntoView({ block: "nearest" });
  const i = filtered.indexOf(current());
  $("position").textContent = (i < 0 ? "–" : i + 1) + " / " + filtered.length;
  $("prev").disabled = i <= 0;
  $("next").disabled = i >= filtered.length - 1;
  icons();
}
function filter() {
  list();
  if (!map && filtered.length && !filtered.includes(current()))
    select(filtered[0].k);
}
$("query").oninput = filter;
$("filter").onchange = filter;
function select(k) {
  if (!filtered.some((r) => r.k === k)) {
    $("query").value = "";
    $("filter").selectedIndex = 0;
  }
  at = k;
  preview = null;
  switchView(false);
  list(true);
}
$("list").onclick = (e) => {
  const b = e.target.closest("button");
  if (b) select(+b.dataset.index);
};
$("prev").onclick = () => select(filtered[filtered.indexOf(current()) - 1].k);
$("next").onclick = () => select(filtered[filtered.indexOf(current()) + 1].k);
function switchView(m) {
  map = m;
  $("movement").hidden = !map;
  $("viewer").hidden = map;
  $("map").classList.toggle("active", map);
  $("compare").classList.toggle("active", !map);
  if (map) movement();
  else review(true);
}
$("map").onclick = () => switchView(true);
$("compare").onclick = () => switchView(false);
function dochead(bundle, i, title) {
  const p = bundle.pages[i];
  return (
    '<div class="docname" title="' +
    esc(bundle.name) +
    '">' +
    icon("file-text") +
    "<span>" +
    title +
    '</span></div><div class="pages">' +
    (p
      ? "<b>PDF " +
        p.i +
        " / " +
        bundle.pages.length +
        '</b><i class="rule"></i>Label ' +
        esc(p.label || "—")
      : "No selection") +
    "</div>"
  );
}
function review(reset = false) {
  const r = current(),
    j = right(),
    manual = r.manual;
  $("old").innerHTML = dochead(A, at, "Original bundle");
  $("updated").innerHTML = dochead(
    B,
    j,
    preview != null ? "Candidate" : "Revised bundle",
  );
  const h = r.hits.find((h) => h.j === r.j);
  const reason =
    preview != null
      ? "Preview only"
      : manual
        ? "Manual correction"
        : h?.exact
          ? "Exact text match"
          : h
            ? Math.floor(h.score * 100) + "% text overlap"
            : r.hits.length
              ? r.hits.length + " candidate" + (r.hits.length === 1 ? "" : "s")
              : "No reliable match";
  $("score").innerHTML =
    tag(r.status) + "<span>" + reason + icon("info") + "</span>";
  $("note").innerHTML =
    icon("message-square-text") + (r.note ? "Edit note" : "Add note");
  $("confirm").disabled = r.status === "Ambiguous";
  $("confirm").innerHTML =
    icon(r.confirmed ? "undo-2" : "check") +
    (r.confirmed
      ? "Undo review"
      : r.status === "Missing"
        ? "Confirm missing"
        : "Confirm match");
  $("diff").hidden = j == null || A.pages[at].text === B.pages[j].text;
  if (preview !== null) {
    $("confirm").disabled = false;
    $("confirm").innerHTML = icon("check") + "Use PDF " + (preview + 1);
  }
  $("correct").innerHTML =
    icon("pencil-line") + (preview !== null ? "Candidates" : "Correct");
  icons();
  paint(reset);
}
async function paint(reset = false) {
  if (!A || map) return;
  const id = ++epoch;
  $("zoom").textContent = zoom + "%";
  $("minus").disabled = zoom <= 50;
  $("plus").disabled = zoom >= 300;
  const draw = async (side, bundle, i, other) => {
    const panel = $(side);
    if (i == null) {
      const r = current();
      panel.innerHTML =
        '<div class="blank">' +
        icon("files") +
        "<h3>" +
        (r.hits.length && !r.manual ? "Review candidates" : "No matched page") +
        "</h3><p>" +
        (r.hits.length && !r.manual
          ? "Select a page to preview. No match has been assigned."
          : "Check the revised bundle before confirming this page as missing.") +
        '</p><div class="choice">' +
        (r.manual
          ? ""
          : r.hits
              .map(
                (h) =>
                  '<button class="border" data-j="' +
                  h.j +
                  '">PDF ' +
                  (h.j + 1) +
                  " · " +
                  (h.exact ? "Exact" : Math.floor(h.score * 100) + "%") +
                  "</button>",
              )
              .join("")) +
        button("Find manually", "find") +
        "</div></div>";
      $("find").onclick = correct;
      icons();
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-label", bundle.name + " PDF page " + (i + 1));
    const w =
      ((panel.clientWidth -
        2 * parseFloat(getComputedStyle(panel).paddingLeft)) *
        zoom) /
      100;
    if (w <= 0) return;
    canvas.style.width = w + "px";
    if (reset) panel.replaceChildren();
    await render(
      bundle,
      i,
      canvas,
      Math.min(w * Math.max(2, devicePixelRatio), 3600),
      other,
      high,
    );
    if (epoch !== id) return;
    panel.replaceChildren(canvas);
    if (reset) panel.scrollTo(0, 0);
  };
  try {
    await Promise.all([
      draw("left", A, at, B.pages[right()]),
      draw("right", B, right(), A.pages[at]),
    ]);
  } catch (e) {
    if (id === epoch) notify("Page rendering failed. " + e.message);
  }
}
$("right").onclick = (e) => {
  const b = e.target.closest("[data-j]");
  if (b) {
    preview = +b.dataset.j;
    review(true);
  }
};
let resizeTimer;
window.onresize = () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => paint(), 180);
};
$("minus").onclick = () => {
  zoom -= 25;
  paint();
};
$("plus").onclick = () => {
  zoom += 25;
  paint();
};
$("zoom").onclick = () => {
  zoom = 100;
  paint();
};
$("fit").onclick = () => {
  const wide = document.body.classList.toggle("wide");
  $("fit").innerHTML = icon(wide ? "minimize" : "maximize");
  $("fit").title = wide ? "Exit expanded workspace" : "Expand workspace";
  icons();
  paint();
};
document.onkeydown = (e) => {
  if (!e.target.closest("input,textarea,select,dialog") && !$("dialog").open) {
    if (e.key === "Escape" && document.body.classList.contains("wide"))
      $("fit").click();
    if (!map && e.key === "ArrowRight") $("next").click();
    if (!map && e.key === "ArrowLeft") $("prev").click();
  }
};
$("highlight").onclick = () => {
  high = !high;
  $("highlight").setAttribute("aria-pressed", high);
  paint();
};
$("sync").onclick = () => {
  sync = !sync;
  $("sync").setAttribute("aria-pressed", sync);
};
for (const [a, b] of [
  [$("left"), $("right")],
  [$("right"), $("left")],
]) {
  a.onscroll = () => {
    if (!sync || right() == null || a.dataset.lock === "1") return;
    b.dataset.lock = "1";
    b.scrollTop =
      (a.scrollTop / Math.max(1, a.scrollHeight - a.clientHeight)) *
      (b.scrollHeight - b.clientHeight);
    b.scrollLeft =
      (a.scrollLeft / Math.max(1, a.scrollWidth - a.clientWidth)) *
      (b.scrollWidth - b.clientWidth);
    requestAnimationFrame(() => (b.dataset.lock = "0"));
  };
}
$("diff").onclick = () => {
  const a = A.pages[at],
    b = B.pages[right()];
  function snippets(one, two, title) {
    const parts = unmatched(one, two);
    return (
      "<h3>" +
      title +
      " · PDF " +
      one.i +
      '</h3><p class="extract">' +
      (parts.map((x) => esc(x.str)).join(" ") ||
        "No unique lines detected. Check text order.") +
      "</p>"
    );
  }
  modal(
    "Text differences",
    "<p>Lines without an identical counterpart. Reflow, extraction order and line breaks can affect this comparison. Check against both PDFs.</p>" +
      snippets(a, b, "Original only") +
      snippets(b, a, "Revised only"),
  );
};
$("score").onclick = () => {
  const r = current(),
    h = preview !== null ? r.hits.find((t) => t.j === preview) : r.hits[0];
  modal(
    "Matching evidence",
    "<p>" +
      esc(A.name) +
      " · PDF " +
      (at + 1) +
      "<br>" +
      esc(B.name) +
      " · PDF " +
      (right() == null ? "unassigned" : right() + 1) +
      "</p><p>" +
      (preview != null
        ? "Candidate preview only. The saved mapping remains unchanged until you apply the page."
        : r.manual
          ? "Manually corrected. No automatic confidence is assigned."
          : h?.exact
            ? "All extracted text matches after whitespace and Unicode normalization."
            : h
              ? "The best candidate shares " +
                Math.floor(h.score * 100) +
                "% weighted three-token overlap. Common phrases carry less weight. This is a similarity measure, not a probability."
              : "No candidate reached the 47% overlap threshold. A missing result can also indicate substantial edits or different text extraction.") +
      "</p><p>Multiple close matches, competing pages or overlap below 63% require a manual choice. Labels come from PDF metadata. Page numbers in the index refer to physical PDF pages.</p><p>Yellow marks a sample of identical text lines. Check the full pages, including images, before confirming.</p>",
  );
};
$("note").onclick = () => {
  modal(
    "Review note",
    "<label>Original PDF page " +
      (at + 1) +
      '<textarea id="notes" placeholder="Record the basis for your decision…">' +
      esc(current().note) +
      "</textarea></label>" +
      button("Apply note", "apply", "primary"),
  );
  $("apply").onclick = () => {
    current().note = $("notes").value;
    close();
    list();
    review();
  };
};
function assign(j, allowDuplicate = false) {
  const other = rows.find((r) => r.k !== at && r.j === j);
  if (j !== null && other && !allowDuplicate) {
    modal(
      "Page already assigned",
      "<p>Revised PDF " +
        (j + 1) +
        " is also assigned to original PDF " +
        (other.k + 1) +
        ". Check whether both references should point to this page.</p>" +
        button("Use for both pages", "both", "primary"),
    );
    $("both").onclick = () => {
      close();
      assign(j, true);
    };
    return;
  }

  const r = current();
  r.status = statusOf(A, B, at, j);
  r.manual = true;
  r.j = j;
  r.confirmed = false;
  preview = null;
  review(true);
  list();
  notify("Correction applied. Review before confirming.");
}
$("confirm").onclick = () => {
  if (preview !== null) return assign(preview);
  const r = current();
  r.confirmed = !r.confirmed;
  review();
  list();
  if (!filtered.includes(r) && filtered.length) select(filtered[0].k);
};
function correct() {
  const r = current();
  modal(
    "Correct match",
    "<p>Original PDF " +
      (at + 1) +
      " · " +
      esc(A.pages[at].title) +
      '</p><label>Revised PDF page<input type="number" id="target" min="1" max="' +
      B.pages.length +
      '" value="' +
      (right() == null ? "" : right() + 1) +
      '" placeholder="1–' +
      B.pages.length +
      '"></label><label>Search revised text or label<input id="lookup" type="search"></label><div id="options"></div><div class="actions">' +
      button("Mark missing", "missing") +
      button("Preview page", "inspect", "primary") +
      "</div>" +
      button("Reset to automatic match", "auto", ""),
  );
  function options() {
    const q = $("lookup").value.trim().toLowerCase();
    const hits = q
      ? B.pages.filter((p) =>
          (p.label + " " + p.text).toLowerCase().includes(q),
        )
      : r.hits.map((h) => B.pages[h.j]);
    $("options").innerHTML =
      hits
        .slice(0, 8)
        .map(
          (p) =>
            '<button data-p="' +
            p.i +
            '">PDF ' +
            p.i +
            " · " +
            esc(p.label) +
            " " +
            esc(p.title.slice(0, 32)) +
            "</button>",
        )
        .join("") || (q ? "<p>No matches</p>" : "");
  }
  options();
  $("lookup").oninput = options;
  $("options").onclick = (e) => {
    if (e.target.dataset.p) $("target").value = e.target.dataset.p;
  };
  $("inspect").onclick = () => {
    const j = +$("target").value - 1;
    if (!B.pages[j]) {
      $("error").textContent = "Choose a valid physical PDF page.";
      return;
    }
    preview = j;
    close();
    review(true);
  };
  $("missing").onclick = () => {
    close();
    assign(null);
  };
  $("auto").onclick = () => {
    const row = compare(A.pages, B.pages)[at];
    row.note = r.note;
    rows[at] = row;
    preview = null;
    close();
    review(true);
    list();
  };
  if (preview !== null) {
    $("options").insertAdjacentHTML(
      "beforebegin",
      button("Cancel preview", "cancelPreview", ""),
    );
    $("cancelPreview").onclick = () => {
      preview = null;
      close();
      review(true);
    };
  }
}
$("correct").onclick = correct;
function movement() {
  const links = B.pages.map(() => []);
  for (const r of rows)
    for (const j of r.status === "Ambiguous"
      ? r.hits.map((h) => h.j)
      : r.j == null
        ? []
        : [r.j])
      links[j].push(r);
  const height = Math.max(A.pages.length, B.pages.length) * 52 + 8;
  const colors = {
    Moved: "#436fa6",
    Changed: "#b77b23",
    Ambiguous: "#9463b3",
    Unchanged: "#679074",
  };
  const lines = links
    .flatMap((rs, j) =>
      rs.map((r) => {
        const y = r.k * 52 + 30,
          z = j * 52 + 30;
        return (
          '<path d="M0 ' +
          y +
          " C48 " +
          y +
          " 52 " +
          z +
          " 100 " +
          z +
          '" fill="none" stroke="' +
          colors[r.status] +
          '" stroke-width="' +
          (r.k === at ? 3 : 1.5) +
          '" vector-effect="non-scaling-stroke" ' +
          (r.status === "Ambiguous" ? 'stroke-dasharray="5 4"' : "") +
          "/>"
        );
      }),
    )
    .join("");
  const row = (p, r, side) =>
    '<button data-side="' +
    side +
    '" data-p="' +
    (p.i - 1) +
    '" class="maprow ' +
    (r?.status || "Inserted") +
    (r?.k === at ? " selected" : "") +
    '" title="' +
    esc(p.title) +
    '"><b>' +
    p.i +
    "</b><span>" +
    esc(p.title) +
    "</span></button>";
  $("movement").innerHTML =
    '<h2>Page movement</h2><p>Physical PDF pages in bundle order. Dashed lines indicate possible matches. Unlinked pages are possible additions or removals.</p><div class="legend">' +
    ["Moved", "Changed", "Unchanged", "Ambiguous", "Missing", "Inserted"]
      .map((s) =>
        tag(s).replace(
          s + "</span>",
          s +
            " " +
            (s === "Inserted"
              ? links.filter((l) => !l.length).length
              : rows.filter((r) => r.status === s).length) +
            "</span>",
        ),
      )
      .join("") +
    '</div><div class="maphead"><span>Original · ' +
    A.pages.length +
    "</span><span>Revised · " +
    B.pages.length +
    '</span></div><div class="mapgrid"><div>' +
    A.pages.map((p, i) => row(p, rows[i], "a")).join("") +
    '</div><svg style="height:' +
    height +
    'px" viewBox="0 0 100 ' +
    height +
    '" preserveAspectRatio="none">' +
    lines +
    "</svg><div>" +
    B.pages.map((p, j) => row(p, links[j][0], "b")).join("") +
    "</div></div>";
  $("movement").onclick = async (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    const i = +btn.dataset.p;
    if (btn.dataset.side === "a") select(i);
    else if (links[i].length) {
      select(links[i][0].k);
      if (current().status === "Ambiguous") {
        preview = i;
        review(true);
      }
    } else {
      modal(
        "Unlinked revised page",
        "<p>PDF " +
          (i + 1) +
          " · Label " +
          esc(B.pages[i].label || "—") +
          '</p><canvas id="insert"></canvas>',
      );
      const c = $("insert");
      c.style.width = "100%";
      await render(B, i, c, 950, null, false);
    }
  };
}
async function referenceDialog(file, manual) {
  modal(
    "Hearing references",
    '<p>Enter original physical pages or exact PDF labels, separated by commas. A brief can suggest physical numbers from “p. 4”, “pp. 3–6” or “page 7”. Verify the suggestions against your brief.</p><label>Hearing brief<input type="file" id="briefInput" accept=".txt,.pdf"></label><label>Reference type<select id="type"><option value="physical">Physical PDF pages</option><option value="label">PDF page labels</option></select></label><label>References<input id="numbers" value="' +
      esc(manual || refs.map((i) => i + 1).join(", ")) +
      '"></label><div id="suggest"></div><div class="actions">' +
      button("Clear references", "reset") +
      button("Apply references", "apply", "primary") +
      "</div>",
  );
  const parse = async (f) => {
    if (!f) return;
    const s = $("suggest"),
      nums = $("numbers"),
      type = $("type"),
      apply = $("apply");
    s.textContent = "Reading brief…";
    apply.disabled = true;
    try {
      let t = "";
      if (/\.txt$/i.test(f.name)) t = await f.text();
      else {
        const pdf = await openPDF(
          new Uint8Array(await f.arrayBuffer()),
          f.name,
        );
        t = pdf.pages.map((p) => p.text).join("\n");
        await pdf.doc.destroy();
      }
      const res = references(t, A.pages, "physical", true);
      if (type.value === "label" && nums.value)
        throw Error("Switch to physical pages before combining references.");
      type.value = "physical";
      nums.value = [nums.value, ...res.refs.map((i) => i + 1)]
        .filter(Boolean)
        .join(", ");
      s.textContent =
        (res.refs.length
          ? "Suggested physical pages: " + res.refs.map((i) => i + 1).join(", ")
          : "No supported references found. Enter pages manually.") +
        (res.errors.length
          ? " Check out-of-range references: " + res.errors.join(", ")
          : "");
    } catch (e) {
      s.textContent = e.message;
    } finally {
      apply.disabled = false;
    }
  };
  $("briefInput").onchange = () => parse($("briefInput").files[0]);
  $("type").onchange = () => {
    $("numbers").value = "";
  };
  $("reset").onclick = () => {
    refs = [];
    close();
    $("filter").selectedIndex = 0;
    list();
  };
  $("apply").onclick = () => {
    const res = references($("numbers").value, A.pages, $("type").value);
    if (res.errors.length || !res.refs.length) {
      $("error").textContent =
        "Check invalid or non-unique references: " +
        (res.errors.join(", ") || "enter at least one page.");
      return;
    }
    refs = res.refs;
    close();
    $("query").value = "";
    $("filter").value = "Referenced";
    select(refs[0]);
  };
  if (file) await parse(file);
}
$("refs").onclick = () => referenceDialog();
function project() {
  modal(
    "Project files",
    '<p>Opening or restoring a case replaces any unsaved work.</p><p>Save one project in this browser, including both PDFs, references, decisions and notes. Saving replaces the previous snapshot. Changes are not saved automatically.</p><div class="actions">' +
      button("Save project", "saveNow", "primary") +
      button("Restore saved", "restore") +
      '</div><div class="actions">' +
      button("Open demo", "try") +
      button("Clear saved data", "clear", "danger") +
      '</div><p>Earlier tools · <a target="_blank" rel="noopener" href="case-review.html">Case review</a> · <a target="_blank" rel="noopener" href="pins.html">Pin demo</a></p>',
  );
  $("saveNow").onclick = save;
  $("restore").onclick = restore;
  $("try").onclick = () => load(null, true);
  $("clear").onclick = () => {
    modal(
      "Clear saved data?",
      "<p>This permanently removes all PagePin snapshots in this browser and closes the active case. Exports on your device will remain.</p>" +
        button("Clear and return to demo", "erase", "primary"),
    );
    $("erase").onclick = async () => {
      try {
        const dir = await navigator.storage.getDirectory();
        for await (const key of dir.keys())
          if (key.startsWith("pagepin-"))
            await dir.removeEntry(key, { recursive: true });
        location.reload();
      } catch (e) {
        $("error").textContent = e.message;
      }
    };
  };
}
$("project").onclick = project;
$("privacy").onclick = () => {
  modal(
    "Local processing",
    "<p>Your documents are read in this browser. PagePin sends no document content to a server and requires no application account. Hosting may restrict who can open the site.</p><p>Saving stores an unencrypted copy in this browser’s private file system. Anyone with this browser profile may be able to restore it. Browser cleanup can remove it. Use an approved device.</p>" +
      button("Manage saved data", "manage"),
  );
  $("manage").onclick = project;
};
async function save() {
  try {
    const root = await navigator.storage.getDirectory();
    const file = await root.getFileHandle("pagepin-project", { create: true });
    const meta = new TextEncoder().encode(
      JSON.stringify({
        name,
        refs,
        demo,
        at,
        reviews: rows.map(({ j, note, manual, confirmed }) => ({
          j,
          note,
          manual,
          confirmed,
        })),
        a: A.name,
        b: B.name,
        n: A.bytes.length,
      }),
    );
    const out = await file.createWritable();
    await out.write(
      new Blob([new Uint32Array([meta.length]), meta, A.bytes, B.bytes]),
    );
    await out.close();
    close();
    notify("Project saved in this browser");
  } catch (e) {
    notifyError("Browser storage unavailable or full. " + e.message);
  }
}
function notifyError(text) {
  if ($("dialog").open) $("error").textContent = text;
  else notify(text);
}
$("save").onclick = () => {
  modal(
    "Save project locally?",
    "<p>This saves both bundles and your review in this browser without encryption. Any existing PagePin snapshot will be replaced.</p>" +
      button("Save in browser", "saveHere", "primary"),
  );
  $("saveHere").onclick = save;
};
async function restore() {
  try {
    const dir = await navigator.storage.getDirectory(),
      file = await (await dir.getFileHandle("pagepin-project")).getFile();
    const offset = new Uint32Array(await file.slice(0, 4).arrayBuffer())[0] + 4;
    const m = JSON.parse(await file.slice(4, offset).text());
    await load({
      ...m,
      a: new File([file.slice(offset, offset + m.n)], m.a),
      b: new File([file.slice(offset + m.n)], m.b),
    });
  } catch (e) {
    $("error").textContent =
      e.name === "NotFoundError"
        ? "No saved project in this browser."
        : e.message;
  }
}
$("export").onclick = () => {
  modal(
    "Citation correction report",
    (preview != null
      ? '<p class="danger">Your preview is not applied. This report uses the current mapping.</p>'
      : "") +
      '<p>Includes original and proposed PDF pages, labels, match status, review decisions and notes. Unresolved matches remain unassigned. Source documents stay unchanged.</p><label>Include<select id="scope"><option value="all">Entire index (' +
      rows.length +
      ")</option>" +
      (refs.length
        ? '<option value="refs">Referenced pages (' + refs.length + ")</option>"
        : "") +
      (filtered.length
        ? '<option value="filter">Filtered pages (' +
          filtered.length +
          ")</option>"
        : "") +
      '</select></label><div class="actions">' +
      button("Download CSV", "csv") +
      button("Download PDF", "pdf", "primary") +
      "</div>",
  );
  if (refs.length) $("scope").value = "refs";
  for (const format of ["pdf", "csv"])
    $(format).onclick = async () => {
      const scope = $("scope").value;
      busy("Preparing report");
      try {
        const data = await report(
          {
            name,
            A,
            B,
            rows:
              scope === "refs"
                ? rows.filter((r) => refs.includes(r.k))
                : scope === "filter"
                  ? filtered
                  : rows,
            refs,
            demo,
          },
          format,
        );
        const a = document.createElement("a");
        a.href = URL.createObjectURL(data);
        a.download = "PagePin-corrections." + format;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 20000);
        done();
      } catch (e) {
        done();
        notify(e.message);
      }
    };
};
icons();
load(null, true);
