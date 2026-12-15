# Sécurité et confidentialité

> Les règles de base de données et de fichiers sont écrites et testées localement (`npm run test:db`).
> Elles restent à vérifier sur le vrai projet Supabase.

## Ce qui est public

Le code, l'URL Supabase et la clé publique (_publishable_) sont visibles par tous. La clé publique
désigne le projet, elle n'autorise rien en elle-même : ce sont les politiques RLS qui décident, ligne
par ligne, selon l'utilisateur connecté. Sans RLS, cette clé ouvrirait la base à tout le monde.

Les clés `service_role` et `sb_secret_` contournent RLS. Elles ne vont ni dans le frontend, ni dans
GitHub. `src/lib/env.ts` les refuse, mais la vraie protection est de ne jamais les y mettre.

## Scellement

- Lecture d'un souvenir ou d'une photo : être membre **et** `now() >= opening_at`, côté PostgreSQL.
- Le propriétaire et l'auteur n'ont aucun accès anticipé.
- Bucket privé. Photos téléchargées par un utilisateur connecté et autorisé ; aucune URL signée.
- Les compteurs et la couleur des 36 derniers papiers passent par `jar_stats` : ni texte, ni auteur. Realtime ne diffuse jamais la table `memories`.

## Fonctions privilégiées

Toute fonction `SECURITY DEFINER` fixe `search_path = ''`, vérifie `auth.uid()`, et n'est exécutable
que par `authenticated`. Une fonction d'appartenance dédiée évite les politiques récursives.

## Comptes

- Connexion Google (flux PKCE) ou e-mail et mot de passe. Aucune inscription par e-mail dans l'interface.
- La session est conservée dans le stockage local du navigateur. La déconnexion l'efface et vide le
  cache en mémoire.
- **Inscription ouverte, création sur invitation.** Toute personne ayant un compte Google peut
  s'inscrire, car il faut un compte pour accepter une invitation. Sans invitation, elle ne voit aucun
  bocal et ne peut pas en créer.
- Rejoindre un bocal donne le droit d'en créer (`profiles.can_create_jars`). Ce droit se transmet donc
  de proche en proche. Pour le retirer ou le donner à la main : tableau de bord Supabase, table
  `profiles`. Sur une base neuve, l'activer ainsi pour la première personne.
- Supprimer son compte transmet ses bocaux au plus ancien membre, ou les supprime si elle est seule.

## Photos

Chaque photo est redessinée sur l'appareil avant l'envoi. Cela retire toutes ses métadonnées, dont la
position GPS ; un test automatique le vérifie. L'original n'est jamais envoyé.

## Notifications

- Le message ne contient que le nom du bocal, et il est chiffré jusqu'à l'appareil. Google, Apple, Mozilla
  ou Microsoft le transportent sans le lire, mais savent qu'un message est envoyé.
- La fonction `notifications` n'accepte que la session d'une personne connectée ou le secret du
  planificateur. Elle n'envoie qu'à des services push connus.
- Les clés d'envoi ne sont lisibles ni par les utilisateurs, ni dans le dépôt.
- Se déconnecter supprime l'abonnement de l'appareil.

## Navigateur

- Le message en cours de rédaction est gardé en clair dans le stockage local, puis effacé après le dépôt
  ou à la déconnexion. Les photos ne sont jamais écrites sur l'appareil par l'application.
- Texte affiché par React uniquement, sans HTML injecté. Une politique CSP
  refuse les scripts étrangers et toute connexion hors Supabase.
- Le Service Worker ne met en cache que les fichiers publics de l'interface.

## Limites assumées

- **Pas de chiffrement de bout en bout.** L'administrateur du projet Supabase peut techniquement lire
  les souvenirs, même scellés, depuis le tableau de bord. Les participants doivent le savoir.
- Une sauvegarde complète contient les souvenirs scellés : la garder hors ligne et chiffrée.
- Une photo ouverte peut être enregistrée par un membre ; l'application ne peut pas l'empêcher.
