# Petit Bonheur

_Les petits moments font les grands souvenirs._

Un bocal à souvenirs à remplir à plusieurs, en couple, en famille ou entre amis. Chacun y dépose
des petits mots et des photos. Tout reste scellé jusqu'à la date d'ouverture, puis se découvre ensemble.

> **En construction (0.8.0).** On peut créer un bocal, inviter, déposer des souvenirs
> avec photos, puis l'ouvrir. Il peut aussi être exporté en PDF, diaporama ou
> archive. La sauvegarde complète reste à faire. Voir la [feuille de route](docs/ROADMAP.md).

## Démarrer

Il faut Node.js 24 ou plus récent.

```powershell
npm ci
npm run dev
```

Puis ouvrir http://localhost:5173/petit-bonheur/

## Documentation

- [Cahier des charges](docs/SPECIFICATIONS.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Base de données](docs/DATABASE.md)
- [Sécurité](docs/SECURITY.md)
- [Installation](docs/SETUP.md)
- [Déploiement](docs/DEPLOYMENT.md)
- [Sauvegardes](docs/BACKUP.md)
- [Feuille de route](docs/ROADMAP.md)

## Technologies

React, TypeScript, Vite et Tailwind CSS, hébergés sur GitHub Pages. Supabase (PostgreSQL,
authentification, stockage) pour les données.

## Droits

Ce dépôt est public mais n'a pas de licence libre. Tous droits réservés.

Exception : les polices Fraunces et Nunito Sans (`src/assets/pdf-fonts`) sont sous licence SIL Open Font
License 1.1.
