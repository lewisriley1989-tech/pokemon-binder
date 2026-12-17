import { createRequire } from 'node:module';
const { expect: base } = createRequire(import.meta.url)('playwright/test');
const expect = base.configure({ timeout: 5000 });
export { expect };

export async function makeBinder(page, base, { kind = 'Region', option = 'Kanto', name } = {}) {
  await page.goto(base + '#demo-new');
  await page.getByRole('radio', { name: kind }).check();
  if (option) await page.getByLabel('Choose').selectOption({ label: option });
  if (name) await page.getByLabel('Binder name').fill(name);
  await page.getByRole('button', { name: 'Create binder' }).click();
  await expect(page).toHaveURL(/#demo-b-/);
}
