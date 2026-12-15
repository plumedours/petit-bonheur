# Feuille de route

## Avancement

- [x] 0. Audit de l'environnement
- [x] 1. Projet local
- [x] 2. Compte et projet Supabase
- [x] 3. Base de données
- [ ] 4. Sécurité (tests A, B et C réussis en local, à refaire sur le vrai projet)
- [x] 5. Authentification (connexion Google vérifiée en réel ; e-mail et suppression de compte à vérifier)
- [x] 6. Bocaux
- [x] 7. Invitations
- [x] 8. Dépôt d'un souvenir
- [x] 9. Photos et quotas
- [ ] 10. Synchronisation (compteurs en direct à vérifier en réel)
- [ ] 11. Direction artistique (commencée : tokens, logo, bocal)
- [ ] 12. Écrans (commencée : accueil, sans connexion)
- [x] 13. Ouverture
- [x] 14. Archives et exports. Sauvegarde complète : écartée pour l'instant (voir plus bas)
- [ ] 15. PWA (testée dans Chromium, à vérifier sur de vrais téléphones)
- [x] 16. GitHub et déploiement
- [ ] 17. Tests complets, dont téléphones réels
- [x] 18. Version 1.0.0
- [ ] 19. Maintenance

## Décisions prises

- **Pas de sauvegarde complète** pour l'instant, choix du 15 décembre 2026. Risque accepté : si le projet
  Supabase est perdu avant l'ouverture d'un bocal, ses souvenirs le sont aussi.
- **Supabase conservé.** Neon ne met pas en pause les projets gratuits, mais la connexion, les photos, le
  temps réel et le scellement seraient à refaire.
- Notifications avancées à la version 0.9 (prévues « plus tard » au départ).
- Dépôt public sans licence, GitHub Pages. Inscriptions fermées dans Supabase une fois tout le monde connecté.
- Création de bocaux réservée aux personnes invitées dans un bocal ; seul le créateur d'un bocal y invite.
- Connexion Google, et comptes créés à la main en secours.
- Compte supprimé : souvenirs gardés sous « Ancien membre », avec l'option de tout effacer.

## Limites des offres gratuites

Vérifiées le 15 décembre 2026, susceptibles de changer. Sources : https://supabase.com/pricing et
https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits

- Supabase : base de 500 Mo, stockage de 1 Go, transfert de 5 Go, 2 projets actifs, pas de sauvegarde
  automatique, **mise en pause après une semaine d'inactivité**.
- E-mails intégrés de Supabase : 2 par heure, vers les membres de l'équipe du projet seulement.
- GitHub Pages : dépôt public avec GitHub Free, site de 1 Go, environ 100 Go de transfert par mois.

## Alertes de sécurité connues

`npm audit` signale `glob` et `minimatch`, utilisés par `workbox-build` à la compilation seulement, sur nos
propres fichiers. Rien n'en est envoyé aux utilisateurs (`npm audit --omit=dev` : 0 alerte). À revoir à
chaque mise à jour des dépendances.

## Plus tard

Voir « Hors de la première version » dans [SPECIFICATIONS.md](SPECIFICATIONS.md).
