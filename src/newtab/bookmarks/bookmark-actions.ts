// Bookmark actions started from the page: editing a bookmark in the
// shortcut dialog.
import type { ShortcutDialogOpenOptions } from '../react/shortcut-dialog';
import type { BookmarkContextTarget } from './bookmark-context-menu';
import type { BookmarksRuntime } from './bookmarks-runtime';
import { SHORTCUT_DIALOG_ITEM_BOOKMARK, SHORTCUT_DIALOG_ITEM_FOLDER } from '../menu-values';

// The bookmark an action is for, as far as the actions read it.
type BookmarkEditTarget = Pick<BookmarkContextTarget, 'bookmarkId' | 'isFolder' | 'title'> &
  Partial<Pick<BookmarkContextTarget, 'url' | 'sourceKind'>> & { element: HTMLElement | null };


interface BookmarkActionsDeps {
  bookmarksRuntime: BookmarksRuntime;
  openShortcutDialog(options: ShortcutDialogOpenOptions): unknown;
}

function createBookmarkActions(deps: BookmarkActionsDeps) {
  const {
    bookmarksRuntime,
    openShortcutDialog
  } = deps;


  function openBookmarkEditor(target: BookmarkEditTarget | null): void {
    if (!target || !target.bookmarkId) {
      return;
    }
    const node = bookmarksRuntime.getNode(target.bookmarkId);
    const isFolder = Boolean(target.isFolder);
    const url = isFolder ? '' : String((node && node.url) || target.url || '');
    openShortcutDialog({
      mode: 'edit',
      itemType: isFolder ? SHORTCUT_DIALOG_ITEM_FOLDER : SHORTCUT_DIALOG_ITEM_BOOKMARK,
      shortcut: {
        id: String(target.bookmarkId),
        title: String((node && node.title) || target.title || ''),
        url
      },
      sourceElement: target.element
    });
  }

  return {
    openBookmarkEditor
  };
}

export { createBookmarkActions };
export type { BookmarkActionsDeps, BookmarkEditTarget };
