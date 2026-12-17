import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryBackend, createMemoryStore } from '../js/store/memory.js';
import { newBinder, setCard, setStatus } from '../js/lib/binder.js';

const start = () => newBinder('Kanto', [{ dex: 1, name: 'Bulbasaur' }, { dex: 2, name: 'Ivysaur' }]);
const pick = { id: 'base1-44', name: 'Bulbasaur', setName: 'Base Set', number: '44', imageUrl: 'x', variant: 'normal', marketEur: 1, priceNote: null };
const latest = (store, id) => new Promise(res => { const un = store.watchBinder(id, b => { res(b); queueMicrotask(() => un()); }); });

test('create then list', async () => {
  const s = createMemoryStore(createMemoryBackend());
  await s.signIn();
  const id = await s.createBinder(start());
  assert.deepEqual(await s.listBinders(), [{ id, name: 'Kanto', size: 2 }]);
});

test('two devices editing different pockets both survive', async () => {
  const backend = createMemoryBackend();
  const a = createMemoryStore(backend), b = createMemoryStore(backend);
  await a.signIn(); await b.signIn();
  const id = await a.createBinder(start());
  const base = await latest(a, id);
  const onA = setCard(base, 0, pick);          // device A picks a card for pocket 0
  const onB = setStatus(base, 1, 'got', 2);    // device B (stale copy) marks pocket 1 got
  await a.savePockets(id, onA.binder, onA.changed);
  await b.savePockets(id, onB.binder, onB.changed);
  const final = await latest(a, id);
  assert.equal(final.pockets[0].card.id, 'base1-44');
  assert.equal(final.pockets[1].status, 'got');
});

test('watchBinder is notified of later saves', async () => {
  const s = createMemoryStore(createMemoryBackend());
  await s.signIn();
  const id = await s.createBinder(start());
  const seen = [];
  const un = s.watchBinder(id, b => seen.push(pocketList(b)[0].status));
  const r = setCard(start(), 0, pick);
  await s.savePockets(id, r.binder, r.changed);
  un();
  assert.deepEqual(seen, ['empty', 'need']);
});

test('rename and delete', async () => {
  const s = createMemoryStore(createMemoryBackend());
  await s.signIn();
  const id = await s.createBinder(start());
  await s.renameBinder(id, 'Gen 1');
  assert.equal((await s.listBinders())[0].name, 'Gen 1');
  await s.deleteBinder(id);
  assert.deepEqual(await s.listBinders(), []);
});

test('onUser reports sign in and out', async () => {
  const s = createMemoryStore(createMemoryBackend());
  const seen = [];
  s.onUser(u => seen.push(u ? u.name : null));
  await s.signIn(); await s.signOut();
  assert.deepEqual(seen, [null, 'Demo collector', null]);
});

// Review fixes: same-pocket edits from two devices, size never shrinks.
import { addPocket } from '../js/lib/binder.js';
import { pocketList } from '../js/lib/binder.js';

test('same pocket on two devices: pick then got-it both survive', async () => {
  const backend = createMemoryBackend();
  const a = createMemoryStore(backend), b = createMemoryStore(backend);
  await a.signIn(); await b.signIn();
  const id = await a.createBinder(start());
  const base = await latest(a, id);
  const onA = setCard(base, 0, pick);
  const onB = setStatus(base, 0, 'got', 2);
  await a.savePockets(id, onA.binder, onA.changed);
  await b.savePockets(id, onB.binder, onB.changed);
  const p = pocketList(await latest(a, id))[0];
  assert.equal(p.card?.id, 'base1-44');
  assert.equal(p.status, 'got');
  assert.equal(p.pricePaidGbp, 2);
});

test('same pocket on two devices: got-it then stale pick keeps got-it and price', async () => {
  const backend = createMemoryBackend();
  const a = createMemoryStore(backend), b = createMemoryStore(backend);
  await a.signIn(); await b.signIn();
  const id = await a.createBinder(start());
  const base = await latest(a, id);
  const onB = setStatus(base, 0, 'got', 2);
  const onA = setCard(base, 0, pick);
  await b.savePockets(id, onB.binder, onB.changed);
  await a.savePockets(id, onA.binder, onA.changed);
  const p = pocketList(await latest(a, id))[0];
  assert.equal(p.card?.id, 'base1-44');
  assert.equal(p.status, 'got');
  assert.equal(p.pricePaidGbp, 2);
});

test('a stale device never shrinks the binder', async () => {
  const backend = createMemoryBackend();
  const a = createMemoryStore(backend), b = createMemoryStore(backend);
  await a.signIn(); await b.signIn();
  const id = await a.createBinder(start());
  const base = await latest(a, id);
  const grown = addPocket(base, { dex: 25, name: 'Pikachu' });
  await a.savePockets(id, grown.binder, grown.changed);
  const onB = setStatus(base, 0, 'got', 1); // B still thinks size is 2
  await b.savePockets(id, onB.binder, onB.changed);
  const final = await latest(a, id);
  assert.equal(final.size, 3);
  assert.equal(pocketList(final)[2].pokemonName, 'Pikachu');
});

test('stored size is ignored if pockets go further (old data)', async () => {
  const backend = createMemoryBackend();
  const s = createMemoryStore(backend);
  await s.signIn();
  const id = await s.createBinder(start());
  backend.binders.get(id).size = 1;
  assert.equal((await latest(s, id)).size, 2);
  assert.equal((await s.listBinders())[0].size, 2);
});
