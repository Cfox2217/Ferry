// The controls inside the search box: the settings menu button, the clear
// button, close other tabs, and the input's right padding.
import { getExtensionResourceUrl } from '../../platform/extension-url';
import type { FormatMessage, Translate } from '../newtab-types';
import type { PageNavigation } from '../page-navigation';
import type { SurfaceLocale } from '../../shared/i18n/surface-locale';
import * as EXTENSION_ROUTES from '../../domain/extension-routes';
import type { SearchBoxParts } from './search-box-parts';


interface SearchBoxControlsDeps {
  locale: Pick<SurfaceLocale, 'store'>;
  rightIcon: HTMLElement | null;
  formatMessage: FormatMessage;
  t: Translate;
  getOpenDisposition: PageNavigation['getOpenDisposition'];
  searchInput: HTMLInputElement;
  searchBox: Pick<SearchBoxParts, 'inputParts' | 'modeController'>;
}

function createSearchBoxControls(deps: SearchBoxControlsDeps) {
  const {
    searchBox,
    locale,
    rightIcon,
    formatMessage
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

  return {
    updateInputRightPadding
  };
}

type SearchBoxControls = ReturnType<typeof createSearchBoxControls>;

export { createSearchBoxControls };
export type { SearchBoxControls, SearchBoxControlsDeps };
