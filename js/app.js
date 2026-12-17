import { getStore, isDemo } from './store/index.js';
import { fetchRate, FALLBACK_RATE } from './lib/pricing.js';
import { renderHome } from './ui/home.js';
import { renderNewBinder } from './ui/new-binder.js';
import { renderBinder } from './ui/binder-view.js';
import { $ } from './ui/dom.js';
import { createCardClient } from './lib/cards.js';

const el = $('#app');
const demo = isDemo();
const app = {
  demo, store: null, cards: createCardClient(), user: null, pokedex: [], rate: FALLBACK_RATE, cleanup: null,
  href: route => '#' + (demo ? 'demo-' : '') + route,
  go: route => { location.hash = app.href(route); },
  route: () => location.hash.replace(/^#/, '').replace(/^demo-?/, '') || 'home',
};

async function render() {
  app.cleanup?.(); app.cleanup = null;
  document.getElementById('sheet-root').innerHTML = '';
  if (!app.user) return renderSignIn();
  const r = app.route();
  window.scrollTo(0, 0);
  try {
    if (r === 'new') renderNewBinder(el, app);
    else if (r.startsWith('b-')) app.cleanup = renderBinder(el, app, r.slice(2));
    else await renderHome(el, app);
  } catch (e) {
    console.error(e);
    el.innerHTML = '<div class="empty"><p><strong>Something went wrong.</strong></p><p>Check your connection and refresh the page.</p></div>';
  }
}

function renderSignIn() {
  el.innerHTML = `<section class="signin">
    <span class="ball big" aria-hidden="true"></span>
    <h1>Plan your Pokémon binders</h1>
    <p>Pick the exact card for every pocket, see what it’s worth and track what you’ve spent. Your binders are saved to your Google account so they’re on your phone and laptop.</p>
    <button class="btn primary" id="google">Sign in with Google</button>
    <p class="error" id="signin-error" role="alert"></p></section>`;
  $('#google').onclick = async () => {
    try { await app.store.signIn(); }
    catch { $('#signin-error').textContent = 'Sign-in didn’t work. Please try again.'; }
  };
}

async function boot() {
  $('#brand').href = app.href('home');
  $('#demo-tag').hidden = !demo;
  const [store, pokedex] = await Promise.all([
    getStore(),
    fetch('js/data/pokedex.json').then(r => r.json()),
  ]);
  Object.assign(app, { store, pokedex });
  fetchRate().then(r => { app.rate = r; });
  let first = true;
  store.onUser(u => {
    app.user = u;
    $('#sign-out').hidden = !u || demo;
    if (!first || u || !demo) render();
    first = false;
  });
  $('#sign-out').onclick = () => store.signOut();
  if (demo) await store.signIn();
  addEventListener('hashchange', render);
}

if (demo) window.binderApp = app; // lets the browser tests reach the demo store

boot().catch(e => {
  console.error(e);
  el.innerHTML = '<div class="empty"><p><strong>Couldn’t start the app.</strong></p><p>Check your connection and refresh.</p></div>';
});
