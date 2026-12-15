import { describe, expect, it } from 'vitest';
import { graphemes, paginate, photoRows, wrapText, type Block } from './layout';

const width = (text: string) => graphemes(text).length;

describe('wrapText', () => {
  it('coupe entre les mots et garde les retours à la ligne', () =>
    expect(wrapText('un deux trois\n\nquatre', 8, width)).toEqual([
      'un deux',
      'trois',
      '',
      'quatre',
    ]));

  it('coupe un mot trop long sans casser un emoji', () =>
    expect(wrapText('aaaa👨‍👩‍👧bbbb', 5, width)).toEqual(['aaaa👨‍👩‍👧', 'bbbb']));

  it('ne coupe pas sur une espace insécable', () =>
    expect(wrapText('oui oui !', 5, width)).toEqual(['oui', 'oui !']));
});

describe('photoRows', () => {
  it('garde les proportions et tient dans la largeur', () => {
    const rows = photoRows(
      [
        { width: 1200, height: 1600 },
        { width: 1600, height: 900 },
        { width: 1000, height: 1000 },
      ],
      100,
      80,
      4,
    );
    expect(rows.map((row) => row.indexes)).toEqual([[0, 1], [2]]);
    for (const row of rows) {
      expect(row.height).toBeLessThanOrEqual(80);
      expect(row.widths.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(100);
    }
    expect(rows[0]!.widths[0]! / rows[0]!.height).toBeCloseTo(0.75);
  });
});

describe('paginate', () => {
  const lines = (count: number): Block[] =>
    Array.from({ length: count }, () => ({ kind: 'text', line: 'x', height: 10 }));

  it('garde un souvenir entier quand il tient', () => {
    expect(paginate(lines(3), 100, 200, 5)).toMatchObject([{ height: 40, newPage: false }]);
    expect(paginate(lines(12), 100, 200, 5)).toMatchObject([{ height: 130, newPage: true }]);
  });

  it('répartit un très long souvenir sans rien perdre ni déborder', () => {
    const pieces = paginate(lines(50), 100, 200, 5);
    expect(pieces.flatMap((piece) => piece.blocks)).toHaveLength(50);
    for (const piece of pieces) expect(piece.height).toBeLessThanOrEqual(200);
  });
});
