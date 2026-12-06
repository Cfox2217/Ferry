// Loading and rendering the bookmark section.
import type { AppearanceModes } from '../../appearance-modes';
import type { BookmarkCascadeActions } from '../../bookmarks/bookmark-cascade-actions';
import type { BookmarkPager } from '../../bookmarks/bookmark-pager';
import type { BookmarksRuntime } from '../../bookmarks/bookmarks-runtime';
import type { PageLayout } from '../../page-layout';
import type { SectionHeaders } from '../../section-headers';
import type { PageFaviconCache } from '../../theme/page-favicon-cache';
import type { SettingPreview } from '../../setting-preview';
import { bookmarkCount } from '../../../domain/settings/bookmarks';
import { isRecord } from '../../../platform/storage-call';
import { FAVICON_CACHE_BOOT_WAIT_MS } from '../../newtab-config';
import type { AppliedThemeMode } from '../../theme/applied-theme-mode';
import type { BookmarksShown } from '../../bookmarks/bookmarks-shown';
import type { BookmarkSectionParts } from '../../bookmarks/bookmark-section-parts';
import { bookmarkSectionEvents } from '../../bookmarks/bookmark-section-events';

interface SectionLoadOptions {
  force?: boolean;
  skipFaviconWait?: boolean;
  // The section data revision the load was asked for; a newer one drops it.
  sectionDataRevision?: number;
}

interface SectionLoadersDeps extends
  Pick<BookmarkPager,
    'updateBookmarkGridHeightLock' | 'updateBookmarkPagerState' | 'getBookmarkPageCount' | 'renderCurrentBookmarkPage'>,
  Pick<PageLayout,
    'updateBookmarkSectionPosition' | 'setContentSectionVisible' | 'getBookmarkLimit'>,
  Pick<BookmarkCascadeActions, 'closeBookmarkCascadeMenu' | 'getTopBookmarks'>,
  Pick<AppearanceModes, 'followTheme'>,
  Pick<PageFaviconCache, 'areFaviconRenderCachesReady' | 'waitForFaviconRenderCaches'> {
  preview: Pick<SettingPreview, 'get'>;
  setBookmarkSurfaceVisible: SectionHeaders['setBookmarkSurfaceVisible'];
  updateBookmarkHeader: SectionHeaders['updateBookmarkHeader'];
  bookmarksRuntime: Pick<BookmarksRuntime, 'invalidate'>;
  appliedTheme: Pick<AppliedThemeMode, 'applied'>;
  bookmarksShown: Pick<BookmarksShown, 'allItems' | 'clear' | 'currentFolderId' | 'currentPage' | 'draw' | 'forgetSignature' | 'loadedOnce' | 'markLoaded' | 'rootFolderId' | 'setItems' | 'setRootCounts' | 'showPage'>;
  bookmarkParts: Pick<BookmarkSectionParts, 'view' | 'cascade'>;
}

