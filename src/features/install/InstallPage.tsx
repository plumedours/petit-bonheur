import { useTranslation } from 'react-i18next';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { useAuth } from '@/features/auth/authContext';
import { detectPlatform, isInstalled, useInstallPrompt } from './installPrompt';

export function InstallPage() {
  const { t } = useTranslation();
  const signedIn = useAuth().status === 'signedIn';
  const install = useInstallPrompt();
  const platform = detectPlatform(navigator.userAgent, navigator.maxTouchPoints);
  // Les instructions de l'appareil utilisé d'abord, l'autre ensuite pour aider un proche.
  const order = platform === 'android' ? ['android', 'ios'] : ['ios', 'android'];

  return (
    <Screen title={t('install.title')} backTo={signedIn ? '/reglages' : '/'}>
      <p>{t('install.intro')}</p>
      {isInstalled() ? (
        <div className="mt-6">
          <Notice tone="success">{t('install.already')}</Notice>
        </div>
      ) : (
        install && (
          <Button className="mt-6" onClick={() => void install()}>
            {t('install.button')}
          </Button>
        )
      )}
      {order.map((name) => (
        <section key={name} className="mt-8">
          <h2 className="font-titre text-xl font-semibold">{t(`install.${name}.title`)}</h2>
          <ol className="mt-2 list-decimal space-y-2 pl-5">
            {(t(`install.${name}.steps`, { returnObjects: true }) as string[]).map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>
      ))}
    </Screen>
  );
}
