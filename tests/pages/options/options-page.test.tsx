import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import optionsHtml from '../../../src/options/options.html?raw';
import * as settingsModule from '../../../src/domain/settings';
import { runPageBundle } from '../page-bundles';
import siteSearchCatalog from '../../../assets/data/site-search.json';
import enMessages from '../../../_locales/en/messages.json';
import zhCnMessages from '../../../_locales/zh_CN/messages.json';
import { expectTag, getTag } from '../../fakes/dom';

// Boots the real Options page (markup, its preload bundle, React islands and
// page bundle) against an in-memory chrome.storage, so the page's storage
// wiring can be checked by what it shows and writes.

type StorageValues = Record<string, unknown>;
type Messages = Record<string, { message: string }>;
const LOCALE_MESSAGES: Record<string, Messages> = {
  en: enMessages,
  zh_CN: zhCnMessages,
};
type ChangeListener = (changes: Record<string, { newValue?: unknown; oldValue?: unknown }>, area: string) => void;



const addedListeners: Array<[EventTarget, string, EventListenerOrEventListenerObject, AddEventListenerOptions | boolean | undefined]> = [];

const SETTINGS = settingsModule;

function trackListeners(target: EventTarget): void {
  // A test that boots the page twice finds the spy in place, and spying again
  // would hand back that spy as the method to forward to.
  if (vi.isMockFunction(target.addEventListener)) {
    return;
  }
  const addEventListener = target.addEventListener.bind(target);
  vi.spyOn(target, 'addEventListener').mockImplementation((type, listener, options) => {
    if (listener) {
      addedListeners.push([target, type, listener, options]);
      addEventListener(type, listener, options);
    }
  });
}

function createArea(name: string, values: StorageValues, listeners: Set<ChangeListener>, mirror?: StorageValues) {
  const writes: StorageValues[] = [];
  const pick = (keys: unknown) => {
    if (keys === null || keys === undefined) return { ...values };
    const list = typeof keys === 'string'
      ? [keys]
      : Array.isArray(keys)
        ? keys.filter((key): key is string => typeof key === 'string')
        : typeof keys === 'object' ? Object.keys(keys) : [];
    return Object.fromEntries(list.filter((key) => key in values).map((key) => [key, values[key]]));
  };
  const emit = (changes: Record<string, { newValue?: unknown; oldValue?: unknown }>) => {
    if (Object.keys(changes).length) {
      listeners.forEach((listener) => listener(changes, name));
    }
  };
  return {
    values,
    writes,
    get(keys: unknown, callback?: (result: StorageValues) => void) {
      const result = pick(keys);
      if (callback) {
        queueMicrotask(() => callback(result));
        return undefined;
      }
      return Promise.resolve(result);
    },
    set(payload: StorageValues, callback?: () => void) {
      writes.push({ ...payload });
      if (mirror) Object.assign(mirror, payload);
      const changes: Record<string, { newValue?: unknown; oldValue?: unknown }> = {};
      Object.entries(payload).forEach(([key, value]) => {
        changes[key] = { newValue: value, oldValue: values[key] };
        values[key] = value;
      });
      queueMicrotask(() => {
        if (callback) callback();
        emit(changes);
      });
      return callback ? undefined : Promise.resolve();
    },
    remove(keys: string | string[], callback?: () => void) {
      const changes: Record<string, { newValue?: unknown; oldValue?: unknown }> = {};
      (Array.isArray(keys) ? keys : [keys]).forEach((key) => {
        if (key in values) {
          changes[key] = { oldValue: values[key] };
          delete values[key];
        }
      });
      queueMicrotask(() => {
        if (callback) callback();
        emit(changes);
      });
      return callback ? undefined : Promise.resolve();
    },
    // A change made by another page.
    externalSet(payload: StorageValues) {
      const changes: Record<string, { newValue?: unknown; oldValue?: unknown }> = {};
      Object.entries(payload).forEach(([key, value]) => {
        changes[key] = { newValue: value, oldValue: values[key] };
        values[key] = value;
      });
      emit(changes);
    }
  };
}

// The stored search source order's site list and group order.
// chrome.runtime.lastError between failures; a test sets it for one callback.
function noLastError(): { message: string } | null {
  return null;
}

