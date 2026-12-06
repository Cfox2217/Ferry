// Keys older versions stored and this one no longer uses. They are listed
// so they stay documented and the migrations can still remove them.

// The UI language's messages, which versions before 0.9.50 cached in
// storage.
const LANGUAGE_MESSAGES_KEY = '_x_extension_language_messages_2024_unique_';

// The UI language choice, removed with the picker: the interface follows the
// browser's own language.
const LANGUAGE_SETTING_KEY = '_x_extension_language_2024_unique_';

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

// The search and favicon request blacklists, removed with the feature: the
// rules that left sites out of results and kept their icons from loading.
const REMOVED_BLACKLIST_KEYS: readonly string[] = Object.freeze([
  '_x_extension_search_blacklist_2026_unique_',
  '_x_extension_favicon_request_blacklist_2026_unique_'
]);

// The shortcut list the old data model stored: the grouped copy spread over
// three browser sync items and the flat list older versions wrote there, and
// this device's overflow record and folder bindings. The shortcut row is a
// view of one bookmark folder now (shortcutFolderId), so none of it is read.
const REMOVED_SHORTCUT_STORE_SYNC_KEYS: readonly string[] = Object.freeze([
  '_x_extension_newtab_shortcuts_v2_2026_unique_',
  '_x_extension_newtab_shortcuts_v2_chunk_2_2026_unique_',
  '_x_extension_newtab_shortcuts_v2_chunk_3_2026_unique_',
  '_x_extension_newtab_shortcuts_2026_unique_',
  '_x_extension_newtab_shortcuts_chunk_2_2026_unique_',
  '_x_extension_newtab_shortcuts_chunk_3_2026_unique_'
]);
const REMOVED_SHORTCUT_STORE_DEVICE_KEYS: readonly string[] = Object.freeze([
  '_x_extension_newtab_shortcuts_local_overflow_2026_unique_',
  '_x_extension_shortcut_folder_bindings_2026_unique_'
]);

// Icons the reader chose or uploaded, by shortcut: the custom icon editor
// went away and tiles show favicons only.
const REMOVED_SHORTCUT_ICON_KEYS: readonly string[] = Object.freeze([
  '_x_extension_newtab_shortcut_icons_2026_unique_'
]);

// Search order, limits and hotkeys this build removed: the search-first
// result order and its display limit, the number shortcut and the hidden
// macOS Ctrl+N/P navigation and their debug flag, the learned selection
// stats the no-op handler never wrote, the fallback shortcut mirror, the
// zen and presentation page modes, the restricted-page behaviour, and the
// broken frequent order for the overlay's tab list.
const REMOVED_SEARCH_HOTKEY_SYNC_KEYS: readonly string[] = Object.freeze([
  '_x_extension_search_result_priority_2026_unique_',
  '_x_extension_search_result_display_limit_2026_unique_',
  '_x_extension_number_shortcut_instant_enabled_2026_unique_',
  '_x_extension_macos_ctrl_suggestion_navigation_enabled_2026_unique_',
  '_x_extension_fallback_hotkey_2024_unique_',
  '_x_extension_newtab_zen_mode_2026_unique_',
  '_x_extension_newtab_presentation_mode_2026_unique_',
  '_x_extension_restricted_action_2024_unique_',
  '_x_extension_overlay_open_tabs_order_2026_unique_'
]);
const REMOVED_SEARCH_HOTKEY_DEVICE_KEYS: readonly string[] = Object.freeze([
  '_x_extension_search_selection_stats_2026_unique_',
  '_x_extension_tab_rank_score_debug_2026_unique_',
  '_x_extension_restricted_action_auto_browser_setting_done_2026_unique_'
]);

// The Bing wallpapers' caches on this device, kept for the removed online
// wallpapers: the catalog, the day's photo and the chosen photos' credits.
const REMOVED_BING_CACHE_KEYS: readonly string[] = Object.freeze([
  '_x_extension_bing_catalog_cache_2026_unique_',
  '_x_extension_bing_daily_cache_2026_unique_',
  '_x_extension_bing_wallpaper_meta_2026_unique_'
]);

// The motion-effects and simple-mode switches, removed with their Options
// toggles: the page always animates (following the browser's reduced-motion
// preference) and suggestion rows always draw their usual style.
const REMOVED_APPEARANCE_KEYS: readonly string[] = Object.freeze([
  '_x_extension_motion_effects_enabled_2026_unique_',
  '_x_extension_simple_mode_enabled_2026_unique_'
]);

// Low-frequency New Tab layout choices, baked in: the content width is
// always wide, the appearance button always shows, and bookmark folder tiles
// always draw their folder icons.
const REMOVED_NEWTAB_LAYOUT_KEYS: readonly string[] = Object.freeze([
  '_x_extension_newtab_width_mode_2026_unique_',
  '_x_extension_newtab_appearance_button_visible_2026_unique_',
  '_x_extension_bookmark_folder_icons_visible_2026_unique_'
]);

// The clock's fine-tuning, replaced by each face's own defaults: the stored
// weight, opacity and ink.
const REMOVED_NEWTAB_CLOCK_LOOK_KEYS: readonly string[] = Object.freeze([
  '_x_extension_newtab_time_font_weight_2026_unique_',
  '_x_extension_newtab_time_opacity_2026_unique_',
  '_x_extension_newtab_time_ink_2026_unique_'
]);

// The overlay's low-frequency choices, baked in: the panel follows its size
// preset, enters elastically, and adapts to each page's colors.
const REMOVED_OVERLAY_TUNING_KEYS: readonly string[] = Object.freeze([
  '_x_extension_overlay_width_2026_unique_',
  '_x_extension_overlay_enter_animation_2026_unique_',
  '_x_extension_overlay_page_theme_adaptation_enabled_2026_unique_'
]);

