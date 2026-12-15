/** Mise en page du livre : calculs purs, sans dépendance au PDF. */

export type Block =
  | { kind: 'text'; line: string; height: number }
  | { kind: 'photos'; indexes: number[]; widths: number[]; height: number }
  | { kind: 'gap'; height: number }
  | { kind: 'footer'; height: number };

/** Découpe en caractères tels qu'on les voit : un emoji composé reste entier. */
const segmenter = new Intl.Segmenter('fr', { granularity: 'grapheme' });
export const graphemes = (text: string): string[] =>
  Array.from(segmenter.segment(text), (part) => part.segment);

/** Coupe un texte en lignes, entre les mots, ou dans un mot s'il est plus large que la page. */
export function wrapText(
  text: string,
  maxWidth: number,
  measure: (text: string) => number,
): string[] {
  const lines: string[] = [];
  for (const paragraph of text.replace(/\r\n?/g, '\n').split('\n')) {
    let line = '';
    // Espaces ordinaires seulement : une espace insécable ne doit pas se couper.
    for (const word of paragraph.split(/[ \t]+/)) {
      const candidate = line === '' ? word : `${line} ${word}`;
      if (measure(candidate) <= maxWidth) {
        line = candidate;
        continue;
      }
      if (line !== '') lines.push(line);
      line = '';
      for (const character of graphemes(word)) {
        if (line !== '' && measure(line + character) > maxWidth) {
          lines.push(line);
          line = '';
        }
        line += character;
      }
    }
    lines.push(line);
  }
  return lines;
}

/** Range les photos par deux, à hauteur égale, sans les rogner. */
export function photoRows(
  photos: { width: number; height: number }[],
  maxWidth: number,
  maxHeight: number,
  gap: number,
): Extract<Block, { kind: 'photos' }>[] {
  const rows: Extract<Block, { kind: 'photos' }>[] = [];
  for (let i = 0; i < photos.length; i += 2) {
    const pair = photos.slice(i, i + 2);
    const ratios = pair.map((photo) => photo.width / photo.height);
    const available = maxWidth - gap * (pair.length - 1);
    const height = Math.min(maxHeight, available / ratios.reduce((sum, ratio) => sum + ratio, 0));
    rows.push({
      kind: 'photos',
      indexes: pair.map((_, offset) => i + offset),
      widths: ratios.map((ratio) => ratio * height),
      height,
    });
  }
  return rows;
}

const total = (blocks: Block[]) => blocks.reduce((sum, block) => sum + block.height, 0);

/**
 * Répartit un souvenir sur une ou plusieurs pages. Il n'est coupé que s'il dépasse une page entière.
 * Renvoie des morceaux ; newPage indique ceux qui commencent une page.
 */
export function paginate(
  blocks: Block[],
  remaining: number,
  pageHeight: number,
  padding: number,
): { blocks: Block[]; height: number; newPage: boolean }[] {
  const whole = total(blocks) + padding * 2;
  if (whole <= remaining) return [{ blocks, height: whole, newPage: false }];
  if (whole <= pageHeight) return [{ blocks, height: whole, newPage: true }];
  const pieces: Block[][] = [[]];
  let used = padding * 2;
  for (const block of blocks) {
    if (used + block.height > pageHeight && pieces.at(-1)!.length > 0) {
      pieces.push([]);
      used = padding * 2;
    }
    pieces.at(-1)!.push(block);
    used += block.height;
  }
  return pieces.map((piece) => ({
    blocks: piece,
    height: total(piece) + padding * 2,
    newPage: true,
  }));
}
