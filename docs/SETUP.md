# Installation et configuration

## Sur un PC Windows

Il faut Git et Node.js 24 ou plus récent. Docker, WSL et GitHub CLI ne sont pas nécessaires.

```powershell
cd $HOME\source\repos\petit-bonheur
npm.cmd ci
npm.cmd run dev
```

`npm.cmd` évite l'erreur « l'exécution de scripts est désactivée » de PowerShell.

Ouvrir http://localhost:5173/petit-bonheur/ ; `Ctrl+C` arrête le serveur.

## Variables d'environnement

Copier `.env.example` vers `.env.local` s'il n'existe pas, puis renseigner :

| Variable                        | Où la trouver                                  |
| ------------------------------- | ---------------------------------------------- |
| `VITE_SUPABASE_URL`             | Projet Supabase, URL du projet                 |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Projet Supabase, clés d'API, clé _publishable_ |

`.env.local` est ignoré par Git. L'écran d'accueil actuel fonctionne sans ces valeurs.

Coller les valeurs juste après le `=`, sans guillemets ni espaces, puis relancer le serveur.

## Projet Supabase

Organisation Free, région **Canada (Central)**. Dans « Data access » : Data API activée, accès
automatique des nouvelles tables **désactivé**, RLS automatique **activé**.

Appliquer les migrations, sans Docker :

```powershell
npx.cmd supabase@3.6.0 login
npx.cmd supabase@3.6.0 link
npm.cmd run db:push
npm.cmd run db:types
```

`db:push` liste les migrations et demande une confirmation. `db:types` régénère
`src/lib/database.types.ts`. À refaire après chaque nouvelle migration.

## Connexion

### Adresses de retour

Supabase, Authentication > URL Configuration :

- **Site URL** : `http://localhost:5173/petit-bonheur/` (à remplacer par l'adresse GitHub Pages)
- **Redirect URLs** : `http://localhost:5173/petit-bonheur/`

### Google

1. Google Cloud, avec un compte **personnel** : créer un projet `Petit Bonheur`, sans facturation.
2. Google Auth Platform : audience **External**, portées `openid`, `userinfo.email` et
   `userinfo.profile` uniquement.
3. Clients > application **Web** :
   - origine JavaScript : `http://localhost:5173`
   - URI de redirection : l'adresse de rappel affichée par Supabase
     (`https://<projet>.supabase.co/auth/v1/callback`)
4. Supabase, Authentication > Providers > Google : activer, coller l'identifiant et le secret.

Le secret Google va dans Supabase seulement : jamais dans `.env.local`, le dépôt ou une discussion.
Sans domaine personnalisé, Google affiche l'adresse `supabase.co` du projet. C'est normal.

### Compte de secours par e-mail

Supabase, Authentication > Users > Add user : créer l'utilisateur avec un mot de passe et une adresse
déjà confirmée. Transmettre le mot de passe par un moyen sûr ; la personne le change dans les réglages.

L'e-mail « mot de passe oublié » n'arrive qu'aux membres de l'équipe du projet Supabase. Pour les
autres, définir un nouveau mot de passe depuis le tableau de bord.

## Identité Git

Uniquement pour ce dépôt, sans `--global` :

```powershell
git config --local user.name "plumedours"
git config --local user.email "ADRESSE_NOREPLY_GITHUB"
```

L'adresse noreply se trouve sur GitHub, dans Settings > Emails.
