/**
 * Supabase signale un échec de connexion par des paramètres d'URL, parfois aussi dans le fragment.
 * Or le fragment sert au routeur : on lit l'erreur puis on nettoie l'adresse avant tout affichage.
 */
export function takeAuthRedirectError(location: Location, history: History): string | null {
  const url = new URL(location.href);
  const fragment = new URLSearchParams(url.hash.replace(/^#/, ''));
  const inFragment = !url.hash.startsWith('#/') && fragment.has('error');
  const code =
    url.searchParams.get('error_code') ??
    url.searchParams.get('error') ??
    (inFragment ? (fragment.get('error_code') ?? fragment.get('error')) : null);
  if (code === null) return null;
  for (const name of ['error', 'error_code', 'error_description']) url.searchParams.delete(name);
  if (inFragment) url.hash = '';
  history.replaceState(history.state, '', url.toString());
  return code;
}

/** Adresse de retour : celle de l'application, sans fragment ni paramètre. */
export function appUrl(): string {
  return new URL(import.meta.env.BASE_URL, window.location.origin).toString();
}
