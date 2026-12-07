// S05 Explore: browse premade palettes, filter by mood, open in the generator or save a copy.
import { h, icon, iconButton, toast, copyText } from './ui.js';
import { exportDialog, paletteLink } from './export.js';
import { PRESETS, PRESET_TAGS } from './presets.js';
import * as data from './data.js';

const sig = (p) => p.colors.join('-');

export function mountExplore(root, { tag: initialTag } = {}) {
  let tag = PRESET_TAGS.includes(initialTag) ? initialTag : null;
  let query = '';
  let savedSigs = new Set();
  let disposed = false;

  const countEl = h('span', { class: 'count', 'aria-live': 'polite' });
  const search = h('input', {
    class: 'input search', type: 'search', id: 'ex-search', placeholder: 'Name, mood or hex', autocomplete: 'off',
    oninput: (e) => { query = e.target.value.trim().toLowerCase(); renderList(); },
  });
  const chips = [null, ...PRESET_TAGS].map((t) => h('button', {
    type: 'button', class: 'filter-chip', 'data-tag': t ?? '',
    onclick: () => { tag = t; syncUrl(); renderChips(); renderList(); },
  }, t ?? 'All'));
  const body = h('div');

  root.replaceChildren(h('div', { class: 'page' },
    h('div', { class: 'page-head' },
      h('div', {}, h('h1', {}, 'Explore palettes'), countEl),
      h('div', { class: 'grow' }),
      h('div', { class: 'field' }, h('label', { for: 'ex-search', class: 'visually-hidden' }, 'Search premade palettes'), search),
    ),
    h('div', { class: 'filters', role: 'group', 'aria-label': 'Filter by mood' }, chips),
    body,
  ));

  function syncUrl() {
    const hash = tag ? `#/explore/${tag}` : '#/explore';
    if (location.hash !== hash) history.replaceState(null, '', hash);
  }

  function renderChips() {
    chips.forEach((c) => c.setAttribute('aria-pressed', String((c.dataset.tag || null) === tag)));
  }

  function matches(p) {
    if (tag && !p.tags.includes(tag)) return false;
    if (!query) return true;
    const q = query.replace('#', '');
    return p.name.toLowerCase().includes(query) || p.tags.some((t) => t.includes(query)) || p.colors.some((c) => c.includes(q));
  }

  function renderList() {
    const shown = PRESETS.filter(matches);
    countEl.textContent = `${shown.length} of ${PRESETS.length} palettes`;
    if (!shown.length) {
      body.replaceChildren(h('div', { class: 'state' },
        h('h2', {}, 'No palettes match'),
        h('p', {}, 'Try another word or a different mood.'),
        h('button', { type: 'button', class: 'btn', onclick: reset }, 'Show all')));
      return;
    }
    body.replaceChildren(h('ul', { class: 'grid' }, shown.map(card)));
  }

  function reset() {
    tag = null; query = ''; search.value = '';
    syncUrl(); renderChips(); renderList(); search.focus();
  }

  function card(p) {
    const href = `#/generate/${p.colors.join('-')}`;
    const saved = savedSigs.has(sig(p));
    const saveBtn = h('button', {
      type: 'button', class: `btn ${saved ? 'is-saved' : 'btn--ghost'}`, 'aria-pressed': String(saved),
      onclick: async () => {
        if (savedSigs.has(sig(p))) { toast('Already in your palettes', { label: 'View', href: '#/palettes' }); return; }
        if (saveBtn.dataset.busy) return;
        saveBtn.dataset.busy = '1';
        try {
          await data.savePalette({ name: p.name, colors: p.colors, tags: p.tags });
          savedSigs.add(sig(p));
          saveBtn.className = 'btn is-saved';
          saveBtn.setAttribute('aria-pressed', 'true');
          saveBtn.replaceChildren(icon('heart'), 'Saved');
          toast(`Saved “${p.name}”`, { label: 'View', href: '#/palettes' });
        } catch (err) {
          toast(`Couldn't save: ${err.message}`);
        } finally {
          delete saveBtn.dataset.busy;
        }
      },
    }, icon('heart'), saved ? 'Saved' : 'Save');

    return h('li', { class: 'card' },
      h('a', { class: 'card-strip', href, tabindex: '-1', 'aria-hidden': 'true' },
        p.colors.map((c) => h('span', { style: { background: `#${c}` }, title: `#${c.toUpperCase()}` }))),
      h('div', { class: 'card-body' },
        h('div', { class: 'card-title-row' }, h('h2', { class: 'card-title', title: p.name }, p.name)),
        h('div', { class: 'card-hexes' }, p.colors.map((c) => h('span', {}, c.toUpperCase()))),
        h('div', { class: 'card-tags' }, p.tags.map((t) => h('span', { class: 'chip' }, t))),
      ),
      h('div', { class: 'card-actions' },
        h('a', { class: 'btn btn--ghost', href, 'aria-label': `Open ${p.name} in the generator` }, icon('open'), 'Open'),
        saveBtn,
        h('span', { class: 'grow' }),
        iconButton('share', `Export ${p.name}`, () => exportDialog(p.colors, p.name)),
        iconButton('copy', `Copy link to ${p.name}`, () => copyText(paletteLink(p.colors), 'Link copied')),
      ),
    );
  }

  renderChips();
  renderList();
  data.listPalettes()
    .then((list) => { if (disposed) return; savedSigs = new Set(list.map(sig)); renderList(); })
    .catch(() => { /* Saved state is a nicety; the gallery works without it. */ });

  return () => { disposed = true; };
}
