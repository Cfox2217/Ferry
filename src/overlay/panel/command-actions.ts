// What the commands and help rows that act at once do: switch the
// overlay's theme and save it, ask the background to switch the pages'
// color scheme, then draw the command row and the badge again, or open the
// community QR code.
import type { OverlayThemeMode } from './overlay-theme-mode';
import * as LumnoMessaging from '../../platform/messaging';
import type { WebAppearanceMode } from '../../domain/messages';
import { themeMode } from '../../domain/settings/appearance';
import type { OverlaySettings } from '../overlay-settings';
import type { OverlayPanelElements } from './panel-elements';
import type { SlashCommands } from './slash-commands';
import type { Translate } from './types';

interface CommandActionsDeps extends Pick<SlashCommands,
  'isModeCommand' | 'isSlashCommandInput' | 'updateModeBadge' | 'getWebAppearanceMode' | 'setWebAppearanceState' |
  'getNextWebAppearanceMode'> {
  settings: Pick<OverlaySettings, 'set'>;
  overlayThemeChoice: Pick<OverlayThemeMode, 'apply'>;
  // Called with no rows: the list rebuilds from the typed command.
  updateSearchSuggestions(suggestions: never[], query: string): void;
  elements: Pick<OverlayPanelElements, 'searchInput' | 'overlay'>;
  removeOverlay(overlay: HTMLElement | null): void;
  t: Translate;
}

function createCommandActions(deps: CommandActionsDeps) {
  const {
    isModeCommand,
    isSlashCommandInput,
    updateModeBadge,
    getWebAppearanceMode,
    setWebAppearanceState,
    getNextWebAppearanceMode,
    settings,
    overlayThemeChoice,
    updateSearchSuggestions,
    elements
  } = deps;

  function openOverlayCommunityQrDialog(_qrUrl: string): void {}

  function applyThemeModeChange(mode: string): void {
    const nextMode = themeMode.parse(mode);
    void settings.set(themeMode, nextMode).catch(() => {});
    overlayThemeChoice.apply(nextMode);
    const input = elements.searchInput;
    if (input && isModeCommand(input.value || '')) {
      updateSearchSuggestions([], (input.value || '').trim());
    }
  }

  function refreshWebAppearanceCommand(): void {
    const rawValue = elements.searchInput ? (elements.searchInput.value || '') : '';
    updateModeBadge(rawValue);
    if (isSlashCommandInput(rawValue)) {
      updateSearchSuggestions([], rawValue.trim());
    }
  }

  function applyWebAppearanceState(response: { supported?: boolean; mode?: WebAppearanceMode } | undefined): void {
    if (!response || response.supported === false || typeof response.mode !== 'string') {
      return;
    }
    setWebAppearanceState({ supported: true, mode: response.mode });
    refreshWebAppearanceCommand();
  }

  function loadWebAppearanceState(): void {
    if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.sendMessage !== 'function') {
      return;
    }
    LumnoMessaging.sendBackgroundMessage(chrome.runtime, { action: 'getWebAppearance' }, (response) => {
      if (chrome.runtime.lastError) {
        return;
      }
      applyWebAppearanceState(response);
    });
  }

  function applyWebAppearanceMode(mode: WebAppearanceMode): void {
    // Show the choice at once; the reply carries what Firefox kept.
    setWebAppearanceState({ supported: true, mode });
    refreshWebAppearanceCommand();
    LumnoMessaging.sendBackgroundMessage(chrome.runtime, { action: 'setWebAppearance', mode }, (response) => {
      if (!chrome.runtime.lastError && response && typeof response.mode === 'string') {
        applyWebAppearanceState(response);
        return;
      }
      loadWebAppearanceState();
    });
  }

  function applyNextWebAppearanceMode(): void {
    applyWebAppearanceMode(getNextWebAppearanceMode(getWebAppearanceMode()));
  }

  loadWebAppearanceState();

  return {
    openOverlayCommunityQrDialog,
    applyThemeModeChange,
    applyWebAppearanceMode,
    applyNextWebAppearanceMode
  };
}

export { createCommandActions };
