# Tinta

A free colour palette generator. Press space for a new palette, lock the colours you like, and save or download the ones you want to keep.

- **Generator:** lock, edit hex, shades, reorder, undo/redo; the palette lives in the URL.
- **Explore:** 36 premade palettes, filterable by mood.
- **Your palettes:** saved in your browser (no account), with search, rename, delete/undo, and backup/restore to a JSON file.
- **Export:** link, CSS, SCSS, Tailwind, JSON, hex list, GIMP palette, PNG/SVG image, Adobe swatches (.ase).

Plain HTML, CSS and JavaScript modules. No build step, no server, no dependencies.

## Run locally

```sh
python -m http.server 5173 -d app
```

Then open http://localhost:5173.

## Deploy

Any static host works. Serve the `app` folder (no build command). Routing uses `#` URLs, so no rewrite rules are needed.

**Vercel:** `vercel.json` already points Vercel at `app/`. Import the repo with the default settings (Root Directory left blank).

## Layout

- `app/` — the site (`index.html`, `css/tokens.css` design tokens, `css/app.css`, `js/*` modules)
- `app/js/data.js` — storage layer (localStorage behind async functions)
- `replica/` — planning notes, feature matrix, build log and screenshots
