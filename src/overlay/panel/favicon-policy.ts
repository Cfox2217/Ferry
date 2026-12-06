// Which favicons the overlay may fetch: the enhanced fetch switch, local
// network hosts, and the display limit for results.
import * as FaviconHostPolicy from '../../domain/favicon/host-policy';
import * as FaviconResolver from '../../domain/favicon/resolver';
import * as FaviconUrlKinds from '../../domain/favicon/url-kinds';
import * as SearchDirectNavigation from '../../domain/search/utils/direct-navigation';
import type { FaviconUrlResolver } from '../../domain/favicon/resolver';
import type { FaviconDecisionLogger } from '../../domain/favicon/types';
import type { SuggestionLike } from '../../domain/search/types';
import * as SearchBrandSuggestions from '../../domain/search/utils/brand-suggestions';
import { faviconEnhancedFetchEnabled, searchResultDisplayLimit } from '../../domain/settings/search';
import type { OverlaySettings } from '../overlay-settings';
import * as SETTINGS from '../../domain/settings';

interface FaviconPolicyDeps {
  logOverlayFaviconDecision: FaviconDecisionLogger;
  settings: Pick<OverlaySettings, 'get'>;
}

function createFaviconPolicy(deps: FaviconPolicyDeps) {
  const {
    settings,
    logOverlayFaviconDecision
  } = deps;

  // Why icon services are off for a page: 'global-off', or ''.
  function getOverlayStrictFaviconReason(_pageUrl: string): string {
    if (!settings.get(faviconEnhancedFetchEnabled)) {
      return 'global-off';
    }
    return '';
  }

  function isOverlayEnhancedFaviconFetchEnabled(pageUrl: string): boolean {
    return getOverlayStrictFaviconReason(pageUrl) === '';
  }

  function normalizeSearchResultDisplayLimit(value: unknown): number {
    return SETTINGS.searchResultDisplayLimit.parse(value);
  }

  // The rows the user's display limit allows; uncapped keeps them all.
  function limitOverlaySuggestionsForDisplay<T extends SuggestionLike>(list: T[] | null, options?: { uncapped?: boolean } | null): T[] {
    const config = options && typeof options === 'object' ? options : {};
    if (config.uncapped === true) {
      return Array.isArray(list) ? list : [];
    }
    return SearchBrandSuggestions.limitSearchSuggestionsForDisplay(list, {
      limit: settings.get(searchResultDisplayLimit)
    });
  }

  function isLocalNetworkHost(hostname: string): boolean {
    return FaviconHostPolicy.isLocalNetworkHost(hostname);
  }

  function shouldBlockFaviconForHost(hostname: string): boolean {
    return FaviconHostPolicy.shouldBlockFaviconForHost(hostname);
  }

  function shouldBlockOverlayFaviconForHost(hostname: string): boolean {
    return shouldBlockFaviconForHost(hostname);
  }

  let overlayFaviconUrlResolver: FaviconUrlResolver | null = null;

  function getOverlayFaviconUrlResolver(): FaviconUrlResolver {
    if (!overlayFaviconUrlResolver) {
      overlayFaviconUrlResolver = FaviconResolver.createFaviconUrlResolver({
        chromeApi: chrome,
        size: 128,
        shouldBlockFaviconForHost: shouldBlockOverlayFaviconForHost,
        shouldAvoidDirectFaviconForHost: FaviconHostPolicy.shouldAvoidDirectFaviconForHost,
        isEnhancedFaviconFetchEnabled: isOverlayEnhancedFaviconFetchEnabled,
        getStrictFaviconReason: getOverlayStrictFaviconReason,
        logFaviconDecision: logOverlayFaviconDecision,
        isBlockedLocalFaviconUrl: FaviconHostPolicy.isBlockedLocalFaviconUrl
      });
    }
    return overlayFaviconUrlResolver;
  }

  function isBlockedOverlayFaviconUrl(url: string): boolean {
    const resolver = getOverlayFaviconUrlResolver();
    return resolver ? resolver.isBlockedFaviconUrl(url) : false;
  }

  // Whether typed text addresses a host on the local network.
  function isLocalNetworkInput(input: string): boolean {
    const raw = String(input || '').trim().toLowerCase();
    if (!raw) {
      return false;
    }
    const withoutScheme = raw.replace(/^[a-z][a-z0-9+.-]*:\/\//, '');
    const authority = withoutScheme.split(/[/?#]/)[0] || '';
    const host = authority.includes('@') ? authority.split('@').pop() : authority;
    const normalizedHost = (() => {
      const value = String(host || '').trim().toLowerCase();
      if (!value) {
        return '';
      }
      if (value.startsWith('[')) {
        const endBracket = value.indexOf(']');
        if (endBracket > 1) {
          return value.slice(1, endBracket);
        }
      }
      return value.replace(/^\[|\]$/g, '').split(':')[0];
    })();
    if (!normalizedHost) {
      return false;
    }
    return isLocalNetworkHost(normalizedHost);
  }

  // Where a page's icon can come from, through the resolver.

  function getExtensionFaviconUrl(pageUrl: string): string {
    const resolver = getOverlayFaviconUrlResolver();
    return resolver ? resolver.getExtensionFaviconUrl(pageUrl) : '';
  }

  function getGstaticFaviconUrl(pageUrl: string): string {
    const resolver = getOverlayFaviconUrlResolver();
    return resolver
      ? resolver.getSafeFaviconCandidateUrl(resolver.getGstaticFaviconUrl(pageUrl))
      : '';
  }

  function getChromeFaviconUrl(pageUrl: string): string {
    const resolver = getOverlayFaviconUrlResolver();
    return resolver ? resolver.getChromeFaviconUrl(pageUrl) : '';
  }

  function getPageFaviconCandidateUrl(pageUrl: string): string {
    const resolver = getOverlayFaviconUrlResolver();
    return resolver ? resolver.getPageFaviconCandidateUrl(pageUrl) : '';
  }

  function getHostFromUrl(url: string): string {
    if (!url) {
      return '';
    }
    try {
      return SearchDirectNavigation.normalizeHostIdentity(new URL(url).hostname);
    } catch (_error) {
      return '';
    }
  }

  function isFaviconProxyUrl(url: string): boolean {
    return FaviconUrlKinds.isFaviconProxyUrl(url);
  }

  function isChromeMonogramFaviconUrl(url: string): boolean {
    return FaviconUrlKinds.isChromeMonogramFaviconUrl(url);
  }

  return {
    getExtensionFaviconUrl,
    getGstaticFaviconUrl,
    getChromeFaviconUrl,
    getPageFaviconCandidateUrl,
    getHostFromUrl,
    isFaviconProxyUrl,
    isChromeMonogramFaviconUrl,
    getOverlayStrictFaviconReason,
    isOverlayEnhancedFaviconFetchEnabled,
    normalizeSearchResultDisplayLimit,
    limitOverlaySuggestionsForDisplay,
    isLocalNetworkHost,
    shouldBlockOverlayFaviconForHost,
    getOverlayFaviconUrlResolver,
    isBlockedOverlayFaviconUrl,
    isLocalNetworkInput
  };
}

export { createFaviconPolicy };
export type { FaviconPolicyDeps };
