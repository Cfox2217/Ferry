// Search: sources, the default engine, and what search remembers.
import { defineSetting } from './define';
import { flag, opaque } from './schema';

// Where a result opened in a new tab goes.
type SearchResultTabPosition = 'afterCurrent' | 'beforeCurrent' | 'end';

const searchFuzzyPinyinEnabled = defineSetting({
  key: '_x_extension_search_fuzzy_pinyin_enabled_2026_unique_',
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

export {
  defaultSearchEngine,
  faviconDataCache,
  faviconEnhancedFetchEnabled,
  faviconUrlCache,
  faviconVisitDirty,
  searchFuzzyPinyinEnabled,
  searchInputHistory,
  siteThemeCache
};
export type { SearchResultTabPosition };
