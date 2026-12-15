import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { Screen } from '@/components/layout/Screen';
import { ConfirmButton } from '@/components/ui/ConfirmButton';
import { Notice } from '@/components/ui/Notice';
import { QueryFallback } from '@/components/ui/QueryFallback';
import { JarGate } from '@/features/jars/JarGate';
import type { Jar } from '@/features/jars/useJars';
import { errorKey } from '@/lib/errors';
import { cleanUpStorage } from '@/lib/storageCleanup';
import { supabase } from '@/lib/supabase';
import { formatDateTime, formatDay } from '@/utils/dates';

export function MyDepositsPage() {
  const { id } = useParams();
  return <JarGate id={id}>{(jar) => <MyDeposits jar={jar} />}</JarGate>;
}

function MyDeposits({ jar }: { jar: Jar }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const sealed = jar.status === 'filling' || jar.status === 'upcoming';
  const deposits = useQuery({
    queryKey: ['my-deposits', jar.id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('my_deposits', { p_jar: jar.id });
      if (error) throw error;
      return data;
    },
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc('delete_memory', { p_id: id });
      if (error) throw error;
      // Le souvenir est déjà retiré : un échec ici laisse des fichiers illisibles, repris plus tard.
      await cleanUpStorage().catch(() => undefined);
    },
    onSuccess: () =>
      Promise.all(
        [['my-deposits', jar.id], ['jars'], ['storage-usage']].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      ),
  });

  return (
    <Screen title={t('myDeposits.title')} backTo={`/bocaux/${jar.id}`}>
      <p className="-mt-3 mb-4 text-doux">
        {t(sealed ? 'myDeposits.hint' : 'myDeposits.hintOpen')}
      </p>
      {remove.error && <Notice tone="error">{t(errorKey(remove.error))}</Notice>}
      {!deposits.data ? (
        <QueryFallback query={deposits} />
      ) : deposits.data.length === 0 ? (
        <p>{t('myDeposits.empty')}</p>
      ) : (
        <ul className="divide-y divide-bordure">
          {deposits.data.map((deposit) => (
            <li
              key={deposit.id}
              className="flex flex-wrap items-center justify-between gap-x-3 py-3"
            >
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">
                  {t('myDeposits.memoryDate', { date: formatDay(deposit.memory_date) })}
                </span>
                <span className="block text-sm text-doux">
                  {deposit.state === 'pending'
                    ? t('myDeposits.pending')
                    : t('myDeposits.deposited', {
                        date: formatDateTime(deposit.created_at, jar.timezone),
                      })}
                </span>
                {deposit.photo_count > 0 && (
                  <span className="block text-sm text-doux">
                    {t('myDeposits.photos', { count: deposit.photo_count })}
                  </span>
                )}
              </span>
              <ConfirmButton
                compact
                question={t('myDeposits.confirm')}
                confirmLabel={t('myDeposits.remove')}
                pending={remove.isPending}
                onConfirm={() => remove.mutate(deposit.id)}
              >
                {t('myDeposits.remove')}
              </ConfirmButton>
            </li>
          ))}
        </ul>
      )}
    </Screen>
  );
}
