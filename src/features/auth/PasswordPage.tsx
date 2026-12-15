import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, Navigate } from 'react-router';
import type { z } from 'zod';
import { LoadingScreen } from '@/components/layout/LoadingScreen';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { buttonStyles } from '@/components/ui/styles';
import { TextField } from '@/components/ui/TextField';
import { errorKey } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { useAuth } from './authContext';
import { passwordSchema } from './schemas';

type Values = z.infer<ReturnType<typeof passwordSchema>>;

export function PasswordPage() {
  const auth = useAuth();
  if (auth.status === 'loading') return <LoadingScreen />;
  if (auth.status === 'signedOut') return <Navigate to="/" replace />;
  return <PasswordForm recovery={auth.recovery} />;
}

function PasswordForm({ recovery: initialRecovery }: { recovery: boolean }) {
  const { t } = useTranslation();
  // Figé au montage : le mode récupération prend fin dès que le mot de passe est changé.
  const [recovery] = useState(initialRecovery);
  const { register, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(passwordSchema(!recovery)),
    defaultValues: { current: '', password: '', confirmation: '' },
  });
  const { errors } = formState;
  const change = useMutation({
    mutationFn: async ({ current, password }: Values) => {
      const { error } = await supabase.auth.updateUser(
        recovery ? { password } : { password, current_password: current },
      );
      if (error) throw error;
    },
  });
  const back = recovery ? '/' : '/reglages';

  return (
    <Screen title={t(recovery ? 'password.titleNew' : 'password.titleChange')} backTo={back}>
      {change.isSuccess ? (
        <div className="grid gap-5">
          <Notice tone="success">{t('password.done')}</Notice>
          <Link to={back} className={buttonStyles.secondary}>
            {t('common.back')}
          </Link>
        </div>
      ) : (
        <form
          noValidate
          onSubmit={handleSubmit((values) => change.mutate(values))}
          className="grid gap-5"
        >
          {!recovery && (
            <TextField
              label={t('password.current')}
              type="password"
              autoComplete="current-password"
              error={errors.current?.message && t(errors.current.message)}
              {...register('current')}
            />
          )}
          <TextField
            label={t('password.new')}
            type="password"
            autoComplete="new-password"
            hint={t('password.hint')}
            error={errors.password?.message && t(errors.password.message)}
            {...register('password')}
          />
          <TextField
            label={t('password.confirm')}
            type="password"
            autoComplete="new-password"
            error={errors.confirmation?.message && t(errors.confirmation.message)}
            {...register('confirmation')}
          />
          {change.error && <Notice tone="error">{t(errorKey(change.error))}</Notice>}
          <Button type="submit" disabled={change.isPending}>
            {t('password.submit')}
          </Button>
        </form>
      )}
    </Screen>
  );
}