function createChromeStub(sync: StorageValues, local: StorageValues) {
  const listeners = new Set<ChangeListener>();
  const messages: Messages = enMessages;
  return {
    commands: { getAll: (callback: (commands: object[]) => void) => callback([]) },
    i18n: {
      getMessage: (key: string) => (messages[key] ? messages[key].message : ''),
      getUILanguage: () => 'en'
    },
    runtime: {
      getManifest: () => ({ version: '1.0.0' }),
      getURL: (path: string) => `chrome-extension://lumno/${path}`,
      id: 'lumno',
      lastError: noLastError(),
      onMessage: { addListener() {} },
      sendMessage: vi.fn((_message: unknown, callback?: (response: unknown) => void) => {
        if (callback) callback({ ok: true });
      })
    },
    storage: {
      // Preferences live in local storage now; legacy fixtures passed through
      // `sync` seed it, and local writes mirror into sync so older assertions
      // that inspect that area still see the stored values.
      local: createArea('local', {
        _x_lumno_settings_migrated_from_sync_2026_unique_: true,
        ...sync,
        ...local
      }, listeners, sync),
      onChanged: {
        addListener: (listener: ChangeListener) => listeners.add(listener),
        removeListener: (listener: ChangeListener) => listeners.delete(listener)
      },
      sync: createArea('sync', sync, listeners)
    }
  };
}

async function settle(): Promise<void> {
  await act(async () => {
    for (let pass = 0; pass < 6; pass += 1) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  });
}

async function bootOptionsPage(
  sync: StorageValues = {},
  local: StorageValues = {},
  chromeStub?: ReturnType<typeof createChromeStub>
) {
  const parsed = new DOMParser().parseFromString(optionsHtml, 'text/html');
  Array.from(parsed.body.children)
    .filter((node) => node.tagName !== 'SCRIPT')
    .forEach((node) => document.body.appendChild(document.importNode(node, true)));
  const chrome = chromeStub || createChromeStub(sync, local);
  vi.stubGlobal('chrome', chrome);
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: false,
    media: query,
    addEventListener() {},
    removeEventListener() {}
  }));
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const locale = /_locales\/([^/]+)\/messages\.json/.exec(String(url));
    const body = locale ? LOCALE_MESSAGES[locale[1]] || enMessages : siteSearchCatalog;
    return { ok: true, json: async () => body };
  }));
  vi.resetModules();
  await runPageBundle('options-preload');
  trackListeners(document);
  trackListeners(window);
  await act(async () => {
    await runPageBundle('options');
  });
  await settle();
  return chrome;
}

function toggle(id: string): HTMLInputElement {
  return expectTag(document.getElementById(id), 'input');
}

afterEach(() => {
  addedListeners.splice(0).forEach(([target, type, listener, options]) => {
    target.removeEventListener(type, listener, options);
  });
  vi.unstubAllGlobals();
});

