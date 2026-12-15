import { supabase } from '@/lib/supabase';

export const isPushSupported = (): boolean =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

async function callFunction<T>(action: 'setup' | 'test'): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>('notifications', { body: { action } });
  if (error || !data) throw error ?? new Error('Réponse vide');
  return data;
}

export const fetchPublicKey = async () =>
  (await callFunction<{ publicKey: string }>('setup')).publicKey;

export const sendTest = async () => (await callFunction<{ sent: number }>('test')).sent;

const registration = async () => navigator.serviceWorker.getRegistration();

export async function currentSubscription(): Promise<PushSubscription | null> {
  return (await (await registration())?.pushManager.getSubscription()) ?? null;
}

async function save(subscription: PushSubscription): Promise<void> {
  const { keys } = subscription.toJSON();
  const { error } = await supabase.rpc('save_push_subscription', {
    p_endpoint: subscription.endpoint,
    p_p256dh: keys?.p256dh ?? '',
    p_auth: keys?.auth ?? '',
  });
  if (error) throw error;
}

const decodeKey = (key: string) =>
  Uint8Array.from(atob(key.replaceAll('-', '+').replaceAll('_', '/')), (char) =>
    char.charCodeAt(0),
  );

/**
 * À appeler directement depuis un clic : Safari refuse sinon. La clé est donc chargée avant.
 * Renvoie l'autorisation obtenue.
 */
export async function enablePush(publicKey: string): Promise<NotificationPermission> {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission;
  const { pushManager } = await navigator.serviceWorker.ready;
  const options = { userVisibleOnly: true, applicationServerKey: decodeKey(publicKey) };
  let subscription: PushSubscription;
  try {
    subscription = await pushManager.subscribe(options);
  } catch (error) {
    // Ancien abonnement lié à une autre clé : on le remplace.
    const previous = await pushManager.getSubscription();
    if (!previous) throw error;
    await previous.unsubscribe();
    subscription = await pushManager.subscribe(options);
  }
  try {
    await save(subscription);
  } catch (error) {
    await subscription.unsubscribe();
    throw error;
  }
  return permission;
}

export async function disablePush(): Promise<void> {
  const subscription = await currentSubscription();
  if (!subscription) return;
  const { error } = await supabase.rpc('delete_push_subscription', {
    p_endpoint: subscription.endpoint,
  });
  if (error) throw error;
  await subscription.unsubscribe();
}

/** Le navigateur peut renouveler un abonnement sans prévenir : on le réenregistre à chaque visite. */
export async function refreshSubscription(): Promise<void> {
  if (!isPushSupported() || Notification.permission !== 'granted') return;
  const subscription = await currentSubscription();
  if (subscription) await save(subscription);
}
