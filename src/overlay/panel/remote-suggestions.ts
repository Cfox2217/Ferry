// Requesting the local search rows and rendering each answer that is still
// current.
import type { SuggestionLike } from '../../domain/search/types';
import { holdSuggestionsHeight } from '../../shared/search/suggestions-height-layout';
import type { SearchQuery } from '../../shared/search-panel/search-query';
import type { SearchMode } from '../../shared/search-panel/search-mode';

import type { SearchResults } from '../../shared/search-panel/search-results';
import type { OverlaySuggestion } from './types';
import type { SuggestionSource } from '../../shared/search-panel/suggestion-source';
import type { OverlayPanelElements } from './panel-elements';
import type { LastRender } from './last-render';

interface SuggestionUpdateOptions {
  forceFullRerender?: boolean;
}

interface RemoteSuggestionsDeps {
  suggestionSource: SuggestionSource;
  searchResults: SearchResults<OverlaySuggestion>;
  searchMode: SearchMode;
  searchQuery: SearchQuery;
  updateSearchSuggestions(rows: SuggestionLike[], query: string, options?: SuggestionUpdateOptions): void;
  elements: Pick<OverlayPanelElements, 'suggestionsContainer'>;
  lastRender: LastRender;
}

function createRemoteSuggestions(deps: RemoteSuggestionsDeps) {
  const {
    lastRender,
    elements,
    suggestionSource,
    searchResults,
    searchMode,
    searchQuery,
    updateSearchSuggestions
  } = deps;

  const OVERLAY_FIRST_RESULT_REVEAL_DELAY_MS = 120;
  let firstResultRevealTimer: number | null = null;

  function clearFirstResultRevealTimer(): void {
    if (firstResultRevealTimer !== null) {
      window.clearTimeout(firstResultRevealTimer);
    }
    firstResultRevealTimer = null;
  }

  function isResultsListOpen(container: HTMLElement | null): container is HTMLElement {
    return Boolean(container &&
      container.getAttribute('data-collapsed') !== 'true' &&
      container.getAttribute('aria-hidden') !== 'true');
  }

  // Shows the last answer again while a request is pending; false while
  // the list is collapsed or hidden.
  function updatePendingSearchSuggestions(query: string): boolean {
    if (!isResultsListOpen(elements.suggestionsContainer)) {
      return false;
    }
    updateSearchSuggestions(searchResults.lastResponse, query);
    return true;
  }

  // Asks the worker for the rows and renders the answer while it is still
  // current.
  function requestOverlaySearchSuggestions(query: string): void {
    const requestQuery = String(query || '').trim();
    const requestLocalSearchScope = searchMode.local;
    if (!requestQuery) {
      return;
    }
    const requestStartedAt = Date.now();
    // The list keeps its height until this query's answer; the open tabs
    // list gives way at once.
    if (!requestLocalSearchScope && lastRender.query &&
        isResultsListOpen(elements.suggestionsContainer)) {
      holdSuggestionsHeight(elements.suggestionsContainer, window);
    }
    clearFirstResultRevealTimer();
    // The first rows shown when the list opened collapsed: the local ones
    // once their short wait ends.
    const settleFirstResultMix = (rows: OverlaySuggestion[]): void => {
      clearFirstResultRevealTimer();
      updateSearchSuggestions(rows, requestQuery);
    };
    const requestSeq = suggestionSource.request({
      query: requestQuery,
      context: 'overlay',
      sourceTypes: requestLocalSearchScope ? [requestLocalSearchScope.sourceType] : undefined,
      lateAfterMs: OVERLAY_FIRST_RESULT_REVEAL_DELAY_MS
    }, {
      onLocal(rows) {
        const localSuggestions: OverlaySuggestion[] = rows;
        if (requestLocalSearchScope) {
          updateSearchSuggestions(localSuggestions, requestQuery);
          return;
        }
        const container = elements.suggestionsContainer;
        const listCollapsed = Boolean(container && container.getAttribute('data-collapsed') === 'true');
        if (listCollapsed) {
          firstResultRevealTimer = window.setTimeout(() => {
            firstResultRevealTimer = null;
            if (!searchResults.isCurrentRequest(requestSeq) ||
                requestQuery !== searchQuery.text) {
              return;
            }
            settleFirstResultMix(localSuggestions);
          }, Math.max(0, OVERLAY_FIRST_RESULT_REVEAL_DELAY_MS - (Date.now() - requestStartedAt)));
        } else {
          updateSearchSuggestions([...localSuggestions], requestQuery);
        }
      },
      onLocalFailed() {
        updatePendingSearchSuggestions(requestQuery);
      }
    });
  }

  return {
    clearFirstResultRevealTimer,
    updatePendingSearchSuggestions,
    requestOverlaySearchSuggestions
  };
}

export { createRemoteSuggestions };
export type { RemoteSuggestionsDeps, SuggestionUpdateOptions };