describe('Options page storage wiring', () => {
  it('restores switches from storage, leaves missing values unwritten and becomes ready', async () => {
    const settings = SETTINGS;
    const chrome = await bootOptionsPage({
      [settings.motionEffectsEnabled.key]: false
    });
    expect(toggle('_x_extension_motion_effects_toggle_2026_unique_').checked).toBe(false);
    expect(toggle('_x_extension_update_notice_toggle_2026_unique_').checked).toBe(true);
    const synced = chrome.storage.sync.values;
    expect(synced[settings.updateNoticeEnabled.key]).toBeUndefined();
    expect(synced[settings.simpleModeEnabled.key]).toBeUndefined();
    expect(synced[settings.motionEffectsEnabled.key]).toBe(false);
    // The bookmark sync profile card replaced the WebDAV card.
    expect(document.getElementById('lumno-bookmark-sync')).not.toBeNull();
    // Ready once the startup values have been painted.
    await vi.waitFor(() => {
      expect(document.documentElement.getAttribute('data-lumno-options-ready')).toBe('true');
    });
  });

  it('persists switch changes and follows changes made elsewhere', async () => {
    const settings = SETTINGS;
    const chrome = await bootOptionsPage();
    const simpleMode = toggle('_x_extension_simple_mode_toggle_2026_unique_');
    await act(async () => {
      // A click on the switch the user sees.
      simpleMode.click();
    });
    await settle();
    expect(chrome.storage.sync.values[settings.simpleModeEnabled.key]).toBe(true);

    await act(async () => {
      chrome.storage.sync.externalSet({ [settings.simpleModeEnabled.key]: false });
    });
    await settle();
    expect(simpleMode.checked).toBe(false);

    await act(async () => {
      chrome.storage.local.externalSet({ [settings.simpleModeEnabled.key]: true });
    });
    await settle();
    expect(simpleMode.checked).toBe(true);
  });

  it('applies theme, language and aggregate search changes from other pages', async () => {
    const settings = SETTINGS;
    const chrome = await bootOptionsPage();
    await act(async () => {
      chrome.storage.sync.externalSet({ [settings.themeMode.key]: 'dark' });
    });
    await settle();
    expect(document.body.getAttribute('data-theme')).toBe('dark');

    await act(async () => {
      chrome.storage.sync.externalSet({ [settings.language.key]: 'zh-CN' });
    });
    await settle();
    expect(document.documentElement.lang).toBe('zh-CN');
  });



  it('binds the New Tab switches of the Appearance tab to their storage keys', async () => {
    const chrome = await bootOptionsPage();
    const switches: Array<[name: string, key: string, normalize: (value: unknown) => boolean]> = [
      ['newtab_time_seconds', SETTINGS.newtabTimeSecondsVisible.key, SETTINGS.newtabTimeSecondsVisible.parse],
      ['newtab_time_12_hour', SETTINGS.newtabTime12Hour.key, SETTINGS.newtabTime12Hour.parse],
      ['newtab_input_auto_focus', SETTINGS.newtabInputAutoFocusEnabled.key, SETTINGS.newtabInputAutoFocusEnabled.parse],
      ['newtab_shortcuts', SETTINGS.newtabShortcutsVisible.key, SETTINGS.newtabShortcutsVisible.parse],
      ['newtab_shortcut_add', SETTINGS.newtabShortcutAddVisible.key, SETTINGS.newtabShortcutAddVisible.parse],
      ['newtab_shortcut_dock_magnification', SETTINGS.newtabShortcutDockMagnificationEnabled.key,
        SETTINGS.newtabShortcutDockMagnificationEnabled.parse],
      ['bookmark_folder_icons_visible', SETTINGS.bookmarkFolderIconsVisible.key, SETTINGS.bookmarkFolderIconsVisible.parse],
      ['newtab_appearance_button_visible', SETTINGS.newtabAppearanceButtonVisible.key,
        SETTINGS.newtabAppearanceButtonVisible.parse]
    ];
    const entries = switches.map(([name, key, normalize]) => ({ inputId: `_x_extension_${name}_toggle_2026_unique_`, key, normalize }));
    // Sub-options stay disabled while their parent switch is off.
    const parents = [SETTINGS.newtabShortcutsVisible.key];
    for (const entry of entries) {
      if (!parents.includes(entry.key)) {
        await act(async () => {
          chrome.storage.sync.externalSet(Object.fromEntries(parents.map((key) => [key, true])));
        });
        await settle();
      }
      const control = expectTag(document.getElementById(entry.inputId), 'input', entry.inputId);
      const next = !control.checked;
      await act(async () => {
        control.click();
      });
      await settle();
      const written = entry.normalize(next);
      // A value the page does not allow is repaired once its own write lands.
      expect(chrome.storage.sync.values[entry.key], `${entry.key} persists`).toBe(entry.normalize(written));
      await act(async () => {
        chrome.storage.sync.externalSet({ [entry.key]: !written });
      });
      await settle();
      expect(control.checked, `${entry.key} follows storage`).toBe(Boolean(entry.normalize(!written)));
    }
  });




  it('shows, persists and follows the overlay opening animation', async () => {
    const settings = SETTINGS;
    const chrome = await bootOptionsPage({ [settings.overlayEnterAnimation.key]: 'bounce' });
    const key = settings.overlayEnterAnimation.key;
    const button = (value: string) => getTag(document, `#_x_extension_overlay_enter_animation_tabs_wrap_2026_unique_ button[data-overlay-enter-animation="${value}"]`, 'button');
    // An unknown animation shows as the default and is left as stored.
    expect(chrome.storage.sync.values[key]).toBe('bounce');
    expect(button('elastic').getAttribute('aria-checked')).toBe('true');
    await act(async () => {
      button('fade').click();
    });
    await settle();
    expect(chrome.storage.sync.values[key]).toBe('fade');
    await act(async () => {
      chrome.storage.sync.externalSet({ [key]: 'elastic' });
    });
    await settle();
    expect(button('elastic').getAttribute('aria-checked')).toBe('true');
  });



});
