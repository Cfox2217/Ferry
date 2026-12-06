// Opening, closing and positioning the bookmark cascade menu, moving it onto
// its folder's tile or card drawn anew, and the top-level bookmarks local
// search matches against.
import { getShortcutReorderTiles } from '../dom/shortcut-tiles';
import { getBookmarkCardId, getBookmarkReorderCards } from '../dom/bookmark-cards';
import type { BookmarkCascadeRuntime } from '../dom/bookmark-cascade-menu';
import type { BookmarkItem } from './bookmarks-store';
import type { BookmarksRuntime } from './bookmarks-runtime';
import type { BookmarksShown } from './bookmarks-shown';
import type { BookmarkSectionParts } from './bookmark-section-parts';


interface BookmarkCascadeActionsDeps {
  bookmarksRuntime: BookmarksRuntime;
  bookmarksShown: Pick<BookmarksShown, 'rootFolderId' | 'setRootFolderId'>;
  bookmarkParts: Pick<BookmarkSectionParts, 'cascade'>;
  shortcutGrid: HTMLElement;
  bookmarkGrid: HTMLElement;
}

type CascadeOpenArgs = Parameters<BookmarkCascadeRuntime['open']>;
type CascadeCloseOptions = Parameters<BookmarkCascadeRuntime['close']>[0];

function createBookmarkCascadeActions(deps: BookmarkCascadeActionsDeps) {
  const {
    bookmarkParts,
    bookmarksShown,
    bookmarksRuntime,
    shortcutGrid,
    bookmarkGrid
  } = deps;


  function openBookmarkCascadeMenu(item: CascadeOpenArgs[0], anchorElement: CascadeOpenArgs[1], options?: CascadeOpenArgs[2]): void {
    if (bookmarkParts.cascade) {
      bookmarkParts.cascade.open(item, anchorElement, {
        ...options,
        toggle: !options || options.dragMode !== true
      });
    }
  }

  // `{ animate: true }` folds the menu away rather than removing it at once.
  function closeBookmarkCascadeMenu(options?: CascadeCloseOptions): void {
    if (bookmarkParts.cascade) {
      bookmarkParts.cascade.close(options);
    }
  }

  function positionBookmarkCascadeLevels(): void {
    if (bookmarkParts.cascade) {
      bookmarkParts.cascade.positionLevels();
    }
  }

  // The bar's root folder's bookmarks: the only folder the section shows.
  function getTopBookmarks(limit: number): Promise<BookmarkItem[]> {
    const parsedLimit = Math.floor(limit);
    const safeLimit = Number.isFinite(parsedLimit) && parsedLimit > 0 ? parsedLimit : 0;
    return bookmarksRuntime.readFolder({ limit: safeLimit }).then((result) => {
      bookmarksShown.setRootFolderId(result.rootFolderId);
      return Array.isArray(result.items) ? result.items : [];
    });
  }

  // Moves the open menu onto its folder's card or shortcut drawn anew.
  function syncOpenBookmarkCascadeAnchorVisual(): boolean {
    if (!bookmarkParts.cascade || !bookmarkParts.cascade.isOpen()) {
      return false;
    }
    const rootFolderId = String(bookmarkParts.cascade.getRootFolderId() || '');
    if (!rootFolderId) {
      return false;
    }
    const shortcutAnchor = getShortcutReorderTiles(shortcutGrid).find((tile) =>
      tile.getAttribute('data-bookmark-id') === rootFolderId
    );
    const currentShortcutAnchor = shortcutAnchor && shortcutAnchor.getAttribute('aria-expanded') === 'true';
    const nextAnchor = (currentShortcutAnchor && shortcutAnchor) || getBookmarkReorderCards(bookmarkGrid).find((card) =>
      getBookmarkCardId(card) === rootFolderId
    ) || shortcutAnchor;
    return nextAnchor
      ? bookmarkParts.cascade.rebindAnchor(nextAnchor, { instant: true })
      : false;
  }

  return {
    syncOpenBookmarkCascadeAnchorVisual,
    openBookmarkCascadeMenu,
    closeBookmarkCascadeMenu,
    positionBookmarkCascadeLevels,
    getTopBookmarks
  };
}

type BookmarkCascadeActions = ReturnType<typeof createBookmarkCascadeActions>;

export { createBookmarkCascadeActions };
export type { BookmarkCascadeActions, BookmarkCascadeActionsDeps };
