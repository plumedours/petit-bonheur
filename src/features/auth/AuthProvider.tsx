import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { supabase } from '@/lib/supabase';
import { AuthContext, type AuthState } from './authContext';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' });
  const queryClient = useQueryClient();
  const userId = useRef<string | null>(null);

  useEffect(() => {
    // Ne jamais appeler Supabase ici : la bibliothèque tient un verrou pendant cette fonction.
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      const nextUser = session?.user.id ?? null;
      // Changement de personne sur le même appareil : rien de l'ancienne ne doit rester en mémoire.
      if (userId.current !== null && userId.current !== nextUser) queryClient.clear();
      userId.current = nextUser;
      setState((previous) =>
        session
          ? {
              status: 'signedIn',
              session,
              recovery:
                event === 'PASSWORD_RECOVERY' ||
                (event !== 'USER_UPDATED' && previous.status === 'signedIn' && previous.recovery),
            }
          : { status: 'signedOut' },
      );
    });
    return () => data.subscription.unsubscribe();
  }, [queryClient]);

  return <AuthContext value={state}>{children}</AuthContext>;
}
