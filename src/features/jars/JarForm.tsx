import { zodResolver } from '@hookform/resolvers/zod';
import { useState, type ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Jar } from '@/components/jar/Jar';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { errorKey } from '@/lib/errors';
import { annualDates, fromInputValue, suggestedYear } from '@/utils/dates';
import { JAR_THEMES } from '@/utils/jarThemes';
import { jarSchema, type JarFormValues } from './jarSchema';
import { useSaveJar } from './useJars';

const TIMEZONES = Intl.supportedValuesOf('timeZone');

type JarFormProps = {
  mode: 'create' | 'update';
  /** Choisi avant l'envoi : un double clic ne crée pas deux bocaux. */
  jarId: string;
  initial: JarFormValues;
  /** Propose le raccourci « une année ». */
  offerAnnual?: boolean;
  memoryCount?: number;
  colors?: string[];
  datesLocked?: boolean;
  onSaved: () => void;
  children?: ReactNode;
};

export function JarForm({
  mode,
  jarId,
  initial,
  offerAnnual = false,
  memoryCount = 0,
  colors,
  datesLocked = false,
  onSaved,
  children,
}: JarFormProps) {
  const { t } = useTranslation();
  const save = useSaveJar(mode);
  const [firstYear] = useState(() => new Date().getFullYear());
  const [year, setYear] = useState(() => suggestedYear(new Date(), initial.timezone));
  const [annual, setAnnual] = useState(offerAnnual);
  const { register, handleSubmit, control, setValue, getValues, formState } =
    useForm<JarFormValues>({
      resolver: zodResolver(jarSchema(datesLocked)),
      defaultValues: initial,
    });
  const { errors } = formState;
  const [name, theme] = useWatch({ control, name: ['name', 'theme'] });

  const applyYear = (nextYear: number) => {
    const { timezone } = getValues();
    const dates = annualDates(nextYear, new Date(), timezone);
    // Ne remplace pas un nom que la personne a écrit elle-même.
    if (getValues('name') === t('jarForm.annualName', { year })) {
      setValue('name', t('jarForm.annualName', { year: nextYear }));
    }
    setValue('start', dates.start);
    setValue('opening', dates.opening);
    setYear(nextYear);
  };

  const submit = handleSubmit((values) => {
    const startAt = fromInputValue(values.start, values.timezone);
    const openingAt = fromInputValue(values.opening, values.timezone);
    if (!startAt || !openingAt) return;
    save.mutate(
      {
        id: jarId,
        name: values.name,
        description: values.description,
        theme: values.theme,
        timezone: values.timezone,
        startAt,
        openingAt,
      },
      { onSuccess: onSaved },
    );
  });

  const openingHint = datesLocked
    ? 'jarForm.datesDue'
    : memoryCount > 0
      ? 'jarForm.openingLocked'
      : 'jarForm.openingHint';

  return (
    <form noValidate onSubmit={submit} className="grid gap-6">
      <Jar
        name={name || t('home.jarLabel')}
        count={memoryCount}
        theme={theme}
        colors={colors}
        className="mx-auto h-auto w-36"
      />

      <TextField
        label={t('jarForm.name')}
        maxLength={60}
        error={errors.name?.message && t(errors.name.message)}
        {...register('name')}
      />

      <fieldset>
        <legend className="mb-2 font-semibold">{t('jarForm.theme')}</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {JAR_THEMES.map((value) => (
            <label key={value} className="grid justify-items-center gap-1 text-sm">
              <input
                type="radio"
                value={value}
                className="size-11 cursor-pointer appearance-none rounded-full outline-offset-3 checked:outline-3 checked:outline-sauge-fort"
                style={{ background: `var(--couvercle-${value})` }}
                {...register('theme')}
              />
              {t(`jarForm.themes.${value}`)}
            </label>
          ))}
        </div>
      </fieldset>

      {offerAnnual && (
        <fieldset>
          <legend className="mb-2 font-semibold">{t('jarForm.kind')}</legend>
          <div className="grid grid-cols-2 gap-3">
            {[true, false].map((value) => (
              <button
                key={String(value)}
                type="button"
                aria-pressed={annual === value}
                onClick={() => {
                  setAnnual(value);
                  if (value) applyYear(year);
                }}
                className="min-h-12 rounded-xl border-2 border-bordure bg-surface font-semibold aria-pressed:border-sauge-fort aria-pressed:text-sauge-fort"
              >
                {t(value ? 'jarForm.annual' : 'jarForm.custom')}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {annual && (
        <SelectField
          label={t('jarForm.year')}
          value={year}
          onChange={(event) => applyYear(Number(event.target.value))}
        >
          {Array.from({ length: 6 }, (_, i) => firstYear + i).map((value) => (
            <option key={value}>{value}</option>
          ))}
        </SelectField>
      )}

      <TextField
        label={t('jarForm.start')}
        type="datetime-local"
        readOnly={datesLocked}
        hint={annual ? t('jarForm.startHint') : undefined}
        error={errors.start?.message && t(errors.start.message)}
        {...register('start')}
      />
      <TextField
        label={t('jarForm.opening')}
        type="datetime-local"
        readOnly={datesLocked}
        hint={t(openingHint)}
        error={errors.opening?.message && t(errors.opening.message)}
        {...register('opening')}
      />
      {!datesLocked && (
        <SelectField label={t('jarForm.timezone')} {...register('timezone')}>
          {(TIMEZONES.includes(initial.timezone)
            ? TIMEZONES
            : [initial.timezone, ...TIMEZONES]
          ).map((zone) => (
            <option key={zone} value={zone}>
              {zone.replaceAll('_', ' ')}
            </option>
          ))}
        </SelectField>
      )}

      <TextField
        label={t('jarForm.description')}
        hint={t('jarForm.descriptionHint')}
        maxLength={500}
        error={errors.description?.message && t(errors.description.message)}
        {...register('description')}
      />

      {save.error && <Notice tone="error">{t(errorKey(save.error))}</Notice>}
      <Button type="submit" disabled={save.isPending}>
        {t(mode === 'create' ? 'jarForm.create' : 'jarForm.save')}
      </Button>
      {children}
    </form>
  );
}
