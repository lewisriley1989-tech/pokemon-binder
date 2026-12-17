// One binder: summary, 9-pocket pages (one at a time on phones, spreads on laptops), pocket actions.
import { esc, $, plural } from './dom.js';
import { openSheet, toast } from './sheet.js';
import { openPocketSheet } from './pocket-sheet.js';
import { pocketList, addPocket } from '../lib/binder.js';
import { pageCount, pagePockets, spreads, spreadOfPage } from '../lib/layout.js';
import { summary, toGbp, formatGbp } from '../lib/pricing.js';
import { searchNames } from '../lib/pokedex.js';
import { refreshPrices } from '../lib/cards.js';

const wideQuery = matchMedia('(min-width: 900px)');
const lastPage = {};
const smallImage = url => (url ? url.replace('/high.', '/low.') : '');

export function renderBinder(el, app, id) {
  let binder = null;
  let wide = wideQuery.matches;
  let page = lastPage[id] ?? 1;
  let refreshed = false;

  async function save({ binder: b, changed }) {
    if (!changed.length) return;
    try { await app.store.savePockets(id, b, changed); }
    catch { toast('Couldn’t save that change. Check your connection and try again.'); }
  }
  const ctx = () => ({ binder, save });

  const views = () => (wide ? spreads(pageCount(binder.size)) : Array.from({ length: pageCount(binder.size) }, (_, k) => [k + 1]));
  const viewOf = p => (wide ? spreadOfPage(p) : p - 1);
  function label(v) {
    const total = pageCount(binder.size);
    const ps = views()[v].filter(Boolean);
    return ps.length === 2 ? `Pages ${ps[0]}–${ps[1]} of ${total}` : `Page ${ps[0]} of ${total}`;
  }

  function pocketHtml(i, pockets) {
    if (i === null) return '<div class="pocket slot-none" aria-hidden="true"></div>';
    const p = pockets[i];
    const badge = p.status === 'got' ? '<span class="badge got">✓ Got</span>'
      : p.status === 'need' ? `<span class="badge need">${formatGbp(toGbp(p.card?.marketEur ?? null, app.rate))}</span>`
      : p.pokemonName ? '<span class="badge">Pick a card</span>' : '';
    const inner = p.card?.imageUrl
      ? `<img src="${esc(smallImage(p.card.imageUrl))}" alt="" loading="lazy">`
      : p.pokemonName
        ? `<span class="sil"><span class="dex">#${String(p.dex ?? '').padStart(3, '0')}</span><span class="pname">${esc(p.pokemonName)}</span></span>`
        : '<span class="sil"><span class="pname">Empty pocket</span></span>';
    const what = p.card ? `${p.card.name}, ${p.card.setName}` : p.pokemonName || 'empty';
    return `<button class="pocket s-${p.status}${p.card ? ' has-card' : ''}" data-i="${i}"
      aria-label="Pocket ${i + 1}: ${esc(what)}"><span class="pn">${i + 1}</span>${inner}${badge}</button>`;
  }

  function pageHtml(p, pockets) {
    if (p === null) return '<div class="page blank" aria-hidden="true"><span>Inside cover</span></div>';
    return `<div class="page" data-page="${p}"><div class="grid">${pagePockets(p, binder.size).map(i => pocketHtml(i, pockets)).join('')}</div>
      <p class="page-no">Page ${p}</p></div>`;
  }

  function draw() {
    const pockets = pocketList(binder);
    const s = summary(binder, app.rate);
    const pct = s.total ? Math.round((s.got / s.total) * 100) : 0;
    const total = pageCount(binder.size);
    page = Math.min(page, total);
    const vs = views();
    el.innerHTML = `
      <section class="hero binder-head">
        <div><a class="back" href="${app.href('home')}">← My binders</a><h1>${esc(binder.name)}</h1></div>
        <div class="head-actions">
          <button class="btn primary" id="add">Add Pokémon</button>
          <button class="btn icon" id="opts" aria-label="Binder options">⋯</button>
        </div>
      </section>
      <section class="summary" aria-label="Binder summary">
        <div class="sum-top"><strong>Got ${s.got} / ${s.total}</strong><span>${pct}%</span></div>
        <div class="bar"><span style="width:${pct}%"></span></div>
        <div class="sum-money">
          <span>Spent £${s.spentGbp.toFixed(2)}</span>
          <span>Still to buy ~£${s.toBuyGbp.toFixed(2)} (${plural(s.toBuyCount, 'card')})</span>
        </div>
        ${s.noPriceCount ? `<p class="note">${s.noPriceCount === 1 ? '1 card has' : `${s.noPriceCount} cards have`} no price</p>` : ''}
      </section>
      <nav class="pager" aria-label="Pages">
        <button class="btn small" id="prev" aria-label="Previous page">‹</button>
        <span id="page-label" aria-live="polite"></span>
        <button class="btn small" id="next" aria-label="Next page">›</button>
        <select id="jump" aria-label="Jump to page">${Array.from({ length: total }, (_, k) => `<option value="${k + 1}">Page ${k + 1}</option>`).join('')}</select>
      </nav>
      <div class="scroller" id="scroller">${vs.map(v => `<div class="view">${wide
        ? `<div class="spread">${v.map(p => pageHtml(p, pockets)).join('')}</div>`
        : pageHtml(v[0], pockets)}</div>`).join('')}</div>`;

    const scroller = $('#scroller', el);
    const show = v => {
      $('#page-label', el).textContent = label(v);
      $('#prev', el).disabled = v === 0;
      $('#next', el).disabled = v === vs.length - 1;
      $('#jump', el).value = String(page);
    };
    const goView = (v, smooth = true) => {
      v = Math.max(0, Math.min(vs.length - 1, v));
      page = vs[v].find(Boolean); lastPage[id] = page;
      scroller.children[v].scrollIntoView({ behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant', block: 'nearest', inline: 'start' });
      show(v);
    };
    requestAnimationFrame(() => {
      scroller.scrollLeft = scroller.clientWidth * viewOf(page);
    });
    show(viewOf(page));
    let t;
    scroller.addEventListener('scroll', () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const v = Math.round(scroller.scrollLeft / scroller.clientWidth);
        if (vs[v]) { page = vs[v].find(Boolean); lastPage[id] = page; show(v); }
      }, 80);
    });
    $('#prev', el).onclick = () => goView(viewOf(page) - 1);
    $('#next', el).onclick = () => goView(viewOf(page) + 1);
    $('#jump', el).onchange = e => { page = Number(e.target.value); goView(viewOf(page)); };
    scroller.addEventListener('click', e => {
      const b = e.target.closest('button.pocket');
      if (b) openPocketSheet(app, ctx(), Number(b.dataset.i));
    });
    addEventListener('keydown', onKeys);
    $('#add', el).onclick = openAdd;
    $('#opts', el).onclick = openOptions;
  }

  function onKeys(e) {
    if (document.querySelector('.sheet') || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return;
    if (e.key === 'ArrowRight') $('#next', el)?.click();
    if (e.key === 'ArrowLeft') $('#prev', el)?.click();
  }

  function openAdd() {
    openSheet({
      title: 'Add Pokémon',
      html: `<h2>Add Pokémon</h2>
        <div class="field"><label for="add-q">Pokémon name</label><input id="add-q" type="search" autocomplete="off" placeholder="e.g. Diglett"></div>
        <p class="note">It goes in the first empty pocket, or at the end. Nothing else moves.</p>
        <div class="choices" id="add-res"></div>`,
      mount(panel, { close }) {
        const q = $('#add-q', panel), res = $('#add-res', panel);
        q.addEventListener('input', () => {
          const found = searchNames(app.pokedex, q.value);
          res.innerHTML = q.value.trim() && !found.length ? '<p class="note">No Pokémon by that name</p>'
            : found.map(e => `<button class="btn small" data-dex="${e.dex}">${esc(e.name)}</button>`).join('');
        });
        res.addEventListener('click', e => {
          const b = e.target.closest('[data-dex]');
          if (!b) return;
          close();
          const r = addPocket(binder, app.pokedex[Number(b.dataset.dex) - 1]);
          page = Math.floor(parseInt(r.changed[0], 10) / 9) + 1; lastPage[id] = page;
          save(r);
        });
      },
    });
  }

  function openOptions() {
    openSheet({
      title: 'Binder options',
      html: `<h2>${esc(binder.name)}</h2><div class="actions">
        <button class="btn" data-a="rename">Rename</button>
        <button class="btn danger" data-a="delete">Delete binder</button></div>`,
      mount(panel, { close, setBody }) {
        panel.addEventListener('click', e => {
          const a = e.target.closest('[data-a]')?.dataset.a;
          if (a === 'rename') {
            setBody(`<h2>Rename binder</h2><form class="stack-form" id="rn" novalidate>
              <div class="field"><label for="rn-name">New name</label><input id="rn-name" maxlength="60" value="${esc(binder.name)}"></div>
              <p class="error" id="rn-err" role="alert"></p><button class="btn primary">Save</button></form>`);
            $('#rn-name', panel).focus();
            $('#rn', panel).addEventListener('submit', async ev => {
              ev.preventDefault();
              const nm = $('#rn-name', panel).value.trim();
              if (!nm) { $('#rn-err', panel).textContent = 'Give your binder a name'; return; }
              close();
              try { await app.store.renameBinder(id, nm); } catch { toast('Couldn’t rename. Try again.'); }
            });
          }
          if (a === 'delete') {
            setBody(`<h2>Delete “${esc(binder.name)}”?</h2>
              <p>This removes the binder and everything you’ve recorded in it. It can’t be undone.</p>
              <div class="actions"><button class="btn danger" data-a="confirm">Yes, delete it</button>
              <button class="btn" data-a="cancel">Cancel</button></div>`);
          }
          if (a === 'cancel') close();
          if (a === 'confirm') {
            close();
            app.store.deleteBinder(id).catch(() => toast('Couldn’t delete. Try again.'));
            app.go('home');
          }
        });
      },
    });
  }

  const onWide = () => { wide = wideQuery.matches; if (binder) draw(); };
  wideQuery.addEventListener('change', onWide);
  const showError = () => {
    el.innerHTML = `<div class="empty"><p><strong>Couldn’t load this binder.</strong></p>
      <p>Check you’re signed in with the right Google account, then refresh.</p>
      <a class="btn" href="${app.href('home')}">My binders</a></div>`;
  };
  const unwatch = app.store.watchBinder(id, b => {
    if (!b) { el.innerHTML = `<div class="empty"><p><strong>Binder not found</strong></p><a class="btn" href="${app.href('home')}">My binders</a></div>`; return; }
    binder = b;
    draw();
    if (!refreshed) {
      refreshed = true;
      refreshPrices(app.cards, b).then(r => r.changed.length && save(r), () => {});
    }
  }, showError);
  return () => { unwatch(); wideQuery.removeEventListener('change', onWide); removeEventListener('keydown', onKeys); };
}
