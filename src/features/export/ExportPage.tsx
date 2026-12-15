import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Download, Share2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useParams } from 'react-router';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { QueryFallback } from '@/components/ui/QueryFallback';
import { buttonStyles } from '@/components/ui/styles';
import { JarGate } from '@/features/jars/JarGate';
import type { Jar } from '@/features/jars/useJars';
import { useMemories } from '@/features/opening/useMemories';
import { errorKey } from '@/lib/errors';
import { collectJar, fileSlug } from './collectJar';

const FORMATS = ['pdf', 'html', 'zip'] as const;
type Format = (typeof FORMATS)[number];
type Step = { key: 'photos' | 'building'; done: number; total: number };

export function ExportPage() {
  const { id } = useParams();
  return <JarGate id={id}>{(jar) => <Export jar={jar} />}</JarGate>;
}

function Export({ jar }: { jar: Jar }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const memories = useMemories(jar.id);
  const [step, setStep] = useState<Step | null>(null);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);

  const create = useMutation({
    gcTime: 0,
    mutationFn: async (format: Format) => {
      const { signal } = (controller.current = new AbortController());
      const data = await collectJar(
        queryClient,
        jar,
        memories.data ?? [],
        t('members.former'),
        (done, total) => setStep({ key: 'photos', done, total }),
        signal,
      );
      const building = (done: number, total: number) => {
        signal.throwIfAborted();
        setStep({ key: 'building', done, total });
      };
      building(0, 0);
      // Chargé à la demande : ces outils pèsent plus lourd que le reste de l'application.
      const blob =
        format === 'pdf'
          ? await (await import('./buildPdf')).buildPdf(data, building)
          : format === 'html'
            ? await (await import('./buildSlideshow')).buildSlideshow(data, 'embed', building)
            : await (await import('./buildZip')).buildZip(data);
      return new File([blob], `petit-bonheur-${fileSlug(jar.name)}.${format}`, { type: blob.type });
    },
    onSettled: () => setStep(null),
  });

  // Avant l'ouverture, le serveur ne renverrait de toute façon aucun souvenir.
  if (jar.status !== 'opened' && jar.status !== 'archived') {
    return <Navigate to={`/bocaux/${jar.id}`} replace />;
  }

  return (
    <Screen title={t('export.title')} backTo={`/bocaux/${jar.id}`}>
      <p>{t('export.intro')}</p>
      {!memories.data ? (
        <QueryFallback query={memories} />
      ) : memories.data.length === 0 ? (
        <p className="mt-6">{t('opening.empty')}</p>
      ) : (
        <div className="mt-7 grid gap-8">
          {FORMATS.map((format) => (
            <section key={format}>
              <h2 className="font-titre text-xl font-semibold">{t(`export.${format}.title`)}</h2>
              <p className="mt-1 mb-3 text-doux">{t(`export.${format}.hint`)}</p>
              {create.variables === format && create.data ? (
                <Result file={create.data} />
              ) : (
                <Button
                  variant="secondary"
                  disabled={create.isPending}
                  onClick={() => create.mutate(format)}
                >
                  <span aria-live="polite">
                    {create.isPending && create.variables === format
                      ? step && step.total > 0
                        ? t(`export.${step.key}`, { done: step.done, total: step.total })
                        : t('export.working')
                      : t(`export.${format}.create`)}
                  </span>
                </Button>
              )}
              {create.variables === format && create.error && (
                <div className="mt-3">
                  <Notice tone="error">{t(errorKey(create.error))}</Notice>
                </div>
              )}
            </section>
          ))}
          <p className="text-sm text-doux">{t('export.private')}</p>
        </div>
      )}
    </Screen>
  );
}

/** Enregistrer et partager demandent un geste de la personne : d'où deux boutons, pas un envoi auto. */
function Result({ file }: { file: File }) {
  const { t } = useTranslation();
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- l'adresse doit être libérée avec l'effet
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);
  const canShare = navigator.canShare?.({ files: [file] }) ?? false;
  const size = new Intl.NumberFormat('fr-CA', {
    style: 'unit',
    unit: 'megabyte',
    maximumFractionDigits: 1,
  }).format(Math.max(0.1, file.size / 1_000_000));

  return (
    <div className="grid gap-3">
      <p role="status" className="font-semibold">
        {t('export.ready', { size })}
      </p>
      <a href={url} download={file.name} className={buttonStyles.primary}>
        <Download aria-hidden className="size-5" />
        {t('export.save')}
      </a>
      {canShare && (
        <Button
          variant="secondary"
          onClick={() => void navigator.share({ files: [file] }).catch(() => undefined)}
        >
          <Share2 aria-hidden className="size-5" />
          {t('export.share')}
        </Button>
      )}
    </div>
  );
}
