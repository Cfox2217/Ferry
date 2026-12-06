// Acting on bookmarks from the page: editing one in the shortcut dialog,
// opening a folder as a tab group, the folder menu's opening and placing,
// folder colors, and the bookmark context menu.
import * as NEWTAB_BOOKMARK_ACTIONS from '../../bookmarks/bookmark-actions';
import * as NEWTAB_BOOKMARK_CASCADE_ACTIONS from '../../bookmarks/bookmark-cascade-actions';
import * as NEWTAB_BOOKMARK_CONTEXT_MENU from '../../bookmarks/bookmark-context-menu';
import * as NEWTAB_FOLDER_COLORS from '../../bookmarks/folder-colors';
import type { PageContext } from '../../app/context';
import type { ServicesPart } from '../shell/services';
import type { BookmarkStorePart } from '../stores/bookmark-store';
import type { ShortcutStorePart } from '../stores/shortcut-store';
import type { TransfersPart } from '../stores/transfers';
import type { NavigationPart } from '../shell/navigation';
import { shortcutFolderId } from '../../../domain/settings/newtab-shortcuts';

interface BookmarkMenusPartDeps {
  shell: ServicesPart;
  bookmarkStore: BookmarkStorePart;
  shortcutStore: ShortcutStorePart;
  transfers: TransfersPart;
  navigation: NavigationPart;
}

function createBookmarkMenusPart(ctx: PageContext, deps: BookmarkMenusPartDeps) {
  const { locale, settings, t } = ctx;
  const pageStructureRuntime = ctx.structure;
  const shortcutGrid = ctx.structure.shortcut.grid;
  const {
    bindShortcutDialogTooltip,
    bookmarkContextMenuSelectController,
    dismissStack,
    dragSessions,
    hideCursorTooltip,
    hideShortcutDialogTooltip,
    shortcutContextMenuSelectController,
    showToast
  } = deps.shell;
  const { bookmarkParts, bookmarksRuntime, bookmarksShown } = deps.bookmarkStore;
  const {
    addSiteToShortcuts,
    closeShortcutDialog,
    hasShortcutForSite,
    openShortcutDialog
  } = deps.shortcutStore;
  const {
    addBookmarkFolderToShortcuts,
    deleteBookmarkFromContextTarget,
    hasShortcutForBookmarkFolder
  } = deps.transfers;
  const { openExternalNewTabUrl } = deps.navigation;

  const {
    openBookmarkEditor
  } = NEWTAB_BOOKMARK_ACTIONS.createBookmarkActions({
    bookmarksRuntime,
    openShortcutDialog
  });

  const {
    openBookmarkCascadeMenu,
    closeBookmarkCascadeMenu,
    syncOpenBookmarkCascadeAnchorVisual,
    positionBookmarkCascadeLevels,
    getTopBookmarks
  } = NEWTAB_BOOKMARK_CASCADE_ACTIONS.createBookmarkCascadeActions({
    shortcutGrid,
    bookmarkGrid: pageStructureRuntime.bookmark.grid,
    bookmarkParts,
    bookmarksShown,
    bookmarksRuntime
  });

  const {
    initFolderPathMorph,
    isFolderColorPickerOpen,
    scheduleFolderColorSync,
    loadFolderColors,
    openFolderColorPicker
  } = NEWTAB_FOLDER_COLORS.createFolderColors({
    settings,
    bookmarksRuntime,
    closeBookmarkCascadeMenu,
    closeShortcutDialog,
    hideCursorTooltip,
    t,
    bindShortcutDialogTooltip,
    hideShortcutDialogTooltip,
    showToast
  });
  dismissStack.setShouldIgnore(isFolderColorPickerOpen);

  const {
    isBookmarkContextMenuNode,
    closeBookmarkContextMenu,
    handleBookmarkItemContextMenu
  } = NEWTAB_BOOKMARK_CONTEXT_MENU.createBookmarkContextMenu({
    otherContextMenus: [shortcutContextMenuSelectController],
    dragSessions,
    bookmarkParts,
    locale,
    bookmarkContextMenuSelectController,
    bookmarksRuntime,
    t,
    openFolderColorPicker,
    openExternalNewTabUrl,
    openBookmarkEditor,
    deleteBookmarkFromContextTarget,
    hasShortcutForSite,
    addSiteToShortcuts,
    hasShortcutForBookmarkFolder,
    addBookmarkFolderToShortcuts,
    getShortcutRowFolderId: () => String(settings.get(shortcutFolderId) || ''),
    setShortcutRowFolder: (bookmarkId) => {
      void settings.set(shortcutFolderId, bookmarkId).catch(() => {});
    },
    hideCursorTooltip
  });

  return {
    closeBookmarkCascadeMenu,
    closeBookmarkContextMenu,
    getTopBookmarks,
    handleBookmarkItemContextMenu,
    initFolderPathMorph,
    isBookmarkContextMenuNode,
    isFolderColorPickerOpen,
    loadFolderColors,
    openBookmarkCascadeMenu,
    openBookmarkEditor,
    openFolderColorPicker,
    positionBookmarkCascadeLevels,
    scheduleFolderColorSync,
    syncOpenBookmarkCascadeAnchorVisual
  };
}

type BookmarkMenusPart = ReturnType<typeof createBookmarkMenusPart>;

export { createBookmarkMenusPart };
export type { BookmarkMenusPart };
