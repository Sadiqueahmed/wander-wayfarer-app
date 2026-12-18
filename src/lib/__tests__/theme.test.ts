import { describe, expect, it } from 'vitest';
import { parsePreference, resolveTheme } from '../theme';

describe('parsePreference', () => {
  it('accepts the three known values', () => {
    expect(parsePreference('light')).toBe('light');
    expect(parsePreference('dark')).toBe('dark');
    expect(parsePreference('system')).toBe('system');
  });
  it('falls back to system for anything else', () => {
    expect(parsePreference(null)).toBe('system');
    expect(parsePreference('blue')).toBe('system');
  });
});

describe('resolveTheme', () => {
  it('is always light while dark mode is disabled', () => {
    expect(resolveTheme('dark', true, false)).toBe('light');
    expect(resolveTheme('system', true, false)).toBe('light');
  });
  it('follows the system preference when enabled', () => {
    expect(resolveTheme('system', true, true)).toBe('dark');
    expect(resolveTheme('system', false, true)).toBe('light');
  });
  it('honours an explicit choice when enabled', () => {
    expect(resolveTheme('dark', false, true)).toBe('dark');
    expect(resolveTheme('light', true, true)).toBe('light');
  });
});

describe('app default theme (P11.8)', () => {
  it('starts the app dark and the website on the phone setting', async () => {
    const { defaultPreference, parsePreference: parse } = await import('../theme');
    expect(defaultPreference(true)).toBe('dark');
    expect(defaultPreference(false)).toBe('system');
    expect(parse(null, defaultPreference(true))).toBe('dark');
    expect(parse('light', defaultPreference(true))).toBe('light');
  });
});
