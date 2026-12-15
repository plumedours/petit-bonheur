import { describe, expect, it } from 'vitest';
import { MAX_PAPERS, splitLabel, visiblePaperCount } from './jarVisual';

describe('visiblePaperCount', () => {
  it('dessine un papier par souvenir au début', () => {
    expect([0, 1, 12].map(visiblePaperCount)).toEqual([0, 1, 12]);
  });

  it('ne diminue jamais et reste plafonné', () => {
    let previous = 0;
    for (let n = 0; n <= 2000; n++) {
      const papers = visiblePaperCount(n);
      expect(papers).toBeGreaterThanOrEqual(previous);
      previous = papers;
    }
    expect(previous).toBe(MAX_PAPERS);
  });

  it('tolère une valeur négative', () => expect(visiblePaperCount(-3)).toBe(0));
});

describe('splitLabel', () => {
  it('garde un nom court sur une ligne', () =>
    expect(splitLabel('Petit Bonheur')).toEqual(['Petit Bonheur']));
  it('coupe entre les mots', () =>
    expect(splitLabel('Notre année 2027')).toEqual(['Notre année', '2027']));
  it('abrège un nom trop long', () => {
    const lines = splitLabel('Les petits bonheurs des enfants de la famille');
    expect(lines).toHaveLength(2);
    expect(lines[1]).toMatch(/…$/);
    expect(lines.every((line) => line.length <= 14)).toBe(true);
  });
});
