# Sauvegarde et restauration

> Procédure détaillée et testée prévue à l'étape 14.

L'offre gratuite de Supabase n'inclut pas de sauvegarde automatique (vérifié en décembre 2026).

Une sauvegarde complète comporte **deux parties** :

1. la base PostgreSQL (comptes, bocaux, textes) ;
2. les fichiers Storage (photos). **Exporter la base ne copie pas les photos.**

À respecter :

- Stockage local chiffré, car la sauvegarde contient les souvenirs scellés.
- Jamais dans le dépôt GitHub.
- Vérifier chaque sauvegarde et essayer une restauration avant d'en dépendre.
