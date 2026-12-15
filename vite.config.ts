import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { loadEnv, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import pkg from './package.json' with { type: 'json' };

// L'application vit sous https://<compte>.github.io/petit-bonheur/, jamais à la racine.
const BASE = '/petit-bonheur/';

/**
 * Politique de sécurité du contenu : le navigateur refuse tout script étranger et toute connexion
 * ailleurs que vers Supabase. GitHub Pages ne permet pas d'en-têtes HTTP, d'où la balise meta.
 * Absente en développement, où Vite a besoin de scripts intégrés.
 */
function contentSecurityPolicy(supabaseUrl: string | undefined): Plugin {
  const api = supabaseUrl ? new URL(supabaseUrl).origin : '';
  const policy = [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "font-src 'self'",
    `img-src 'self' blob: ${api}`,
    `connect-src 'self' ${api} ${api.replace(/^http/, 'ws')}`,
    "manifest-src 'self'",
    "worker-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
  ]
    .map((rule) => rule.trim())
    .join('; ');
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
        injectTo: 'head-prepend',
      },
    ],
  };
}

export default defineConfig(({ mode }) => ({
  base: BASE,
  plugins: [
    react(),
    tailwindcss(),
    contentSecurityPolicy(loadEnv(mode, process.cwd(), 'VITE_').VITE_SUPABASE_URL),
    VitePWA({
      // « prompt » : c'est la personne qui choisit quand passer à la nouvelle version.
      registerType: 'prompt',
      injectRegister: null,
      manifest: {
        name: 'Petit Bonheur',
        short_name: 'Petit Bonheur',
        description: 'Un bocal à souvenirs à remplir à plusieurs.',
        lang: 'fr',
        id: BASE,
        start_url: BASE,
        scope: BASE,
        display: 'standalone',
        theme_color: '#f8f3e9',
        background_color: '#f8f3e9',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Uniquement les fichiers publics de l'interface. Aucun « runtimeCaching » : les réponses
        // de Supabase, les photos et les URL signées ne sont jamais mises en cache.
        globPatterns: ['**/*.{html,js,css,svg,png}', '**/*-latin-wght-*.woff2'],
        // Outils d'export : téléchargés seulement quand on s'en sert.
        globIgnores: ['push-sw.js', '**/{buildPdf,buildSlideshow,buildZip,imageTools,jspdf}*'],
        navigateFallback: `${BASE}index.html`,
        cleanupOutdatedCaches: true,
        importScripts: ['push-sw.js'],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // Options de jsPDF que l'application n'utilise pas : inutile de les publier.
      ...Object.fromEntries(
        ['html2canvas', 'dompurify', 'canvg'].map((name) => [
          name,
          fileURLToPath(new URL('./src/lib/emptyModule.ts', import.meta.url)),
        ]),
      ),
    },
  },
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'interface',
          environment: 'jsdom',
          setupFiles: './src/test/setup.ts',
          include: ['src/**/*.test.{ts,tsx}'],
        },
      },
      {
        // Vrai PostgreSQL en WebAssembly : fonctionne sous Windows et en CI, sans Docker.
        test: { name: 'base', environment: 'node', include: ['tests/{db,functions}/**/*.test.ts'] },
      },
    ],
  },
}));
