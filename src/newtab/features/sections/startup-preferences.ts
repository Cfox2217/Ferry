// The page width and the bookmark section settings: drawn once read, and
// again whenever they or a dragged slider's value change.
import type { BookmarkPager } from '../../bookmarks/bookmark-pager';
import type { PageLayout } from '../../page-layout';
import type { SectionLoaders } from './section-loaders';
import type { SettingsStore } from '../../../platform/settings-store';
import { newtabSearchWidth, newtabWidthMode } from '../../../domain/settings/newtab-page';
import { bookmarkColumns, bookmarkCount, bookmarkFolderIconsVisible } from '../../../domain/settings/bookmarks';
import type { SettingPreview } from '../../setting-preview';
import type { BookmarksShown } from '../../bookmarks/bookmarks-shown';
import type { BookmarkSectionParts } from '../../bookmarks/bookmark-section-parts';

const SECTION_SETTINGS = [bookmarkCount, bookmarkColumns, bookmarkFolderIconsVisible];

interface StartupPreferencesDeps extends
  Pick<PageLayout,
    'getBookmarkLimit' | 'applyNewtabWidthMode' | 'applyBookmarkGridColumns' |
    'keepBookmarkPageAnchorAfterLimitChange' | 'updateBookmarkSectionPosition'> {
  settings: Pick<SettingsStore, 'get' | 'include' | 'subscribe'>;
  preview: Pick<SettingPreview, 'get' | 'store'>;
  renderCurrentBookmarkPage: BookmarkPager['renderCurrentBookmarkPage'];
  updateBookmarkGridHeightLock: BookmarkPager['updateBookmarkGridHeightLock'];
  markBookmarkDataDirty: SectionLoaders['markBookmarkDataDirty'];
  loadBookmarks: SectionLoaders['loadBookmarks'];
  bookmarksShown: Pick<BookmarksShown, 'loadedOnce' | 'showPage'>;
  bookmarkParts: Pick<BookmarkSectionParts, 'view'>;
}

function createStartupPreferences(deps: StartupPreferencesDeps) {
  const {
    bookmarkParts,
    bookmarksShown,
    settings,
    preview,
    getBookmarkLimit,
    applyNewtabWidthMode,
    applyBookmarkGridColumns,
    keepBookmarkPageAnchorAfterLimitChange,
    renderCurrentBookmarkPage,
    updateBookmarkGridHeightLock,
    updateBookmarkSectionPosition,
    markBookmarkDataDirty,
    loadBookmarks
  } = deps;

  function applyWidthMode(first: boolean): void {
    const previousBookmarkLimit = getBookmarkLimit();
    applyNewtabWidthMode();
    const bookmarkColumnsChanged = applyBookmarkGridColumns();
    if (bookmarkColumnsChanged && (!first || bookmarksShown.loadedOnce)) {
      keepBookmarkPageAnchorAfterLimitChange(previousBookmarkLimit);
      renderCurrentBookmarkPage();
    }
    updateBookmarkGridHeightLock();
    updateBookmarkSectionPosition();
  }
  settings.subscribe(newtabWidthMode, () => applyWidthMode(false));
  void settings.include([newtabWidthMode, newtabSearchWidth]).then(() => applyWidthMode(true));

  let shown = readSectionPreferences();
  function readSectionPreferences() {
    return {
      bookmarkCount: preview.get(bookmarkCount),
      bookmarkColumns: preview.get(bookmarkColumns),
      bookmarkFolderIconsVisible: preview.get(bookmarkFolderIconsVisible)
    };
  }
  function applySectionPreferences(first: boolean): void {
    const previous = shown;
    const next = readSectionPreferences();
    shown = next;
    if (next.bookmarkFolderIconsVisible !== previous.bookmarkFolderIconsVisible && bookmarkParts.view) {
      bookmarkParts.view.setFolderIconsVisible(next.bookmarkFolderIconsVisible);
    }
    if (next.bookmarkCount !== previous.bookmarkCount || (first && !bookmarksShown.loadedOnce)) {
      if (!first) {
        bookmarksShown.showPage(0);
      }
      markBookmarkDataDirty();
      void loadBookmarks({ force: !first });
    }
    if (first || next.bookmarkColumns !== previous.bookmarkColumns) {
      if (!first) {
        keepBookmarkPageAnchorAfterLimitChange(getBookmarkLimit(previous.bookmarkColumns));
      }
      applyBookmarkGridColumns();
      if (!first) {
        renderCurrentBookmarkPage();
      }
      updateBookmarkGridHeightLock();
      updateBookmarkSectionPosition();
    }
  }
  settings.subscribe(SECTION_SETTINGS, () => applySectionPreferences(false));
  preview.store.subscribe(() => applySectionPreferences(false));
  void settings.include(SECTION_SETTINGS).then(() => applySectionPreferences(true));
}

type StartupPreferences = ReturnType<typeof createStartupPreferences>;

export { createStartupPreferences };
export type { StartupPreferences, StartupPreferencesDeps };
