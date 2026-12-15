import { expect, test } from '@playwright/test';
import { startBackend } from './backend';

test.use({ serviceWorkers: 'allow' });
test.describe.configure({ timeout: 60_000 });

test('activer, régler, essayer, puis se désabonner en se déconnectant', async ({
  page,
  context,
}) => {
  // Chromium sans interface n'a pas de service push : seul l'abonnement est imité.
  await context.addInitScript(() => {
    let active = false;
    const subscription = {
      endpoint: 'https://fcm.googleapis.com/fcm/send/appareil',
      toJSON: () => ({ keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } }),
      unsubscribe: async () => !(active = false),
    };
    PushManager.prototype.getSubscription = async () =>
      active ? (subscription as unknown as PushSubscription) : null;
    PushManager.prototype.subscribe = async () => {
      active = true;
      return subscription as unknown as PushSubscription;
    };
    let permission: NotificationPermission = 'default';
    Object.defineProperty(Notification, 'permission', { get: () => permission });
    Notification.requestPermission = async () => (permission = 'granted');
  });
  const backend = await startBackend();
  await backend.connect(context, 'Alice');
  await page.goto('./');
  await page.getByRole('button', { name: 'Continuer avec Google' }).click();
  await page.getByRole('link', { name: 'Réglages' }).click();
  await page.getByRole('link', { name: 'Notifications' }).click();

  await page.getByRole('button', { name: 'Activer sur cet appareil' }).click();
  await expect(page.getByText('Les notifications sont activées')).toBeVisible();
  expect(await backend.admin('select endpoint from push_subscriptions')).toHaveLength(1);

  await page.getByRole('button', { name: 'Envoyer un essai' }).click();
  await expect(page.getByText(/^Essai envoyé/)).toBeVisible();

  await expect(page.getByRole('switch', { name: /nouveaux petits bonheurs/ })).not.toBeChecked();
  await page.getByRole('switch', { name: /nouveaux petits bonheurs/ }).check();
  await page.getByLabel('Jour').selectOption('mercredi');
  await page.getByLabel('Heure').selectOption('8');
  await expect
    .poll(
      async () =>
        (
          await backend.admin(
            'select weekly_day, weekly_hour, deposits_enabled, timezone from notification_preferences',
          )
        )[0],
    )
    .toEqual({
      weekly_day: 3,
      weekly_hour: 8,
      deposits_enabled: true,
      timezone: 'America/Toronto',
    });

  await page.getByRole('link', { name: 'Retour' }).click();
  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await expect(page.getByRole('button', { name: 'Continuer avec Google' })).toBeVisible();
  expect(await backend.admin('select 1 from push_subscriptions')).toEqual([]);
});

test('le service worker affiche le message et mène au bon écran', async ({ page, context }) => {
  const backend = await startBackend();
  const alice = await backend.connect(context, 'Alice');
  const jar = await backend.createJar(alice);
  await page.goto('./');
  await page.getByRole('button', { name: 'Continuer avec Google' }).click();
  await expect(page.getByText('Bonjour Alice')).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);

  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  // Le Chromium allégé de GitHub refuse toute notification : seul l'affichage est imité.
  const click = (hash: string) =>
    worker.evaluate(async (target) => {
      // Types propres aux service workers, absents de ceux d'une page.
      const scope = self as unknown as {
        dispatchEvent: (event: Event) => boolean;
        registration: ServiceWorkerRegistration;
        PushEvent: new (type: string, init: { data: string }) => Event;
        ExtendableEvent: new (type: string) => Event;
      };
      let shown: { title: string; options?: NotificationOptions } | undefined;
      scope.registration.showNotification = async (title, options) => {
        shown = { title, options };
      };
      scope.dispatchEvent(
        new scope.PushEvent('push', {
          data: JSON.stringify({ title: 'Titre', body: 'Texte', tag: target, hash: target }),
        }),
      );
      const notification = { data: shown?.options?.data as unknown, close: () => {} };
      scope.dispatchEvent(
        Object.assign(new scope.ExtendableEvent('notificationclick'), { notification }),
      );
      return { title: shown?.title, body: shown?.options?.body };
    }, hash);

  expect(await click(`#/bocaux/${jar}/deposer`)).toEqual({ title: 'Titre', body: 'Texte' });
  const message = page.getByRole('textbox', { name: 'Ton message' });
  await expect(message).toBeVisible();

  // En pleine rédaction, un clic sur une autre notification ne fait rien perdre.
  await message.fill('en cours');
  await click('#/reglages');
  await page.waitForTimeout(500);
  await expect(message).toHaveValue('en cours');
});
