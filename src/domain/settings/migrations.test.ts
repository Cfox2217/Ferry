import { describe, expect, it } from 'vitest';
import { SETTINGS_MIGRATIONS, SETTINGS_SCHEMA_VERSION, applySettingsPatch, getSettingsMigrationReads, planSettingsMigrations } from './migrations';
import type { SettingsMigration, SettingsSnapshot } from './migrations';
import { REMOVED_OVERLAY_FONT_KEYS } from './removed';
import { BROWSER_SYNC_KEYS } from './registry';
import { newtabGlassAdaptive, newtabGlassStyle, newtabThemeMode, newtabThemeScope } from './newtab-page';
import { NEWTAB_TIME_FONT_SIZE_DEFAULT, newtabTimeFontSize } from './newtab-time';
import { LANGUAGE_MESSAGES_KEY, LANGUAGE_SETTING_KEY, LEGACY_SITE_SEARCH_ICON_KEYS, NEWTAB_GLASS_THEME_KEY, REMOVED_AI_LOCAL_KEYS, REMOVED_AI_SYNC_KEYS, REMOVED_APPEARANCE_KEYS, REMOVED_BLACKLIST_KEYS, REMOVED_BING_CACHE_KEYS, REMOVED_BOOKMARK_BAR_KEYS, REMOVED_NEWTAB_CLOCK_LOOK_KEYS, REMOVED_NEWTAB_FAVICON_KEYS, REMOVED_NEWTAB_LAYOUT_KEYS, REMOVED_NEWTAB_WALLPAPER_EFFECT_KEYS, REMOVED_OVERLAY_TUNING_KEYS, REMOVED_RELEASE_PAGE_KEYS, REMOVED_SEARCH_HOTKEY_DEVICE_KEYS, REMOVED_SEARCH_HOTKEY_SYNC_KEYS, REMOVED_SHORTCUT_ICON_KEYS, REMOVED_SHORTCUT_STORE_DEVICE_KEYS, REMOVED_SHORTCUT_STORE_SYNC_KEYS, REMOVED_SITE_SEARCH_CACHE_KEYS, REMOVED_SITE_SEARCH_KEYS } from './removed';
import { settingsSchemaVersion } from './sync-state';
import { AI_SEARCH_LOCAL, AI_SEARCH_SYNC, BOOKMARK_TOPBAR_SYNC, LANGUAGE_MESSAGES_CACHE, LEGACY_ICON_CACHES, OVERLAY_FONT_SYNC, SHARED_SYNC_PREFERENCES } from '../../../tests/fakes/older-device-settings';

const EMPTY: SettingsSnapshot = { sync: {}, local: {} };

// The preference keys version 11 clears from each area.
const V11_KEYS = [
  ...REMOVED_APPEARANCE_KEYS,
  ...REMOVED_NEWTAB_LAYOUT_KEYS,
  ...REMOVED_NEWTAB_CLOCK_LOOK_KEYS,
  ...REMOVED_OVERLAY_TUNING_KEYS,
  ...REMOVED_NEWTAB_FAVICON_KEYS,
  ...REMOVED_RELEASE_PAGE_KEYS
];
const V12_KEYS = [...REMOVED_OVERLAY_FONT_KEYS];
const V13_KEYS = [...REMOVED_NEWTAB_WALLPAPER_EFFECT_KEYS];
const V14_KEYS = [...REMOVED_BOOKMARK_BAR_KEYS];
const V15_KEYS = [LANGUAGE_SETTING_KEY];

