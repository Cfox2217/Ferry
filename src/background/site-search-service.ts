// Search requests from New Tab and the overlay: interactive site-search
// providers, aggregate search across several engines, the help center index,
// and the search and site-search message handlers.
//
// A module of the service worker; background.ts imports it before its own code
// runs.

import * as SEARCH_RESULT_TABS from './search-result-tabs';
import { getShortcutUrl, loadShortcutRules } from './worker-context';
import { buildDefaultSearchUrl, getDirectNavigationUrl } from './search/default-engine';
import { clearPendingSearch, markPendingSearchTab, pendingSearchTabId } from './search/pending-search';
import { getSearchSuggestions } from './search/pipeline';
import { openSearchResultTab } from './browser-urls-service';
import type { CreatedTabCallback } from './open-tab';
import type { SiteSearchProvider } from '../domain/search/types';
import type { OpenDisposition } from '../domain/messages';
import type { HandlersFor } from './message-router';

type SearchAction =
  | 'searchOrNavigate'
  | 'getSearchSuggestions'
  | 'getSearchEngineSuggestions'
  | 'recordSearchSuggestionSelection'
  | 'deleteHistoryUrl';

type SiteSearchAction =
  | 'getSiteSearchProviders'
  | 'getHelpCenterSearchResults'
  | 'runSiteSearchProviderQuery'
  | 'runAggregateSearchQuery';

const PROVIDER_STRING_FIELDS = ['id', 'name', 'template', 'action', 'submitStrategy', 'category', 'builtinKey', 'icon', 'iconUrl'] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object';
}


function readDisposition(value: unknown): OpenDisposition | undefined {
  return value === 'currentTab' || value === 'newTab' || value === 'backgroundTab' || value === 'splitTab' ? value : undefined;
}

// A provider a page asks to run, with only the string fields running it reads.
export function readSiteSearchProvider(value: unknown): SiteSearchProvider | null {
  if (!isRecord(value)) {
    return null;
  }
  const provider: SiteSearchProvider = { key: typeof value.key === 'string' ? value.key : '' };
  PROVIDER_STRING_FIELDS.forEach((field) => {
    const fieldValue = value[field];
    if (typeof fieldValue === 'string') {
      provider[field] = fieldValue;
    }
  });
  return provider;
}

// Loads the query's shortcut, address or search in the tab it came from.
function searchOrNavigateInTab(
  sourceTab: chrome.tabs.Tab,
  tabId: number,
  query: string,
  forceSearch: boolean,
  sendResponse: (reply: { ok: boolean; url: string }) => void
): void {
  loadShortcutRules().then((rules) => {
    const targetUrl = getShortcutUrl(query, rules) || (!forceSearch ? getDirectNavigationUrl(query) : '');
    if (targetUrl) {
      chrome.tabs.update(tabId, { url: targetUrl }, () => {
        sendResponse({ ok: !(chrome.runtime && chrome.runtime.lastError), url: targetUrl });
      });
      return;
    }
    const fallbackUrl = buildDefaultSearchUrl(query);
    // The results page this search loads tells which engine is the default.
    markPendingSearchTab(tabId, sourceTab);
    SEARCH_RESULT_TABS.searchInTab(chrome, {
      query,
      tabId,
      fallbackUrl,
      onFallback() {
        if (pendingSearchTabId === tabId) {
          clearPendingSearch();
        }
      }
    }, (result) => {
      sendResponse({ ...result, url: fallbackUrl });
    });
  });
}

