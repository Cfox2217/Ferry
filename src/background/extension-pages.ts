// Opening the extension's own pages (settings, the browser's shortcut and
// bookmark managers).
import * as LumnoExtensionRoutes from '../domain/extension-routes';
import type { OpenDisposition } from '../domain/messages';

interface PageOpenOptions {
  disposition?: OpenDisposition;
  // The settings section to show.
  hash?: string;
  // Why the page opens ('install', 'update', 'manual', ...).
  reason?: string;
}

type OpenCallback = (opened: boolean) => void;

// The options argument, or the callback when it comes first.
function readOpenArguments(
  options: PageOpenOptions | OpenCallback | null | undefined,
  callback: OpenCallback | null | undefined
): { openOptions: PageOpenOptions; done: OpenCallback } {
  if (typeof options === 'function') {
    return { openOptions: {}, done: options };
  }
  return { openOptions: options || {}, done: typeof callback === 'function' ? callback : () => {} };
}

function getChromeApi(): typeof chrome | null {
  return typeof chrome !== 'undefined' ? chrome : null;
}

function getExtensionDetailsUrl(): string {
  const chromeApi = getChromeApi();
  if (!chromeApi || !chromeApi.runtime || !chromeApi.runtime.id) {
    return 'chrome://extensions/';
  }
  return `chrome://extensions/?id=${encodeURIComponent(chromeApi.runtime.id)}`;
}

// Opens the settings page; a section (hash) or a background tab opens a
// new tab, otherwise the browser's own settings page entry is used.
function openExtensionOptionsPage(options?: PageOpenOptions | OpenCallback | null, callback?: OpenCallback | null): void {
  const chromeApi = getChromeApi();
  const { openOptions, done } = readOpenArguments(options, callback);
  const hash = typeof openOptions.hash === 'string' ? openOptions.hash.trim() : '';
  const active = openOptions.disposition !== 'backgroundTab';
  if (!chromeApi || !chromeApi.tabs || !chromeApi.runtime) {
    done(false);
    return;
  }
  const fallbackOpen = (): void => {
    const optionsUrl = LumnoExtensionRoutes.buildOptionsUrl(chromeApi, hash);
    chromeApi.tabs.create({ url: optionsUrl, active }, () => {
      done(!(chromeApi.runtime && chromeApi.runtime.lastError));
    });
  };

  if (hash || !active) {
    fallbackOpen();
    return;
  }

  if (typeof chromeApi.runtime.openOptionsPage !== 'function') {
    fallbackOpen();
    return;
  }

  chromeApi.runtime.openOptionsPage(() => {
    if (chromeApi.runtime && chromeApi.runtime.lastError) {
      fallbackOpen();
      return;
    }
    done(true);
  });
}

// The bookmark manager addresses of this browser, best first.
function getBookmarkManagerUrls(): string[] {
  const ua = (typeof navigator !== 'undefined' && navigator.userAgent)
    ? String(navigator.userAgent).toLowerCase()
    : '';
  const candidates: string[] = [];
  const pushUnique = (url: string): void => {
    const value = String(url || '').trim();
    if (!value || candidates.includes(value)) {
      return;
    }
    candidates.push(value);
  };

  if (ua.includes('firefox/')) {
    pushUnique('about:bookmarks');
    pushUnique('chrome://bookmarks/');
    return candidates;
  }
  if (ua.includes('edg/')) {
    pushUnique('edge://favorites/');
    pushUnique('edge://bookmarks/');
  } else if (ua.includes('vivaldi/')) {
    pushUnique('vivaldi://bookmarks/');
  } else if (ua.includes('opr/') || ua.includes('opera')) {
    pushUnique('opera://bookmarks/');
  } else if (ua.includes('brave/')) {
    pushUnique('brave://bookmarks/');
  }
  pushUnique('chrome://bookmarks/');
  return candidates;
}

// Resolves with the address that opened.
function openBookmarkManagerPage(): Promise<string> {
  const chromeApi = getChromeApi();
  const urls = getBookmarkManagerUrls();
  return new Promise((resolve, reject) => {
    if (!chromeApi || !chromeApi.tabs) {
      reject(new Error('tabs-api-unavailable'));
      return;
    }
    const tryOpen = (index: number): void => {
      if (index >= urls.length) {
        reject(new Error('no-bookmark-manager-url'));
        return;
      }
      const targetUrl = urls[index];
      chromeApi.tabs.create({ url: targetUrl }, () => {
        if (chromeApi.runtime && chromeApi.runtime.lastError) {
          tryOpen(index + 1);
          return;
        }
        resolve(targetUrl);
      });
    };
    tryOpen(0);
  });
}

function openExtensionShortcutsPage(options?: PageOpenOptions | OpenCallback | null, callback?: OpenCallback | null): void {
  const chromeApi = getChromeApi();
  const { openOptions, done } = readOpenArguments(options, callback);
  // Firefox cannot open about:addons from an extension; it offers this
  // dedicated API for its shortcut manager instead.
  const commands = chromeApi && chromeApi.commands;
  const openShortcutSettings: unknown = commands && 'openShortcutSettings' in commands ? commands.openShortcutSettings : null;
  if (commands && typeof openShortcutSettings === 'function') {
    Promise.resolve()
      .then(() => openShortcutSettings.call(commands))
      .then(() => done(true), () => done(false));
    return;
  }
  if (!chromeApi || !chromeApi.tabs) {
    done(false);
    return;
  }
  chromeApi.tabs.create({
    url: 'chrome://extensions/shortcuts',
    active: openOptions.disposition !== 'backgroundTab'
  }, () => {
    done(!(chromeApi.runtime && chromeApi.runtime.lastError));
  });
}

export {
  getBookmarkManagerUrls,
  getExtensionDetailsUrl,
  openBookmarkManagerPage,
  openExtensionOptionsPage,
  openExtensionShortcutsPage
};
export type { OpenCallback, PageOpenOptions };
