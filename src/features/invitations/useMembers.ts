import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { appUrl } from '@/lib/authRedirect';
import { supabase } from '@/lib/supabase';

export function useMembers(jarId: string) {
  return useQuery({
    queryKey: ['members', jarId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('jar_members')
        .select('user_id, role, joined_at, profiles(display_name)')
        .eq('jar_id', jarId)
        .order('joined_at');
      if (error) throw error;
      return data;
    },
  });
}

/** onLeft : appelé quand la personne vient de se retirer elle-même. */
export function useRemoveMember(jarId: string, selfId: string, onLeft: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await supabase.rpc('remove_member', { p_jar: jarId, p_user: userId });
      if (error) throw error;
    },
    onSuccess: (_data, userId) => {
      if (userId === selfId) onLeft();
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ['members', jarId] }),
        queryClient.invalidateQueries({ queryKey: ['jars'] }),
      ]);
    },
  });
}

/** Réservé au propriétaire : les autres reçoivent une liste vide. */
export function useInvitations(jarId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['invitations', jarId],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('jar_invitations')
        .select('id, expires_at, max_uses, use_count')
        .eq('jar_id', jarId)
        .is('revoked_at', null)
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data.filter((invitation) => invitation.use_count < invitation.max_uses);
    },
  });
}

export function useCreateInvitation(jarId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    // Le lien ne vit qu'en mémoire : pas de trace une fois l'écran quitté.
    gcTime: 0,
    mutationFn: async () => {
      const { data, error } = await supabase.rpc('create_invitation', { p_jar: jarId }).single();
      if (error) throw error;
      return { id: data.invitation_id, link: `${appUrl()}#/invitation/${data.token}` };
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['invitations', jarId] }),
  });
}

export function useRevokeInvitation(jarId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc('revoke_invitation', { p_invitation: id });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['invitations', jarId] }),
  });
}
