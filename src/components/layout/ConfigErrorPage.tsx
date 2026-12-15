import { useTranslation } from 'react-i18next';

export function ConfigErrorPage() {
  const { t } = useTranslation();
  return (
    <main role="alert" className="mx-auto grid min-h-dvh max-w-sm content-center gap-4 p-6">
      <h1 className="font-titre text-2xl font-semibold">{t('config.title')}</h1>
      <p>{t('config.body')}</p>
    </main>
  );
}
