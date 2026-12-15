import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth/authContext';
import { supabase } from '@/lib/supabase';

export function useProfile() {
  const userId = useSession().user.id;
  return useQuery({
    queryKey: ['profile', userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, display_name, can_create_jars')
        .eq('id', userId)
        .single();
      if (error) throw error;
      return data;
    },
  });
}

export function useUpdateDisplayName() {
  const userId = useSession().user.id;
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (displayName: string) => {
      const { data, error } = await supabase
        .from('profiles')
        .update({ display_name: displayName })
        .eq('id', userId)
        .select('id, display_name, can_create_jars')
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (profile) => queryClient.setQueryData(['profile', userId], profile),
  });
}
