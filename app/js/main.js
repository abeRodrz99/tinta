// Hash router and app shell wiring.
import { parsePaletteSlug } from './color.js';
import { mountGenerator } from './generator.js';
import { mountLibrary } from './library.js';
import { mountExplore } from './explore.js';
import { h } from './ui.js';

const main = document.getElementById('main');
let unmount = null;

function parse() {
  const raw = location.hash.replace(/^#/, '') || '/generate';
  const [path, qs] = raw.split('?');
  const params = new URLSearchParams(qs ?? '');
  const parts = path.split('/').filter(Boolean);
  return { parts, params };
}

function setNav(name) {
  document.querySelectorAll('.nav a').forEach((a) => {
    if (a.dataset.route === name) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}

function route() {
  unmount?.();
  unmount = null;
  const { parts, params } = parse();
  const [section, slug] = parts;

  if (section === 'generate') {
    const colors = slug ? parsePaletteSlug(slug) : null;
    if (slug && !colors) {
      // A broken link should still land somewhere useful.
      history.replaceState(null, '', '#/generate');
    }
    setNav('generate');
    document.title = 'Generator · Tinta';
    unmount = mountGenerator(main, { colors, sourceId: params.get('from') });
  } else if (section === 'explore') {
    setNav('explore');
    document.title = 'Explore · Tinta';
    unmount = mountExplore(main, { tag: slug });
  } else if (section === 'palettes') {
    setNav('palettes');
    document.title = 'Your palettes · Tinta';
    unmount = mountLibrary(main);
  } else {
    setNav(null);
    document.title = 'Not found · Tinta';
    main.replaceChildren(h('div', { class: 'page' }, h('div', { class: 'state' },
      h('h1', {}, 'This page doesn’t exist'),
      h('p', {}, 'The link may be mistyped or out of date.'),
      h('a', { class: 'btn btn--primary', href: '#/generate' }, 'Go to the generator'))));
  }
}

window.addEventListener('hashchange', route);
route();
