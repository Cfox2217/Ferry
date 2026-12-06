// What a click or key does on a result row: switch to its open tab, open
// its page, or copy its address. The rows tell of these through the
// results' row events.
import type { ResultActivation } from '../../shared/search-panel/result-activation';
import type { Suggestion, SuggestionElement } from '../../shared/react/search/suggestion-list/types';
import * as LumnoMessaging from '../../platform/messaging';
import type { ActivationEvent } from './result-activation';
import type { OverlayPanelElements } from './panel-elements';
import type { OverlaySuggestion } from './types';
import type { SuggestionsRender } from './suggestions-render';

interface RowActionsDeps {
  rowEvents: SuggestionsRender['rowEvents'];
  elements: Pick<OverlayPanelElements, 'overlay' | 'searchInput'>;
  resultActivation: ResultActivation;
  finishOverlayResultActivation(event: ActivationEvent | null, canOpenInBackground: boolean): boolean;
  shouldSwitchMatchedTabSuggestion(suggestion: Suggestion | null, index: number): boolean;
  copySearchResultUrl(url: string): void;
}

function createRowActions(deps: RowActionsDeps): void {
  const {
    rowEvents,
    elements,
    resultActivation,
    finishOverlayResultActivation,
    shouldSwitchMatchedTabSuggestion,
    copySearchResultUrl
  } = deps;

  // A click on a row: open its page or search with the default engine.
  function activateRenderedOverlaySuggestion(
    suggestion: Suggestion,
    query: string,
    event: MouseEvent,
    index: number,
    item: SuggestionElement
  ): void {
    if (!suggestion) {
      return;
    }
    if (shouldSwitchMatchedTabSuggestion(suggestion, index)) {
      resultActivation.openMatchedTab(suggestion, event, item, query);
      finishOverlayResultActivation(event, Boolean(suggestion.url));
      return;
    }
    if (suggestion.forceSearch && suggestion.searchQuery) {
      if (resultActivation.opensInBackground(event) && suggestion.url) {
        resultActivation.openUrl(suggestion, query, event);
      } else {
        LumnoMessaging.sendBackgroundMessage(chrome.runtime, {
          action: 'searchOrNavigate',
          query: suggestion.searchQuery,
          forceSearch: true,
          disposition: resultActivation.getDisposition(event)
        });
      }
    } else {
      resultActivation.openUrl(suggestion, query, event);
    }
    finishOverlayResultActivation(
      event,
      !(suggestion.forceSearch && !suggestion.url)
    );
  }

  // A click on an open tab row switches to it.
  function switchToOpenTab(tab: { id?: number; title?: string; url?: string; favIconUrl?: string } | null, event: MouseEvent): void {
    const suggestion: OverlaySuggestion = {
      type: 'openTab',
      title: tab && tab.title ? tab.title : '',
      url: tab && tab.url ? tab.url : '',
      favicon: tab && tab.favIconUrl ? tab.favIconUrl : '',
      _xMatchedTabId: tab && typeof tab.id === 'number' ? tab.id : undefined
    };
    const input = elements.searchInput;
    resultActivation.openMatchedTab(suggestion, event, null, input ? String(input.value || '').trim() : '');
    finishOverlayResultActivation(event, Boolean(suggestion.url));
  }

  rowEvents.on('activate', (row) => activateRenderedOverlaySuggestion(row.suggestion, row.query, row.event, row.index, row.item));
  rowEvents.on('switchTab', (row) => switchToOpenTab(row.tab, row.event));
  rowEvents.on('copyUrl', (row) => copySearchResultUrl(row.url));
}

export { createRowActions };
