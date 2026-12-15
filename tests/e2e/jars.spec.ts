import { expect, test, type Page } from '@playwright/test';
import { startBackend } from './backend';

const signIn = async (page: Page) => {
  await page.getByRole('button', { name: 'Continuer avec Google' }).click();
};

test('Alice crée un bocal, Bruno le rejoint par invitation puis le quitte', async ({
  browser,
}, testInfo) => {
  test.setTimeout(90_000);
  const backend = await startBackend();
  const options = { ...testInfo.project.use, permissions: ['clipboard-read', 'clipboard-write'] };
  const aliceContext = await browser.newContext(options);
  const brunoContext = await browser.newContext(options);
  await backend.connect(aliceContext, 'Alice');
  await backend.connect(brunoContext, 'Bruno');
  const alice = await aliceContext.newPage();
  const bruno = await brunoContext.newPage();

  // Création d'un bocal annuel, réglages par défaut.
  await alice.goto('./');
  await signIn(alice);
  await alice.getByRole('link', { name: 'Créer un bocal' }).click();
  const year = await alice.getByLabel('Année', { exact: true }).inputValue();
  await expect(alice.getByLabel('Nom du bocal')).toHaveValue(`Notre année ${year}`);
  await alice.getByRole('button', { name: 'Créer le bocal' }).dblclick();
  await expect(alice.getByRole('heading', { name: `Notre année ${year}` })).toBeVisible();
  await expect(alice.getByText(`31 décembre ${year}`)).toBeVisible();
  expect(await backend.admin('select 1 from jars')).toHaveLength(1);

  // Lien d'invitation.
  await alice.getByRole('link', { name: /Participants/ }).click();
  await alice.getByRole('button', { name: "Créer un lien d'invitation" }).click();
  const link = await alice.getByRole('textbox', { name: "Lien d'invitation" }).inputValue();
  expect(link).toMatch(/\/petit-bonheur\/#\/invitation\/[0-9a-f]{64}$/);
  await expect(alice.getByRole('img', { name: /QR code/ })).toBeVisible();

  // Bruno n'est pas connecté : l'invitation survit à l'aller-retour chez Google.
  await bruno.goto(link);
  await signIn(bruno);
  await expect(bruno.getByText("Alice t'invite à remplir ce bocal.")).toBeVisible();
  await bruno.getByRole('button', { name: 'Rejoindre le bocal' }).click();
  await expect(bruno.getByText('2 personnes')).toBeVisible();
  expect(bruno.url()).not.toContain('invitation');
  await expect(bruno.getByRole('link', { name: 'Modifier le bocal' })).toHaveCount(0);

  // Bruno part, puis le lien est révoqué.
  await bruno.getByRole('link', { name: /Participants/ }).click();
  await bruno.getByRole('button', { name: 'Quitter ce bocal' }).click();
  await bruno.getByRole('button', { name: 'Oui, quitter' }).click();
  await expect(bruno.getByText("Ton premier bocal t'attend.")).toBeVisible();
  await alice.getByRole('button', { name: 'Révoquer' }).click();
  await alice.getByRole('group').getByRole('button', { name: 'Révoquer' }).click();
  await expect(alice.getByRole('textbox', { name: "Lien d'invitation" })).toHaveCount(0);
  await bruno.goto(link);
  await bruno.reload();
  await expect(bruno.getByText('Ce lien ne fonctionne plus')).toBeVisible();

  await aliceContext.close();
  await brunoContext.close();
});

test('modifier, refuser une date avancée, dupliquer, supprimer', async ({ page, context }) => {
  test.setTimeout(90_000);
  const backend = await startBackend();
  const alice = await backend.connect(context, 'Alice');
  const bruno = await backend.createUser('Bruno');
  const jar = await backend.createJar(alice);
  await backend.join(jar, alice, bruno);
  await backend.addText(bruno, jar, 'secret de Bruno');

  await page.goto('./');
  await signIn(page);
  await expect(page.getByText('1 petit bonheur')).toBeVisible();
  await expect(page.locator('body')).not.toContainText('secret');

  await page.getByRole('link', { name: 'Voir le bocal' }).click();
  await page.getByRole('link', { name: 'Modifier le bocal' }).click();
  const opening = page.getByLabel("Il s'ouvre le");
  const original = await opening.inputValue();
  const tomorrow = new Date(Date.now() + 36 * 3_600_000).toISOString().slice(0, 16);
  await opening.fill(tomorrow);
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByRole('alert')).toContainText('ne peut plus être avancée');
  await page.getByRole('button', { name: 'Supprimer ce bocal' }).click();
  await page.getByRole('button', { name: 'Oui, supprimer' }).click();
  await expect(page.getByText(/souvenirs d'autres personnes/)).toBeVisible();

  await opening.fill(`${Number(original.slice(0, 4)) + 1}${original.slice(4)}`);
  await page.getByLabel('Nom du bocal').fill('Notre année 2027');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByRole('heading', { name: 'Notre année 2027' })).toBeVisible();

  await page.getByRole('link', { name: 'Créer le bocal suivant' }).click();
  await expect(page.getByLabel('Nom du bocal')).toHaveValue('Notre année 2028');
  await page.getByRole('button', { name: 'Créer le bocal' }).click();
  await expect(page.getByRole('heading', { name: 'Notre année 2028' })).toBeVisible();

  await page.getByRole('link', { name: 'Modifier le bocal' }).click();
  await page.getByRole('button', { name: 'Supprimer ce bocal' }).click();
  await page.getByRole('button', { name: 'Oui, supprimer' }).click();
  await expect(page.getByText('Bonjour Alice')).toBeVisible();
  await page.getByRole('link', { name: 'Tous mes bocaux' }).click();
  await expect(page.getByText('Notre année 2027')).toBeVisible();
  await expect(page.getByText('Notre année 2028')).toHaveCount(0);

  // Passage de la date d'ouverture : l'état vient du serveur.
  await backend.reachOpening(jar);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Prêts à ouvrir' })).toBeVisible();
});
