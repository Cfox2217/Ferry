// What the page does when a search setting changes while it is open; the
// search modules read the settings themselves.
import { overlayTabPriority } from '../../domain/settings/overlay-panel';
import { faviconEnhancedFetchEnabled } from '../../domain/settings/search';
import type { SettingsStore } from '../../platform/settings-store';
import type { DefaultSearchEngine } from '../../shared/search-panel/default-engine';
import type { RequestSuggestions } from './search-types';
import type { SearchQuery } from '../../shared/search-panel/search-query';
import type { SearchBoxParts } from './search-box-parts';


interface SearchSettingsSyncDeps {
  searchQuery: SearchQuery;
  settings: Pick<SettingsStore, 'get' | 'subscribe'>;
  searchEngine: Pick<DefaultSearchEngine, 'store'>;
  requestSuggestions: RequestSuggestions;
  scheduleBookmarkReloadIfVisible(): void;
  refreshThemeAwareFavicons?(): void;
  searchBox: Pick<SearchBoxParts, 'modeController'>;
}

function createSearchSettingsSync(deps: SearchSettingsSyncDeps): void {
  const {
    searchBox,
    searchQuery,
    settings,
    searchEngine,
    requestSuggestions,
    scheduleBookmarkReloadIfVisible,
    refreshThemeAwareFavicons
  } = deps;


  // These settings change which suggestions show, so they refresh at once.
  function refreshSuggestions(): void {
    if (searchQuery.text && searchQuery.text.trim()) {
      requestSuggestions(searchQuery.text, { immediate: true });
    }
  }

  settings.subscribe(faviconEnhancedFetchEnabled, () => {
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
    overlayTabPriority,
    faviconEnhancedFetchEnabled
  ], refreshSuggestions);
}

export { createSearchSettingsSync };
export type { SearchSettingsSyncDeps };
