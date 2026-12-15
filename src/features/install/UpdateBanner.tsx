import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';
import { useRegisterSW } from 'virtual:pwa-register/react';

const HOUR = 3_600_000;

/** Propose la nouvelle version, sauf pendant la rédaction d'un souvenir : les photos seraient perdues. */
export function UpdateBanner() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [updating, setUpdating] = useState(false);
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW: (_url, registration) => {
      // Une application installée peut rester ouverte des jours sans recharger la page.
      if (registration) setInterval(() => void registration.update().catch(() => {}), HOUR);
    },
  });

  if (!needRefresh || pathname.endsWith('/deposer')) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-10 mx-auto max-w-md rounded-2xl border border-bordure bg-surface p-4 shadow-lg"
    >
      <p className="font-semibold">{t('update.title')}</p>
      <div className="mt-2 flex gap-5">
        <button
          type="button"
          disabled={updating}
          onClick={() => {
            setUpdating(true);
            void updateServiceWorker();
          }}
          className="min-h-11 font-semibold text-sauge-fort underline disabled:opacity-55"
        >
          {t('update.now')}
        </button>
        <button
          type="button"
          onClick={() => setNeedRefresh(false)}
          className="min-h-11 text-doux underline"
        >
          {t('update.later')}
        </button>
      </div>
    </div>
  );
}
