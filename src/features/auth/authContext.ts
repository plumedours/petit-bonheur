import type { Session } from '@supabase/supabase-js';
import { createContext, use } from 'react';

export type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  /** recovery : arrivé par un lien « mot de passe oublié ». */
  | { status: 'signedIn'; session: Session; recovery: boolean };

export const AuthContext = createContext<AuthState>({ status: 'loading' });

export const useAuth = () => use(AuthContext);

/** Réservé aux écrans placés derrière RequireAuth. */
export function useSession(): Session {
  const auth = useAuth();
  if (auth.status !== 'signedIn') throw new Error('Session requise');
  return auth.session;
}
