// Building suggestions: keywords, direct navigation, and the update that
// merges local, tab and remote results.
import type { SuggestionSource } from '../../shared/search-panel/suggestion-source';
import { themeMode } from '../../domain/settings/appearance';
import type { SuggestionsShownState } from '../../shared/react/search/suggestion-list/types';
import type { Store } from '../../shared/state/store';
import { releaseSuggestionsHeight } from '../../shared/search/suggestions-height-layout';
import type { SearchAutocomplete } from '../../shared/search-panel/autocomplete';
import type { SearchModeActions } from '../../shared/search-panel/mode-actions';
import type { RemoteMixState } from './remote-suggestions';
import type { CommandSuggestion, SlashCommand } from './slash-commands';
import type {
  FormatMessage,
  OverlaySuggestion,
  Translate
} from './types';
import * as SearchDirectNavigation from '../../domain/search/utils/direct-navigation';
import * as SearchSuggestionSlate from '../../domain/search/utils/suggestion-slate';
import { simpleModeEnabled } from '../../domain/settings/appearance';
import { searchResultDisplayLimit, searchResultPriority, tabRankScoreDebug } from '../../domain/settings/search';
import type { OverlaySettings } from '../overlay-settings';
import type { DefaultSearchEngine } from '../../shared/search-panel/default-engine';
import type { OverlayFaviconRuntime } from '../dom/favicon-view';
import type { SurfaceLocale } from '../../shared/i18n/surface-locale';
import type { SearchQuery } from '../../shared/search-panel/search-query';
import type { SearchMode } from '../../shared/search-panel/search-mode';
import type { SearchResults } from '../../shared/search-panel/search-results';
import { getLocalSearchScopeTabHintProvider } from '../../shared/search-panel/labels';
import { getKeywordSearchSuggestionState } from '../../domain/search/utils/engine-suggestions';
import type { SearchMatching } from '../../shared/search-panel/matching';
import * as SUGGESTION_ACTION_MODEL from '../../domain/search/suggestion-action-model';
import { QuickNavigation } from '../../shared/search-panel/quick-navigation';
import { loadShortcutRules } from '../../shared/search-panel/shortcut-rules';
import type { OverlayPanelElements } from './panel-elements';
import type { OpenTabs } from '../../shared/search-panel/open-tabs';
import type { LastRender } from './last-render';
import type { OverlayThemeMode } from './overlay-theme-mode';
import type { InputModeProvider } from '../../shared/search/input-mode/types';

