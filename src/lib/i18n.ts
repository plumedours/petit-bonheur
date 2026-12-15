import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import fr from './locales/fr.json';

// Pour ajouter l'anglais : créer locales/en.json et l'enregistrer dans `resources`.
void i18n.use(initReactI18next).init({
  lng: 'fr',
  fallbackLng: 'fr',
  resources: { fr: { translation: fr } },
  // React échappe déjà le texte affiché.
  interpolation: { escapeValue: false },
});

export default i18n;
