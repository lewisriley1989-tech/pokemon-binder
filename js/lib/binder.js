// Fixed-pocket binder operations. All pure: they return { binder, changed }
// where changed lists the pocket indices (as strings) that were written.

const emptyPocket = () => ({ pokemonName: null, dex: null, card: null, status: 'empty', pricePaidGbp: null });

export function newBinder(name, entries) {
  const pockets = {};
  entries.forEach((e, i) => { pockets[i] = { ...emptyPocket(), pokemonName: e.name, dex: e.dex }; });
  return { id: null, name, size: entries.length, pockets };
}

// Status is stored, but "need" vs "empty" is always worked out from whether a card
// is picked, so a stale write from another device can't leave them out of step.
export function normalisePocket(p) {
  if (!p) return emptyPocket();
  if (p.status === 'got') return p;
  const status = p.card ? 'need' : 'empty';
  return p.status === status ? p : { ...p, status };
}

// Size never goes below the highest pocket that exists (another device may have added one).
export function binderSize(b) {
  const keys = Object.keys(b.pockets ?? {}).map(Number).filter(Number.isInteger);
  return Math.max(b.size ?? 0, keys.length ? Math.max(...keys) + 1 : 0);
}

export function normaliseBinder(b) {
  return b && { ...b, size: binderSize(b) };
}

export function pocketList(b) {
  return Array.from({ length: binderSize(b) }, (_, i) => normalisePocket(b.pockets[i]));
}

// changed lists what to write: a pocket index ("5") for a whole pocket, or field
// paths ("5.status") so other fields of that pocket, maybe set elsewhere, are left alone.
function withPockets(b, updates, fields) {
  const pockets = { ...b.pockets };
  let size = binderSize(b);
  for (const [i, p] of Object.entries(updates)) {
    pockets[i] = p;
    size = Math.max(size, +i + 1);
  }
  const changed = fields
    ? Object.keys(updates).flatMap(i => fields.map(f => `${i}.${f}`))
    : Object.keys(updates);
  return { binder: { ...b, pockets, size }, changed };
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
  return withPockets(b, { [i]: { ...p, card, status: p.status === 'got' ? 'got' : 'need' } }, ['card']);
}

export function setStatus(b, i, status, pricePaidGbp = null) {
  const p = get(b, i);
  if (status === 'empty') return withPockets(b, { [i]: { ...p, card: null, status, pricePaidGbp: null } }, ['status', 'card', 'pricePaidGbp']);
  return withPockets(b, { [i]: { ...p, status, pricePaidGbp: status === 'got' ? pricePaidGbp : null } }, ['status', 'pricePaidGbp']);
}

export function movePocket(b, from, to) {
  if (from === to) return { binder: b, changed: [] };
  return withPockets(b, { [from]: get(b, to), [to]: get(b, from) });
}
