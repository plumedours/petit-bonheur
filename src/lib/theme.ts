export type Theme = 'light' | 'dark';

const STORAGE_KEY = 'petit-bonheur:theme';

/** Choix enregistré sur l'appareil, sinon réglage du système. */
export function getInitialTheme(): Theme {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Stockage indisponible (navigation privée) : on suit le système.
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
}

export function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Le thème reste appliqué pour la session en cours.
  }
}
