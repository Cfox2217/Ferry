// The controls inside the search box: the settings menu button, the clear
// button, close other tabs, the input's right padding, and which action
// buttons the page shows.
import { getExtensionResourceUrl } from '../../platform/extension-url';
import type { SiteSearchProvider } from '../../domain/search/types';
import type { FormatMessage, Translate } from '../newtab-types';
import type { PageNavigation } from '../page-navigation';
import type { SurfaceLocale } from '../../shared/i18n/surface-locale';
import { newtabAppearanceButtonVisible } from '../../domain/settings/newtab-page';
import type { SettingsStore } from '../../platform/settings-store';
import type { SearchMode } from '../../shared/search-panel/search-mode';
import * as EXTENSION_ROUTES from '../../domain/extension-routes';
import type { SearchBoxParts } from './search-box-parts';


interface SearchBoxControlsDeps {
  searchMode: SearchMode<SiteSearchProvider>;
  settings: Pick<SettingsStore, 'get' | 'include' | 'subscribe'>;
  locale: Pick<SurfaceLocale, 'store'>;
  rightIcon: HTMLElement | null;
  formatMessage: FormatMessage;
  t: Translate;
  getOpenDisposition: PageNavigation['getOpenDisposition'];
  searchInput: HTMLInputElement;
  closeWallpaperPanel(): void;
  searchBox: Pick<SearchBoxParts, 'inputParts' | 'modeController'>;
  getWallpaperControl(): HTMLElement | null;
}

function createSearchBoxControls(deps: SearchBoxControlsDeps) {
  const {
    searchBox,
    settings,
    locale,
    rightIcon,
    formatMessage,
    closeWallpaperPanel,
    getWallpaperControl
  } = deps;


  // The search box exists before this module is created.
  const inputParts = searchBox.inputParts;
  if (!inputParts) {
    throw new Error('Search input unavailable');
  }

  if (rightIcon) {
    const settingsTooltipText = (): string => formatMessage(
      'command_settings',
      '打开设置',
      { name: 'Lumno' }
    );
    const applySettingsTooltip = () => {
      inputParts.chrome.setState({ rightIconLabel: settingsTooltipText() });
    };
    applySettingsTooltip();
    locale.store.subscribe(applySettingsTooltip);
    rightIcon.addEventListener('click', function(event) {
      event.preventDefault();
      event.stopPropagation();
      const runtime = typeof chrome !== 'undefined' && chrome && chrome.runtime
        ? chrome.runtime
        : null;
      if (runtime && typeof runtime.openOptionsPage === 'function') {
        runtime.openOptionsPage();
        return;
      }
      const optionsUrl = runtime &&
          typeof runtime.getURL === 'function'
        ? EXTENSION_ROUTES.buildOptionsUrl(chrome)
        : getExtensionResourceUrl('src/options/options.html');
      window.open(optionsUrl, '_blank');
    });
  }

  function updateInputRightPadding(): void {
    if (searchBox.modeController) {
      searchBox.modeController.updateLayout();
    }
  }

  function setNewtabActionControlVisibility(element: HTMLElement | null, visible: boolean): void {
    if (!element) {
      return;
    }
    const nextVisible = visible !== false;
    element.hidden = !nextVisible;
    element.style.setProperty('display', nextVisible ? '' : 'none');
    element.setAttribute('aria-hidden', nextVisible ? 'false' : 'true');
    element.inert = !nextVisible;
    if (nextVisible) {
      element.removeAttribute('inert');
    } else {
      element.setAttribute('inert', '');
    }
  }

  function applyNewtabActionButtonVisibility(): void {
    if (!settings.get(newtabAppearanceButtonVisible)) {
      closeWallpaperPanel();
    }
    setNewtabActionControlVisibility(getWallpaperControl(), settings.get(newtabAppearanceButtonVisible));
  }

  // Shows or hides the buttons once their settings are read, and on every change.
  function followNewtabActionButtonVisibility(): Promise<void> {
    const buttons = [newtabAppearanceButtonVisible];
    settings.subscribe(buttons, applyNewtabActionButtonVisibility);
    return settings.include(buttons).then(applyNewtabActionButtonVisibility);
  }

  return {
    updateInputRightPadding,
    followNewtabActionButtonVisibility
  };
}

type SearchBoxControls = ReturnType<typeof createSearchBoxControls>;

export { createSearchBoxControls };
export type { SearchBoxControls, SearchBoxControlsDeps };
