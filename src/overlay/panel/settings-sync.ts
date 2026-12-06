import type { OverlayThemeMode } from './overlay-theme-mode';
import { themeMode } from '../../domain/settings/appearance';
import {
  overlayFontFallback,
  overlayFontFamily,
  overlayOpenTabsDefaultVisible,
  overlaySizeMode,
  overlayTabPriority
} from '../../domain/settings/overlay-panel';
import {
  faviconEnhancedFetchEnabled
} from '../../domain/settings/search';
import type { OverlaySettings } from '../overlay-settings';
import type { DefaultSearchEngine } from '../../shared/search-panel/default-engine';
import type { SearchQuery } from '../../shared/search-panel/search-query';
import type { SearchMode } from '../../shared/search-panel/search-mode';
import type { SearchResults } from '../../shared/search-panel/search-results';
import type { OverlayPanelElements } from './panel-elements';

// Row is a suggestion row; this module only passes it along.

interface SettingsSyncDeps<Row> {
  searchResults: Pick<SearchResults<Row>, 'lastResponse'>;
  searchMode: Pick<SearchMode, 'local' | 'openTabs'>;
  searchQuery: SearchQuery;
  updateSearchSuggestions(rows: Row[], query: string, options?: { forceFullRerender?: boolean }): void;
  overlayThemeChoice: Pick<OverlayThemeMode, 'apply'>;
  applyOverlayFontFamily(): void;
  searchEngine: DefaultSearchEngine;
  requestTabsAndRender(query?: string): void;
  clearDefaultOpenTabsSuggestions(): void;
  refreshOverlayFaviconsForPolicyChange(): void;
  settings: OverlaySettings;
  overlayViewportSizeSync: { apply(overlayElement: HTMLElement | null): void };
  elements: Pick<OverlayPanelElements, 'overlay'>;
}

// What the panel does when an overlay setting changes while it is open;
// the panel's modules read the settings themselves. The returned promise
// settles once the theme, the size and the fonts the session read are
// applied.
function createSettingsSync<Row>(deps: SettingsSyncDeps<Row>): Promise<void> {
  const {
    elements,
    overlayViewportSizeSync,
    settings,
    searchResults,
    searchMode,
    searchQuery,
    updateSearchSuggestions,
    overlayThemeChoice,
    searchEngine,
    refreshOverlayFaviconsForPolicyChange,
    requestTabsAndRender,
    clearDefaultOpenTabsSuggestions,
    applyOverlayFontFamily
  } = deps;

  const loaded = settings.loaded;

  function applyOverlaySize(): void {
    overlayViewportSizeSync.apply(elements.overlay);
  }

  function refreshOverlaySuggestionsFromLastResponse(): void {
    if (searchQuery.text) {
      updateSearchSuggestions(searchResults.lastResponse, searchQuery.text);
    }
  }

  settings.follow(themeMode, () => overlayThemeChoice.apply(settings.get(themeMode)));

  searchEngine.store.subscribe(refreshOverlaySuggestionsFromLastResponse);

  settings.follow([overlayTabPriority], refreshOverlaySuggestionsFromLastResponse);

  settings.follow(faviconEnhancedFetchEnabled, () => {
    refreshOverlayFaviconsForPolicyChange();
  });

  settings.follow(overlayOpenTabsDefaultVisible, () => {
    if (searchQuery.text || searchMode.openTabs) {
      return;
    }
    if (settings.get(overlayOpenTabsDefaultVisible)) {
      requestTabsAndRender('');
    } else {
      clearDefaultOpenTabsSuggestions();
    }
  });

  settings.follow(overlaySizeMode, applyOverlaySize);
  // The fonts are this device's own choice (installed faces).
  settings.follow([overlayFontFamily, overlayFontFallback], applyOverlayFontFamily);

  return loaded.then(() => {
    overlayThemeChoice.apply(settings.get(themeMode));
    applyOverlaySize();
    applyOverlayFontFamily();
  });
}

export { createSettingsSync };
export type { SettingsSyncDeps };
