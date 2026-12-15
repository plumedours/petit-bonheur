/** Sans accents ni majuscules : « ete » trouve « Été ». */
export const normalize = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[’]/g, "'")
    .replace(/œ/gi, 'oe')
    .toLowerCase();

/** Tous les mots cherchés doivent se trouver quelque part dans les champs. */
export function matches(query: string, fields: string[]): boolean {
  const text = normalize(fields.join(' '));
  return normalize(query)
    .split(/\s+/)
    .every((word) => text.includes(word));
}
