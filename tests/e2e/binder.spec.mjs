import { expect, makeBinder } from './helpers.mjs';

const pocket = (page, n) => page.locator(`.pocket[data-i="${n - 1}"]`);

async function openPocket(page, n) {
  await pocket(page, n).click();
  await expect(page.getByRole('dialog')).toBeVisible();
}

export default [
  {
    name: 'phone shows one page at a time with page count',
    async run(page, { base }) {
      await makeBinder(page, base);
      await expect(page.getByText('Page 1 of 17')).toBeVisible();
      await expect(page.locator('.page').first().locator('.pocket')).toHaveCount(9);
      await page.getByRole('button', { name: 'Next page' }).click();
      await expect(page.getByText('Page 2 of 17')).toBeVisible();
      await expect(pocket(page, 10)).toBeInViewport();
      await page.getByLabel('Jump to page').selectOption('17');
      await expect(page.getByText('Page 17 of 17')).toBeVisible();
      await expect(page.locator('.page').last().locator('.pocket.slot-none')).toHaveCount(2);
    },
  },
  {
    name: 'laptop shows pages side by side like a real binder',
    viewport: { width: 1280, height: 800 },
    async run(page, { base }) {
      await makeBinder(page, base);
      const first = page.locator('.spread').first();
      await expect(first.locator('.page.blank')).toHaveCount(1);
      await expect(first.locator('.page:not(.blank) .pocket').first()).toContainText('Bulbasaur');
      await expect(page.getByText('Pages 2–3 of 17')).toHaveCount(0);
      await page.getByRole('button', { name: 'Next page' }).click();
      await expect(page.getByText('Pages 2–3 of 17')).toBeVisible();
    },
  },
  {
    name: 'mark got it with price paid updates the summary',
    async run(page, { base }) {
      await makeBinder(page, base);
      await openPocket(page, 1);
      await page.getByRole('button', { name: 'Mark got it' }).click();
      await page.getByLabel('Price paid (£)').fill('£2.50');
      await page.getByRole('button', { name: 'Save' }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(page.getByText('Got 1 / 151')).toBeVisible();
      await expect(page.getByText('Spent £2.50')).toBeVisible();
      await expect(pocket(page, 1)).toContainText('Got');
    },
  },
  {
    name: 'bad price paid shows a message',
    async run(page, { base }) {
      await makeBinder(page, base);
      await openPocket(page, 1);
      await page.getByRole('button', { name: 'Mark got it' }).click();
      await page.getByLabel('Price paid (£)').fill('abc');
      await page.getByRole('button', { name: 'Save' }).click();
      await expect(page.getByText('Enter an amount like 2.50')).toBeVisible();
    },
  },
  {
    name: 'clearing a pocket leaves later pockets in place',
    async run(page, { base }) {
      await makeBinder(page, base);
      await openPocket(page, 5);
      await page.getByRole('button', { name: 'Clear pocket' }).click();
      await expect(pocket(page, 5)).toContainText('Empty pocket');
      await expect(pocket(page, 6)).toContainText('Charizard');
      await expect(page.locator('.page').first().locator('.pocket')).toHaveCount(9);
    },
  },
  {
    name: 'move to 152 sends Bulbasaur to page 17 and leaves pocket 1 empty',
    async run(page, { base }) {
      await makeBinder(page, base);
      await openPocket(page, 1);
      await page.getByRole('button', { name: 'Move to…' }).click();
      await page.getByLabel('Move to pocket number').fill('152');
      await page.getByRole('button', { name: 'Move', exact: true }).click();
      await expect(pocket(page, 1)).toContainText('Empty pocket');
      await expect(pocket(page, 152)).toContainText('Bulbasaur');
      await expect(page.getByText('Page 1 of 17')).toBeVisible();
    },
  },
  {
    name: 'add Pokémon to a blank binder',
    async run(page, { base }) {
      await makeBinder(page, base, { kind: 'Blank', option: null, name: 'Cuties' });
      await page.getByRole('button', { name: 'Add Pokémon' }).click();
      await page.getByLabel('Pokémon name').fill('pika');
      await page.getByRole('button', { name: 'Pikachu' }).click();
      await expect(pocket(page, 1)).toContainText('Pikachu');
      await expect(page.getByText('Got 0 / 1')).toBeVisible();
    },
  },
  {
    name: 'rename and delete a binder',
    async run(page, { base }) {
      await makeBinder(page, base);
      await page.getByRole('button', { name: 'Binder options' }).click();
      await page.getByRole('button', { name: 'Rename' }).click();
      await page.getByLabel('New name').fill('Gen 1');
      await page.getByRole('button', { name: 'Save' }).click();
      await expect(page.getByRole('heading', { name: 'Gen 1' })).toBeVisible();
      await page.getByRole('button', { name: 'Binder options' }).click();
      await page.getByRole('button', { name: 'Delete binder' }).click();
      await page.getByRole('button', { name: 'Yes, delete it' }).click();
      await expect(page.getByText('No binders yet')).toBeVisible();
    },
  },
];
