import { supabase } from '@/lib/supabase';
import { clearAllDrafts } from '@/features/memories/draft';
import { cleanUpStorage } from '@/lib/storageCleanup';

/** Peut être relancé après une coupure : chaque étape reprend là où elle en était. */
export async function deleteAccount(eraseMemories: boolean): Promise<void> {
  const prepared = await supabase.rpc('prepare_account_deletion', {
    p_erase_memories: eraseMemories,
  });
  if (prepared.error) throw prepared.error;
  await cleanUpStorage();
  const deleted = await supabase.rpc('delete_account');
  if (deleted.error) throw deleted.error;
  // Le compte n'existe plus côté serveur : on efface seulement la session de l'appareil.
  clearAllDrafts();
  await supabase.auth.signOut({ scope: 'local' });
}
