// Primitives: element builder, icons, toasts, clipboard, dialogs.

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

// Simple stroke icons drawn for this project (24x24 grid).
const PATHS = {
  lockOpen: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/>',
  lockClosed: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  layers: '<path d="M12 3 3 8l9 5 9-5-9-5Z"/><path d="m3 13 9 5 9-5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  left: '<path d="M15 6l-6 6 6 6"/>',
  right: '<path d="M9 6l6 6-6 6"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/>',
  share: '<path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 13v6a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6"/>',
  shuffle: '<path d="M4 7h3c5 0 5 10 10 10h3M4 17h3c2 0 3-1.5 4-3.5M15 7h5M17 4l3 3-3 3M17 14l3 3-3 3"/>',
  dots: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  open: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  mark: '<circle cx="8" cy="12" r="6"/><circle cx="16" cy="12" r="6"/>',
};

export function icon(name) {
  const span = document.createElement('span');
  span.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${PATHS[name]}</svg>`;
  return span.firstChild;
}

/** Icon-only button with an accessible name and native tooltip. */
export function iconButton(name, label, onClick, extra = {}) {
  return h('button', { type: 'button', class: `icon-btn ${extra.class ?? ''}`, 'aria-label': label, title: label, onclick: onClick, ...extra.attrs }, icon(name));
}

// ---------- toasts ----------
export function toast(message, action) {
  const region = document.getElementById('toasts');
  const el = h('div', { class: 'toast', role: 'status' }, message);
  if (action) {
    const btn = action.href
      ? h('a', { href: action.href }, action.label)
      : h('button', { type: 'button', onclick: () => { action.onClick(); el.remove(); } }, action.label);
    el.append(btn);
  }
  region.append(el);
  setTimeout(() => el.remove(), action ? 6000 : 2200);
  return el;
}

export async function copyText(text, what = 'Copied') {
  try {
    await navigator.clipboard.writeText(text);
    toast(`${what} to clipboard`);
  } catch {
    // Clipboard API blocked (e.g. insecure context): fall back to a hidden textarea.
    const ta = h('textarea', { 'aria-hidden': 'true', style: { position: 'fixed', opacity: '0' } });
    ta.value = text;
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    toast(ok ? `${what} to clipboard` : 'Could not copy. Select the text and copy it yourself.');
  }
}

// ---------- dialogs ----------
function openDialog(content, { labelledBy, onClose } = {}) {
  const dlg = h('dialog', { 'aria-labelledby': labelledBy }, content);
  dlg.addEventListener('close', () => { dlg.remove(); onClose?.(dlg.returnValue); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close('cancel'); });
  document.body.append(dlg);
  dlg.showModal();
  return dlg;
}

function strip(colors) {
  return h('div', { class: 'mini-strip', 'aria-hidden': 'true' }, colors.map((c) => h('span', { style: { background: `#${c}` } })));
}

/**
 * Name + tags form. `submit` receives {name, tags} and may throw an Error whose
 * message is shown inline. Resolves to submit's result, or null on cancel.
 */
export function paletteFormDialog({ title, colors, initial = {}, submitLabel, submit }) {
  return new Promise((resolve) => {
    let result = null;
    const nameInput = h('input', { id: 'pf-name', class: 'input', maxlength: '80', autocomplete: 'off', required: true, 'aria-describedby': 'pf-name-err' });
    nameInput.value = initial.name ?? '';
    const tagsInput = h('input', { id: 'pf-tags', class: 'input', autocomplete: 'off', 'aria-describedby': 'pf-tags-hint' });
    tagsInput.value = (initial.tags ?? []).join(', ');
    const err = h('div', { id: 'pf-name-err', class: 'field-error', 'aria-live': 'polite' });
    const submitBtn = h('button', { type: 'submit', class: 'btn btn--primary' }, submitLabel);
    const cancelBtn = h('button', { type: 'button', class: 'btn', onclick: () => dlg.close('cancel') }, 'Cancel');

    const form = h('form', { class: 'dialog-body', novalidate: true },
      h('h2', { class: 'dialog-title', id: 'pf-title' }, title),
      strip(colors),
      h('div', { class: 'field' }, h('label', { for: 'pf-name' }, 'Name'), nameInput, err),
      h('div', { class: 'field' }, h('label', { for: 'pf-tags' }, 'Tags'), tagsInput,
        h('div', { id: 'pf-tags-hint', class: 'field-hint' }, 'Optional. Separate with commas, up to 8.')),
      h('div', { class: 'dialog-actions' }, cancelBtn, submitBtn),
    );

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = nameInput.value.trim();
      if (!name) {
        err.textContent = 'Give the palette a name.';
        nameInput.setAttribute('aria-invalid', 'true');
        nameInput.focus();
        return;
      }
      nameInput.removeAttribute('aria-invalid');
      err.textContent = '';
      submitBtn.disabled = true;
      submitBtn.textContent = 'Saving…';
      try {
        result = await submit({ name, tags: tagsInput.value.split(',') });
        dlg.close('ok');
      } catch (ex) {
        err.textContent = ex.message || 'Something went wrong. Try again.';
        submitBtn.disabled = false;
        submitBtn.textContent = submitLabel;
      }
    });

    const dlg = openDialog(form, { labelledBy: 'pf-title', onClose: () => resolve(result) });
    nameInput.focus();
    nameInput.select();
  });
}

export function exportFormats(colors, name = 'palette') {
  const url = `${location.origin}${location.pathname}#/generate/${colors.join('-')}`;
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'palette';
  return {
    Link: url,
    CSS: `:root {\n${colors.map((c, i) => `  --${slug}-${i + 1}: #${c};`).join('\n')}\n}`,
    JSON: JSON.stringify({ name, colors: colors.map((c) => `#${c}`) }, null, 2),
    List: colors.map((c) => `#${c}`).join('\n'),
  };
}

export function exportDialog(colors, name) {
  const formats = exportFormats(colors, name);
  const keys = Object.keys(formats);
  let current = keys[0];
  const pre = h('pre', { class: 'code-block', id: 'ex-panel', role: 'tabpanel', tabindex: '0' });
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
    pre.textContent = formats[k];
    pre.setAttribute('aria-labelledby', `ex-tab-${k}`);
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
    h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Format' }, tabs),
    pre,
    h('div', { class: 'dialog-actions' },
      h('button', { type: 'button', class: 'btn', onclick: () => dlg.close() }, 'Close'),
      h('button', { type: 'button', class: 'btn btn--primary', onclick: () => copyText(formats[current], `${current} copied`) }, icon('copy'), 'Copy')),
  );
  const dlg = openDialog(body, { labelledBy: 'ex-title' });
  tabs[0].focus();
}
