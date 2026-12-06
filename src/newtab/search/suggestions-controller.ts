// Requesting, rendering and activating search suggestions.
import type * as SuggestionActionModel from '../../domain/search/suggestion-action-model';
import * as LumnoMessaging from '../../platform/messaging';
import type {
  Suggestion,
  SuggestionElement
} from '../../shared/react/search/suggestion-list/types';
import { holdSuggestionsHeight, releaseSuggestionsHeight } from '../../shared/search/suggestions-height-layout';
import type { AppearanceModes } from '../appearance-modes';
import type { FormatMessage, Translate } from '../newtab-types';
import type { SearchNavigation } from './search-navigation';
import type {
  RequestSuggestionsOptions,
  SlashCommand
} from './search-types';
import { getPageModeCommandForType } from './command-catalog';
import type { PageModeCommand } from './command-catalog';
import * as SearchEngineSuggestions from '../../domain/search/utils/engine-suggestions';
import * as SearchSuggestionSlate from '../../domain/search/utils/suggestion-slate';
import type { DefaultSearchEngine } from '../../shared/search-panel/default-engine';
import { searchResultDisplayLimit, searchResultPriority, tabRankScoreDebug } from '../../domain/settings/search';
import { simpleModeEnabled } from '../../domain/settings/appearance';
import type { SettingsStore } from '../../platform/settings-store';
import type { SearchQuery } from '../../shared/search-panel/search-query';
import type { SearchAutocomplete } from '../../shared/search-panel/autocomplete';
import type { SearchMode } from '../../shared/search-panel/search-mode';
import type { SearchResults } from '../../shared/search-panel/search-results';
import { getLocalSearchScopeTabHintProvider } from '../../shared/search-panel/labels';
import type { SearchLocale } from '../../shared/search-panel/labels';
import type { InputModeProvider } from '../../shared/search/input-mode/types';
import { getKeywordSearchSuggestionState } from '../../domain/search/utils/engine-suggestions';
import type { SearchMatching } from '../../shared/search-panel/matching';
import type { SearchModeActions } from '../../shared/search-panel/mode-actions';
import type { SuggestionSource } from '../../shared/search-panel/suggestion-source';
import * as SUGGESTION_ACTION_MODEL from '../../domain/search/suggestion-action-model';
import * as SUGGESTION_NAVIGATION from '../../shared/search/suggestion-navigation';
import * as NEWTAB_DIRECT_NAVIGATION_SETTLE from './direct-navigation-settle';
import type { ResultActivation } from '../../shared/search-panel/result-activation';
import type { SurfaceLocale } from '../../shared/i18n/surface-locale';
import type { QuickNavigation } from '../../shared/search-panel/quick-navigation';
import { loadShortcutRules } from '../../shared/search-panel/shortcut-rules';
import type { SearchBoxParts } from './search-box-parts';
import type { OpenTabs } from '../../shared/search-panel/open-tabs';
import type { AppliedThemeMode } from '../theme/applied-theme-mode';
import type { WebAppearance } from './web-appearance';
import type { PageNavigation } from '../page-navigation';


