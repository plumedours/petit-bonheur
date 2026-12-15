import { TZDate } from '@date-fns/tz';
import { addYears, format } from 'date-fns';

export const DEFAULT_TIMEZONE = 'America/Toronto';
const INPUT_FORMAT = "yyyy-MM-dd'T'HH:mm";

const toIso = (date: Date) => new Date(date.getTime()).toISOString();

/** Instant UTC vers la valeur d'un champ datetime-local, à l'heure du fuseau donné. */
export const toInputValue = (iso: string, timezone: string): string =>
  format(new TZDate(iso, timezone), INPUT_FORMAT);

/** Valeur d'un champ datetime-local, comprise dans ce fuseau, vers un instant UTC. */
export function fromInputValue(value: string, timezone: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!match) return null;
  const [year, month, day, hour, minute] = match.slice(1).map(Number) as [
    number,
    number,
    number,
    number,
    number,
  ];
  return toIso(new TZDate(year, month - 1, day, hour, minute, timezone));
}

export const shiftYears = (iso: string, years: number, timezone: string): string =>
  toIso(addYears(new TZDate(iso, timezone), years));

/** Bocal annuel : du 1er janvier (ou maintenant, si l'année est entamée) au 31 décembre à 20 h. */
export function annualDates(year: number, now: Date, timezone: string) {
  const january = new TZDate(year, 0, 1, 0, 0, timezone);
  const start = january > now ? january : now;
  return {
    start: toInputValue(toIso(start), timezone),
    opening: `${year}-12-31T20:00`,
  };
}

/** En décembre, on prépare plutôt l'année suivante. */
export function suggestedYear(now: Date, timezone: string): number {
  const local = new TZDate(now.getTime(), timezone);
  return local.getFullYear() + (local.getMonth() === 11 ? 1 : 0);
}

export const formatDateTime = (iso: string, timezone: string): string =>
  new Intl.DateTimeFormat('fr-CA', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: timezone,
  })
    .format(new Date(iso))
    // Espaces insécables : « 20 h 00 » ne se coupe pas en fin de ligne.
    .replace(/(\d+)\s(h)(?:\s(\d+))?$/, (_match, hour: string, h: string, minute?: string) =>
      [hour, h, minute].filter(Boolean).join('\u00a0'),
    );

/** Date seule (« 2027-06-01 »), sans décalage de fuseau. */
export const formatDay = (day: string): string =>
  new Intl.DateTimeFormat('fr-CA', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(day));

export type TimeLeft = { unit: 'days' | 'hours' | 'minutes'; count: number } | { unit: 'soon' };

/** Durée restante dans la plus grande unité utile, arrondie vers le bas. */
export function timeLeft(targetIso: string, now: number): TimeLeft {
  const minutes = Math.floor((Date.parse(targetIso) - now) / 60_000);
  if (minutes < 1) return { unit: 'soon' };
  if (minutes < 60) return { unit: 'minutes', count: minutes };
  const hours = Math.floor(minutes / 60);
  return hours < 48
    ? { unit: 'hours', count: hours }
    : { unit: 'days', count: Math.floor(hours / 24) };
}

/** « Notre année 2027 » devient « Notre année 2028 ». Un nom sans année reste tel quel. */
export const nextYearName = (name: string): string =>
  name.replace(/\b(19|20)\d{2}\b/g, (year) => String(Number(year) + 1));
