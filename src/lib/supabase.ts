import { createClient } from '@supabase/supabase-js';
import { takeAuthRedirectError } from './authRedirect';
import type { Database } from './database.types';
import { readSupabaseEnv } from './env';
import { errorKey } from './errors';

const { url, publishableKey } = readSupabaseEnv(import.meta.env);

// Lu avant la création du client, qui examine lui aussi l'adresse.
const redirectError = takeAuthRedirectError(window.location, window.history);

export const supabase = createClient<Database>(url, publishableKey, {
  auth: {
    // PKCE renvoie « ?code= ». Le flux implicite utiliserait le fragment, réservé au routeur.
    flowType: 'pkce',
    detectSessionInUrl: true,
    persistSession: true,
    autoRefreshToken: true,
  },
});

/** Clé du message à afficher si le retour de connexion a échoué, null sinon. */
export const signInErrorKey: Promise<string | null> = supabase.auth
  .initialize()
  .then(({ error }) => {
    if (redirectError === null && !error) return null;
    const key = errorKey(redirectError === null ? error : { code: redirectError });
    return key === 'errors.unknown' ? 'errors.oauthFailed' : key;
  });
