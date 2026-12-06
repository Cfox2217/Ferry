// URL classification, favicon source policy and the display limit the New
// Tab's suggestions and favicons read.
import * as LumnoUrlGuards from '../platform/url-guards';
import type { Translate } from './newtab-types';
import * as FaviconHostPolicy from '../domain/favicon/host-policy';
import type { FaviconUrlResolver } from '../domain/favicon/resolver';
import * as SearchBrandSuggestions from '../domain/search/utils/brand-suggestions';
import { SEARCH_POLICY } from '../domain/search/utils/search-policy';
import { faviconEnhancedFetchEnabled } from '../domain/settings/search';
import type { SettingsStore } from '../platform/settings-store';
import type { SuggestionLike } from '../domain/search/types';
import * as EXTENSION_ROUTES from '../domain/extension-routes';
import * as FaviconDecisionLog from '../domain/favicon/decision-log';
import * as FaviconResolver from '../domain/favicon/resolver';

interface UrlPolicyDeps {
  settings: Pick<SettingsStore, 'get'>;
  t: Translate;
  // The browser's own icon for a page, where _favicon is missing (Firefox).
  getBrowserIconUrl?: (pageUrl: string) => string;
}

function createUrlPolicy(deps: UrlPolicyDeps) {
  const {
    settings,
    t,
    getBrowserIconUrl
  } = deps;


  function isEnglishQuery(query: string | null | undefined): boolean {
    if (!query) {
      return false;
    }
    return /^[A-Za-z0-9\s._/-]+$/.test(query);
  }

  function getUrlDisplay(url: string | null | undefined): string {
    if (!url) {
      return '';
    }
    const ownExtensionDisplay = getOwnExtensionPageDisplay(url);
    if (ownExtensionDisplay) {
      return ownExtensionDisplay.urlText;
    }
    try {
      const parsed = new URL(url);
      const host = parsed.hostname.replace(/^www\./i, '');
      const path = parsed.pathname === '/' ? '' : parsed.pathname;
      return `${host}${path}${parsed.search || ''}${parsed.hash || ''}`;
    } catch {
      return url;
    }
  }

  function isBrowserExtensionProtocol(protocol: unknown): boolean {
    const guards = LumnoUrlGuards;
    return guards.isBrowserExtensionProtocol(protocol);
  }

  function isOwnExtensionUrl(url: string | null | undefined): boolean {
    if (!url || !chrome || !chrome.runtime || !chrome.runtime.id) {
      return false;
    }
    try {
      const parsed = new URL(url);
      return isBrowserExtensionProtocol(parsed.protocol) &&
        String(parsed.hostname || '') === String(chrome.runtime.id);
    } catch {
      return false;
    }
  }

  function getOwnExtensionPageLabel(url: string | null | undefined): string {
    if (!url || !isOwnExtensionUrl(url)) {
      return '';
    }
    try {
      const routeType = EXTENSION_ROUTES.classifyExtensionUrl(url);
      if (routeType === 'newtab') {
        return t('newtab_page_label', '新标签页');
      }
      if (routeType === 'options') {
        return t('settings_title', '设置');
      }
      const parsed = new URL(url);
      const path = String(parsed.pathname || '').toLowerCase();
      if (path.endsWith('/newtab.html') || path === '/newtab.html') {
        return t('newtab_page_label', '新标签页');
      }
      if (path.endsWith('/options.html') || path === '/options.html') {
        return t('settings_title', '设置');
      }
      return t('extension_page_label', '扩展页面');
    } catch {
      return t('extension_page_label', '扩展页面');
    }
  }

  function getOwnExtensionPageDisplay(
    url: string | null | undefined,
    title?: unknown
  ): { siteName: string; titleText: string; urlText: string } | null {
    if (!isOwnExtensionUrl(url)) {
      return null;
    }
    const pageLabel = getOwnExtensionPageLabel(url);
    const rawTitle = String(title || '').trim();
    const runtimeId = String(chrome && chrome.runtime && chrome.runtime.id ? chrome.runtime.id : '').toLowerCase();
    const titleLooksLikeId = rawTitle && runtimeId && rawTitle.toLowerCase().includes(runtimeId);
    const titleText = rawTitle && !titleLooksLikeId
      ? rawTitle
      : `Lumno ${pageLabel}`.trim();
    return {
      siteName: 'Lumno',
      titleText: titleText,
      urlText: `Lumno · ${pageLabel}`.trim()
    };
  }

  // Logs why an icon source was skipped, once per site and reason.
  const logFaviconDecision = FaviconDecisionLog.createFaviconDecisionLogger({ surface: 'newtab' });
  const FAVICON_PROXY_SIZE = 128;
  let pageFaviconUrlResolver: FaviconUrlResolver | null = null;

  function getPageFaviconUrlResolver(): FaviconUrlResolver {
    if (!pageFaviconUrlResolver) {
      pageFaviconUrlResolver = FaviconResolver.createFaviconUrlResolver({
        chromeApi: chrome,
        size: FAVICON_PROXY_SIZE,
        shouldBlockFaviconForHost,
        shouldAvoidDirectFaviconForHost,
        isEnhancedFaviconFetchEnabled: isNewtabEnhancedFaviconFetchEnabled,
        getStrictFaviconReason: getNewtabStrictFaviconReason,
        logFaviconDecision
      });
    }
    return pageFaviconUrlResolver;
  }

  function getExtensionFaviconUrl(pageUrl: string): string {
    const resolver = getPageFaviconUrlResolver();
    const extensionUrl = resolver ? resolver.getExtensionFaviconUrl(pageUrl) : '';
    // Without _favicon (Firefox), the browser's own icons stand in for it.
    return extensionUrl || (typeof getBrowserIconUrl === 'function' ? getBrowserIconUrl(pageUrl) : '');
  }

  function getGstaticFaviconUrl(pageUrl: string): string {
    const resolver = getPageFaviconUrlResolver();
    return resolver ? resolver.getGstaticFaviconUrl(pageUrl) : '';
  }

  function getChromeFaviconUrl(pageUrl: string): string {
    const resolver = getPageFaviconUrlResolver();
    return resolver ? resolver.getChromeFaviconUrl(pageUrl) : '';
  }

  function getBrowserPageFaviconUrl(pageUrl: string): string {
    const resolver = getPageFaviconUrlResolver();
    return resolver ? resolver.getBrowserPageFaviconUrl(pageUrl) : '';
  }

  function getPageFaviconCandidateUrl(pageUrl: string): string {
    const resolver = getPageFaviconUrlResolver();
    return resolver ? resolver.getPageFaviconCandidateUrl(pageUrl) : '';
  }

  function getPageFaviconRenderCandidates(
    pageUrl: Parameters<FaviconUrlResolver['getPageFaviconRenderCandidates']>[0],
    explicitUrl?: Parameters<FaviconUrlResolver['getPageFaviconRenderCandidates']>[1],
    options?: Parameters<FaviconUrlResolver['getPageFaviconRenderCandidates']>[2]
  ): ReturnType<FaviconUrlResolver['getPageFaviconRenderCandidates']> {
    const resolver = getPageFaviconUrlResolver();
    return resolver && typeof resolver.getPageFaviconRenderCandidates === 'function'
      ? resolver.getPageFaviconRenderCandidates(pageUrl, explicitUrl, options)
      : { primaryUrl: '', browserUrl: '' };
  }

  function isLocalNetworkHost(hostname: string): boolean {
    return FaviconHostPolicy.isLocalNetworkHost(hostname);
  }

  function shouldBlockFaviconForHost(hostname: string): boolean {
    return FaviconHostPolicy.shouldBlockFaviconForHost(hostname);
  }

  function shouldAvoidDirectFaviconForHost(hostname: string): boolean {
    return FaviconHostPolicy.shouldAvoidDirectFaviconForHost(hostname);
  }

  // Why icon services are off for a page: 'global-off', or ''.
  function getNewtabStrictFaviconReason(_pageUrl: unknown): '' | 'global-off' {
    if (!settings.get(faviconEnhancedFetchEnabled)) {
      return 'global-off';
    }
    return '';
  }

  function isNewtabEnhancedFaviconFetchEnabled(pageUrl: unknown): boolean {
    return getNewtabStrictFaviconReason(pageUrl) === '';
  }

  function limitSuggestionsForDisplay<T extends SuggestionLike>(list: T[] | null | undefined, options?: { uncapped?: boolean } | null): T[] {
    const config = options && typeof options === 'object' ? options : {};
    if (config.uncapped === true) {
      return list || [];
    }
    return SearchBrandSuggestions.limitSearchSuggestionsForDisplay(list, {
      limit: SEARCH_POLICY.displaySuggestionLimit
    });
  }

  return {
    getPageFaviconUrlResolver,
    logFaviconDecision,
    isEnglishQuery,
    getUrlDisplay,
    isOwnExtensionUrl,
    getOwnExtensionPageDisplay,
    getExtensionFaviconUrl,
    getGstaticFaviconUrl,
    getChromeFaviconUrl,
    getBrowserPageFaviconUrl,
    getPageFaviconCandidateUrl,
    getPageFaviconRenderCandidates,
    isLocalNetworkHost,
    shouldBlockFaviconForHost,
    shouldAvoidDirectFaviconForHost,
    getNewtabStrictFaviconReason,
    isNewtabEnhancedFaviconFetchEnabled,
    limitSuggestionsForDisplay,
  };
}

type UrlPolicy = ReturnType<typeof createUrlPolicy>;

export { createUrlPolicy };
export type { UrlPolicy, UrlPolicyDeps };
