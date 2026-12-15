import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ConfigErrorPage } from '@/components/layout/ConfigErrorPage';
import { watchInstallPrompt } from '@/features/install/installPrompt';
import { readSupabaseEnv } from '@/lib/env';
import '@/lib/i18n';
import { applyTheme, getInitialTheme } from '@/lib/theme';
import '@/styles/index.css';

applyTheme(getInitialTheme());
watchInstallPrompt();

const container = document.getElementById('root');
if (!container) throw new Error('Élément #root introuvable');
const root = createRoot(container);

function isConfigured(): boolean {
  try {
    readSupabaseEnv(import.meta.env);
    return true;
  } catch (error) {
    console.error(error);
    return false;
  }
}

if (isConfigured()) {
  // Chargé ensuite : le client Supabase exige une configuration valide dès son import.
  const { App } = await import('@/app/App');
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
} else {
  root.render(<ConfigErrorPage />);
}