// Search, suggestions and history.
export const SEARCH_MESSAGE_HANDLERS: HandlersFor<SearchAction> = Object.freeze({
  searchOrNavigate(request, sender, sendResponse) {
    const query = request.query ? String(request.query) : '';
    const forceSearch = Boolean(request.forceSearch);
    const openInBackgroundTab = request.disposition === 'backgroundTab';
    const sourceTab = sender && sender.tab ? sender.tab : null;
    // The overlay set to open results in its own tab: the query's shortcut,
    // address or search loads there instead of in a new tab.
    if (request.disposition === 'currentTab' && sourceTab && typeof sourceTab.id === 'number') {
      searchOrNavigateInTab(sourceTab, sourceTab.id, query, forceSearch, sendResponse);
      return true;
    }
    loadShortcutRules().then((rules) => {
      const createResolvedTab = (url: string, callback: CreatedTabCallback): void => {
        openSearchResultTab(url, readDisposition(request.disposition), sourceTab, callback);
      };
      const shortcutUrl = getShortcutUrl(query, rules);
      if (shortcutUrl) {
        createResolvedTab(shortcutUrl, () => {
          sendResponse({ ok: true, url: shortcutUrl });
        });
        return;
      }
      const directUrl = !forceSearch ? getDirectNavigationUrl(query) : '';
      if (directUrl) {
        createResolvedTab(directUrl, () => {
          sendResponse({ ok: true, url: directUrl });
        });
      } else {
        // It's a search query - use browser default search engine
        const fallbackUrl = buildDefaultSearchUrl(query);
        // Preserve the original browser search path unless the search opens
        // in the background.
        if (!openInBackgroundTab) {
          if (chrome && chrome.search && typeof chrome.search.query === 'function') {
            markPendingSearchTab(null, sourceTab);
            try {
              chrome.search.query({ text: query, disposition: 'NEW_TAB' }, () => {
                if (chrome.runtime && chrome.runtime.lastError) {
                  clearPendingSearch();
                  createResolvedTab(fallbackUrl, () => {
                    sendResponse({ ok: true, url: fallbackUrl });
                  });
                  return;
                }
                sendResponse({ ok: true, url: fallbackUrl });
              });
              return;
            } catch (_error) {
              clearPendingSearch();
            }
          }
          createResolvedTab(fallbackUrl, () => {
            sendResponse({ ok: true, url: fallbackUrl });
          });
          return;
        }
        if (chrome && chrome.search && typeof chrome.search.query === 'function') {
          createResolvedTab('about:blank', (tab, info) => {
            if (!tab || typeof tab.id !== 'number' || !info || !info.ok) {
              sendResponse({ ok: false, reason: (info && info.reason) || 'tab-create-failed' });
              return;
            }
            markPendingSearchTab(tab.id, sourceTab);
            SEARCH_RESULT_TABS.searchInTab(chrome, {
              query,
              tabId: tab.id,
              fallbackUrl,
              onFallback() {
                if (pendingSearchTabId === tab.id) {
                  clearPendingSearch();
                }
              }
            }, (result) => {
              sendResponse({ ...result, url: fallbackUrl });
            });
          });
          return;
        }
        createResolvedTab(fallbackUrl, () => {
          sendResponse({ ok: true, url: fallbackUrl });
        });
      }
    });
    return true;
  },
  getSearchSuggestions(request, _sender, sendResponse) {
    const query = request.query;
    getSearchSuggestions(query, {
      sourceTypes: request.sourceTypes,
      includeOpenTabs: request.includeOpenTabs
    }).then((suggestions) => {
      sendResponse({ suggestions: suggestions });
    }).catch(() => {
      sendResponse({ suggestions: [] });
    });
    return true; // Keep the message channel open for async response
  },
  getSearchEngineSuggestions(_request, _sender, sendResponse) {
    sendResponse({ suggestions: [], aborted: false, hasRemoteSuggestions: false });
    return false;
  },
  recordSearchSuggestionSelection(_request, _sender, sendResponse) {
    sendResponse({ ok: true });
    return false;
  },
  deleteHistoryUrl(_request, _sender, sendResponse) {
    sendResponse({ ok: true });
    return false;
  }
});

// Site search, help center and aggregate search.
export const SITE_SEARCH_MESSAGE_HANDLERS: HandlersFor<SiteSearchAction> = Object.freeze({
  getSiteSearchProviders(_request, _sender, sendResponse) {
    sendResponse({ items: [] });
    return false;
  },
  getHelpCenterSearchResults(_request, _sender, sendResponse) {
    sendResponse({ items: [] });
    return false;
  },
  runSiteSearchProviderQuery(_request, _sender, sendResponse) {
    sendResponse({ ok: false, reason: 'not-supported' });
    return false;
  },
  runAggregateSearchQuery(_request, _sender, sendResponse) {
    sendResponse({ ok: false, reason: 'not-supported' });
    return false;
  }
});
