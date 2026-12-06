// Bookmark actions started from the page: editing a bookmark in the
// shortcut dialog.
import { isShortcutFolderAnchor } from '../dom/shortcut-tiles';
import type { ShortcutDialogOpenOptions } from '../react/shortcut-dialog';
import type { BookmarkContextTarget } from './bookmark-context-menu';
import type { BookmarksRuntime } from './bookmarks-runtime';
import type { FolderItemIcon } from './folder-item-icons';
import { SHORTCUT_DIALOG_ITEM_BOOKMARK, SHORTCUT_DIALOG_ITEM_FOLDER } from '../menu-values';
import type { BookmarkSectionParts } from './bookmark-section-parts';

// The bookmark an action is for, as far as the actions read it.
type BookmarkEditTarget = Pick<BookmarkContextTarget, 'bookmarkId' | 'isFolder' | 'title'> &
  Partial<Pick<BookmarkContextTarget, 'url' | 'sourceKind'>> & { element: HTMLElement | null };


interface BookmarkActionsDeps {
  bookmarksRuntime: BookmarksRuntime;
  openShortcutDialog(options: ShortcutDialogOpenOptions): unknown;
  getFolderItemIcon(bookmarkId: string): FolderItemIcon | null;
  getFolderItemIconUrl(bookmarkId: string, url: string): string;
  getBrowserPageFaviconUrl(url: string): string;
  bookmarkParts: Pick<BookmarkSectionParts, 'cascade'>;
}

function createBookmarkActions(deps: BookmarkActionsDeps) {
  const {
    bookmarkParts,
    bookmarksRuntime,
    openShortcutDialog,
    getFolderItemIcon,
    getFolderItemIconUrl,
    getBrowserPageFaviconUrl
  } = deps;


  function openBookmarkEditor(target: BookmarkEditTarget | null): void {
    if (!target || !target.bookmarkId) {
      return;
    }
    const node = bookmarksRuntime.getNode(target.bookmarkId);
    const isFolder = Boolean(target.isFolder);
    const url = isFolder ? '' : String((node && node.url) || target.url || '');
    // Websites in a folder opened from a shortcut choose an icon like shortcuts.
    const cascadeRuntime = bookmarkParts.cascade;
    const iconEditable = !isFolder && target.sourceKind === 'cascade' && cascadeRuntime !== null &&
      isShortcutFolderAnchor(cascadeRuntime.getAnchor());
    const icon = iconEditable ? getFolderItemIcon(target.bookmarkId) : null;
    openShortcutDialog({
      mode: 'edit',
      itemType: isFolder ? SHORTCUT_DIALOG_ITEM_FOLDER : SHORTCUT_DIALOG_ITEM_BOOKMARK,
      iconEditable,
      iconPreviewUrl: iconEditable
        ? getFolderItemIconUrl(target.bookmarkId, url) || getBrowserPageFaviconUrl(url) : '',
      shortcut: {
        id: String(target.bookmarkId),
        title: String((node && node.title) || target.title || ''),
        url,
        ...(icon && icon.iconSource ? { iconSource: icon.iconSource } : {}),
        ...(icon && icon.iconSource === 'custom' ? { iconDataUrl: icon.dataUrl } : {})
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
