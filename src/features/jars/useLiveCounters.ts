import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useSession } from '@/features/auth/authContext';
import { supabase } from '@/lib/supabase';

/**
 * Actualise les bocaux quand un compteur change chez quelqu'un d'autre.
 * Seule la table jar_stats est diffusée : jamais le contenu d'un souvenir.
 */
export function useLiveCounters(): void {
  const queryClient = useQueryClient();
  const userId = useSession().user.id;
  useEffect(() => {
    const refresh = () => void queryClient.invalidateQueries({ queryKey: ['jars'] });
    let connected = false;
    const channel = supabase
      .channel(`compteurs:${crypto.randomUUID()}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'jar_stats' }, refresh)
      .subscribe((status) => {
        if (status !== 'SUBSCRIBED') return;
        // Après une coupure, rattrape ce qui a pu être manqué.
        if (connected) refresh();
        connected = true;
      });
    return () => void supabase.removeChannel(channel);
  }, [queryClient, userId]);
}
