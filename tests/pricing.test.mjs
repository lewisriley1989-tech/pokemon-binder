import { test } from 'node:test';
import assert from 'node:assert/strict';
import { variantPrice, toGbp, formatGbp, parsePricePaid, summary, fetchRate, FALLBACK_RATE } from '../js/lib/pricing.js';

test('variantPrice maps variants to Cardmarket fields', () => {
  assert.equal(variantPrice({ trend: 1, 'trend-holo': 3, avg: 2 }, 'reverse').eur, 3);
  assert.equal(variantPrice({ trend: 1, 'trend-holo': 3 }, 'holo').eur, 1);
  assert.equal(variantPrice({ avg: 2 }, 'normal').eur, 2);
  assert.deepEqual(variantPrice({ trend: 1 }, 'firstEdition'), { eur: 1, note: 'price for normal version' });
  assert.deepEqual(variantPrice({ trend: 1 }, 'reverse'), { eur: 1, note: 'price for normal version' });
  assert.equal(variantPrice(null, 'normal').eur, null);
});

test('toGbp and formatGbp', () => {
  assert.equal(toGbp(1, 0.85), 0.85);
  assert.equal(toGbp(null, 0.85), null);
  assert.equal(formatGbp(1.2), '~£1.20');
  assert.equal(formatGbp(null), 'No price');
});

test('parsePricePaid accepts messy input', () => {
  assert.deepEqual(parsePricePaid('£2.50'), { ok: true, value: 2.5 });
  assert.deepEqual(parsePricePaid('2,50'), { ok: true, value: 2.5 });
  assert.deepEqual(parsePricePaid(' 3 '), { ok: true, value: 3 });
  assert.deepEqual(parsePricePaid(''), { ok: true, value: null });
  assert.deepEqual(parsePricePaid('abc'), { ok: false, message: 'Enter an amount like 2.50' });
  assert.deepEqual(parsePricePaid('-1'), { ok: false, message: 'Enter an amount like 2.50' });
});

test('summary totals spend, still to buy and missing prices', () => {
  const card = eur => ({ id: 'x', marketEur: eur });
  const b = { size: 4, pockets: {
    0: { pokemonName: 'A', status: 'got', card: card(5), pricePaidGbp: 2.5 },
    1: { pokemonName: 'B', status: 'need', card: card(1), pricePaidGbp: null },
    2: { pokemonName: 'C', status: 'need', card: card(null), pricePaidGbp: null },
    3: { pokemonName: null, status: 'empty', card: null, pricePaidGbp: null },
  } };
  assert.deepEqual(summary(b, 0.85), { got: 1, total: 3, spentGbp: 2.5, toBuyGbp: 0.85, toBuyCount: 2, noPriceCount: 1 });
});

test('fetchRate falls back to 0.85 on failure', async () => {
  assert.equal(FALLBACK_RATE, 0.85);
  assert.equal(await fetchRate(() => Promise.reject(new Error('offline'))), 0.85);
  assert.equal(await fetchRate(async () => ({ ok: false, json: async () => ({}) })), 0.85);
  assert.equal(await fetchRate(async () => ({ ok: true, json: async () => ({ rates: { GBP: 0.84 } }) })), 0.84);
});

test('summary treats a picked card as still to buy even if stored status lags', () => {
  const b = { size: 1, pockets: { 0: { pokemonName: 'A', status: 'empty', card: { id: 'x', marketEur: 2 }, pricePaidGbp: null } } };
  assert.equal(summary(b, 0.5).toBuyCount, 1);
  assert.equal(summary(b, 0.5).toBuyGbp, 1);
});
