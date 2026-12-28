Uint8Array.prototype.toHex ??= function () {
  return Buffer.from(this).toString("hex");
};
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { DOMMatrix, ImageData, Path2D } from "@napi-rs/canvas";
Object.assign(globalThis, { DOMMatrix, ImageData, Path2D });
const { openPDF, compare, references, shared, unmatched } =
  await import("../dist/engine.mjs");
const load = async (n) =>
  openPDF(new Uint8Array(await readFile(n + ".pdf")), n);
const a = await load("dist/demo/Original"),
  b = await load("dist/demo/Revised"),
  brief = await load("dist/demo/Brief");
const rows = compare(a.pages, b.pages);
console.table(
  rows.map((r) => [
    r.k + 1,
    r.status,
    r.j === null ? "—" : r.j + 1,
    r.hits[0]?.score,
    r.hits.length,
  ]),
);
assert.equal(a.pages[2].label, "A-103");
assert.equal(b.pages[5].label, "B-206");
assert.deepEqual(
  rows.map((r) => r.j),
  [0, 1, 5, 4, 3, null, 6, null, 11, 10, 12, 13],
);
assert.deepEqual(
  rows.slice(0, 8).map((r) => r.status),
  [
    "Unchanged",
    "Unchanged",
    "Moved",
    "Changed",
    "Moved",
    "Missing",
    "Unchanged",
    "Ambiguous",
  ],
);
assert.deepEqual(
  rows[7].hits.map((h) => h.j),
  [7, 8],
);
assert.ok(shared(a.pages[2], b.pages[5]).length);
assert.ok(
  unmatched(a.pages[3], b.pages[4]).some((l) =>
    l.str.includes("original record"),
  ),
);
assert.deepEqual(
  references(brief.pages[0].text, a.pages, "physical", true).refs,
  [2, 3, 5, 7],
);
assert.deepEqual(references("A-103", a.pages, "label").refs, [2]);
assert.deepEqual(references("3-4,6,8,99", a.pages), {
  refs: [2, 3, 5, 7],
  errors: ["99"],
});
await assert.rejects(load("tests/scan"), /Scanned/);
await assert.rejects(load("tests/encrypted"), /Encrypted/);
for (const x of [a, b, brief]) await x.doc.destroy();
console.log("All fixture checks passed");
const { report } = await import("../dist/report.mjs");
const data = { A: a, B: b, name: "Hartwell", refs: [2], demo: true, rows };
rows[2].note = 'Verified by counsel, see "meeting"';
rows[5].note = "=unsafe";
const csv = await (await report(data, "csv")).text();
assert.ok(csv.includes("'=unsafe") && csv.includes('""meeting""'));
const file = await report(data, "pdf");
const pdf = await openPDF(new Uint8Array(await file.arrayBuffer()), "report");
const txt = pdf.pages.map((x) => x.text).join(" ");
assert.ok(
  txt.includes("A-103") &&
    txt.includes("B-206") &&
    txt.includes("Verified by counsel") &&
    txt.includes("Ambiguous") &&
    txt.includes("unassigned"),
);
await pdf.doc.destroy();
console.log("Report tests passed");

// A larger index exercises text lookup separately from rendering.
const bulk = Array.from({ length: 500 }, (_, i) => ({
  text:
    "Witness record for matter " +
    i +
    " contains a unique filing reference " +
    (i * 41 + 8),
}));
const reversed = compare(bulk, [...bulk].reverse());
assert.ok(reversed.every((r, i) => r.status === "Moved" && r.j === 499 - i));
const collision = compare([bulk[0], bulk[0]], [bulk[0]]);
assert.ok(collision.every((r) => r.status === "Ambiguous" && r.j === null));
console.log("Index and collision tests passed");
