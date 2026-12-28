# PagePin

Keep legal evidence and hearing-brief references aligned when PDF bundles change. PagePin compares the original and revised searchable PDFs directly in your browser and helps you review changed, moved, missing and ambiguous pages.

[Download ZIP](https://github.com/hey-itsaugust/PagePin/archive/refs/heads/main.zip) · [Setup and usage guide](docs/guide.md)

![PagePin evidence comparison workspace](docs/screenshots/workspace.jpg)
![PagePin movement map](docs/screenshots/movement-map.jpg)

## What it does

- Match pages by extracted text, distinguishing page positions from document labels.
- Inspect evidence side by side with highlights, text differences, zoom and synchronized scrolling.
- Search and filter the evidence index or trace changes on the movement map.
- Review and correct ambiguous matches, record notes and confirm decisions.
- Export citation correction reports as CSV or PDF.
- Save or clear a local project and explore a built-in fictional case.

## Privacy and limits

No account, database or paid API is required. Document processing stays on your device; optional local project saves contain both PDFs and are **not encrypted**. Use an approved device, check all matches visually, and review reports before relying on them. Scanned and encrypted PDFs are not supported in v1. This is a review aid, not a filing-compliance checker or legal adviser.

## Run or deploy your own copy

See the [setup and usage guide](docs/guide.md) for local setup, Vercel hosting and test instructions. The app is static and can be hosted from the included `dist/` directory.

## Support the project

This tool is free and open-source. If it’s useful to you and you’d like to support future projects, buying a flower is entirely optional.

<a href="https://www.buymeacoffee.com/itsaugust"><img src="dist/support-flower.svg" alt="Buy me a flower — support August" width="148"></a>

Made by [August](https://github.com/hey-itsaugust) with the assistance of AI.

Released under the [MIT license](LICENSE). Bundled libraries and fonts retain their [third-party notices](dist/vendor/NOTICES.txt).
