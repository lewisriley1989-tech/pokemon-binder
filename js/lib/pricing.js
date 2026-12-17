// Prices: Cardmarket (EUR) -> approximate GBP, and binder money totals.
import { pocketList } from './binder.js';

export const FALLBACK_RATE = 0.85;
const NORMAL_NOTE = 'price for normal version';
const round2 = n => Math.round(n * 100) / 100;

export function variantPrice(cm, variant) {
  if (!cm) return { eur: null, note: null };
  const base = cm.trend ?? cm.avg ?? null;
  if (variant === 'normal' || variant === 'holo') return { eur: base, note: null };
  if (variant === 'reverse') {
    const rev = cm['trend-holo'] ?? cm['avg-holo'] ?? null;
    if (rev != null) return { eur: rev, note: null };
  }
  return { eur: base, note: base == null ? null : NORMAL_NOTE };
}

export const toGbp = (eur, rate) => (eur == null ? null : round2(eur * rate));

export const formatGbp = n => (n == null ? 'No price' : `~£${n.toFixed(2)}`);

export function parsePricePaid(s) {
  const t = String(s ?? '').trim().replace(/^£/, '').replace(',', '.').trim();
  if (t === '') return { ok: true, value: null };
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return { ok: false, message: 'Enter an amount like 2.50' };
  return { ok: true, value: Number(t) };
}

export function summary(binder, rate) {
  let got = 0, total = 0, spent = 0, toBuy = 0, toBuyCount = 0, noPriceCount = 0;
  for (const p of pocketList(binder)) {
    if (p.pokemonName == null) continue;
    total++;
    if (p.status === 'got') { got++; spent += p.pricePaidGbp ?? 0; }
    if (p.status === 'need') {
      toBuyCount++;
      const eur = p.card?.marketEur;
      if (eur == null) noPriceCount++;
      else toBuy += eur * rate;
    }
  }
  return { got, total, spentGbp: round2(spent), toBuyGbp: round2(toBuy), toBuyCount, noPriceCount };
}

export async function fetchRate(fetchFn = fetch) {
  try {
    const res = await fetchFn('https://api.frankfurter.dev/v1/latest?from=EUR&to=GBP');
    if (!res.ok) return FALLBACK_RATE;
    const rate = (await res.json())?.rates?.GBP;
    return typeof rate === 'number' && rate > 0 ? rate : FALLBACK_RATE;
  } catch {
    return FALLBACK_RATE;
  }
}
