// Shortcut limits and the shortcuts a new install starts with.
import type { ShortcutIconPlate, ShortcutIconSource } from './types';

const DEFAULT_MAX_SHORTCUTS = 200;
const DEFAULT_MAX_SHORTCUT_GROUPS = 20;
const SHORTCUT_GROUP_TITLE_MAX_LENGTH = 24;
const DEFAULT_SHORTCUT_GROUP_ID = 'g0';
const DEFAULT_SHORTCUTS: ReadonlyArray<Readonly<{ id: string; title: string; url: string }>> = Object.freeze([
  Object.freeze({
    id: 'shortcut-lumno-default',
    title: 'Lumno',
    url: 'https://lumno.kubai.design/'
  })
]);
const BROWSER_INTERNAL_PROTOCOLS: ReadonlySet<string> = new Set([
  'chrome:', 'edge:', 'brave:', 'vivaldi:', 'opera:'
]);
const ICON_SOURCES: ReadonlySet<string> = new Set<ShortcutIconSource>(['service', 'favicon-is', 'cache', 'custom', 'builtin']);
const ICON_PLATE_MODES: ReadonlySet<string> = new Set<ShortcutIconPlate>(['on', 'off']);
const ICON_PLATE_COLOR_PATTERN = /^#[\dA-F]{6}$/;
const ID_PATTERN = /^[\w-]{1,120}$/;
const SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*:/i;

export {
  BROWSER_INTERNAL_PROTOCOLS,
  DEFAULT_MAX_SHORTCUTS,
  DEFAULT_MAX_SHORTCUT_GROUPS,
  DEFAULT_SHORTCUTS,
  DEFAULT_SHORTCUT_GROUP_ID,
  ICON_PLATE_COLOR_PATTERN,
  ICON_PLATE_MODES,
  ICON_SOURCES,
  ID_PATTERN,
  SCHEME_PATTERN,
  SHORTCUT_GROUP_TITLE_MAX_LENGTH
};
