// S01 Generator: columns of colour, space to regenerate, lock/edit/shades/move/remove, undo/redo, save, export.
import {
  generatePalette, randomColor, inkFor, describeColor, normalizeHex, shadesOf, closestShadeIndex,
  MIN_COLORS, MAX_COLORS,
} from './color.js';
import { h, icon, iconButton, toast, copyText, paletteFormDialog } from './ui.js';
import { exportDialog } from './export.js';
import * as data from './data.js';

const HISTORY_LIMIT = 100;

export function mountGenerator(root, { colors: initial, sourceId }) {
  let refocus = null; // hex input index to return focus to after Enter
  const startColors = initial ?? generatePalette(Array(5).fill('000000'), Array(5).fill(false));
  const state = {
    colors: startColors,
    locked: startColors.map(() => false), // one real entry per colour (a sparse array makes every() vacuously true)
    past: [],
    future: [],
    editing: null,
    error: null, // { index, message } for a rejected hex entry
    shades: null,
    source: null, // saved palette this was opened from
  };

  // ---------- state changes ----------
  function snapshot() { return { colors: [...state.colors], locked: [...state.locked] }; }
  function commit(mutator) {
    state.past.push(snapshot());
    if (state.past.length > HISTORY_LIMIT) state.past.shift();
    state.future = [];
    mutator();
    state.shades = null;
    state.error = null;
    render();
  }
  function undo() {
    if (!state.past.length) return;
    state.future.push(snapshot());
    Object.assign(state, state.past.pop(), { shades: null, editing: null });
    render();
  }
  function redo() {
    if (!state.future.length) return;
    state.past.push(snapshot());
    Object.assign(state, state.future.pop(), { shades: null, editing: null });
    render();
  }
  const generate = () => {
    if (state.locked.length && state.locked.every(Boolean)) { toast('Every colour is locked. Unlock one to generate.'); return; }
    commit(() => { state.colors = generatePalette(state.colors, state.locked); });
  };
  const toggleLock = (i) => {
    // Locking is not an undoable edit; it only changes what the next generate keeps.
    state.locked[i] = !state.locked[i];
    render();
  };
  const remove = (i) => commit(() => { state.colors.splice(i, 1); state.locked.splice(i, 1); });
  const add = () => commit(() => {
    const at = state.colors.length;
    state.colors.splice(at, 0, randomColor());
    state.locked.splice(at, 0, false);
  });
  const move = (i, d) => commit(() => {
    const j = i + d;
    [state.colors[i], state.colors[j]] = [state.colors[j], state.colors[i]];
    [state.locked[i], state.locked[j]] = [state.locked[j], state.locked[i]];
  });
  const setColor = (i, hex) => { if (hex !== state.colors[i]) commit(() => { state.colors[i] = hex; }); else render(); };

  // ---------- rendering ----------
  const swatchesEl = h('div', { class: 'swatches', id: 'swatches', tabindex: '-1', 'aria-label': 'Palette' });
  const undoBtn = iconButton('undo', 'Undo (Ctrl+Z)', undo);
  const redoBtn = iconButton('redo', 'Redo (Ctrl+Shift+Z)', redo);
  const addBtn = iconButton('plus', 'Add a colour', add);
  const saveBtn = h('button', { type: 'button', class: 'btn btn--primary', onclick: () => save(false) }, icon('heart'), h('span', {}, 'Save'));
  const saveNewBtn = h('button', { type: 'button', class: 'btn', hidden: true, onclick: () => save(true) }, h('span', {}, 'Save as new'));
  const statusEl = h('p', { class: 'visually-hidden', 'aria-live': 'polite' });

  const toolbar = h('div', { class: 'gen-toolbar', role: 'toolbar', 'aria-label': 'Palette actions' },
    h('span', { class: 'hint' }, 'Tap the space bar for a fresh palette. Lock the colours you like first.'),
    h('button', { type: 'button', class: 'btn btn--generate', onclick: generate }, icon('shuffle'), h('span', {}, 'Generate')),
    h('span', { class: 'sep' }),
    undoBtn, redoBtn, addBtn,
    h('span', { class: 'sep' }),
    h('button', { type: 'button', class: 'btn btn--ghost', onclick: () => exportDialog(state.colors, state.source?.name ?? 'palette') },
      icon('share'), h('span', {}, 'Export')),
    saveNewBtn,
    saveBtn,
  );

  root.replaceChildren(h('h1', { class: 'visually-hidden' }, 'Palette generator'), toolbar, swatchesEl, statusEl);

  function syncUrl() {
    const hash = `#/generate/${state.colors.join('-')}${state.source ? `?from=${state.source.id}` : ''}`;
    if (location.hash !== hash) history.replaceState(null, '', hash);
  }

  function render() {
    const focusKey = document.activeElement?.dataset?.key;
    syncUrl();
    undoBtn.disabled = !state.past.length;
    redoBtn.disabled = !state.future.length;
    addBtn.disabled = state.colors.length >= MAX_COLORS;
    saveBtn.lastChild.textContent = state.source ? 'Update' : 'Save';
    saveBtn.title = state.source ? `Update “${state.source.name}”` : 'Save to your palettes';
    saveNewBtn.hidden = !state.source;
    statusEl.textContent = `Palette: ${state.colors.map((c) => `${describeColor(c)} ${c}`).join(', ')}`;

    swatchesEl.replaceChildren(...state.colors.map((hex, i) => renderSwatch(hex, i)));

    if (focusKey) swatchesEl.querySelector(`[data-key="${focusKey}"]`)?.focus();
    if (state.editing != null) {
      const input = swatchesEl.querySelector('.hex-input');
      if (input && document.activeElement !== input) { input.focus(); input.select(); }
    }
    if (state.shades != null && !swatchesEl.contains(document.activeElement)) {
      swatchesEl.querySelector('.shades [aria-current="true"]')?.focus();
    }
  }

  function renderSwatch(hex, i) {
    const n = state.colors.length;
    const ink = inkFor(hex);
    const name = describeColor(hex);
    const locked = state.locked[i];

    let hexEl;
    if (state.editing === i) {
      hexEl = h('input', {
        class: 'hex-input', 'aria-label': `Hex code for colour ${i + 1}`, 'data-key': `hex-${i}`,
        maxlength: '7', spellcheck: 'false', autocomplete: 'off',
        onkeydown: (e) => {
          if (e.key === 'Enter') { refocus = i; e.target.blur(); }
          if (e.key === 'Escape') { state.editing = null; render(); focusHex(i); }
          e.stopPropagation();
        },
        onblur: (e) => {
          if (state.editing !== i) return;
          const v = normalizeHex(e.target.value);
          state.editing = null;
          if (!v) {
            const back = refocus === i;
            refocus = null;
            state.error = { index: i, message: `“${e.target.value.trim()}” isn't a hex code. Try 3 or 6 digits, like 2A9D8F.` };
            render();
            if (back) focusHex(i);
            return;
          }
          setColor(i, v);
          if (refocus === i) focusHex(i);
          refocus = null;
        },
      });
      hexEl.value = hex.toUpperCase();
    } else {
      hexEl = h('button', {
        type: 'button', class: 'hex-btn', 'data-key': `hex-${i}`,
        'aria-label': `${hex.toUpperCase()}, ${name}. Edit hex code`,
        title: 'Click to type a new hex code',
        'aria-describedby': state.error?.index === i ? `err-${i}` : null,
        onclick: () => { state.editing = i; state.error = null; render(); },
      }, hex.toUpperCase());
    }

    const tools = h('div', { class: `swatch-tools${state.shades === i ? ' is-pinned' : ''}` },
      iconButton('x', `Remove colour ${i + 1}`, () => remove(i), {
        attrs: { 'data-key': `rm-${i}`, disabled: n <= MIN_COLORS || null },
      }),
      iconButton('layers', `Shades of ${hex.toUpperCase()}`, () => { state.shades = state.shades === i ? null : i; render(); }, {
        attrs: { 'data-key': `sh-${i}`, 'aria-expanded': String(state.shades === i) },
      }),
      iconButton('copy', `Copy ${hex.toUpperCase()}`, () => copyText(`#${hex.toUpperCase()}`, `#${hex.toUpperCase()} copied`), {
        attrs: { 'data-key': `cp-${i}` },
      }),
      iconButton('left', `Move colour ${i + 1} earlier`, () => move(i, -1), {
        class: 'move-prev', attrs: { 'data-key': `mp-${i}`, disabled: i === 0 || null },
      }),
      iconButton('right', `Move colour ${i + 1} later`, () => move(i, 1), {
        class: 'move-next', attrs: { 'data-key': `mn-${i}`, disabled: i === n - 1 || null },
      }),
    );

    const lockBtn = iconButton(locked ? 'lockClosed' : 'lockOpen', locked ? `Unlock colour ${i + 1}` : `Lock colour ${i + 1}`, () => toggleLock(i), {
      class: 'lock', attrs: { 'aria-pressed': String(locked), 'data-key': `lk-${i}` },
    });

    const el = h('section', {
      class: 'swatch', 'data-ink': ink, style: { backgroundColor: `#${hex}` },
      'aria-label': `Colour ${i + 1} of ${n}: ${name}${locked ? ', locked' : ''}`,
    },
      tools,
      h('div', { class: 'swatch-text' },
        hexEl,
        h('span', { class: 'swatch-name' }, name),
        state.error?.index === i ? h('span', { class: 'swatch-error', id: `err-${i}`, role: 'alert' }, state.error.message) : null,
      ),
      h('div', { class: 'swatch-lock-slot' }, lockBtn),
    );

    if (state.shades === i) el.append(renderShades(hex, i));
    return el;
  }

  function renderShades(hex, i) {
    const list = shadesOf(hex);
    const current = closestShadeIndex(hex, list);
    const buttons = list.map((s, k) => h('button', {
      type: 'button', 'data-ink': inkFor(s), style: { background: `#${s}` },
      'aria-current': k === current ? 'true' : null,
      'aria-label': `Use ${s.toUpperCase()}`,
      onclick: () => { state.shades = null; setColor(i, s); focusHex(i); },
      onkeydown: (e) => {
        const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
        if (d) { e.preventDefault(); buttons[(k + d + buttons.length) % buttons.length].focus(); }
        if (e.key === 'Escape') { state.shades = null; render(); swatchesEl.querySelector(`[data-key="sh-${i}"]`)?.focus(); }
      },
    }, s.toUpperCase()));
    return h('div', { class: 'shades', role: 'group', 'aria-label': `Shades of ${hex.toUpperCase()}. Arrow keys to move, Escape to close.` }, buttons);
  }

  function focusHex(i) { swatchesEl.querySelector(`[data-key="hex-${i}"]`)?.focus(); }

  // ---------- save ----------
  async function save(asNew) {
    const updating = state.source && !asNew;
    const saved = await paletteFormDialog({
      title: updating ? 'Update saved palette' : 'Save palette',
      colors: state.colors,
      initial: state.source ? { name: asNew ? `${state.source.name} (copy)` : state.source.name, tags: state.source.tags } : {},
      submitLabel: updating ? 'Update' : 'Save',
      submit: ({ name, tags }) => (updating
        ? data.updatePalette(state.source.id, { name, tags, colors: [...state.colors] })
        : data.savePalette({ name, tags, colors: [...state.colors] })),
    });
    if (!saved) return;
    state.source = saved;
    render();
    toast(updating ? 'Palette updated' : 'Palette saved', { label: 'View all', href: '#/palettes' });
  }

  // ---------- keyboard ----------
  function onKey(e) {
    if (document.querySelector('dialog[open]')) return;
    const t = e.target;
    const typing = t.closest?.('input, textarea, select, [contenteditable]');
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !typing) {
      e.preventDefault();
      if (e.shiftKey) redo(); else undo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !typing) { e.preventDefault(); redo(); return; }
    // Space generates unless it would press a focused control.
    if (e.code === 'Space' && !typing && !t.closest?.('button, a, [role="tab"]')) {
      e.preventDefault();
      generate();
    }
  }
  document.addEventListener('keydown', onKey);

  // ---------- load source palette ----------
  if (sourceId) {
    data.getPalette(sourceId)
      .then((p) => { state.source = p; render(); })
      .catch(() => { toast('The saved palette could not be found. Saving will create a new one.'); render(); });
  }

  render();
  swatchesEl.focus({ preventScroll: true });
  return () => document.removeEventListener('keydown', onKey);
}
