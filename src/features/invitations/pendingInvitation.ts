const KEY = 'petit-bonheur:invitation';
const TOKEN = /^[0-9a-f]{64}$/;

export const isInvitationToken = (value: unknown): value is string =>
  typeof value === 'string' && TOKEN.test(value);

/**
 * Garde l'invitation pendant la connexion, qui fait quitter l'application un instant.
 * sessionStorage : limité à cet onglet, effacé à sa fermeture.
 */
export function rememberInvitation(token: string): void {
  try {
    sessionStorage.setItem(KEY, token);
  } catch {
    // Stockage indisponible : il faudra rouvrir le lien après la connexion.
  }
}

export function pendingInvitation(): string | null {
  try {
    const token = sessionStorage.getItem(KEY);
    return isInvitationToken(token) ? token : null;
  } catch {
    return null;
  }
}

export function forgetInvitation(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Rien à effacer.
  }
}
