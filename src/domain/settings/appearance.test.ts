import { describe, expect, it } from 'vitest';
import { createGlobalThemeModeStorageUpdate, normalizeThemePreference, themeMode } from './appearance';

describe('appearance settings', () => {
  it('reads a light or dark theme preference and nothing for the system', () => {
    expect(normalizeThemePreference('dark')).toBe('dark');
    expect(normalizeThemePreference('light')).toBe('light');
    expect(normalizeThemePreference('system')).toBe('');
  });

  it('reads a known theme mode, the system otherwise', () => {
    expect(['dark', 'light', 'system', 'other'].map((value) => themeMode.parse(value))).toEqual(['dark', 'light', 'system', 'system']);
  });

  it('writes the global theme alone, leaving the New Tab override, and normalizes an unknown one to the system', () => {
    expect(createGlobalThemeModeStorageUpdate('dark')).toEqual({ _x_extension_theme_mode_2024_unique_: 'dark' });
    expect(createGlobalThemeModeStorageUpdate('weird')).toEqual({ _x_extension_theme_mode_2024_unique_: 'system' });
  });
});