// The overlay's local font choice, removed with the picker: the extension
// now draws all its text in the system font. The keys were device-local.
const REMOVED_OVERLAY_FONT_KEYS: readonly string[] = Object.freeze([
  '_x_extension_overlay_font_family_2026_unique_',
  '_x_extension_overlay_font_fallback_2026_unique_',
  '_x_extension_overlay_font_labels_2026_unique_'
]);

// The New Tab favicon choice, removed with the icon picker: the tab icon is
// the extension's own default icon.
const REMOVED_NEWTAB_FAVICON_KEYS: readonly string[] = Object.freeze([
  '_x_extension_newtab_favicon_2026_unique_'
]);

// The wallpaper filter engine, removed with its panel controls: the New Tab
// wallpaper is always shown as it is.
const REMOVED_NEWTAB_WALLPAPER_EFFECT_KEYS: readonly string[] = Object.freeze([
  '_x_extension_newtab_wallpaper_effect_2026_unique_'
]);

// The bookmark bar's view modes, layout and material, removed with the
// top bookmarks bar: the section always shows the bar's root folder as the
// multi-level list view. The four material keys were also released, so the
// migrations clear them from browser sync and this device.
const REMOVED_BOOKMARK_BAR_KEYS: readonly string[] = Object.freeze([
  '_x_extension_bookmark_view_mode_2026_unique_',
  '_x_extension_bookmark_topbar_layout_2026_unique_',
  '_x_extension_bookmark_topbar_surface_mode_2026_unique_',
  '_x_extension_bookmark_topbar_surface_color_light_2026_unique_',
  '_x_extension_bookmark_topbar_surface_color_dark_2026_unique_',
  '_x_extension_bookmark_topbar_surface_color_2026_unique_'
]);
const REMOVED_BOOKMARK_BAR_SURFACE_KEYS: readonly string[] = REMOVED_BOOKMARK_BAR_KEYS.slice(2);

// The release-page marker, removed with the Options version badge's link.
const REMOVED_RELEASE_PAGE_KEYS: readonly string[] = Object.freeze([
  '_x_lumno_release_page_opened_2026_unique_'
]);

const REMOVED_KEYS: readonly string[] = Object.freeze([
  LANGUAGE_MESSAGES_KEY,
  LANGUAGE_SETTING_KEY,
  ...REMOVED_AI_SYNC_KEYS,
  ...REMOVED_AI_LOCAL_KEYS,
  ...LEGACY_SITE_SEARCH_ICON_KEYS,
  NEWTAB_GLASS_THEME_KEY,
  ...REMOVED_RECENT_SITES_KEYS,
  ...REMOVED_ONLINE_WALLPAPER_KEYS,
  ...REMOVED_BING_CACHE_KEYS,
  ...REMOVED_SITE_SEARCH_KEYS,
  ...REMOVED_SITE_SEARCH_CACHE_KEYS,
  ...REMOVED_BLACKLIST_KEYS,
  ...REMOVED_SHORTCUT_STORE_SYNC_KEYS,
  ...REMOVED_SHORTCUT_STORE_DEVICE_KEYS,
  ...REMOVED_SHORTCUT_ICON_KEYS,
  ...REMOVED_SEARCH_HOTKEY_SYNC_KEYS,
  ...REMOVED_SEARCH_HOTKEY_DEVICE_KEYS,
  ...REMOVED_APPEARANCE_KEYS,
  ...REMOVED_NEWTAB_LAYOUT_KEYS,
  ...REMOVED_NEWTAB_CLOCK_LOOK_KEYS,
  ...REMOVED_OVERLAY_TUNING_KEYS,
  ...REMOVED_OVERLAY_FONT_KEYS,
  ...REMOVED_NEWTAB_FAVICON_KEYS,
  ...REMOVED_NEWTAB_WALLPAPER_EFFECT_KEYS,
  ...REMOVED_BOOKMARK_BAR_KEYS,
  ...REMOVED_RELEASE_PAGE_KEYS
]);

export { LANGUAGE_MESSAGES_KEY, LANGUAGE_SETTING_KEY, LEGACY_SITE_SEARCH_ICON_KEYS, NEWTAB_GLASS_THEME_KEY, REMOVED_AI_LOCAL_KEYS, REMOVED_AI_SYNC_KEYS, REMOVED_APPEARANCE_KEYS, REMOVED_BLACKLIST_KEYS, REMOVED_BING_CACHE_KEYS, REMOVED_BOOKMARK_BAR_KEYS, REMOVED_BOOKMARK_BAR_SURFACE_KEYS, REMOVED_KEYS, REMOVED_NEWTAB_CLOCK_LOOK_KEYS, REMOVED_NEWTAB_FAVICON_KEYS, REMOVED_NEWTAB_LAYOUT_KEYS, REMOVED_NEWTAB_WALLPAPER_EFFECT_KEYS, REMOVED_ONLINE_WALLPAPER_KEYS, REMOVED_OVERLAY_FONT_KEYS, REMOVED_OVERLAY_TUNING_KEYS, REMOVED_RECENT_SITES_KEYS, REMOVED_RELEASE_PAGE_KEYS, REMOVED_SEARCH_HOTKEY_DEVICE_KEYS, REMOVED_SEARCH_HOTKEY_SYNC_KEYS, REMOVED_SHORTCUT_ICON_KEYS, REMOVED_SHORTCUT_STORE_DEVICE_KEYS, REMOVED_SHORTCUT_STORE_SYNC_KEYS, REMOVED_SITE_SEARCH_CACHE_KEYS, REMOVED_SITE_SEARCH_KEYS };
