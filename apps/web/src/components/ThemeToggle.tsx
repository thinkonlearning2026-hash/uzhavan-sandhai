import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

// One-tap light/dark switch for headers. The full Light / Dark / System
// choice lives on the Profile page.
export function ThemeToggle({ className = '' }: { className?: string }) {
  const { isDark, toggle } = useTheme();
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors ${className}`}
    >
      {isDark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}
