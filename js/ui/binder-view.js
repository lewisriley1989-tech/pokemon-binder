// Placeholder until Task 8.
import { esc } from './dom.js';
export function renderBinder(el, app, id) {
  return app.store.watchBinder(id, b => { el.innerHTML = b ? `<h1>${esc(b.name)}</h1>` : '<p>Binder not found</p>'; });
}
