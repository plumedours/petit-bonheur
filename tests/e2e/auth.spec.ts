import { expect, test, type Page } from '@playwright/test';

// Vraie bibliothèque Supabase, serveur simulé : aucun appel ne quitte la machine.
const user = {
  id: '11111111-1111-4111-8111-111111111111',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'alice@example.com',
  identities: [{ provider: 'google' }],
  app_metadata: {},
  user_metadata: {},
  created_at: '2026-01-01T00:00:00Z',
};
const base64 = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const expiresAt = Math.floor(Date.now() / 1000) + 3600;
const session = {
  access_token: `${base64({ alg: 'HS256', typ: 'JWT' })}.${base64({ sub: user.id, exp: expiresAt })}.c2ln`,
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: expiresAt,
  refresh_token: 'jeton',
  user,
};

async function mockSupabase(page: Page, { exchangeFails = false } = {}) {
  let challenge = '';
  await page.route('https://test.supabase.co/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (url.pathname === '/auth/v1/authorize') {
      challenge = url.searchParams.get('code_challenge') ?? '';
      const back = new URL(url.searchParams.get('redirect_to')!);
      back.searchParams.set('code', 'code-test');
      return route.fulfill({ status: 302, headers: { location: back.toString() } });
    }
    if (url.pathname === '/auth/v1/token') {
      const body = request.postDataJSON() as { auth_code?: string; code_verifier?: string };
      const valid = body.auth_code === 'code-test' && !!body.code_verifier && challenge !== '';
      return valid && !exchangeFails
        ? route.fulfill({ status: 200, headers, json: session })
        : route.fulfill({ status: 400, headers, json: { code: 'flow_state_expired', msg: 'x' } });
    }
    if (url.pathname === '/rest/v1/profiles') {
      return route.fulfill({ headers, json: { id: user.id, display_name: 'Alice' } });
    }
    return route.fulfill({ status: 500, headers, json: {} });
  });
}

test('connexion Google, session conservée, puis déconnexion', async ({ page }) => {
  await mockSupabase(page);
  await page.goto('./');
  await page.getByRole('button', { name: 'Continuer avec Google' }).click();
  await expect(page.getByRole('heading', { name: 'Bonjour Alice' })).toBeVisible();
  expect(page.url()).toMatch(/\/petit-bonheur\/#\/accueil$/);

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Bonjour Alice' })).toBeVisible();

  await page.getByRole('link', { name: 'Réglages' }).click();
  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await expect(page.getByRole('button', { name: 'Continuer avec Google' })).toBeVisible();
  const stored = await page.evaluate(() => JSON.stringify(localStorage));
  expect(stored).not.toContain('jeton');
});

test('un échange de code refusé affiche un message', async ({ page }) => {
  await mockSupabase(page, { exchangeFails: true });
  await page.goto('./');
  await page.getByRole('button', { name: 'Continuer avec Google' }).click();
  await expect(page.getByRole('alert')).toContainText("n'a pas abouti");
});

test("l'annulation chez Google ne casse pas le routage", async ({ page }) => {
  await page.goto('./?error=access_denied&error_description=x#error=access_denied');
  await expect(page.getByRole('alert')).toContainText('annulée');
  expect(page.url()).not.toContain('error');
});

test('service injoignable : message compréhensible', async ({ page }) => {
  await page.route('https://test.supabase.co/**', (route) => route.abort());
  await page.goto('./#/connexion');
  await page.getByLabel('Adresse e-mail').fill('alice@example.com');
  await page.getByLabel('Mot de passe', { exact: true }).fill('secret');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByRole('alert')).toContainText('injoignable');
});
