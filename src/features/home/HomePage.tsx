import { Settings } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Jar } from '@/components/jar/Jar';
import { QueryFallback } from '@/components/ui/QueryFallback';
import { buttonStyles } from '@/components/ui/styles';
import { JarSummary } from '@/features/jars/JarSummary';
import { sortByPriority, useJars } from '@/features/jars/useJars';
import { useBackgroundCleanup } from '@/hooks/useBackgroundCleanup';
import { useProfile } from '@/features/settings/useProfile';

export function HomePage() {
  const { t } = useTranslation();
  const profile = useProfile();
  const jars = useJars();
  useBackgroundCleanup();
  const [featured] = sortByPriority(jars.data ?? []);

  const action =
    featured?.status === 'filling' ? 'deposer' : featured?.status === 'ready' ? 'ouvrir' : null;

  return (
    <div className="mx-auto min-h-dvh max-w-md px-6 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
      <header className="flex items-center justify-between gap-3">
        <h1 className="font-titre text-2xl font-semibold wrap-anywhere">
          {profile.data ? t('home.greeting', { name: profile.data.display_name }) : t('app.name')}
        </h1>
        <Link
          to="/reglages"
          aria-label={t('home.settings')}
          className="-mr-3 grid size-11 shrink-0 place-items-center rounded-full text-doux"
        >
          <Settings aria-hidden className="size-5" />
        </Link>
      </header>
      <main className="mt-8">
        {!jars.data ? (
          <QueryFallback query={jars} />
        ) : featured ? (
          <>
            <JarSummary jar={featured} />
            <div className="mt-8 grid gap-3">
              {action && (
                <Link to={`/bocaux/${featured.id}/${action}`} className={buttonStyles.primary}>
                  {t(action === 'deposer' ? 'home.deposit' : 'jars.open')}
                </Link>
              )}
              <Link
                to={`/bocaux/${featured.id}`}
                className={action ? buttonStyles.secondary : buttonStyles.primary}
              >
                {t('home.seeJar')}
              </Link>
              <Link to="/bocaux" className={buttonStyles.secondary}>
                {t('home.allJars')}
              </Link>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center text-center">
            <Jar name={t('home.jarLabel')} count={0} className="h-auto w-56" />
            {profile.data?.can_create_jars ? (
              <>
                <p className="mt-6 font-titre text-2xl font-semibold">{t('home.empty')}</p>
                <p className="mt-2 text-balance text-doux">{t('home.emptyHint')}</p>
                <Link to="/bocaux/nouveau" className={`${buttonStyles.primary} mt-8`}>
                  {t('home.newJar')}
                </Link>
              </>
            ) : (
              profile.data && (
                <>
                  <p className="mt-6 font-titre text-2xl font-semibold">{t('home.invitedOnly')}</p>
                  <p className="mt-2 text-balance text-doux">{t('home.invitedOnlyHint')}</p>
                </>
              )
            )}
          </div>
        )}
      </main>
    </div>
  );
}
