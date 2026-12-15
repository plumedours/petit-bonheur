import { jsPDF } from 'jspdf';
import fraunces400 from '@/assets/pdf-fonts/fraunces-400.ttf?url';
import fraunces600 from '@/assets/pdf-fonts/fraunces-600.ttf?url';
import nunito600 from '@/assets/pdf-fonts/nunito-sans-600.ttf?url';
import i18n from '@/lib/i18n';
import { formatDateTime, formatDay } from '@/utils/dates';
import type { JarExport, Progress } from './collectJar';
import { isCovered } from './fontCoverage';
import { blobToDataUrl, PAPER_HEX, toJpeg } from './imageTools';
import { graphemes, paginate, photoRows, wrapText, type Block } from './layout';

// Format A5, en millimètres : agréable à l'écran d'un téléphone comme à l'impression.
const PAGE = { width: 148, height: 210, margin: 14, bottom: 16 };
const CARD = { padding: 8, gap: 7, radius: 2 };
const INNER = PAGE.width - PAGE.margin * 2 - CARD.padding * 2;
const PAGE_HEIGHT = PAGE.height - PAGE.margin - PAGE.bottom;
const LINE = 6.6;
const TEXT_SIZE = 12.5;
const INK = '#3d3327';
const PT_TO_MM = 25.4 / 72;

type Font = 'texte' | 'titre' | 'detail';

/** Écrit du texte, et dessine les caractères absents des polices (emojis, autres alphabets). */
class Writer {
  private readonly drawn = new Map<string, { data: string; ratio: number }>();
  readonly doc: jsPDF;
  constructor(doc: jsPDF) {
    this.doc = doc;
  }

  style(font: Font, size: number, color = INK) {
    this.doc.setFont(font, 'normal').setFontSize(size).setTextColor(color);
  }

  private picture(character: string) {
    const known = this.drawn.get(character);
    if (known) return known;
    const size = 96;
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d')!;
    const font = `${size}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", system-ui, sans-serif`;
    context.font = font;
    const width = Math.max(1, Math.ceil(context.measureText(character).width));
    canvas.width = width;
    canvas.height = Math.ceil(size * 1.3);
    // Changer la taille du canevas efface ses réglages.
    context.font = font;
    context.fillStyle = INK;
    context.textBaseline = 'alphabetic';
    context.fillText(character, 0, size);
    const picture = { data: canvas.toDataURL('image/png'), ratio: width / size };
    this.drawn.set(character, picture);
    return picture;
  }

  /** Regroupe les caractères écrits ; isole ceux à dessiner. */
  private runs(text: string): { text: string; written: boolean }[] {
    const runs: { text: string; written: boolean }[] = [];
    // Intl écrit parfois des espaces fines insécables, absentes des polices.
    for (const character of graphemes(text.replace(/[\u202f\u2009]/g, '\u00a0'))) {
      const written = isCovered(character);
      const last = runs.at(-1);
      if (written && last?.written) last.text += character;
      else runs.push({ text: character, written });
    }
    return runs;
  }

  width(text: string): number {
    const size = this.doc.getFontSize() * PT_TO_MM;
    return this.runs(text).reduce(
      (sum, run) =>
        sum + (run.written ? this.doc.getTextWidth(run.text) : this.picture(run.text).ratio * size),
      0,
    );
  }

  write(text: string, x: number, baseline: number, align: 'left' | 'center' | 'right' = 'left') {
    const size = this.doc.getFontSize() * PT_TO_MM;
    let cursor = x - (align === 'left' ? 0 : this.width(text) / (align === 'center' ? 2 : 1));
    for (const run of this.runs(text)) {
      if (run.written) {
        this.doc.text(run.text, cursor, baseline);
        cursor += this.doc.getTextWidth(run.text);
      } else {
        const { data, ratio } = this.picture(run.text);
        // L'alias évite d'intégrer plusieurs fois le même emoji.
        this.doc.addImage(data, 'PNG', cursor, baseline - size, ratio * size, size * 1.3, run.text);
        cursor += ratio * size;
      }
    }
  }
}

async function loadFonts(doc: jsPDF) {
  const fonts: [Font, string][] = [
    ['texte', fraunces400],
    ['titre', fraunces600],
    ['detail', nunito600],
  ];
  for (const [name, url] of fonts) {
    const response = await fetch(url);
    if (!response.ok) throw new TypeError('Failed to fetch');
    const data = await blobToDataUrl(await response.blob());
    doc.addFileToVFS(`${name}.ttf`, data.slice(data.indexOf(',') + 1));
    doc.addFont(`${name}.ttf`, name, 'normal');
  }
}

