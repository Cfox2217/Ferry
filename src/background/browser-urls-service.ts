// URL classification for the tabs commands act on: restricted and browser-
// internal pages, Lumno's own pages and New Tab, and other extensions. Also
// opens search-result tabs next to the tab they came from, in its tab group.
//
// A module of the service worker; background.ts imports it before its own code
// runs.

import * as LumnoUrlGuards from '../platform/url-guards';
import * as EXTENSION_ROUTES from '../domain/extension-routes';
import { openTab } from './open-tab';
import type { CreatedTabCallback, TabLike } from './open-tab';

// The fields of a tab the URL helpers read.
export type UrlTabLike = Partial<Pick<chrome.tabs.Tab, 'id' | 'url' | 'pendingUrl' | 'status'>>;

function isBrowserExtensionProtocol(protocol: unknown): boolean {
  return LumnoUrlGuards.isBrowserExtensionProtocol(protocol);
}

export function isBrowserInternalUrl(url: unknown): boolean {
  return LumnoUrlGuards.isBrowserInternalUrl(url);
}

export function isRestrictedUrl(url: unknown): boolean {
  return LumnoUrlGuards.isRestrictedUrl(url);
}

export function canOpenOverlayOnUrl(url: unknown): boolean {
  return LumnoUrlGuards.canOpenOverlayOnUrl(url);
}

export function canFetchPageForFavicon(url: unknown): boolean {
  return LumnoUrlGuards.canFetchPageForFavicon(url);
}

// Firefox hosts extension pages on a per-install UUID, not runtime.id. Compare
// protocol and host: URL.origin is "null" for these schemes outside browsers.
function getExtensionUrlKey(url: unknown): string {
  try {
    const parsed = new URL(String(url));
    return parsed.hostname ? `${parsed.protocol}//${parsed.hostname}` : '';
  } catch (_error) {
    return '';
  }
}

function getOwnExtensionOrigin(): string {
  return getExtensionUrlKey(chrome.runtime.getURL(''));
}

export function isOwnExtensionPageUrl(url: unknown): boolean {
  if (!url || !chrome || !chrome.runtime || !chrome.runtime.id) {
    return false;
  }
  try {
    const origin = getOwnExtensionOrigin();
    return Boolean(origin) && getExtensionUrlKey(url) === origin;
  } catch (_error) {
    return false;
  }
}

// The tab's URL, or the one it is loading when it has none yet.
export function getResolvedTabUrl(tab: UrlTabLike | null | undefined): string {
  if (!tab || typeof tab !== 'object') {
    return '';
  }
  const directUrl = typeof tab.url === 'string' ? String(tab.url).trim() : '';
  if (directUrl) {
    return directUrl;
  }
  const pendingUrl = typeof tab.pendingUrl === 'string' ? String(tab.pendingUrl).trim() : '';
  return pendingUrl;
}

export function createTabWithSourceGroup(
  createProperties: chrome.tabs.CreateProperties,
  _sourceTab: TabLike | null | undefined,
  callback?: CreatedTabCallback | null
): void {
  openTab(createProperties, callback);
}

// Opens a result tab where its disposition asks: in the background or in
// front. Callers load the current tab themselves.
export function openSearchResultTab(
  url: string,
  disposition: string | undefined,
  _sourceTab: chrome.tabs.Tab | null | undefined,
  callback?: CreatedTabCallback | null
): void {
  openTab({ url, active: disposition !== 'backgroundTab' }, callback);
}

export function createSearchResultTab(
  createProperties: chrome.tabs.CreateProperties,
  sourceTab: chrome.tabs.Tab | null | undefined,
  callback?: CreatedTabCallback | null
): void {
  createTabWithSourceGroup(createProperties, sourceTab, callback);
}

export function isLumnoNewtabUrl(url: unknown): boolean {
  const value = String(url || '');
  if (!value || !chrome || !chrome.runtime || typeof chrome.runtime.getURL !== 'function') {
    return false;
  }
  const routeType = EXTENSION_ROUTES.classifyExtensionUrl(value);
  if (routeType === 'newtab' && isOwnExtensionUrl(value)) {
    return true;
  }
  const prefixes = [EXTENSION_ROUTES.buildNewtabUrl(chrome), EXTENSION_ROUTES.buildLumnoNewtabUrl(chrome)];
  return prefixes.some((prefix) => value === prefix || value.startsWith(`${prefix}?`));
}

// The search-only page stays marked after its redirect and focus cleanup.
export function isLumnoSearchFallbackUrl(url: string): boolean {
  if (!url.includes(EXTENSION_ROUTES.SEARCH_FALLBACK_PARAM)) {
    return false;
  }
  const base = url.split(/[?#]/, 1)[0];
  const paths = EXTENSION_ROUTES.ROUTE_PATHS;
  return (base === chrome.runtime.getURL(paths.newtab) || base === chrome.runtime.getURL(paths.lumnoNewtab)) &&
    new URL(url).searchParams.get(EXTENSION_ROUTES.SEARCH_FALLBACK_PARAM) === '1';
}

export function isBrowserNewtabUrl(url: unknown): boolean {
  const lower = String(url || '').toLowerCase();
  return lower === 'chrome://newtab/' ||
    lower === 'chrome://new-tab-page/' ||
    lower === 'edge://newtab/' ||
    lower === 'brave://newtab/' ||
    lower === 'opera://startpage/' ||
    lower === 'about:newtab' ||
    lower === 'about:home';
}

export function isOwnExtensionUrl(url: unknown): boolean {
  if (!url || !chrome || !chrome.runtime || !chrome.runtime.id) {
    return false;
  }
  try {
    const parsed = new URL(String(url));
    const protocol = String(parsed.protocol || '').toLowerCase();
    const origin = getOwnExtensionOrigin();
    return isBrowserExtensionProtocol(protocol) && Boolean(origin) && getExtensionUrlKey(url) === origin;
  } catch (_error) {
    return false;
  }
}

export function getOwnExtensionFaviconUrl(): string {
  if (!chrome || !chrome.runtime || typeof chrome.runtime.getURL !== 'function') {
    return '';
  }
  return chrome.runtime.getURL('assets/images/lumno.png');
}
