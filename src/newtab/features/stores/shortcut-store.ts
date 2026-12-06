// The shortcuts and what keeps them: their list as a view of one bookmark
// folder, the icons of websites in shortcut folders, the shortcut dialog,
// and the tiles' slide and scrolling.
import * as LumnoShortcutFaviconStore from '../../../platform/shortcut-favicon-store';
import * as LumnoNewtabFolderItemIcons from '../../bookmarks/folder-item-icons';
import { normalizeHost } from '../../../domain/favicon/brand-accents';
import type { ShortcutTileElement } from '../../react/shortcuts';
import { ShortcutList } from '../../shortcuts/shortcut-list';
import { createShortcutFavicons } from '../../shortcuts/shortcut-favicons';
import { createShortcutData } from '../../shortcuts/shortcut-data';
import { createShortcutDialogActions } from '../../shortcuts/shortcut-dialog-actions';
import { ShortcutLayoutAnimation } from '../../dom/shortcut-layout-animation';
import { ShortcutAreaScroll } from '../../dom/shortcut-area-scroll';
import type { PageContext } from '../../app/context';
import type { ServicesPart } from '../shell/services';
import type { BookmarkStorePart } from './bookmark-store';

interface ShortcutStorePartDeps {
  shell: ServicesPart;
  bookmarkStore: BookmarkStorePart;
}

function createShortcutStorePart(ctx: PageContext, deps: ShortcutStorePartDeps) {
  const { formatMessage, localStorageArea, locale, settings, t } = ctx;
  const shortcutGrid = ctx.structure.shortcut.grid;
  const {
    bindShortcutDialogTooltip,
    dragSessions,
    faviconCacheRuntime,
    getPageFaviconUrlResolver,
    getPersistedFaviconDataEntry,
    hideShortcutDialogTooltip,
    hideShortcutTooltip,
    historyLock,
    sanitizeDisplayText,
    showToast
  } = deps.shell;
  const { bookmarkParts, bookmarksRuntime } = deps.bookmarkStore;

  // The slide the shortcut tiles make when the grid changes.
  const shortcutLayoutAnimation = new ShortcutLayoutAnimation(shortcutGrid);
  // The shortcut section's scrolling while a drag holds the pointer by its edge.
  const shortcutAreaScroll = new ShortcutAreaScroll(shortcutGrid);
  // The shortcuts the page shows.
  const shortcutList = new ShortcutList();
  const folderItemIconStore = LumnoNewtabFolderItemIcons.createStore({
    storageArea: localStorageArea
  });
  const shortcutFaviconStore = LumnoShortcutFaviconStore.createShortcutFaviconStore({
    chromeApi: typeof chrome !== 'undefined' ? chrome : null,
    storageArea: localStorageArea,
    lockManager: window.navigator && window.navigator.locks
  });

  // Icon snapshots and the icons of websites in shortcut folders.
  const shortcutFavicons = createShortcutFavicons({
    settings,
    shortcutList,
    bookmarksRuntime,
    folderItemIconStore,
    shortcutFaviconStore,
    faviconCacheRuntime,
    getPersistedFaviconDataEntry,
    getPageFaviconUrlResolver
  });
  const {
    getFolderItemIconUrl,
    getFolderItemIcon,
    getFolderItemIconForShortcut,
    updateFolderItemIcons,
    getShortcutFaviconDataUrl,
    getShortcutFaviconCandidateUrl
  } = shortcutFavicons;

  // The shortcuts, loaded and saved as bookmark changes.
  const shortcutData = createShortcutData({
    settings,
    shortcutList,
    bookmarksRuntime,
    historyLock,
    dragSessions,
    normalizeHost,
    sanitizeDisplayText,
    t,
    showToast
  });
  const {
    getShortcutFolderId,
    getVisibleShortcuts,
    getShortcutTitle,
    getShortcutStoreOptions,
    refreshShortcutFolderReferences,
    followStoredShortcutData,
    loadVisibleShortcuts,
    persistShortcuts,
    isWebDavBackingUpShortcuts,
    getShortcutGroups,
    hasShortcutForSite,
    addSiteToShortcuts,
    removeShortcutById,
    getShortcutById
  } = shortcutData;
  followStoredShortcutData();

  // The shortcut dialog, which adds and edits shortcuts and names folders.
  const {
    openShortcutDialog,
    closeShortcutDialog,
    openShortcutAddDialog
  } = createShortcutDialogActions({
    settings,
    locale,
    t,
    formatMessage,
    showToast,
    hideShortcutTooltip,
    bindShortcutDialogTooltip,
    hideShortcutDialogTooltip,
    shortcutList,
    bookmarksRuntime,
    bookmarkParts
  });

  const shortcutTiles: ShortcutTileElement[] = [];

  const shortcutGroupHeaders: HTMLElement[] = [];

  return {
    addSiteToShortcuts,
    closeShortcutDialog,
    getFolderItemIcon,
    getFolderItemIconForShortcut,
    getFolderItemIconUrl,
    getShortcutById,
    getShortcutFaviconCandidateUrl,
    getShortcutFaviconDataUrl,
    getShortcutFolderId,
    getShortcutGroups,
    getShortcutStoreOptions,
    getShortcutTitle,
    getVisibleShortcuts,
    hasShortcutForSite,
    isWebDavBackingUpShortcuts,
    loadVisibleShortcuts,
    openShortcutAddDialog,
    openShortcutDialog,
    persistShortcuts,
    refreshShortcutFolderReferences,
    removeShortcutById,
    shortcutAreaScroll,
    shortcutData,
    shortcutFavicons,
    shortcutGroupHeaders,
    shortcutLayoutAnimation,
    shortcutList,
    shortcutTiles,
    updateFolderItemIcons
  };
}

type ShortcutStorePart = ReturnType<typeof createShortcutStorePart>;

export { createShortcutStorePart };
export type { ShortcutStorePart };
