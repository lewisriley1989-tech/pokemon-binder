import { test } from 'node:test';
import assert from 'node:assert/strict';
import { searchText, ebayUrl, vintedUrl } from '../js/lib/links.js';

const pick = { name: 'Diglett', setName: 'Base Set', number: '47/102', variant: 'reverse' };

test('searchText adds the version name', () => {
  assert.equal(searchText(pick), 'Diglett Base Set 47/102 Reverse Holo');
  assert.equal(searchText({ ...pick, variant: 'normal' }), 'Diglett Base Set 47/102');
  assert.equal(searchText({ ...pick, variant: 'firstEdition' }), 'Diglett Base Set 47/102 1st Edition');
});

test('ebay and vinted urls', () => {
  assert.equal(ebayUrl(pick), 'https://www.ebay.co.uk/sch/i.html?_nkw=Diglett%20Base%20Set%2047%2F102%20Reverse%20Holo');
  assert.equal(vintedUrl(pick), 'https://www.vinted.co.uk/catalog?search_text=Diglett%20Base%20Set%2047%2F102%20Reverse%20Holo');
});
