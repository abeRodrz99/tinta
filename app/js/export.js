// S03 Export: text formats (copy or download), image files (PNG, SVG) and an Adobe swatch file.
import { h, icon, copyText, openDialog, strip, toast } from './ui.js';
import { inkFor, hexToRgb, describeColor } from './color.js';

export const slugify = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'palette';

export function paletteLink(colors) {
  return `${location.origin}${location.pathname}#/generate/${colors.join('-')}`;
}

/** Text formats: label → { text, ext, mime }. `ext` null means copy-only. */
export function textFormats(colors, name = 'palette') {
  const slug = slugify(name);
  const up = colors.map((c) => `#${c.toUpperCase()}`);
  return {
    Link: { text: paletteLink(colors), ext: null },
    CSS: { ext: 'css', mime: 'text/css', text: `:root {\n${colors.map((c, i) => `  --${slug}-${i + 1}: #${c};`).join('\n')}\n}\n` },
    SCSS: { ext: 'scss', mime: 'text/x-scss', text: `${colors.map((c, i) => `$${slug}-${i + 1}: #${c};`).join('\n')}\n` },
    Tailwind: {
      ext: 'js', mime: 'text/javascript',
      text: `// Add under theme.extend.colors in tailwind.config.js\nmodule.exports = {\n  '${slug}': {\n${colors.map((c, i) => `    ${(i + 1) * 100}: '#${c}',`).join('\n')}\n  },\n};\n`,
    },
    JSON: { ext: 'json', mime: 'application/json', text: `${JSON.stringify({ name, colors: up }, null, 2)}\n` },
    List: { ext: 'txt', mime: 'text/plain', text: `${up.join('\n')}\n` },
    GIMP: {
      ext: 'gpl', mime: 'text/plain',
      text: `GIMP Palette\nName: ${name}\nColumns: ${colors.length}\n#\n${colors.map((c) => {
        const [r, g, b] = hexToRgb(c);
        return `${String(r).padStart(3)} ${String(g).padStart(3)} ${String(b).padStart(3)}\t${c.toUpperCase()}`;
      }).join('\n')}\n`,
    },
  };
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: filename, style: { display: 'none' } });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast(`Downloaded ${filename}`);
}

// ---------- image files ----------
const IMG_W = 1600;
const IMG_H = 900;
const LABEL_H = 160;
const tok = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

