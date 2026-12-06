// Acting on shortcut tiles: finding a tile, opening a shortcut or its
// editor, the dock's magnification, and the shortcut context menu.
import * as NEWTAB_SHORTCUT_CONTEXT_MENU from '../../shortcuts/shortcut-context-menu';
import * as NEWTAB_SHORTCUT_DOCK from '../../dom/shortcut-dock';
import * as NEWTAB_SHORTCUT_PAGE_ACTIONS from '../../shortcuts/shortcut-page-actions';
import type { PageContext } from '../../app/context';
import type { ServicesPart } from '../shell/services';
import type { BookmarkStorePart } from '../stores/bookmark-store';
import type { ShortcutStorePart } from '../stores/shortcut-store';
import type { NavigationPart } from '../shell/navigation';
import type { BookmarkMenusPart } from './bookmark-menus';

interface ShortcutMenusPartDeps {
  shell: ServicesPart;
  bookmarkStore: BookmarkStorePart;
  shortcutStore: ShortcutStorePart;
  navigation: NavigationPart;
  bookmarkMenus: BookmarkMenusPart;
}

function createShortcutMenusPart(ctx: PageContext, deps: ShortcutMenusPartDeps) {
  const { locale, preview, settings, t } = ctx;
  const shortcutGrid = ctx.structure.shortcut.grid;
  const shortcutSection = ctx.structure.shortcut.section;
  const {
    bookmarkContextMenuSelectController,
    dragSessions,
    hideShortcutTooltip,
    shortcutContextMenuSelectController,
    showToast
  } = deps.shell;
  const { bookmarksRuntime } = deps.bookmarkStore;
  const {
    getShortcutById,
    getShortcutFolderId,
    getShortcutTitle,
    openShortcutAddDialog,
    openShortcutDialog,
    removeShortcutById
  } = deps.shortcutStore;

  const { openExternalNewTabUrl, openUrlFromNewtabCard } = deps.navigation;
  const {
    openBookmarkCascadeMenu,
    openBookmarkEditor,
    openFolderColorPicker
  } = deps.bookmarkMenus;

  const {
    openShortcutUrl,
    getShortcutContextMenuOptions,
    handleShortcutNativeDragStart,
    openShortcutEditor
  } = NEWTAB_SHORTCUT_PAGE_ACTIONS.createShortcutPageActions({
    showToast,
    openBookmarkCascadeMenu,
    openUrlFromNewtabCard,
    shortcutGrid,
    t,
    bookmarksRuntime,
    getShortcutFolderId,
    getShortcutById,
    openShortcutDialog,
    openBookmarkEditor,
    getShortcutTitle
  });

  const {
    applyNewtabShortcutDockMagnification,
    resetShortcutDockHover,
    setShortcutDockHover,
    holdShortcutDockHover,
    handleShortcutDockPointerOver,
    handleShortcutDockPointerMove,
    syncShortcutDockFolderMenu,
    followShortcutDockMagnification
  } = NEWTAB_SHORTCUT_DOCK.createShortcutDock({
    dragSessions,
    shortcutGrid,
    settings,
    preview
  });

  const {
    isShortcutContextMenuNode,
    closeShortcutContextMenu,
    handleShortcutContextMenu,
    openShortcutAddContextMenu
  } = NEWTAB_SHORTCUT_CONTEXT_MENU.createShortcutContextMenu({
    shortcutGrid,
    otherContextMenus: [bookmarkContextMenuSelectController],
    locale,
    settings,
    showToast,
    shortcutContextMenuSelectController,
    shortcutSection,
    setShortcutDockHover,
    resetShortcutDockHover,
    holdShortcutDockHover,
    getShortcutById,
    openFolderColorPicker,
    getShortcutFolderId,
    openShortcutEditor,
    openShortcutUrl,
    openExternalNewTabUrl,
    removeShortcutById,
    t,
    getShortcutContextMenuOptions,
    hideShortcutTooltip,
    openShortcutAddDialog
  });

  return {
    applyNewtabShortcutDockMagnification,
    closeShortcutContextMenu,
    followShortcutDockMagnification,
    handleShortcutContextMenu,
    handleShortcutDockPointerMove,
    handleShortcutDockPointerOver,
    handleShortcutNativeDragStart,
    isShortcutContextMenuNode,
    openShortcutAddContextMenu,
    openShortcutUrl,
    resetShortcutDockHover,
    syncShortcutDockFolderMenu
  };
}

type ShortcutMenusPart = ReturnType<typeof createShortcutMenusPart>;

export { createShortcutMenusPart };
export type { ShortcutMenusPart };
