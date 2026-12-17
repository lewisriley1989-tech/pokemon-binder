// 9-pocket pages and two-page spreads, laid out like a real binder.
export const PER_PAGE = 9;

export const pageCount = size => Math.max(1, Math.ceil(size / PER_PAGE));

export function pagePockets(page, size) {
  const start = (page - 1) * PER_PAGE;
  return Array.from({ length: PER_PAGE }, (_, k) => (start + k < size ? start + k : null));
}

export function spreads(count) {
  const out = [[null, 1]];
  for (let p = 2; p <= count; p += 2) out.push([p, p + 1 <= count ? p + 1 : null]);
  return out;
}

export const spreadOfPage = page => Math.floor(page / 2);
