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

export function parsePreference(value: string | null | undefined): ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system' ? value : 'system';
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
