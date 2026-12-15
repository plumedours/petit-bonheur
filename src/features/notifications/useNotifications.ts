import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useSession } from '@/features/auth/authContext';
import { supabase } from '@/lib/supabase';
import { DEFAULT_TIMEZONE } from '@/utils/dates';
import { currentSubscription, refreshSubscription } from './push';

export type Preferences = {
  weeklyEnabled: boolean;
  weeklyDay: number;
  weeklyHour: number;
  openingEnabled: boolean;
  depositsEnabled: boolean;
};

const DEFAULTS: Preferences = {
  weeklyEnabled: true,
  weeklyDay: 0,
  weeklyHour: 19,
  openingEnabled: true,
  depositsEnabled: false,
};

export const useSubscribed = () =>
  useQuery({
    queryKey: ['push-subscribed'],
    staleTime: 0,
    queryFn: async () =>
      Notification.permission === 'granted' && (await currentSubscription()) !== null,
  });

export function usePreferences() {
  const userId = useSession().user.id;
  return useQuery({
    queryKey: ['notification-preferences', userId],
    queryFn: async (): Promise<Preferences> => {
      const { data, error } = await supabase
        .from('notification_preferences')
        .select('weekly_enabled, weekly_day, weekly_hour, opening_enabled, deposits_enabled')
        .maybeSingle();
      if (error) throw error;
      if (!data) return DEFAULTS;
      return {
        weeklyEnabled: data.weekly_enabled,
        weeklyDay: data.weekly_day,
        weeklyHour: data.weekly_hour,
        openingEnabled: data.opening_enabled,
        depositsEnabled: data.deposits_enabled,
      };
    },
  });
}

export function useSavePreferences() {
  const userId = useSession().user.id;
  const queryClient = useQueryClient();
  const queryKey = ['notification-preferences', userId];
  return useMutation({
    // L'un après l'autre : deux réglages changés vite ne s'écrasent pas.
    scope: { id: 'notification-preferences' },
    mutationFn: async (preferences: Preferences) => {
      const { error } = await supabase.rpc('save_notification_preferences', {
        p_weekly_enabled: preferences.weeklyEnabled,
        p_weekly_day: preferences.weeklyDay,
        p_weekly_hour: preferences.weeklyHour,
        // L'heure choisie est celle de la personne, pas celle du bocal.
        p_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || DEFAULT_TIMEZONE,
        p_opening_enabled: preferences.openingEnabled,
        p_deposits_enabled: preferences.depositsEnabled,
      });
      if (error) throw error;
    },
    onSuccess: (_data, preferences) => queryClient.setQueryData(queryKey, preferences),
  });
}

/** Garde l'abonnement à jour et suit les clics sur une notification quand l'application est ouverte. */
export function usePushInApp(): void {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const userId = useSession().user.id;

  useEffect(() => {
    void refreshSubscription().catch(() => undefined);
  }, [userId]);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const onMessage = (event: MessageEvent<{ type?: string; path?: string }>) => {
      const { type, path } = event.data ?? {};
      if (type !== 'ouvrir' || !path?.startsWith('/')) return;
      // Un souvenir est peut-être en cours d'écriture, avec des photos : on n'y touche pas.
      if (!pathname.endsWith('/deposer')) void navigate(path);
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, [navigate, pathname]);
}
