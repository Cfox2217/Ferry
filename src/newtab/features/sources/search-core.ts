// The search's state and actions: the query, the mode and its menu, the
// results and where they come from, matching, autocomplete, result
// activation, the slash commands, and the site themes the results, cards
// and tiles are tinted with.
import { hasSplitViews } from '../../../domain/split-view';
import { createDefaultTheme, createUrlHighlightTheme, defaultAccentColor } from '../../../shared/favicon/favicon-theme';
import { extractAverageColor } from '../../../shared/favicon/average-color';
import { getBrandAccentForUrl, normalizeHost } from '../../../domain/favicon/brand-accents';
import { parseCssColor, stableHashCode } from '../../../domain/color';
import * as NEWTAB_SITE_THEME_RESOLVER from '../../theme/site-theme-resolver';
import { newtabOpenInNewTab } from '../../../domain/settings';
import { SearchQuery } from '../../../shared/search-panel/search-query';
import { SuggestionSource } from '../../../shared/search-panel/suggestion-source';
import { SuggestionModifiers } from '../../../shared/search-panel/suggestion-modifiers';
import { SearchModeMenu } from '../../../shared/search-panel/mode-menu';
import { SearchModeActions } from '../../../shared/search-panel/mode-actions';
import { SearchMatching } from '../../../shared/search-panel/matching';
import { SearchResults } from '../../../shared/search-panel/search-results';
import { SearchMode } from '../../../shared/search-panel/search-mode';
import { SearchAutocomplete } from '../../../shared/search-panel/autocomplete';
import type { Suggestion } from '../../../shared/react/search/suggestion-list/types';
import { ResultActivation } from '../../../shared/search-panel/result-activation';
import { OpenTabs } from '../../../shared/search-panel/open-tabs';
import { createCommandCatalog } from '../../search/command-catalog';
import * as SUGGESTION_INPUT_PREVIEW from '../../../domain/search/suggestion-input-preview';
import type { PageContext } from '../../app/context';
import type { ServicesPart } from '../shell/services';
import type { ShortcutStorePart } from '../stores/shortcut-store';
import type { NavigationPart } from '../shell/navigation';

interface SearchCorePartDeps {
  shell: ServicesPart;
  shortcutStore: ShortcutStorePart;
  navigation: NavigationPart;
}

