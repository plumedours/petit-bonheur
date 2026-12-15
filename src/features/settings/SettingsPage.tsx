import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { NavList, NavRow } from '@/components/ui/NavRow';
import { Notice } from '@/components/ui/Notice';
import { QueryFallback } from '@/components/ui/QueryFallback';
import { TextField } from '@/components/ui/TextField';
import { useSession } from '@/features/auth/authContext';
import { profileSchema } from '@/features/auth/schemas';
import { isInstalled } from '@/features/install/installPrompt';
import { clearAllDrafts } from '@/features/memories/draft';
import { disablePush, isPushSupported } from '@/features/notifications/push';
import { useTheme } from '@/hooks/useTheme';
import { errorKey } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { StorageSection } from './StorageSection';
import { useProfile, useUpdateDisplayName } from './useProfile';

export function SettingsPage() {
  const { t } = useTranslation();
  const { user } = useSession();
  const profile = useProfile();
  const { theme, toggleTheme } = useTheme();
  const signOut = useMutation({
    mutationFn: async () => {
      // Appareil partagé : la personne suivante ne doit pas recevoir ces notifications.
      if (isPushSupported()) await disablePush().catch(() => undefined);
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) throw error;
      clearAllDrafts();
    },
  });
  const hasPassword = user.identities?.some((identity) => identity.provider === 'email');

  return (
    <Screen title={t('settings.title')}>
      <div className="grid gap-9">
        <Section title={t('settings.profile')}>
          {profile.data ? (
            <DisplayNameForm initialName={profile.data.display_name} />
          ) : (
            <QueryFallback query={profile} />
          )}
        </Section>

        <Section title={t('settings.appearance')}>
          <div className="grid grid-cols-2 gap-3">
            {(['light', 'dark'] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={theme === value}
                onClick={() => theme !== value && toggleTheme()}
                className="min-h-12 rounded-xl border-2 border-bordure bg-surface font-semibold aria-pressed:border-sauge-fort aria-pressed:text-sauge-fort"
              >
                {t(`settings.${value}`)}
              </button>
            ))}
          </div>
        </Section>

        <Section title={t('storage.title')}>
          <StorageSection />
        </Section>

        <Section title={t('settings.account')}>
          <p className="mb-3 text-sm wrap-anywhere text-doux">
            {t('settings.signedInAs', { email: user.email })}
          </p>
          <NavList>
            {hasPassword && (
              <NavRow to="/nouveau-mot-de-passe">{t('settings.changePassword')}</NavRow>
            )}
            <NavRow to="/reglages/notifications">{t('settings.notifications')}</NavRow>
            {!isInstalled() && <NavRow to="/installer">{t('settings.install')}</NavRow>}
            <NavRow to="/confidentialite">{t('settings.privacyLink')}</NavRow>
            <NavRow to="/reglages/supprimer-mon-compte">{t('settings.deleteAccount')}</NavRow>
          </NavList>
          <div className="mt-5 grid gap-3">
            {signOut.error && <Notice tone="error">{t(errorKey(signOut.error))}</Notice>}
            <Button
              variant="secondary"
              onClick={() => signOut.mutate()}
              disabled={signOut.isPending}
            >
              {t('settings.signOut')}
            </Button>
          </div>
        </Section>

        <p className="text-center text-sm text-doux">
          {t('app.version', { version: __APP_VERSION__ })}
        </p>
      </div>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 font-titre text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function DisplayNameForm({ initialName }: { initialName: string }) {
  const { t } = useTranslation();
  const update = useUpdateDisplayName();
  const { register, handleSubmit, formState, reset } = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: { displayName: initialName },
  });
  const error = formState.errors.displayName?.message;
  return (
    <form
      noValidate
      onSubmit={handleSubmit(({ displayName }) =>
        update.mutate(displayName, { onSuccess: () => reset({ displayName }) }),
      )}
      className="grid gap-4"
    >
      <TextField
        label={t('settings.displayName')}
        hint={t('settings.displayNameHint')}
        autoComplete="nickname"
        error={error && t(error)}
        {...register('displayName')}
      />
      {update.error && <Notice tone="error">{t(errorKey(update.error))}</Notice>}
      {update.isSuccess && !formState.isDirty && (
        <Notice tone="success">{t('common.saved')}</Notice>
      )}
      <Button type="submit" disabled={!formState.isDirty || update.isPending}>
        {t('common.save')}
      </Button>
    </form>
  );
}