interface SuggestionSourcesDeps {
  modeActions: Pick<SearchModeActions, 'events'>;
  searchMatching: SearchMatching;
  searchResults: SearchResults<OverlaySuggestion>;
  searchMode: SearchMode;
  searchAutocomplete: SearchAutocomplete;
  searchQuery: SearchQuery;
  favicons: Pick<OverlayFaviconRuntime, 'warmIconCache'>;
  formatMessage: FormatMessage;
  t: Translate;
  getPageFaviconCandidateUrl(url: string): string;
  isLocalNetworkInput(input: string): boolean;
  getHostFromUrl(url: string): string;
  isLocalNetworkHost(host: string): boolean;
  locale: Pick<SurfaceLocale, 'store' | 't' | 'formatMessage'>;
  isSlashCommandInput(input: string): boolean;
  isModeCommand(input: string): boolean;
  searchEngine: DefaultSearchEngine;
  getCommandMatches(rawInput: string): SlashCommand[];
  buildModeSuggestion(): CommandSuggestion;
  buildCommandSuggestion(command: SlashCommand): CommandSuggestion;
  isCurrentOverlayTabUrl(url: string): boolean;
  getMatchedOpenTabIdForSuggestion(suggestion: { url?: string } | null): number | null;
  filterOverlayBlacklistedSuggestions(list: OverlaySuggestion[] | null): OverlaySuggestion[];
  getUrlDisplay(url: string | undefined): string;
  setScopeTabHint(provider: InputModeProvider): void;
  clearScopeTabHint(): void;
  limitOverlaySuggestionsForDisplay(list: OverlaySuggestion[], options?: { uncapped?: boolean } | null): OverlaySuggestion[];
  pauseOverlayAntiTranslateObserverForMutationBurst(): void;
  setOpenTabsResultsViewport(active: boolean, itemCount?: number): void;
  suggestionList: Store<SuggestionsShownState>;
  setOverlayResultsCollapsed(collapsed: boolean, options?: { deferLayoutSync?: boolean } | null): void;
  syncSuggestionLastState(): void;
  commitSuggestionsNaturalHeightAfterRender(): void;
  // Stops the answers on their way.
  suggestionSource: Pick<SuggestionSource, 'cancel'>;
  shouldShowOpenTabsForEmptyQuery(): boolean;
  requestTabsAndRender(query?: string): void;
  clearDefaultOpenTabsSuggestions(): void;
  settings: Pick<OverlaySettings, 'get' | 'get'>;
  prioritizeCurrentPageMatch: boolean;
  elements: Pick<OverlayPanelElements, 'searchInput' | 'suggestionsContainer'>;
  overlayTabs: Pick<OpenTabs, 'currentTabId'>;
  overlayThemeChoice: Pick<OverlayThemeMode, 'mode' | 'apply'>;
  lastRender: LastRender;
}

interface SuggestionUpdateOptions {
  forceFullRerender?: boolean;
  remoteMixState?: RemoteMixState;
  finalRemoteMix?: boolean;
}

