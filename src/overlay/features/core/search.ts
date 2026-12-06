// The search's owners: the query, results, mode and autocomplete, the
// suggestion source and modifiers, the matching, the default engine, and the
// number shortcuts.
import type { SuggestionElement } from '../../../shared/react/search/suggestion-list/types';
import type { NumberShortcutOptions } from '../../../shared/search/suggestion-navigation';
import { DefaultSearchEngine } from '../../../shared/search-panel/default-engine';
import { numberShortcutInstantEnabled } from '../../../domain/settings/search';
import { SearchQuery } from '../../../shared/search-panel/search-query';
import { SuggestionSource } from '../../../shared/search-panel/suggestion-source';
import { SuggestionModifiers } from '../../../shared/search-panel/suggestion-modifiers';
import { createColorScheme } from '../../../shared/ui/color-scheme';
import { SearchMatching } from '../../../shared/search-panel/matching';
import { SearchResults } from '../../../shared/search-panel/search-results';
import { SearchMode } from '../../../shared/search-panel/search-mode';
import { SearchAutocomplete } from '../../../shared/search-panel/autocomplete';
import type { OverlaySuggestion } from '../../panel/types';
import type { OverlayContext } from '../../app/context';
import type { SessionPart } from './session';

interface SearchPartDeps {
  session: SessionPart;
}

function createSearchPart(ctx: OverlayContext, deps: SearchPartDeps) {
  const { elements, settings } = ctx;
  const { getUrlDisplay, overlayToast, suggestionInputPreview } = deps.session;

  const searchQuery = new SearchQuery();
  const suggestionModifiers = new SuggestionModifiers(settings.store);
  const colorScheme = createColorScheme();
  const searchMatching = new SearchMatching({
    getUrlDisplay
  });
  const searchResults = new SearchResults<OverlaySuggestion>();
  const suggestionSource = new SuggestionSource(searchQuery, searchResults);
  const searchMode = new SearchMode();
  const searchAutocomplete = new SearchAutocomplete({
    settings: settings.store,
    query: searchQuery,
    getInput: () => elements.searchInput,
    preview: suggestionInputPreview,
    isModeActive: () => Boolean(searchMode.local),
    getUrlDisplay
  });
  const searchEngine = new DefaultSearchEngine(settings.store);
  const suggestionItems: SuggestionElement[] = [];

  const numberShortcutOptions: NumberShortcutOptions = {
    onHoldStart: function() {
      overlayToast.show(ctx.t(
        'search_number_jump_release_hint',
        'Release to show numbers'
      ), false, { duration: 0 });
    },
    onHoldEnd: overlayToast.hide,
    instantActive: () => settings.get(numberShortcutInstantEnabled)
  };

  return {
    colorScheme,
    numberShortcutOptions,
    searchAutocomplete,
    searchEngine,
    searchMatching,
    searchMode,
    searchQuery,
    searchResults,
    suggestionItems,
    suggestionModifiers,
    suggestionSource
  };
}

type SearchPart = ReturnType<typeof createSearchPart>;

export { createSearchPart };
export type { SearchPart };
