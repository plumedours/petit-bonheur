import { useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import {
  parsePath,
  UNSAFE_NavigationContext as NavigationContext,
  useLocation,
  type To,
} from 'react-router';

const isHome = (path: string | undefined) => path === '/' || path === '/accueil';
const pathOf = (to: To) => (typeof to === 'string' ? parsePath(to) : to).pathname;

/** Position dans l'historique de l'application, tenue à jour par React Router. */
const position = () => (window.history.state as { idx?: number } | null)?.idx ?? 0;

/**
 * Garde au plus un écran au-dessus de l'accueil : le bouton Retour du téléphone ramène à l'accueil en
 * une fois, puis quitte l'application. Les flèches des écrans, elles, remontent d'un niveau.
 */
export function BackToHome({ children }: { children: ReactNode }) {
  const context = useContext(NavigationContext);
  const { navigator } = context;
  const { pathname, key } = useLocation();
  const goingBack = useRef(false);

  useEffect(() => {
    goingBack.current = false;
  }, [key]);

  const value = useMemo(() => {
    const go = (to: To, state: unknown, keepCurrent: boolean) => {
      if (isHome(pathOf(to)) && position() > 0) {
        // L'accueil est déjà juste en dessous : y retourner plutôt que l'empiler.
        if (!goingBack.current) navigator.go(-1);
        goingBack.current = true;
      } else if (keepCurrent && isHome(pathname)) {
        navigator.push(to, state);
      } else {
        navigator.replace(to, state);
      }
    };
    return {
      ...context,
      navigator: {
        ...navigator,
        push: (to: To, state?: unknown) => go(to, state, true),
        replace: (to: To, state?: unknown) => go(to, state, false),
      },
    };
  }, [context, navigator, pathname]);

  return <NavigationContext.Provider value={value}>{children}</NavigationContext.Provider>;
}
