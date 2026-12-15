import { fileURLToPath } from 'node:url';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { startBackend } from './backend';

const fixture = (name: string) => fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));

async function setup(page: Page, context: BrowserContext) {
  const backend = await startBackend();
  const alice = await backend.connect(context, 'Alice');
  const jar = await backend.createJar(alice);
  await page.goto('./');
  await page.getByRole('button', { name: 'Continuer avec Google' }).click();
  await page.getByRole('link', { name: 'Déposer un petit bonheur' }).click();
  return { backend, alice, jar };
}
const message = (page: Page) => page.getByRole('textbox', { name: 'Ton message' });
const submit = (page: Page) => page.getByRole('button', { name: 'Déposer dans le bocal' });
const done = (page: Page) => page.getByRole('heading', { name: "C'est dans le bocal !" });

/** Dimensions et couleur du coin supérieur droit d'une image, lues par le navigateur. */
const inspect = (page: Page, bytes: Buffer) =>
  page.evaluate(async (base64) => {
    const blob = new Blob([Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))]);
    const bitmap = await createImageBitmap(blob);
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext('2d')!;
    context.drawImage(bitmap, 0, 0);
    const [red, green] = context.getImageData(bitmap.width - 20, 20, 1, 1).data;
    return { width: bitmap.width, height: bitmap.height, red: red!, green: green! };
  }, bytes.toString('base64'));

test.describe.configure({ timeout: 60_000 });

test('dépose un texte une seule fois et garde le brouillon', async ({ page, context }) => {
  const { backend, jar } = await setup(page, context);
  await submit(page).click();
  await expect(page.getByRole('alert')).toContainText('Écris un message');

  await message(page).fill('Été 🌻\ndeuxième ligne');
  await page.getByRole('radio', { name: 'Lavande' }).check();
  await page.reload();
  await expect(message(page)).toHaveValue('Été 🌻\ndeuxième ligne');
  await expect(page.getByRole('radio', { name: 'Lavande' })).toBeChecked();

  await submit(page).dblclick();
  await expect(done(page)).toBeVisible();
  await expect(page.getByText('1 petit bonheur')).toBeVisible();
  // Le papier dessiné dans le bocal a la couleur choisie.
  await expect(page.getByTestId('paper').locator('rect')).toHaveAttribute(
    'fill',
    /--papier-lavande/,
  );
  expect(await backend.admin('select content, paper_color, state from memories')).toEqual([
    { content: 'Été 🌻\ndeuxième ligne', paper_color: 'lavande', state: 'sealed' },
  ]);
  const stored = await page.evaluate(() => JSON.stringify(localStorage));
  expect(stored).not.toContain('brouillon');

  // Retrait par l'auteur, sans revoir le contenu.
  await page.goto(`./#/bocaux/${jar}/mes-depots`);
  await expect(page.getByText(/^Souvenir du/)).toBeVisible();
  await expect(page.locator('body')).not.toContainText('deuxième ligne');
  await page.getByRole('button', { name: 'Retirer' }).click();
  await page.getByRole('group').getByRole('button', { name: 'Retirer' }).click();
  await expect(page.getByText("Tu n'as encore rien déposé")).toBeVisible();
  expect(await backend.admin('select 1 from memories')).toEqual([]);
});

test('photos : orientation, réduction, métadonnées retirées, ordre, formats', async ({
  page,
  context,
}) => {
  const { backend } = await setup(page, context);
  const input = page.getByTestId('photos');
  await input.setInputFiles([
    fixture('petite.png'),
    fixture('illisible.heic'),
    fixture('orientation-gps.jpg'),
  ]);
  await expect(page.getByText(/illisible\.heic.*HEIC/)).toBeVisible();
  await expect(page.getByRole('img', { name: 'Photo 2' })).toBeVisible();
  await page.getByRole('button', { name: 'Avancer la photo 2' }).click();
  await input.setInputFiles(fixture('petite.webp'));
  await page.getByRole('button', { name: 'Retirer la photo 3' }).click();
  await submit(page).click();
  await expect(done(page)).toBeVisible();

  const rows = await backend.admin<{ storage_path: string; width: number; height: number }>(
    'select storage_path, width, height from memory_attachments order by sort_order',
  );
  expect(rows).toHaveLength(2);
  expect(backend.files.size).toBe(2);
  // Photo prise en mode portrait : 2000 × 1500 avec rotation, donc 1200 × 1600 une fois redressée.
  expect(rows[0]).toMatchObject({ width: 1200, height: 1600 });
  const sent = backend.files.get(rows[0]!.storage_path)!;
  const image = await inspect(page, sent);
  expect(image).toMatchObject({ width: 1200, height: 1600 });
  expect(image.red).toBeGreaterThan(150);
  expect(image.green).toBeLessThan(80);
  const raw = sent.toString('latin1');
  for (const trace of ['Exif', 'FabricantTest', 'GPS']) expect(raw).not.toContain(trace);
});