function createSectionLoaders(deps: SectionLoadersDeps) {
  const {
    bookmarkParts,
    bookmarksShown,
    appliedTheme,
    preview,
    setBookmarkSurfaceVisible,
    updateBookmarkSectionPosition,
    bookmarksRuntime,
    closeBookmarkCascadeMenu,
    followTheme,
    areFaviconRenderCachesReady,
    waitForFaviconRenderCaches,
    getTopBookmarks,
    getBookmarkLimit,
    getBookmarkPageCount,
    updateBookmarkHeader,
    renderCurrentBookmarkPage
  } = deps;

  // Bumped by the startup pass; loads asked for under an older one are dropped when they land.
  let sectionDataRevision = 0;
  let bookmarkLoadToken = 0;
  let bookmarkDataDirty = true;

  function markBookmarkDataDirty(): void {
    bookmarkDataDirty = true;
  }

  function markBookmarkTreeDirty(options?: { preserveCascadeOpen?: boolean; skipRuntimeInvalidate?: boolean }): void {
    const preserveCascadeOpen = Boolean(options && options.preserveCascadeOpen);
    bookmarkDataDirty = true;
    if (!options || options.skipRuntimeInvalidate !== true) {
      bookmarksRuntime.invalidate();
    }
    if (!preserveCascadeOpen) {
      closeBookmarkCascadeMenu();
    }
  }

  function loadBookmarks(options?: SectionLoadOptions): Promise<void> {
    const config = options || {};
    const requestedSectionDataRevision = Number.isFinite(Number(config.sectionDataRevision))
      ? Number(config.sectionDataRevision)
      : sectionDataRevision;
    if (!appliedTheme.applied) {
      return followTheme().then(() => loadBookmarks({
        ...config,
        sectionDataRevision: requestedSectionDataRevision
      }));
    }
    const forceReload = Boolean(config.force);
    const skipFaviconWait = Boolean(config.skipFaviconWait);
    if (!skipFaviconWait && !areFaviconRenderCachesReady()) {
      const waitMs = forceReload ? Math.min(80, FAVICON_CACHE_BOOT_WAIT_MS) : FAVICON_CACHE_BOOT_WAIT_MS;
      return waitForFaviconRenderCaches(waitMs).then(() => (
        loadBookmarks({
          ...config,
          force: forceReload,
          skipFaviconWait: true,
          sectionDataRevision: requestedSectionDataRevision
        })
      ));
    }
    if (!forceReload && !bookmarkDataDirty && bookmarksShown.loadedOnce) {
      updateBookmarkSectionPosition();
      return Promise.resolve();
    }
    const requestToken = ++bookmarkLoadToken;
    if (!preview.get(bookmarkCount) || preview.get(bookmarkCount) <= 0) {
      closeBookmarkCascadeMenu();
      bookmarksShown.clear();
      setBookmarkSurfaceVisible(false);
      bookmarkDataDirty = false;
      bookmarksShown.markLoaded();
      updateBookmarkSectionPosition();
      return Promise.resolve();
    }
    return getTopBookmarks(0, bookmarksShown.currentFolderId).then((items) => {
      if (requestToken !== bookmarkLoadToken || requestedSectionDataRevision !== sectionDataRevision) {
        return;
      }
      if (!preview.get(bookmarkCount) || preview.get(bookmarkCount) <= 0) {
        closeBookmarkCascadeMenu();
        bookmarksShown.clear();
        setBookmarkSurfaceVisible(false);
        bookmarkDataDirty = false;
        bookmarksShown.markLoaded();
        updateBookmarkSectionPosition();
        return;
      }
      bookmarksShown.setItems(Array.isArray(items) ? items : []);
      const isAtRoot = String(bookmarksShown.currentFolderId || '') === String(bookmarksShown.rootFolderId || '1');
      if (isAtRoot) {
        bookmarksShown.setRootCounts(
          bookmarksShown.allItems.length,
          Math.min(getBookmarkLimit(), bookmarksShown.allItems.length)
        );
      }
      const pageCount = getBookmarkPageCount();
      if (bookmarksShown.currentPage > (pageCount - 1)) {
        bookmarksShown.showPage(pageCount - 1);
      }
      if (bookmarksShown.currentPage < 0) {
        bookmarksShown.showPage(0);
      }
      updateBookmarkHeader();
      renderCurrentBookmarkPage();
      bookmarkSectionEvents.emit('loaded', null);
      bookmarkDataDirty = false;
      bookmarksShown.markLoaded();
    });
  }

  function handleVisibilityChange(): void {
    if (document.visibilityState === 'visible' && (bookmarkDataDirty || !bookmarksShown.loadedOnce)) {
      void loadBookmarks();
    }
  }

  if (chrome && chrome.runtime && chrome.runtime.onMessage && typeof chrome.runtime.onMessage.addListener === 'function') {
    chrome.runtime.onMessage.addListener((message: unknown) => {
      if (!isRecord(message) || message.action !== 'lumno:newtab-refresh-sections') {
        return;
      }
      const section = message.section || 'all';
      if (section === 'bookmarks' || section === 'all') {
        markBookmarkDataDirty();
        void loadBookmarks({ force: true });
      }
    });
  }

  // One authoritative pass once every layout setting has settled.
  function startSectionDataPass(): { bookmarks: Promise<void> } {
    sectionDataRevision += 1;
    return { bookmarks: loadBookmarks({ force: true, sectionDataRevision }) };
  }

  bookmarkSectionEvents.on('changed', ({ keepCascadeOpen, cascadeRefresh }) => {
    markBookmarkTreeDirty({ preserveCascadeOpen: keepCascadeOpen });
    void loadBookmarks({ force: true });
    const cascade = bookmarkParts.cascade;
    if (keepCascadeOpen && cascade && cascade.isOpen()) {
      cascade.refresh(cascadeRefresh).catch((error: unknown) => {
        console.warn('[Lumno] Failed to refresh bookmark cascade after move', error);
      });
    }
  });

  bookmarkSectionEvents.on('shownChanged', ({ force }) => {
    markBookmarkDataDirty();
    void loadBookmarks(force ? { force: true } : undefined);
  });

  return {
    startSectionDataPass,
    markBookmarkDataDirty,
    markBookmarkTreeDirty,
    loadBookmarks,
    handleVisibilityChange
  };
}

type SectionLoaders = ReturnType<typeof createSectionLoaders>;

export { createSectionLoaders };
export type { SectionLoadOptions, SectionLoaders, SectionLoadersDeps };
