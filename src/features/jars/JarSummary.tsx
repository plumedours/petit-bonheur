import { useTranslation } from 'react-i18next';
import { Jar as JarDrawing } from '@/components/jar/Jar';
import { useServerNow } from '@/hooks/useServerNow';
import { formatDateTime, timeLeft } from '@/utils/dates';
import type { Jar } from './useJars';

/** Bocal en grand, avec son compteur et le temps restant. */
export function JarSummary({ jar }: { jar: Jar }) {
  const { t } = useTranslation();
  const now = useServerNow();
  const date = formatDateTime(jar.opening_at, jar.timezone);
  const left = timeLeft(jar.opening_at, now);
  const sealed = jar.status === 'filling' || jar.status === 'upcoming';

  return (
    <div className="flex flex-col items-center text-center">
      <JarDrawing
        name={jar.name}
        count={jar.memoryCount}
        theme={jar.theme}
        className="h-auto w-56"
      />
      <p className="mt-4 font-titre text-2xl font-semibold">
        {t('jars.memories', { count: jar.memoryCount })}
      </p>
      {sealed ? (
        <>
          <p className="mt-1 text-lg font-semibold text-sauge-fort">
            {left.unit === 'soon' ? t('jars.soon') : t(`jars.${left.unit}`, { count: left.count })}
          </p>
          <p className="mt-1 text-balance text-doux">{t('jars.opensOn', { date })}</p>
          {jar.status === 'upcoming' && (
            <p className="mt-1 text-balance text-doux">
              {t('jars.startsOn', { date: formatDateTime(jar.start_at, jar.timezone) })}
            </p>
          )}
        </>
      ) : jar.status === 'ready' ? (
        <>
          <p className="mt-1 text-lg font-semibold text-sauge-fort">{t('jars.ready')}</p>
          <p className="mt-1 text-balance text-doux">{t('jars.readyHint')}</p>
        </>
      ) : (
        <p className="mt-1 text-balance text-doux">{t('jars.openedOn', { date })}</p>
      )}
    </div>
  );
}
