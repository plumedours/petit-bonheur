import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

/**
 * Heure actuelle selon le serveur, rafraîchie toutes les 10 secondes.
 * Sert à l'affichage seulement : PostgreSQL décide toujours de ce qui est lisible.
 */
export function useServerNow(): number {
  const { data: offset = 0 } = useQuery({
    queryKey: ['server-time-offset'],
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const before = Date.now();
      const { data, error } = await supabase.rpc('server_time');
      if (error) throw error;
      const after = Date.now();
      return Date.parse(data) - (before + after) / 2;
    },
  });
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 10_000);
    return () => clearInterval(timer);
  }, []);
  return now + offset;
}
