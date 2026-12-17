import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { REGIONS, TYPES, IDEAS, presetDex } from '../js/lib/presets.js';

const pokedex = JSON.parse(readFileSync(new URL('../js/data/pokedex.json', import.meta.url)));

test('Kanto preset is dex 1-151 in order', () => {
  const d = presetDex(pokedex, { kind: 'region', id: 'kanto' });
  assert.equal(d.length, 151);
  assert.deepEqual(d.slice(0, 3), [1, 2, 3]);
});

test('regions cover 1-1025 and there are 18 types', () => {
  assert.equal(REGIONS[0].id, 'kanto');
  assert.equal(REGIONS.at(-1).to, 1025);
  assert.equal(TYPES.length, 18);
});

test('type preset includes only that type', () => {
  const d = presetDex(pokedex, { kind: 'type', id: 'Water' });
  assert.ok(d.includes(7));
  assert.ok(!d.includes(1));
});

test('blank preset is empty', () => {
  assert.deepEqual(presetDex(pokedex, { kind: 'blank' }), []);
});

test('ideas: eeveelutions, forest, legendaries', () => {
  assert.deepEqual(presetDex(pokedex, { kind: 'idea', id: 'eeveelutions' }), [133, 134, 135, 136, 196, 197, 470, 471, 700]);
  const forest = presetDex(pokedex, { kind: 'idea', id: 'forest' });
  assert.ok(forest.includes(1) && forest.includes(10)); // Bulbasaur (Grass), Caterpie (Bug)
  assert.ok(!forest.includes(7));
  const leg = presetDex(pokedex, { kind: 'idea', id: 'legendaries' });
  assert.ok(leg.includes(150) && leg.includes(151) && !leg.includes(25));
  assert.ok(IDEAS.some(i => i.id === 'starters'));
});
