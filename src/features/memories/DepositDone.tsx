import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Jar as JarDrawing } from '@/components/jar/Jar';
import { Button } from '@/components/ui/Button';
import { buttonStyles } from '@/components/ui/styles';
import type { Jar } from '@/features/jars/useJars';
import type { PaperColor } from './draft';

/** Le papier se plie, tombe dans le bocal, puis le couvercle se referme. */
export function DepositDone({
  jar,
  color,
  count,
  colorsBefore,
  onAgain,
}: {
  jar: Jar;
  color: PaperColor;
  /** Nombre de souvenirs après le dépôt. */
  count: number;
  /** Couleurs des papiers avant ce dépôt. */
  colorsBefore: string[];
  onAgain: () => void;
}) {
  const { t } = useTranslation();
  const [landed, setLanded] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 py-8 text-center">
      <div className="relative mt-16">
        <motion.div
          animate={landed ? { rotate: [0, -2.5, 2, -1, 0] } : {}}
          transition={{ duration: 0.6 }}
          style={{ originY: 1 }}
        >
          <JarDrawing
            name={jar.name}
            count={landed ? count : count - 1}
            theme={jar.theme}
            colors={landed ? [...colorsBefore, color] : colorsBefore}
            open={!landed}
            className="h-auto w-56 overflow-visible"
          />
        </motion.div>
        {!landed && (
          <motion.div
            aria-hidden
            className="absolute top-0 left-1/2 -ml-12 h-28 w-24 rounded-md shadow-md"
            style={{ background: `var(--papier-${color})` }}
            initial={{ y: -70, scaleX: 1, scaleY: 1, rotate: -4, opacity: 0 }}
            animate={{
              // Apparaît, se plie en deux fois, puis tombe.
              opacity: [0, 1, 1, 1, 1, 0],
              scaleY: [1, 1, 0.5, 0.24, 0.24, 0.24],
              scaleX: [1, 1, 1, 0.42, 0.42, 0.42],
              y: [-70, -70, -70, -76, 80, 120],
              rotate: [-4, 0, 0, 0, 35, 50],
            }}
            transition={{ duration: 1.7, times: [0, 0.2, 0.42, 0.6, 0.92, 1], ease: 'easeInOut' }}
            onAnimationComplete={() => setLanded(true)}
          />
        )}
      </div>
      <h1
        ref={heading}
        tabIndex={-1}
        className="mt-6 font-titre text-3xl font-semibold text-balance outline-none"
      >
        {t('deposit.done')}
      </h1>
      <p className="mt-1 text-doux">{t('deposit.doneHint')}</p>
      <p className="mt-3 font-semibold">{t('jars.memories', { count })}</p>
      <div className="mt-8 grid w-full gap-3">
        <Link to={`/bocaux/${jar.id}`} replace className={buttonStyles.primary}>
          {t('deposit.seeJar')}
        </Link>
        <Button variant="secondary" onClick={onAgain}>
          {t('deposit.another')}
        </Button>
      </div>
    </main>
  );
}
