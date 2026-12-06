// Requesting, rendering and activating search suggestions.
import type * as SuggestionActionModel from '../../domain/search/suggestion-action-model';
import type {
  Suggestion,
  SuggestionElement
} from '../../shared/react/search/suggestion-list/types';
import { holdSuggestionsHeight, releaseSuggestionsHeight } from '../../shared/search/suggestions-height-layout';
import type { FormatMessage, Translate } from '../newtab-types';
import type { SearchNavigation } from './search-navigation';
import type {
  RequestSuggestionsOptions
} from './search-types';
import * as SearchSuggestionSlate from '../../domain/search/utils/suggestion-slate';
import type { DefaultSearchEngine } from '../../shared/search-panel/default-engine';
import { simpleModeEnabled } from '../../domain/settings/appearance';
import type { SettingsStore } from '../../platform/settings-store';
import type { SearchQuery } from '../../shared/search-panel/search-query';
import type { SearchAutocomplete } from '../../shared/search-panel/autocomplete';
import type { SearchMode } from '../../shared/search-panel/search-mode';
import type { SearchResults } from '../../shared/search-panel/search-results';
import { getLocalSearchScopeTabHintProvider } from '../../shared/search-panel/labels';
import type { SearchLocale } from '../../shared/search-panel/labels';
import type { InputModeProvider } from '../../shared/search/input-mode/types';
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
  settings: Pick<SettingsStore, 'get'>;
  searchEngine: DefaultSearchEngine;
  getPageFaviconCandidateUrl(pageUrl: string): string;
  shouldSwitchMatchedTabSuggestion: SearchNavigation['shouldSwitchMatchedTabSuggestion'];
  resultActivation: ResultActivation;
  navigateToQuery: PageNavigation['navigateToQuery'];
  suggestionsContainer: HTMLElement;
  suggestionItems: SuggestionElement[];
  refreshTabsForSearchContext: SearchNavigation['refreshTabsForSearchContext'];
  getDirectUrlSuggestion: SearchNavigation['getDirectUrlSuggestion'];
  quickNavigation: Pick<QuickNavigation, 'keywordRows'>;
  formatMessage: FormatMessage;
  getMatchedOpenTabIdForSuggestion: SearchNavigation['getMatchedOpenTabIdForSuggestion'];
  getUrlDisplay(url: string | undefined): string;
  // The rows the list shows; `uncapped` keeps every command.
  limitSuggestionsForDisplay(list: Suggestion[], options: { uncapped: boolean }): Suggestion[];
  t: Translate;
  warmIconCache(list: Suggestion[]): void;
  setSuggestionsVisible(visible: boolean): void;
  searchBox: Pick<SearchBoxParts, 'focusInput' | 'inputParts' | 'modeController' | 'suggestionList' | 'suggestionsView'>;
  openTabs: Pick<OpenTabs, 'clear'>;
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
    return SUGGESTION_ACTION_MODEL.getSuggestionUpdateKind(options);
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
      const preSuggestions: Suggestion[] = [];
      if (!localSearchQueryModeActive) {
        const directUrlSuggestion = getDirectUrlSuggestion(query);
        if (directUrlSuggestion) {
          preSuggestions.push(directUrlSuggestion);
        }
        const keywordSuggestions = quickNavigation.keywordRows(query, rules);
        preSuggestions.push(...keywordSuggestions);
      }

      const newTabSuggestion: Suggestion | null = localSearchQueryModeActive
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

      // Quick-navigation rows first (a typed address, a browser page), then
      // the search action, then every local match in its ranked place.
      let allSuggestions = localSearchQueryModeActive
        ? suggestions.filter((item) => (
          item &&
          searchMode.local &&
          item.type === searchMode.local.sourceType
        ))
        : [
          ...preSuggestions,
          newTabSuggestion,
          ...suggestions
        ].filter((item): item is Suggestion => Boolean(item));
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

      const onlyKeywordSuggestions = SearchSuggestionSlate.areOnlySearchActionSuggestions(allSuggestions);

      let primaryHighlightIndex = -1;
      let primaryHighlightReason = 'none';
      let primarySuggestion: Suggestion | null = null;
      if (!localSearchQueryModeActive) {
        const rankedSlate = SearchSuggestionSlate.rankSearchSuggestionSlate(allSuggestions, {
          query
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
      } else {
        searchAutocomplete.clear();
        searchMode.clearHints();
        clearScopeTabHint();
        if (allSuggestions.length > 0) {
          primaryHighlightIndex = 0;
          primaryHighlightReason = 'localScope';
          primarySuggestion = allSuggestions[0];
        }
      }
      allSuggestions = limitSuggestionsForDisplay(allSuggestions, {
        uncapped: false
      });
      const emptyMessage = localSearchQueryModeActive && allSuggestions.length === 0
        ? t('overlay_empty_result', '无匹配结果')
        : '';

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
        emptyArt: 'noResults'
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
    const immediate = options && options.immediate;
    const deferInitialDirectNavigationRender = Boolean(
      options && options.deferInitialDirectNavigationRender
    );
    const retryCount = options && Number(options.retryCount) > 0 ? Number(options.retryCount) : 0;
    const requestQuery = searchQuery.text;
    directNavigationSettleController.cancel();
    // A list of another query's results keeps its height until this
    // query's full answer.
    if (!requestLocalSearchScope && searchResults.rows.length > 0 && suggestionsContainer &&
        suggestionsContainer.getAttribute('data-visible') === 'true') {
      holdSuggestionsHeight(suggestionsContainer, window);
    }
    let localFailed = false;
    const requestSeq = suggestionSource.request({
      query: requestQuery,
      context: 'newtab',
      sourceTypes: requestLocalSearchScope ? [requestLocalSearchScope.sourceType] : undefined,
      lateAfterMs: immediate ? 1200 : 1300
    }, {
      onLocal(rows) {
        directNavigationSettleController.cancel();
        const localSuggestions: Suggestion[] = rows;
        if (requestLocalSearchScope) {
          void renderSuggestions(localSuggestions, requestQuery);
          return;
        }
        void renderSuggestions([...localSuggestions], requestQuery, { pendingRemote: true });
        refreshTabsForSearchContext(() => {});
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
