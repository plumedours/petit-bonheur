import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Jar } from '@/components/jar/Jar';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { isInstalled } from '@/features/install/installPrompt';
import { SignInChoices } from './SignInChoices';

export function WelcomePage() {
  const { t } = useTranslation();
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <div className="-mr-3 flex justify-end">
        <ThemeToggle />
      </div>
      <main className="flex flex-1 flex-col items-center justify-center text-center">
        <Jar name={t('welcome.jarLabel')} count={24} className="h-auto w-44" />
        <h1 className="mt-5 font-titre text-4xl font-semibold tracking-tight">{t('app.name')}</h1>
        <p className="mt-2 font-titre text-lg text-balance text-sauge-fort italic">
          {t('app.tagline')}
        </p>
        <p className="mt-4 max-w-xs text-balance text-doux">{t('welcome.intro')}</p>
        <div className="mt-7 w-full">
          <SignInChoices />
        </div>
      </main>
      <footer className="mt-4 flex flex-col items-center">
        {!isInstalled() && (
          <Link
            to="/installer"
            className="inline-flex min-h-11 items-center text-sm text-doux underline"
          >
            {t('welcome.install')}
          </Link>
        )}
        <Link
          to="/confidentialite"
          className="inline-flex min-h-11 items-center text-sm text-doux underline"
        >
          {t('welcome.privacy')}
        </Link>
      </footer>
    </div>
  );
}
