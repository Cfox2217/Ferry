// What the page does when a search setting changes while it is open; the
// search modules read the settings themselves.
import { simpleModeEnabled } from '../../domain/settings/appearance';
import { overlayTabPriority } from '../../domain/settings/overlay-panel';
import {
  faviconEnhancedFetchEnabled,
  faviconRequestBlacklist,
  numberShortcutInstantEnabled,
  searchBlacklist,
  searchResultDisplayLimit,
  searchResultPriority
} from '../../domain/settings/search';
import type { SettingsStore } from '../../platform/settings-store';
import type { Suggestion } from '../../shared/react/search/suggestion-list/types';
import type { DefaultSearchEngine } from '../../shared/search-panel/default-engine';
import * as SuggestionNavigation from '../../shared/search/suggestion-navigation';
import type { RenderSuggestions, RequestSuggestions } from './search-types';
import type { SearchQuery } from '../../shared/search-panel/search-query';
import type { SearchResults } from '../../shared/search-panel/search-results';
import type { SearchBoxParts } from './search-box-parts';


interface SearchSettingsSyncDeps {
  searchResults: SearchResults<Suggestion>;
  searchQuery: SearchQuery;
  settings: Pick<SettingsStore, 'get' | 'subscribe'>;
  searchEngine: Pick<DefaultSearchEngine, 'store'>;
  renderSuggestions: RenderSuggestions;
  requestSuggestions: RequestSuggestions;
  scheduleBookmarkReloadIfVisible(): void;
  refreshThemeAwareFavicons?(): void;
  searchBox: Pick<SearchBoxParts, 'modeController'>;
  suggestionsContainer: HTMLElement;
}

function createSearchSettingsSync(deps: SearchSettingsSyncDeps): void {
  const {
    suggestionsContainer,
    searchBox,
    searchResults,
    searchQuery,
    settings,
    searchEngine,
    renderSuggestions,
    requestSuggestions,
    scheduleBookmarkReloadIfVisible,
    refreshThemeAwareFavicons
  } = deps;


  function redrawSuggestions(): void {
    if (searchQuery.text) {
      renderSuggestions(searchResults.lastResponse, searchQuery.text);
    }
  }

  // These settings change which suggestions show, so they refresh at once.
  function refreshSuggestions(): void {
    if (searchQuery.text && searchQuery.text.trim()) {
      requestSuggestions(searchQuery.text, { immediate: true });
    }
  }

  settings.subscribe([searchResultDisplayLimit, simpleModeEnabled], redrawSuggestions);
  settings.subscribe(numberShortcutInstantEnabled, () => {
    SuggestionNavigation.cancelNumberShortcuts(suggestionsContainer);
  });
  settings.subscribe([faviconRequestBlacklist, faviconEnhancedFetchEnabled], () => {
    scheduleBookmarkReloadIfVisible();
    if (refreshThemeAwareFavicons) {
      refreshThemeAwareFavicons();
    }
    if (searchBox.modeController) {
      searchBox.modeController.refreshModeMenu();
    }
  });
  searchEngine.store.subscribe(refreshSuggestions);
  settings.subscribe([
    searchResultPriority,
    overlayTabPriority,
    searchBlacklist,
    faviconRequestBlacklist,
    faviconEnhancedFetchEnabled
  ], refreshSuggestions);
}

export { createSearchSettingsSync };
export type { SearchSettingsSyncDeps };
