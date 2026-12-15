import { useQuery } from '@tanstack/react-query';
import { cleanUpStorage } from '@/lib/storageCleanup';

/** Une fois par visite, efface les photos de ses dépôts retirés ou abandonnés. Échec sans effet. */
export function useBackgroundCleanup(): void {
  useQuery({
    queryKey: ['storage-cleanup'],
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
    queryFn: async () => {
      await cleanUpStorage();
      return true;
    },
  });
}
