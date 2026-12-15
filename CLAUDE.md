# Petit Bonheur : conventions du projet

Bocal à souvenirs partagé, scellé jusqu'à sa date d'ouverture. Communiquer en français.
Avant de coder, lire `docs/ROADMAP.md` (avancement) et `docs/SECURITY.md` (règles).

## Commandes

- `npm run dev` : serveur local sur http://localhost:5173/petit-bonheur/
- `npm run check` : format, lint, types, tests et compilation. À passer avant chaque commit.
- `npm run test:e2e` : tests Playwright (`npx playwright install chromium` la première fois)

## Règles absolues

- Un souvenir scellé ne quitte jamais le serveur : on ne masque pas côté client, on n'envoie pas.
- L'heure de PostgreSQL fait foi, jamais celle du téléphone.
- Aucune clé `service_role` ou `sb_secret_` dans le frontend, les variables `VITE_` ou le dépôt.
- Aucun souvenir, photo, URL signée ou réponse API dans un cache persistant.
- Pas de `dangerouslySetInnerHTML`, pas de contenu de souvenir dans la console ou les erreurs.
- Aucun service payant, tracking ou requête vers un tiers sans accord explicite.
- Le dépôt est public : aucune donnée personnelle, même dans les tests ou les captures.

## Code

- TypeScript strict, pas de `any`. Import absolu avec `@/`.
- Une fonctionnalité = un dossier dans `src/features/`. `components/` est réservé au partagé.
- Créer un dossier quand il reçoit son premier fichier ; installer une dépendance quand elle sert.
- Textes affichés dans `src/lib/locales/fr.json`, jamais en dur.
- Couleurs via les tokens de `src/styles/index.css`. Zones tactiles d'au moins 44 px.
- Formulaires : React Hook Form et Zod. Données distantes : TanStack Query.
- Identifiants de code en anglais ; commentaires et documentation en français.

## Base de données

- Toute modification passe par un fichier dans `supabase/migrations/`, jamais modifié après application.
- Toute table a RLS activé et des tests avec les comptes A, B (membres) et C (extérieur).
- Pas de migration destructive automatique en production.

## Git

- Identité **locale au dépôt** uniquement. Ne pas toucher à la configuration globale.
- Remote : compte personnel `plumedours`. Vérifier identité et remote avant le premier push.
- Commits courts au format `type: description` (`feat`, `fix`, `docs`, `test`, `chore`).
