// A local search for the overlay and New Tab: reads the bookmarks the search
// uses, collects one row per page, ranks them, and falls back to other
// keyboard layouts when nothing matched.
import type { BlacklistRule } from '../../domain/blacklist-utils';
import type {
  SearchPolicy,
  SearchQueryContext,
  SearchRankingOptions,
  SearchSelectionStats
} from '../../domain/search/types';
import { isOwnExtensionUrl } from '../browser-urls-service';
import { filterBlacklistedSuggestions, isUrlBlockedBySearchBlacklist, loadSearchBlacklistItems } from './blacklist';
import { getKeyboardLayoutSuggestions } from './keyboard-layout';
import {
  LOCAL_SUGGEST_SOURCE_TIMEOUT_MS,
  callChromeApiWithTimeout,
  ensureLocalSearchSourceCacheListeners,
  getCachedBookmarkItemsOrWarm,
  getCachedBookmarkNodeMap,
  getOpenTabSearchItems
} from './local-sources';
import { loadSearchSelectionStats } from './selection-stats';
import { buildBookmarkPath, buildSearchSuggestionFavicon, buildSuggestionReasons } from './suggestion-rows';
import { SuggestionSet, takeRankedUniqueRows } from './suggestion-set';
import {
  attachSuggestionTitleHighlight,
  buildBackgroundSearchQueryContext,
  getBackgroundSearchPolicy,
  getTitleTextMatcher
} from './text-matching';
import type { OpenTabItem, SearchSuggestionOptions, SourceItem, SuggestionRow } from './types';
import * as FaviconHostPolicy from '../../domain/favicon/host-policy';
import { loadFaviconEnhancedFetchEnabled, loadFaviconRequestBlacklistItems } from '../favicon/request-policy';
import * as SearchBrandSuggestions from '../../domain/search/utils/brand-suggestions';
import * as SearchNavigationMatching from '../../domain/search/utils/navigation-matching';
import * as SearchResultDedup from '../../domain/search/utils/result-dedup';

// The matches of each source for one query.
interface SourceMatches {
  bookmarks: SourceItem[];
  openTabs: Promise<OpenTabItem[]>;
  blacklist: BlacklistRule[];
  selectionStats: SearchSelectionStats;
}

interface SearchRun {
  context: SearchQueryContext;
  policy: Readonly<SearchPolicy>;
  scoreOptions: SearchRankingOptions;
  options: SearchSuggestionOptions;
}

function searchBookmarks(context: SearchQueryContext): Promise<chrome.bookmarks.BookmarkTreeNode[]> {
  return callChromeApiWithTimeout<chrome.bookmarks.BookmarkTreeNode[]>((done) => {
    chrome.bookmarks.search({ query: context.lookupQuery }, done);
  }, [], LOCAL_SUGGEST_SOURCE_TIMEOUT_MS);
}

// Reads every source the search uses and keeps what matches the query. The
// browser's own bookmark search and the cached full list are merged, so a
// title matched by pinyin or initials is found too.
async function readSourceMatches(run: SearchRun): Promise<SourceMatches> {
  const { context, options } = run;
  const none = <T>(): Promise<T[]> => Promise.resolve([]);
  const openTabs = options.includeOpenTabs !== false ? getOpenTabSearchItems() : none<OpenTabItem>();
  const [bookmarks, allBookmarks, blacklist, , , selectionStats] = await Promise.all([
    searchBookmarks(context),
    getCachedBookmarkItemsOrWarm(),
    loadSearchBlacklistItems(),
    loadFaviconRequestBlacklistItems(),
    loadFaviconEnhancedFetchEnabled(),
    loadSearchSelectionStats()
  ]);
  const collect = <T extends SourceItem>(items: readonly T[]): T[] => SearchNavigationMatching.collectSearchMatches(items, context, blacklist, {
    titleMatcher: run.scoreOptions.titleMatcher,
    isUrlBlockedBySearchBlacklist
  });
  const merge = SearchResultDedup.mergeItemsByUrl;
  return {
    bookmarks: collect(merge<SourceItem>([Array.isArray(bookmarks) ? bookmarks : [], collect(allBookmarks)])),
    openTabs,
    blacklist,
    selectionStats
  };
}

async function collectSuggestions(run: SearchRun, matches: SourceMatches): Promise<SuggestionSet> {
  const { context, scoreOptions } = run;
  const set = new SuggestionSet({ context, scoreOptions, selectionStats: matches.selectionStats });
  const nodeMap = matches.bookmarks.length > 0 ? getCachedBookmarkNodeMap() : new Map();
  matches.bookmarks.forEach((bookmark) => {
    if (bookmark && bookmark.url) {
      set.upsert(bookmark, 'bookmark', { path: buildBookmarkPath(bookmark, nodeMap), scoreAdjustment: 4 });
    }
  });
  const openTabMatches = SearchNavigationMatching.collectSearchMatches(await matches.openTabs, context, matches.blacklist, {
    titleMatcher: scoreOptions.titleMatcher,
    isUrlBlockedBySearchBlacklist
  });
  openTabMatches.forEach((item) => set.upsertOpenTab(item));
  const brandDirect = SearchBrandSuggestions.buildSearchBrandDirectSuggestion(set.rows, context, {
    ...scoreOptions,
    buildFavicon: buildSearchSuggestionFavicon,
    buildReasons: (item, sourceType) => buildSuggestionReasons(item, sourceType, context, scoreOptions)
  });
  if (brandDirect) {
    set.putRow({ ...brandDirect });
  }
  return set;
}

async function getSearchSuggestions(query: unknown, options?: SearchSuggestionOptions | null): Promise<SuggestionRow[]> {
  const requestOptions: SearchSuggestionOptions = options && typeof options === 'object' ? options : {};
  ensureLocalSearchSourceCacheListeners();
  const policy = getBackgroundSearchPolicy();
  const context = buildBackgroundSearchQueryContext(query);
  if (!context.queryLower) {
    return [];
  }
  const scoreOptions: SearchRankingOptions = {
    titleMatcher: getTitleTextMatcher() || undefined,
    isLocalNetworkHost: FaviconHostPolicy.isLocalNetworkHost,
    isOwnExtensionUrl
  };
  const run: SearchRun = { context, policy, scoreOptions, options: requestOptions };
  try {
    const matches = await readSourceMatches(run);
    const set = await collectSuggestions(run, matches);
    let rows = filterBlacklistedSuggestions(takeRankedUniqueRows(set.rows, policy.candidatePoolLimit || 20), matches.blacklist);
    rows = SearchBrandSuggestions.applySearchSuggestionHostDiversity(rows, { context });
    if (rows.length === 0 && requestOptions.keyboardLayoutRetry !== false) {
      return getKeyboardLayoutSuggestions(context, requestOptions, policy, getSearchSuggestions);
    }
    return rows.map((row) => attachSuggestionTitleHighlight(row, context, scoreOptions));
  } catch (error) {
    console.error('Error getting search suggestions:', error);
    return [];
  }
}

export { getSearchSuggestions };
