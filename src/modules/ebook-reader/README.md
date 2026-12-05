# Ebook Reader

**Module ID:** `ebook-reader`

Owns the in-browser PDF/HTML reader, reading controls, text-to-speech controls, and PDF.js integration.

## Runtime entry points

- `public/js/modules/ebook-reader.js`
- `public/pages/pdfviewer.html`
- `public/pdfjs/`
- `public/vendor/pdfjs/`

## Boundary

Reader rendering and navigation belong here. Saved-library entitlement, HTML/PDF delivery authorization, and reading-progress persistence belong to Member Library APIs. This module consumes Member Library contracts and must declare that dependency. PDF.js vendor assets are third-party runtime dependencies; do not modify them as part of feature work without a separate vendor-upgrade review.
