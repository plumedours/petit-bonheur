// Fonction Supabase (Deno). Toute la logique est dans handler.ts, testée avec Vitest.
import { createHandler } from './handler.ts';

/** Nouvelle clé secrète si elle existe, sinon l'ancienne. Fournies par Supabase, jamais copiées. */
function secretKey(): string {
  const keys = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (keys) {
    const parsed = JSON.parse(keys) as Record<string, string>;
    const key = parsed.default ?? Object.values(parsed)[0];
    if (key) return key;
  }
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!legacy) throw new Error('Clé du serveur introuvable');
  return legacy;
}

Deno.serve(
  createHandler({
    projectUrl: Deno.env.get('SUPABASE_URL')!,
    secretKey: secretKey(),
    fetcher: fetch,
  }),
);