export function paletteSvg(colors, name) {
  const w = IMG_W / colors.length;
  const [bg, text, muted, inkDark, inkLight] = ['--color-bg', '--color-text', '--color-text-muted', '--color-ink-on-light', '--color-ink-on-dark'].map(tok);
  const cols = colors.map((c, i) => {
    const ink = inkFor(c) === 'dark' ? inkDark : inkLight;
    return `<rect x="${i * w}" y="0" width="${w + 1}" height="${IMG_H - LABEL_H}" fill="#${c}"/>`
      + `<text x="${i * w + w / 2}" y="${IMG_H - LABEL_H - 48}" fill="${ink}" font-size="40" font-weight="700" text-anchor="middle">#${c.toUpperCase()}</text>`;
  }).join('');
  const title = name.replace(/[<&>"]/g, '');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${IMG_W}" height="${IMG_H}" viewBox="0 0 ${IMG_W} ${IMG_H}" font-family="system-ui, Segoe UI, sans-serif">`
    + `<rect width="${IMG_W}" height="${IMG_H}" fill="${bg}"/>${cols}`
    + `<text x="48" y="${IMG_H - LABEL_H / 2 + 14}" fill="${text}" font-size="40" font-weight="600">${title}</text>`
    + `<text x="${IMG_W - 48}" y="${IMG_H - LABEL_H / 2 + 14}" fill="${muted}" font-size="28" text-anchor="end">${colors.length} colours</text></svg>`;
}

export function downloadSvg(colors, name) {
  downloadBlob(new Blob([paletteSvg(colors, name)], { type: 'image/svg+xml' }), `${slugify(name)}.svg`);
}

export function downloadPng(colors, name) {
  const img = new Image();
  img.onload = () => {
    const canvas = h('canvas', { width: IMG_W, height: IMG_H });
    canvas.getContext('2d').drawImage(img, 0, 0);
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, `${slugify(name)}.png`);
      else toast('Could not make the image. Try SVG instead.');
    }, 'image/png');
  };
  img.onerror = () => toast('Could not make the image. Try SVG instead.');
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(paletteSvg(colors, name))}`;
}

/** Adobe Swatch Exchange (.ase): binary, big-endian, one RGB block per colour. */
export function aseBytes(colors) {
  const blocks = colors.map((c) => {
    const label = `${describeColor(c)} #${c.toUpperCase()}`;
    const nameLen = label.length + 1; // UTF-16 units incl. terminator
    const len = 2 + nameLen * 2 + 4 + 12 + 2;
    const buf = new DataView(new ArrayBuffer(2 + 4 + len));
    let o = 0;
    buf.setUint16(o, 0x0001); o += 2; // colour entry
    buf.setUint32(o, len); o += 4;
    buf.setUint16(o, nameLen); o += 2;
    for (const ch of label) { buf.setUint16(o, ch.charCodeAt(0)); o += 2; }
    buf.setUint16(o, 0); o += 2;
    'RGB '.split('').forEach((ch) => { buf.setUint8(o, ch.charCodeAt(0)); o += 1; });
    hexToRgb(c).forEach((v) => { buf.setFloat32(o, v / 255); o += 4; });
    buf.setUint16(o, 2); // normal (not global/spot)
    return new Uint8Array(buf.buffer);
  });
  const head = new DataView(new ArrayBuffer(12));
  'ASEF'.split('').forEach((ch, i) => head.setUint8(i, ch.charCodeAt(0)));
  head.setUint16(4, 1);
  head.setUint16(6, 0);
  head.setUint32(8, colors.length);
  return new Blob([head.buffer, ...blocks], { type: 'application/octet-stream' });
}

// ---------- dialog ----------
export function exportDialog(colors, name = 'palette') {
  const formats = textFormats(colors, name);
  const keys = Object.keys(formats);
  let current = keys[0];
  const pre = h('pre', { class: 'code-block', id: 'ex-panel', role: 'tabpanel', tabindex: '0' });
  const dlBtn = h('button', { type: 'button', class: 'btn', onclick: () => {
    const f = formats[current];
    downloadBlob(new Blob([f.text], { type: f.mime }), `${slugify(name)}.${f.ext}`);
  } }, icon('download'), 'Download');
  const tabs = keys.map((k) => h('button', {
    type: 'button', role: 'tab', class: 'btn', id: `ex-tab-${k}`, 'aria-controls': 'ex-panel',
    onclick: () => select(k),
    onkeydown: (e) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      const next = keys[(keys.indexOf(current) + d + keys.length) % keys.length];
      select(next);
      document.getElementById(`ex-tab-${next}`).focus();
    },
  }, k));
  function select(k) {
    current = k;
    pre.textContent = formats[k].text;
    pre.setAttribute('aria-labelledby', `ex-tab-${k}`);
    dlBtn.hidden = !formats[k].ext;
    tabs.forEach((t) => {
      const on = t.id === `ex-tab-${k}`;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
    });
  }
  select(current);

  const body = h('div', { class: 'dialog-body' },
    h('h2', { class: 'dialog-title', id: 'ex-title' }, 'Export palette'),
    strip(colors),
    h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Text format' }, tabs),
    pre,
    h('div', { class: 'dialog-actions' },
      dlBtn,
      h('button', { type: 'button', class: 'btn btn--primary', onclick: () => copyText(formats[current].text.trimEnd(), `${current} copied`) }, icon('copy'), 'Copy')),
    h('div', { class: 'export-files' },
      h('h3', { class: 'export-files-title' }, 'Download a file'),
      h('div', { class: 'export-files-row' },
        h('button', { type: 'button', class: 'btn', onclick: () => downloadPng(colors, name) }, icon('download'), 'PNG image'),
        h('button', { type: 'button', class: 'btn', onclick: () => downloadSvg(colors, name) }, icon('download'), 'SVG image'),
        h('button', { type: 'button', class: 'btn', title: 'Adobe Swatch Exchange, for Photoshop and Illustrator', onclick: () => downloadBlob(aseBytes(colors), `${slugify(name)}.ase`) }, icon('download'), 'Adobe swatches')),
      h('p', { class: 'field-hint' }, 'Images are 1600 × 900 with hex codes. Swatch files open in Photoshop, Illustrator and InDesign.')),
    h('div', { class: 'dialog-actions' }, h('button', { type: 'button', class: 'btn btn--ghost', onclick: () => dlg.close() }, 'Close')),
  );
  const dlg = openDialog(body, { labelledBy: 'ex-title' });
  tabs[0].focus();
}
