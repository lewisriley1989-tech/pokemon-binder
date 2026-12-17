// Search links for eBay UK and Vinted UK.
const VARIANT_WORDS = { reverse: 'Reverse Holo', holo: 'Holo', firstEdition: '1st Edition', wPromo: 'W Promo' };
const SKIP = new Set(['Normal', 'Unlimited']);

function versionWords(c) {
  if (!c.versionLabel) return VARIANT_WORDS[c.variant];
  return c.versionLabel.split(' · ')
    .filter(w => !SKIP.has(w))
    .map(w => (w === 'Reverse holo' ? 'Reverse Holo' : w))
    .join(' ');
}

export function searchText(c) {
  return [c.name, c.setName, c.number, versionWords(c)].filter(Boolean).join(' ');
}

export const ebayUrl = c => 'https://www.ebay.co.uk/sch/i.html?_nkw=' + encodeURIComponent(searchText(c));
export const vintedUrl = c => 'https://www.vinted.co.uk/catalog?search_text=' + encodeURIComponent(searchText(c));
