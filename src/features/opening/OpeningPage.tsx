import { motion } from 'motion/react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useParams } from 'react-router';
import { Jar as JarDrawing } from '@/components/jar/Jar';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { buttonStyles } from '@/components/ui/styles';
import { JarGate } from '@/features/jars/JarGate';
import type { Jar } from '@/features/jars/useJars';
import { errorKey } from '@/lib/errors';
import { Confetti } from './Confetti';
import { useOpenJar } from './useMemories';

export function OpeningPage() {
  const { id } = useParams();
  return <JarGate id={id}>{(jar) => <Opening jar={jar} />}</JarGate>;
}

function Opening({ jar }: { jar: Jar }) {
  const { t } = useTranslation();
  const open = useOpenJar();
  // Chaque participant vit son ouverture, même si quelqu'un d'autre a déjà ouvert le bocal.
  const [opened, setOpened] = useState(false);
  if (jar.status === 'filling' || jar.status === 'upcoming') {
    return <Navigate to={`/bocaux/${jar.id}`} replace />;
  }

  return (
    <Screen title={jar.name} backTo={`/bocaux/${jar.id}`}>
      {opened && <Confetti />}
      <div className="flex flex-col items-center pt-10 text-center">
        <motion.div
          animate={opened ? { rotate: [0, -3, 3, -2, 0] } : {}}
          transition={{ duration: 0.6 }}
          style={{ originY: 1 }}
        >
          <JarDrawing
            name={jar.name}
            count={jar.memoryCount}
            theme={jar.theme}
            colors={jar.colors}
            open={opened}
            className="h-auto w-60 overflow-visible"
          />
        </motion.div>
        {!opened ? (
          <>
            <p className="mt-6 font-titre text-2xl font-semibold">
              {t('jars.memories', { count: jar.memoryCount })}
            </p>
            <p className="mt-1 text-balance text-doux">{t('opening.ready')}</p>
            <div className="mt-8 grid w-full gap-3">
              {open.error && <Notice tone="error">{t(errorKey(open.error))}</Notice>}
              <Button
                disabled={open.isPending}
                onClick={() => open.mutate(jar.id, { onSuccess: () => setOpened(true) })}
              >
                {t('opening.open')}
              </Button>
            </div>
          </>
        ) : (
          <motion.div
            className="w-full"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.7 }}
          >
            <p role="status" className="mt-6 font-titre text-2xl font-semibold text-balance">
              {t(jar.memoryCount === 0 ? 'opening.empty' : 'opening.opened')}
            </p>
            {jar.memoryCount > 0 && <ReadingChoices jar={jar} />}
          </motion.div>
        )}
      </div>
    </Screen>
  );
}

/** Choix de l'ordre, seul ou à plusieurs sur le même téléphone. */
export function ReadingChoices({ jar }: { jar: Jar }) {
  const { t } = useTranslation();
  const [together, setTogether] = useState(false);
  const suffix = together ? '&ensemble=1' : '';
  return (
    <div className="mt-6 grid w-full gap-3">
      <Link
        to={`/bocaux/${jar.id}/lire?ordre=chronologique${suffix}`}
        className={buttonStyles.primary}
      >
        {t('opening.chronological')}
      </Link>
      <Link to={`/bocaux/${jar.id}/lire?ordre=hasard${suffix}`} className={buttonStyles.secondary}>
        {t('opening.random')}
      </Link>
      <label className="mt-2 flex items-start gap-3 text-left">
        <input
          type="checkbox"
          checked={together}
          onChange={(event) => setTogether(event.target.checked)}
          className="mt-1 size-5 shrink-0 accent-sauge-fort"
        />
        <span>
          <span className="block font-semibold">{t('opening.together')}</span>
          <span className="block text-sm text-doux">{t('opening.togetherHint')}</span>
        </span>
      </label>
    </div>
  );
}
