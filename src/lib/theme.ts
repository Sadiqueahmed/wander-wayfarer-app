/**
 * Theme preference helpers. Pure functions, so they're easy to test.
 *
 * The dark palette lives in src/index.css under `.dark`. index.html applies
 * the stored theme before first paint, so keep THEME_STORAGE_KEY in sync with it.
 */
export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export const DARK_MODE_ENABLED = true;
export const THEME_STORAGE_KEY = 'tw_theme';

/**
 * Nothing chosen yet: the website follows the phone. The app is always dark
 * (P11.8 v2 look, A1b), whatever was saved before. index.html mirrors this
 * before first paint.
 */
export const defaultPreference = (native: boolean): ThemePreference => (native ? 'dark' : 'system');

/** The app ignores a saved Light or System choice; only the website offers one. */
export const effectivePreference = (native: boolean, stored: ThemePreference): ThemePreference =>
  native ? 'dark' : stored;

export function parsePreference(
  value: string | null | undefined,
  fallback: ThemePreference = 'system',
): ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system' ? value : fallback;
}

export function resolveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean,
  enabled: boolean = DARK_MODE_ENABLED,
): ResolvedTheme {
  if (!enabled) return 'light';
  if (preference === 'system') return systemPrefersDark ? 'dark' : 'light';
  return preference;
}
