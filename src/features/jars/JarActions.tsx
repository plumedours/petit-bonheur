import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { buttonStyles } from '@/components/ui/styles';
import { ReadingChoices } from '@/features/opening/OpeningPage';
import { useMemories, useReads } from '@/features/opening/useMemories';
import type { Jar } from './useJars';

/** Action principale d'un bocal : déposer, ouvrir ou lire, selon son état. */
export function JarActions({ jar }: { jar: Jar }) {
  const { t } = useTranslation();
  if (jar.status === 'upcoming') return null;
  if (jar.status === 'filling' || jar.status === 'ready') {
    const filling = jar.status === 'filling';
    return (
      <Link
        to={`/bocaux/${jar.id}/${filling ? 'deposer' : 'ouvrir'}`}
        className={`${buttonStyles.primary} mt-7`}
      >
        {t(filling ? 'jars.deposit' : 'jars.open')}
      </Link>
    );
  }
  return jar.memoryCount > 0 ? <Discover jar={jar} /> : null;
}

function Discover({ jar }: { jar: Jar }) {
  const { t } = useTranslation();
  const memories = useMemories(jar.id);
  const reads = useReads();
  if (!memories.data || !reads.data) return null;
  const total = memories.data.length;
  const read = memories.data.filter((memory) => reads.data.has(memory.id)).length;

  // Rien lu encore : la personne a droit à son moment d'ouverture.
  if (read === 0) {
    return (
      <Link to={`/bocaux/${jar.id}/ouvrir`} className={`${buttonStyles.primary} mt-7`}>
        {t('jars.discover')}
      </Link>
    );
  }
  return (
    <section className="mt-7">
      <h2 className="font-titre text-xl font-semibold">
        {t(read < total ? 'jars.continue' : 'jars.readAgain')}
      </h2>
      {read < total && <p className="mt-1 text-doux">{t('jars.progress', { read, total })}</p>}
      <ReadingChoices jar={jar} />
    </section>
  );
}
