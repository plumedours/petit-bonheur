/** Nombre maximal de papiers dessinés, quel que soit le nombre réel de souvenirs. */
export const MAX_PAPERS = 36;
const ONE_TO_ONE = 12;
const FULL_AT = 365;

/**
 * Convertit un nombre de souvenirs en nombre de papiers visibles.
 * Un papier par souvenir au début, puis un remplissage de plus en plus lent jusqu'à un par jour.
 */
export function visiblePaperCount(memoryCount: number): number {
  const count = Math.max(0, Math.floor(memoryCount));
  if (count <= ONE_TO_ONE) return count;
  const progress = Math.log(count / ONE_TO_ONE) / Math.log(FULL_AT / ONE_TO_ONE);
  return Math.min(MAX_PAPERS, ONE_TO_ONE + Math.floor((MAX_PAPERS - ONE_TO_ONE) * progress));
}

/**
 * Couleur de chaque papier dessiné, à partir des derniers souvenirs (du plus ancien au plus récent).
 * Le dernier déposé est toujours visible, et les autres papiers gardent leur place.
 */
export function paperColors(recentColors: string[], memoryCount: number): string[] {
  const papers = Math.min(visiblePaperCount(memoryCount), recentColors.length);
  const slots: string[] = new Array<string>(papers);
  for (let i = 0; i < papers; i++) {
    const rank = memoryCount - papers + i;
    slots[rank % papers] = recentColors[recentColors.length - papers + i] ?? 'creme';
  }
  return slots;
}

/** Répartit le nom du bocal sur deux lignes au plus pour tenir sur l'étiquette. */
export function splitLabel(label: string, maxChars = 14): string[] {
  const lines: string[] = [];
  for (const word of label.trim().split(/\s+/)) {
    const last = lines.at(-1);
    if (last !== undefined && `${last} ${word}`.length <= maxChars) {
      lines[lines.length - 1] = `${last} ${word}`;
    } else {
      lines.push(word);
    }
  }
  const visible = lines.slice(0, 2);
  return visible.map((line, i) => {
    const cut = line.length > maxChars || (i === 1 && lines.length > 2);
    return cut
      ? `${Array.from(line)
          .slice(0, maxChars - 1)
          .join('')}…`
      : line;
  });
}
