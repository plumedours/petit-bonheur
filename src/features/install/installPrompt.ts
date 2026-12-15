import { useSyncExternalStore } from 'react';

/** Événement propre à Chrome et Edge, absent des types standard. */
type InstallPromptEvent = Event & { prompt: () => Promise<unknown> };

let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

/** À appeler dès le démarrage : le navigateur n'émet l'événement qu'une fois, très tôt. */
export function watchInstallPrompt(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferred = event as InstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    notify();
  });
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export function useInstallPrompt() {
  const event = useSyncExternalStore(subscribe, () => deferred);
  if (!event) return null;
  return async () => {
    // Ne peut servir qu'une fois, que la personne accepte ou non.
    deferred = null;
    notify();
    await event.prompt();
  };
}

export const isInstalled = (): boolean =>
  window.matchMedia('(display-mode: standalone)').matches ||
  ('standalone' in navigator && navigator.standalone === true);

export function detectPlatform(
  userAgent: string,
  touchPoints: number,
): 'ios' | 'android' | 'other' {
  // Un iPad récent se présente comme un Mac, mais avec un écran tactile.
  if (/iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 1)) {
    return 'ios';
  }
  return /Android/.test(userAgent) ? 'android' : 'other';
}
