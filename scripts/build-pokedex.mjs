// Builds js/data/pokedex.json from PokeAPI's CSV data.
import { writeFile } from 'node:fs/promises';

const BASE = 'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/';
const MAX_DEX = 1025;
const REGIONS = [
  ['Kanto', 1, 151], ['Johto', 152, 251], ['Hoenn', 252, 386], ['Sinnoh', 387, 493],
  ['Unova', 494, 649], ['Kalos', 650, 721], ['Alola', 722, 809], ['Galar', 810, 905],
  ['Paldea', 906, 1025],
];

function parseCsv(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows;
  return body.filter(r => r.length === head.length).map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

async function load(name) {
  const res = await fetch(BASE + name + '.csv');
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  return parseCsv(await res.text());
}

const [species, names, ptypes, types] = await Promise.all(
  ['pokemon_species', 'pokemon_species_names', 'pokemon_types', 'types'].map(load));

const typeName = Object.fromEntries(types.map(t => [t.id, t.identifier[0].toUpperCase() + t.identifier.slice(1)]));
const enName = Object.fromEntries(names.filter(n => n.local_language_id === '9').map(n => [n.pokemon_species_id, n.name]));
const typesOf = {};
for (const t of ptypes) (typesOf[t.pokemon_id] ??= []).push([+t.slot, typeName[t.type_id]]);

const out = species
  .map(s => +s.id)
  .filter(id => id <= MAX_DEX)
  .sort((a, b) => a - b)
  .map(dex => {
    const s = species.find(x => +x.id === dex);
    return {
      dex,
      name: enName[dex],
      types: (typesOf[dex] || []).sort((a, b) => a[0] - b[0]).map(t => t[1]),
      region: REGIONS.find(([, a, b]) => dex >= a && dex <= b)[0],
      legendary: s.is_legendary === '1' || s.is_mythical === '1',
    };
  });

await writeFile(new URL('../js/data/pokedex.json', import.meta.url), JSON.stringify(out) + '\n');
console.log(`wrote ${out.length} entries`);
