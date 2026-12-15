import { useCallback, useState } from 'react';
import { applyTheme, getInitialTheme, saveTheme, type Theme } from '@/lib/theme';

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);

  const toggleTheme = useCallback(() => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    saveTheme(next);
    setTheme(next);
  }, [theme]);

  return { theme, toggleTheme };
}
