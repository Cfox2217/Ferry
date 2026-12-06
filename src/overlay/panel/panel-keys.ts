// Keys inside the panel: Tab into modes and autocomplete, the input's
// keydown, and navigating, opening and deleting results.
import type { ImeKeyEvent, ImeKeyGuard } from '../../domain/search/ime-key-guard';
import type { SuggestionInputPreview } from '../../domain/search/suggestion-input-preview';
import type { SuggestionLike } from '../../domain/search/types';
import * as LumnoMessaging from '../../platform/messaging';
import type { SuggestionElement } from '../../shared/react/search/suggestion-list/types';
import type { ActivationEvent } from './result-activation';
import type { OverlaySuggestion } from './types';
import type { SearchQuery } from '../../shared/search-panel/search-query';
import type { SearchAutocomplete } from '../../shared/search-panel/autocomplete';
import type { SearchMode } from '../../shared/search-panel/search-mode';
import type { SearchResults } from '../../shared/search-panel/search-results';
import type { SearchMatching } from '../../shared/search-panel/matching';
import type { SearchModeActions } from '../../shared/search-panel/mode-actions';
import type { SuggestionModifiers } from '../../shared/search-panel/suggestion-modifiers';
import * as SEARCH_INPUT_HISTORY from '../../domain/search/search-input-history';
import * as SUGGESTION_NAVIGATION from '../../shared/search/suggestion-navigation';
import type { ResultActivation } from '../../shared/search-panel/result-activation';
import type { SearchModeMenu } from '../../shared/search-panel/mode-menu';
import type { QuickNavigation } from '../../shared/search-panel/quick-navigation';
import { SearchTabKey } from '../../shared/search-panel/tab-key';
import type { OverlayPanelElements } from './panel-elements';

interface PanelKeysDeps {
  suggestionModifiers: SuggestionModifiers;
  modeActions: SearchModeActions;
  searchMatching: SearchMatching;
  searchResults: SearchResults<OverlaySuggestion>;
  searchMode: SearchMode;
  searchAutocomplete: SearchAutocomplete;
  searchQuery: SearchQuery;
  modeMenu: Pick<SearchModeMenu, 'openFromDoubleTab'>;
  activateOpenTabsSearchMode(options?: { deferPrefixEntry?: boolean; preserveModeMenuDoubleTab?: boolean }): void;
  requestOverlaySearchSuggestions(query: string): void;
  clearSearchSuggestions(): void;
  clearOpenTabsSearchMode(): void;
  // Whether a key belongs to an IME composition and is not the page's.
  imeKeyGuard: Pick<ImeKeyGuard, 'shouldIgnoreKeydown'>;
  // The rendered rows, in list order.
  suggestionItems: SuggestionElement[];
  removeOverlay(overlay: HTMLElement | null): void;
  closeOverlayWithMotion(overlay: HTMLElement | null): void;
  scrollSelectedSuggestionIntoView(direction: 'up' | 'down', didWrap: boolean): void;
  finishOverlayResultActivation(event: ActivationEvent | null, canOpenInBackground: boolean): boolean;
  resultActivation: ResultActivation;
  quickNavigation: Pick<QuickNavigation, 'resolve'>;
  // The search suggestion the arrows show in the input.
  suggestionInputPreview: SuggestionInputPreview;
  elements: Pick<OverlayPanelElements, 'inputHistoryController' | 'inputModeController' | 'overlay' | 'searchInput' | 'suggestionsContainer'>;
  shouldSwitchMatchedTabSuggestion(suggestion: SuggestionLike | null, index: number): boolean;
}

// The IME guard holds back the Enter that commits a candidate by comparing
// the key's target with the field that composed. Keys reach the panel at the
// page's window, where their target is the overlay host, so a key is read as
// the input's while the input holds the focus inside the panel.
function asInputKey(e: KeyboardEvent, input: HTMLInputElement): ImeKeyEvent {
  const root = input.getRootNode();
  const focused = 'activeElement' in root ? root.activeElement : null;
  return focused === input
    ? { key: e.key, code: e.code, isComposing: e.isComposing, keyCode: e.keyCode, which: e.which, target: input }
    : e;
}

