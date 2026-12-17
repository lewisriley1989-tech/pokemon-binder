// TCGdex client: every English card for a Pokémon, and full card details with
// a priced list of versions (Normal, Reverse holo, 1st Edition, ...).
import { variantPrice } from './pricing.js';

const TYPE_LABELS = { normal: 'Normal', reverse: 'Reverse holo', holo: 'Holo', firstEdition: '1st Edition', wPromo: 'W Promo' };
const titleCase = s => s.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(s.match(/^\d/) ? '-' : ' ');
const NORMAL_NOTE = 'price for normal version';
const DIGITAL_FALLBACK = /^(A\d|B\d|P-A)/; // Pokémon TCG Pocket (app-only) sets

const img = (base, q) => (base ? `${base}/${q}.webp` : null);
const subtypeLabel = s => (/^\d{4}-\d{4}-copyright$/.test(s) ? s.replace(/-copyright$/, ' Copyright') : titleCase(s));
const stampLabel = s => (s === '1st-edition' ? '1st Edition' : titleCase(s));

function cardNumber(c) {
  const official = c.set?.cardCount?.official;
  return /^\d+$/.test(c.localId) && official && Number(c.localId) <= official ? `${c.localId}/${official}` : c.localId;
}

function versionsOf(c) {
  const cardCm = c.pricing?.cardmarket ?? null;
  const detailed = c.variants_detailed ?? [];
  const seen = new Map();
  for (const v of detailed) {
    const stamps = v.stamp ?? [];
    const key = [v.type, v.subtype, ...stamps].filter(Boolean).join('|');
    if (seen.has(key)) continue;
    const variant = stamps.includes('1st-edition') ? 'firstEdition' : v.type;
    const label = [TYPE_LABELS[v.type] ?? titleCase(v.type), v.subtype && subtypeLabel(v.subtype), ...stamps.map(stampLabel)]
      .filter(Boolean).join(' · ');
    seen.set(key, { key, variant, label, own: v.pricing?.cardmarket ?? null });
  }
  let list = [...seen.values()];
  if (!list.length) {
    list = Object.entries(c.variants ?? {}).filter(([, on]) => on)
      .map(([k]) => ({ key: k, variant: k, label: TYPE_LABELS[k] ?? titleCase(k), own: null, plain: true }));
  }
  if (!list.length) list = [{ key: 'normal', variant: 'normal', label: 'Normal', own: null, plain: true }];
  return list.map(({ key, variant, label, own, plain }) => {
    let p;
    if (own) p = variantPrice(own, variant === 'reverse' ? 'reverse' : 'normal');
    else if (plain || list.length === 1) p = variantPrice(cardCm, variant);
    else { const b = variantPrice(cardCm, 'normal'); p = { eur: b.eur, note: b.eur == null ? null : NORMAL_NOTE }; }
    return { key, variant, label, priceEur: p.eur, priceNote: p.note };
  });
}

export function toCardPick(card, versionKey) {
  const v = card.versions.find(x => x.key === versionKey) ?? card.versions[0];
  return {
    id: card.id, name: card.name, setName: card.setName, number: card.number, imageUrl: card.imageUrl,
    variant: v.variant, versionKey: v.key, versionLabel: v.label, marketEur: v.priceEur, priceNote: v.priceNote,
  };
}

export function createCardClient(fetchFn = (...a) => fetch(...a), base = 'https://api.tcgdex.net/v2/en', { timeoutMs = 12000 } = {}) {
  const lists = new Map(), cards = new Map();
  let meta = null;

  async function get(path) {
    let res;
    try { res = await fetchFn(base + path, { signal: AbortSignal.timeout(timeoutMs) }); } catch { throw new Error('CARD_DB_UNREACHABLE'); }
    if (res.status === 404) return null;
    if (!res.ok) throw new Error('CARD_DB_UNREACHABLE');
    return res.json();
  }

  // Set release order (the /sets list is oldest first) and the app-only sets to hide.
  // If either lookup fails it is tried again next time, rather than kept for the session.
  function loadMeta() {
    meta ??= Promise.all([get('/sets').catch(() => null), get('/series/tcgp').catch(() => null)]).then(([sets, tcgp]) => {
      if (!sets || !tcgp) meta = null;
      return {
        complete: !!(sets && tcgp),
        order: new Map((sets ?? []).map((s, i) => [s.id, i])),
        digital: new Set((tcgp?.sets ?? []).map(s => s.id)),
      };
    });
    return meta;
  }

  return {
    async listForPokemon(entry) {
      if (lists.has(entry.dex)) return lists.get(entry.dex);
      const [raw, m] = await Promise.all([get(`/cards?dexId=eq:${entry.dex}`), loadMeta()]);
      const setOf = id => id.slice(0, id.lastIndexOf('-'));
      const list = (raw ?? [])
        .filter(c => !m.digital.has(setOf(c.id)) && !DIGITAL_FALLBACK.test(c.id))
        .map(c => ({ id: c.id, name: c.name, imageUrl: img(c.image, 'low'), setOrder: m.order.get(setOf(c.id)) ?? -1 }))
        .sort((a, b) => b.setOrder - a.setOrder);
      if (m.complete) lists.set(entry.dex, list);
      return list;
    },
    async getCard(id) {
      if (cards.has(id)) return cards.get(id);
      const c = await get(`/cards/${encodeURIComponent(id)}`);
      if (!c) return null;
      const card = {
        id: c.id, name: c.name, setName: c.set?.name ?? '', number: cardNumber(c),
        imageUrl: img(c.image, 'high'), versions: versionsOf(c),
      };
      cards.set(id, card);
      return card;
    },
  };
}

// Runs fn over items, at most `limit` at a time.
export async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  const worker = async () => { while (next < items.length) { const k = next++; out[k] = await fn(items[k], k); } };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

// Re-checks market values of cards still to buy. Returns { binder, changed }.
export async function refreshPrices(client, binder) {
  const todo = Object.entries(binder.pockets).filter(([, p]) => p?.status === 'need' && p.card?.id);
  const pockets = { ...binder.pockets };
  const changed = [];
  await mapLimit(todo, 6, async ([i, p]) => {
    let card;
    try { card = await client.getCard(p.card.id); } catch { return; }
    if (!card) return;
    const v = card.versions.find(x => x.key === (p.card.versionKey ?? p.card.variant));
    if (!v || (v.priceEur === p.card.marketEur && v.priceNote === p.card.priceNote)) return;
    pockets[i] = { ...p, card: { ...p.card, marketEur: v.priceEur, priceNote: v.priceNote } };
    changed.push(i);
  });
  // Only the price fields are written, so anything changed meanwhile (got it, a new pick) stays.
  return { binder: { ...binder, pockets }, changed: changed.sort((a, b) => a - b).flatMap(i => [`${i}.card.marketEur`, `${i}.card.priceNote`]) };
}
