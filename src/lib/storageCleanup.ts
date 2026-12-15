import { supabase } from './supabase';

/** Efface du stockage les photos que l'utilisateur est chargé de nettoyer. */
export async function cleanUpStorage(): Promise<void> {
  const { data: paths, error } = await supabase.rpc('start_storage_cleanup');
  if (error) throw error;
  if (paths.length === 0) return;
  for (let i = 0; i < paths.length; i += 100) {
    const { error: removeError } = await supabase.storage
      .from('memory-photos')
      .remove(paths.slice(i, i + 100));
    if (removeError) throw removeError;
  }
  const { error: finishError } = await supabase.rpc('finish_storage_cleanup');
  if (finishError) throw finishError;
}
