# Sauvegarde et restauration

> Sauvegarde complète non mise en place, par choix (voir la feuille de route). Ce document en garde les
> principes si elle devient nécessaire.

L'offre gratuite de Supabase n'inclut pas de sauvegarde automatique (vérifié en décembre 2026).

Une sauvegarde complète comporte **deux parties** :

1. la base PostgreSQL (comptes, bocaux, textes) ;
2. les fichiers Storage (photos). **Exporter la base ne copie pas les photos.**

Les exports de l'application (PDF, diaporama, ZIP) sont des copies d'**un bocal ouvert**. Ils ne
remplacent pas cette sauvegarde : ils ne contiennent ni les bocaux scellés, ni les comptes.

À respecter :

- Stockage local chiffré, car la sauvegarde contient les souvenirs scellés.
- Jamais dans le dépôt GitHub.
- Vérifier chaque sauvegarde et essayer une restauration avant d'en dépendre.
