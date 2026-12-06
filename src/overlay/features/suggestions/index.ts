// The suggestions: the mode actions, the site search tab hint and results
// layout, the rendering, the sources and remote suggestions, the search
// modes and the mode menu.
import { buildTheme } from '../../../shared/favicon/favicon-theme';
import * as PANEL_REMOTE_SUGGESTIONS from '../../panel/remote-suggestions';
import * as PANEL_RESULTS_LAYOUT from '../../panel/results-layout';
import * as PANEL_SEARCH_MODES from '../../panel/search-modes';
import * as PANEL_SUGGESTION_SOURCES from '../../panel/suggestion-sources';
import * as PANEL_SUGGESTIONS_RENDER from '../../panel/suggestions-render';
import { SearchModeMenu } from '../../../shared/search-panel/mode-menu';
import { SearchModeActions } from '../../../shared/search-panel/mode-actions';
import type { OverlayContext } from '../../app/context';
import type { CoreFeature } from '../core';
import type { PanelFeature } from '../panel';

interface SuggestionsFeatureDeps {
  core: CoreFeature;
  panel: PanelFeature;
}

function createSuggestionsFeature(ctx: OverlayContext, deps: SuggestionsFeatureDeps) {
  const { elements, formatMessage, locale, overlaySessionCleanups, overlayTabs, settings, t } = ctx;
  const {
    defaultTheme,
    filterTabsForOverlay,
    getMatchedOpenTabIdForSuggestion,
    getUrlDisplay,
    lastRender,
    pauseOverlayAntiTranslateObserverForMutationBurst,
    shouldSwitchMatchedTabSuggestion,
    suggestionInputPreview,
    urlHighlightTheme
  } = deps.core;
  const {
    colorScheme,
    searchAutocomplete,
    searchEngine,
    searchMatching,
    searchMode,
    searchQuery,
    searchResults,
    suggestionItems,
    suggestionModifiers,
    suggestionSource
  } = deps.core;
  const {
    applyMarkVariables,
    applyThemeVariables,
    faviconRuntime,
    getBrandAccentForUrl,
    getChromeFaviconUrl,
    getHighlightColors,
    getHostFromUrl,
    getHoverColors,
    getImmediateThemeForSuggestion,
    getNeutralHoverActionColors,
    getOverlayFaviconUrlResolver,
    getPageFaviconCandidateUrl,
    getThemeForMode,
    getThemeForSuggestion,
    isLoadingSessionTracked,
    isLocalNetworkHost,
    isLocalNetworkInput,
    limitOverlaySuggestionsForDisplay,
    resultActivation,
    shouldBlockOverlayFaviconForHost
  } = deps.panel;

  // Web clip needs Document Picture-in-Picture, which Firefox does not ship.
  const setInputScopedStyle = (element: HTMLElement | null, property: string, value: string): void => {
    if (!element) {
      return;
    }
    element.style.setProperty(property, value);
  };

  const modeActions = new SearchModeActions({
    locale,
    mode: searchMode,
    query: searchQuery,
    autocomplete: searchAutocomplete,
    source: suggestionSource,
    surface: {
      getInput: () => elements.searchInput,
      getModeController: () => elements.inputModeController,
      defaultTheme: defaultTheme
    }
  });
  const {
    syncOpenTabsScrollbarGutter,
    setOpenTabsResultsViewport,
    syncSearchModeMenuResultOffset,
    setOverlayResultsCollapsed,
    shouldShowOpenTabsForEmptyQuery,
    setScopeTabHint,
    clearScopeTabHint
  } = PANEL_RESULTS_LAYOUT.createResultsLayout({
    elements,
    settings,
    searchMode,
    setInputScopedStyle
  });

  const {
    rowEvents,
    clearDefaultOpenTabsSuggestions,
    syncSuggestionLastState,
    scrollSelectedSuggestionIntoView,
    commitSuggestionsNaturalHeightAfterRender,
    suggestionList,
    renderTabSuggestions,
    renderCachedTabsForOverlay,
    renderCachedTabsOrRequest,
    requestTabsAndRender
  } = PANEL_SUGGESTIONS_RENDER.createSuggestionsRender({
    lastRender,
    isLoadingSessionTracked,
    overlaySessionCleanups,
    overlayTabs,
    elements,
    urlHighlightTheme,
    defaultTheme,
    suggestionInputPreview,
    settings,
    suggestionModifiers,
    colorScheme,
    searchResults,
    searchMode,
    searchQuery,
    favicons: faviconRuntime,
    suggestionItems,
    syncSearchModeMenuResultOffset,
    shouldSwitchMatchedTabSuggestion,
    resultActivation,
    getOverlayFaviconUrlResolver,
    t,
    formatMessage,
    shouldBlockOverlayFaviconForHost,
    isLocalNetworkHost,
    getChromeFaviconUrl,
    getPageFaviconCandidateUrl,
    getHostFromUrl,
    getUrlDisplay,
    getImmediateThemeForSuggestion,
    getThemeForSuggestion,
    getThemeForMode,
    getHoverColors,
    getHighlightColors,
    getNeutralHoverActionColors,
    applyThemeVariables,
    applyMarkVariables,
    searchEngine,
    getBrandAccentForUrl,
    buildTheme,
    pauseOverlayAntiTranslateObserverForMutationBurst,
    setOpenTabsResultsViewport,
    setOverlayResultsCollapsed,
    filterTabsForOverlay,
    shouldShowOpenTabsForEmptyQuery
  });

  const {
    quickNavigation,
    getDirectUrlSuggestion,
    updateSearchSuggestions,
    clearSearchSuggestions
  } = PANEL_SUGGESTION_SOURCES.createSuggestionSources({
    modeActions,
    lastRender,
    elements,
    settings,
    searchMatching,
    searchResults,
    searchMode,
    searchAutocomplete,
    searchQuery,
    favicons: faviconRuntime,
    formatMessage,
    getPageFaviconCandidateUrl,
    isLocalNetworkInput,
    getHostFromUrl,
    isLocalNetworkHost,
    locale,
    t,
    searchEngine,
    getMatchedOpenTabIdForSuggestion,
    getUrlDisplay,
    setScopeTabHint: setScopeTabHint,
    clearScopeTabHint: clearScopeTabHint,
    limitOverlaySuggestionsForDisplay,
    pauseOverlayAntiTranslateObserverForMutationBurst,
    setOpenTabsResultsViewport,
    suggestionList,
    setOverlayResultsCollapsed,
    syncSuggestionLastState,
    commitSuggestionsNaturalHeightAfterRender,
    suggestionSource,
    shouldShowOpenTabsForEmptyQuery,
    requestTabsAndRender,
    clearDefaultOpenTabsSuggestions
  });

  const {
    updatePendingSearchSuggestions,
    requestOverlaySearchSuggestions
  } = PANEL_REMOTE_SUGGESTIONS.createRemoteSuggestions({
    lastRender,
    elements,
    suggestionSource,
    searchResults,
    searchMode,
    searchQuery,
    updateSearchSuggestions
  });

  const {
    activateOpenTabsSearchMode,
    clearOpenTabsSearchMode
  } = PANEL_SEARCH_MODES.createSearchModes({
    elements,
    defaultTheme,
    modeActions,
    searchResults,
    searchMode,
    searchAutocomplete,
    searchQuery,
    t,
    suggestionSource,
    clearSearchSuggestions,
    renderCachedTabsForOverlay,
    requestTabsAndRender,
    requestOverlaySearchSuggestions
  });

  const modeMenu = new SearchModeMenu({
    locale,
    mode: searchMode,
    actions: modeActions,
    surface: {
      getInput: () => elements.searchInput,
      getModeController: () => elements.inputModeController,
      // The open tabs lead the browser content.
      getOwnItem: (localGroup) => ({
        id: 'openTabs',
        kind: 'openTabs',
        label: t('search_open_tabs_only_entry', '搜索已打开标签页'),
        searchTerms: ['open tabs', 'tabs', 'browser'],
        group: localGroup,
        groupKey: 'local',
        iconName: 'ri-window-line',
        menuIconName: 'browser',
        active: searchMode.openTabs
      }),
      selectOwnItem: (item, rawQuery) => {
        if (item.kind !== 'openTabs') {
          return false;
        }
        activateOpenTabsSearchMode({ deferResults: true });
        modeActions.restoreSearchModeQuery(rawQuery);
        return true;
      }
    }
  });

  return {
    activateOpenTabsSearchMode,
    clearDefaultOpenTabsSuggestions,
    clearOpenTabsSearchMode,
    clearSearchSuggestions,
    clearScopeTabHint,
    getDirectUrlSuggestion,
    modeActions,
    modeMenu,
    quickNavigation,
    renderCachedTabsOrRequest,
    renderTabSuggestions,
    requestOverlaySearchSuggestions,
    requestTabsAndRender,
    rowEvents,
    scrollSelectedSuggestionIntoView,
    setInputScopedStyle,
    setScopeTabHint,
    shouldShowOpenTabsForEmptyQuery,
    syncOpenTabsScrollbarGutter,
    syncSearchModeMenuResultOffset,
    updatePendingSearchSuggestions,
    updateSearchSuggestions
  };
}

type SuggestionsFeature = ReturnType<typeof createSuggestionsFeature>;

export { createSuggestionsFeature };
export type { SuggestionsFeature };
