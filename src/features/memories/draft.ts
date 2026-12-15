import { z } from 'zod';

export const PAPER_COLORS = ['creme', 'rose', 'jaune', 'lavande', 'sauge'] as const;
export type PaperColor = (typeof PAPER_COLORS)[number];

const PREFIX = 'petit-bonheur:brouillon:';

const draftSchema = z.object({
  /** Identifiant du souvenir : le garder évite un doublon si l'on réessaie après une coupure. */
  id: z.uuid(),
  content: z.string(),
  color: z.enum(PAPER_COLORS),
  date: z.string(),
  /** Empreinte du dernier envoi tenté, null si rien n'est parti. */
  attempted: z.string().nullable(),
});

export type Draft = z.infer<typeof draftSchema>;

export const newDraft = (date: string): Draft => ({
  id: crypto.randomUUID(),
  content: '',
  color: 'creme',
  date,
  attempted: null,
});

const key = (userId: string, jarId: string) => `${PREFIX}${userId}:${jarId}`;

export function loadDraft(userId: string, jarId: string): Draft | null {
  try {
    const stored = localStorage.getItem(key(userId, jarId));
    return stored ? (draftSchema.safeParse(JSON.parse(stored)).data ?? null) : null;
  } catch {
    return null;
  }
}

/** Seul le texte et ses réglages sont gardés. Les photos ne sont jamais écrites sur l'appareil. */
export function saveDraft(userId: string, jarId: string, draft: Draft): void {
  try {
    if (draft.content.trim() === '' && draft.attempted === null) {
      localStorage.removeItem(key(userId, jarId));
    } else {
      localStorage.setItem(key(userId, jarId), JSON.stringify(draft));
    }
  } catch {
    // Stockage plein ou indisponible : le texte reste à l'écran.
  }
}

export function clearDraft(userId: string, jarId: string): void {
  try {
    localStorage.removeItem(key(userId, jarId));
  } catch {
    // Rien à effacer.
  }
}

/** À la déconnexion : aucun message ne doit rester sur un appareil partagé. */
export function clearAllDrafts(): void {
  try {
    for (const name of Object.keys(localStorage)) {
      if (name.startsWith(PREFIX)) localStorage.removeItem(name);
    }
  } catch {
    // Rien à effacer.
  }
}
