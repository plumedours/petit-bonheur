import { expect, test } from '@playwright/test';

test('accueil sous le sous-chemin GitHub Pages, sans requête externe', async ({ page }) => {
  const external: string[] = [];
  const failed: string[] = [];
  page.on('request', (r) => {
    const { protocol, hostname } = new URL(r.url());
    if (protocol.startsWith('http') && hostname !== 'localhost') external.push(r.url());
  });
  page.on('response', (r) => {
    if (r.status() >= 400) failed.push(r.url());
  });

  await page.goto('./', { waitUntil: 'networkidle' });

  await expect(page.getByRole('heading', { name: 'Petit Bonheur' })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
  expect(external).toEqual([]);
  expect(failed).toEqual([]);
});

test('un lien profond reste valide après rechargement', async ({ page }) => {
  await page.goto('./#/inconnue');
  await page.reload();
  await page.getByRole('link', { name: "Revenir à l'accueil" }).click();
  await expect(page.getByRole('heading', { name: 'Petit Bonheur' })).toBeVisible();
});
