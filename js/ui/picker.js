// Card picker: every English card for a Pokémon, then the exact version.
import { esc, $ } from './dom.js';
import { openSheet } from './sheet.js';
import { pocketList, setCard } from '../lib/binder.js';
import { toCardPick, mapLimit } from '../lib/cards.js';
import { toGbp, formatGbp } from '../lib/pricing.js';
import { searchNames } from '../lib/pokedex.js';

const minPrice = card => {
  const ps = card?.versions.map(v => v.priceEur).filter(p => p != null) ?? [];
  return ps.length ? Math.min(...ps) : null;
};

export function openPicker(app, { binder, save }, i) {
  const current = pocketList(binder)[i];
  const s = {
    entry: app.pokedex[(current.dex ?? 1) - 1] ?? app.pokedex.find(e => e.name === current.pokemonName),
    sort: 'newest', list: null, error: false, observer: null,
  };
  const price = eur => formatGbp(toGbp(eur, app.rate));

  openSheet({
    title: `Choose a card for pocket ${i + 1}`,
    html: '',
    autofocus: false,
    mount(panel, { close, setBody }) {
      panel.classList.add('wide');
      const body = () => $('.sheet-body', panel);

      function tileInfo(tile, card) {
        if (!card) return;
        $('.tset', tile).textContent = `${card.setName} · ${card.number}`;
        const p = minPrice(card);
        $('.tprice', tile).textContent = p == null ? 'No price' : `from ${price(p)}`;
      }

      function tilesHtml(list) {
        return list.map(c => `<button class="tile" data-id="${esc(c.id)}" aria-label="${esc(c.name)} (${esc(c.id)})">
          <span class="timg">${c.imageUrl ? `<img src="${esc(c.imageUrl)}" alt="" loading="lazy">` : '<span class="noimg">No picture</span>'}</span>
          <span class="tname">${esc(c.name)}</span><span class="tset">&nbsp;</span><span class="tprice">&nbsp;</span></button>`).join('');
      }

      async function sorted() {
        const list = [...s.list];
        if (s.sort === 'oldest') return list.reverse();
        if (s.sort !== 'cheapest') return list;
        let done = 0;
        const cards = await mapLimit(list, 6, async c => {
          const card = await app.cards.getCard(c.id).catch(() => null);
          const el = $('#pk-progress', panel);
          if (el) el.textContent = `Loading prices ${++done} / ${list.length}…`;
          return card;
        });
        const val = k => minPrice(cards[k]) ?? Infinity;
        return list.map((c, k) => [c, val(k)]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
      }

      async function drawList() {
        s.observer?.disconnect();
        const res = $('#pk-res', panel);
        if (s.error) {
          res.innerHTML = `<div class="empty small"><p><strong>Couldn’t reach the card database.</strong></p>
            <p>Check your signal and try again.</p><button class="btn" id="pk-retry">Retry</button></div>`;
          $('#pk-retry', panel).onclick = load;
          return;
        }
        if (!s.list) { res.innerHTML = `<div class="tiles">${'<span class="tile skeleton"></span>'.repeat(6)}</div>`; return; }
        if (!s.list.length) { res.innerHTML = `<p class="empty small">No cards found for ${esc(s.entry.name)}</p>`; return; }
        $('#pk-count', panel).textContent = `${s.list.length} cards`;
        if (s.sort === 'cheapest') res.innerHTML = '<p class="note" id="pk-progress">Loading prices…</p>';
        const list = await sorted();
        res.innerHTML = `<div class="tiles">${tilesHtml(list)}</div>`;
        s.observer = new IntersectionObserver(entries => {
          for (const en of entries) {
            if (!en.isIntersecting) continue;
            s.observer.unobserve(en.target);
            app.cards.getCard(en.target.dataset.id).then(c => tileInfo(en.target, c), () => {});
          }
        }, { rootMargin: '200px' });
        res.querySelectorAll('.tile').forEach(t => s.observer.observe(t));
      }

      async function load() {
        s.error = false; s.list = null; drawList();
        try { s.list = await app.cards.listForPokemon(s.entry); }
        catch { s.error = true; }
        drawList();
      }

      function drawSearchView() {
        setBody(`<h2>Choose a card for pocket ${i + 1}</h2>
          <div class="field"><label for="pk-q">Search Pokémon</label>
            <input id="pk-q" type="search" autocomplete="off" value="${esc(s.entry.name)}"></div>
          <div class="choices" id="pk-sugg"></div>
          <div class="pk-bar"><span id="pk-count"></span>
            <label class="sort">Sort <select id="pk-sort">
              <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
              <option value="cheapest">Cheapest first</option></select></label></div>
          <div id="pk-res"></div>`);
        $('#pk-sort', panel).value = s.sort;
        $('#pk-sort', panel).onchange = e => { s.sort = e.target.value; drawList(); };
        const q = $('#pk-q', panel);
        q.addEventListener('input', () => {
          const found = q.value.trim() ? searchNames(app.pokedex, q.value) : [];
          $('#pk-sugg', panel).innerHTML = found.map(e => `<button class="btn small" data-dex="${e.dex}">${esc(e.name)}</button>`).join('');
        });
        $('#pk-sugg', panel).addEventListener('click', e => {
          const b = e.target.closest('[data-dex]');
          if (!b) return;
          s.entry = app.pokedex[Number(b.dataset.dex) - 1];
          q.value = s.entry.name;
          $('#pk-sugg', panel).innerHTML = '';
          $('#pk-count', panel).textContent = '';
          load();
        });
        $('#pk-res', panel).addEventListener('click', e => {
          const t = e.target.closest('.tile[data-id]');
          if (t) drawCard(t.dataset.id);
        });
        if (s.list) drawList(); else load();
      }

      async function drawCard(id) {
        s.observer?.disconnect();
        setBody('<p class="note">Loading card…</p>');
        let card;
        try { card = await app.cards.getCard(id); } catch { card = undefined; }
        if (!card) {
          setBody(`<button class="link" id="pk-back">← All cards</button>
            <div class="empty small"><p><strong>Couldn’t reach the card database.</strong></p><button class="btn" id="pk-retry">Retry</button></div>`);
          $('#pk-back', panel).onclick = drawSearchView;
          $('#pk-retry', panel).onclick = () => drawCard(id);
          return;
        }
        const chosen = current.card?.id === id ? current.card.versionKey : card.versions[0].key;
        setBody(`<button class="link" id="pk-back">← All cards</button>
          <div class="card-detail">
            ${card.imageUrl ? `<img class="card-big" src="${esc(card.imageUrl)}" alt="${esc(card.name)} card">` : '<span class="card-big noimg">No picture</span>'}
            <div><p class="cd-name">${esc(card.name)}</p><p>${esc(card.setName)} · ${esc(card.number)}</p></div></div>
            <fieldset class="versions"><legend>Which version?</legend>
              ${card.versions.map(v => `<label class="version"><input type="radio" name="ver" value="${esc(v.key)}" ${v.key === chosen ? 'checked' : ''}>
                <span>${esc(v.label)}</span><strong>${price(v.priceEur)}</strong>
                ${v.priceNote ? `<small>${esc(v.priceNote)}</small>` : ''}</label>`).join('')}
            </fieldset>
          <div class="actions"><button class="btn primary" id="pk-put">Put in pocket</button></div>`);
        $('#pk-back', panel).onclick = drawSearchView;
        $('#pk-put', panel).onclick = () => {
          const key = panel.querySelector('input[name=ver]:checked')?.value;
          const r = setCard(binder, i, toCardPick(card, key));
          if (r.binder.pockets[i].dex !== s.entry.dex) {
            r.binder.pockets[i] = { ...r.binder.pockets[i], pokemonName: s.entry.name, dex: s.entry.dex };
            r.changed.push(`${i}.pokemonName`, `${i}.dex`);
          }
          close();
          save(r);
        };
      }

      drawSearchView();
    },
  });
}
