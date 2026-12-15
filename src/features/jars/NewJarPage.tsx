import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router';
import { Screen } from '@/components/layout/Screen';
import {
  annualDates,
  DEFAULT_TIMEZONE,
  nextYearName,
  shiftYears,
  suggestedYear,
  toInputValue,
} from '@/utils/dates';
import { isJarTheme } from '@/utils/jarThemes';
import { JarForm } from './JarForm';
import { JarGate } from './JarGate';
import type { JarFormValues } from './jarSchema';
import type { Jar } from './useJars';

export function NewJarPage() {
  const [params] = useSearchParams();
  const template = params.get('modele');
  return template ? (
    <JarGate id={template}>{(jar) => <NewJar template={jar} />}</JarGate>
  ) : (
    <NewJar />
  );
}

function NewJar({ template }: { template?: Jar }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [jarId] = useState(() => crypto.randomUUID());
  const [initial] = useState<JarFormValues>(() => {
    if (template) {
      const { timezone } = template;
      const shift = (iso: string) => toInputValue(shiftYears(iso, 1, timezone), timezone);
      return {
        name: nextYearName(template.name),
        description: template.description,
        theme: isJarTheme(template.theme) ? template.theme : 'sauge',
        start: shift(template.start_at),
        opening: shift(template.opening_at),
        timezone,
      };
    }
    const year = suggestedYear(new Date(), DEFAULT_TIMEZONE);
    return {
      name: t('jarForm.annualName', { year }),
      description: '',
      theme: 'sauge',
      ...annualDates(year, new Date(), DEFAULT_TIMEZONE),
      timezone: DEFAULT_TIMEZONE,
    };
  });

  return (
    <Screen
      title={t(template ? 'jarForm.titleDuplicate' : 'jarForm.titleNew')}
      backTo={template ? `/bocaux/${template.id}` : '/bocaux'}
    >
      {template && <p className="-mt-3 mb-6 text-doux">{t('jarForm.duplicateHint')}</p>}
      <JarForm
        mode="create"
        jarId={jarId}
        initial={initial}
        offerAnnual={!template}
        onSaved={() => void navigate(`/bocaux/${jarId}`, { replace: true })}
      />
    </Screen>
  );
}
