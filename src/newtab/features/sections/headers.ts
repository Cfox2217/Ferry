// The section headers and the bookmark pager: the bookmark heading, and
// turning the bookmark pages by the pager, a swipe or the wheel.
import * as NEWTAB_BOOKMARK_PAGER from '../../bookmarks/bookmark-pager';
import * as NEWTAB_SECTION_HEADERS from '../../section-headers';
import * as LumnoMessaging from '../../../platform/messaging';
import type { PageContext } from '../../app/context';
import type { ServicesPart } from '../shell/services';
import type { BookmarkStorePart } from '../stores/bookmark-store';
import type { LayoutPart } from '../appearance/layout';

interface HeadersPartDeps {
  shell: ServicesPart;
  bookmarkStore: BookmarkStorePart;
  layout: LayoutPart;
}

function createHeadersPart(ctx: PageContext, deps: HeadersPartDeps) {
  const { t } = ctx;
  const bookmarkSection = ctx.structure.bookmark.section;
  const pageStructureRuntime = ctx.structure;
  const shortcutSection = ctx.structure.shortcut.section;
  const { dragSessions, hideTopActionTooltip, showTopActionTooltip } = deps.shell;
  const { bookmarkParts, bookmarksShown } = deps.bookmarkStore;
  const {
    getBookmarkGridColumnCount,
    getBookmarkLimit,
    isContentSectionVisible,
    setContentSectionVisible,
    updateBookmarkSectionPosition
  } = deps.layout;

  const {
    updateBookmarkHeader,
    setBookmarkSurfaceVisible
  } = NEWTAB_SECTION_HEADERS.createSectionHeaders({
    t,
    setContentSectionVisible,
    bookmarkSection,
    showTopActionTooltip,
    hideTopActionTooltip,
    bookmarkHeaderStore: pageStructureRuntime.bookmark.headerStore,
    bookmarksShown,
    openBookmarkManager: () => {
      if (!chrome || !chrome.runtime || !chrome.runtime.sendMessage) {
        return;
      }
      LumnoMessaging.sendBackgroundMessage(chrome.runtime, { action: 'openBookmarkManager' });
    }
  });

  const {
    getBookmarkPageCount,
    updateBookmarkPagerState,
    updateBookmarkGridHeightLock,
    renderCurrentBookmarkPage,
    switchBookmarkPageDuringDrag,
    handleBookmarkWheel
  } = NEWTAB_BOOKMARK_PAGER.createBookmarkPager({
    setBookmarkSurfaceVisible,
    shortcutSection,
    dragSessions,
    bookmarkParts,
    bookmarkGrid: pageStructureRuntime.bookmark.grid,
    bookmarksShown,
    getBookmarkLimit,
    updateBookmarkHeader,
    getBookmarkGridColumnCount,
    updateBookmarkSectionPosition
  });
  // A swipe or wheel turn over the bookmarks turns their pages.
  bookmarkSection.addEventListener('wheel', (event) => {
    if (!event || !isContentSectionVisible(bookmarkSection)) {
      return;
    }
    handleBookmarkWheel(event);
  }, { passive: false });

  return {
    getBookmarkPageCount,
    renderCurrentBookmarkPage,
    setBookmarkSurfaceVisible,
    switchBookmarkPageDuringDrag,
    updateBookmarkGridHeightLock,
    updateBookmarkHeader,
    updateBookmarkPagerState
  };
}

type HeadersPart = ReturnType<typeof createHeadersPart>;

export { createHeadersPart };
export type { HeadersPart };
