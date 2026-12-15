import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import { startBackend } from './backend';

const PIEGE = `<img src=x onerror="document.title='PIRATE'"> & <script>document.title='PIRATE'</script>`;

async function setup(page: Page) {
  const backend = await startBackend();
  const alice = await backend.connect(page.context(), 'Alice');
  const bruno = await backend.createUser('Bruno');
  const jar = await backend.createJar(alice);
  await backend.admin(`update jars set name = 'Été à deux' where id = $1`, [jar]);
  await backend.join(jar, alice, bruno);
  await backend.addText(bruno, jar, 'Le cœur léger 🌻\nsous la pluie');
  await backend.addText(alice, jar, PIEGE);
  const { paths } = await backend.addPhotoMemory(alice, jar);
  const bytes = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(1200, 900);
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#c97f8e';
    context.fillRect(0, 0, 1200, 900);
    const blob = await canvas.convertToBlob({ type: 'image/webp' });
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
  });
  backend.files.set(paths[0]!, Buffer.from(bytes));
  await backend.reachOpening(jar);
  await backend.as(alice, 'select open_jar($1)', [jar]);
  await page.goto('./');
  await page.getByRole('button', { name: 'Continuer avec Google' }).click();
  await expect(page.getByText('Bonjour Alice')).toBeVisible();
  return { backend, jar, photo: Buffer.from(bytes) };
}

async function create(page: Page, name: string): Promise<{ path: string; name: string }> {
  await page.getByRole('button', { name }).click();
  await expect(page.getByText(/^C'est prêt/)).toBeVisible({ timeout: 20_000 });
  const download = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Enregistrer' }).click();
  const file = await download;
  const path = test.info().outputPath(file.suggestedFilename());
  await file.saveAs(path);
  return { path, name: file.suggestedFilename() };
}

test.describe.configure({ timeout: 90_000 });

test('livre PDF, diaporama hors ligne et archive complète', async ({ page, context }) => {
  const violations: string[] = [];
  page.on('console', (message) => {
    if (/Content Security Policy/i.test(message.text())) violations.push(message.text());
  });
  const { jar, photo } = await setup(page);
  await page.goto(`./#/bocaux/${jar}/exporter`);

  const pdf = await create(page, 'Créer le livre PDF');
  expect(pdf.name).toBe('petit-bonheur-ete-a-deux.pdf');
  expect((await readFile(pdf.path)).subarray(0, 5).toString()).toBe('%PDF-');

  const html = await create(page, 'Créer le diaporama');
  const zip = await create(page, "Créer l'archive ZIP");
  expect(violations).toEqual([]);

  // Le diaporama s'ouvre seul, sans réseau, et n'exécute rien de ce qui a été écrit.
  const offline = await context.browser()!.newContext({ offline: true });
  const viewer = await offline.newPage();
  await viewer.goto(pathToFileURL(html.path).toString());
  await expect(viewer.getByRole('heading', { name: 'Été à deux' })).toBeVisible();
  await expect(viewer.getByText(PIEGE)).toBeVisible();
  expect(await viewer.title()).toBe('Été à deux');
  const width = () =>
    viewer
      .locator('article img')
      .first()
      .evaluate((image: HTMLImageElement) => image.naturalWidth);
  await viewer.locator('article img').first().scrollIntoViewIfNeeded();
  await expect.poll(width).toBe(1200);
  await viewer.getByRole('button', { name: 'Lancer le diaporama' }).click();
  await expect(viewer.getByText('1 / 3')).toBeVisible();
  await viewer.keyboard.press('ArrowRight');
  await expect(viewer.getByText('2 / 3')).toBeVisible();
  await viewer.getByRole('button', { name: 'Quitter' }).click();
  await expect(viewer.getByRole('dialog')).toHaveCount(0);
  await offline.close();

  const files = unzipSync(await readFile(zip.path));
  const photoName = Object.keys(files).find((name) => name.startsWith('photos/'))!;
  expect(Object.keys(files).sort()).toEqual(
    ['LISEZ-MOI.txt', 'album.html', photoName, 'souvenirs.json', 'souvenirs.txt'].sort(),
  );
  expect(Buffer.from(files[photoName]!).equals(photo)).toBe(true);
  const json = JSON.parse(new TextDecoder().decode(files['souvenirs.json'])) as {
    souvenirs: { texte: string; photos: string[] }[];
  };
  expect(json.souvenirs).toHaveLength(3);
  expect(json.souvenirs.map((s) => s.texte)).toContain('Le cœur léger 🌻\nsous la pluie');
  expect(json.souvenirs.flatMap((s) => s.photos)).toEqual([photoName]);
  expect(new TextDecoder().decode(files['album.html'])).toContain(`src="${photoName}"`);
});

test('recherche sans accents, et aucun accès avant l’ouverture', async ({ page }) => {
  const { backend, jar } = await setup(page);
  await page.goto(`./#/bocaux/${jar}/souvenirs`);
  await expect(page.getByText('3 souvenirs')).toBeVisible();
  await page.getByRole('searchbox', { name: 'Rechercher' }).fill('COEUR bruno');
  await expect(page.getByText('1 souvenir', { exact: true })).toBeVisible();
  await expect(page.getByText('Le cœur léger 🌻')).toBeVisible();

  const [row] = await backend.admin<{ owner_id: string }>('select owner_id from jars');
  const sealed = await backend.createJar(row!.owner_id);
  await page.goto('./#/bocaux');
  await page.reload();
  for (const path of ['souvenirs', 'exporter']) {
    await page.goto(`./#/bocaux/${sealed}/${path}`);
    await expect(page.getByText('Personne ne peut lire les souvenirs')).toBeVisible();
  }
});

test('supprimer un bocal ouvert efface tout, textes et photos', async ({ page }) => {
  const { backend, jar } = await setup(page);
  expect(backend.files.size).toBe(1);
  await page.goto(`./#/bocaux/${jar}/modifier`);
  await expect(page.getByRole('link', { name: 'Garder une copie avant' })).toBeVisible();
  await page.getByRole('button', { name: 'Supprimer ce bocal' }).click();
  await page.getByRole('button', { name: 'Oui, supprimer' }).click();
  await expect(page.getByText("Ton premier bocal t'attend.")).toBeVisible();
  for (const table of [
    'jars',
    'jar_members',
    'jar_invitations',
    'jar_stats',
    'memories',
    'memory_attachments',
    'memory_reads',
    'storage_cleanup',
    'storage.objects',
  ]) {
    expect(await backend.admin(`select 1 from ${table}`), table).toEqual([]);
  }
  expect(backend.files.size).toBe(0);
});
