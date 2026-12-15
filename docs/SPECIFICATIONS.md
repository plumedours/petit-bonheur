# Cahier des charges fonctionnel

Petit Bonheur permet à un petit groupe de remplir un bocal virtuel de mots et de photos, scellé
jusqu'à une date choisie. Le cas principal est un bocal annuel ouvert le 31 décembre. Ce n'est ni un
réseau social, ni une messagerie, ni un outil de gestion.

## Rôles

| Action                                             | Propriétaire | Membre | Extérieur |
| -------------------------------------------------- | :----------: | :----: | :-------: |
| Voir le bocal, les membres et les compteurs        |     oui      |  oui   |    non    |
| Déposer un souvenir avant l'ouverture              |     oui      |  oui   |    non    |
| Lire un souvenir scellé, même le sien              |     non      |  non   |    non    |
| Supprimer son propre souvenir scellé, sans le lire |     oui      |  oui   |    non    |
| Lire et exporter après l'ouverture                 |     oui      |  oui   |    non    |
| Inviter, révoquer, modifier les réglages           |     oui      |  non   |    non    |

## Bocal

- Nom, description facultative, thème, début, ouverture, fuseau (`America/Toronto` par défaut).
- Création rapide d'un bocal annuel et duplication des réglages d'un ancien bocal.
- Dès le premier souvenir, la date d'ouverture ne peut plus être avancée.
- L'état se calcule à partir de l'heure du serveur, sans tâche planifiée :

| État          | Condition                                     |
| ------------- | --------------------------------------------- |
| À venir       | maintenant < début                            |
| En cours      | début ≤ maintenant < ouverture                |
| Prêt à ouvrir | ouverture atteinte, pas encore ouvert         |
| Ouvert        | ouverture atteinte, ouvert par un membre      |
| Archivé       | archivé après l'ouverture ; reste consultable |

## Souvenir

- Texte (accents, emojis, retours à la ligne) ou au moins une photo ; 5 photos au plus.
- Couleur du papier, date du souvenir, suggestions facultatives.
- Considéré comme déposé uniquement après confirmation du serveur. Un échec ne perd pas le texte.
- Non modifiable une fois scellé. Un double clic ou une nouvelle tentative ne crée pas de doublon.

## Photos

- 1 600 px au plus, WebP sinon JPEG, cible de 150 à 250 Ko, 500 Ko maximum, métadonnées retirées.
- Seuils globaux configurables : avertissement à 700 Mo, important à 800 Mo, blocage à 900 Mo.
- Les souvenirs texte restent possibles quand le stockage photo est plein.

## Ouverture et archives

- Compte à rebours et cadenas, puis ouverture animée, lecture chronologique ou aléatoire.
- Progression enregistrée par personne, photos en plein écran, lecture ensemble sur un téléphone.
- Recherche dans les bocaux ouverts. Export JSON, ZIP, HTML hors ligne et PDF si raisonnable.

## Hors de la première version

Rappels, notifications push, audio, vidéo, widgets, chiffrement de bout en bout, import d'archives,
lecture synchronisée entre appareils, application native.
