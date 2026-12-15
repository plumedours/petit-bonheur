import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { buttonStyles } from '@/components/ui/styles';
import { appUrl } from '@/lib/authRedirect';
import { errorKey } from '@/lib/errors';
import { signInErrorKey, supabase } from '@/lib/supabase';

/** Boutons de connexion, partagés par l'accueil et la page d'invitation. */
export function SignInChoices() {
  const { t } = useTranslation();
  const google = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        // select_account : utile quand plusieurs comptes Google sont ouverts sur l'appareil.
        options: { redirectTo: appUrl(), queryParams: { prompt: 'select_account' } },
      });
      if (error) throw error;
    },
  });
  const [returnError, setReturnError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void signInErrorKey.then((key) => active && setReturnError(key));
    return () => {
      active = false;
    };
  }, []);
  const error = google.error ? errorKey(google.error) : google.isPending ? null : returnError;

  return (
    <>
      <div className="grid w-full gap-3">
        {error && <Notice tone="error">{t(error)}</Notice>}
        <Button onClick={() => google.mutate()} disabled={google.isPending}>
          {t('welcome.google')}
        </Button>
        <Link to="/connexion" className={buttonStyles.secondary}>
          {t('welcome.email')}
        </Link>
      </div>
      <p className="mt-4 text-sm text-balance text-doux">{t('welcome.newHere')}</p>
    </>
  );
}
