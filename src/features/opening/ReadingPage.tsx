import { useQueryClient } from '@tanstack/react-query';
import { motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useParams, useSearchParams } from 'react-router';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { QueryFallback } from '@/components/ui/QueryFallback';
import { buttonStyles } from '@/components/ui/styles';
import { useSession } from '@/features/auth/authContext';
import { JarGate } from '@/features/jars/JarGate';
import type { Jar } from '@/features/jars/useJars';
import { formatDay } from '@/utils/dates';
import { isReadingOrder, orderMemories, type ReadingOrder } from '@/utils/readingOrder';
import { PhotoGallery } from './PhotoGallery';
import { photoQuery, useMarkRead, useMemories, useReads, type Memory } from './useMemories';
import { useWakeLock } from './useWakeLock';

export function ReadingPage() {
  const { id } = useParams();
  return <JarGate id={id}>{(jar) => <Reading jar={jar} />}</JarGate>;
}

function Reading({ jar }: { jar: Jar }) {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const userId = useSession().user.id;
  const memories = useMemories(jar.id);
  const reads = useReads();
  const requested = params.get('ordre');
  const order: ReadingOrder = isReadingOrder(requested) ? requested : 'chronologique';
  const ordered = useMemo(
    () => orderMemories(memories.data ?? [], order, userId + jar.id),
    [memories.data, order, userId, jar.id],
  );

  if (jar.status === 'filling' || jar.status === 'upcoming') {
    return <Navigate to={`/bocaux/${jar.id}`} replace />;
  }
  // Pas encore ouvert : on passe d'abord par le moment de l'ouverture.
  if (jar.status === 'ready') return <Navigate to={`/bocaux/${jar.id}/ouvrir`} replace />;
  if (!memories.data || !reads.data || ordered.length === 0) {
    return (
      <Screen title={jar.name} backTo={`/bocaux/${jar.id}`}>
        {memories.data && reads.data ? (
          <p>{t('opening.empty')}</p>
        ) : (
          <QueryFallback query={memories.error ? memories : reads} />
        )}
      </Screen>
    );
  }
  return (
    <Reader
      key={order}
      jar={jar}
      memories={ordered}
      initialReads={reads.data}
      together={params.get('ensemble') === '1'}
    />
  );
}

function Reader({
  jar,
  memories,
  initialReads,
  together,
}: {
  jar: Jar;
  memories: Memory[];
  initialReads: Set<string>;
  together: boolean;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { mutate: markRead } = useMarkRead();
  // Reprend au premier souvenir non lu. Tout est lu : on recommence du début.
  const [index, setIndex] = useState(() =>
    Math.max(
      0,
      memories.findIndex((memory) => !initialReads.has(memory.id)),
    ),
  );
  const [known] = useState(() => new Set(initialReads));
  useWakeLock(together);
  const memory = memories[index];
  const next = memories[index + 1];

  useEffect(() => {
    if (!memory || known.has(memory.id)) return;
    known.add(memory.id);
    // Un échec n'interrompt pas la lecture : ce souvenir sera simplement proposé à nouveau.
    markRead(memory.id);
  }, [memory, known, markRead]);

  useEffect(() => {
    for (const photo of next?.photos ?? []) {
      void queryClient.prefetchQuery(photoQuery(photo.storage_path));
    }
  }, [next, queryClient]);

  const go = (target: number) => {
    setIndex(target);
    window.scrollTo({ top: 0 });
  };

  return (
    <Screen title={jar.name} backTo={`/bocaux/${jar.id}`}>
      {memory ? (
        <>
          <p className="-mt-3 mb-5 font-semibold text-doux" aria-live="polite">
            {t('reading.position', { current: index + 1, total: memories.length })}
          </p>
          <Paper key={memory.id} memory={memory} together={together} />
          <div className="mt-7 grid gap-3">
            <Button onClick={() => go(index + 1)}>
              {t(next ? 'reading.next' : 'reading.finish')}
            </Button>
            {index > 0 && (
              <Button variant="secondary" onClick={() => go(index - 1)}>
                {t('reading.previous')}
              </Button>
            )}
          </div>
        </>
      ) : (
        <div className="grid gap-3">
          <p className="font-titre text-2xl font-semibold text-balance">{t('reading.end')}</p>
          <p className="mb-4">{t('reading.endHint')}</p>
          <Link to={`/bocaux/${jar.id}`} className={buttonStyles.primary}>
            {t('reading.backToJar')}
          </Link>
          <Button variant="secondary" onClick={() => go(0)}>
            {t('reading.restart')}
          </Button>
        </div>
      )}
    </Screen>
  );
}

function Paper({ memory, together }: { memory: Memory; together: boolean }) {
  const { t } = useTranslation();
  const [revealed, setRevealed] = useState(!together);
  const article = useRef<HTMLElement>(null);
  // Les lecteurs d'écran annoncent le nouveau souvenir sans avoir à le chercher.
  useEffect(() => article.current?.focus({ preventScroll: true }), []);
  const author = memory.author ?? t('members.former');

  return (
    <motion.article
      ref={article}
      tabIndex={-1}
      aria-label={t('reading.memoryOf', { date: formatDay(memory.memory_date) })}
      // Le papier se déplie vers le bas.
      initial={{ scaleY: 0.2, rotateX: 50, opacity: 0 }}
      animate={{ scaleY: 1, rotateX: 0, opacity: 1 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
      style={{
        background: `var(--papier-${memory.paper_color}, var(--papier-creme))`,
        originY: 0,
        transformPerspective: 900,
      }}
      className="rounded-lg p-6 text-[#3d3327] shadow-md outline-none"
    >
      {memory.content && (
        <p
          className={`font-titre wrap-anywhere whitespace-pre-line ${together ? 'text-3xl leading-snug' : 'text-xl leading-relaxed'}`}
        >
          {memory.content}
        </p>
      )}
      {memory.photos.length > 0 && <PhotoGallery photos={memory.photos} />}
      <footer className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <span>{formatDay(memory.memory_date)}</span>
        {revealed ? (
          <span className="font-semibold wrap-anywhere">{author}</span>
        ) : (
          <button
            type="button"
            onClick={() => setRevealed(true)}
            className="min-h-11 font-semibold underline"
          >
            {t('reading.whoWrote')}
          </button>
        )}
      </footer>
    </motion.article>
  );
}
