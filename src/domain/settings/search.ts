// Search: result order, sources, limits and tabs, the default engine,
// blocklists, and what search remembers.
import { defineSetting } from './define';
import { custom, flag, opaque } from './schema';

// Whether search engine suggestions or matching pages come first.
type SearchResultPriority = 'search' | 'autocomplete';

// Where a result opened in a new tab goes.
type SearchResultTabPosition = 'afterCurrent' | 'beforeCurrent' | 'end';

const searchResultPriority = defineSetting({
  key: '_x_extension_search_result_priority_2026_unique_',
  area: 'preferences',
  sync: 'browser',
  schema: custom((value): SearchResultPriority => (value === 'search' ? 'search' : 'autocomplete'))
});


const searchResultDisplayLimit = defineSetting({
  key: '_x_extension_search_result_display_limit_2026_unique_',
  area: 'preferences',
  sync: 'browser',
  schema: custom((value) => {
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed >= 5 && parsed <= 10 ? parsed : 10;
  })
});


const searchFuzzyPinyinEnabled = defineSetting({
  key: '_x_extension_search_fuzzy_pinyin_enabled_2026_unique_',
  area: 'preferences',
  sync: 'browser',
  schema: flag(false)
});

const numberShortcutInstantEnabled = defineSetting({
  key: '_x_extension_number_shortcut_instant_enabled_2026_unique_',
  area: 'preferences',
  sync: 'browser',
  schema: flag(false)
});

const macosCtrlSuggestionNavigationEnabled = defineSetting({
  key: '_x_extension_macos_ctrl_suggestion_navigation_enabled_2026_unique_',
  area: 'preferences',
  sync: 'browser',
  schema: flag(false)
});

// The default search engine's id; the engines belong to domain/search.
const defaultSearchEngine = defineSetting({
  key: '_x_extension_default_search_engine_2024_unique_',
  area: 'preferences',
  sync: 'browser',
  schema: opaque()
});

// Sites left out of results, and sites whose icons are never requested; the
// rules belong to domain/blacklist-utils.ts.
const searchBlacklist = defineSetting({
  key: '_x_extension_search_blacklist_2026_unique_',
  area: 'preferences',
  sync: 'browser',
  schema: opaque()
});

const faviconRequestBlacklist = defineSetting({
  key: '_x_extension_favicon_request_blacklist_2026_unique_',
  area: 'preferences',
  sync: 'browser',
  schema: opaque()
});

const faviconEnhancedFetchEnabled = defineSetting({
  key: '_x_extension_favicon_enhanced_fetch_enabled_2026_unique_',
  area: 'preferences',
  sync: 'browser',
  schema: flag(true)
});

// What was typed into the search box, for the arrow keys to bring back.
const searchInputHistory = defineSetting({
  key: '_x_extension_search_input_history_2026_unique_',
  area: 'device',
  schema: opaque()
});

// How often each result was chosen for a query, for ranking.
const searchSelectionStats = defineSetting({
  key: '_x_extension_search_selection_stats_2026_unique_',
  area: 'device',
  schema: opaque()
});

// Site icons the worker resolved: their URLs, their image data, and the
// theme colors read from them.
const faviconUrlCache = defineSetting({
  key: '_x_extension_favicon_url_cache_2024_unique_',
  area: 'cache',
  schema: opaque()
});

const faviconDataCache = defineSetting({
  key: '_x_extension_favicon_data_cache_2024_unique_',
  area: 'cache',
  schema: opaque()
});

const siteThemeCache = defineSetting({
  key: '_x_extension_site_theme_cache_2026_unique_',
  area: 'cache',
  schema: opaque()
});

// Hosts whose icons changed since the last visit and need fetching again.
const faviconVisitDirty = defineSetting({
  key: '_x_extension_favicon_visit_dirty_2026_unique_',
  area: 'cache',
  schema: opaque()
});

// Shows each tab's ranking score in the results (a developer aid).
const tabRankScoreDebug = defineSetting({
  key: '_x_extension_tab_rank_score_debug_2026_unique_',
  area: 'preferences',
  schema: flag(false)
});

export {
  defaultSearchEngine,
  faviconDataCache,
  faviconEnhancedFetchEnabled,
  faviconRequestBlacklist,
  faviconUrlCache,
  faviconVisitDirty,
  macosCtrlSuggestionNavigationEnabled,
  numberShortcutInstantEnabled,
  searchBlacklist,
  searchFuzzyPinyinEnabled,
  searchInputHistory,
  searchResultDisplayLimit,
  searchResultPriority,
  searchSelectionStats,
  siteThemeCache,
  tabRankScoreDebug
};
export type { SearchResultPriority, SearchResultTabPosition };
