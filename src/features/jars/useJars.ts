import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth/authContext';
import { cleanUpStorage } from '@/lib/storageCleanup';
import { supabase } from '@/lib/supabase';

export const JAR_STATUSES = ['ready', 'filling', 'upcoming', 'opened', 'archived'] as const;
export type JarStatus = (typeof JAR_STATUSES)[number];

async function fetchJars() {
  const { data, error } = await supabase
    .from('jars')
    .select(
      'id, owner_id, name, description, theme, start_at, opening_at, timezone, effective_status, jar_stats(memory_count, photo_count, member_count, recent_colors)',
    )
    .order('opening_at');
  if (error) throw error;
  return data.map(({ effective_status, jar_stats, ...jar }) => ({
    ...jar,
    status: effective_status as JarStatus,
    memoryCount: jar_stats?.memory_count ?? 0,
    colors: jar_stats?.recent_colors ?? [],
    memberCount: jar_stats?.member_count ?? 0,
  }));
}

export type Jar = Awaited<ReturnType<typeof fetchJars>>[number];

/** Délai avant la prochaine bascule d'état (début ou ouverture), au plus une heure. */
function nextChange(jars: Jar[] | undefined): number | false {
  const now = Date.now();
  const delays = (jars ?? [])
    .flatMap((jar) => [Date.parse(jar.start_at), Date.parse(jar.opening_at)])
    .map((date) => date - now)
    .filter((delay) => delay > -60_000);
  if (delays.length === 0) return false;
  return Math.min(Math.max(Math.min(...delays) + 1000, 5000), 3_600_000);
}

export function useJars() {
  const userId = useSession().user.id;
  return useQuery({
    queryKey: ['jars', userId],
    queryFn: fetchJars,
    refetchInterval: (query) => nextChange(query.state.data),
  });
}

export function useJar(id: string | undefined) {
  const query = useJars();
  return { ...query, jar: query.data?.find((jar) => jar.id === id) };
}

/** Bocal mis en avant : prêt à ouvrir, puis en cours, puis à venir, par date d'ouverture. */
export const sortByPriority = (jars: Jar[]): Jar[] =>
  [...jars].sort((a, b) => JAR_STATUSES.indexOf(a.status) - JAR_STATUSES.indexOf(b.status));

export type JarInput = {
  id: string;
  name: string;
  description: string;
  theme: string;
  startAt: string;
  openingAt: string;
  timezone: string;
};

export function useSaveJar(mode: 'create' | 'update') {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: JarInput) => {
      const values = {
        p_name: input.name,
        p_description: input.description,
        p_theme: input.theme,
        p_start_at: input.startAt,
        p_opening_at: input.openingAt,
        p_timezone: input.timezone,
      };
      const { error } =
        mode === 'create'
          ? await supabase.rpc('create_jar', { p_id: input.id, ...values })
          : await supabase.rpc('update_jar', { p_jar: input.id, ...values });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['jars'] }),
  });
}

export function useArchiveJar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, archived }: { id: string; archived: boolean }) => {
      const { error } = await supabase.rpc('set_jar_archived', { p_jar: id, p_archived: archived });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['jars'] }),
  });
}

/** onDeleted quitte l'écran avant l'actualisation, qui ferait disparaître le bocal affiché. */
export function useDeleteJar(onDeleted: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc('delete_jar', { p_jar: id });
      if (error) throw error;
      // Le bocal est déjà supprimé : un échec ici laisse des fichiers privés, repris plus tard.
      await cleanUpStorage().catch(() => undefined);
    },
    onSuccess: () => {
      onDeleted();
      return queryClient.invalidateQueries({ queryKey: ['jars'] });
    },
  });
}
