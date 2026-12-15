import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

export function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <main className="mx-auto grid min-h-dvh max-w-sm content-center justify-items-start gap-4 p-6">
      <h1 className="font-titre text-2xl">{t('notFound.title')}</h1>
      <Link
        to="/"
        className="inline-flex min-h-11 items-center font-semibold text-sauge-fort underline"
      >
        {t('notFound.back')}
      </Link>
    </main>
  );
}