function drawCover(writer: Writer, { jar, memories }: JarExport) {
  const { doc } = writer;
  const t = i18n.t.bind(i18n);
  const center = PAGE.width / 2;
  doc.setFillColor('#f8f3e9').rect(0, 0, PAGE.width, PAGE.height, 'F');

  // Petit bocal, dans l'esprit du logo.
  doc.setFillColor('#645746').roundedRect(center - 13, 34, 26, 8, 2, 2, 'F');
  doc.setDrawColor('#506a55').setLineWidth(1.4).setFillColor('#fffcf6');
  doc.roundedRect(center - 20, 43, 40, 42, 10, 10, 'FD');
  const colors = memories.slice(0, 8).map((memory) => PAPER_HEX[memory.color] ?? '#f1e4cb');
  colors.forEach((color, i) => {
    doc.setFillColor(color);
    doc.roundedRect(center - 15.5 + (i % 4) * 8, 74 - Math.floor(i / 4) * 7, 7, 5.4, 0.8, 0.8, 'F');
  });

  let y = 108;
  writer.style('titre', 27);
  for (const line of wrapText(jar.name, PAGE.width - 32, (text) => writer.width(text))) {
    writer.write(line, center, y, 'center');
    y += 11.5;
  }
  if (jar.description) {
    y += 1;
    writer.style('texte', 12, '#75634f');
    const lines = wrapText(jar.description, PAGE.width - 40, (text) => writer.width(text));
    for (const line of lines.slice(0, 7)) {
      writer.write(line, center, y, 'center');
      y += 6;
    }
  }
  writer.style('detail', 10.5, '#75634f');
  const authors = [...new Set(memories.map((memory) => memory.author))];
  const details = [
    t('jars.memories', { count: memories.length }),
    t('jars.openedOn', { date: formatDateTime(jar.opening_at, jar.timezone) }),
    ...(authors.length <= 6
      ? wrapText(authors.join(', '), PAGE.width - 40, (s) => writer.width(s))
      : []),
  ];
  details.forEach((line, i) =>
    writer.write(line, center, PAGE.height - 20 - (details.length - 1 - i) * 6, 'center'),
  );
}

export async function buildPdf(data: JarExport, onProgress: Progress): Promise<Blob> {
  const doc = new jsPDF({ unit: 'mm', format: 'a5', compress: true });
  await loadFonts(doc);
  const writer = new Writer(doc);
  doc.setProperties({ title: data.jar.name, creator: 'Petit Bonheur' });
  doc.setLanguage('fr');
  drawCover(writer, data);

  let y = Infinity;
  let pageNumber = 0;
  const newPage = () => {
    doc.addPage();
    y = PAGE.margin;
    writer.style('detail', 9, '#75634f');
    writer.write(String(++pageNumber), PAGE.width / 2, PAGE.height - 7, 'center');
  };

  for (const [position, memory] of data.memories.entries()) {
    onProgress(position, data.memories.length);
    // Laisse l'écran se rafraîchir entre deux souvenirs.
    await new Promise((resolve) => setTimeout(resolve));

    writer.style('texte', TEXT_SIZE);
    const blocks: Block[] = memory.content
      ? wrapText(memory.content, INNER, (text) => writer.width(text)).map((line) => ({
          kind: 'text',
          line,
          height: LINE,
        }))
      : [];
    for (const row of photoRows(memory.photos, INNER, 95, 3)) {
      if (blocks.length > 0) blocks.push({ kind: 'gap', height: 3 });
      blocks.push(row);
    }
    blocks.push({ kind: 'footer', height: 9 });

    for (const piece of paginate(
      blocks,
      PAGE.height - PAGE.bottom - y,
      PAGE_HEIGHT,
      CARD.padding,
    )) {
      if (piece.newPage) newPage();
      doc.setFillColor(PAPER_HEX[memory.color] ?? '#f1e4cb');
      doc.roundedRect(
        PAGE.margin,
        y,
        PAGE.width - PAGE.margin * 2,
        piece.height,
        CARD.radius,
        CARD.radius,
        'F',
      );
      const left = PAGE.margin + CARD.padding;
      let top = y + CARD.padding;
      for (const block of piece.blocks) {
        if (block.kind === 'text') {
          writer.style('texte', TEXT_SIZE);
          writer.write(block.line, left, top + LINE * 0.72);
        } else if (block.kind === 'photos') {
          const rowWidth = block.widths.reduce((sum, w) => sum + w, 3 * (block.widths.length - 1));
          let x = left + (INNER - rowWidth) / 2;
          for (const [i, index] of block.indexes.entries()) {
            const jpeg = await toJpeg(memory.photos[index]!, 1300);
            const bytes = new Uint8Array(await jpeg.arrayBuffer());
            const alias = `${memory.id}-${index}`;
            doc.addImage(bytes, 'JPEG', x, top, block.widths[i]!, block.height, alias, 'NONE');
            x += block.widths[i]! + 3;
          }
        } else if (block.kind === 'footer') {
          writer.style('detail', 9.5);
          writer.write(formatDay(memory.date), left, top + 8);
          writer.write(memory.author, left + INNER, top + 8, 'right');
        }
        top += block.height;
      }
      y += piece.height + CARD.gap;
    }
  }
  onProgress(data.memories.length, data.memories.length);
  return doc.output('blob');
}
