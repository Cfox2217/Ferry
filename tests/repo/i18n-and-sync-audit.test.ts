import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import * as settings from '../../src/domain/settings';
import { REPO_ROOT, readLocaleMessages } from './repository';

// The i18n audit, the labels the React views draw, and what browser sync
// carries. (How the pages and the worker move old local choices into sync is
// checked in tests/pages and beside the worker's startup.)

const LOCALES = ['en', 'zh_CN'];
const messages = Object.fromEntries(LOCALES.map((locale) => [locale, readLocaleMessages(locale)]));

// Labels the React views draw from their locale messages.
const LABEL_KEYS = [
  'bookmarks_set_as_shortcut_folder',
  'bookmarks_current_shortcut_folder',
  'settings_newtab_shortcut_folder_title',
  'settings_newtab_shortcut_add_title',
  'newtab_shortcuts_hide_add',
  'newtab_shortcuts_add_hidden',
  'settings_newtab_shortcut_dock_magnification_title'
];

describe('i18n audit', () => {
  it('leaves no unreviewed candidate', () => {
    const output = execFileSync(process.execPath, ['scripts/check/audit-i18n.js'], { cwd: REPO_ROOT, encoding: 'utf8' });
    const count = output.match(/i18n audit candidate count=(\d+)/);

    expect(count, 'the i18n audit should print a candidate count').not.toBeNull();
    expect(count ? Number(count[1]) : NaN, output).toBe(0);
  });


  it.each(LOCALES)('localizes the labels the React views draw in %s', (locale) => {
    expect(LABEL_KEYS.filter((key) => !String(messages[locale][key] || '').trim())).toEqual([]);
  });
});

// What browser sync, WebDAV and settings export carry, and what stays on
// this device.
describe('the sync contract', () => {
  it.each([
    ['_x_extension_overlay_size_mode_2026_unique_', settings.overlaySizeMode],
    ['_x_extension_newtab_shortcut_add_visible_2026_unique_', settings.newtabShortcutAddVisible],
    ['_x_extension_newtab_shortcut_dock_magnification_enabled_2026_unique_', settings.newtabShortcutDockMagnificationEnabled]
  ])('syncs, exports and imports %s', (key, setting) => {
    expect(setting.key).toBe(key);
    expect(settings.BROWSER_SYNC_KEYS).toContain(key);
  });

  it('carries bookmark folder colors', () => {
    [settings.bookmarkFolderColorRefs, settings.bookmarkFolderColorPresets]
      .forEach((setting) => expect(settings.BROWSER_SYNC_KEYS).toContain(setting.key));
  });
});
