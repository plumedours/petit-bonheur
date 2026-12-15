import { useTranslation } from 'react-i18next';
import { Screen } from '@/components/layout/Screen';
import { useAuth } from '@/features/auth/authContext';

export function PrivacyPage() {
  const { t } = useTranslation();
  const signedIn = useAuth().status === 'signedIn';
  return (
    <Screen title={t('privacy.title')} backTo={signedIn ? '/reglages' : '/'}>
      <div className="grid gap-6">
        {(['sealed', 'admin', 'google', 'draft', 'push', 'tracking'] as const).map((topic) => (
          <section key={topic}>
            <h2 className="font-titre text-xl font-semibold">{t(`privacy.${topic}Title`)}</h2>
            <p className="mt-1.5">{t(`privacy.${topic}`)}</p>
          </section>
        ))}
      </div>
    </Screen>
  );
}
