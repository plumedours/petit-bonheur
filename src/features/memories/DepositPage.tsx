import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { TextField } from '@/components/ui/TextField';
import { useSession } from '@/features/auth/authContext';
import { JarGate } from '@/features/jars/JarGate';
import type { Jar } from '@/features/jars/useJars';
import { errorKey } from '@/lib/errors';
import { toInputValue } from '@/utils/dates';
import { DepositDone } from './DepositDone';
import { depositMemory, type DraftPhoto } from './depositMemory';
import { clearDraft, loadDraft, newDraft, PAPER_COLORS, saveDraft, type Draft } from './draft';
import { PhotoPicker } from './PhotoPicker';
import { useStorageUsage } from './useStorageUsage';

type JarBefore = { count: number; colors: string[] };

export function DepositPage() {
  const { id } = useParams();
  return <JarGate id={id}>{(jar) => <Deposit jar={jar} />}</JarGate>;
}

function Deposit({ jar }: { jar: Jar }) {
  const { t } = useTranslation();
  const [round, setRound] = useState(0);
  const [done, setDone] = useState<{ draft: Draft; before: JarBefore } | null>(null);

  if (done) {
    return (
      <DepositDone
        jar={jar}
        color={done.draft.color}
        count={done.before.count + 1}
        colorsBefore={done.before.colors}
        onAgain={() => {
          setDone(null);
          setRound(round + 1);
        }}
      />
    );
  }
  if (jar.status !== 'filling') {
    return (
      <Screen title={t('deposit.title')} backTo={`/bocaux/${jar.id}`}>
        <p>{t('deposit.closed')}</p>
      </Screen>
    );
  }
  return (
    <DepositForm key={round} jar={jar} onDone={(draft, before) => setDone({ draft, before })} />
  );
}

function DepositForm({
  jar,
  onDone,
}: {
  jar: Jar;
  onDone: (draft: Draft, before: JarBefore) => void;
}) {
  const { t } = useTranslation();
  const contentId = useId();
  const userId = useSession().user.id;
  const queryClient = useQueryClient();
  const usage = useStorageUsage();
  const [today] = useState(() => toInputValue(new Date().toISOString(), jar.timezone).slice(0, 10));
  const [draft, setDraft] = useState(() => loadDraft(userId, jar.id) ?? newDraft(today));
  const [photos, setPhotos] = useState<DraftPhoto[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [idea, setIdea] = useState<number | null>(null);
  const [showEmpty, setShowEmpty] = useState(false);
  const ideas = t('deposit.ideas', { returnObjects: true }) as string[];

  const update = (changes: Partial<Draft>) => {
    const next = { ...draft, ...changes };
    setDraft(next);
    saveDraft(userId, jar.id, next);
  };

  const deposit = useMutation({
    // État lu au départ : la synchronisation peut l'actualiser avant la fin du dépôt.
    mutationFn: async (before: JarBefore) => {
      await depositMemory({
        jarId: jar.id,
        draft,
        photos,
        onAttempt: update,
        onProgress: setProgress,
      });
      return before;
    },
    onSuccess: (before) => {
      clearDraft(userId, jar.id);
      onDone(draft, before);
      void queryClient.invalidateQueries({ queryKey: ['jars'] });
      void queryClient.invalidateQueries({ queryKey: ['storage-usage'] });
      void queryClient.invalidateQueries({ queryKey: ['my-deposits', jar.id] });
    },
  });

  const empty = draft.content.trim() === '' && photos.length === 0;
  const sending = deposit.isPending;

  return (
    <Screen title={t('deposit.title')} backTo={`/bocaux/${jar.id}`}>
      <form
        noValidate
        className="grid gap-7"
        onSubmit={(event) => {
          event.preventDefault();
          setShowEmpty(empty);
          if (!empty && !sending && !preparing)
            deposit.mutate({ count: jar.memoryCount, colors: jar.colors });
        }}
      >
        <div>
          <label htmlFor={contentId} className="sr-only">
            {t('deposit.content')}
          </label>
          <textarea
            id={contentId}
            rows={7}
            maxLength={5000}
            value={draft.content}
            readOnly={sending}
            onChange={(event) => update({ content: event.target.value })}
            placeholder={idea === null ? t('deposit.placeholder') : ideas[idea]}
            style={{ background: `var(--papier-${draft.color})` }}
            className="block field-sizing-content min-h-48 w-full rounded-lg p-5 text-lg text-[#3d3327] shadow-md placeholder:text-[#3d3327]/75"
          />
          <button
            type="button"
            onClick={() => setIdea(idea === null ? 0 : (idea + 1) % ideas.length)}
            className="mt-1 min-h-11 text-sm font-semibold text-sauge-fort underline"
          >
            {t(idea === null ? 'deposit.idea' : 'deposit.otherIdea')}
          </button>
          {idea !== null && draft.content !== '' && (
            <p className="text-sm text-doux">{ideas[idea]}</p>
          )}
        </div>

        <fieldset disabled={sending}>
          <legend className="mb-2 font-semibold">{t('deposit.color')}</legend>
          <div className="flex gap-4">
            {PAPER_COLORS.map((color) => (
              <input
                key={color}
                type="radio"
                name="couleur"
                aria-label={t(`deposit.colors.${color}`)}
                checked={draft.color === color}
                onChange={() => update({ color })}
                style={{ background: `var(--papier-${color})` }}
                className="size-11 cursor-pointer appearance-none rounded-full border border-trait outline-offset-3 checked:outline-3 checked:outline-sauge-fort"
              />
            ))}
          </div>
        </fieldset>

        <PhotoPicker
          photos={photos}
          onChange={setPhotos}
          onBusyChange={setPreparing}
          disabled={sending}
          storageFull={usage.data?.level === 'full'}
        />

        <TextField
          label={t('deposit.date')}
          type="date"
          max={today}
          value={draft.date}
          readOnly={sending}
          onChange={(event) => update({ date: event.target.value || today })}
        />

        <div className="grid gap-3">
          {showEmpty && empty && <Notice tone="error">{t('validation.memoryEmpty')}</Notice>}
          {deposit.error && !sending && <Notice tone="error">{t(errorKey(deposit.error))}</Notice>}
          <Button type="submit" disabled={sending || preparing}>
            <span aria-live="polite">
              {!sending
                ? t('deposit.submit')
                : photos.length > 0
                  ? t('deposit.sendingPhotos', { done: progress, total: photos.length })
                  : t('deposit.sendingText')}
            </span>
          </Button>
          <p className="text-sm text-doux">{t('deposit.sealedHint')}</p>
          <p className="text-sm text-doux">{t('deposit.draft')}</p>
        </div>
      </form>
    </Screen>
  );
}
