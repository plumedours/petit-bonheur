import { zipSync, type Zippable } from 'fflate';
import i18n from '@/lib/i18n';
import { formatDateTime, formatDay } from '@/utils/dates';
import { buildSlideshow } from './buildSlideshow';
import type { JarExport } from './collectJar';

const bytes = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer());
const text = (value: string) => new TextEncoder().encode(value);

/** Données brutes, pensées pour être relues par un programme dans plusieurs années. */
export const toJson = ({ jar, memories }: JarExport): string =>
  JSON.stringify(
    {
      format: 'petit-bonheur',
      version: 1,
      bocal: {
        nom: jar.name,
        description: jar.description,
        debut: jar.start_at,
        ouverture: jar.opening_at,
        fuseau: jar.timezone,
        theme: jar.theme,
      },
      souvenirs: memories.map((memory) => ({
        id: memory.id,
        date: memory.date,
        depose_le: memory.createdAt,
        auteur: memory.author,
        texte: memory.content,
        couleur: memory.color,
        photos: memory.photos.map((photo) => `photos/${photo.fileName}`),
      })),
    },
    null,
    2,
  );

const toPlainText = ({ jar, memories }: JarExport): string =>
  [
    jar.name,
    ...(jar.description ? [jar.description] : []),
    i18n.t('jars.openedOn', { date: formatDateTime(jar.opening_at, jar.timezone) }),
    ...memories.map((memory) =>
      [
        `${formatDay(memory.date)}, ${memory.author}`,
        memory.content,
        ...memory.photos.map((photo) => `[photos/${photo.fileName}]`),
      ]
        .filter(Boolean)
        .join('\n'),
    ),
  ].join('\n\n----------\n\n');

export async function buildZip(data: JarExport): Promise<Blob> {
  const files: Zippable = {
    'LISEZ-MOI.txt': text(i18n.t('export.file.readme')),
    'album.html': await bytes(await buildSlideshow(data, 'files')),
    'souvenirs.txt': text(toPlainText(data)),
    'souvenirs.json': text(toJson(data)),
  };
  for (const photo of data.memories.flatMap((memory) => memory.photos)) {
    // Déjà compressées : les compresser encore ferait perdre du temps pour rien.
    files[`photos/${photo.fileName}`] = [await bytes(photo.blob), { level: 0 }];
  }
  // Version synchrone : l'autre lance des scripts que la politique de sécurité du site interdit.
  return new Blob([zipSync(files) as BlobPart], { type: 'application/zip' });
}
