/**
 * Theme preference helpers. Pure functions, so they're easy to test.
 *
 * The dark palette lives in src/index.css under `.dark`. DARK_MODE_ENABLED
 * stays false until P2.4 replaces the hardcoded light colours on pages with
 * tokens; until then every visitor gets the light theme.
 */
export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export const DARK_MODE_ENABLED = false;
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
