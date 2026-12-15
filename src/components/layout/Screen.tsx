import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

/** Écran secondaire : titre, retour et marges respectant les zones sûres de l'iPhone. */
export function Screen({
  title,
  backTo = '/',
  children,
}: {
  title: string;
  backTo?: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div className="mx-auto min-h-dvh max-w-md px-6 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
      <Link
        to={backTo}
        aria-label={t('common.back')}
        className="-ml-3 grid size-11 place-items-center rounded-full"
      >
        <ArrowLeft aria-hidden className="size-5" />
      </Link>
      <h1 className="mt-3 font-titre text-3xl font-semibold tracking-tight text-balance">
        {title}
      </h1>
      <main className="mt-6">{children}</main>
    </div>
  );
}
