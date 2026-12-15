import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import { startBackend } from './backend';

const fixture = (name: string) => fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));
const signIn = (page: Page) => page.getByRole('button', { name: 'Continuer avec Google' }).click();

test('de la photo déposée à la photo relue, à deux', async ({ browser }, testInfo) => {
  test.setTimeout(90_000);
  const backend = await startBackend();
  const aliceContext = await browser.newContext(testInfo.project.use);
  const brunoContext = await browser.newContext(testInfo.project.use);
  const alice = await backend.connect(aliceContext, 'Alice');
  const bruno = await backend.connect(brunoContext, 'Bruno');
  const jar = await backend.createJar(alice);
  await backend.join(jar, alice, bruno);
  await backend.addText(bruno, jar, 'Le pique-nique 🌻\nsous la pluie');
  await backend.addText(bruno, jar, 'Ton rire');

  // Alice dépose deux vraies photos depuis l'application.
  const page = await aliceContext.newPage();
  await page.goto('./');
  await signIn(page);
  await page.getByRole('link', { name: 'Déposer un petit bonheur' }).click();
  await page.getByLabel('Date du souvenir').fill('2026-01-05');
  await page
    .getByTestId('photos')
    .setInputFiles([fixture('orientation-gps.jpg'), fixture('petite.png')]);
  await expect(page.getByRole('img', { name: 'Photo 2' })).toBeVisible();
  await page.getByRole('button', { name: 'Déposer dans le bocal' }).click();
  await expect(page.getByRole('heading', { name: "C'est dans le bocal !" })).toBeVisible();

  // Forcer l'adresse avant la date ne mène à rien.
  for (const path of ['ouvrir', 'lire']) {
    await page.goto(`./#/bocaux/${jar}/${path}`);
    await expect(page.getByText('Personne ne peut lire les souvenirs')).toBeVisible();
  }

  await backend.reachOpening(jar);
  await page.goto('./#/accueil');
  await page.reload();
  await page.getByRole('link', { name: 'Ouvrir notre bocal' }).click();
  await page.getByRole('button', { name: 'Ouvrir notre bocal' }).click();
  await expect(page.getByText('Votre bocal est ouvert !')).toBeVisible();
  await page.getByRole('link', { name: "Lire dans l'ordre" }).click();

  // Le plus ancien d'abord : celui d'Alice, avec ses photos bien affichées.
  await expect(page.getByText('1 sur 3')).toBeVisible();
  await expect(page.getByText('5 janvier 2026')).toBeVisible();
  await page.getByRole('button', { name: 'Agrandir la photo 1' }).click();
  const photo = page.getByRole('dialog').getByRole('img');
  await expect
    .poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalHeight))
    .toBe(1600);
  await page.getByRole('button', { name: 'Photo suivante' }).click();
  await expect(page.getByRole('dialog', { name: 'Photo 2 sur 2' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // La lecture reprend où elle s'est arrêtée.
  await page.getByRole('button', { name: 'Souvenir suivant' }).click();
  await expect(page.getByText('2 sur 3')).toBeVisible();
  await expect.poll(async () => (await backend.admin('select 1 from memory_reads')).length).toBe(2);
  await page.goto(`./#/bocaux/${jar}`);
  await page.reload();
  await expect(page.getByText('2 sur 3 découverts')).toBeVisible();
  await page.getByRole('link', { name: "Lire dans l'ordre" }).click();
  await expect(page.getByText('3 sur 3')).toBeVisible();
  await page.getByRole('button', { name: 'Terminer' }).click();
  await expect(page.getByText("C'était le dernier petit bonheur.")).toBeVisible();

  // Bruno a sa propre ouverture et sa propre progression. À deux, l'auteur est caché au départ.
  const other = await brunoContext.newPage();
  await other.goto('./');
  await signIn(other);
  await other.getByRole('link', { name: 'Voir le bocal' }).click();
  await other.getByRole('link', { name: 'Découvrir les souvenirs' }).click();
  await other.getByRole('button', { name: 'Ouvrir notre bocal' }).click();
  await other.getByRole('checkbox', { name: /Lire ensemble/ }).check();
  await other.getByRole('link', { name: "Lire dans l'ordre" }).click();
  await expect(other.getByText('1 sur 3')).toBeVisible();
  await expect(other.getByText('Alice')).toHaveCount(0);
  await other.getByRole('button', { name: 'Qui a écrit ça ?' }).click();
  await expect(other.getByText('Alice')).toBeVisible();

  await aliceContext.close();
  await brunoContext.close();
});

test('grand bocal, auteur parti, photo rechargée, archivage', async ({ page, context }) => {
  test.setTimeout(90_000);
  const backend = await startBackend();
  const alice = await backend.connect(context, 'Alice');
  const dora = await backend.createUser('Dora');
  const jar = await backend.createJar(alice);
  await backend.join(jar, alice, dora);
  // Plus de 1 000 souvenirs : au-delà d'une seule réponse de l'API.
  await backend.admin(
    `insert into memories (id, jar_id, author_id, content, memory_date, state, sealed_at)
     select gen_random_uuid(), $1, $2, 'souvenir ' || n, date '2026-01-01' + n % 300, 'sealed', now()
     from generate_series(1, 1200) n`,
    [jar, dora],
  );
  const memory = await backend.addPhotoMemory(alice, jar);
  await backend.admin(`update memories set memory_date = '2025-12-31' where id = $1`, [memory.id]);
  await backend.admin('select private.refresh_jar_stats($1)', [jar]);
  await backend.admin('delete from auth.users where id = $1', [dora]);
  await backend.reachOpening(jar);
  await backend.as(alice, 'select open_jar($1)', [jar]);

  // Le premier téléchargement de la photo échoue : l'application réessaie seule.
  backend.failures.set('/storage/v1/object', 'before');
  await page.goto('./');
  await signIn(page);
  await expect(page.getByText('Bonjour Alice')).toBeVisible();
  await page.goto(`./#/bocaux/${jar}/lire?ordre=chronologique`);
  await expect(page.getByText('1 sur 1201')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Agrandir la photo 1' })).toBeEnabled();
  await page.getByRole('button', { name: 'Souvenir suivant' }).click();
  await expect(page.getByText('Ancien membre')).toBeVisible();

  await page.goto(`./#/bocaux/${jar}/modifier`);
  await page.getByRole('button', { name: 'Archiver ce bocal' }).click();
  await expect(page.getByRole('button', { name: 'Sortir des archives' })).toBeVisible();
  await page.goto('./#/bocaux');
  await expect(page.getByRole('heading', { name: 'Archivés' })).toBeVisible();
});
