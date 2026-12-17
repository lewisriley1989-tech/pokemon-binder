// Actions for one pocket: choose card, got it / still need, shop links, move, clear.
import { esc, $ } from './dom.js';
import { openSheet, toast } from './sheet.js';
import { setStatus, clearPocket, movePocket, pocketList } from '../lib/binder.js';
import { parsePricePaid, toGbp, formatGbp } from '../lib/pricing.js';
import { ebayUrl, vintedUrl } from '../lib/links.js';

export const VARIANT_LABELS = { normal: 'Normal', reverse: 'Reverse holo', holo: 'Holo', firstEdition: '1st Edition', wPromo: 'W Promo' };

export function cardDetails(card, rate) {
  const price = toGbp(card.marketEur, rate);
  return `<div class="card-detail">
    ${card.imageUrl ? `<img src="${esc(card.imageUrl)}" alt="${esc(card.name)} card" class="card-big">` : '<span class="card-big noimg">No picture</span>'}
    <div><p class="cd-name">${esc(card.name)}</p>
    <p>${esc(card.setName)} · ${esc(card.number)}</p>
    <p>${esc(card.versionLabel || VARIANT_LABELS[card.variant] || card.variant)}</p>
    <p class="cd-price">${formatGbp(price)}${card.priceNote ? ` <small>(${esc(card.priceNote)})</small>` : ''}</p></div></div>`;
}

export function openPocketSheet(app, ctx, i) {
  const { binder, save } = ctx;
  const p = pocketList(binder)[i];
  const n = i + 1;

  const actions = () => `
    <h2>Pocket ${n}${p.pokemonName ? `: ${esc(p.pokemonName)}` : ''}</h2>
    ${p.card ? cardDetails(p.card, app.rate) : ''}
    ${p.status === 'got' ? `<p class="status got">✓ Got it${p.pricePaidGbp != null ? ` · paid £${p.pricePaidGbp.toFixed(2)}` : ''}</p>` : ''}
    <div class="actions">
      ${p.pokemonName ? `<button class="btn primary" data-a="choose">${p.card ? 'Change card' : 'Choose card'}</button>` : ''}
      ${p.pokemonName && p.status !== 'got' ? '<button class="btn" data-a="got">Mark got it</button>' : ''}
      ${p.status === 'got' && p.card ? '<button class="btn" data-a="need">Mark still need</button>' : ''}
      ${p.card ? `<a class="btn" href="${esc(ebayUrl(p.card))}" target="_blank" rel="noopener">Check eBay</a>
        <a class="btn" href="${esc(vintedUrl(p.card))}" target="_blank" rel="noopener">Check Vinted</a>` : ''}
      <button class="btn" data-a="move">Move to…</button>
      ${p.pokemonName || p.card ? '<button class="btn danger" data-a="clear">Clear pocket</button>' : ''}
    </div>`;

  openSheet({
    title: `Pocket ${n}`,
    html: actions(),
    mount(panel, { close, setBody }) {
      panel.addEventListener('click', async e => {
        const a = e.target.closest('[data-a]')?.dataset.a;
        if (!a) return;
        if (a === 'choose') { close(); (await import('./picker.js')).openPicker(app, ctx, i); }
        if (a === 'need') { close(); save(setStatus(binder, i, 'need')); }
        if (a === 'clear') {
          close();
          // Toast first: offline, the save only finishes once the server confirms it.
          toast(`Pocket ${n} cleared. `, { label: 'Undo', run: () => save({ binder: { ...binder }, changed: [String(i)] }) });
          save(clearPocket(binder, i));
        }
        if (a === 'got') {
          setBody(`<h2>Got ${esc(p.pokemonName)}</h2>
            <form class="stack-form" id="got-form" novalidate>
              <div class="field"><label for="paid">Price paid (£)</label>
                <input id="paid" inputmode="decimal" autocomplete="off" placeholder="Leave blank if you already had it"></div>
              <p class="error" id="paid-err" role="alert"></p>
              <button class="btn primary">Save</button></form>`);
          $('#paid', panel).focus();
          $('#got-form', panel).addEventListener('submit', ev => {
            ev.preventDefault();
            const r = parsePricePaid($('#paid', panel).value);
            if (!r.ok) { $('#paid-err', panel).textContent = r.message; return; }
            close(); save(setStatus(binder, i, 'got', r.value));
          });
        }
        if (a === 'move') {
          setBody(`<h2>Move pocket ${n}</h2>
            <form class="stack-form" id="move-form" novalidate>
              <div class="field"><label for="move-to">Move to pocket number</label>
                <input id="move-to" type="number" inputmode="numeric" min="1" max="${binder.size + 1}"></div>
              <p class="note">If that pocket isn’t empty, the two swap places. Nothing else moves.</p>
              <p class="error" id="move-err" role="alert"></p>
              <button class="btn primary">Move</button></form>`);
          $('#move-to', panel).focus();
          $('#move-form', panel).addEventListener('submit', ev => {
            ev.preventDefault();
            const to = Number($('#move-to', panel).value);
            if (!Number.isInteger(to) || to < 1 || to > binder.size + 1 || to === n) {
              $('#move-err', panel).textContent = `Enter a pocket number from 1 to ${binder.size + 1}, other than ${n}`;
              return;
            }
            close(); save(movePocket(binder, i, to - 1));
          });
        }
      });
    },
  });
}
