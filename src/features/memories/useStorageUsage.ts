import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export function useStorageUsage() {
  return useQuery({
    queryKey: ['storage-usage'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('storage_usage').single();
      if (error) throw error;
      const { used_bytes: used, block_bytes: limit } = data;
      return {
        photoCount: data.photo_count,
        used,
        limit,
        free: Math.max(0, limit - used),
        percent: Math.min(100, Math.round((used / limit) * 100)),
        level:
          used >= limit
            ? ('full' as const)
            : used >= data.critical_bytes
              ? ('critical' as const)
              : used >= data.warning_bytes
                ? ('warning' as const)
                : null,
      };
    },
  });
}
