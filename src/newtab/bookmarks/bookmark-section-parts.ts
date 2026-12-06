// The bookmark section's mounted parts: the view that draws the cards and
// the folder menu that cascades from a card or a folder shortcut. Each is
// null until the section is made.
import type { BookmarkCascadeRuntime } from '../dom/bookmark-cascade-menu';
import type { BookmarksViewController } from '../react/bookmarks';
import { createViewStore } from '../../shared/react/view-store';

class BookmarkSectionParts {
  private bookmarksView: BookmarksViewController | null = null;
  private cascadeMenu: BookmarkCascadeRuntime | null = null;
  // The bookmark whose context menu is open, which its card shows.
  readonly contextMenuBookmark = createViewStore<{ id: string | null }>({ id: null });

  get view(): BookmarksViewController | null {
    return this.bookmarksView;
  }

  get cascade(): BookmarkCascadeRuntime | null {
    return this.cascadeMenu;
  }

  mount(parts: { view: BookmarksViewController; cascade: BookmarkCascadeRuntime }): void {
    this.bookmarksView = parts.view;
    this.cascadeMenu = parts.cascade;
  }
}

export { BookmarkSectionParts };
