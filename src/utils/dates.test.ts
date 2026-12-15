import { describe, expect, it } from 'vitest';
import {
  annualDates,
  formatDateTime,
  fromInputValue,
  nextYearName,
  shiftYears,
  suggestedYear,
  timeLeft,
  toInputValue,
} from './dates';

const toronto = 'America/Toronto';

describe('fuseaux horaires', () => {
  it("convertit à l'heure du bocal, été comme hiver, quel que soit l'appareil", () => {
    expect(fromInputValue('2027-12-31T20:00', toronto)).toBe('2028-01-01T01:00:00.000Z');
    expect(fromInputValue('2027-07-01T20:00', toronto)).toBe('2027-07-02T00:00:00.000Z');
    expect(fromInputValue('2027-12-31T20:00', 'Europe/Paris')).toBe('2027-12-31T19:00:00.000Z');
  });

  it('fait un aller-retour exact', () => {
    const iso = '2027-07-02T00:15:00.000Z';
    expect(fromInputValue(toInputValue(iso, toronto), toronto)).toBe(iso);
  });

  it("affiche la date dans le fuseau du bocal, sans couper l'heure", () =>
    expect(formatDateTime('2028-01-01T01:05:00Z', toronto)).toMatch(
      /^31 décembre 2027 à 20\u00a0h\u00a005$/,
    ));

  it('refuse une valeur incomplète', () => expect(fromInputValue('', toronto)).toBeNull());

  it("garde l'heure locale en changeant d'année", () =>
    expect(toInputValue(shiftYears('2028-01-01T01:00:00Z', 1, toronto), toronto)).toBe(
      '2028-12-31T20:00',
    ));
});

describe('bocal annuel', () => {
  const now = new Date('2026-12-15T13:48:00Z');
  it('propose une année et des dates cohérentes', () => {
    expect(suggestedYear(now, toronto)).toBe(2027);
    expect(suggestedYear(new Date('2026-06-01T00:00:00Z'), toronto)).toBe(2026);
    expect(annualDates(2027, now, toronto)).toEqual({
      start: '2027-01-01T00:00',
      opening: '2027-12-31T20:00',
    });
    expect(annualDates(2026, now, toronto).start).toBe('2026-12-15T08:48');
  });

  it("fait avancer l'année dans le nom", () => {
    expect(nextYearName('Notre année 2027')).toBe('Notre année 2028');
    expect(nextYearName('Notre voyage')).toBe('Notre voyage');
  });
});

describe('timeLeft', () => {
  const now = Date.parse('2027-01-01T00:00:00Z');
  it.each([
    ['2027-01-11T01:00:00Z', { unit: 'days', count: 10 }],
    ['2027-01-02T12:00:00Z', { unit: 'hours', count: 36 }],
    ['2027-01-01T00:05:30Z', { unit: 'minutes', count: 5 }],
    ['2027-01-01T00:00:30Z', { unit: 'soon' }],
  ])('%s', (target, expected) => expect(timeLeft(target, now)).toEqual(expected));
});
