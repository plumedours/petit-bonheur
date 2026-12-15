import { useTranslation } from 'react-i18next';
import { errorKey } from '@/lib/errors';
import { Button } from './Button';
import { Notice } from './Notice';

/** Chargement, ou erreur avec un bouton pour réessayer. */
export function QueryFallback({ query }: { query: { error: unknown; refetch: () => unknown } }) {
  const { t } = useTranslation();
  if (!query.error) {
    return (
      <p role="status" className="py-6 text-center text-doux">
        {t('common.loading')}
      </p>
    );
  }
  return (
    <div className="grid gap-3">
      <Notice tone="error">{t(errorKey(query.error))}</Notice>
      <Button variant="secondary" onClick={() => void query.refetch()}>
        {t('common.retry')}
      </Button>
    </div>
  );
}
