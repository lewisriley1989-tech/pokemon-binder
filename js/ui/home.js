import { esc, plural } from './dom.js';
import { pageCount } from '../lib/layout.js';

export async function renderHome(el, app) {
  const binders = await app.store.listBinders();
  el.innerHTML = `
    <section class="hero">
      <h1>My binders</h1>
      <a class="btn primary" href="${app.href('new')}">New binder</a>
    </section>
    ${binders.length ? `<ul class="binder-list">${binders.map(b => `
      <li><a class="binder-tile" href="${app.href('b-' + b.id)}">
        <span class="spine" aria-hidden="true"></span>
        <span class="bt-name">${esc(b.name)}</span>
        <span class="bt-meta">${plural(b.size, 'pocket')} · ${plural(pageCount(b.size), 'page')}</span>
      </a></li>`).join('')}</ul>`
    : `<div class="empty"><p><strong>No binders yet</strong></p>
        <p>Start with a region like Kanto, a type, or your own theme.</p>
        <a class="btn primary" href="${app.href('new')}">New binder</a></div>`}`;
}
