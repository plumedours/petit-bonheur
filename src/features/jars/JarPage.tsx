import { Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { Screen } from '@/components/layout/Screen';
import { NavList, NavRow } from '@/components/ui/NavRow';
import { buttonStyles } from '@/components/ui/styles';
import { useSession } from '@/features/auth/authContext';
import { useProfile } from '@/features/settings/useProfile';
import { JarGate } from './JarGate';
import { JarSummary } from './JarSummary';

export function JarPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const userId = useSession().user.id;
  const profile = useProfile();
  return (
    <JarGate id={id}>
      {(jar) => (
        <Screen title={jar.name} backTo="/accueil">
          {jar.description && (
            <p className="-mt-3 mb-6 wrap-anywhere whitespace-pre-line">{jar.description}</p>
          )}
          <JarSummary jar={jar} />
          {jar.status === 'filling' && (
            <Link to={`/bocaux/${jar.id}/deposer`} className={`${buttonStyles.primary} mt-7`}>
              {t('jars.deposit')}
            </Link>
          )}
          {(jar.status === 'filling' || jar.status === 'upcoming') && (
            <div className="mt-7 rounded-2xl border border-bordure bg-surface px-5 py-4 text-sm">
              <p className="flex gap-3">
                <Lock aria-hidden className="size-5 shrink-0 text-sauge-fort" />
                {t('jars.sealed')}
              </p>
            </div>
          )}
          <div className="mt-7">
            <NavList>
              <NavRow to={`/bocaux/${jar.id}/participants`}>
                <span>
                  {t('jars.members')}
                  <span className="block text-sm text-doux">
                    {t('jars.people', { count: jar.memberCount })}
                  </span>
                </span>
              </NavRow>
              <NavRow to={`/bocaux/${jar.id}/mes-depots`}>{t('jars.myDeposits')}</NavRow>
              {jar.owner_id === userId && (
                <NavRow to={`/bocaux/${jar.id}/modifier`}>{t('jars.edit')}</NavRow>
              )}
              {profile.data?.can_create_jars && (
                <NavRow to={`/bocaux/nouveau?modele=${jar.id}`}>{t('jars.duplicate')}</NavRow>
              )}
            </NavList>
          </div>
        </Screen>
      )}
    </JarGate>
  );
}
