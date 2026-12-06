// Window resizes: re-measures the layout once per frame, and once more
// after the resize settles, without animating the blocks.
import type { SearchModeActions } from '../shared/search-panel/mode-actions';
import type { SiteSearchProvider } from '../domain/search/types';
import type { ViewportActivity } from './viewport-activity';
import type { BookmarksShown } from './bookmarks/bookmarks-shown';


interface PageResizeDeps {
  modeActions: SearchModeActions<SiteSearchProvider>;
  getBookmarkLimit(): number;
  applyNewtabWidthMode(): void;
  applyNewtabShortcutColumns(): void;
  // Each returns whether the grid's column count changed.
  applyBookmarkGridColumns(): boolean;
  keepBookmarkPageAnchorAfterLimitChange(previousLimit: number): void;
  renderCurrentBookmarkPage(): void;
  updateBookmarkGridHeightLock(): void;
  updateBookmarkSectionPosition(options?: { preserveSearchEntryLayout?: boolean; stabilizeDockDensity?: boolean }): void;
  positionBookmarkCascadeLevels(): void;
  updateSuggestionsFloatingLayout(): void;
  viewport: Pick<ViewportActivity, 'revision' | 'locked' | 'store'>;
  bookmarksShown: Pick<BookmarksShown, 'loadedOnce'>;
}

function createPageResize(deps: PageResizeDeps): void {
  const {
    bookmarksShown,
    modeActions,
    getBookmarkLimit,
    applyNewtabWidthMode,
    applyNewtabShortcutColumns,
    applyBookmarkGridColumns,
    keepBookmarkPageAnchorAfterLimitChange,
    renderCurrentBookmarkPage,
    updateBookmarkGridHeightLock,
    updateBookmarkSectionPosition,
    positionBookmarkCascadeLevels,
    updateSuggestionsFloatingLayout,
    viewport
  } = deps;


  let newtabResizeFrame = 0;
  function handleNewtabResize(): void {
    newtabResizeFrame = 0;
    const previousBookmarkLimit = getBookmarkLimit();
    applyNewtabWidthMode();
    applyNewtabShortcutColumns();
    const bookmarkColumnsChanged = applyBookmarkGridColumns();
    modeActions.updateSiteSearchPrefixLayout();
    if (bookmarkColumnsChanged && bookmarksShown.loadedOnce) {
      keepBookmarkPageAnchorAfterLimitChange(previousBookmarkLimit);
      renderCurrentBookmarkPage();
    }
    updateBookmarkGridHeightLock();
    updateBookmarkSectionPosition({
      preserveSearchEntryLayout: true,
      stabilizeDockDensity: true
    });
    positionBookmarkCascadeLevels();
    updateSuggestionsFloatingLayout();
  }

  let last = viewport.store.getSnapshot();
  viewport.store.subscribe(() => {
    const next = viewport.store.getSnapshot();
    const resized = next.revision !== last.revision;
    const released = last.locked && !next.locked;
    last = next;
    // Releasing the lock re-centers the search box; layout motion eases it
    // there from where the resize held it.
    if (released) {
      updateBookmarkSectionPosition();
    }
    if (resized && !newtabResizeFrame) {
      newtabResizeFrame = window.requestAnimationFrame(handleNewtabResize);
    }
  });
}

export { createPageResize };
export type { PageResizeDeps };
