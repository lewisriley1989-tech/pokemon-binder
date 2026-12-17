import { expect, makeBinder } from './helpers.mjs';

export default [
  {
    name: 'empty home then create a Kanto binder',
    async run(page, { base }) {
      await page.goto(base + '#demo-home');
      await expect(page.getByText('No binders yet')).toBeVisible();
      await page.getByRole('link', { name: 'New binder' }).first().click();
      await expect(page).toHaveURL(/#demo-new/);
      await page.getByRole('radio', { name: 'Region' }).check();
      await page.getByLabel('Choose').selectOption({ label: 'Kanto' });
      await expect(page.getByLabel('Binder name')).toHaveValue('Kanto');
      await expect(page.getByText('151 pockets · 17 pages')).toBeVisible();
      await page.getByRole('button', { name: 'Create binder' }).click();
      await expect(page).toHaveURL(/#demo-b-/);
      await page.goto(base + '#demo-home');
      await expect(page.getByRole('link', { name: /Kanto/ })).toBeVisible();
    },
  },
  {
    name: 'blank binder starts with 0 pockets, ideas show a note',
    async run(page, { base }) {
      await page.goto(base + '#demo-new');
      await page.getByRole('radio', { name: 'Ideas' }).check();
      await page.getByLabel('Choose').selectOption({ label: 'Forest' });
      await expect(page.getByText(/foresty artwork by eye/)).toBeVisible();
      await page.getByRole('radio', { name: 'Blank' }).check();
      await expect(page.getByText('0 pockets · 1 page')).toBeVisible();
    },
  },
  {
    name: 'page does not scroll sideways at 360px',
    viewport: { width: 360, height: 740 },
    async run(page, { base }) {
      await page.goto(base + '#demo-new');
      const w = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(w).toBeLessThanOrEqual(360);
    },
  },
];
