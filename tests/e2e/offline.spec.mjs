import { expect, makeBinder } from './helpers.mjs';

// Firestore offline: changes apply locally at once, but the save promise only
// resolves once the server confirms. Mimic that on the demo store.
async function goOffline(page) {
  await page.evaluate(() => {
    const s = window.binderApp.store;
    for (const k of ['savePockets', 'deleteBinder', 'renameBinder']) {
      const orig = s[k].bind(s);
      s[k] = (...a) => { orig(...a); return new Promise(() => {}); };
    }
  });
}

export default [
  {
    name: 'offline: clearing a pocket still offers Undo',
    async run(page, { base }) {
      await makeBinder(page, base);
      await goOffline(page);
      await page.locator('.pocket[data-i="0"]').click();
      await page.getByRole('button', { name: 'Clear pocket' }).click();
      await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
      await page.getByRole('button', { name: 'Undo' }).click();
      await expect(page.locator('.pocket[data-i="0"]')).toContainText('Bulbasaur');
    },
  },
  {
    name: 'offline: deleting a binder goes back to the list',
    async run(page, { base }) {
      await makeBinder(page, base);
      await goOffline(page);
      await page.getByRole('button', { name: 'Binder options' }).click();
      await page.getByRole('button', { name: 'Delete binder' }).click();
      await page.getByRole('button', { name: 'Yes, delete it' }).click();
      await expect(page.getByText('No binders yet')).toBeVisible();
    },
  },
];
