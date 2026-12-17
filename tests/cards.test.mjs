import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fixtureName } from '../scripts/fetch-fixtures.mjs';
import { createCardClient, toCardPick } from '../js/lib/cards.js';

function fakeFetch() {
  const calls = [];
  const fn = async url => {
    calls.push(url);
    const f = new URL('./fixtures/' + fixtureName(url), import.meta.url);
    if (!existsSync(f)) return { ok: false, status: 404, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => JSON.parse(readFileSync(f)) };
  };
  fn.calls = calls;
  return fn;
}
const diglett = { dex: 50, name: 'Diglett' };

test('listForPokemon finds every printed Diglett, newest set first, no digital-only cards', async () => {
  const c = createCardClient(fakeFetch());
  const list = await c.listForPokemon(diglett);
  assert.ok(list.some(x => x.name === 'Alolan Diglett'));
  assert.ok(list.some(x => x.id === 'base1-47'));
  assert.ok(!list.some(x => /^(A\d|B\d|P-A)/.test(x.id)), 'TCG Pocket cards excluded');
  assert.ok(list.findIndex(x => x.id === 'sv03.5-050') < list.findIndex(x => x.id === 'base1-47'));
  assert.equal(list.find(x => x.id === 'base1-47').imageUrl, 'https://assets.tcgdex.net/en/base/base1/47/low.webp');
  assert.equal(list.find(x => x.id === '2017sm-9').imageUrl, null);
});

test('listForPokemon is cached per Pokémon', async () => {
  const f = fakeFetch();
  const c = createCardClient(f);
  await c.listForPokemon(diglett);
  const n = f.calls.length;
  await c.listForPokemon(diglett);
  assert.equal(f.calls.length, n);
});

test('getCard: Base Set Diglett has separately priced versions', async () => {
  const card = await createCardClient(fakeFetch()).getCard('base1-47');
  assert.equal(card.setName, 'Base Set');
  assert.equal(card.number, '47/102');
  assert.equal(card.imageUrl, 'https://assets.tcgdex.net/en/base/base1/47/high.webp');
  const unl = card.versions.find(v => v.label === 'Normal · Unlimited');
  const first = card.versions.find(v => v.label === 'Normal · Shadowless · 1st Edition');
  assert.equal(unl.priceEur, 0.52); // value in the saved fixture
  assert.equal(first.priceEur, 21.85);
  assert.equal(first.variant, 'firstEdition');
  assert.equal(first.priceNote, null);
});

test('getCard: modern card has Normal and Reverse holo with reverse priced from trend-holo', async () => {
  const card = await createCardClient(fakeFetch()).getCard('sv03.5-050');
  assert.equal(card.number, '050/165');
  assert.deepEqual(card.versions.map(v => [v.label, v.priceEur]), [['Normal', 0.05], ['Reverse holo', 0.27]]);
});

test('getCard: version without its own price falls back to the card price', async () => {
  const card = await createCardClient(fakeFetch()).getCard('xy10-36');
  assert.deepEqual(card.versions.map(v => [v.label, v.priceEur]), [['Normal', 0.12]]);
  const promo = await createCardClient(fakeFetch()).getCard('2017sm-9');
  assert.equal(promo.imageUrl, null);
  assert.deepEqual(promo.versions.map(v => v.label), ['Holo']);
});

test('toCardPick stores the chosen version and its price', async () => {
  const card = await createCardClient(fakeFetch()).getCard('sv03.5-050');
  const pick = toCardPick(card, 'reverse');
  assert.deepEqual(pick, {
    id: 'sv03.5-050', name: 'Diglett', setName: '151', number: '050/165',
    imageUrl: 'https://assets.tcgdex.net/en/sv/sv03.5/050/high.webp',
    variant: 'reverse', versionKey: 'reverse', versionLabel: 'Reverse holo', marketEur: 0.27, priceNote: null,
  });
});

test('network failure becomes CARD_DB_UNREACHABLE and is not cached', async () => {
  let down = true;
  const ok = fakeFetch();
  const c = createCardClient(url => (down ? Promise.reject(new TypeError('Failed to fetch')) : ok(url)));
  await assert.rejects(c.listForPokemon(diglett), /CARD_DB_UNREACHABLE/);
  down = false;
  assert.ok((await c.listForPokemon(diglett)).length > 10);
});
