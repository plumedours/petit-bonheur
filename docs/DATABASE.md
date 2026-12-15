# Base de données

Les migrations de `supabase/migrations/` font foi. Ce document les résume.

UUID partout, dates en `timestamptz` (UTC), fuseau du bocal stocké à part.

| Table                | Rôle                              | Points clés                                                   |
| -------------------- | --------------------------------- | ------------------------------------------------------------- |
| `profiles`           | Nom affiché, avatar, langue       | `id` = `auth.users.id`                                        |
| `jars`               | Bocaux                            | `opening_at > start_at` ; `opened_at`, `archived_at`          |
| `jar_members`        | Appartenance, `owner` ou `member` | unique (`jar_id`, `user_id`)                                  |
| `jar_invitations`    | Invitations                       | empreinte du jeton seulement ; expiration, usages, révocation |
| `memories`           | Souvenirs                         | `id` généré par le client pour éviter les doublons ; état     |
| `memory_attachments` | Photos                            | chemin imposé par le serveur ; taille réservée puis vérifiée  |
| `memory_reads`       | Progression de lecture            | clé (`memory_id`, `user_id`)                                  |
| `jar_stats`          | Compteurs                         | aucune donnée de contenu ; diffusable en Realtime             |
| `app_settings`       | Seuils de stockage                | lisible, modifiable par l'administrateur seulement            |

Le statut n'est pas stocké : il se déduit de `start_at`, `opening_at`, `opened_at`, `archived_at` et
`now()`. Une valeur enregistrée finirait par contredire l'heure du serveur.

`storage_cleanup` liste en plus les photos dont le souvenir a été supprimé et qui restent à effacer.

Pour les notifications : `push_subscriptions` (appareils), `notification_preferences` (choix), et dans le
schéma `private`, `notification_outbox` (file d'attente), `opening_notices` et `push_config` (clés).

## Écritures

Le navigateur lit les tables selon RLS. Il n'écrit directement que son nom, sa langue et sa progression
de lecture. Tout le reste passe par ces fonctions :

| Fonction                                                     | Qui                 | Rôle                                                  |
| ------------------------------------------------------------ | ------------------- | ----------------------------------------------------- |
| `create_jar`, `update_jar`, `set_jar_archived`, `delete_jar` | propriétaire        | Gérer un bocal                                        |
| `open_jar`                                                   | membre              | Ouvrir, une fois la date atteinte                     |
| `remove_member`                                              | propriétaire ou soi | Retirer un membre, quitter un bocal                   |
| `create_invitation`, `revoke_invitation`                     | propriétaire        | Le jeton n'est renvoyé qu'une fois                    |
| `preview_invitation`, `accept_invitation`                    | connecté            | Voir puis accepter une invitation                     |
| `begin_memory`, `finalize_memory`                            | membre              | Déposer un souvenir                                   |
| `my_deposits`, `delete_memory`                               | auteur              | Retrouver et retirer ses dépôts, sans voir le contenu |
| `start_storage_cleanup`, `finish_storage_cleanup`            | soi                 | Nettoyer ses fichiers orphelins                       |
| `storage_usage`, `server_time`, `effective_status`           | connecté            | Stockage estimé, heure du serveur, état d'un bocal    |

Les erreurs sont des codes stables (`jar_closed`, `storage_full`…) que l'application traduit.

## Dépôt d'un souvenir

1. `begin_memory` vérifie l'appartenance, les dates et les limites. Sans photo, le souvenir est scellé
   aussitôt. Avec photos, il réserve l'espace sous verrou et renvoie les chemins autorisés.
2. Le client envoie les photos vers ces chemins exacts.
3. `finalize_memory` vérifie la présence, le type et la taille des fichiers reçus, puis scelle.

L'identifiant est choisi par le téléphone : une nouvelle tentative ne crée pas de doublon. Un dépôt
inachevé expire après 24 h et devient nettoyable.

## Suppression

- **Photo.** Storage exige un droit de lecture pour supprimer. Ce droit n'est donné qu'une fois le
  souvenir retiré du bocal, à la personne chargée de l'effacer. Le scellement reste intact.
- **Bocal.** Supprimer un bocal efface ses souvenirs, membres, invitations, compteurs et progressions
  dans la même opération. Ses photos deviennent aussitôt illisibles, puis l'application les efface du
  stockage ; en cas de coupure, elle termine à la visite suivante de la personne. Avant l'ouverture, le propriétaire ne peut pas détruire un bocal contenant les souvenirs
  des autres.
- **Compte.** `prepare_account_deletion` transmet ou supprime les bocaux et traite les souvenirs
  (gardés sans auteur, ou effacés). L'application efface les fichiers, puis `delete_account` supprime
  le compte. Depuis le tableau de bord, supprimer un propriétaire de bocal reste bloqué : c'est voulu.

## Limites

5 photos par souvenir, 5 000 caractères, 200 dépôts par personne et par 24 h, 10 envois en cours,
30 membres par bocal, 50 bocaux par propriétaire, 10 invitations actives par bocal.

Seuils de stockage : table `app_settings`, modifiable depuis le tableau de bord Supabase.

## Tests

`npm run test:db` applique les migrations à un PostgreSQL en WebAssembly, sans Docker, et vérifie les
accès de A, B et C. Les schémas `auth` et `storage` y sont imités : l'API Storage et l'authentification
réelles restent à vérifier sur le projet Supabase.

## Vider les données de test

Efface **tous** les bocaux, sans retour possible. Les comptes, leurs droits et les notifications restent.

1. Storage > `memory-photos` : tout sélectionner et supprimer. Le SQL ne peut pas effacer les fichiers.
2. SQL Editor : le reste (souvenirs, participants, invitations) part avec les bocaux.

```sql
delete from public.jars;
delete from public.storage_cleanup;
```

3. Authentication > Users : supprimer seulement les comptes de test.

Un compte supprimé puis recréé ne peut plus créer de bocal. Pour lui rendre ce droit : table `profiles`,
colonne `can_create_jars`.
