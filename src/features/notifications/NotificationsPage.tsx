import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useId, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { QueryFallback } from '@/components/ui/QueryFallback';
import { SelectField } from '@/components/ui/SelectField';
import { buttonStyles } from '@/components/ui/styles';
import { detectPlatform, isInstalled } from '@/features/install/installPrompt';
import { errorKey } from '@/lib/errors';
import { disablePush, enablePush, fetchPublicKey, isPushSupported, sendTest } from './push';
import {
  usePreferences,
  useSavePreferences,
  useSubscribed,
  type Preferences,
} from './useNotifications';

export function NotificationsPage() {
  const { t } = useTranslation();
  const ios = detectPlatform(navigator.userAgent, navigator.maxTouchPoints) === 'ios';
  return (
    <Screen title={t('notifications.title')} backTo="/reglages">
      <p>{t('notifications.intro')}</p>
      <div className="mt-6 grid gap-9">
        {isPushSupported() ? (
          <ThisDevice />
        ) : ios && !isInstalled() ? (
          <div className="grid gap-4">
            <p>{t('notifications.iosInstall')}</p>
            <Link to="/installer" className={buttonStyles.primary}>
              {t('notifications.howToInstall')}
            </Link>
          </div>
        ) : (
          <p>{t('notifications.unsupported')}</p>
        )}
        <Choices />
      </div>
    </Screen>
  );
}

const pushErrorKey = (error: unknown) =>
  errorKey(error) === 'errors.unknown' ? 'errors.push' : errorKey(error);

function ThisDevice() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [permission, setPermission] = useState(() => Notification.permission);
  const subscribed = useSubscribed();
  // Chargée d'avance : au clic, Safari veut que la demande parte sans attendre.
  const publicKey = useQuery({
    queryKey: ['push-public-key'],
    queryFn: fetchPublicKey,
    staleTime: Infinity,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['push-subscribed'] });
  const enable = useMutation({
    mutationFn: enablePush,
    onSuccess: (result) => {
      setPermission(result);
      return refresh();
    },
  });
  const disable = useMutation({ mutationFn: disablePush, onSuccess: refresh });
  const test = useMutation({ mutationFn: sendTest });

  if (permission === 'denied') return <Notice tone="error">{t('notifications.denied')}</Notice>;
  if (subscribed.data === undefined) return <QueryFallback query={subscribed} />;

  if (!subscribed.data) {
    const error = enable.error ?? publicKey.error;
    return (
      <div className="grid gap-3">
        {error && <Notice tone="error">{t(pushErrorKey(error))}</Notice>}
        {publicKey.error ? (
          <Button variant="secondary" onClick={() => void publicKey.refetch()}>
            {t('common.retry')}
          </Button>
        ) : (
          <Button
            disabled={!publicKey.data || enable.isPending}
            onClick={() => publicKey.data && enable.mutate(publicKey.data)}
          >
            {t(enable.isPending ? 'notifications.enabling' : 'notifications.enable')}
          </Button>
        )}
      </div>
    );
  }
  return (
    <div className="grid gap-3">
      <p className="font-semibold">{t('notifications.on')}</p>
      {test.data !== undefined && (
        <Notice tone={test.data > 0 ? 'success' : 'error'}>
          {t(test.data > 0 ? 'notifications.testSent' : 'notifications.testNone')}
        </Notice>
      )}
      {(test.error ?? disable.error) && (
        <Notice tone="error">{t(pushErrorKey(test.error ?? disable.error))}</Notice>
      )}
      <Button disabled={test.isPending} onClick={() => test.mutate()}>
        {t('notifications.test')}
      </Button>
      <Button
        variant="secondary"
        disabled={disable.isPending}
        onClick={() => {
          test.reset();
          disable.mutate();
        }}
      >
        {t('notifications.disable')}
      </Button>
    </div>
  );
}

// 4 janvier 1970 : un dimanche. Donne les noms de jours dans l'ordre 0 à 6.
const DAYS = Array.from({ length: 7 }, (_, day) =>
  new Intl.DateTimeFormat('fr-CA', { weekday: 'long', timeZone: 'UTC' }).format(
    Date.UTC(1970, 0, 4 + day),
  ),
);

function Choices() {
  const preferences = usePreferences();
  if (!preferences.data) return <QueryFallback query={preferences} />;
  return <ChoicesForm initial={preferences.data} />;
}

function ChoicesForm({ initial }: { initial: Preferences }) {
  const { t } = useTranslation();
  const save = useSavePreferences();
  // État local : l'interrupteur réagit tout de suite, sans attendre le serveur.
  const [current, setCurrent] = useState(initial);
  const change = (changes: Partial<Preferences>) => {
    const next = { ...current, ...changes };
    setCurrent(next);
    save.mutate(next, { onError: () => setCurrent(current) });
  };

  return (
    <section>
      <h2 className="font-titre text-xl font-semibold">{t('notifications.choices')}</h2>
      <p className="mt-1 mb-4 text-sm text-doux">{t('notifications.choicesHint')}</p>
      <div className="divide-y divide-bordure border-y border-bordure">
        <Toggle
          label={t('notifications.weekly')}
          hint={t('notifications.weeklyHint')}
          checked={current.weeklyEnabled}
          onChange={(weeklyEnabled) => change({ weeklyEnabled })}
        >
          {current.weeklyEnabled && (
            <div className="mt-3 grid grid-cols-2 gap-3">
              <SelectField
                label={t('notifications.day')}
                value={current.weeklyDay}
                onChange={(event) => change({ weeklyDay: Number(event.target.value) })}
              >
                {DAYS.map((name, day) => (
                  <option key={name} value={day}>
                    {name}
                  </option>
                ))}
              </SelectField>
              <SelectField
                label={t('notifications.hour')}
                value={current.weeklyHour}
                onChange={(event) => change({ weeklyHour: Number(event.target.value) })}
              >
                {Array.from({ length: 24 }, (_, hour) => (
                  <option key={hour} value={hour}>
                    {hour} h
                  </option>
                ))}
              </SelectField>
            </div>
          )}
        </Toggle>
        <Toggle
          label={t('notifications.opening')}
          hint={t('notifications.openingHint')}
          checked={current.openingEnabled}
          onChange={(openingEnabled) => change({ openingEnabled })}
        />
        <Toggle
          label={t('notifications.deposits')}
          hint={t('notifications.depositsHint')}
          checked={current.depositsEnabled}
          onChange={(depositsEnabled) => change({ depositsEnabled })}
        />
      </div>
      {save.error && (
        <div className="mt-3">
          <Notice tone="error">{t(errorKey(save.error))}</Notice>
        </div>
      )}
      <p className="mt-4 text-sm text-doux">{t('notifications.delay')}</p>
    </section>
  );
}

function Toggle({
  label,
  hint,
  checked,
  onChange,
  children,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  children?: ReactNode;
}) {
  const id = useId();
  return (
    <div className="py-4">
      <div className="flex items-start gap-4">
        <label htmlFor={id} className="min-w-0 flex-1">
          <span className="block font-semibold">{label}</span>
          <span id={`${id}-hint`} className="block text-sm text-doux">
            {hint}
          </span>
        </label>
        <input
          id={id}
          type="checkbox"
          role="switch"
          aria-describedby={`${id}-hint`}
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className="relative h-8 w-14 shrink-0 cursor-pointer appearance-none rounded-full bg-trait transition-colors before:absolute before:top-1 before:left-1 before:size-6 before:rounded-full before:bg-surface before:transition-transform checked:bg-sauge-fort checked:before:translate-x-6"
        />
      </div>
      {children}
    </div>
  );
}