function createPanelKeys(deps: PanelKeysDeps) {
  const {
    shouldSwitchMatchedTabSuggestion,
    elements,
    suggestionInputPreview,
    suggestionModifiers,
    modeActions,
    searchMatching,
    searchResults,
    searchMode,
    searchAutocomplete,
    searchQuery,
    modeMenu,
    activateOpenTabsSearchMode,
    requestOverlaySearchSuggestions,
    clearSearchSuggestions,
    clearOpenTabsSearchMode,
    imeKeyGuard,
    suggestionItems,
    closeOverlayWithMotion,
    scrollSelectedSuggestionIntoView,
    finishOverlayResultActivation,
    resultActivation,
    quickNavigation
  } = deps;

  // Tab: the mode menu, a typed trigger's mode, or the shown completion;
  // true when it was used.
  const handleTabKey = new SearchTabKey({
    query: searchQuery,
    mode: searchMode,
    autocomplete: searchAutocomplete,
    matching: searchMatching,
    actions: modeActions,
    modeMenu,
    preview: suggestionInputPreview,
    surface: {
      getInput: () => elements.searchInput,
      getModeController: () => elements.inputModeController,
      getSelectedRow: getSelectedSuggestion,
      onEmptyTab: () => {
        activateOpenTabsSearchMode({ deferPrefixEntry: true, preserveModeMenuDoubleTab: true });
      }
    }
  }).handle;

  // Backspace in an empty input removes the mode tag, unless the tag asks
  // for a second press first.
  // Set while a history step replays the input's events.
  let applyingInputHistory = false;

  function isApplyingInputHistory(): boolean {
    return applyingInputHistory;
  }

  function shouldRemoveSearchModeTagOnBackspace(event: KeyboardEvent): boolean {
    if (!elements.inputModeController ||
        typeof elements.inputModeController.shouldRemoveModeTagOnBackspace !== 'function') {
      return true;
    }
    const shouldRemove = elements.inputModeController.shouldRemoveModeTagOnBackspace(event);
    if (!shouldRemove) {
      event.preventDefault();
    }
    return shouldRemove;
  }

  function handleSearchInputKeydown(e: KeyboardEvent): void {
    const input = elements.searchInput;
    if (!input) {
      return;
    }
    suggestionModifiers.syncFromEvent(e);
    if (!e.metaKey && !e.ctrlKey && !e.altKey) {
      e.stopPropagation();
    }
    // An open scope menu closes first and leaves the scope as it is.
    if (e.key === 'Escape' && elements.inputModeController &&
        elements.inputModeController.closeModeMenu(false)) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    // Then the text typed before the arrows showed a suggestion comes back.
    if (e.key === 'Escape' && suggestionInputPreview.restore(input, searchQuery.raw)) {
      e.preventDefault();
      e.stopPropagation();
      searchResults.select(-1);
      return;
    }
    // Leaving the scope lists the query's ordinary results.
    if (e.key === 'Escape' && searchMode.local) {
      e.preventDefault();
      e.stopPropagation();
      modeActions.clearLocalSearchScope();
      const fallbackQuery = input.value.trim();
      if (fallbackQuery) {
        requestOverlaySearchSuggestions(fallbackQuery);
      } else {
        clearSearchSuggestions();
      }
      return;
    }
    if (e.key === 'Escape' && searchMode.openTabs) {
      e.preventDefault();
      e.stopPropagation();
      clearOpenTabsSearchMode();
      return;
    }
    if (e.key === 'Backspace' && searchMode.local && !input.value) {
      if (!shouldRemoveSearchModeTagOnBackspace(e)) {
        return;
      }
      modeActions.clearLocalSearchScope();
      clearSearchSuggestions();
      return;
    }
    if (e.key === 'Backspace' && searchMode.openTabs && !input.value) {
      if (!shouldRemoveSearchModeTagOnBackspace(e)) {
        return;
      }
      clearOpenTabsSearchMode();
      return;
    }
    if (imeKeyGuard.shouldIgnoreKeydown(asInputKey(e, input))) {
      return;
    }
    const inputHistoryDirection =
      SEARCH_INPUT_HISTORY.getShortcutDirection(e);
    if (inputHistoryDirection) {
      e.preventDefault();
      e.stopPropagation();
      if (elements.inputHistoryController) {
        const result = elements.inputHistoryController.move(
          inputHistoryDirection,
          input.value
        );
        if (result.handled) {
          applyingInputHistory = true;
          try {
            input.value = result.value;
            input.setSelectionRange(result.value.length, result.value.length);
            input.dispatchEvent(new Event('input', { bubbles: true }));
          } finally {
            applyingInputHistory = false;
          }
        }
      }
      return;
    }
    if (e.key === 'Tab') {
      handleTabKey(e);
      return;
    }
    const suggestionNavigationKey = getSuggestionNavigationKey(e);
    if (suggestionNavigationKey || e.key === 'Enter' || e.key === 'Escape') {
      if (suggestionNavigationKey) {
        e.stopPropagation();
      }
      if (e.isTrusted === true) {
        handleOverlayKeydown(e);
      }
      return;
    }
    searchAutocomplete.dismissOnKey(e);
    if (e.key !== 'Backspace' && !e.metaKey && !e.ctrlKey && !e.altKey &&
        !suggestionInputPreview.isActive()) {
      searchQuery.set(input.value);
    }
  }

  // Add keyboard navigation
  function getAutoHighlightIndex(): number {
    return suggestionItems.findIndex((item) => Boolean(item && item._xIsAutocompleteTop));
  }

  // The result row the arrows selected; null for none or an open tab.
  function getSelectedSuggestion(): OverlaySuggestion | null {
    const index = searchResults.selectedIndex;
    const item = suggestionItems[index];
    return item && item._xIsSearchSuggestion ? searchResults.rows[index] || null : null;
  }

  // Shows the selected search suggestion in the input, or what was typed
  // for any other row.
  function previewSelectedSuggestion(input: HTMLInputElement): void {
    suggestionInputPreview.show(input, getSelectedSuggestion(), searchQuery.raw);
  }

  function getSuggestionNavigationKey(event: KeyboardEvent): 'ArrowDown' | 'ArrowUp' | '' {
    return SUGGESTION_NAVIGATION.getSuggestionNavigationKey(event);
  }

  // Keys that belong to the overlay (see LumnoOverlayKeyboard), plus the
  // navigation, Enter and Escape keys forwarded by the input handler.
  function handleOverlayKeydown(e: KeyboardEvent): void {
    const input = elements.searchInput;
    if (!input) {
      return;
    }
    suggestionModifiers.syncFromEvent(e);
    if (imeKeyGuard.shouldIgnoreKeydown(asInputKey(e, input))) {
      return;
    }
    const suggestionNavigationKey = getSuggestionNavigationKey(e);
    searchAutocomplete.dismissOnKey(e);
    if (e.key === 'Escape' && elements.overlay) {
      closeOverlayWithMotion(elements.overlay);
    } else if (suggestionNavigationKey === 'ArrowDown') {
      e.preventDefault();
      if (suggestionItems.length === 0) {
        return;
      }
      let didWrap = false;
      if (searchResults.selectedIndex === -1) {
        // Move from auto highlight (or input) to next suggestion
        const autoIndex = getAutoHighlightIndex();
        const nextIndex = autoIndex >= 0 ? (autoIndex + 1) % suggestionItems.length : 0;
        searchResults.select(nextIndex);
        didWrap = autoIndex >= 0 && nextIndex === 0;
      } else {
        // Move to next suggestion
        const previousIndex = searchResults.selectedIndex;
        searchResults.select((searchResults.selectedIndex + 1) % suggestionItems.length);
        didWrap = previousIndex === suggestionItems.length - 1 && searchResults.selectedIndex === 0;
      }
      previewSelectedSuggestion(input);
      scrollSelectedSuggestionIntoView('down', didWrap);
      input.focus();
    } else if (suggestionNavigationKey === 'ArrowUp') {
      e.preventDefault();
      if (suggestionItems.length === 0) {
        return;
      }
      let didWrap = false;
      if (searchResults.selectedIndex === 0) {
        // Wrap from first suggestion to the last suggestion
        searchResults.select(suggestionItems.length - 1);
        didWrap = true;
      } else if (searchResults.selectedIndex === -1) {
        const autoIndex = getAutoHighlightIndex();
        if (autoIndex > 0) {
          searchResults.select(autoIndex - 1);
        } else if (autoIndex === 0) {
          searchResults.select(suggestionItems.length - 1);
          didWrap = true;
        } else {
          // Move from input to last suggestion
          searchResults.select(suggestionItems.length - 1);
          didWrap = true;
        }
      } else {
        // Move to previous suggestion
        searchResults.select(searchResults.selectedIndex - 1);
      }
      previewSelectedSuggestion(input);
      scrollSelectedSuggestionIntoView('up', didWrap);
      input.focus();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      // A suggestion the arrows show opens as its row; the query stays what
      // was typed.
      const query = (suggestionInputPreview.isActive()
        ? searchQuery.raw
        : input.value).trim();
      if (query && elements.inputHistoryController) {
        elements.inputHistoryController.record(query);
      }

      const inputValue = input.value;
      const autocompleteTypedQuery = suggestionInputPreview.isActive()
        ? null
        : searchAutocomplete.typedQueryFor(inputValue);
      const hasCurrentResults = searchResults.isRenderedFor(autocompleteTypedQuery ?? query);
      const activeSuggestionIndex = searchResults.selectedIndex >= 0
        ? searchResults.selectedIndex
        : (hasCurrentResults ? getAutoHighlightIndex() : -1);
      if (activeSuggestionIndex >= 0 && suggestionItems[activeSuggestionIndex]) {
        // Check if we're showing search suggestions or tab suggestions
        const activeItem = suggestionItems[activeSuggestionIndex];
        const isSearchSuggestion = Boolean(activeItem._xIsSearchSuggestion);
        let canKeepOverlayOpen = false;

        if (isSearchSuggestion && searchResults.rows[activeSuggestionIndex]) {
          const selectedSuggestion = searchResults.rows[activeSuggestionIndex];
          if (shouldSwitchMatchedTabSuggestion(selectedSuggestion, activeSuggestionIndex)) {
            resultActivation.openMatchedTab(selectedSuggestion, e, activeItem, query);
            canKeepOverlayOpen = Boolean(selectedSuggestion.url);
          } else if (selectedSuggestion.forceSearch && selectedSuggestion.searchQuery) {
            if (resultActivation.opensInBackground(e) && selectedSuggestion.url) {
              resultActivation.openUrl(selectedSuggestion, query, e);
            } else {
              LumnoMessaging.sendBackgroundMessage(chrome.runtime, {
                action: 'searchOrNavigate',
                query: selectedSuggestion.searchQuery,
                forceSearch: true,
                disposition: resultActivation.getDisposition(e)
              });
            }
            canKeepOverlayOpen = Boolean(selectedSuggestion.url);
          } else {
            resultActivation.openUrl(selectedSuggestion, query, e);
            canKeepOverlayOpen = true;
          }
        } else if (!isSearchSuggestion) {
          // Switch to existing tab
          if (activeItem && typeof activeItem._xTabId === 'number') {
            LumnoMessaging.sendBackgroundMessage(chrome.runtime, {
              action: 'switchToTab',
              tabId: activeItem._xTabId
            });
          }
        }
        finishOverlayResultActivation(e, canKeepOverlayOpen);
      } else if (query) {
        if (searchMode.local || searchMode.openTabs) {
          return;
        }
        if (autocompleteTypedQuery !== null && searchAutocomplete.state && searchAutocomplete.state.url) {
          resultActivation.openUrl({
            url: searchAutocomplete.state.url,
            title: searchAutocomplete.state.title || '',
            type: 'autocomplete'
          }, query, e);
          finishOverlayResultActivation(e, true);
          return;
        }
        void quickNavigation.resolve(query).then((targetUrl) => {
          if (targetUrl) {
            LumnoMessaging.sendBackgroundMessage(chrome.runtime, {
              action: 'createTab',
              url: targetUrl,
              disposition: resultActivation.getDisposition(e)
            });
          } else {
            // Handle search or URL navigation
            LumnoMessaging.sendBackgroundMessage(chrome.runtime, {
              action: 'searchOrNavigate',
              query: query,
              disposition: resultActivation.getDisposition(e)
            });
          }
          finishOverlayResultActivation(e, true);
        });
      }
    }
  }

  function handleOverlayKeyup(e: KeyboardEvent): void {
    suggestionModifiers.syncFromEvent(e);
  }

  function isSearchInputActive(): boolean {
    const input = elements.searchInput;
    if (!input) {
      return false;
    }
    const searchRoot = input.getRootNode();
    const activeInRoot = 'activeElement' in searchRoot ? searchRoot.activeElement : null;
    return document.activeElement === input || activeInRoot === input;
  }

  return {
    isApplyingInputHistory,
    handleTabKey,
    handleSearchInputKeydown,
    getSuggestionNavigationKey,
    handleOverlayKeydown,
    handleOverlayKeyup,
    isSearchInputActive
  };
}

export { createPanelKeys };
export type { PanelKeysDeps };
