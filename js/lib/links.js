// Search links for eBay UK and Vinted UK.
const VARIANT_WORDS = { reverse: 'Reverse Holo', holo: 'Holo', firstEdition: '1st Edition', wPromo: 'W Promo' };

export function searchText(c) {
  return [c.name, c.setName, c.number, VARIANT_WORDS[c.variant]].filter(Boolean).join(' ');
}

export const ebayUrl = c => 'https://www.ebay.co.uk/sch/i.html?_nkw=' + encodeURIComponent(searchText(c));
export const vintedUrl = c => 'https://www.vinted.co.uk/catalog?search_text=' + encodeURIComponent(searchText(c));