describe('settings migrations', () => {
  it('numbers the migrations 1, 2, 3... so every device runs each once, and says why each exists', () => {
    const versions = SETTINGS_MIGRATIONS.map((migration) => migration.version);
    expect(versions).toEqual(versions.map((_, index) => index + 1));
    expect(SETTINGS_SCHEMA_VERSION).toBe(versions[versions.length - 1]);
    SETTINGS_MIGRATIONS.forEach((migration) => {
      expect(migration.summary.length, `migration ${migration.version}`).toBeGreaterThan(0);
    });
  });

  it('never removes a preference the current version syncs, nor the version record', () => {
    const plan = planSettingsMigrations(0, EMPTY);
    const live = new Set(BROWSER_SYNC_KEYS);
    expect(plan.patch.sync.remove.filter((key) => live.has(key))).toEqual([]);
    expect(plan.patch.local.remove).not.toContain(settingsSchemaVersion.key);
  });

  it('cleans up what older versions left on an old device and leaves shared preferences alone', () => {
    const plan = planSettingsMigrations(undefined, {
      sync: { ...SHARED_SYNC_PREFERENCES, ...AI_SEARCH_SYNC, ...BOOKMARK_TOPBAR_SYNC, ...OVERLAY_FONT_SYNC },
      local: { [LANGUAGE_MESSAGES_KEY]: LANGUAGE_MESSAGES_CACHE, ...AI_SEARCH_LOCAL, ...LEGACY_ICON_CACHES }
    });
    expect(plan.version).toBe(SETTINGS_SCHEMA_VERSION);
    expect(plan.patch.sync.set).toEqual({});
    expect(plan.patch.local.set).toEqual({});
    expect(new Set(plan.patch.sync.remove)).toEqual(new Set([
      LANGUAGE_MESSAGES_KEY, ...REMOVED_AI_SYNC_KEYS, ...REMOVED_BOOKMARK_BAR_KEYS, ...REMOVED_OVERLAY_FONT_KEYS, NEWTAB_GLASS_THEME_KEY,
      ...REMOVED_SITE_SEARCH_KEYS, ...REMOVED_BLACKLIST_KEYS, ...REMOVED_SHORTCUT_STORE_SYNC_KEYS,
      ...REMOVED_SEARCH_HOTKEY_SYNC_KEYS, ...V11_KEYS, ...V13_KEYS, ...V14_KEYS, ...V15_KEYS
    ]));
    expect(new Set(plan.patch.local.remove)).toEqual(new Set([
      LANGUAGE_MESSAGES_KEY, ...REMOVED_AI_LOCAL_KEYS, ...LEGACY_SITE_SEARCH_ICON_KEYS, NEWTAB_GLASS_THEME_KEY,
      ...REMOVED_BING_CACHE_KEYS, ...REMOVED_SITE_SEARCH_KEYS, ...REMOVED_SITE_SEARCH_CACHE_KEYS,
      ...REMOVED_SHORTCUT_STORE_DEVICE_KEYS, ...REMOVED_SHORTCUT_ICON_KEYS,
      ...REMOVED_SEARCH_HOTKEY_SYNC_KEYS, ...REMOVED_SEARCH_HOTKEY_DEVICE_KEYS, ...V11_KEYS, ...V12_KEYS, ...V13_KEYS,
      ...V14_KEYS, ...V15_KEYS
    ]));
    Object.keys(SHARED_SYNC_PREFERENCES).forEach((key) => {
      expect(plan.patch.sync.remove).not.toContain(key);
    });
  });

  it('skips what a device already ran and changes nothing on a current device', () => {
    const partial = planSettingsMigrations(3, EMPTY);
    expect(partial.version).toBe(SETTINGS_SCHEMA_VERSION);
    expect(partial.patch.local.remove.slice().sort())
      .toEqual([NEWTAB_GLASS_THEME_KEY, ...REMOVED_BING_CACHE_KEYS, ...REMOVED_SITE_SEARCH_KEYS, ...REMOVED_SITE_SEARCH_CACHE_KEYS,
        ...REMOVED_SHORTCUT_STORE_DEVICE_KEYS, ...REMOVED_SHORTCUT_ICON_KEYS,
        ...REMOVED_SEARCH_HOTKEY_SYNC_KEYS, ...REMOVED_SEARCH_HOTKEY_DEVICE_KEYS, ...V11_KEYS, ...V12_KEYS, ...V13_KEYS, ...V14_KEYS, ...V15_KEYS].sort());
    expect(partial.patch.sync.remove.slice().sort())
      .toEqual([NEWTAB_GLASS_THEME_KEY, ...REMOVED_BOOKMARK_BAR_KEYS, ...REMOVED_OVERLAY_FONT_KEYS, ...REMOVED_SITE_SEARCH_KEYS,
        ...REMOVED_BLACKLIST_KEYS, ...REMOVED_SHORTCUT_STORE_SYNC_KEYS,
        ...REMOVED_SEARCH_HOTKEY_SYNC_KEYS, ...V11_KEYS, ...V13_KEYS, ...V15_KEYS].sort());
    expect(planSettingsMigrations(SETTINGS_SCHEMA_VERSION, EMPTY).patch).toEqual({ sync: { set: {}, remove: [] }, local: { set: {}, remove: [] } });
  });

  it('moves a clock left at the old default size to the new one, and keeps a size of the user\'s own', () => {
    const left = planSettingsMigrations(15, {
      sync: { [newtabTimeFontSize.key]: 54 },
      local: { [newtabTimeFontSize.key]: '54' }
    });
    expect(left.patch.sync.set).toEqual({ [newtabTimeFontSize.key]: NEWTAB_TIME_FONT_SIZE_DEFAULT });
    expect(left.patch.local.set).toEqual({ [newtabTimeFontSize.key]: NEWTAB_TIME_FONT_SIZE_DEFAULT });
    expect(left.patch.sync.remove).toEqual([]);

    const chosen = planSettingsMigrations(15, { sync: { [newtabTimeFontSize.key]: 64 }, local: {} });
    expect(chosen.patch.sync.set).toEqual({});
    expect(chosen.patch.local.set).toEqual({});
  });

  it('turns a material held light or dark into the New Tab\'s own theme with the glass not adapting', () => {
    const held = planSettingsMigrations(5, { sync: { [NEWTAB_GLASS_THEME_KEY]: 'dark', [newtabGlassStyle.key]: 'liquid' }, local: {} });
    const glassKeyRemove = [NEWTAB_GLASS_THEME_KEY, ...REMOVED_SITE_SEARCH_KEYS, ...REMOVED_BLACKLIST_KEYS, ...REMOVED_SHORTCUT_STORE_SYNC_KEYS,
      ...REMOVED_SEARCH_HOTKEY_SYNC_KEYS, ...V11_KEYS, ...V13_KEYS, ...V14_KEYS, ...V15_KEYS];
    expect(held.patch.sync).toEqual({
      set: { [newtabGlassAdaptive.key]: false, [newtabThemeMode.key]: 'dark', [newtabThemeScope.key]: 'home' },
      remove: glassKeyRemove
    });
    // Without a glass material the held theme never showed, so the page keeps its own.
    const unused = planSettingsMigrations(5, { sync: { [NEWTAB_GLASS_THEME_KEY]: 'light' }, local: {} });
    expect(unused.patch.sync).toEqual({ set: { [newtabGlassAdaptive.key]: false }, remove: glassKeyRemove });
    const following = planSettingsMigrations(5, { sync: { [NEWTAB_GLASS_THEME_KEY]: 'follow', [newtabGlassStyle.key]: 'frosted' }, local: {} });
    expect(following.patch.sync).toEqual({ set: {}, remove: glassKeyRemove });
  });

  it('converts a held material kept on this device as well as one in browser sync', () => {
    const plan = planSettingsMigrations(5, {
      sync: {},
      local: { [NEWTAB_GLASS_THEME_KEY]: 'light', [newtabGlassStyle.key]: 'frosted' }
    });
    expect(plan.patch.local.set).toEqual({
      [newtabGlassAdaptive.key]: false, [newtabThemeMode.key]: 'light', [newtabThemeScope.key]: 'home'
    });
    expect(plan.patch.local.remove.slice().sort())
      .toEqual([NEWTAB_GLASS_THEME_KEY, ...REMOVED_BING_CACHE_KEYS, ...REMOVED_SITE_SEARCH_KEYS, ...REMOVED_SITE_SEARCH_CACHE_KEYS,
        ...REMOVED_SHORTCUT_STORE_DEVICE_KEYS, ...REMOVED_SHORTCUT_ICON_KEYS,
        ...REMOVED_SEARCH_HOTKEY_SYNC_KEYS, ...REMOVED_SEARCH_HOTKEY_DEVICE_KEYS, ...V11_KEYS, ...V12_KEYS, ...V13_KEYS, ...V14_KEYS, ...V15_KEYS].sort());
    expect(plan.patch.sync.remove.slice().sort()).toEqual([NEWTAB_GLASS_THEME_KEY, ...REMOVED_SITE_SEARCH_KEYS, ...REMOVED_BLACKLIST_KEYS,
      ...REMOVED_SHORTCUT_STORE_SYNC_KEYS, ...REMOVED_SEARCH_HOTKEY_SYNC_KEYS, ...V11_KEYS, ...V13_KEYS, ...V14_KEYS, ...V15_KEYS].sort());
    expect(getSettingsMigrationReads(SETTINGS_MIGRATIONS.filter((migration) => migration.version === 6)).local)
      .toEqual([NEWTAB_GLASS_THEME_KEY, newtabGlassStyle.key]);
  });

  it('keeps the version of a device that ran a newer release', () => {
    expect(planSettingsMigrations(99, EMPTY).version).toBe(99);
  });

  it('reads only a whole stored version', () => {
    expect(settingsSchemaVersion.parse('3')).toBe(0);
    expect(settingsSchemaVersion.parse(2.5)).toBe(0);
  });

  it('runs each migration on the data the ones before it left, without changing its input', () => {
    const chain: SettingsMigration[] = [
      {
        version: 1,
        summary: 'rename',
        reads: { sync: ['old'], local: [] },
        migrate: (snapshot) => ({
          sync: { set: { renamed: snapshot.sync.old }, remove: ['old'] },
          local: { set: { scratch: 1 }, remove: [] }
        })
      },
      {
        version: 2,
        summary: 'convert',
        reads: { sync: ['renamed'], local: ['scratch'] },
        migrate: (snapshot) => ({
          sync: { set: { converted: `${String(snapshot.sync.renamed)}!` }, remove: [] },
          local: { set: {}, remove: ['scratch'] }
        })
      }
    ];
    expect(getSettingsMigrationReads(chain)).toEqual({ sync: ['old', 'renamed'], local: ['scratch'] });
    const snapshot: SettingsSnapshot = { sync: { old: 'value', kept: true }, local: {} };
    const plan = planSettingsMigrations(0, snapshot, chain);
    expect(plan.version).toBe(2);
    expect(plan.patch).toEqual({
      sync: { set: { renamed: 'value', converted: 'value!' }, remove: ['old'] },
      local: { set: {}, remove: ['scratch'] }
    });
    expect(applySettingsPatch(snapshot, plan.patch)).toEqual({ sync: { kept: true, renamed: 'value', converted: 'value!' }, local: {} });
    expect(snapshot).toEqual({ sync: { old: 'value', kept: true }, local: {} });
    expect(planSettingsMigrations(1, snapshot, chain).patch.sync.set.converted).toBe('undefined!');
  });
});
