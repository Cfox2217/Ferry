// The drags running on the page: a bookmark card's and a shortcut tile's.
// Each drag module starts and ends its own; the others read them so two
// drags never run at once and the page keeps still while one does.
import type { BookmarkDragSession } from './dom/bookmark-drag';
import type { ShortcutDragSession } from './shortcuts/shortcut-drag';
import type { SurfaceDragState } from './cross-surface-drag';

class DragSessions {
  private bookmarkSession: BookmarkDragSession | null = null;
  private shortcutSession: ShortcutDragSession | null = null;

  get bookmark(): BookmarkDragSession | null {
    return this.bookmarkSession;
  }

  get shortcut(): ShortcutDragSession | null {
    return this.shortcutSession;
  }

  // Whether a drag has left its threshold and moves its card or tile.
  get bookmarkDragging(): boolean {
    return Boolean(this.bookmarkSession && this.bookmarkSession.isDragging);
  }

  get shortcutDragging(): boolean {
    return Boolean(this.shortcutSession && this.shortcutSession.isDragging);
  }

  // Whether `state` is one of the running drags, past its threshold.
  isSurfaceDragRunning(state: SurfaceDragState | null): boolean {
    return Boolean(state && state.isDragging && (state === this.bookmarkSession ||
      state === this.shortcutSession));
  }

  setBookmark(session: BookmarkDragSession | null): void {
    this.bookmarkSession = session;
  }

  setShortcut(session: ShortcutDragSession | null): void {
    this.shortcutSession = session;
  }
}

export { DragSessions };