test('une photo très détaillée respecte la limite de poids', async ({ page, context }) => {
  const { backend } = await setup(page, context);
  // Du bruit pur : le pire cas pour la compression.
  const base64 = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(2400, 1800);
    const context = canvas.getContext('2d')!;
    const pixels = context.createImageData(2400, 1800);
    for (let i = 0; i < pixels.data.length; i++)
      pixels.data[i] = i % 4 === 3 ? 255 : Math.random() * 256;
    context.putImageData(pixels, 0, 0);
    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.9 });
    return new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve((reader.result as string).split(',')[1]!);
      reader.readAsDataURL(blob);
    });
  });
  await page.getByTestId('photos').setInputFiles({
    name: 'bruit.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from(base64, 'base64'),
  });
  await submit(page).click();
  await expect(done(page)).toBeVisible();
  const [file] = [...backend.files.values()];
  expect(file!.length).toBeLessThanOrEqual(500_000);
});

test('coupure pendant l’envoi : rien de perdu, rien en double', async ({ page, context }) => {
  const { backend } = await setup(page, context);
  await message(page).fill('Avec deux photos');
  await page.getByTestId('photos').setInputFiles([fixture('petite.png'), fixture('petite.webp')]);
  await expect(page.getByRole('img', { name: 'Photo 2' })).toBeVisible();

  backend.failures.set('/storage/v1/object', 'before');
  await submit(page).click();
  await expect(page.getByRole('alert')).toContainText('injoignable');
  await expect(message(page)).toHaveValue('Avec deux photos');
  expect(await backend.admin('select state from memories')).toEqual([{ state: 'pending' }]);

  // La finalisation aboutit, mais sa réponse se perd.
  backend.failures.set('finalize_memory', 'after');
  await submit(page).click();
  await expect(page.getByRole('alert')).toContainText('injoignable');
  await submit(page).click();
  await expect(done(page)).toBeVisible();
  expect(await backend.admin('select state from memories')).toEqual([{ state: 'sealed' }]);
  expect(backend.files.size).toBe(2);
});

test('texte corrigé après une réponse perdue : la dernière version est gardée', async ({
  page,
  context,
}) => {
  const { backend } = await setup(page, context);
  await message(page).fill('Première version');
  backend.failures.set('begin_memory', 'after');
  await submit(page).click();
  await expect(page.getByRole('alert')).toContainText('injoignable');
  await message(page).fill('Version corrigée');
  await submit(page).click();
  await expect(done(page)).toBeVisible();
  expect(await backend.admin('select content from memories')).toEqual([
    { content: 'Version corrigée' },
  ]);
});

test('stockage plein : le texte passe, les photos sont refusées', async ({ page, context }) => {
  const { backend } = await setup(page, context);
  await backend.admin(
    'update app_settings set storage_warning_bytes = 1, storage_critical_bytes = 1, storage_block_bytes = 1',
  );
  await page.getByTestId('photos').setInputFiles(fixture('petite.png'));
  await message(page).fill('Un message');
  await submit(page).click();
  await expect(page.getByRole('alert')).toContainText("L'espace pour les photos est plein");
  await page.getByRole('button', { name: 'Retirer la photo 1' }).click();
  await submit(page).click();
  await expect(done(page)).toBeVisible();
});

test('une personne non invitée ne peut pas créer de bocal', async ({ page, context }) => {
  const backend = await startBackend();
  await backend.connect(context, 'Chloé', false);
  await page.goto('./');
  await page.getByRole('button', { name: 'Continuer avec Google' }).click();
  await expect(page.getByText("Tu n'es dans aucun bocal.")).toBeVisible();
  await page.goto('./#/bocaux/nouveau');
  await page.getByRole('button', { name: 'Créer le bocal' }).click();
  await expect(page.getByRole('alert')).toContainText('sur invitation');
});

test('signale la perte de connexion', async ({ page, context }) => {
  await setup(page, context);
  await context.setOffline(true);
  await expect(page.getByText(/^Hors connexion/)).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByText(/^Hors connexion/)).toHaveCount(0);
});
