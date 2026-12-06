// Starting and leaving the bookmark scope: the mode, the empty input, the
// tag before it and the answers on their way. Both search panels run these
// one set of actions; a surface only says how it themes the tag, and clears
// its rows when told the rows no longer apply.
import type { InputModeTheme } from '../search/input-mode/types';
import type { InputModeController } from '../search/search-input-mode';
import type { SearchAutocomplete } from './autocomplete';
import { getLocalSearchScopeIconName, getLocalSearchScopeLabel } from './labels';
import type { SearchLocale } from './labels';
import type { ActiveLocalScope, SearchMode } from './search-mode';
import type { SearchQuery } from './search-query';
import type { SuggestionSource } from './suggestion-source';
import { createEventBus } from '../state/events';

interface ModeActivationOptions {
  // Keep the rows shown, as when a mode comes back with its results.
  preserveResults?: boolean;
  animatePrefix?: boolean;
}

// What differs per surface.
interface SearchModeSurface {
  getInput(): HTMLInputElement | null;
  getModeController(): Pick<InputModeController, 'setPrefixText' | 'clearProviderPrefix' | 'updateLayout'> | null;
  defaultTheme: InputModeTheme;
}

interface SearchModeActionsOptions {
  locale: SearchLocale;
  mode: SearchMode;
  query: SearchQuery;
  autocomplete: Pick<SearchAutocomplete, 'clear'>;
  // Stops the answers on their way when the mode changes.
  source: Pick<SuggestionSource, 'cancel'>;
  surface: SearchModeSurface;
}

class SearchModeActions {
  private readonly options: SearchModeActionsOptions;
  // `resultsCleared`: the new mode's rows replace the ones shown; the
  // surface clears them. `resultsInvalidated`: a mode left while keeping the
  // query, so the shown rows belong to the old mode.
  readonly events = createEventBus<{ resultsCleared: null; resultsInvalidated: null }>();

  constructor(options: SearchModeActionsOptions) {
    this.options = options;
  }

  readonly activateLocalSearchScope = (scope: ActiveLocalScope | null | undefined, activation?: ModeActivationOptions | null): boolean => {
    if (!scope || scope.sourceType !== 'bookmark') {
      return false;
    }
    this.options.source.cancel();
    this.options.mode.enterLocal(scope);
    this.emptyInput();
    this.setLocalSearchScopePrefix(scope);
    if (!activation || activation.preserveResults !== true) {
      this.events.emit('resultsCleared', null);
    }
    return true;
  };

  // False when no scope was active.
  readonly clearLocalSearchScope = (): boolean => {
    if (!this.options.mode.local) {
      return false;
    }
    this.options.source.cancel();
    this.options.mode.leaveLocal();
    this.clearScopePrefix();
    this.options.autocomplete.clear();
    this.events.emit('resultsInvalidated', null);
    return true;
  };

  readonly setLocalSearchScopePrefix = (scope: ActiveLocalScope | null): void => {
    const controller = this.options.surface.getModeController();
    if (!controller || !scope) {
      return;
    }
    controller.setPrefixText(getLocalSearchScopeLabel(this.options.locale, scope), this.options.surface.defaultTheme, {
      animate: true,
      iconName: getLocalSearchScopeIconName(scope.sourceType),
      menuIconName: scope.sourceType,
      modeId: `local:${scope.sourceType}`
    });
  };

  readonly clearScopePrefix = (): void => {
    const controller = this.options.surface.getModeController();
    if (controller) {
      controller.clearProviderPrefix();
    }
  };

  readonly updateScopePrefixLayout = (): void => {
    const controller = this.options.surface.getModeController();
    if (controller) {
      controller.updateLayout();
    }
  };

  // Types the query back in, as when a mode comes back with its results.
  readonly restoreSearchModeQuery = (rawQuery: unknown): void => {
    const value = String(rawQuery || '');
    this.options.query.set(value);
    const input = this.options.surface.getInput();
    if (input) {
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
  };

  private emptyInput(): void {
    const input = this.options.surface.getInput();
    if (input) {
      input.value = '';
    }
    this.options.query.clear();
    this.options.autocomplete.clear();
  }
}

export { SearchModeActions };
export type { ModeActivationOptions, SearchModeSurface };
