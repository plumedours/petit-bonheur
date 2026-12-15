import { defineConfig, devices } from '@playwright/test';

const url = 'http://localhost:4173/petit-bonheur/';

export default defineConfig({
  testDir: './tests/e2e',
  forbidOnly: !!process.env.CI,
  use: {
    baseURL: url,
    // Sinon le service worker masque des requêtes aux tests. pwa.spec.ts le réactive.
    serviceWorkers: 'block',
    locale: 'fr-CA',
    timezoneId: 'America/Toronto',
  },
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
    { name: 'ordinateur', use: { ...devices['Desktop Chrome'] } },
  ],
  // On teste la version compilée, avec le même sous-chemin que GitHub Pages.
  webServer: {
    command: 'npm run build && npm run preview',
    url,
    env: {
      // Fausse configuration : les tests interceptent tous les appels vers cette adresse.
      VITE_SUPABASE_URL: 'https://test.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
    },
    reuseExistingServer: false,
  },
});
