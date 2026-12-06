// Keys older versions stored and this one no longer uses. They are listed
// so they stay documented and the migrations can still remove them.

// The UI language's messages, which versions before 0.9.50 cached in
// storage.
const LANGUAGE_MESSAGES_KEY = '_x_extension_language_messages_2024_unique_';

// The AI search settings, removed with the feature.
const REMOVED_AI_SYNC_KEYS: readonly string[] = Object.freeze([
  '_x_extension_ai_search_mode_2026_unique_',
  '_x_extension_ai_provider_2026_unique_',
  '_x_extension_ai_entitlement_cache_2026_unique_'
]);
const REMOVED_AI_LOCAL_KEYS: readonly string[] = Object.freeze([
  '_x_extension_ai_api_key_2026_unique_'
]);

// Site search icon caches the canonical cache replaced.
const LEGACY_SITE_SEARCH_ICON_KEYS: readonly string[] = Object.freeze([
  '_x_extension_site_search_icon_cache_2026_unique_',
  '_x_extension_site_search_icon_cache_retina_2026_unique_'
]);

// The New Tab material theme, which held the page light or dark under a glass
// material. The New Tab theme and the glass adaptive switch replaced it.
const NEWTAB_GLASS_THEME_KEY = '_x_extension_newtab_glass_theme_2026_unique_';

// The recent sites feature, removed with its section: its list mode and row
// count, the pinned and hidden sites, and episode progress tracking.
const REMOVED_RECENT_SITES_KEYS: readonly string[] = Object.freeze([
  '_x_extension_recent_mode_2024_unique_',
  '_x_extension_recent_count_2024_unique_',
  '_x_extension_newtab_pinned_recent_sites_2026_unique_',
  '_x_extension_newtab_hidden_recent_sites_2026_unique_',
  '_x_extension_newtab_progress_history_2026_unique_',
  '_x_extension_progress_tracking_enabled_2026_unique_'
]);

// The online wallpapers, removed with their sources: the picks kept apart
// from the shared wallpaper key, the synced link wallpapers, the photo a
// daily slot picked for the day, and the categories left out of the random
// mix.
const REMOVED_ONLINE_WALLPAPER_KEYS: readonly string[] = Object.freeze([
  '_x_extension_newtab_online_wallpaper_2026_unique_',
  '_x_extension_newtab_link_wallpapers_2026_unique_',
  '_x_extension_newtab_daily_wallpaper_picks_2026_unique_',
  '_x_extension_newtab_curated_mix_excluded_2026_unique_'
]);

// Site search, aggregate search and the search source order: the custom
// and disabled site searches, the local source types (search reads
// bookmarks only now), the aggregate search definitions and their
// auto-group switch, the scope panel's order record, and the site search
// icon cache.
const REMOVED_SITE_SEARCH_KEYS: readonly string[] = Object.freeze([
  '_x_extension_site_search_custom_2024_unique_',
  '_x_extension_site_search_disabled_2024_unique_',
  '_x_extension_search_result_source_types_2026_unique_',
  '_x_extension_aggregate_searches_2026_unique_',
  '_x_extension_aggregate_search_auto_group_enabled_2026_unique_',
  '_x_extension_search_source_order_2026_unique_'
]);

const REMOVED_SITE_SEARCH_CACHE_KEYS: readonly string[] = Object.freeze([
  '_x_extension_site_search_icon_cache_canonical_2026_unique_'
]);

// The Bing wallpapers' caches on this device, kept for the removed online
// wallpapers: the catalog, the day's photo and the chosen photos' credits.
const REMOVED_BING_CACHE_KEYS: readonly string[] = Object.freeze([
  '_x_extension_bing_catalog_cache_2026_unique_',
  '_x_extension_bing_daily_cache_2026_unique_',
  '_x_extension_bing_wallpaper_meta_2026_unique_'
]);

const REMOVED_KEYS: readonly string[] = Object.freeze([
  LANGUAGE_MESSAGES_KEY,
  ...REMOVED_AI_SYNC_KEYS,
  ...REMOVED_AI_LOCAL_KEYS,
  ...LEGACY_SITE_SEARCH_ICON_KEYS,
  NEWTAB_GLASS_THEME_KEY,
  ...REMOVED_RECENT_SITES_KEYS,
  ...REMOVED_ONLINE_WALLPAPER_KEYS,
  ...REMOVED_BING_CACHE_KEYS,
  ...REMOVED_SITE_SEARCH_KEYS,
  ...REMOVED_SITE_SEARCH_CACHE_KEYS
]);

export { LANGUAGE_MESSAGES_KEY, LEGACY_SITE_SEARCH_ICON_KEYS, NEWTAB_GLASS_THEME_KEY, REMOVED_AI_LOCAL_KEYS, REMOVED_AI_SYNC_KEYS, REMOVED_BING_CACHE_KEYS, REMOVED_KEYS, REMOVED_ONLINE_WALLPAPER_KEYS, REMOVED_RECENT_SITES_KEYS, REMOVED_SITE_SEARCH_CACHE_KEYS, REMOVED_SITE_SEARCH_KEYS };
