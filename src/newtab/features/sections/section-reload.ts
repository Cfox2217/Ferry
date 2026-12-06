// Reloads the bookmark section when bookmarks change elsewhere, once the
// page is visible again.
import type { BookmarksRuntime } from '../../bookmarks/bookmarks-runtime';
import type { ShortcutList } from '../../shortcuts/shortcut-list';
import type { BookmarkSectionParts } from '../../bookmarks/bookmark-section-parts';

interface SectionReloadDeps {
  loadBookmarks(options: { force: boolean }): unknown;
  bookmarksRuntime: Pick<BookmarksRuntime, 'subscribe'>;
  refreshShortcutFolderReferences(): void;
  scheduleFolderColorSync(): void;
  markBookmarkTreeDirty(options: { preserveCascadeOpen: boolean; skipRuntimeInvalidate: boolean }): void;
  bookmarkMoveHistory: { clear(): void };
  shortcutList: Pick<ShortcutList, 'items'>;
  bookmarkParts: Pick<BookmarkSectionParts, 'cascade'>;
}

function createSectionReload(deps: SectionReloadDeps) {
  const {
    bookmarkParts,
    shortcutList,
    loadBookmarks,
    bookmarksRuntime,
    refreshShortcutFolderReferences,
    scheduleFolderColorSync,
    markBookmarkTreeDirty,
    bookmarkMoveHistory
  } = deps;

  const NEWTAB_EXTERNAL_CHANGE_DEBOUNCE_MS = 120;
  let bookmarkExternalChangeTimer = 0;

  function scheduleBookmarkReloadIfVisible(): void {
    if (document.visibilityState !== 'visible') {
      return;
    }
    if (bookmarkExternalChangeTimer) {
      window.clearTimeout(bookmarkExternalChangeTimer);
    }
    bookmarkExternalChangeTimer = window.setTimeout(() => {
      bookmarkExternalChangeTimer = 0;
      if (document.visibilityState === 'visible') {
        loadBookmarks({ force: true });
      }
    }, NEWTAB_EXTERNAL_CHANGE_DEBOUNCE_MS);
  }

  bookmarksRuntime.subscribe((change) => {
    if (shortcutList.items.some((shortcut) => shortcut.type === 'folder')) {
      refreshShortcutFolderReferences();
    }
    scheduleFolderColorSync();
    const cascadeOpen = Boolean(
      bookmarkParts.cascade &&
      typeof bookmarkParts.cascade.isOpen === 'function' &&
      bookmarkParts.cascade.isOpen()
    );
    if (change.isControlled) {
      markBookmarkTreeDirty({ preserveCascadeOpen: cascadeOpen, skipRuntimeInvalidate: true });
      return;
    }
    if (change.invalidatesHistory) {
      bookmarkMoveHistory.clear();
    }
    const shouldRefreshOpenCascade = change.shouldRefreshCascade && cascadeOpen;
    markBookmarkTreeDirty({ preserveCascadeOpen: shouldRefreshOpenCascade, skipRuntimeInvalidate: true });
    scheduleBookmarkReloadIfVisible();
    if (shouldRefreshOpenCascade && bookmarkParts.cascade) {
      bookmarkParts.cascade.refresh().catch((error: unknown) => {
        console.warn('[Lumno] Failed to refresh bookmark cascade after an outside change', error);
      });
    }
  });

  return { scheduleBookmarkReloadIfVisible };
}

type SectionReload = ReturnType<typeof createSectionReload>;

export { createSectionReload };
export type { SectionReload, SectionReloadDeps };
