import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { startBackend } from './backend';

test.use({ serviceWorkers: 'allow' });

test('hors ligne, sans donnée privée en cache ni blocage de sécurité', async ({
  page,
  context,
}) => {
  test.setTimeout(60_000);
  const violations: string[] = [];
  page.on('console', (message) => {
    if (/Content Security Policy/i.test(message.text())) violations.push(message.text());
  });

  const backend = await startBackend();
  const alice = await backend.connect(context, 'Alice');
  await backend.createJar(alice);
  await page.goto('./');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  expect(await page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);

  // Le retour de Google, « ?code= », passe bien malgré le service worker.
  await page.getByRole('button', { name: 'Continuer avec Google' }).click();
  await page.getByRole('link', { name: 'Déposer un petit bonheur' }).click();
  await page.getByRole('textbox', { name: 'Ton message' }).fill('secret');
  await page
    .getByTestId('photos')
    .setInputFiles(fileURLToPath(new URL('./fixtures/petite.png', import.meta.url)));
  await expect(page.getByRole('img', { name: 'Photo 1' })).toBeVisible();
  await page.getByRole('button', { name: 'Déposer dans le bocal' }).click();
  await expect(page.getByRole('heading', { name: "C'est dans le bocal !" })).toBeVisible();

  const cached = await page.evaluate(async () => {
    const urls: string[] = [];
    for (const name of await caches.keys()) {
      for (const request of await (await caches.open(name)).keys()) urls.push(request.url);
    }
    return urls;
  });
  expect(cached.length).toBeGreaterThan(5);
  for (const url of cached) {
    expect(url).toMatch(
      /^http:\/\/localhost:\d+\/petit-bonheur\/[\w./-]+(\?__WB_REVISION__=\w+)?$/,
    );
  }
  const databases = await page.evaluate(async () => (await indexedDB.databases()).length);
  expect(databases).toBe(0);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText(/^Hors connexion/)).toBeVisible();
  expect(violations).toEqual([]);
});

test('manifest et icônes', async ({ page, request }) => {
  await page.goto('./#/installer');
  await expect(page.getByRole('heading', { name: 'Sur Android' })).toBeVisible();
  const href = await page.locator('link[rel=manifest]').getAttribute('href');
  const manifest = (await (await request.get(href!)).json()) as {
    start_url: string;
    scope: string;
    icons: { src: string }[];
  };
  expect(manifest).toMatchObject({ start_url: '/petit-bonheur/', scope: '/petit-bonheur/' });
  const apple = await page.locator('link[rel=apple-touch-icon]').getAttribute('href');
  for (const icon of [...manifest.icons.map((i) => i.src), apple!]) {
    const response = await request.get(new URL(icon, new URL(href!, page.url())).toString());
    expect(response.headers()['content-type']).toBe('image/png');
  }
});
