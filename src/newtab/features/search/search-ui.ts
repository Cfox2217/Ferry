// The search box and what drives it: typing, composition and history, the
// suggestions and their navigation, Enter, Tab and the mode controller,
// the notices and hints shown with the box, the box's controls, and the
// search settings it follows.
import * as LumnoImeKeyGuard from '../../../domain/search/ime-key-guard';
import * as SEARCH_INPUT_HISTORY from '../../../domain/search/search-input-history';
import * as NEWTAB_INPUT_FOCUS from '../../input-focus';
import * as NEWTAB_SEARCH_BOX_CONTROLS from '../../search/search-box-controls';
import * as NEWTAB_SEARCH_BOX from '../../search/search-box';
import { createSearchFocusPress } from '../../search/focus-press';
import * as NEWTAB_SEARCH_INPUT_COMPOSITION from '../../search/search-input-composition';
import * as NEWTAB_FOCUS_RESUME from '../../focus-resume';
import * as NEWTAB_SEARCH_MODE_CONTROLLER from '../../search/search-mode-controller';
import * as NEWTAB_SEARCH_NAVIGATION from '../../search/search-navigation';
import * as NEWTAB_SEARCH_SETTINGS_SYNC from '../../search/search-settings-sync';
import * as NEWTAB_SUGGESTIONS_CONTROLLER from '../../search/suggestions-controller';
import { defaultAccentColor } from '../../../shared/favicon/favicon-theme';
import { getBrandAccentForUrl } from '../../../domain/favicon/brand-accents';
import { parseCssColor, rgbToCss } from '../../../domain/color';
import type { SuggestionElement } from '../../../shared/react/search/suggestion-list/types';
import { createSearchInput } from '../../../shared/react/search-input';
import { createSettingPort } from '../../../platform/settings-store';
import * as SearchSettings from '../../../domain/settings/search';
import { SearchTabKey } from '../../../shared/search-panel/tab-key';
import { createSearchSubmit } from '../../search/search-submit';
import type { PageContext } from '../../app/context';
import type { ServicesPart } from '../shell/services';
import type { BookmarkStorePart } from '../stores/bookmark-store';
import type { ShortcutStorePart } from '../stores/shortcut-store';
import type { NavigationPart } from '../shell/navigation';
import type { BookmarkMenusPart } from '../menus/bookmark-menus';
import type { ShortcutMenusPart } from '../menus/shortcut-menus';
import type { SearchCorePart } from '../sources/search-core';
import type { ThemePart } from '../appearance/theme';
import type { LayoutPart } from '../appearance/layout';
import type { WallpaperPart } from '../appearance/wallpaper';
import type { SectionViewsPart } from '../sections/section-views';

interface SearchUiPartDeps {
  shell: ServicesPart;
  bookmarkStore: BookmarkStorePart;
  shortcutStore: ShortcutStorePart;
  navigation: NavigationPart;
  bookmarkMenus: BookmarkMenusPart;
  shortcutMenus: ShortcutMenusPart;
  searchCore: SearchCorePart;
  theme: ThemePart;
  layout: LayoutPart;
  wallpaper: WallpaperPart;
  sectionViews: SectionViewsPart;
}

