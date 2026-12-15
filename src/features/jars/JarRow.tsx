import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { formatDateTime } from '@/utils/dates';
import type { Jar } from './useJars';

export function JarRow({ jar }: { jar: Jar }) {
  const { t } = useTranslation();
  const date = formatDateTime(jar.opening_at, jar.timezone);
  const open = jar.status === 'opened' || jar.status === 'archived';
  return (
    <li>
      <Link to={`/bocaux/${jar.id}`} className="flex min-h-16 items-center gap-4 py-3">
        <span
          aria-hidden
          className="h-10 w-2 shrink-0 rounded-full"
          style={{ background: `var(--couvercle-${jar.theme}, var(--couvercle-bois))` }}
        />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold wrap-anywhere">{jar.name}</span>
          <span className="block text-sm text-doux">
            {t(open ? 'jars.openedOn' : 'jars.opensOn', { date })}
          </span>
          <span className="block text-sm text-doux">
            {t('jars.memories', { count: jar.memoryCount })}
          </span>
        </span>
        <ChevronRight aria-hidden className="size-5 shrink-0 text-doux" />
      </Link>
    </li>
  );
}
