import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Screen } from '@/components/layout/Screen';
import { QueryFallback } from '@/components/ui/QueryFallback';
import { buttonStyles } from '@/components/ui/styles';
import { useProfile } from '@/features/settings/useProfile';
import { JarRow } from './JarRow';
import { JAR_STATUSES, useJars } from './useJars';

export function JarsPage() {
  const { t } = useTranslation();
  const jars = useJars();
  const profile = useProfile();
  return (
    <Screen title={t('jars.title')}>
      {profile.data?.can_create_jars && (
        <Link to="/bocaux/nouveau" className={buttonStyles.primary}>
          {t('jars.new')}
        </Link>
      )}
      <div className="mt-8 grid gap-8">
        {!jars.data ? (
          <QueryFallback query={jars} />
        ) : jars.data.length === 0 ? (
          <p className="text-center text-doux">{t('jars.empty')}</p>
        ) : (
          JAR_STATUSES.map((status) => {
            const group = jars.data.filter((jar) => jar.status === status);
            return (
              group.length > 0 && (
                <section key={status}>
                  <h2 className="font-titre text-xl font-semibold">{t(`jars.group.${status}`)}</h2>
                  <ul className="divide-y divide-bordure">
                    {group.map((jar) => (
                      <JarRow key={jar.id} jar={jar} />
                    ))}
                  </ul>
                </section>
              )
            );
          })
        )}
      </div>
    </Screen>
  );
}
