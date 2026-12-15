import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth/authContext';
import { supabase } from '@/lib/supabase';

/** Supabase renvoie au plus 1 000 lignes par requête : un gros bocal se lit en plusieurs fois. */
const PAGE = 1000;

async function fetchMemories(jarId: string) {
  const load = async (from: number) => {
    const { data, error } = await supabase
      .from('memories')
      .select(
        // Le lien est précisé : memory_reads relie aussi souvenirs et profils.
        'id, content, paper_color, memory_date, created_at, author_id, profiles!memories_author_id_fkey(display_name), memory_attachments(id, storage_path, width, height, sort_order)',
      )
      .eq('jar_id', jarId)
      .order('id')
      .range(from, from + PAGE - 1);
    if (error) throw error;
    return data;
  };
  const all: Awaited<ReturnType<typeof load>> = [];
  for (;;) {
    const page = await load(all.length);
    all.push(...page);
    if (page.length < PAGE) break;
  }
  return all.map(({ profiles, memory_attachments, ...memory }) => ({
    ...memory,
    /** Nul si la personne a supprimé son compte ou quitté le bocal. */
    author: profiles?.display_name ?? null,
    photos: [...memory_attachments].sort((a, b) => a.sort_order - b.sort_order),
  }));
}

export type Memory = Awaited<ReturnType<typeof fetchMemories>>[number];

/** Souvenirs d'un bocal arrivé à sa date. Avant, le serveur renvoie une liste vide. */
export function useMemories(jarId: string) {
  return useQuery({
    queryKey: ['memories', jarId],
    queryFn: () => fetchMemories(jarId),
    staleTime: 5 * 60_000,
  });
}

export function useReads() {
  const userId = useSession().user.id;
  return useQuery({
    queryKey: ['reads', userId],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const read = new Set<string>();
      for (;;) {
        const { data, error } = await supabase
          .from('memory_reads')
          .select('memory_id')
          .order('memory_id')
          .range(read.size, read.size + PAGE - 1);
        if (error) throw error;
        for (const row of data) read.add(row.memory_id);
        if (data.length < PAGE) return read;
      }
    },
  });
}

export function useMarkRead() {
  const userId = useSession().user.id;
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (memoryId: string) => {
      const { error } = await supabase.from('memory_reads').insert({ memory_id: memoryId });
      // 23505 : déjà marqué, par exemple depuis un autre appareil.
      if (error && error.code !== '23505') throw error;
    },
    onSuccess: (_data, memoryId) =>
      queryClient.setQueryData<Set<string>>(['reads', userId], (read) =>
        new Set(read).add(memoryId),
      ),
  });
}

export function useOpenJar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (jarId: string) => {
      const { error } = await supabase.rpc('open_jar', { p_jar: jarId });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['jars'] }),
  });
}

export const photoQuery = (path: string) => ({
  queryKey: ['photo', path],
  staleTime: Infinity,
  // En mémoire seulement, et libérée après quelques minutes.
  gcTime: 5 * 60_000,
  queryFn: async (): Promise<Blob> => {
    // Téléchargement authentifié, sans URL signée à protéger, et jamais écrit dans le cache disque.
    const { data, error } = await supabase.storage
      .from('memory-photos')
      .download(path, {}, { cache: 'no-store' });
    if (error) throw error;
    return data;
  },
});