function createSuggestionSources(deps: SuggestionSourcesDeps) {
  const {
    modeActions,
    overlayThemeChoice,
    lastRender,
    overlayTabs,
    elements,
    prioritizeCurrentPageMatch,
    settings,
    searchMatching,
    searchResults,
    searchMode,
    searchAutocomplete,
    searchQuery,
    favicons,
    formatMessage,
    getPageFaviconCandidateUrl,
    isLocalNetworkInput,
    getHostFromUrl,
    isLocalNetworkHost,
    locale,
    t,
    isSlashCommandInput,
    isModeCommand,
    searchEngine,
    getCommandMatches,
    buildModeSuggestion,
    buildCommandSuggestion,
    isCurrentOverlayTabUrl,
    getMatchedOpenTabIdForSuggestion,
    filterOverlayBlacklistedSuggestions,
    getUrlDisplay,
    setScopeTabHint,
    clearScopeTabHint,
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
  } = deps;

  const quickNavigation = new QuickNavigation({ locale, getFaviconUrl: getPageFaviconCandidateUrl });

  // The row that opens a typed address, or null when it is no address.
  function getDirectUrlSuggestion(input: string): OverlaySuggestion | null {
    const row = quickNavigation.directUrlRow(input);
    if (!row) {
      return null;
    }
    return {
      ...row,
      isLocalNetwork: isLocalNetworkInput(input) || isLocalNetworkHost(getHostFromUrl(row.url))
    };
  }

  function getSuggestionUpdateKind(
    options: Parameters<typeof SUGGESTION_ACTION_MODEL.getSuggestionUpdateKind>[0]
  ): ReturnType<typeof SUGGESTION_ACTION_MODEL.getSuggestionUpdateKind> {
    return SUGGESTION_ACTION_MODEL.getSuggestionUpdateKind({
      ...(options || {}),
      includeDebugReasons: Boolean(settings.get(tabRankScoreDebug))
    });
  }

  function getSuggestionActionContextKey(options: Parameters<typeof SUGGESTION_ACTION_MODEL.getActionContextKey>[0]): string {
    return SUGGESTION_ACTION_MODEL.getActionContextKey(options);
  }

  // Renders the list for the query from the local rows given, adding the
  // search action, commands and direct addresses, and ranking them; answers
  // for an older query are dropped.
  function updateSearchSuggestions(suggestions: OverlaySuggestion[], query: string, options?: SuggestionUpdateOptions | null): void {
    if (query !== searchQuery.text) {
      return;
    }
    const renderOptions: SuggestionUpdateOptions = options && typeof options === 'object' ? options : {};
    const forceFullRerender = renderOptions.forceFullRerender === true;
    const finalRemoteMix = renderOptions.finalRemoteMix === true;
    const remoteMixState = renderOptions.remoteMixState && typeof renderOptions.remoteMixState === 'object'
      ? renderOptions.remoteMixState
      : null;
    searchResults.setLastResponse(Array.isArray(suggestions) ? suggestions : []);
    const rawTagInput = (searchQuery.raw || query || '').trim();
    const localSearchQueryModeActive = Boolean(searchMode.local && String(query || '').trim());
    const slashCommandModeActive = !localSearchQueryModeActive && isSlashCommandInput(rawTagInput);
    const modeCommandActive = slashCommandModeActive && isModeCommand(rawTagInput);
    if (modeCommandActive) {
      const storedMode = settings.get(themeMode);
      if (storedMode !== overlayThemeChoice.mode) {
        overlayThemeChoice.apply(storedMode);
      }
    }

    // Add New Tab suggestion as first item
    const newTabSuggestion: OverlaySuggestion | null = (localSearchQueryModeActive || slashCommandModeActive ||
        modeCommandActive)
      ? null
      : {
        type: 'newtab',
        title: settings.get(simpleModeEnabled)
          ? query
          : formatMessage('search_query', '搜索 "{query}"', {
              query: query
            }),
        url: searchEngine.searchUrl(query),
        favicon: getPageFaviconCandidateUrl(searchEngine.themeUrl()),
        searchQuery: query,
        forceSearch: true
      };

    void loadShortcutRules().then((rules) => {
      if (query !== searchQuery.text) {
        return;
      }
      if (!finalRemoteMix && remoteMixState && remoteMixState.settled) {
        return;
      }
      const commandMatches = (slashCommandModeActive && !modeCommandActive)
        ? getCommandMatches(rawTagInput)
        : [];
      const hasCommand = commandMatches.length > 0;
      const preSuggestions: OverlaySuggestion[] = [];
      if (modeCommandActive) {
        preSuggestions.push(buildModeSuggestion());
      } else if (slashCommandModeActive) {
        commandMatches.forEach((command) => {
          preSuggestions.push(buildCommandSuggestion(command));
        });
      } else if (!localSearchQueryModeActive) {
        const directUrlSuggestion = getDirectUrlSuggestion(query);
        if (directUrlSuggestion && !isCurrentOverlayTabUrl(directUrlSuggestion.url || '')) {
          preSuggestions.push(directUrlSuggestion);
        }
        const keywordSuggestions = quickNavigation.keywordRows(query, rules);
        preSuggestions.push(...keywordSuggestions);
      }

      // Add New Tab to the beginning
      const newTabRows: OverlaySuggestion[] = newTabSuggestion ? [newTabSuggestion] : [];
      const scope = searchMode.local;
      let allSuggestions: OverlaySuggestion[] = localSearchQueryModeActive
        ? suggestions.filter((item) => Boolean(item && scope && item.type === scope.sourceType))
        : (slashCommandModeActive ? [...preSuggestions] : (modeCommandActive ? [...preSuggestions] : [...preSuggestions, ...newTabRows, ...suggestions]));
      allSuggestions.forEach((item) => {
        if (!item || !item.url) {
          return;
        }
        const matchedTabId = getMatchedOpenTabIdForSuggestion(item);
        if (typeof matchedTabId === 'number') {
          item._xMatchedTabId = matchedTabId;
          return;
        }
        if (Object.prototype.hasOwnProperty.call(item, '_xMatchedTabId')) {
          delete item._xMatchedTabId;
        }
      });
      allSuggestions = filterOverlayBlacklistedSuggestions(allSuggestions);
      const hasDirectUrlSuggestion = preSuggestions.some((suggestion) => (
        suggestion && suggestion.type === 'directUrl'
      ));
      if (settings.get(searchResultPriority) === 'search' &&
          !localSearchQueryModeActive &&
          !slashCommandModeActive &&
          !modeCommandActive &&
          !hasDirectUrlSuggestion) {
        allSuggestions = SearchSuggestionSlate.composeSearchFirstSuggestionSlate(allSuggestions, {
          limit: settings.get(searchResultDisplayLimit),
          query
        });
      }
      const keywordSuggestionState = getKeywordSearchSuggestionState(allSuggestions);
      const onlyKeywordSuggestions = keywordSuggestionState.onlyKeywordSuggestions;

      let primaryHighlightIndex = -1;
      let primaryHighlightReason = 'none';
      let primarySuggestion: OverlaySuggestion | null = null;
      if (!localSearchQueryModeActive && !slashCommandModeActive && !modeCommandActive && !hasCommand) {
        const rankedSlate = SearchSuggestionSlate.rankSearchSuggestionSlate(allSuggestions, {
          query,
          rawQuery: searchQuery.raw,
          preferAutocompleteFirst: settings.get(searchResultPriority) !== 'search',
          onlyKeywordSuggestions,
          autocompleteSuggestions: keywordSuggestionState.autocompleteSuggestions,
          openTabMatch: prioritizeCurrentPageMatch
            ? {
                prioritizeCurrentPageMatch: prioritizeCurrentPageMatch,
                currentTabId: overlayTabs.currentTabId === null ? undefined : overlayTabs.currentTabId,
                getDirectNavigationUrl: SearchDirectNavigation.getDirectNavigationUrl
              }
            : null,
          matchers: {
            promoteStrongNavigationMatch: searchMatching.promoteStrongNavigationMatch,
            getAutocompleteCandidate: (rows, rawQuery) => searchAutocomplete.getCandidate(rows || null, rawQuery),
            getUrlDisplay,
            filterSuggestions: filterOverlayBlacklistedSuggestions
          }
        });
        allSuggestions = rankedSlate.suggestions;
        primaryHighlightIndex = rankedSlate.primaryHighlightIndex;
        primaryHighlightReason = rankedSlate.primaryHighlightReason;
        primarySuggestion = rankedSlate.primarySuggestion;
        if (onlyKeywordSuggestions) {
          searchAutocomplete.clear();
        } else {
          searchAutocomplete.apply(allSuggestions, primarySuggestion, primaryHighlightReason);
        }
        const resolvedLocalScope = searchMatching.getLocalSearchScopeCandidate(rawTagInput, rules);
        searchMode.setHints(resolvedLocalScope ? { scope: resolvedLocalScope, rawInput: rawTagInput } : null);
        if (resolvedLocalScope) {
          setScopeTabHint(getLocalSearchScopeTabHintProvider(locale, resolvedLocalScope));
        } else {
          clearScopeTabHint();
        }
      } else if (localSearchQueryModeActive) {
        searchAutocomplete.clear();
        searchMode.clearHints();
        clearScopeTabHint();
        if (allSuggestions.length > 0) {
          primaryHighlightIndex = 0;
          primaryHighlightReason = 'localScope';
          primarySuggestion = allSuggestions[0];
        }
      } else if (modeCommandActive) {
        searchAutocomplete.clear();
        searchMode.clearHints();
        clearScopeTabHint();
        primaryHighlightIndex = 0;
        primaryHighlightReason = 'modeSwitch';
      } else if (slashCommandModeActive) {
        searchAutocomplete.clear();
        searchMode.clearHints();
        clearScopeTabHint();
        primaryHighlightIndex = 0;
        primaryHighlightReason = 'command';
      }
      if (hasCommand) {
        searchAutocomplete.apply(allSuggestions, primarySuggestion, primaryHighlightReason);
      }
      allSuggestions = limitOverlaySuggestionsForDisplay(allSuggestions, {
        uncapped: slashCommandModeActive
      });
      const actionContextKey = getSuggestionActionContextKey({
        primaryHighlightIndex,
        primaryHighlightReason,
        onlyKeywordSuggestions,
        primarySuggestion
      });
      const updateKind = getSuggestionUpdateKind({
        forceFullRerender,
        actionContextKey,
        lastRenderedActionContextKey: lastRender.actionContextKey,
        currentSuggestions: searchResults.rows,
        allSuggestions
      });
      const canAppend = updateKind === 'append';
      const shouldPreserveVisualState =
        updateKind === 'content' || updateKind === 'append';
      const container = elements.suggestionsContainer;
      const previousScrollTop = shouldPreserveVisualState && container
        ? Math.max(0, Number(container.scrollTop) || 0)
        : 0;
      const startIndex = canAppend ? searchResults.rows.length : 0;
      pauseOverlayAntiTranslateObserverForMutationBurst();
      setOpenTabsResultsViewport(false);
      searchResults.show(allSuggestions, query);
      lastRender.record(query, actionContextKey);
      if (updateKind !== 'highlight') {
        favicons.warmIconCache(allSuggestions.filter((item) => (
          item && item.type !== 'directUrl'
        )));
      }
      const emptyMessage = slashCommandModeActive && allSuggestions.length === 0
        ? t('slash_command_empty', '无匹配命令')
        : (localSearchQueryModeActive && allSuggestions.length === 0
          ? t('overlay_empty_result', '无匹配结果')
          : '');
      suggestionList.setState({ shown: { kind: 'suggestions', payload: {
        suggestions: allSuggestions,
        query,
        updateKind,
        canAppend,
        startIndex,
        primaryHighlightIndex,
        primarySuggestion,
        primaryHighlightReason,
        onlyKeywordSuggestions,
        emptyMessage,
        emptyArt: slashCommandModeActive ? 'noCommands' : 'noResults'
      } } });
      // Reveal only after the target rows render, then adopt their natural
      // height directly in the same commit.
      setOverlayResultsCollapsed(false, {
        deferLayoutSync: true
      });
      if (updateKind !== 'highlight') {
        if (shouldPreserveVisualState && container) {
          container.scrollTop = previousScrollTop;
        }
        syncSuggestionLastState();
      }
      // Rows shown while the search engine's suggestions are pending keep
      // the list's height; any other answer lets the list take its own.
      if (!remoteMixState || finalRemoteMix) {
        releaseSuggestionsHeight(container, window);
      }
      commitSuggestionsNaturalHeightAfterRender();
      if (updateKind === 'structure') {
        searchResults.select(-1);
      }
    });
  }
  function clearSearchSuggestions(): void {
    suggestionSource.cancel();
    releaseSuggestionsHeight(elements.suggestionsContainer, window);
    searchMode.clearHints();
    clearScopeTabHint();
    searchResults.setLastResponse([]);
    if (shouldShowOpenTabsForEmptyQuery()) {
      requestTabsAndRender();
      return;
    }
    clearDefaultOpenTabsSuggestions();
  }

  // A new mode's rows replace the ones shown; leaving a mode while keeping
  // the query marks the shown rows stale until the new mode's rows render.
  modeActions.events.on('resultsCleared', clearSearchSuggestions);
  modeActions.events.on('resultsInvalidated', () => searchResults.invalidateRendered());

  return {
    quickNavigation,
    getDirectUrlSuggestion,
    updateSearchSuggestions,
    clearSearchSuggestions
  };
}

export { createSuggestionSources };
export type { SuggestionSourcesDeps, SuggestionUpdateOptions };
