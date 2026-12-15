import type { QueryClient } from '@tanstack/react-query';
import type { Jar } from '@/features/jars/useJars';
import { photoQuery, type Memory } from '@/features/opening/useMemories';
import { orderMemories } from '@/utils/readingOrder';

export type ExportPhoto = { blob: Blob; width: number; height: number; fileName: string };
export type ExportMemory = {
  id: string;
  content: string;
  author: string;
  /** « 2027-06-01 » */
  date: string;
  createdAt: string;
  color: string;
  photos: ExportPhoto[];
};
export type JarExport = {
  jar: Pick<Jar, 'name' | 'description' | 'start_at' | 'opening_at' | 'timezone' | 'theme'>;
  memories: ExportMemory[];
};
export type Progress = (done: number, total: number) => void;

/** Nom de fichier accepté partout : lettres, chiffres et tirets. */
export const fileSlug = (name: string): string =>
  name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
    .slice(0, 50) || 'bocal';

/** Rassemble les souvenirs et télécharge leurs photos, quatre à la fois. */
export async function collectJar(
  queryClient: QueryClient,
  jar: Jar,
  memories: Memory[],
  formerMember: string,
  onProgress: Progress,
  signal: AbortSignal,
): Promise<JarExport> {
  const ordered = orderMemories(memories, 'chronologique', '');
  const jobs = ordered.flatMap((memory, m) => memory.photos.map((photo, p) => ({ photo, m, p })));
  const blobs = new Map<string, Blob>();
  let next = 0;
  onProgress(0, jobs.length);
  const worker = async () => {
    for (let job = jobs[next++]; job; job = jobs[next++]) {
      signal.throwIfAborted();
      const path = job.photo.storage_path;
      blobs.set(path, await queryClient.fetchQuery({ ...photoQuery(path), retry: 2 }));
      onProgress(blobs.size, jobs.length);
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));

  return {
    jar,
    memories: ordered.map((memory, m) => ({
      id: memory.id,
      content: memory.content,
      author: memory.author ?? formerMember,
      date: memory.memory_date,
      createdAt: memory.created_at,
      color: memory.paper_color,
      photos: memory.photos.map((photo, p) => {
        const blob = blobs.get(photo.storage_path)!;
        const extension = blob.type === 'image/webp' ? 'webp' : 'jpg';
        const number = String(m + 1).padStart(4, '0');
        return {
          blob,
          width: photo.width,
          height: photo.height,
          fileName: `${number}-${memory.memory_date}-${p + 1}.${extension}`,
        };
      }),
    })),
  };
}
