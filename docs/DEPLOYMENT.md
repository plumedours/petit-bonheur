# Déploiement

- Dépôt public `plumedours/petit-bonheur`, sans licence : code visible, tous droits réservés.
- Site : https://plumedours.github.io/petit-bonheur/
- À chaque push sur `main`, `.github/workflows/deploy.yml` vérifie tout, puis publie `dist`. Un test en
  échec bloque la publication.

Avec GitHub Free, GitHub Pages exige un dépôt public. Cela ne rend publics ni les comptes, ni les
souvenirs.

## 1. Clé SSH personnelle

Une clé réservée au compte `plumedours`, avec l'alias `github-personal` dans `~/.ssh/config` :

```text
Host github-personal
  HostName github.com
  User git
  IdentityFile ~/.ssh/id_ed25519_plumedours
  IdentitiesOnly yes
```

Ajouter la clé **publique** (`.pub`) sur GitHub, Settings > SSH and GPG keys. À la première connexion,
l'empreinte ED25519 affichée doit être celle que publie GitHub :
https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/githubs-ssh-key-fingerprints

`ssh -T git@github-personal` doit répondre `Hi plumedours!`.

## 2. Dépôt local

```powershell
git init -b main
git config --local user.name "plumedours"
git config --local user.email "ADRESSE_NOREPLY_GITHUB"
git remote add origin git@github-personal:plumedours/petit-bonheur.git
git add .
git status
```

`.env.local` ne doit pas apparaître dans la liste. Ne jamais utiliser `--global`.

## 3. Réglages GitHub

1. Créer le dépôt `petit-bonheur`, **Public**, sans README, .gitignore ni licence.
2. Settings > Secrets and variables > Actions > onglet **Variables** : ajouter `VITE_SUPABASE_URL` et
   `VITE_SUPABASE_PUBLISHABLE_KEY`, avec les valeurs de `.env.local`.
3. Settings > Pages > Source : **GitHub Actions**.
4. `git push -u origin main`, puis suivre l'onglet Actions.

## 4. Réglages Supabase et Google

1. Supabase, Authentication > URL Configuration :
   - Site URL : `https://plumedours.github.io/petit-bonheur/`
   - Redirect URLs : la même adresse, en gardant celle de `localhost` pour le développement.
2. Google Cloud, client OAuth, origines JavaScript : ajouter `https://plumedours.github.io`.

## 5. Fermer les inscriptions

Quand toutes les personnes prévues se sont connectées une fois : Supabase, réglages d'authentification,
désactiver **Allow new users to sign up**. Les comptes existants continuent de fonctionner. Pour ajouter
quelqu'un, réactiver ce réglage le temps de sa première connexion.

## 6. À vérifier sur de vrais téléphones

- [ ] Installation sur Android depuis Chrome, sur iPhone depuis Safari
- [ ] Ouverture en plein écran, sans barre d'adresse
- [ ] Connexion Google depuis l'application installée
- [ ] Photo de la galerie et de l'appareil photo, en portrait et en paysage
- [ ] Mode avion : message clair, puis reprise
- [ ] Compteur actualisé sur l'autre téléphone

## Nouvelle version

1. Appliquer d'abord les migrations : `npm run db:push`. Le workflow ne le fait jamais.
2. Si `supabase/functions/` a changé : `npm run functions:deploy`, sans Docker.
3. Monter la version dans `package.json` et compléter `CHANGELOG.md`.
4. Pousser sur `main`. Les applications installées proposent ensuite « Actualiser ».
