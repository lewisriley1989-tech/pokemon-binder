// Fixed-pocket binder operations. All pure: they return { binder, changed }
// where changed lists the pocket indices (as strings) that were written.

const emptyPocket = () => ({ pokemonName: null, dex: null, card: null, status: 'empty', pricePaidGbp: null });

export function newBinder(name, entries) {
  const pockets = {};
  entries.forEach((e, i) => { pockets[i] = { ...emptyPocket(), pokemonName: e.name, dex: e.dex }; });
  return { id: null, name, size: entries.length, pockets };
}

export function pocketList(b) {
  return Array.from({ length: b.size }, (_, i) => b.pockets[i] ?? emptyPocket());
}

function withPockets(b, updates) {
  const pockets = { ...b.pockets };
  let size = b.size;
  for (const [i, p] of Object.entries(updates)) {
    pockets[i] = p;
    size = Math.max(size, +i + 1);
  }
  return { binder: { ...b, pockets, size }, changed: Object.keys(updates) };
}

const get = (b, i) => b.pockets[i] ?? emptyPocket();

export function addPocket(b, entry) {
  const gap = pocketList(b).findIndex(p => p.pokemonName === null);
  const i = gap === -1 ? b.size : gap;
  return withPockets(b, { [i]: { ...emptyPocket(), pokemonName: entry.name, dex: entry.dex } });
}

export function clearPocket(b, i) {
  return withPockets(b, { [i]: emptyPocket() });
}

export function setCard(b, i, card) {
  const p = get(b, i);
  return withPockets(b, { [i]: { ...p, card, status: p.status === 'got' ? 'got' : 'need' } });
}

export function setStatus(b, i, status, pricePaidGbp = null) {
  const p = get(b, i);
  if (status === 'empty') return withPockets(b, { [i]: { ...p, card: null, status, pricePaidGbp: null } });
  return withPockets(b, { [i]: { ...p, status, pricePaidGbp: status === 'got' ? pricePaidGbp : null } });
}

export function movePocket(b, from, to) {
  if (from === to) return { binder: b, changed: [] };
  return withPockets(b, { [from]: get(b, to), [to]: get(b, from) });
}
