import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { z } from 'zod';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { TextField } from '@/components/ui/TextField';
import { errorKey } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { signInSchema } from './schemas';

type Values = z.infer<typeof signInSchema>;

export function SignInPage() {
  const { t } = useTranslation();
  const { register, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });
  const { errors } = formState;
  const signIn = useMutation({
    mutationFn: async (values: Values) => {
      const { error } = await supabase.auth.signInWithPassword(values);
      if (error) throw error;
    },
  });

  return (
    <Screen title={t('signIn.title')}>
      <p className="text-doux">{t('signIn.intro')}</p>
      <form
        noValidate
        onSubmit={handleSubmit((values) => signIn.mutate(values))}
        className="mt-6 grid gap-5"
      >
        <TextField
          label={t('signIn.email')}
          type="email"
          autoComplete="username"
          error={errors.email?.message && t(errors.email.message)}
          {...register('email')}
        />
        <TextField
          label={t('signIn.password')}
          type="password"
          autoComplete="current-password"
          error={errors.password?.message && t(errors.password.message)}
          {...register('password')}
        />
        {signIn.error && <Notice tone="error">{t(errorKey(signIn.error))}</Notice>}
        <Button type="submit" disabled={signIn.isPending}>
          {t('signIn.submit')}
        </Button>
      </form>
      <Link
        to="/mot-de-passe-oublie"
        className="mt-3 inline-flex min-h-11 items-center font-semibold text-sauge-fort underline"
      >
        {t('signIn.forgot')}
      </Link>
    </Screen>
  );
}
