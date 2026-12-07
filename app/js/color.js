// Colour maths: conversion, contrast, harmony-based generation, shades, rough names.

export const MIN_COLORS = 2;
export const MAX_COLORS = 10;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const rand = (lo, hi) => lo + Math.random() * (hi - lo);

export function normalizeHex(input) {
  if (typeof input !== 'string') return null;
  let s = input.trim().replace(/^#/, '').toLowerCase();
  if (/^[0-9a-f]{3}$/.test(s)) s = s.split('').map((c) => c + c).join('');
  return /^[0-9a-f]{6}$/.test(s) ? s : null;
}

export function hexToRgb(hex) {
  const n = parseInt(hex, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex([r, g, b]) {
  return [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
}

export function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l * 100];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s * 100, l * 100];
}

export function hslToRgb([h, s, l]) {
  h = ((h % 360) + 360) % 360; s = clamp(s, 0, 100) / 100; l = clamp(l, 0, 100) / 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

export const hexToHsl = (hex) => rgbToHsl(hexToRgb(hex));
export const hslToHex = (hsl) => rgbToHex(hslToRgb(hsl));

export function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** 'dark' when dark text reads better on this background, else 'light'. */
export function inkFor(hex) {
  return contrastRatio(hex, '111114') >= contrastRatio(hex, 'ffffff') ? 'dark' : 'light';
}

// Hue offsets (degrees) per harmony scheme, cycled across the palette slots.
const SCHEMES = {
  analogous: [0, 25, -25, 50, -50],
  complementary: [0, 180, 15, 195, -15],
  triadic: [0, 120, 240, 20, 140],
  split: [0, 150, 210, 10, 160],
  monochrome: [0, 0, 0, 0, 0],
};
export const SCHEME_NAMES = Object.keys(SCHEMES);

/**
 * Builds a new palette. Locked slots keep their colour; the first locked colour
 * (if any) anchors the hue so new colours sit in harmony with it.
 */
export function generatePalette(current, locked) {
  const n = current.length;
  const anchorIdx = locked.findIndex(Boolean);
  const anchor = anchorIdx >= 0 ? hexToHsl(current[anchorIdx]) : null;
  const scheme = SCHEME_NAMES[Math.floor(Math.random() * SCHEME_NAMES.length)];
  const offsets = SCHEMES[scheme];
  const baseHue = anchor ? anchor[0] : rand(0, 360);
  const baseSat = anchor && anchor[1] > 8 ? anchor[1] : rand(45, 85);

  // Spread lightness across the palette so it has a range from light to dark.
  const lights = Array.from({ length: n }, (_, i) => 18 + (i * 70) / Math.max(1, n - 1));
  lights.sort(() => Math.random() - 0.5);

  return current.map((hex, i) => {
    if (locked[i]) return hex;
    const hue = baseHue + offsets[i % offsets.length] + rand(-8, 8);
    const sat = clamp(baseSat + rand(-20, 15), 12, 95);
    const light = clamp(lights[i] + rand(-6, 6), 10, 94);
    return hslToHex([hue, sat, light]);
  });
}

export function randomColor() {
  return hslToHex([rand(0, 360), rand(35, 85), rand(25, 80)]);
}

/** Eleven steps from near-white to near-black at the colour's own hue/saturation. */
export function shadesOf(hex) {
  const [h, s] = hexToHsl(hex);
  return Array.from({ length: 11 }, (_, i) => hslToHex([h, s, 95 - i * 9]));
}

/** Index of the shade closest in lightness to the colour itself. */
export function closestShadeIndex(hex, shades) {
  const l = hexToHsl(hex)[2];
  let best = 0;
  shades.forEach((sh, i) => { if (Math.abs(hexToHsl(sh)[2] - l) < Math.abs(hexToHsl(shades[best])[2] - l)) best = i; });
  return best;
}

// Rough, human-friendly description: lightness word + hue family.
const HUES = [
  [15, 'red'], [40, 'orange'], [65, 'yellow'], [90, 'lime'], [150, 'green'],
  [185, 'teal'], [205, 'cyan'], [250, 'blue'], [280, 'indigo'], [310, 'violet'],
  [340, 'pink'], [360, 'red'],
];
export function describeColor(hex) {
  const [h, s, l] = hexToHsl(hex);
  if (l > 96) return 'White';
  if (l < 7) return 'Black';
  if (s < 10) return l > 65 ? 'Light gray' : l < 30 ? 'Charcoal' : 'Gray';
  let family = HUES.find(([max]) => h < max)[1];
  if (family === 'orange' && l < 40) family = 'brown';
  const tone = l > 78 ? 'pale ' : l > 60 ? 'light ' : l < 25 ? 'deep ' : l < 40 ? 'dark ' : '';
  const mute = s < 30 && l >= 25 && l <= 78 ? 'muted ' : '';
  const word = `${tone}${mute}${family}`;
  return word.charAt(0).toUpperCase() + word.slice(1);
}

export function parsePaletteSlug(slug) {
  if (!slug) return null;
  const parts = slug.split('-').map(normalizeHex);
  if (parts.length < MIN_COLORS || parts.length > MAX_COLORS || parts.some((p) => !p)) return null;
  return parts;
}
