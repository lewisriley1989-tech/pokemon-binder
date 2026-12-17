import { expect, makeBinder } from './helpers.mjs';

const pocket = (page, n) => page.locator(`.pocket[data-i="${n - 1}"]`);

async function openPicker(page, n) {
  await page.getByLabel('Jump to page').selectOption(String(Math.ceil(n / 9)));
  await pocket(page, n).click();
  await page.getByRole('button', { name: 'Choose card' }).click();
  await expect(page.getByRole('dialog', { name: /Choose a card/ })).toBeVisible();
}

async function pick(page, id, version) {
  await page.locator(`.tile[data-id="${id}"]`).click();
  await page.getByRole('radio', { name: version }).check();
  await page.getByRole('button', { name: 'Put in pocket' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

export default [
  {
    name: 'picker lists every Diglett card, newest first, with no app-only cards',
    async run(page, { base }) {
      await makeBinder(page, base);
      await openPicker(page, 50);
      await expect(page.locator('.tile[data-id="base1-47"]')).toBeVisible();
      await expect(page.locator('.tile[data-id="2017sm-9"]')).toContainText('Alolan Diglett');
      await expect(page.locator('.tile[data-id^="A1-"]')).toHaveCount(0);
      const ids = await page.locator('.tile').evaluateAll(t => t.map(x => x.dataset.id));
      expect(ids.indexOf('sv03.5-050')).toBeLessThan(ids.indexOf('base1-47'));
      await expect(page.locator('.tile[data-id="sv03.5-050"]')).toContainText('from ~£0.04');
    },
  },
  {
    name: 'pick an exact version: price, picture and eBay link follow it',
    async run(page, { base }) {
      await makeBinder(page, base);
      await openPicker(page, 50);
      await pick(page, 'base1-47', /1st Edition/);
      await expect(pocket(page, 50).locator('img')).toHaveAttribute('src', /base1\/47\/low\.webp/);
      await expect(pocket(page, 50)).toContainText('~£18.57');
      await expect(page.getByText('Still to buy ~£18.57 (1 card)')).toBeVisible();
      await pocket(page, 50).click();
      await expect(page.getByRole('link', { name: 'Check eBay' })).toHaveAttribute('href', /Diglett%20Base%20Set%2047%2F102%20Shadowless%201st%20Edition/);
      await expect(page.getByRole('dialog')).toContainText('Normal · Shadowless · 1st Edition');
    },
  },
  {
    name: 'reverse holo uses its own price',
    async run(page, { base }) {
      await makeBinder(page, base);
      await openPicker(page, 50);
      await pick(page, 'sv03.5-050', 'Reverse holo');
      await expect(pocket(page, 50)).toContainText('~£0.23');
    },
  },
  {
    name: 'card database down: friendly message, retry works, picked cards still show',
    async run(page, { base, net }) {
      await makeBinder(page, base);
      await openPicker(page, 50);
      await pick(page, 'sv03.5-050', 'Normal');
      net.tcgdexDown = true;
      await page.getByLabel('Jump to page').selectOption('1');
      await pocket(page, 1).click();
      await page.getByRole('button', { name: 'Choose card' }).click();
      await expect(page.getByText('Couldn’t reach the card database')).toBeVisible();
      net.tcgdexDown = false;
      await page.getByRole('button', { name: 'Retry' }).click();
      await expect(page.getByText('No cards found for Bulbasaur')).toBeVisible(); // no Bulbasaur fixture: 404 = none found
      await page.keyboard.press('Escape');
      await page.getByLabel('Jump to page').selectOption('6');
      await expect(pocket(page, 50).locator('img')).toHaveAttribute('src', /sv03\.5\/050/);
    },
  },
  {
    name: 'search another Pokémon inside the picker',
    async run(page, { base }) {
      await makeBinder(page, base, { kind: 'Blank', option: null, name: 'Mixed' });
      await page.getByRole('button', { name: 'Add Pokémon' }).click();
      await page.getByLabel('Pokémon name').fill('bulba');
      await page.getByRole('button', { name: 'Bulbasaur' }).click();
      await pocket(page, 1).click();
      await page.getByRole('button', { name: 'Choose card' }).click();
      await page.getByLabel('Search Pokémon').fill('digl');
      await page.getByRole('button', { name: 'Diglett', exact: true }).click();
      await pick(page, 'sv03.5-050', 'Normal');
      await expect(pocket(page, 1)).toContainText('~£');
      await pocket(page, 1).click();
      await expect(page.getByRole('dialog')).toContainText('Pocket 1: Diglett');
    },
  },
];
