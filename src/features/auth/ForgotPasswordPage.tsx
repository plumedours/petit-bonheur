import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { TextField } from '@/components/ui/TextField';
import { appUrl } from '@/lib/authRedirect';
import { errorKey } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { forgotSchema } from './schemas';

type Values = z.infer<typeof forgotSchema>;

export function ForgotPasswordPage() {
  const { t } = useTranslation();
  const { register, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: '' },
  });
  const emailError = formState.errors.email?.message;
  const request = useMutation({
    mutationFn: async ({ email }: Values) => {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: appUrl() });
      // Même réponse que le compte existe ou non ; seules les pannes sont signalées.
      if (error && errorKey(error) !== 'errors.unknown') throw error;
    },
  });

  return (
    <Screen title={t('forgot.title')} backTo="/connexion">
      {request.isSuccess ? (
        <Notice tone="success">{t('forgot.sent')}</Notice>
      ) : (
        <form
          noValidate
          onSubmit={handleSubmit((values) => request.mutate(values))}
          className="grid gap-5"
        >
          <TextField
            label={t('signIn.email')}
            type="email"
            autoComplete="username"
            hint={t('forgot.intro')}
            error={emailError && t(emailError)}
            {...register('email')}
          />
          {request.error && <Notice tone="error">{t(errorKey(request.error))}</Notice>}
          <Button type="submit" disabled={request.isPending}>
            {t('forgot.submit')}
          </Button>
        </form>
      )}
    </Screen>
  );
}
