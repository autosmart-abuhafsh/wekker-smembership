import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../hooks/useTheme.ts';

interface ThemeToggleProps {
  compact?: boolean;
  className?: string;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ compact = false, className = '' }) => {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Gelap'}
      title={isDark ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
      data-testid="theme-toggle"
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#542719]/20 bg-white px-2.5 py-2 text-xs font-semibold text-[#542719] hover:bg-[#FFF8E8] dark:border-[#FFC928]/25 dark:bg-[#241611] dark:text-[#FFC928] dark:hover:bg-[#311E17] transition-colors whitespace-nowrap shrink-0 ${className}`}
    >
      {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
      {!compact && <span>{isDark ? 'Terang' : 'Gelap'}</span>}
    </button>
  );
};
