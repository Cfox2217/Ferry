// The global look: the color mode.
import { defineSetting } from './define';
import { oneOf } from './schema';

// A stored theme mode; 'system' follows the browser.
type ThemeMode = 'dark' | 'light' | 'system';

// A theme a page holds itself in, or '' to follow the global mode.
type ThemePreference = 'dark' | 'light' | '';

const THEME_MODES: readonly ThemeMode[] = Object.freeze(['dark', 'light', 'system']);

const themeMode = defineSetting({
  key: '_x_extension_theme_mode_2024_unique_',
  area: 'preferences',
  sync: 'browser',
  schema: oneOf(THEME_MODES, 'system')
});

// The write that sets the global theme.
function createGlobalThemeModeStorageUpdate(mode: unknown): Record<string, ThemeMode> {
  return { [themeMode.key]: themeMode.parse(mode) };
}

function normalizeThemePreference(value: unknown): ThemePreference {
  return value === 'dark' || value === 'light' ? value : '';
}

export {
  THEME_MODES,
  createGlobalThemeModeStorageUpdate,
  normalizeThemePreference,
  themeMode
};
export type { ThemeMode, ThemePreference };
