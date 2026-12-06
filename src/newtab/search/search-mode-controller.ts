// The search input's mode controller: the bookmark scope's tag and prefix,
// the placeholder and caret color per mode, and the double-Tab mode menu.
import type { Suggestion } from '../../shared/react/search/suggestion-list/types';
import * as SEARCH_INPUT_MODE from '../../shared/search/search-input-mode';
import type { InputModeConfig } from '../../shared/search/input-mode/controller-types';
import { searchResultDisplayLimit, searchResultPriority } from '../../domain/settings/search';
import { newtabOpenInNewTab } from '../../domain/settings/newtab-page';
import { overlayTabPriority } from '../../domain/settings/overlay-panel';
import type { SettingsStore } from '../../platform/settings-store';
import type { FormatMessage, Translate, ShowToast } from '../newtab-types';
import type { RenderSuggestions } from './search-types';
import type { SearchQuery } from '../../shared/search-panel/search-query';
import type { SearchMode } from '../../shared/search-panel/search-mode';
import type { SearchResults } from '../../shared/search-panel/search-results';
import type { SearchModeMenu } from '../../shared/search-panel/mode-menu';
import type { SearchBoxParts } from './search-box-parts';

// Width the clear button adds left of the close-other-tabs button: 30px button + 6px gap.
const SEARCH_CLEAR_BUTTON_INSET = 36;

// An option the input mode controller is handed as it is.
type ModeOption<K extends keyof InputModeConfig> = NonNullable<InputModeConfig[K]>;


interface SearchModeControllerDeps {
  searchResults: SearchResults<Suggestion>;
  searchMode: SearchMode;
  searchQuery: SearchQuery;
  settings: Pick<SettingsStore, 'getStored' | 'include' | 'subscribe'>;
  renderSuggestions: RenderSuggestions;
  searchInput: HTMLInputElement;
  getThemeForMode: ModeOption<'getThemeForMode'>;
  defaultTheme: ModeOption<'defaultTheme'>;
  defaultAccentColor: ModeOption<'defaultAccentColor'>;
  parseCssColor: ModeOption<'parseCssColor'>;
  rgbToCss: ModeOption<'rgbToCss'>;
  isNewtabDarkMode: ModeOption<'isDarkMode'>;
  formatMessage: FormatMessage;
  bookmarkCursorTooltipController: ModeOption<'modeMenuCursorTooltipController'>;
  modeMenu: SearchModeMenu;
  showToast: ShowToast;
  t: Translate;
  hideToast(): void;
  setSearchScopeIconEnabled(enabled: boolean): void;
  syncSearchModeMenuResultOffset(): void;
  searchBox: Pick<SearchBoxParts, 'inputParts' | 'mountModeController'>;
  suggestionsContainer: HTMLElement;
}

function createSearchModeController(deps: SearchModeControllerDeps): void {
  const {
    suggestionsContainer,
    searchBox,
    searchResults,
    searchMode,
    searchQuery,
    settings,
    renderSuggestions,
    searchInput,
    getThemeForMode,
    defaultTheme,
    defaultAccentColor,
    parseCssColor,
    rgbToCss,
    isNewtabDarkMode,
    formatMessage,
    bookmarkCursorTooltipController,
    modeMenu,
    showToast,
    t,
    hideToast,
    setSearchScopeIconEnabled,
    syncSearchModeMenuResultOffset
  } = deps;


  // The search box exists before this module is created.
  const inputParts = searchBox.inputParts;
  if (!inputParts) {
    throw new Error('Search input unavailable');
  }

  void settings.include([searchResultPriority, searchResultDisplayLimit, overlayTabPriority, newtabOpenInNewTab])
    .then(() => {
      if (searchQuery.text) {
        renderSuggestions(searchResults.lastResponse, searchQuery.text);
      }
    });
  const defaultPlaceholder = searchInput.placeholder;
  const defaultCaretColor = searchInput.style.caretColor || '#7DB7FF';
  const inputModePrefixTransition = 'opacity 140ms cubic-bezier(0.22, 1, 0.36, 1), transform 160ms cubic-bezier(0.22, 1, 0.36, 1), background-color 140ms ease, border-color 140ms ease, box-shadow 140ms ease, color 140ms ease';
  const modeController = SEARCH_INPUT_MODE.createInputModeController(inputParts, {
    surface: 'newtab',
    prefixTransition: inputModePrefixTransition,
    defaultPlaceholder,
    defaultCaretColor,
    modeBadgeElement: inputParts.modeBadge,
    rightReserveBase: 100,
    rightAnchorOffset: 88,
    getExtraRightInset: () => (inputParts.syncClearAction() ? SEARCH_CLEAR_BUTTON_INSET : 0),
    baseInputPaddingLeft: 44,
    getThemeForMode,
    defaultTheme,
    defaultAccentColor,
    parseCssColor,
    rgbToCss,
    isDarkMode: isNewtabDarkMode,
    formatMessage,
    modeMenuCursorTooltipController: bookmarkCursorTooltipController,
    getModeMenuItems: modeMenu.getItems,
    onModeMenuSelect: modeMenu.select,
    onModeTagRemovalConfirmation: () => {
      showToast(t(
        'search_scope_remove_confirmation',
        'Press Backspace again to remove the scope.'
      ));
    },
    onModeTagRemovalConfirmationReset: hideToast,
    onModeTagActiveChange: (active) => {
      setSearchScopeIconEnabled(!active);
    },
    onModeMenuLayoutChange: syncSearchModeMenuResultOffset,
    isTabHintSuppressed: () => Boolean(searchMode.local)
  });
  searchBox.mountModeController(modeController);
  syncSearchModeMenuResultOffset();
  if (typeof window.ResizeObserver === 'function') {
    const searchModeMenuResultResizeObserver = new window.ResizeObserver(
      syncSearchModeMenuResultOffset
    );
    searchModeMenuResultResizeObserver.observe(suggestionsContainer);
  }
}


export { createSearchModeController };
export type { SearchModeControllerDeps };
