# PagePin

A local-first comparison workspace for searchable evidence bundles. The default case and its PDFs are fictional. PagePin never edits the source documents. All decisions require human review. No court-filing compliance is asserted.

## Run and deploy

Serve the static files over HTTPS or localhost in a current browser. No API keys, accounts, database, build step, or runtime dependency installation are required.

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open http://localhost:8080. Opening index.html from disk directly will not load the module worker. For Vercel, import the repository root. The included vercel.json points at dist and disables install and build commands. Other static hosts should serve .mjs with JavaScript MIME type. Host access settings are independent of PagePin.

## Review a bundle

1. Choose **New comparison** and select the original and revised bundles. Supply a PDF or UTF-8 TXT brief or physical page numbers if useful. PagePin stops on password protection, encryption detected by PDF.js, or any page without extractable letters or numbers. OCR is outside this version.
2. **References** recognizes common numeric p., pp., page and pages citations, lists and ranges. Check all suggested physical numbers before applying. Enter exact PDF metadata labels manually in label mode. Labels can be absent, repeated or different from numbers printed on the page. References are deduplicated at page level. Unsupported citation styles can be missed.
3. Search the evidence index or filter by status. Use the arrow keys to step through filtered matches. The two panes share zoom and optionally synchronize scroll positions. Yellow highlights sample identical text lines. **Text differences** shows unmatched extracted lines when the two texts differ. Compare the displayed PDFs too.
4. The **Movement map** shows all pages. Click a row to inspect the pair. Dashed paths show alternatives. A revised page with no links is a possible insertion. Missing pages may have been removed or heavily edited.
5. **Correct** lets you inspect a candidate, apply the proposed correction, then confirm it separately. Add review notes as needed. Previewing a candidate leaves the mapping unchanged. Select the match indicator for methodology.
6. **Export report** offers all, referenced or filtered rows. Check the scope before downloading. Pending decisions are labeled. The CSV escapes formula-like values with an apostrophe. Non-Western text that cannot be embedded in the PDF's standard fonts uses a rasterized line fallback. Use CSV for editable Unicode text.
7. **Save project** writes a single unencrypted snapshot in this browser profile's origin-private file system. Click the case name to restore it, reopen the demo, clear saved data, or access the earlier case-review and pin tools. Save before switching cases. Closing a tab loses unsaved changes. Snapshots include both complete PDFs and the review state. The brief itself is discarded after reference extraction. Browser storage restrictions, eviction or clearing may remove the snapshot. Clearing saved data leaves downloaded exports and other open tabs alone.

## Matching and limits

Physical positions play no part in selecting a candidate. NFKC and whitespace normalization precede full-text equality. A unique equal page is unchanged at the same physical position and moved elsewhere. Nonidentical pages use a Dice coefficient on sets of three-token sequences weighted by reciprocal revised-page frequency. Below 47% a candidate is dropped. A leading score below 63%, a rival within eight percentage points, duplicate exact matches, or competing assignments require manual selection. Other nonidentical matches are changed even if the page also moved. Percentages indicate weighted overlap, never probability or legal equivalence.

Repeated boilerplate, sparse text, font encodings, reading order, image-only regions, splitting or combining pages, and OCR errors may mislead comparison. Headers and footers count as text. No image or signature comparison is performed. Check all evidence visually, including exact text matches. Very large files are limited by browser memory. Files are read locally and no document data is posted to the host. Static assets are served from the same origin. Use a trusted host and device, or run the included source locally for sensitive material.

## Tests

Use Node 24 or later. Test dependencies are separate from the browser app.

```sh
npm ci
npm test
```

The suite uses the bundled PDF.js build with a Node canvas shim. PDF.js can emit its advisory about the legacy build. The fixtures in dist/demo and tests cover reordered pages, insertions, deleted text, a missing page, duplicate candidates, distinct PDF labels, encrypted and image-only documents, brief extraction, PDF report readback and CSV escaping. A separate 500-entry test checks reversal and a collision test checks competing matches. The checked-in PDFs suffice for testing. Optional regeneration with tests/fixtures.py requires a separate PyMuPDF installation under its own license.

## Source and notices

The dist directory contains directly editable source. workspace.mjs manages the UI, engine.mjs handles extraction and matching, and report.mjs creates exports. The earlier tools remain at case-review.html and pins.html.

PagePin code is MIT licensed. Keep LICENSE and all third-party notices with redistributions. The bundled PDF.js 5.6.205 files are covered by dist/vendor/LICENSE and the standard font licenses in dist/vendor/standard_fonts. The licenses for pdf-lib 1.17.1 and its bundled dependencies, Lucide 0.468.0 and the Inter variable font are in dist/vendor/NOTICES.txt. Dependencies retain their respective licenses.
