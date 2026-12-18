import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ThemeContext } from '@/contexts/theme-context';
import { isNative } from '@/lib/native/platform';
import {
  THEME_STORAGE_KEY,
  defaultPreference,
  effectivePreference,
  parsePreference,
  resolveTheme,
  type ThemePreference,
} from '@/lib/theme';

// The stored value is left alone in the app, so the website on the same phone keeps its choice.
function readStored(): ThemePreference {
  try {
    return effectivePreference(isNative(), parsePreference(localStorage.getItem(THEME_STORAGE_KEY), defaultPreference(isNative())));
  } catch {
    return defaultPreference(isNative());
  }
}

const darkQuery = () =>
  typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : null;

/** Applies the `.dark` class on <html> from the stored preference and the OS setting. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>(readStored);
  const [systemDark, setSystemDark] = useState(() => darkQuery()?.matches ?? false);

  useEffect(() => {
    const mq = darkQuery();
    if (!mq) return;
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const theme = resolveTheme(preference, systemDark);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.style.colorScheme = theme;
  }, [theme]);

  const setPreference = useCallback((next: ThemePreference) => {
    if (isNative()) return; // The app is always dark (A1b).
    setPreferenceState(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Storage blocked (private mode): the choice lasts for this visit only.
    }
  }, []);

  const value = useMemo(() => ({ preference, theme, setPreference }), [preference, theme, setPreference]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
