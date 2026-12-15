import { useTranslation } from 'react-i18next';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { ConfirmButton } from '@/components/ui/ConfirmButton';
import { Notice } from '@/components/ui/Notice';
import { buttonStyles } from '@/components/ui/styles';
import { useSession } from '@/features/auth/authContext';
import { errorKey } from '@/lib/errors';
import { toInputValue } from '@/utils/dates';
import { isJarTheme } from '@/utils/jarThemes';
import { JarForm } from './JarForm';
import { JarGate } from './JarGate';
import { useArchiveJar, useDeleteJar, type Jar } from './useJars';

export function EditJarPage() {
  const { id } = useParams();
  return <JarGate id={id}>{(jar) => <EditJar jar={jar} />}</JarGate>;
}

function EditJar({ jar }: { jar: Jar }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const userId = useSession().user.id;
  const remove = useDeleteJar(() => void navigate('/accueil', { replace: true }));
  const archive = useArchiveJar();
  const back = `/bocaux/${jar.id}`;
  if (jar.owner_id !== userId) return <Navigate to={back} replace />;
  const due = jar.status !== 'upcoming' && jar.status !== 'filling';

  return (
    <Screen title={t('jarForm.titleEdit')} backTo={back}>
      <JarForm
        mode="update"
        jarId={jar.id}
        initial={{
          name: jar.name,
          description: jar.description,
          theme: isJarTheme(jar.theme) ? jar.theme : 'sauge',
          start: toInputValue(jar.start_at, jar.timezone),
          opening: toInputValue(jar.opening_at, jar.timezone),
          timezone: jar.timezone,
        }}
        memoryCount={jar.memoryCount}
        colors={jar.colors}
        datesLocked={due}
        onSaved={() => void navigate(back, { replace: true })}
      />
      {(jar.status === 'opened' || jar.status === 'archived') && (
        <div className="mt-10 grid gap-3">
          {archive.error && <Notice tone="error">{t(errorKey(archive.error))}</Notice>}
          <Button
            variant="secondary"
            disabled={archive.isPending}
            onClick={() => archive.mutate({ id: jar.id, archived: jar.status === 'opened' })}
          >
            {t(jar.status === 'opened' ? 'jarForm.archive' : 'jarForm.unarchive')}
          </Button>
          <p className="text-sm text-doux">{t('jarForm.archiveHint')}</p>
        </div>
      )}
      {jar.status !== 'ready' && (
        <div className="mt-10 grid gap-3">
          {due && (
            <>
              <p>{t('jarForm.deleteOpened')}</p>
              {jar.memoryCount > 0 && (
                <Link to={`/bocaux/${jar.id}/exporter`} className={buttonStyles.secondary}>
                  {t('jarForm.exportFirst')}
                </Link>
              )}
            </>
          )}
          {remove.error && <Notice tone="error">{t(errorKey(remove.error))}</Notice>}
          <ConfirmButton
            question={t('jarForm.deleteConfirm')}
            confirmLabel={t('jarForm.deleteYes')}
            pending={remove.isPending}
            onConfirm={() => remove.mutate(jar.id)}
          >
            {t('jarForm.delete')}
          </ConfirmButton>
        </div>
      )}
    </Screen>
  );
}
