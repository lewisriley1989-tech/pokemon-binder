import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newBinder, addPocket, clearPocket, setCard, setStatus, movePocket, pocketList } from '../js/lib/binder.js';

const E = (dex, name) => ({ dex, name });
const three = () => newBinder('Test', [E(1, 'Bulbasaur'), E(2, 'Ivysaur'), E(3, 'Venusaur')]);
const pick = { id: 'base1-44', name: 'Bulbasaur', setName: 'Base Set', number: '44', imageUrl: 'x', variant: 'normal', marketEur: 1, priceNote: null };

test('newBinder fills pockets in order, all empty status', () => {
  const b = three();
  assert.equal(b.name, 'Test');
  assert.equal(b.size, 3);
  const list = pocketList(b);
  assert.equal(list[2].pokemonName, 'Venusaur');
  assert.ok(list.every(p => p.status === 'empty' && p.card === null));
});

test('clearPocket keeps size and leaves later pockets in place', () => {
  const { binder: b, changed } = clearPocket(three(), 1);
  assert.equal(b.size, 3);
  assert.equal(pocketList(b)[1].pokemonName, null);
  assert.equal(pocketList(b)[2].pokemonName, 'Venusaur');
  assert.deepEqual(changed, ['1']);
});

test('addPocket fills first gap, else appends', () => {
  let b = clearPocket(three(), 1).binder;
  let r = addPocket(b, E(25, 'Pikachu'));
  assert.equal(pocketList(r.binder)[1].pokemonName, 'Pikachu');
  assert.deepEqual(r.changed, ['1']);
  r = addPocket(r.binder, E(26, 'Raichu'));
  assert.equal(r.binder.size, 4);
  assert.equal(pocketList(r.binder)[3].dex, 26);
});

test('setCard marks need; got stays got when card changes', () => {
  let b = setCard(three(), 0, pick).binder;
  assert.equal(pocketList(b)[0].status, 'need');
  b = setStatus(b, 0, 'got', 2.5).binder;
  assert.equal(pocketList(b)[0].status, 'got');
  assert.equal(pocketList(b)[0].pricePaidGbp, 2.5);
  b = setCard(b, 0, { ...pick, variant: 'reverse' }).binder;
  assert.equal(pocketList(b)[0].status, 'got');
});

test('setStatus empty clears card and price', () => {
  let b = setCard(three(), 0, pick).binder;
  b = setStatus(b, 0, 'empty').binder;
  assert.equal(pocketList(b)[0].card, null);
  assert.equal(pocketList(b)[0].status, 'empty');
});

test('movePocket swaps two pockets', () => {
  const { binder: b, changed } = movePocket(three(), 0, 2);
  assert.equal(pocketList(b)[0].dex, 3);
  assert.equal(pocketList(b)[2].dex, 1);
  assert.deepEqual(changed, ['0', '2']);
});

test('movePocket to size appends and leaves source empty', () => {
  const { binder: b } = movePocket(three(), 0, 3);
  assert.equal(b.size, 4);
  assert.equal(pocketList(b)[3].dex, 1);
  assert.equal(pocketList(b)[0].pokemonName, null);
});

test('operations do not mutate the input binder', () => {
  const b = three();
  clearPocket(b, 0);
  assert.equal(pocketList(b)[0].dex, 1);
});

test('ops report field paths so other fields of the pocket are left alone', () => {
  assert.deepEqual(setCard(three(), 0, pick).changed, ['0.card']);
  assert.deepEqual(setStatus(three(), 1, 'got', 2).changed, ['1.status', '1.pricePaidGbp']);
  assert.deepEqual(setStatus(three(), 1, 'empty').changed, ['1.status', '1.card', '1.pricePaidGbp']);
  assert.deepEqual(clearPocket(three(), 2).changed, ['2']);
});

test('pocketList derives need/empty from whether a card is picked', () => {
  const b = { size: 2, pockets: { 0: { pokemonName: 'A', dex: 1, card: pick, status: 'empty', pricePaidGbp: null },
    1: { pokemonName: 'B', dex: 2, card: null, status: 'need', pricePaidGbp: null } } };
  assert.deepEqual(pocketList(b).map(p => p.status), ['need', 'empty']);
});
