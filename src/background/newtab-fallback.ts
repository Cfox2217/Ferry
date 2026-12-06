// Lumno's New Tab as the place a search or shortcut lands when the page it
// was asked from cannot take it.
import * as LumnoExtensionRoutes from '../domain/extension-routes';
import type { CreatedTabCallback, TabLike } from './open-tab';

interface FallbackOptions {
  // The tab the request came from; the new tab joins its group.
  sourceTab?: TabLike | null;
  // Show the notice that file URLs need the extension's file access.
  notice?: 'file-access' | null;
  followBrowserNewtab?: boolean;
}

function getChromeApi(): typeof chrome | null {
  return typeof chrome !== 'undefined' ? chrome : null;
}

function createTab(
  options: { sourceTab?: TabLike | null; createProperties: chrome.tabs.CreateProperties },
  callback?: CreatedTabCallback
): void {
  const chromeApi = getChromeApi();
  const done: CreatedTabCallback = typeof callback === 'function' ? callback : () => {};
  if (!chromeApi || !chromeApi.tabs || typeof chromeApi.tabs.create !== 'function') {
    done(null, { ok: false, reason: 'tabs-api-unavailable', grouped: false });
    return;
  }
  try {
    chromeApi.tabs.create(options.createProperties, (tab) => {
      const error = chromeApi.runtime && chromeApi.runtime.lastError;
      done(error || !tab ? null : tab, {
        ok: !error && Boolean(tab),
        reason: error ? String(error.message || 'tab-create-failed') : '',
        grouped: false
      });
    });
  } catch (error) {
    done(null, {
      ok: false,
      reason: error instanceof Error ? error.message : 'tab-create-failed',
      grouped: false
    });
  }
}

// File URLs, and pages that are likely files (PDF, saved HTML), need the
// extension's file access to open from a script.
// A local file or a document type the browser opens in a viewer, by its URL.
function isLocalFileLikeUrl(url: URL): boolean {
  const pathname = String(url.pathname || '').toLowerCase();
  return String(url.protocol || '').toLowerCase() === 'file:' ||
    pathname.endsWith('.pdf') || pathname.endsWith('.htm') || pathname.endsWith('.html');
}

// The same check on a string that does not parse as a URL.
function looksLocalFileLike(value: string): boolean {
  const lower = value.toLowerCase();
  return lower.startsWith('file://') || lower.includes('.pdf') || lower.includes('.htm') || lower.includes('.html');
}

function isLocalFileLikeTargetUrl(url: unknown): boolean {
  if (!url) {
    return false;
  }
  let parsed: URL;
  try {
    parsed = new URL(String(url));
  } catch (_error) {
    return looksLocalFileLike(String(url));
  }
  if (isLocalFileLikeUrl(parsed)) {
    return true;
  }
  // A viewer page names the file it shows in its src parameter.
  const srcParam = parsed.searchParams ? parsed.searchParams.get('src') : '';
  if (!srcParam) {
    return false;
  }
  try {
    return isLocalFileLikeUrl(new URL(srcParam));
  } catch (_error) {
    return looksLocalFileLike(String(srcParam));
  }
}

// Resolves whether the extension may open file URLs; null where the browser
// has no such setting.
function checkFileSchemeAccess(callback?: (isAllowed: boolean | null) => void): void {
  const chromeApi = getChromeApi();
  const done = typeof callback === 'function' ? callback : () => {};
  if (!chromeApi || !chromeApi.extension || typeof chromeApi.extension.isAllowedFileSchemeAccess !== 'function') {
    done(null);
    return;
  }
  try {
    chromeApi.extension.isAllowedFileSchemeAccess((isAllowed) => {
      if (chromeApi.runtime && chromeApi.runtime.lastError) {
        done(null);
        return;
      }
      done(Boolean(isAllowed));
    });
  } catch (_error) {
    done(null);
  }
}

function buildNewtabFallbackUrl(options?: FallbackOptions | null): string {
  return LumnoExtensionRoutes.buildLumnoNewtabUrl(getChromeApi(), {
    focus: true,
    notice: options && options.notice === 'file-access' ? 'file-access' : null,
    [LumnoExtensionRoutes.SEARCH_FALLBACK_PARAM]: true
  });
}

function openNewtabFallback(options?: FallbackOptions | null): void {
  const openOptions = options && typeof options === 'object' ? options : {};
  const newtabUrl = buildNewtabFallbackUrl(options);
  createTab({
    sourceTab: openOptions.sourceTab || null,
    createProperties: { url: newtabUrl }
  });
}

function openBrowserNewtabFallback(options?: FallbackOptions | null): void {
  const openOptions = options && typeof options === 'object' ? options : {};
  createTab({
    sourceTab: openOptions.sourceTab || null,
    createProperties: {}
  });
}

// followBrowserNewtab opens the browser's own New Tab instead of Lumno's,
// except when the file-access notice still needs Lumno's page to explain it.
function openNewtabFallbackForUrl(url: unknown, options?: FallbackOptions | null): void {
  const openOptions = options && typeof options === 'object' ? options : {};
  const openFallback = openOptions.followBrowserNewtab === true
    ? openBrowserNewtabFallback
    : openNewtabFallback;
  if (!isLocalFileLikeTargetUrl(url)) {
    openFallback(openOptions);
    return;
  }
  checkFileSchemeAccess((isAllowed) => {
    if (isAllowed === false) {
      openNewtabFallback({
        ...openOptions,
        notice: 'file-access'
      });
      return;
    }
    openFallback(openOptions);
  });
}

export {
  buildNewtabFallbackUrl,
  checkFileSchemeAccess,
  isLocalFileLikeTargetUrl,
  openBrowserNewtabFallback,
  openNewtabFallback,
  openNewtabFallbackForUrl
};
