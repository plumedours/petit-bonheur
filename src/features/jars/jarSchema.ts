import { z } from 'zod';
import { fromInputValue } from '@/utils/dates';
import { JAR_THEMES } from '@/utils/jarThemes';

/** datesLocked : après l'ouverture, les dates ne sont plus vérifiées ni modifiables. */
export const jarSchema = (datesLocked: boolean) =>
  z
    .object({
      name: z.string().trim().min(1, 'validation.nameLength').max(60, 'validation.nameLength'),
      description: z.string().trim().max(500, 'validation.descriptionLength'),
      theme: z.enum(JAR_THEMES),
      start: z.string().min(1, 'validation.date'),
      opening: z.string().min(1, 'validation.date'),
      timezone: z.string().min(1, 'validation.required'),
    })
    .superRefine((values, ctx) => {
      if (datesLocked) return;
      const start = fromInputValue(values.start, values.timezone);
      const opening = fromInputValue(values.opening, values.timezone);
      const fail = (message: string) =>
        ctx.addIssue({ code: 'custom', path: ['opening'], message });
      if (!start || !opening) return;
      if (opening <= start) fail('validation.openingAfterStart');
      else if (Date.parse(opening) <= Date.now()) fail('validation.openingFuture');
    });

export type JarFormValues = z.infer<ReturnType<typeof jarSchema>>;
