import { esc, $, $$, plural } from './dom.js';
import { REGIONS, TYPES, IDEAS, presetDex } from '../lib/presets.js';
import { newBinder } from '../lib/binder.js';
import { pageCount } from '../lib/layout.js';

const KINDS = [
  { id: 'region', label: 'Region', help: 'Every Pokémon from one region, in Pokédex order' },
  { id: 'type', label: 'Type', help: 'Every Pokémon of one type. Remove any you don’t want' },
  { id: 'idea', label: 'Ideas', help: 'Ready-made themes to get you going' },
  { id: 'blank', label: 'Blank', help: 'Empty binder for your own theme. Add Pokémon one by one' },
];
const optionsFor = kind =>
  kind === 'region' ? REGIONS.map(r => ({ id: r.id, label: r.label }))
  : kind === 'type' ? TYPES.map(t => ({ id: t, label: t }))
  : kind === 'idea' ? IDEAS.map(i => ({ id: i.id, label: i.label, note: i.note }))
  : [];

export function renderNewBinder(el, app) {
  const s = { kind: 'region', id: 'kanto', nameEdited: false };
  el.innerHTML = `
    <section class="hero"><h1>New binder</h1></section>
    <form class="panel" id="nb-form" novalidate>
      <fieldset class="kinds"><legend>Start from</legend>
        ${KINDS.map(k => `<label class="kind"><input type="radio" name="kind" value="${k.id}" ${k.id === s.kind ? 'checked' : ''}>
          <span><strong>${k.label}</strong><small>${k.help}</small></span></label>`).join('')}
      </fieldset>
      <div id="choose-wrap" class="field"><label for="nb-choose">Choose</label><select id="nb-choose"></select></div>
      <p id="nb-note" class="note"></p>
      <div class="field"><label for="nb-name">Binder name</label>
        <input id="nb-name" maxlength="60" autocomplete="off"></div>
      <p id="nb-preview" class="preview"></p>
      <p id="nb-error" class="error" role="alert"></p>
      <button class="btn primary" id="nb-create">Create binder</button>
    </form>`;
  const sel = $('#nb-choose', el), name = $('#nb-name', el);

  function update(resetOptions) {
    const opts = optionsFor(s.kind);
    if (resetOptions) {
      sel.innerHTML = opts.map(o => `<option value="${esc(o.id)}">${esc(o.label)}</option>`).join('');
      s.id = opts[0]?.id ?? null;
    }
    $('#choose-wrap', el).hidden = !opts.length;
    const opt = opts.find(o => o.id === s.id);
    $('#nb-note', el).textContent = opt?.note ?? '';
    if (!s.nameEdited) name.value = opt?.label ?? (s.kind === 'blank' ? 'My binder' : '');
    const n = presetDex(app.pokedex, { kind: s.kind, id: s.id }).length;
    $('#nb-preview', el).textContent = `${plural(n, 'pocket')} · ${plural(pageCount(n), 'page')}`;
  }
  $$('input[name=kind]', el).forEach(r => r.addEventListener('change', () => { s.kind = r.value; update(true); }));
  sel.addEventListener('change', () => { s.id = sel.value; update(false); });
  name.addEventListener('input', () => { s.nameEdited = name.value.trim() !== ''; });
  $('#nb-form', el).addEventListener('submit', async e => {
    e.preventDefault();
    const nm = name.value.trim();
    if (!nm) { $('#nb-error', el).textContent = 'Give your binder a name'; return; }
    const btn = $('#nb-create', el);
    btn.disabled = true;
    try {
      const dex = presetDex(app.pokedex, { kind: s.kind, id: s.id });
      const id = await app.store.createBinder(newBinder(nm, dex.map(d => app.pokedex[d - 1])));
      app.go('b-' + id);
    } catch (err) {
      $('#nb-error', el).textContent = 'Couldn’t save the binder. Check your connection and try again.';
      btn.disabled = false;
    }
  });
  update(true);
}
