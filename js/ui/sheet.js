// Bottom sheet (phone) / centred dialog (laptop), plus a small toast.
import { $ } from './dom.js';

export function openSheet({ title, html, mount, autofocus = true }) {
  const root = $('#sheet-root');
  const prev = document.activeElement;
  root.innerHTML = `<div class="backdrop" data-close></div>
    <div class="sheet" tabindex="-1" role="dialog" aria-modal="true" aria-label="${title.replace(/"/g, '&quot;')}">
      <button class="close" data-close aria-label="Close">×</button>
      <div class="sheet-body">${html}</div></div>`;
  const panel = $('.sheet', root);
  const close = () => {
    root.innerHTML = '';
    removeEventListener('keydown', onKey);
    prev?.focus?.({ preventScroll: true });
  };
  const onKey = e => { if (e.key === 'Escape') close(); };
  addEventListener('keydown', onKey);
  root.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', close));
  const setBody = h => { $('.sheet-body', panel).innerHTML = h; };
  mount?.(panel, { close, setBody });
  const target = autofocus ? panel.querySelector('input, .sheet-body button, .sheet-body a') : null;
  (target || panel).focus({ preventScroll: true });
  return close;
}

let toastTimer;
export function toast(message, action) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.innerHTML = '';
  t.append(message);
  if (action) {
    const b = document.createElement('button');
    b.className = 'link'; b.textContent = action.label;
    b.onclick = () => { action.run(); t.hidden = true; };
    t.append(b);
  }
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 6000);
}
