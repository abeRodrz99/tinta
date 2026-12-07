// Fake data layer backed by localStorage. Every function is async and keeps the
// signature a real API client would have, so swapping it changes no screen code.

const KEY = 'tinta.palettes.v1';
const LATENCY_MS = 250;

const SEED = [
  { name: 'Harbour at dusk', colors: ['1d3557', '457b9d', 'a8dadc', 'f1faee', 'e63946'], tags: ['cool', 'web'] },
  { name: 'Clay studio', colors: ['3d2c2e', '8c5e58', 'd9a68f', 'f2e3d5', '6b8f71'], tags: ['earthy'] },
  { name: 'Citrus market', colors: ['f9c74f', 'f9844a', 'f94144', '90be6d', '277da1'], tags: ['bright', 'brand'] },
];

const wait = () => new Promise((r) => setTimeout(r, LATENCY_MS));
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));

function read() {
  const raw = localStorage.getItem(KEY);
  if (raw === null) {
    const now = Date.now();
    const seeded = SEED.map((p, i) => ({ ...p, id: newId(), createdAt: now - (i + 1) * 86400000, updatedAt: now - (i + 1) * 86400000 }));
    write(seeded);
    return seeded;
  }
  let parsed;
  try { parsed = JSON.parse(raw); } catch { throw new Error('Your saved palettes look damaged, so they could not be read.'); }
  if (!Array.isArray(parsed)) throw new Error('Saved data is not in the expected format.');
  return parsed;
}

function write(list) {
  localStorage.setItem(KEY, JSON.stringify(list));
}

function validate({ name, colors, tags }) {
  const clean = {
    name: String(name ?? '').trim(),
    colors: (colors ?? []).map(String),
    tags: [...new Set((tags ?? []).map((t) => String(t).trim().toLowerCase()).filter(Boolean))].slice(0, 8),
  };
  if (!clean.name) throw new Error('Give the palette a name.');
  if (clean.name.length > 80) throw new Error('Keep the name under 80 characters.');
  if (clean.colors.length < 2) throw new Error('A palette needs at least two colours.');
  return clean;
}

export async function listPalettes() {
  await wait();
  return read().sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getPalette(id) {
  await wait();
  const p = read().find((x) => x.id === id);
  if (!p) throw new Error('That palette no longer exists.');
  return p;
}

export async function savePalette(input) {
  await wait();
  const clean = validate(input);
  const now = Date.now();
  const palette = { id: newId(), ...clean, createdAt: now, updatedAt: now };
  write([palette, ...read()]);
  return palette;
}

export async function updatePalette(id, patch) {
  await wait();
  const list = read();
  const i = list.findIndex((x) => x.id === id);
  if (i < 0) throw new Error('That palette no longer exists.');
  const merged = { ...list[i], ...patch };
  const clean = validate(merged);
  list[i] = { ...merged, ...clean, updatedAt: Date.now() };
  write(list);
  return list[i];
}

export async function deletePalette(id) {
  await wait();
  const list = read();
  const gone = list.find((x) => x.id === id);
  write(list.filter((x) => x.id !== id));
  return gone ?? null;
}

/** Puts a deleted palette back exactly as it was (for undo). */
export async function restorePalette(palette) {
  await wait();
  const list = read().filter((x) => x.id !== palette.id);
  write([palette, ...list]);
  return palette;
}
