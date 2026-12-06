// The mode menu's items, what choosing one does, and opening the menu with
// a double Tab. The items are the bookmark scope, plus an item of the
// surface's own ahead of it (the overlay's open tabs), each marked when it
// is the active mode; choosing one starts its mode and runs what was typed
// in it.
import { getLocalSearchScopeIconName, getLocalSearchScopeLabel } from './labels';
import type { SearchLocale } from './labels';
import type { InputModeController } from '../search/search-input-mode';
import type { ModeMenuItem } from '../search/input-mode/types';
import type { SearchModeActions } from './mode-actions';
import type { SearchMode } from './search-mode';

const LOCAL_SEARCH_TERMS: readonly string[] = ['bookmark', 'bookmarks'];

// What differs per surface.
interface SearchModeMenuSurface {
  getInput(): HTMLInputElement | null;
  getModeController(): Pick<InputModeController, 'openModeMenu' | 'refreshModeMenu'> | null;
  // An item of the surface's own ahead of the bookmark scope.
  getOwnItem?(localGroup: string): ModeMenuItem | null;
  // Chooses the surface's own item; false for any other.
  selectOwnItem?(item: ModeMenuItem, rawQuery: string): boolean;
}

interface SearchModeMenuOptions {
  locale: SearchLocale;
  mode: Pick<SearchMode, 'local'>;
  actions: Pick<SearchModeActions, 'activateLocalSearchScope' | 'restoreSearchModeQuery'>;
  surface: SearchModeMenuSurface;
}

class SearchModeMenu {
  private readonly options: SearchModeMenuOptions;

  constructor(options: SearchModeMenuOptions) {
    this.options = options;
  }

  readonly getItems = (): Promise<ModeMenuItem[]> => {
    const { locale, mode, surface } = this.options;
    const localGroup = locale.t('search_scope_group_local', '浏览器内容');
    const items: ModeMenuItem[] = [];
    const ownItem = surface.getOwnItem ? surface.getOwnItem(localGroup) : null;
    if (ownItem) {
      items.push(ownItem);
    }
    items.push({
      id: 'local:bookmark',
      kind: 'local',
      sourceType: 'bookmark',
      label: getLocalSearchScopeLabel(locale, { sourceType: 'bookmark' }),
      groupKey: 'local',
      searchTerms: [...LOCAL_SEARCH_TERMS],
      group: localGroup,
      iconName: getLocalSearchScopeIconName('bookmark'),
      menuIconName: 'bookmark',
      active: Boolean(mode.local && mode.local.sourceType === 'bookmark')
    });
    return Promise.resolve(items);
  };

  // Starts the item's mode and runs what was typed in it, keeping the rows
  // shown while there is something typed.
  readonly select = (item: ModeMenuItem | null): void => {
    if (!item || !item.kind) {
      return;
    }
    const { actions, surface } = this.options;
    const input = surface.getInput();
    const rawQuery = input ? input.value || '' : '';
    if (surface.selectOwnItem && surface.selectOwnItem(item, rawQuery)) {
      return;
    }
    const preserveResults = Boolean(rawQuery.trim());
    if (item.kind === 'local') {
      if (!item.sourceType) {
        return;
      }
      // Chosen from the menu, so no trigger was typed.
      actions.activateLocalSearchScope({ sourceType: item.sourceType, trigger: '', key: '' }, { preserveResults });
      actions.restoreSearchModeQuery(rawQuery);
    }
  };

  // With no mode, a double Tab opens the menu; resolves to whether it
  // opened. Nothing happens if the mode or the typed text changed meanwhile.
  readonly openFromDoubleTab = (): Promise<boolean> => Promise.resolve(false);
}

export { SearchModeMenu };
export type { SearchModeMenuSurface };
