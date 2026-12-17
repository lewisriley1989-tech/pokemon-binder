import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normaliseName, findByName, searchNames } from '../js/lib/pokedex.js';

const list = JSON.parse(readFileSync(new URL('../js/data/pokedex.json', import.meta.url)));

test('pokedex has all 1025 species in dex order', () => {
  assert.equal(list.length, 1025);
  assert.deepEqual(list[0], { dex: 1, name: 'Bulbasaur', types: ['Grass', 'Poison'], region: 'Kanto', legendary: false });
  assert.equal(list[150].dex, 151);
  assert.equal(list[150].legendary, true); // Mew is mythical
});

test('normaliseName ignores case, punctuation, accents and gender symbols', () => {
  assert.equal(normaliseName("Farfetch'd"), 'farfetchd');
  assert.equal(normaliseName('Flabébé'), 'flabebe');
  assert.equal(normaliseName('Nidoran♀'), 'nidoranf');
});

test('findByName handles awkward names', () => {
  assert.equal(findByName(list, 'mr mime').dex, 122);
  assert.equal(findByName(list, 'FARFETCHD').dex, 83);
  assert.equal(findByName(list, 'nidoran♀').dex, 29);
  assert.equal(findByName(list, 'flabebe').dex, 669);
  assert.equal(findByName(list, 'zzz'), null);
});

test('searchNames puts prefix matches first', () => {
  assert.equal(searchNames(list, 'dig')[0].name, 'Diglett');
  const res = searchNames(list, 'chu');
  assert.ok(res.length <= 8);
  assert.ok(res.some(e => e.name === 'Pikachu'));
});
