import { describe, expect, it } from 'vitest';
import { readSupabaseEnv } from './env';

const url = 'https://exemple.supabase.co';
const jwt = (role: string) => `entete.${btoa(JSON.stringify({ role }))}.signature`;
const read = (key: string) =>
  readSupabaseEnv({ VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key });

describe('readSupabaseEnv', () => {
  it('accepte une clé publique', () => {
    expect(read('sb_publishable_abc')).toEqual({ url, publishableKey: 'sb_publishable_abc' });
    expect(read(jwt('anon')).url).toBe(url);
  });

  it.each(['sb_secret_abc', jwt('service_role')])("refuse une clé d'administration", (key) => {
    expect(() => read(key)).toThrow(/administration/);
  });

  it('ne divulgue pas la valeur refusée', () => {
    expect(() => read('sb_secret_abc')).not.toThrow(/sb_secret_abc/);
  });

  it('signale une configuration absente', () => {
    expect(() => readSupabaseEnv({})).toThrow(/VITE_SUPABASE_URL/);
  });
});
