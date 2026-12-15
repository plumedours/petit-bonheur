import { Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/hooks/useTheme';

export function ThemeToggle() {
  const { t } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const Icon = theme === 'dark' ? Sun : Moon;
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={t(theme === 'dark' ? 'theme.toLight' : 'theme.toDark')}
      className="grid size-11 place-items-center rounded-full text-doux"
    >
      <Icon aria-hidden className="size-5" />
    </button>
  );
}