function createSearchCorePart(ctx: PageContext, deps: SearchCorePartDeps) {
  const { formatMessage, settings, t } = ctx;
  const {
    appliedTheme,
    areFaviconRenderCachesReady,
    faviconCacheRuntime,
    faviconParts,
    getPageFaviconUrlResolver,
    getPersistedSiteThemeEntry,
    getUrlDisplay,
    isHostFaviconVisitDirty,
    searchBox,
    webAppearance
  } = deps.shell;
  const { getShortcutFaviconCandidateUrl, getShortcutFaviconDataUrl } = deps.shortcutStore;
  const { navigateToUrl } = deps.navigation;

  // The search suggestion the arrows show in the input.
  const suggestionInputPreview = SUGGESTION_INPUT_PREVIEW.createSuggestionInputPreview();
  // The window's tabs, which results switch to.
  const openTabs = new OpenTabs([], null);
  const commandCatalog = createCommandCatalog({ settings, t, formatMessage, appliedTheme, webAppearance });
  const {
    getCommandMatches,
    getCommandMatch,
    buildCommandSuggestion,
    getNextThemeMode,
    isModeCommand,
    getPageModeCommand,
    isSlashCommandInput,
    buildModeSuggestion,
    buildPageModeSuggestion
  } = commandCatalog;

  const searchQuery = new SearchQuery();
  const suggestionModifiers = new SuggestionModifiers(settings);
  const resultActivation = new ResultActivation(settings, {
    source: 'newtab',
    enterAction: 'openNewTab',
    isCurrentTabDefault: () => !settings.get(newtabOpenInNewTab).search,
    canSplitView: () => hasSplitViews(typeof chrome !== 'undefined' ? chrome.tabs : null),
    openInCurrentTab: navigateToUrl
  });
  const searchMatching = new SearchMatching({
    getUrlDisplay
  });
  const searchResults = new SearchResults<Suggestion>();
  const suggestionSource = new SuggestionSource(searchQuery, searchResults);
  const searchMode = new SearchMode();
  const searchAutocomplete = new SearchAutocomplete({
    settings,
    query: searchQuery,
    getInput: () => (searchBox.inputParts ? searchBox.inputParts.input : null),
    preview: suggestionInputPreview,
    isModeActive: () => false,
    getUrlDisplay
  });

  const defaultTheme = createDefaultTheme();
  const {
    isFaviconProxyUrl,
    themeColorCache,
    themeHostCache,
    getHostFromUrl,
    getCanonicalPageUrlForFavicon,
    normalizeAccentRgb,
    normalizeThemeConfidence,
    getThemeSourcePriority,
    getThemeSource,
    buildThemeFromAccent,
    isLowConfidenceTheme,
    getThemeHostForSuggestion,
    setResolvedThemeForHost,
    getThemeForSuggestion,
    getTileThemeOnSiteChange,
    getImmediateThemeForSuggestion,
    shouldUseUrlFallbackThemeForSuggestion,
    scheduleThemeResolutionFlush,
    queueThemeForTarget,
    isNewtabDarkMode,
    getThemeForMode,
    getHoverColors,
    getNeutralHoverActionColors,
    applyThemeVariables,
    applyMarkVariables
  } = NEWTAB_SITE_THEME_RESOLVER.createSiteThemeResolver({
    faviconParts,
    normalizeHost,
    parseCssColor,
    defaultAccentColor,
    defaultTheme,
    faviconCacheRuntime,
    getPersistedSiteThemeEntry,
    getPageFaviconUrlResolver,
    getBrandAccentForUrl,
    extractAverageColor,
    isHostFaviconVisitDirty,
    stableHashCode,
    getShortcutFaviconCandidateUrl,
    getShortcutFaviconDataUrl,
    areFaviconRenderCachesReady
  });
  const modeActions = new SearchModeActions({
    locale: ctx.locale,
    mode: searchMode,
    query: searchQuery,
    autocomplete: searchAutocomplete,
    source: suggestionSource,
    surface: {
      getInput: () => (searchBox.inputParts ? searchBox.inputParts.input : null),
      getModeController: () => searchBox.modeController,
      defaultTheme
    }
  });
  const modeMenu = new SearchModeMenu({
    locale: ctx.locale,
    mode: searchMode,
    actions: modeActions,
    surface: {
      getInput: () => (searchBox.inputParts ? searchBox.inputParts.input : null),
      getModeController: () => searchBox.modeController
    }
  });
  const urlHighlightTheme = createUrlHighlightTheme();

  return {
    applyMarkVariables,
    applyThemeVariables,
    buildCommandSuggestion,
    buildModeSuggestion,
    buildThemeFromAccent,
    buildPageModeSuggestion,
    commandCatalog,
    defaultTheme,
    getCanonicalPageUrlForFavicon,
    getCommandMatch,
    getCommandMatches,
    getHostFromUrl,
    getHoverColors,
    getImmediateThemeForSuggestion,
    getNeutralHoverActionColors,
    getNextThemeMode,
    getThemeForMode,
    getThemeForSuggestion,
    getThemeHostForSuggestion,
    getThemeSource,
    getThemeSourcePriority,
    getTileThemeOnSiteChange,
    isFaviconProxyUrl,
    isLowConfidenceTheme,
    isModeCommand,
    isNewtabDarkMode,
    isSlashCommandInput,
    getPageModeCommand,
    modeActions,
    modeMenu,
    normalizeAccentRgb,
    normalizeThemeConfidence,
    openTabs,
    queueThemeForTarget,
    resultActivation,
    scheduleThemeResolutionFlush,
    searchAutocomplete,
    searchMatching,
    searchMode,
    searchQuery,
    searchResults,
    setResolvedThemeForHost,
    shouldUseUrlFallbackThemeForSuggestion,
    suggestionInputPreview,
    suggestionModifiers,
    suggestionSource,
    themeColorCache,
    themeHostCache,
    urlHighlightTheme
  };
}

type SearchCorePart = ReturnType<typeof createSearchCorePart>;

export { createSearchCorePart };
export type { SearchCorePart };