function createSearchUiPart(ctx: PageContext, deps: SearchUiPartDeps) {
  const { formatMessage, locale, root, settings, t } = ctx;
  const searchLayer = ctx.structure.searchLayer;
  const suggestionsContainer = ctx.structure.suggestions.container;
  const {
    bindCursorTooltip,
    bindSearchInputCursorTooltip,
    bookmarkCursorTooltipController,
    copySearchResultUrl,
    getBrowserPageFaviconUrl,
    getChromeFaviconUrl,
    getPageFaviconCandidateUrl,
    getPageFaviconRenderCandidates,
    getUrlDisplay,
    hideSearchInputCursorTooltip,
    hideToast,
    hideTopActionTooltip,
    isLocalNetworkHost,
    limitSuggestionsForDisplay,
    sanitizeDisplayText,
    searchBox,
    shouldBlockFaviconForHost,
    showToast,
    showTopActionTooltip
  } = deps.shell;
  const {
    getOpenDisposition,
    navigateToQuery,
    searchEngine
  } = deps.navigation;
  const { isFolderColorPickerOpen } = deps.bookmarkMenus;
  const {
    applyMarkVariables,
    applyThemeVariables,
    buildThemeFromAccent,
    defaultTheme,
    getHostFromUrl,
    getHoverColors,
    getImmediateThemeForSuggestion,
    getNeutralHoverActionColors,
    getThemeForMode,
    getThemeForSuggestion,
    getThemeHostForSuggestion,
    isNewtabDarkMode,
    modeActions,
    modeMenu,
    openTabs,
    resultActivation,
    searchAutocomplete,
    searchMatching,
    searchMode,
    searchQuery,
    searchResults,
    shouldUseUrlFallbackThemeForSuggestion,
    suggestionInputPreview,
    suggestionModifiers,
    suggestionSource,
    urlHighlightTheme
  } = deps.searchCore;
  const {
    applyFallbackIcon,
    applyFaviconOpticalAlignment,
    applyFaviconOpticalShift,
    attachFaviconWithFallbacks,
    preloadIcon,
    refreshThemeAwareFavicons,
    setFaviconSrcWithAnimation,
    warmIconCache
  } = deps.theme;
  const {
    initialNewtabInputAutoFocusReadyTask,
    setSuggestionsVisible,
    syncSearchModeMenuResultOffset
  } = deps.layout;
  const { finishNewtabEntryAnimation, wallpaperRuntime } = deps.wallpaper;
  const {
    scheduleBookmarkReloadIfVisible
  } = deps.sectionViews;

  const suggestionItems: SuggestionElement[] = [];
  const imeKeyGuard = LumnoImeKeyGuard.createImeKeyGuard();
  const searchInputHistoryController =
    SEARCH_INPUT_HISTORY.createSearchInputHistoryController({
      storage: createSettingPort(settings, SearchSettings.searchInputHistory)
    });
  function isImeCompositionEvent(event: KeyboardEvent): boolean {
    return imeKeyGuard.shouldIgnoreKeydown(event);
  }

  const tabKey = new SearchTabKey({
    query: searchQuery,
    mode: searchMode,
    autocomplete: searchAutocomplete,
    matching: searchMatching,
    actions: modeActions,
    modeMenu,
    preview: suggestionInputPreview,
    surface: {
      getInput: () => (searchBox.inputParts ? searchBox.inputParts.input : null),
      getModeController: () => searchBox.modeController,
      getSelectedRow: () => (searchResults.selectedIndex >= 0 ? searchResults.rows[searchResults.selectedIndex] || null : null)
    }
  });

  const { getNextSuggestionIndex } = NEWTAB_SEARCH_NAVIGATION;
  const {
    quickNavigation,
    getDirectUrlSuggestion,
    getMatchedOpenTabIdForSuggestion,
    shouldSwitchMatchedTabSuggestion,
    refreshTabsForSearchContext
  } = NEWTAB_SEARCH_NAVIGATION.createSearchNavigation({
    openTabs,
    searchBox,
    settings,
    formatMessage,
    getPageFaviconCandidateUrl
  });

  const {
    getAutoHighlightIndex,
    activateRenderedSuggestion,
    scrollSelectedSuggestionIntoView,
    refreshTabsIfIdle,
    clearSearchSuggestions,
    dismissSearchSuggestionsFromBackground,
    restoreDismissedSearchSuggestions,
    forgetSuggestionsDismissal,
    renderSuggestions,
    renderPendingSuggestions,
    showSuggestionSnapshot,
    directNavigationSettleController,
    requestSuggestions
  } = NEWTAB_SUGGESTIONS_CONTROLLER.createSuggestionsController({
    openTabs,
    searchBox,
    suggestionSource,
    modeActions,
    searchMatching,
    locale,
    searchResults,
    searchMode,
    searchAutocomplete,
    searchQuery,
    settings,
    searchEngine,
    getPageFaviconCandidateUrl,
    shouldSwitchMatchedTabSuggestion,
    resultActivation,
    navigateToQuery,
    suggestionsContainer,
    suggestionItems,
    refreshTabsForSearchContext,
    getDirectUrlSuggestion,
    quickNavigation,
    formatMessage,
    getMatchedOpenTabIdForSuggestion,
    getUrlDisplay,
    limitSuggestionsForDisplay,
    t,
    warmIconCache,
    setSuggestionsVisible
  });

  const { submitSearchQuery } = createSearchSubmit({
    quickNavigation,
    shouldSwitchMatchedTabSuggestion,
    searchResults,
    searchMode,
    searchAutocomplete,
    suggestionInputPreview,
    searchQuery,
    resultActivation,
    suggestionItems,
    navigateToQuery,
    searchBox
  });

  const focusResume = NEWTAB_FOCUS_RESUME.createFocusResume({
    searchBox,
    modeActions,
    searchResults,
    searchMode,
    searchQuery,
    showSuggestionSnapshot
  });
  void focusResume.resume();

  const focusPress = createSearchFocusPress({
    root,
    getInput: () => (searchBox.inputParts ? searchBox.inputParts.input : null)
  });

  const {
    refreshFallbackShortcut,
    handleGlobalTypingFocus
  } = NEWTAB_INPUT_FOCUS.createInputFocus({
    isFolderColorPickerOpen,
    searchBox,
    focusPress,
    settings,
    focusResume,
    refreshTabsIfIdle,
    initialNewtabInputAutoFocusReadyTask,
    isImeCompositionEvent
  });

  const {
    inputParts,
    searchInput,
    rightIcon,
    setSearchScopeIconEnabled
  } = NEWTAB_SEARCH_BOX.createSearchBox({
    focusPress,
    searchLayer,
    suggestionsContainer,
    suggestionInputPreview,
    searchBox,
    suggestionSource,
    suggestionModifiers,
    modeActions,
    searchResults,
    searchMode,
    searchAutocomplete,
    searchQuery,
    locale,
    settings,
    suggestionItems,
    t,
    formatMessage,
    sanitizeDisplayText,
    shouldBlockFaviconForHost,
    isLocalNetworkHost,
    getHostFromUrl,
    getUrlDisplay,
    getThemeHostForSuggestion,
    getImmediateThemeForSuggestion,
    getThemeForSuggestion,
    shouldUseUrlFallbackThemeForSuggestion,
    getThemeForMode,
    getHoverColors,
    getNeutralHoverActionColors,
    applyThemeVariables,
    applyMarkVariables,
    applyFaviconOpticalAlignment,
    applyFaviconOpticalShift,
    applyFallbackIcon,
    setFaviconSrcWithAnimation,
    attachFaviconWithFallbacks,
    preloadIcon,
    getChromeFaviconUrl,
    getBrowserPageFaviconUrl,
    getPageFaviconRenderCandidates,
    setSuggestionsVisible,
    resultActivation,
    activateRenderedSuggestion,
    copySearchResultUrl,
    showTopActionTooltip,
    hideTopActionTooltip,
    bindCursorTooltip,
    getSearchActionLabel: () => t('action_search', '搜索'),
    getDefaultSearchEngineThemeUrl: () => searchEngine.themeUrl(),
    getBrandAccentForUrl,
    buildThemeFromAccent,
    shouldSwitchMatchedTabSuggestion,
    defaultTheme,
    urlHighlightTheme,
    createSearchInput,
    searchInputHistoryController,
    imeKeyGuard,
    clearSearchSuggestions,
    renderSuggestions,
    getDirectUrlSuggestion,
    renderPendingSuggestions,
    requestSuggestions,
    isImeCompositionEvent,
    getNextSuggestionIndex,
    getAutoHighlightIndex,
    scrollSelectedSuggestionIntoView,
    submitSearchQuery,
    root,
    dismissSearchSuggestionsFromBackground,
    finishNewtabEntryAnimation,
    handleGlobalTypingFocus,
    refreshFallbackShortcut,
    restoreDismissedSearchSuggestions,
    forgetSuggestionsDismissal,
    handleSearchTabKey: tabKey.handle,
    hideSearchInputCursorTooltip,
    modeMenu,
    bindSearchInputCursorTooltip
  });

  const {
    followNewtabActionButtonVisibility
  } = NEWTAB_SEARCH_BOX_CONTROLS.createSearchBoxControls({
    getWallpaperControl: wallpaperRuntime.getControlElement,
    searchBox,
    settings,
    locale,
    rightIcon,
    formatMessage,
    t,
    getOpenDisposition,
    searchInput,
    closeWallpaperPanel: wallpaperRuntime.closePanel
  });

  NEWTAB_SEARCH_MODE_CONTROLLER.createSearchModeController({
    suggestionsContainer,
    searchBox,
    modeMenu,
    searchResults,
    searchMode,
    searchQuery,
    settings,
    renderSuggestions,
    searchInput,
    getThemeForMode,
    defaultTheme,
    defaultAccentColor,
    parseCssColor,
    rgbToCss,
    isNewtabDarkMode,
    formatMessage,
    bookmarkCursorTooltipController,
    showToast,
    t,
    hideToast,
    setSearchScopeIconEnabled,
    syncSearchModeMenuResultOffset
  });

  NEWTAB_SEARCH_INPUT_COMPOSITION.createSearchInputComposition({
    searchBox,
    suggestionSource,
    searchAutocomplete,
    searchResults,
    suggestionInputPreview,
    searchQuery,
    directNavigationSettleController,
    imeKeyGuard,
    clearSearchSuggestions,
    getDirectUrlSuggestion,
    renderPendingSuggestions,
    requestSuggestions
  });

  NEWTAB_SEARCH_SETTINGS_SYNC.createSearchSettingsSync({
    searchBox,
    searchResults,
    searchQuery,
    settings,
    searchEngine,
    renderSuggestions,
    requestSuggestions,
    scheduleBookmarkReloadIfVisible,
    refreshThemeAwareFavicons
  });

  return {
    followNewtabActionButtonVisibility,
    inputParts,
    suggestionItems,
    tabKey
  };
}

type SearchUiPart = ReturnType<typeof createSearchUiPart>;

export { createSearchUiPart };
export type { SearchUiPart };
