// Pokédex lookups. Entries: { dex, name, types, region, legendary }.

export function normaliseName(s) {
  return String(s)
    .toLowerCase()
    .replace(/♀/g, 'f')
    .replace(/♂/g, 'm')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export function findByName(list, query) {
  const q = normaliseName(query);
  if (!q) return null;
  return list.find(e => normaliseName(e.name) === q) ?? null;
}

export function searchNames(list, query, limit = 8) {
  const q = normaliseName(query);
  if (!q) return [];
  const prefix = [], inner = [];
  for (const e of list) {
    const n = normaliseName(e.name);
    if (n.startsWith(q)) prefix.push(e);
    else if (n.includes(q)) inner.push(e);
  }
  return [...prefix, ...inner].slice(0, limit);
}