interface SuggestionsControllerDeps {
  suggestionSource: SuggestionSource;
  modeActions: SearchModeActions;
  searchMatching: SearchMatching;
  locale: SearchLocale & Pick<SurfaceLocale, 'store'>;
  searchResults: SearchResults<Suggestion>;
  searchMode: SearchMode;
  searchAutocomplete: SearchAutocomplete;
  searchQuery: SearchQuery;
  settings: Pick<SettingsStore, 'get' | 'set' | 'subscribe'>;
  searchEngine: DefaultSearchEngine;
  getPageFaviconCandidateUrl(pageUrl: string): string;
  setVisibleThemeMode: AppearanceModes['setVisibleThemeMode'];
  webAppearance: Pick<WebAppearance, 'set'>;
  shouldSwitchMatchedTabSuggestion: SearchNavigation['shouldSwitchMatchedTabSuggestion'];
  resultActivation: ResultActivation;
  navigateToQuery: PageNavigation['navigateToQuery'];
  suggestionsContainer: HTMLElement;
  suggestionItems: SuggestionElement[];
  refreshTabsForSearchContext: SearchNavigation['refreshTabsForSearchContext'];
  isSlashCommandInput(query: string): boolean;
  isModeCommand(query: string): boolean;
  getPageModeCommand(query: string): PageModeCommand | null;
  // The theme mode the page follows: its own, or the global one.
  getScopedThemeMode: AppearanceModes['getScopedThemeMode'];
  applyThemeMode: AppearanceModes['applyThemeMode'];
  getCommandMatches(rawInput: string): SlashCommand[];
  buildModeSuggestion(): Suggestion;
  buildPageModeSuggestion(pageMode: PageModeCommand): Suggestion;
  buildCommandSuggestion(command: SlashCommand): Suggestion;
  getDirectUrlSuggestion: SearchNavigation['getDirectUrlSuggestion'];
  quickNavigation: Pick<QuickNavigation, 'keywordRows'>;
  formatMessage: FormatMessage;
  getMatchedOpenTabIdForSuggestion: SearchNavigation['getMatchedOpenTabIdForSuggestion'];
  // The suggestions the search blacklist does not leave out.
  filterBlacklistedSuggestions(list: Suggestion[], query: string): Suggestion[];
  getUrlDisplay(url: string | undefined): string;
  // The rows the list shows; `uncapped` keeps every command.
  limitSuggestionsForDisplay(list: Suggestion[], options: { uncapped: boolean }): Suggestion[];
  t: Translate;
  warmIconCache(list: Suggestion[]): void;
  setSuggestionsVisible(visible: boolean): void;
  searchBox: Pick<SearchBoxParts, 'focusInput' | 'inputParts' | 'modeController' | 'suggestionList' | 'suggestionsView'>;
  openTabs: Pick<OpenTabs, 'clear'>;
  appliedTheme: Pick<AppliedThemeMode, 'mode'>;
}

// A request that retries once when nothing answers in time.
interface SuggestionRequestOptions extends RequestSuggestionsOptions {
  retryCount?: number;
}

// The request a settle wait was started for.
interface SettleContext {
  query: string;
  requestSeq: number;
}

