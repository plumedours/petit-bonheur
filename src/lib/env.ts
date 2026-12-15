import { z } from 'zod';

/** Vrai si la clé est une clé d'administration, qui ne doit jamais atteindre le navigateur. */
function isSecretKey(key: string): boolean {
  if (key.startsWith('sb_secret_')) return true;
  const payload = key.split('.')[1];
  if (!payload) return false;
  try {
    const claims: unknown = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
    return (
      typeof claims === 'object' &&
      claims !== null &&
      'role' in claims &&
      claims.role === 'service_role'
    );
  } catch {
    return false;
  }
}

const envSchema = z.object({
  VITE_SUPABASE_URL: z.url(),
  VITE_SUPABASE_PUBLISHABLE_KEY: z
    .string()
    .min(1)
    .refine((key) => !isSecretKey(key), "Clé d'administration interdite dans le frontend"),
});

export type SupabaseEnv = { url: string; publishableKey: string };

/**
 * Lit la configuration publique de Supabase.
 * Les messages d'erreur citent le nom des variables, jamais leur valeur.
 */
export function readSupabaseEnv(source: Record<string, unknown>): SupabaseEnv {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const details = result.error.issues.map((i) => `${i.path.join('.')} : ${i.message}`);
    throw new Error(`Configuration Supabase invalide. ${details.join(' ; ')}`);
  }
  return {
    url: result.data.VITE_SUPABASE_URL,
    publishableKey: result.data.VITE_SUPABASE_PUBLISHABLE_KEY,
  };
}
