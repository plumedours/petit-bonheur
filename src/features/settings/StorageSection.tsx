import { useTranslation } from 'react-i18next';
import { Notice } from '@/components/ui/Notice';
import { QueryFallback } from '@/components/ui/QueryFallback';
import { useStorageUsage } from '@/features/memories/useStorageUsage';

const megabytes = (bytes: number) =>
  new Intl.NumberFormat('fr-CA', {
    style: 'unit',
    unit: 'megabyte',
    maximumFractionDigits: bytes < 10_000_000 ? 1 : 0,
  }).format(bytes / 1_000_000);

export function StorageSection() {
  const { t } = useTranslation();
  const usage = useStorageUsage();
  if (!usage.data) return <QueryFallback query={usage} />;
  const { photoCount, used, limit, free, percent, level } = usage.data;
  const label = t('storage.usage', { used: megabytes(used), limit: megabytes(limit), percent });
  return (
    <div className="grid gap-2">
      <p>{t('storage.count', { count: photoCount })}</p>
      <div
        role="meter"
        aria-label={t('storage.title')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={label}
        className="h-2.5 overflow-hidden rounded-full bg-bordure"
      >
        <div
          className={`h-full rounded-full ${level === null ? 'bg-sauge-fort' : 'bg-alerte'}`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <p>{label}</p>
      {level ? (
        <Notice tone="error">{t(`storage.${level}`)}</Notice>
      ) : (
        <p className="text-sm text-doux">{t('storage.free', { free: megabytes(free) })}</p>
      )}
      <p className="text-sm text-doux">{t('storage.estimate')}</p>
    </div>
  );
}