function createSuggestionsController(deps: SuggestionsControllerDeps) {
  const {
    appliedTheme,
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
    setVisibleThemeMode,
    webAppearance,
    shouldSwitchMatchedTabSuggestion,
    resultActivation,
    navigateToQuery,
    suggestionsContainer,
    suggestionItems,
    refreshTabsForSearchContext,
    isSlashCommandInput,
    isModeCommand,
    getPageModeCommand,
    getScopedThemeMode,
    applyThemeMode,
    getCommandMatches,
    buildModeSuggestion,
    buildPageModeSuggestion,
    buildCommandSuggestion,
    getDirectUrlSuggestion,
    quickNavigation,
    formatMessage,
    getMatchedOpenTabIdForSuggestion,
    filterBlacklistedSuggestions,
    getUrlDisplay,
    limitSuggestionsForDisplay,
    t,
    warmIconCache,
    setSuggestionsVisible,
    openTabs
  } = deps;


  let lastRenderedActionContextKey = '';
  // Hidden from the background; the input's focus or typing shows them again.
  let searchSuggestionsDismissed = false;


  function clearScopeTabHint(): void {
    if (searchBox.modeController) {
      searchBox.modeController.setTabHintVisible(false);
    }
  }

  function setScopeTabHint(provider: InputModeProvider | null): void {
    if (searchBox.modeController) {
      searchBox.modeController.setTabHintVisible(true, provider);
    }
  }

  function getAutoHighlightIndex(): number {
    return searchBox.suggestionsView ? searchBox.suggestionsView.getAutoHighlightIndex() : -1;
  }

  function getSuggestionUpdateKind(options: Parameters<typeof SuggestionActionModel.getSuggestionUpdateKind>[0]) {
    return SUGGESTION_ACTION_MODEL.getSuggestionUpdateKind({
      ...(options || {}),
      includeDebugReasons: Boolean(settings.get(tabRankScoreDebug))
    });
  }

  function getSuggestionActionContextKey(options: Parameters<typeof SuggestionActionModel.getActionContextKey>[0]): string {
    return SUGGESTION_ACTION_MODEL.getActionContextKey(options);
  }

  function activateRenderedSuggestion(
    suggestion: Suggestion,
    query: string,
    event: MouseEvent,
    index: number,
    item: SuggestionElement
  ): void {
    if (suggestion.type === 'commandNewTab') {
      LumnoMessaging.sendBackgroundMessage(chrome.runtime, { action: 'openNewTab' });
      return;
    }
    if (suggestion.type === 'commandSettings') {
      LumnoMessaging.sendBackgroundMessage(chrome.runtime, { action: 'openOptionsPage' });
      return;
    }
    if (suggestion.type === 'modeSwitch') {
      setVisibleThemeMode(suggestion.nextMode);
      searchBox.focusInput();
      return;
    }
    const pageMode = getPageModeCommandForType(suggestion.type);
    if (pageMode) {
      void settings.set(pageMode.setting, pageMode.setting.parse(suggestion.nextEnabled));
      searchBox.focusInput();
      return;
    }
    if (suggestion.type === 'webAppearanceSwitch') {
      webAppearance.set(suggestion.nextMode);
      searchBox.focusInput();
      return;
    }
    if (Number.isInteger(index) && shouldSwitchMatchedTabSuggestion(suggestion)) {
      resultActivation.openMatchedTab(suggestion, event, item, query);
      return;
    }
    if (resultActivation.opensInBackground(event) && suggestion.url) {
      resultActivation.openUrl(suggestion, query, event);
      return;
    }
    if (suggestion.forceSearch && suggestion.searchQuery) {
      navigateToQuery(suggestion.searchQuery, true, resultActivation.getDisposition(event));
      return;
    }
    resultActivation.openUrl(suggestion, query, event);
  }

  function scrollSelectedSuggestionIntoView(direction: 'up' | 'down', didWrap: boolean): void {
    if (!suggestionsContainer || searchResults.selectedIndex < 0) {
      return;
    }
    const item = suggestionItems[searchResults.selectedIndex];
    SUGGESTION_NAVIGATION.scrollItemIntoView(suggestionsContainer, item, {
      direction,
      didWrap,
      inset: 8
    });
  }

  function requestTabsAndRender(): void {
    openTabs.clear();
    clearSearchSuggestions();
  }

  // The open tabs list shows its ranking reasons while the debug flag is on.
  settings.subscribe(tabRankScoreDebug, () => {
    if (!searchQuery.text || !searchQuery.text.trim()) {
      requestTabsAndRender();
    }
  });

  function refreshTabsIfIdle(): void {
    if (!searchQuery.text || !searchQuery.text.trim()) {
      refreshTabsForSearchContext(() => {});
      clearSearchSuggestions();
    }
  }

  function clearSearchSuggestions(): void {
    directNavigationSettleController.cancel();
    releaseSuggestionsHeight(suggestionsContainer, window);
    searchMode.clearHints();
    clearScopeTabHint();
    searchBox.suggestionList.setState({ shown: { kind: 'nothing' } });
    searchResults.show([]);
    searchResults.setLastResponse([]);
    searchResults.select(-1);
    lastRenderedActionContextKey = '';
  }

  function dismissSearchSuggestionsFromBackground(): void {
    searchAutocomplete.restoreTyped();
    searchSuggestionsDismissed = true;
    suggestionSource.cancel();
    clearSearchSuggestions();
  }

  function forgetSuggestionsDismissal(): void {
    searchSuggestionsDismissed = false;
  }

  function restoreDismissedSearchSuggestions(): boolean {
    if (!searchSuggestionsDismissed || !searchBox.inputParts) {
      return false;
    }
    const rawValue = String(searchBox.inputParts.input.value || '');
    const query = rawValue.trim();
    searchSuggestionsDismissed = false;
    if (!query) {
      return false;
    }
    searchQuery.set(rawValue, query);
    if (!searchMode.local && isSlashCommandInput(query)) {
      renderSuggestions([], query);
      return true;
    }
    requestSuggestions(query, { immediate: true });
    return true;
  }

  function renderSuggestions(
    suggestions: Suggestion[],
    query: string,
    options?: { pendingRemote?: boolean }
  ): Promise<void> | undefined {
    if (searchSuggestionsDismissed) {
      return undefined;
    }
    if (!query) {
      clearSearchSuggestions();
      return undefined;
    }
    searchResults.setLastResponse(suggestions);

    return loadShortcutRules().then((rules) => {
      const view = searchBox.suggestionsView;
      if (searchSuggestionsDismissed || query !== searchQuery.text || !view) {
        return;
      }
      const inputValue = searchBox.inputParts ? searchBox.inputParts.input.value : '';
      const rawTagInput = (searchQuery.raw || inputValue || '').trim();
      const localSearchQueryModeActive = Boolean(searchMode.local && String(query || '').trim());
      const slashCommandModeActive = !localSearchQueryModeActive && isSlashCommandInput(rawTagInput);
      const modeCommandActive = slashCommandModeActive && isModeCommand(rawTagInput);
      const pageModeCommand = slashCommandModeActive ? getPageModeCommand(rawTagInput) : null;
      const toggleCommandActive = modeCommandActive || Boolean(pageModeCommand);
      if (modeCommandActive) {
        // The command shows the stored theme, which another page may have changed.
        const storedMode = getScopedThemeMode();
        if (storedMode !== appliedTheme.mode) {
          applyThemeMode(storedMode);
        }
      }
      const commandMatches = (slashCommandModeActive && !toggleCommandActive)
        ? getCommandMatches(rawTagInput)
        : [];
      const hasCommand = commandMatches.length > 0;
      const preSuggestions: Suggestion[] = [];
      if (modeCommandActive) {
        preSuggestions.push(buildModeSuggestion());
      } else if (pageModeCommand) {
        preSuggestions.push(buildPageModeSuggestion(pageModeCommand));
      } else if (slashCommandModeActive) {
        commandMatches.forEach((command) => {
          preSuggestions.push(buildCommandSuggestion(command));
        });
      } else if (!localSearchQueryModeActive) {
        const directUrlSuggestion = getDirectUrlSuggestion(query);
        if (directUrlSuggestion) {
          preSuggestions.push(directUrlSuggestion);
        }
        const keywordSuggestions = quickNavigation.keywordRows(query, rules);
        preSuggestions.push(...keywordSuggestions);
      }

      const newTabSuggestion: Suggestion | null = (localSearchQueryModeActive ||
          slashCommandModeActive || toggleCommandActive)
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

      const defaultSuggestions = [
        ...preSuggestions,
        newTabSuggestion,
        ...suggestions
      ].filter((item): item is Suggestion => Boolean(item));
      let groupedDefaultSuggestions = defaultSuggestions;
      if (settings.get(searchResultPriority) !== 'search') {
        groupedDefaultSuggestions = SearchEngineSuggestions.groupSearchSuggestionsByKind(defaultSuggestions, {
          searchFirst: false
        });
      }

      let allSuggestions = localSearchQueryModeActive
        ? suggestions.filter((item) => (
          item &&
          searchMode.local &&
          item.type === searchMode.local.sourceType
        ))
        : (slashCommandModeActive ? [...preSuggestions] : (toggleCommandActive ? [...preSuggestions] : groupedDefaultSuggestions));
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
      allSuggestions = filterBlacklistedSuggestions(allSuggestions, query);
      const hasDirectUrlSuggestion = preSuggestions.some((suggestion) => (
        suggestion && suggestion.type === 'directUrl'
      ));
      if (settings.get(searchResultPriority) === 'search' &&
          !localSearchQueryModeActive &&
          !slashCommandModeActive &&
          !toggleCommandActive &&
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
      let primarySuggestion: Suggestion | null = null;
      if (!localSearchQueryModeActive && !slashCommandModeActive && !toggleCommandActive && !hasCommand) {
        const rankedSlate = SearchSuggestionSlate.rankSearchSuggestionSlate(allSuggestions, {
          query,
          rawQuery: searchQuery.raw,
          preferAutocompleteFirst: settings.get(searchResultPriority) !== 'search',
          onlyKeywordSuggestions,
          autocompleteSuggestions: keywordSuggestionState.autocompleteSuggestions,
          matchers: {
            promoteStrongNavigationMatch: searchMatching.promoteStrongNavigationMatch,
            getAutocompleteCandidate: (list, rawQuery) => searchAutocomplete.getCandidate(list, rawQuery),
            getUrlDisplay,
            filterSuggestions: (list) => filterBlacklistedSuggestions(list, query)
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
      } else if (pageModeCommand) {
        searchAutocomplete.clear();
        searchMode.clearHints();
        clearScopeTabHint();
        primaryHighlightIndex = 0;
        primaryHighlightReason = pageModeCommand.type;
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
      allSuggestions = limitSuggestionsForDisplay(allSuggestions, {
        uncapped: slashCommandModeActive
      });
      const emptyMessage = slashCommandModeActive && allSuggestions.length === 0
        ? t('slash_command_empty', '无匹配命令')
        : (localSearchQueryModeActive && allSuggestions.length === 0
          ? t('overlay_empty_result', '无匹配结果')
          : '');

      const actionContextKey = getSuggestionActionContextKey({
        primaryHighlightIndex,
        primaryHighlightReason,
        onlyKeywordSuggestions,
        primarySuggestion
      });
      const updateKind = getSuggestionUpdateKind({
        actionContextKey,
        lastRenderedActionContextKey,
        currentSuggestions: searchResults.rows,
        allSuggestions
      });
      const canAppend = updateKind === 'append';
      const startIndex = canAppend ? searchResults.rows.length : 0;

      searchResults.show(allSuggestions, query);
      lastRenderedActionContextKey = actionContextKey;
      if (updateKind !== 'highlight') {
        warmIconCache(allSuggestions.filter((item) => (
          item && item.type !== 'directUrl'
        )));
      }
      searchBox.suggestionList.setState({ shown: { kind: 'suggestions', payload: {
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
      // Any answer but rows shown while suggestions are pending lets the
      // list take its own height, and the frame follows it.
      const heightReleased = !(options && options.pendingRemote) &&
        releaseSuggestionsHeight(suggestionsContainer, window);
      if (updateKind !== 'highlight' || heightReleased) {
        setSuggestionsVisible(true);
      }
    });
  }

  function renderPendingSuggestions(query: string): void {
    void renderSuggestions(searchResults.lastResponse, query);
  }

  // Shows results saved before a reload exactly as they were. Replies to
  // requests made before this are dropped, so they cannot replace them.
  // Resolves once the results are rendered.
  function showSuggestionSnapshot(suggestions: Suggestion[], query: string, selectedIndex: number): Promise<void> {
    suggestionSource.cancel();
    directNavigationSettleController.cancel();
    searchQuery.setText(query);
    searchResults.select(selectedIndex);
    return Promise.resolve(renderSuggestions(suggestions, query));
  }

  const DIRECT_NAVIGATION_SETTLE_DELAY_MS = 120;
  const directNavigationSettleController =
    NEWTAB_DIRECT_NAVIGATION_SETTLE.createDirectNavigationSettleController<SettleContext>({
      delayMs: DIRECT_NAVIGATION_SETTLE_DELAY_MS,
      onSettle: ({ query, requestSeq }) => {
        if (!searchResults.isCurrentRequest(requestSeq) || query !== searchQuery.text) {
          return;
        }
        renderPendingSuggestions(query);
      }
    });

  function requestSuggestions(query: string, options?: SuggestionRequestOptions): void {
    searchQuery.setText(query);
    const requestLocalSearchScope = searchMode.local;
    if (!requestLocalSearchScope && isSlashCommandInput(query)) {
      void renderSuggestions([], query);
      return;
    }
    const immediate = options && options.immediate;
    const deferInitialDirectNavigationRender = Boolean(
      options && options.deferInitialDirectNavigationRender
    );
    const retryCount = options && Number(options.retryCount) > 0 ? Number(options.retryCount) : 0;
    const requestStartedAt = Date.now();
    const requestQuery = searchQuery.text;
    const requestSearchFirst = settings.get(searchResultPriority) === 'search';
    const showExactSearchPendingState = requestSearchFirst &&
      !requestLocalSearchScope &&
      !getDirectUrlSuggestion(requestQuery);
    directNavigationSettleController.cancel();
    // A list of another query's results keeps its height until this
    // query's full answer.
    if (!requestLocalSearchScope && searchResults.rows.length > 0 && suggestionsContainer &&
        suggestionsContainer.getAttribute('data-visible') === 'true') {
      holdSuggestionsHeight(suggestionsContainer, window);
    }
    // Shown with the local results until this query's suggestions arrive,
    // in the rows the list already had.
    const shownRowCount = searchResults.rows.length;
    const carriedEngineSuggestions = SearchEngineSuggestions.carryOverEngineSuggestions(
      searchResults.lastEngineResponse,
      requestQuery,
      suggestionSource.lastEngineQuery
    );
    const fitCarried = (localCount: number) => SearchEngineSuggestions.fitCarriedEngineSuggestions(
      carriedEngineSuggestions,
      shownRowCount,
      localCount
    );
    if (showExactSearchPendingState) {
      void renderSuggestions(fitCarried(0), requestQuery, { pendingRemote: true });
    }
    let localFailed = false;
    const requestSeq = suggestionSource.request({
      query: requestQuery,
      context: 'newtab',
      sourceTypes: requestLocalSearchScope ? [requestLocalSearchScope.sourceType] : undefined,
      searchFirst: requestSearchFirst,
      lateAfterMs: immediate ? 1200 : 1300
    }, {
      onLocal(rows) {
        directNavigationSettleController.cancel();
        const localSuggestions: Suggestion[] = rows;
        if (requestLocalSearchScope) {
          void renderSuggestions(localSuggestions, requestQuery);
          return null;
        }
        if (!showExactSearchPendingState) {
          void renderSuggestions(
            [...localSuggestions, ...fitCarried(localSuggestions.length)],
            requestQuery,
            { pendingRemote: true }
          );
        }
        refreshTabsForSearchContext(() => {});
        return (requestSearchFirst || immediate) ? 0 : Math.max(0, 120 - (Date.now() - requestStartedAt));
      },
      onLocalFailed() {
        localFailed = true;
        directNavigationSettleController.cancel();
        renderPendingSuggestions(requestQuery);
      },
      // A worker that has just woken may miss the first request.
      onLocalLate() {
        if (retryCount < 1) {
          requestSuggestions(requestQuery, { immediate: true, retryCount: retryCount + 1 });
          return;
        }
        renderPendingSuggestions(requestQuery);
      },
      onRemote(rows, localRows) {
        const answer: Suggestion[] = rows || localRows;
        void renderSuggestions(answer, requestQuery);
      }
    });
    if (deferInitialDirectNavigationRender && !localFailed) {
      directNavigationSettleController.schedule({
        query: requestQuery,
        requestSeq
      });
    }
  }


  // The rows read their labels in the page's language.
  locale.store.subscribe(() => {
    if (searchQuery.text && searchQuery.text.trim()) {
      void renderSuggestions(searchResults.lastResponse, searchQuery.text);
    }
  });
  // A new mode's rows replace the ones shown; leaving a mode while keeping
  // the query marks the shown rows stale until the new mode's rows render.
  modeActions.events.on('resultsCleared', () => clearSearchSuggestions());
  modeActions.events.on('resultsInvalidated', () => searchResults.invalidateRendered());

  return {
    getAutoHighlightIndex,
    activateRenderedSuggestion,
    scrollSelectedSuggestionIntoView,
    requestTabsAndRender,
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
  };
}

type SuggestionsController = ReturnType<typeof createSuggestionsController>;

export { createSuggestionsController };
export type { SuggestionsController, SuggestionsControllerDeps };
