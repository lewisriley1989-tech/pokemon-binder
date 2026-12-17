// Starting points for a new binder.

export const REGIONS = [
  { id: 'kanto', label: 'Kanto', from: 1, to: 151 },
  { id: 'johto', label: 'Johto', from: 152, to: 251 },
  { id: 'hoenn', label: 'Hoenn', from: 252, to: 386 },
  { id: 'sinnoh', label: 'Sinnoh', from: 387, to: 493 },
  { id: 'unova', label: 'Unova', from: 494, to: 649 },
  { id: 'kalos', label: 'Kalos', from: 650, to: 721 },
  { id: 'alola', label: 'Alola', from: 722, to: 809 },
  { id: 'galar', label: 'Galar', from: 810, to: 905 },
  { id: 'paldea', label: 'Paldea', from: 906, to: 1025 },
];

export const TYPES = ['Normal', 'Fire', 'Water', 'Grass', 'Electric', 'Ice', 'Fighting', 'Poison', 'Ground',
  'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy'];

const ofTypes = (...types) => p => p.filter(e => e.types.some(t => types.includes(t))).map(e => e.dex);

export const IDEAS = [
  { id: 'starters', label: 'Starters', note: 'The first partner Pokémon from every region',
    dex: () => [1, 4, 7, 152, 155, 158, 252, 255, 258, 387, 390, 393, 495, 498, 501, 650, 653, 656, 722, 725, 728, 810, 813, 816, 906, 909, 912] },
  { id: 'eeveelutions', label: 'Eeveelutions', note: 'Eevee and all its evolutions',
    dex: () => [133, 134, 135, 136, 196, 197, 470, 471, 700] },
  { id: 'legendaries', label: 'Legendaries', note: 'Legendary and mythical Pokémon',
    dex: p => p.filter(e => e.legendary).map(e => e.dex) },
  { id: 'forest', label: 'Forest', note: 'Grass and Bug types: pick foresty artwork by eye',
    dex: ofTypes('Grass', 'Bug') },
  { id: 'ocean', label: 'Ocean', note: 'Every Water type', dex: ofTypes('Water') },
];

export function presetDex(pokedex, { kind, id } = {}) {
  if (kind === 'region') {
    const r = REGIONS.find(x => x.id === id);
    return r ? pokedex.filter(e => e.dex >= r.from && e.dex <= r.to).map(e => e.dex) : [];
  }
  if (kind === 'type') return ofTypes(id)(pokedex);
  if (kind === 'idea') {
    const i = IDEAS.find(x => x.id === id);
    return i ? i.dex(pokedex) : [];
  }
  return [];
}
