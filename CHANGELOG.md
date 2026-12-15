# Journal des modifications

Format inspiré de [Keep a Changelog](https://keepachangelog.com/fr/), versions sémantiques.

## [1.0.0] - 2026-12-15

### Modifié

- Le bouton Retour du téléphone ramène à l'accueil en une fois, puis quitte l'application.

## [0.9.0] - 2026-12-15

### Ajouté

- Notifications push, au choix de chacun : rappel hebdomadaire, ouverture d'un bocal, nouveau dépôt.
- Bouton d'essai, et désabonnement automatique à la déconnexion.

## [0.8.0] - 2026-12-15

### Ajouté

- Copies d'un bocal ouvert : livre PDF, diaporama hors ligne, archive ZIP (photos, textes, album, JSON).
- Recherche dans les souvenirs, sans tenir compte des accents.
- Suppression d'un bocal ouvert, avec proposition d'en garder une copie avant.

## [0.7.1] - 2026-12-15

### Corrigé

- Les papiers dessinés dans le bocal ont la couleur choisie au moment du dépôt (nouvelle migration).

## [0.7.0] - 2026-12-15

### Ajouté

- Ouverture animée du bocal, une fois la date atteinte, pour chaque participant.
- Lecture dans l'ordre ou au hasard, reprise où l'on s'est arrêté, photos en plein écran.
- Lecture à plusieurs sur un téléphone : texte en grand, auteur à deviner, écran allumé.
- Archivage d'un bocal ouvert.

## [0.6.0] - 2026-12-15

### Ajouté

- Installation sur Android et iOS, page d'aide, icônes.
- Interface disponible hors ligne. Aucune donnée privée en cache.
- Nouvelle version proposée, jamais imposée, et pas pendant un dépôt.
- Politique de sécurité du contenu (CSP).
- Publication automatique sur GitHub Pages après vérification.

## [0.5.0] - 2026-12-15

### Ajouté

- Dépôt d'un souvenir : message, couleur, date, suggestions, brouillon, animation du papier.
- Photos : 5 au plus, réduites sur l'appareil, métadonnées et position GPS retirées.
- Reprise après une coupure, sans perte ni doublon.
- Mes dépôts : retirer un souvenir sans en révéler le contenu.
- Compteurs actualisés en direct, message hors connexion, espace photo dans les réglages.

### Modifié

- Créer un bocal est réservé aux personnes déjà invitées dans un bocal (nouvelle migration).

## [0.4.0] - 2026-12-15

### Ajouté

- Bocaux : création annuelle ou libre, accueil, liste par état, modification, duplication, suppression.
- Compte à rebours fondé sur l'heure du serveur.
- Participants, invitations par lien ou QR code, partage natif, révocation, départ d'un membre.
- L'invitation est conservée pendant la connexion.
- Tests de parcours à deux personnes sur les vraies migrations SQL.

## [0.3.0] - 2026-12-15

### Ajouté

- Connexion Google et par e-mail, session conservée, déconnexion.
- Mot de passe oublié et changement de mot de passe.
- Accueil connecté, réglages, nom affiché, page de confidentialité.
- Suppression de compte, avec choix du sort des souvenirs (nouvelle migration).

## [0.2.0] - 2026-12-15

### Ajouté

- Migrations SQL : tables, RLS, fonctions sécurisées, bucket privé des photos.
- Tests de permissions avec trois comptes, sans Docker.
- Commandes `db:push`, `db:types` et `test:db`.

## [0.1.0] - 2026-12-15

### Ajouté

- Projet React, TypeScript strict, Vite et Tailwind CSS, servi sous `/petit-bonheur/`.
- Écran d'accueil, bocal SVG, logo, thèmes clair et sombre, polices hébergées localement.
- Internationalisation, français par défaut.
- Lecture de la configuration Supabase, avec refus des clés d'administration.
- ESLint, Prettier, Vitest et Playwright.
- Documentation initiale.
