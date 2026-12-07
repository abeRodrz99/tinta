// S04 Saved palettes: list, search, open, rename, export, copy link, delete with undo.
import { h, icon, iconButton, toast, copyText, paletteFormDialog } from './ui.js';
import { exportDialog, paletteLink, downloadBlob } from './export.js';
import * as data from './data.js';

const dateFmt = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

export function mountLibrary(root) {
  let palettes = [];
  let query = '';
  let openMenu = null;
  let disposed = false;

  const countEl = h('span', { class: 'count', 'aria-live': 'polite' });
  const search = h('input', {
    class: 'input search', type: 'search', id: 'lib-search', placeholder: 'Name or tag', autocomplete: 'off',
    oninput: (e) => { query = e.target.value.trim().toLowerCase(); renderList(); },
  });
  const body = h('div', { id: 'lib-body' });

  root.replaceChildren(h('div', { class: 'page' },
    h('div', { class: 'page-head' },
      h('div', {}, h('h1', {}, 'Your palettes'), countEl),
      h('div', { class: 'grow' }),
      h('div', { class: 'field' }, h('label', { for: 'lib-search', class: 'visually-hidden' }, 'Search your palettes'), search),
      h('button', { type: 'button', class: 'btn', onclick: backup, title: 'Download every saved palette as one file' }, icon('download'), 'Back up'),
      h('label', { class: 'btn', for: 'lib-restore', title: 'Add palettes from a backup file' }, icon('upload'), 'Restore'),
      h('input', { type: 'file', id: 'lib-restore', class: 'visually-hidden', accept: '.json,application/json', onchange: restore }),
      h('a', { class: 'btn btn--primary', href: '#/generate' }, icon('plus'), 'New palette'),
    ),
    body,
  ));

  function closeMenu() {
    if (!openMenu) return;
    openMenu.list.remove();
    openMenu.trigger.setAttribute('aria-expanded', 'false');
    openMenu = null;
  }
  const onDocClick = (e) => { if (openMenu && !openMenu.wrap.contains(e.target)) closeMenu(); };
  document.addEventListener('click', onDocClick);

  function renderLoading() {
    countEl.textContent = 'Loading…';
    search.disabled = true;
    body.replaceChildren(h('ul', { class: 'grid', 'aria-busy': 'true', 'aria-label': 'Loading palettes' },
      Array.from({ length: 6 }, () => h('li', { class: 'card', 'aria-hidden': 'true' },
        h('div', { class: 'card-strip skeleton' }),
        h('div', { class: 'card-body' }, h('div', { class: 'skeleton skeleton-line' }), h('div', { class: 'skeleton skeleton-line short' })),
      ))));
  }

  function renderError(err) {
    countEl.textContent = '';
    body.replaceChildren(h('div', { class: 'state state--error', role: 'alert' },
      h('h2', {}, 'We couldn’t load your palettes'),
      h('p', {}, err?.message || 'Your browser storage could not be read.'),
      h('button', { type: 'button', class: 'btn', onclick: load }, 'Try again'),
    ));
  }

  function matches(p) {
    if (!query) return true;
    return p.name.toLowerCase().includes(query) || p.tags.some((t) => t.includes(query))
      || p.colors.some((c) => c.includes(query.replace('#', '')));
  }

  function renderList() {
    closeMenu();
    search.disabled = palettes.length === 0;
    if (palettes.length === 0) {
      countEl.textContent = '';
      body.replaceChildren(h('div', { class: 'state' },
        h('div', { class: 'state-art', 'aria-hidden': 'true' }, h('span'), h('span'), h('span'), h('span')),
        h('h2', {}, 'Nothing saved yet'),
        h('p', {}, 'Make a palette in the generator and press Save. It will show up here.'),
        h('div', { class: 'dialog-actions' },
          h('a', { class: 'btn', href: '#/explore' }, 'Browse premade palettes'),
          h('a', { class: 'btn btn--primary', href: '#/generate' }, 'Open the generator')),
      ));
      return;
    }
    const shown = palettes.filter(matches);
    countEl.textContent = query
      ? `${shown.length} of ${palettes.length} match`
      : `${palettes.length} saved`;
    if (shown.length === 0) {
      body.replaceChildren(h('div', { class: 'state' },
        h('h2', {}, 'No matches'),
        h('p', {}, `Nothing is named or tagged “${query}”.`),
        h('button', { type: 'button', class: 'btn', onclick: () => { search.value = ''; query = ''; renderList(); search.focus(); } }, 'Clear search'),
      ));
      return;
    }
    body.replaceChildren(h('ul', { class: 'grid' }, shown.map(card)));
  }

  function openHref(p) { return `#/generate/${p.colors.join('-')}?from=${p.id}`; }

  function card(p) {
    const menuBtn = iconButton('dots', `More actions for ${p.name}`, (e) => {
      e.stopPropagation();
      if (openMenu?.id === p.id) { closeMenu(); return; }
      closeMenu();
      const items = [
        ['Rename', () => rename(p)],
        ['Export', () => exportDialog(p.colors, p.name)],
        ['Copy link', () => copyText(paletteLink(p.colors), 'Link copied')],
        ['Delete', () => remove(p), 'danger'],
      ];
      const list = h('ul', { class: 'menu-list', role: 'menu', 'aria-label': `Actions for ${p.name}` },
        items.map(([label, fn, cls]) => h('li', { role: 'none' }, h('button', {
          type: 'button', role: 'menuitem', class: cls, tabindex: '-1',
          onclick: () => { closeMenu(); fn(); },
        }, label))));
      list.addEventListener('keydown', (ev) => {
        const btns = [...list.querySelectorAll('button')];
        const k = btns.indexOf(document.activeElement);
        if (ev.key === 'ArrowDown') { ev.preventDefault(); btns[(k + 1) % btns.length].focus(); }
        if (ev.key === 'ArrowUp') { ev.preventDefault(); btns[(k - 1 + btns.length) % btns.length].focus(); }
        if (ev.key === 'Escape' || ev.key === 'Tab') { closeMenu(); if (ev.key === 'Escape') menuBtn.focus(); }
      });
      wrap.append(list);
      menuBtn.setAttribute('aria-expanded', 'true');
      openMenu = { id: p.id, list, trigger: menuBtn, wrap };
      list.querySelector('button').focus();
    }, { attrs: { 'aria-haspopup': 'menu', 'aria-expanded': 'false' } });
    const wrap = h('div', { class: 'menu' }, menuBtn);

    return h('li', { class: 'card' },
      h('a', { class: 'card-strip', href: openHref(p), 'aria-label': `Open ${p.name} in the generator`, tabindex: '-1' },
        p.colors.map((c) => h('span', { style: { background: `#${c}` }, title: `#${c.toUpperCase()}` }))),
      h('div', { class: 'card-body' },
        h('div', { class: 'card-title-row' },
          h('h2', { class: 'card-title', title: p.name }, p.name),
          wrap),
        h('div', { class: 'card-meta' }, `${p.colors.length} colours · edited ${dateFmt.format(p.updatedAt)}`),
        p.tags.length ? h('div', { class: 'card-tags' }, p.tags.map((t) => h('span', { class: 'chip' }, t))) : null,
      ),
      h('div', { class: 'card-actions' },
        h('a', { class: 'btn btn--ghost', href: openHref(p) }, icon('open'), 'Open'),
      ),
    );
  }

  async function rename(p) {
    const updated = await paletteFormDialog({
      title: 'Edit palette details', colors: p.colors, initial: p, submitLabel: 'Save changes',
      submit: ({ name, tags }) => data.updatePalette(p.id, { name, tags }),
    });
    if (!updated) return;
    palettes = palettes.map((x) => (x.id === p.id ? updated : x)).sort((a, b) => b.updatedAt - a.updatedAt);
    renderList();
    toast('Changes saved');
  }

  async function remove(p) {
    const before = palettes;
    palettes = palettes.filter((x) => x.id !== p.id);
    renderList();
    try {
      await data.deletePalette(p.id);
      toast(`Deleted “${p.name.length > 30 ? `${p.name.slice(0, 30)}…` : p.name}”`, {
        label: 'Undo',
        onClick: async () => {
          await data.restorePalette(p);
          if (!disposed) { palettes = [p, ...palettes.filter((x) => x.id !== p.id)].sort((a, b) => b.updatedAt - a.updatedAt); renderList(); }
        },
      });
    } catch (err) {
      palettes = before;
      renderList();
      toast(`Couldn't delete: ${err.message}`);
    }
  }

  async function backup() {
    try {
      const payload = await data.exportAll();
      if (!payload.palettes.length) { toast('Nothing to back up yet.'); return; }
      const day = new Date().toISOString().slice(0, 10);
      downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), `tinta-backup-${day}.json`);
    } catch (err) {
      toast(`Couldn't back up: ${err.message}`);
    }
  }

  async function restore(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      if (file.size > 5_000_000) throw new Error('That file is too big to be a backup.');
      let payload;
      try { payload = JSON.parse(await file.text()); } catch { throw new Error('That file is not valid JSON.'); }
      const { added, skipped, invalid } = await data.importPalettes(payload);
      const parts = [`${added} added`];
      if (skipped) parts.push(`${skipped} already here`);
      if (invalid) parts.push(`${invalid} unreadable`);
      toast(`Restore: ${parts.join(', ')}`);
      if (added) load();
    } catch (err) {
      toast(`Couldn't restore: ${err.message}`);
    }
  }

  async function load() {
    renderLoading();
    try {
      palettes = await data.listPalettes();
      if (!disposed) renderList();
    } catch (err) {
      if (!disposed) renderError(err);
    }
  }

  load();
  return () => { disposed = true; document.removeEventListener('click', onDocClick); };
}
