// The bookmark section's heading, pager labels and the bookmark manager's
// button, and the section's visibility.
import type { Translate } from './newtab-types';
import type { PageLayout } from './page-layout';
import type { BookmarkHeaderStore } from './react/bookmark-header';
import type { TooltipBindings } from './tooltip-bindings';
import type { BookmarksShown } from './bookmarks/bookmarks-shown';
import { bookmarkSectionEvents } from './bookmarks/bookmark-section-events';

interface SectionHeadersDeps extends
  Pick<PageLayout, 'setContentSectionVisible'>,
  Pick<TooltipBindings, 'showTopActionTooltip' | 'hideTopActionTooltip'> {
  t: Translate;
  bookmarkSection: HTMLElement | null;
  bookmarkHeaderStore: BookmarkHeaderStore;
  openBookmarkManager(): void;
  bookmarksShown: Pick<BookmarksShown, 'pagerAvailability'>;
}

function createSectionHeaders(deps: SectionHeadersDeps) {
  const {
    t,
    setContentSectionVisible,
    bookmarkSection,
    bookmarkHeaderStore,
    openBookmarkManager,
    bookmarksShown,
    showTopActionTooltip,
    hideTopActionTooltip
  } = deps;

  function updateBookmarkHeader(): void {
    bookmarkHeaderStore.setState({ model: {
      heading: t('bookmarks_heading', '书签'),
      previous: {
        label: t('bookmarks_page_prev', '上一页'),
        enabled: bookmarksShown.pagerAvailability.previous
      },
      next: {
        label: t('bookmarks_page_next', '下一页'),
        enabled: bookmarksShown.pagerAvailability.next
      },
      managerLabel: t('bookmarks_open_manager', '打开书签管理页'),
      onPage: (step) => bookmarkSectionEvents.emit('pageRequested', { step }),
      onOpenManager: openBookmarkManager,
      showTooltip: (target, label, placement) => showTopActionTooltip(target, label, { placement }),
      hideTooltip: hideTopActionTooltip
    } });
  }

  function setBookmarkSurfaceVisible(visible: unknown): void {
    setContentSectionVisible(bookmarkSection, visible === true);
  }

  return {
    updateBookmarkHeader,
    setBookmarkSurfaceVisible
  };
}

type SectionHeaders = ReturnType<typeof createSectionHeaders>;

export { createSectionHeaders };
export type { SectionHeaders, SectionHeadersDeps };
