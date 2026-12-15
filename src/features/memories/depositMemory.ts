import type { CompressedPhoto } from '@/lib/compressPhoto';
import { supabase } from '@/lib/supabase';
import { z } from 'zod';
import type { Draft } from './draft';

export type DraftPhoto = CompressedPhoto & { id: string };

const beginSchema = z.object({
  state: z.enum(['pending', 'sealed']),
  uploads: z.array(z.object({ id: z.string(), path: z.string(), uploaded: z.boolean() })),
});

/** Change dès que le contenu change. Le texte lui-même n'est pas recopié ailleurs que dans le brouillon. */
export const signature = (draft: Draft, photos: DraftPhoto[]): string =>
  JSON.stringify([draft.content.trim(), draft.color, draft.date, photos.map((photo) => photo.id)]);

const hasCode = (error: unknown, code: string) =>
  typeof error === 'object' && error !== null && 'message' in error && error.message === code;

async function begin(jarId: string, draft: Draft, photos: DraftPhoto[]) {
  const { data, error } = await supabase.rpc('begin_memory', {
    p_id: draft.id,
    p_jar: jarId,
    p_content: draft.content,
    p_paper_color: draft.color,
    p_memory_date: draft.date,
    p_attachments: photos.map((photo) => ({
      id: photo.id,
      mime_type: photo.mimeType,
      width: photo.width,
      height: photo.height,
      size_bytes: photo.blob.size,
    })),
  });
  if (error) throw error;
  return beginSchema.parse(data);
}

type DepositOptions = {
  jarId: string;
  draft: Draft;
  photos: DraftPhoto[];
  /** Appelé avant tout envoi, pour que le brouillon sache qu'une tentative a eu lieu. */
  onAttempt: (draft: Draft) => void;
  onProgress: (done: number) => void;
};

/**
 * Dépose un souvenir. Ne se termine sans erreur qu'après confirmation du serveur.
 * Relancer après une coupure reprend le même dépôt, sans doublon ni photo renvoyée pour rien.
 */
export async function depositMemory(options: DepositOptions): Promise<void> {
  const { jarId, photos, onAttempt, onProgress } = options;
  const current = signature(options.draft, photos);
  const previous = options.draft.attempted;
  let draft: Draft = { ...options.draft, attempted: current };
  onAttempt(draft);

  let started: z.infer<typeof beginSchema> | null = null;
  try {
    started = await begin(jarId, draft, photos);
  } catch (error) {
    if (!hasCode(error, 'attachments_changed')) throw error;
  }
  // La tentative précédente avait abouti sans que la réponse nous parvienne, et le contenu a changé
  // depuis (ou les photos ne sont plus les mêmes) : on la remplace au lieu de garder l'ancienne.
  const outdated = started?.state === 'sealed' && previous !== null && previous !== current;
  if (started === null || outdated) {
    const { error } = await supabase.rpc('delete_memory', { p_id: draft.id });
    if (error) throw error;
    draft = { ...draft, id: crypto.randomUUID() };
    onAttempt(draft);
    started = await begin(jarId, draft, photos);
  }
  if (started.state === 'sealed') return;

  let done = 0;
  onProgress(done);
  for (const upload of started.uploads) {
    const photo = photos.find((candidate) => candidate.id === upload.id);
    if (!upload.uploaded && photo) {
      const { error } = await supabase.storage
        .from('memory-photos')
        .upload(upload.path, photo.blob, { contentType: photo.mimeType, cacheControl: '0' });
      // « Duplicate » : la photo était arrivée, seule la réponse s'était perdue.
      if (error && !/duplicate|already exists/i.test(error.message)) throw error;
    }
    onProgress(++done);
  }
  const { error } = await supabase.rpc('finalize_memory', { p_id: draft.id });
  if (hasCode(error, 'memory_expired')) {
    // Réservation de plus de 24 h : on la retire pour que le prochain essai reparte de zéro.
    await supabase.rpc('delete_memory', { p_id: draft.id });
  }
  if (error) throw error;
}
