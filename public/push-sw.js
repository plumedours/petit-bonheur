// Ajouté au service worker généré (voir vite.config.ts). Affiche les notifications et gère le clic.
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data.json();
  } catch {
    // Message illisible : Safari exige quand même d'afficher quelque chose.
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'Petit Bonheur', {
      body: data.body || '',
      tag: data.tag,
      icon: 'icons/icon-192.png',
      badge: 'icons/badge-96.png',
      lang: 'fr',
      data: { hash: data.hash },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  // Seulement une page de l'application, jamais une adresse extérieure.
  const requested = event.notification.data && event.notification.data.hash;
  const hash = typeof requested === 'string' && requested.startsWith('#/') ? requested : '#/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows.find((client) => client.url.startsWith(self.registration.scope));
      if (!open) return self.clients.openWindow(self.registration.scope + hash);
      // L'application décide elle-même : elle ne quitte pas un souvenir en cours d'écriture.
      open.postMessage({ type: 'ouvrir', path: hash.slice(1) });
      return open.focus();
    }),
  );
});
