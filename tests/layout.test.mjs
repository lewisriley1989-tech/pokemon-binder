import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pageCount, pagePockets, spreads, spreadOfPage } from '../js/lib/layout.js';

test('pageCount: 9 per page, at least 1', () => {
  assert.equal(pageCount(151), 17);
  assert.equal(pageCount(9), 1);
  assert.equal(pageCount(10), 2);
  assert.equal(pageCount(0), 1);
});

test('pagePockets pads the last page with nulls', () => {
  assert.deepEqual(pagePockets(17, 151), [144, 145, 146, 147, 148, 149, 150, null, null]);
  assert.deepEqual(pagePockets(1, 151), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
});

test('spreads copy a real binder: page 1 alone on the right', () => {
  const s = spreads(17);
  assert.deepEqual(s.slice(0, 2), [[null, 1], [2, 3]]);
  assert.equal(s.length, 9);
  assert.deepEqual(s.at(-1), [16, 17]);
  assert.deepEqual(spreads(2), [[null, 1], [2, null]]);
  assert.deepEqual(spreads(1), [[null, 1]]);
});

test('spreadOfPage', () => {
  assert.equal(spreadOfPage(1), 0);
  assert.equal(spreadOfPage(2), 1);
  assert.equal(spreadOfPage(3), 1);
  assert.equal(spreadOfPage(4), 2);
});
