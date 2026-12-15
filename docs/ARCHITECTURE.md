# Architecture technique

```text
Téléphone (PWA React)  --HTTPS-->  Supabase : Auth, PostgreSQL + RLS, Storage privé, Realtime
        ^
        |  fichiers statiques publics
   GitHub Pages
```

Il n'y a pas de serveur applicatif. Le code du navigateur est public et modifiable par n'importe qui :
**toute règle de sécurité vit donc dans PostgreSQL et Storage**, jamais dans React.

## Choix retenus

| Sujet          | Choix                             | Raison                                                            |
| -------------- | --------------------------------- | ----------------------------------------------------------------- |
| Routage        | `HashRouter`                      | GitHub Pages ne sait pas rediriger les liens profonds             |
| Chemin de base | `/petit-bonheur/`, aussi en local | Les erreurs de chemin se voient avant le déploiement              |
| Données        | TanStack Query, en mémoire        | Aucun souvenir écrit sur l'appareil par le cache                  |
| Écritures      | Fonctions RPC pour l'essentiel    | Opérations atomiques, contrôlées et sans relire du contenu scellé |
| Traductions    | i18next                           | L'anglais sera un simple fichier à ajouter                        |
| Polices        | Fontsource, hébergées avec l'app  | Aucune requête externe                                            |
| TypeScript     | 6.x                               | `typescript-eslint` ne prend pas encore en charge la version 7    |

## Points d'attention

- **Authentification et `#`** : avec le flux implicite, Supabase renvoie ses jetons dans le fragment
  d'URL, qui sert déjà au routeur. Prévoir le flux PKCE, qui renvoie `?code=`.
- **Invitations** : le jeton est placé après le `#`. Il n'est ainsi pas envoyé à GitHub Pages. Pendant
  la connexion, il est gardé dans `sessionStorage`, propre à l'onglet. Le QR code est dessiné sur
  l'appareil.
- **Dates** : saisies à l'heure du fuseau du bocal, enregistrées en UTC. Le compte à rebours corrige
  l'horloge du téléphone avec `server_time`, pour l'affichage seulement.
- **Photos** : réduites avec les API du navigateur, sans bibliothèque. Safari ne crée pas de WebP : le
  JPEG prend le relais. HEIC : lu par Safari seulement. Ailleurs, un message propose le JPEG ; un
  décodeur pèserait plus d'un mégaoctet pour un cas rare.
- **Lecture des photos** : téléchargement authentifié avec `no-store`, gardé en mémoire quelques minutes.
  Aucune URL signée n'est créée, donc aucune ne peut fuiter.
- **Ordre au hasard** : calculé à partir de la personne et du bocal, donc stable d'une visite à l'autre.
  La progression (`memory_reads`) suffit à reprendre la lecture.
- **Notifications** : toutes les 10 minutes, `pg_cron` remplit une file d'attente. S'il y a quelque chose
  à envoyer, `pg_net` appelle la fonction Supabase `notifications`, qui chiffre (RFC 8291) et envoie, sans
  bibliothèque ni service payant. Elle crée ses clés à sa première utilisation et les garde dans
  `private.push_config`. `public/push-sw.js` affiche les messages. Le service worker n'existe pas avec
  `npm run dev` : essayer sur le site publié.
- **Exports** : créés sur l'appareil, avec des outils chargés seulement à ce moment-là.
  - PDF : `jspdf`, texte réel et polices statiques de `src/assets/pdf-fonts`, extraites des polices
    Fontsource avec `fonttools`. Les caractères absents de ces polices (emojis, autres alphabets) sont
    dessinés en image ; `fontCoverage.ts` en donne la liste.
  - Diaporama : une page HTML autonome dont la politique CSP n'autorise que son propre script. Un souvenir
    contenant du code reste du texte.
  - ZIP : `fflate`. `souvenirs.json` contient un numéro de version, pour une importation future.
- **Temps réel** : l'application écoute `jar_stats` et recharge ses bocaux. Elle les recharge aussi au
  retour au premier plan et à la reconnexion.
- **Tests de parcours** : `tests/e2e/backend.ts` imite l'API Supabase au-dessus des vraies migrations.
- **Brouillons** : le texte en cours est la seule donnée privée qui pourra rester sur l'appareil. Il
  sera effacé après confirmation du serveur ou à la déconnexion, et l'interface le dira.

## Organisation

```text
src/app         assemblage : fournisseurs, routes
src/features    une fonctionnalité par dossier
src/components  éléments partagés (ui, jar, layout)
src/lib         configuration, i18n, thème, clients
src/utils       fonctions pures
src/styles      design tokens
tests/e2e       parcours Playwright
supabase        migrations et tests SQL
```

Les tests unitaires sont à côté du fichier testé. Ceux de la base sont dans `tests/db`.

## Dépendances à venir

Aucune prévue pour la version 1.0.

## Bouton Retour

`src/app/BackToHome.tsx` garde au plus un écran au-dessus de l'accueil dans l'historique. Il s'appuie sur
`UNSAFE_NavigationContext` de React Router : `tests/e2e/navigation.spec.ts` est à surveiller lors d'une
mise à jour de cette bibliothèque.
