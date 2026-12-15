import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';
import { Jar } from '@/components/jar/Jar';
import { LoadingScreen } from '@/components/layout/LoadingScreen';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { QueryFallback } from '@/components/ui/QueryFallback';
import { buttonStyles } from '@/components/ui/styles';
import { useAuth } from '@/features/auth/authContext';
import { SignInChoices } from '@/features/auth/SignInChoices';
import { errorKey } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { formatDateTime, DEFAULT_TIMEZONE } from '@/utils/dates';
import { forgetInvitation, isInvitationToken, rememberInvitation } from './pendingInvitation';

export function InvitationPage() {
  const { t } = useTranslation();
  const { token } = useParams();
  const { status } = useAuth();
  const valid = isInvitationToken(token);

  useEffect(() => {
    if (valid && status === 'signedOut') rememberInvitation(token);
  }, [valid, status, token]);

  if (!valid) return <InvalidInvitation />;
  if (status === 'loading') return <LoadingScreen />;
  if (status === 'signedIn') return <AcceptInvitation token={token} />;
  return (
    <Layout title={t('invitation.title')} jarName={t('app.name')}>
      <p className="mb-7 text-balance">{t('invitation.signedOut')}</p>
      <SignInChoices />
    </Layout>
  );
}

function Layout({
  title,
  jarName,
  children,
}: {
  title: string;
  jarName: string;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 py-8 text-center">
      <Jar name={jarName} count={12} className="h-auto w-44" />
      <h1 className="mt-6 mb-2 font-titre text-3xl font-semibold text-balance">{title}</h1>
      {children}
    </main>
  );
}

function InvalidInvitation() {
  const { t } = useTranslation();
  useEffect(forgetInvitation, []);
  return (
    <Layout title={t('invitation.invalidTitle')} jarName={t('app.name')}>
      <p className="mb-7 text-balance">{t('invitation.invalid')}</p>
      <Link to="/" className={buttonStyles.primary}>
        {t('invitation.home')}
      </Link>
    </Layout>
  );
}

function AcceptInvitation({ token }: { token: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const preview = useQuery({
    queryKey: ['invitation', token],
    gcTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .rpc('preview_invitation', { p_token: token })
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const accept = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc('accept_invitation', { p_token: token });
      if (error) throw error;
      return data;
    },
    onSuccess: async (jarId) => {
      forgetInvitation();
      // Rejoindre un bocal donne aussi le droit d'en créer.
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
      await queryClient.invalidateQueries({ queryKey: ['jars'] });
      // replace : le jeton ne reste pas dans le bouton « précédent ».
      void navigate(`/bocaux/${jarId}`, { replace: true });
    },
  });

  if (preview.data === undefined) {
    return (
      <main className="mx-auto grid min-h-dvh max-w-md content-center px-6">
        <QueryFallback query={preview} />
      </main>
    );
  }
  if (preview.data === null) return <InvalidInvitation />;
  const { jar_name, invited_by, opening_at } = preview.data;
  return (
    <Layout title={jar_name} jarName={jar_name}>
      <p className="text-balance">
        {invited_by ? t('invitation.by', { name: invited_by }) : t('invitation.bySomeone')}
      </p>
      <p className="mt-1 text-balance text-doux">
        {t('jars.opensOn', { date: formatDateTime(opening_at, DEFAULT_TIMEZONE) })}
      </p>
      <div className="mt-7 grid w-full gap-3">
        {accept.error && <Notice tone="error">{t(errorKey(accept.error))}</Notice>}
        <Button onClick={() => accept.mutate()} disabled={accept.isPending || accept.isSuccess}>
          {t('invitation.join')}
        </Button>
        <Link to="/accueil" onClick={forgetInvitation} className={buttonStyles.secondary}>
          {t('invitation.later')}
        </Link>
      </div>
    </Layout>
  );
}
