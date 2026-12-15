import { useDeferredValue, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useParams } from 'react-router';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { QueryFallback } from '@/components/ui/QueryFallback';
import { TextField } from '@/components/ui/TextField';
import { JarGate } from '@/features/jars/JarGate';
import type { Jar } from '@/features/jars/useJars';
import { formatDay } from '@/utils/dates';
import { orderMemories } from '@/utils/readingOrder';
import { matches } from '@/utils/search';
import { PaperCard } from './PaperCard';
import { useMemories } from './useMemories';

/** Affichés par paquets : leurs photos ne se téléchargent qu'une fois à l'écran. */
const BATCH = 15;

export function BrowsePage() {
  const { id } = useParams();
  return <JarGate id={id}>{(jar) => <Browse jar={jar} />}</JarGate>;
}

function Browse({ jar }: { jar: Jar }) {
  const { t } = useTranslation();
  const memories = useMemories(jar.id);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(BATCH);
  const deferred = useDeferredValue(query);
  const former = t('members.former');
  const found = useMemo(
    () =>
      orderMemories(memories.data ?? [], 'chronologique', '').filter((memory) =>
        matches(deferred.trim(), [
          memory.content,
          memory.author ?? former,
          formatDay(memory.memory_date),
        ]),
      ),
    [memories.data, deferred, former],
  );

  if (jar.status !== 'opened' && jar.status !== 'archived') {
    return <Navigate to={`/bocaux/${jar.id}`} replace />;
  }
  return (
    <Screen title={t('browse.title')} backTo={`/bocaux/${jar.id}`}>
      {!memories.data ? (
        <QueryFallback query={memories} />
      ) : (
        <>
          <TextField
            label={t('browse.search')}
            hint={t('browse.hint')}
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setLimit(BATCH);
            }}
          />
          <p role="status" className="my-5 font-semibold">
            {t('browse.results', { count: found.length })}
          </p>
          <ul className="grid gap-5">
            {found.slice(0, limit).map((memory) => (
              <li key={memory.id}>
                <PaperCard
                  memory={memory}
                  signature={
                    <span className="font-semibold wrap-anywhere">{memory.author ?? former}</span>
                  }
                />
              </li>
            ))}
          </ul>
          {found.length > limit && (
            <Button variant="secondary" className="mt-6" onClick={() => setLimit(limit + BATCH)}>
              {t('browse.more')}
            </Button>
          )}
        </>
      )}
    </Screen>
  );
}
