import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/components/layout/Screen';
import { QueryFallback } from '@/components/ui/QueryFallback';
import { useJar, type Jar } from './useJars';

/** Charge le bocal demandé. Un bocal inconnu et un bocal interdit donnent le même message. */
export function JarGate({
  id,
  children,
}: {
  id: string | undefined;
  children: (jar: Jar) => ReactNode;
}) {
  const { t } = useTranslation();
  const query = useJar(id);
  if (query.jar) return children(query.jar);
  return (
    <Screen title={t('jars.title')} backTo="/bocaux">
      {query.data ? <p>{t('jars.notFound')}</p> : <QueryFallback query={query} />}
    </Screen>
  );
}
