// Généré avec les polices de src/assets/pdf-fonts (voir docs/ARCHITECTURE.md).
// Intervalles de caractères présents dans les trois polices.
const RANGES: readonly (readonly [number, number])[] = [
  [0x20, 0x7e],
  [0xa0, 0xff],
  [0x131, 0x131],
  [0x152, 0x153],
  [0x2bc, 0x2bc],
  [0x2c6, 0x2c6],
  [0x2da, 0x2da],
  [0x2dc, 0x2dc],
  [0x300, 0x301],
  [0x303, 0x304],
  [0x308, 0x308],
  [0x2013, 0x2014],
  [0x2018, 0x201a],
  [0x201c, 0x201e],
  [0x2022, 0x2022],
  [0x2026, 0x2026],
  [0x2032, 0x2033],
  [0x2039, 0x203a],
  [0x2044, 0x2044],
  [0x20ac, 0x20ac],
  [0x2122, 0x2122],
  [0x2212, 0x2212],
  [0x2215, 0x2215],
];

/** Vrai si le PDF peut écrire ce caractère. Sinon (emoji, autre alphabet), il est dessiné. */
export const isCovered = (character: string): boolean => {
  const code = character.codePointAt(0) ?? 0;
  return character.length === 1 && RANGES.some(([from, to]) => code >= from && code <= to);
};
