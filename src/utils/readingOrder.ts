export const READING_ORDERS = ['chronologique', 'hasard'] as const;
export type ReadingOrder = (typeof READING_ORDERS)[number];

export const isReadingOrder = (value: unknown): value is ReadingOrder =>
  (READING_ORDERS as readonly unknown[]).includes(value);

/** Nombre stable tiré d'un texte (FNV-1a, puis brassage). Pas un usage cryptographique. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Le hasard est le même à chaque visite pour une personne donnée : on peut reprendre la lecture
 * où on l'a laissée, sans rien enregistrer de plus.
 */
export function orderMemories<T extends { id: string; memory_date: string; created_at: string }>(
  memories: T[],
  order: ReadingOrder,
  seed: string,
): T[] {
  const compare = (a: string | number, b: string | number) => (a < b ? -1 : a > b ? 1 : 0);
  return [...memories].sort((a, b) =>
    order === 'hasard'
      ? compare(hash(seed + a.id), hash(seed + b.id)) || compare(a.id, b.id)
      : compare(a.memory_date, b.memory_date) ||
        compare(a.created_at, b.created_at) ||
        compare(a.id, b.id),
  );
}
