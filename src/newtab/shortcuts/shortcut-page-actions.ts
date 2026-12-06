// Shortcut tiles on the page: finding a tile and its shortcut, the
// context menu's options, and opening a shortcut or its editor.
import { getShortcutTileById } from '../dom/shortcut-tiles';
import * as NAVIGATION_DISPOSITION from '../../domain/navigation-disposition';
import type { OpenEvent } from '../../domain/navigation-disposition';
import type { BookmarkCascadeActions } from '../bookmarks/bookmark-cascade-actions';
import type { PageNavigation } from '../page-navigation';
import type { SelectMenuOption } from '../../shared/react/select-menu/menu-options';
import type { BookmarkEditTarget } from '../bookmarks/bookmark-actions';
import type { BookmarksRuntime } from '../bookmarks/bookmarks-runtime';
import type { ShowToast, Translate } from '../newtab-types';
import type { ShortcutContextTarget } from './shortcut-types';
import { isShortcutFolder } from '../../domain/shortcuts/normalize';
import type { ShortcutItem, VisibleShortcutItem } from '../../domain/shortcuts/types';
import { FOLDER_COLOR_CONTEXT_MENU_VALUE, NEWTAB_CONTEXT_MENU_OPEN_VALUE, SHORTCUT_CONTEXT_MENU_EDIT_VALUE, SHORTCUT_CONTEXT_MENU_HIDE_ADD_VALUE, SHORTCUT_CONTEXT_MENU_REMOVE_VALUE, SHORTCUT_GROUP_MENU_VALUES } from '../menu-values';
import type { ShortcutData } from './shortcut-data';
import type { ShortcutDialogActions } from './shortcut-dialog-actions';


interface ShortcutPageActionsDeps {
  t: Translate;
  bookmarksRuntime: BookmarksRuntime;
  getShortcutFolderId: ShortcutData['getShortcutFolderId'];
  getShortcutById: ShortcutData['getShortcutById'];
  showToast: ShowToast;
  openBookmarkCascadeMenu: BookmarkCascadeActions['openBookmarkCascadeMenu'];
  openUrlFromNewtabCard: PageNavigation['openUrlFromNewtabCard'];
  openShortcutDialog: ShortcutDialogActions['openShortcutDialog'];
  // The tiles drawn now, kept in DOM order.
  openBookmarkEditor(target: BookmarkEditTarget): void;
  getShortcutTitle(shortcut: ShortcutItem): string;
  shortcutGrid: HTMLElement;
}

function createShortcutPageActions(deps: ShortcutPageActionsDeps) {
  const {
    shortcutGrid,
    t,
    bookmarksRuntime,
    getShortcutFolderId,
    getShortcutById,
    showToast,
    openBookmarkCascadeMenu,
    openUrlFromNewtabCard,
    openShortcutDialog,
    openBookmarkEditor,
    getShortcutTitle
  } = deps;

  function getShortcutContextMenuOptions(target?: ShortcutContextTarget | null): SelectMenuOption[] {
    if (target && target.kind === 'add') {
      return [
        {
          action: SHORTCUT_GROUP_MENU_VALUES.addShortcut,
          value: SHORTCUT_GROUP_MENU_VALUES.addShortcut,
          label: t('newtab_shortcuts_add_site', 'Add site')
        },
        {
          value: SHORTCUT_CONTEXT_MENU_HIDE_ADD_VALUE,
          label: t('newtab_shortcuts_hide_add', 'Hide'),
          dividerBefore: true
        }
      ];
    }
    const shortcut = target && target.kind === 'shortcut' ? getShortcutById(target.shortcutId) : null;
    if (shortcut && isShortcutFolder(shortcut)) {
      return [
        { action: NEWTAB_CONTEXT_MENU_OPEN_VALUE, value: NEWTAB_CONTEXT_MENU_OPEN_VALUE,
          label: t('newtab_shortcuts_open_folder', 'Open folder') },
        { action: SHORTCUT_CONTEXT_MENU_EDIT_VALUE, value: SHORTCUT_CONTEXT_MENU_EDIT_VALUE,
          label: t('folder_rename', 'Rename'), dividerBefore: true },
        { action: FOLDER_COLOR_CONTEXT_MENU_VALUE, value: FOLDER_COLOR_CONTEXT_MENU_VALUE,
          label: t('folder_color_change', 'Change color') },
        { action: SHORTCUT_CONTEXT_MENU_REMOVE_VALUE, value: SHORTCUT_CONTEXT_MENU_REMOVE_VALUE,
          label: t('shortcuts_remove', 'Remove') }
      ];
    }
    return [
      {
        action: NEWTAB_CONTEXT_MENU_OPEN_VALUE,
        value: NEWTAB_CONTEXT_MENU_OPEN_VALUE,
        label: t('newtab_open_in_new_tab', 'Open in new tab')
      },
      {
        action: SHORTCUT_CONTEXT_MENU_EDIT_VALUE,
        value: SHORTCUT_CONTEXT_MENU_EDIT_VALUE,
        label: t('shortcuts_edit', 'Edit'),
        dividerBefore: true
      },
      {
        action: SHORTCUT_CONTEXT_MENU_REMOVE_VALUE,
        value: SHORTCUT_CONTEXT_MENU_REMOVE_VALUE,
        label: t('shortcuts_remove', 'Remove')
      }
    ];
  }








  // Tiles are dragged by pointer events, never natively.
  // A link opens its site; a folder opens its bookmarks in the folder menu.
  function openShortcutUrl(shortcut: ShortcutItem | VisibleShortcutItem | null | undefined, event?: OpenEvent | null): void {
    if (shortcut && shortcut.type === 'folder') {
      const tile = getShortcutTileById(shortcutGrid, shortcut.id);
      void bookmarksRuntime.ensureReady(false).then((ready) => {
        const node = ready && bookmarksRuntime.getNode(getShortcutFolderId(shortcut));
        if (!node || node.url) {
          showToast(t('newtab_shortcuts_folder_missing', 'This bookmark folder is no longer available.'), true);
          return;
        }
        openBookmarkCascadeMenu(node, tile);
      });
      return;
    }
    if (!shortcut || !('url' in shortcut) || !shortcut.url) {
      return;
    }
    openUrlFromNewtabCard(shortcut.url, {
      openInBackgroundTab: NAVIGATION_DISPOSITION.isBackgroundOpenEvent(event),
      openInOtherTab: Boolean(event && event.shiftKey),
      surface: 'shortcuts'
    });
  }

  function handleShortcutNativeDragStart(event: Pick<Event, 'preventDefault'>): void {
    event.preventDefault();
  }

  function openShortcutEditor(shortcut: ShortcutItem | null, sourceElement: HTMLElement | null): void {
    if (!shortcut) {
      return;
    }
    if (isShortcutFolder(shortcut)) {
      openBookmarkEditor({ bookmarkId: getShortcutFolderId(shortcut), isFolder: true,
        title: getShortcutTitle(shortcut), element: sourceElement });
      return;
    }
    openShortcutDialog({
      mode: 'edit',
      itemType: 'bookmark',
      shortcut: {
        id: shortcut.id,
        title: shortcut.title,
        url: shortcut.url
      },
      sourceElement
    });
  }

  return {
    openShortcutUrl,
    getShortcutContextMenuOptions,
    handleShortcutNativeDragStart,
    openShortcutEditor
  };
}

type ShortcutPageActions = ReturnType<typeof createShortcutPageActions>;

export { createShortcutPageActions };
export type { ShortcutPageActions, ShortcutPageActionsDeps };
