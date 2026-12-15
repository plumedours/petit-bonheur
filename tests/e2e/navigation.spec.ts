import { expect, test } from '@playwright/test';
import { startBackend } from './backend';

test('Retour ramène à l’accueil en une fois, puis quitte', async ({ page, context }) => {
  const backend = await startBackend();
  const alice = await backend.connect(context, 'Alice');
  await backend.createJar(alice);
  await page.goto('./');
  await page.getByRole('button', { name: 'Continuer avec Google' }).click();
  const home = page.getByText('Bonjour Alice');
  await expect(home).toBeVisible();
  // Repartir d'une application fraîchement ouverte, sans le passage par Google.
  const app = await context.newPage();
  await app.goto('./');
  const appHome = app.getByText('Bonjour Alice');
  await expect(appHome).toBeVisible();
  const start = await app.evaluate(() => history.length);

  // Trois écrans de suite, puis un seul Retour.
  await app.getByRole('link', { name: 'Réglages' }).click();
  await app.getByRole('link', { name: 'Notifications' }).click();
  await expect(app).toHaveURL(/#\/reglages\/notifications$/);
  await app.getByRole('link', { name: 'Retour' }).click();
  await expect(app).toHaveURL(/#\/reglages$/);
  await app.getByRole('link', { name: 'Notifications' }).click();
  await app.goBack();
  await expect(appHome).toBeVisible();

  // La flèche vers l'accueil et une suppression n'empilent rien non plus.
  await app.getByRole('link', { name: 'Réglages' }).click();
  await app.getByRole('link', { name: 'Retour' }).click();
  await expect(appHome).toBeVisible();
  await app.locator('a[href^="#/bocaux/"]:not([href$="/deposer"])').first().click();
  await app.getByRole('link', { name: 'Modifier le bocal' }).click();
  await app.getByRole('button', { name: 'Supprimer ce bocal' }).click();
  await app.getByRole('button', { name: 'Oui, supprimer' }).click();
  await expect(appHome).toBeVisible();

  // Retour depuis l'accueil : on sort de l'application.
  expect(await app.evaluate(() => (history.state as { idx: number }).idx)).toBe(0);
  expect(await app.evaluate(() => history.length)).toBeLessThanOrEqual(start + 1);
  await app.goBack();
  expect(app.url()).toBe('about:blank');
});
