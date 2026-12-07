# Architecture

- Static site, no build step: `app/index.html` + ES modules. Served locally with
  `python -m http.server`.
- Hash router: `#/generate/<hex-hex-...>`, `#/palettes`. Unknown → not found.
- Data layer `app/js/data.js`: async functions `listPalettes, getPalette,
  savePalette, updatePalette, deletePalette, restorePalette`. Backed by
  localStorage now; the same signatures can be swapped for a real API.
- Build order: shell → S01 generator (vertical slice incl. save) → S02 → S03 → S04.
