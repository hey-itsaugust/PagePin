const fields = [
  "Original PDF",
  "Old label",
  "Proposed PDF",
  "New label",
  "Status",
  "Review",
  "Basis",
  "Possible PDF pages",
  "Cited",
  "Review notes",
];
export async function report({ name, A, B, rows, refs, demo }, format) {
  const values = rows.map((r) => {
    const h = r.hits.find((h) => h.j === r.j);
    return [
      r.k + 1,
      A.pages[r.k].label,
      r.j == null ? "" : r.j + 1,
      B.pages[r.j]?.label || "",
      r.status,
      r.confirmed ? "Confirmed" : "Pending",
      r.manual
        ? "Manual"
        : h?.exact
          ? "Exact text"
          : h
            ? Math.floor(100 * h.score) + "% overlap"
            : "Unassigned",
      r.status === "Ambiguous" ? r.hits.map((x) => x.j + 1).join(", ") : "",
      refs.includes(r.k) ? "Yes" : "No",
      r.note,
    ];
  });
  const caption = (demo ? "Fictional demo / " : "") + name;
  if (format === "csv") {
    const cell = (s) =>
      '"' +
      (/^[\s]*[=+@-]/.test(s) ? "'" : "") +
      String(s).replaceAll('"', '""') +
      '"';
    return new Blob(
      [
        "\ufeff" +
          [
            ["Case", "Original bundle", "Revised bundle", ...fields],
            ...values.map((v) => [caption, A.name, B.name, ...v]),
          ]
            .map((row) => row.map(cell).join(","))
            .join("\r\n"),
      ],
      { type: "text/csv;charset=utf-8" },
    );
  }
  const { PDFDocument, StandardFonts, rgb } =
    await import("./vendor/pdf-lib.esm.min.js");
  const doc = await PDFDocument.create(),
    regular = await doc.embedFont(StandardFonts.Helvetica),
    bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const accent = rgb(0.51, 0.17, 0.22),
    ink = rgb(0.15, 0.15, 0.15);
  let page, y;
  function next() {
    page = doc.addPage([595, 842]);
    y = 783;
    page.drawText("PagePin    /    Citation correction report", {
      x: 42,
      y,
      font: bold,
      size: 18,
      color: accent,
    });
    page.drawText(
      "Review copy  |  Verify all references before use.                                      " +
        new Date().toISOString().slice(0, 10) +
        "     /     " +
        doc.getPageCount(),
      { x: 42, y: 28, font: regular, size: 9, color: ink },
    );
    y -= 29;
  }
  async function line(t, strong = false) {
    if (y < 60) next();
    const font = strong ? bold : regular;
    try {
      font.encodeText(t);
      page.drawText(t, { x: 42, y, font, size: 11, color: ink });
    } catch {
      const c = document.createElement("canvas");
      c.width = 1530;
      c.height = 45;
      const ctx = c.getContext("2d");
      ctx.font = (strong ? "bold " : "") + "33px sans-serif";
      ctx.fillText(t, 0, 34, 1530);
      const image = await doc.embedPng(c.toDataURL());
      page.drawImage(image, { x: 42, y: y - 4, width: 510, height: 15 });
    }
    y -= 16;
  }
  async function wrap(t, strong = false) {
    for (const para of t
      .replaceAll("\r", "")
      .replaceAll("\t", "    ")
      .split("\n")) {
      let out = "";
      for (const ch of para) {
        let w;
        try {
          w = (strong ? bold : regular).widthOfTextAtSize(out + ch, 11);
        } catch {
          w = Array.from(out + ch).length * 12;
        }
        if (w > 505) {
          await line(out, strong);
          out = "";
        }
        out += ch;
      }
      await line(out, strong);
    }
  }
  next();
  await wrap(caption, true);
  await wrap("Original: " + A.name);
  await wrap("Revised: " + B.name);
  await wrap("Physical PDF numbers are shown separately from embedded labels.");
  y -= 12;
  for (const [o, l, n, m, s, r, b, h, c, note] of values) {
    if (y < 135) next();
    page.drawLine({
      start: { x: 42, y: y + 10 },
      end: { x: 552, y: y + 10 },
      color: rgb(0.8, 0.8, 0.8),
      thickness: 0.6,
    });
    y -= 7;
    await wrap(
      "Original PDF " +
        o +
        "   /   Proposed PDF " +
        (n || "unassigned") +
        "      " +
        s +
        "   |   " +
        r,
      true,
    );
    await wrap(
      "Old label: " + (l || "—") + "    /    New label: " + (m || "—"),
    );
    await wrap(
      "Basis: " + b + "     Cited: " + c + (h ? "     Candidates: " + h : ""),
    );
    await wrap("Notes: " + (note || "—"));
    y -= 15;
  }
  return new Blob([await doc.save()], { type: "application/pdf" });
}
