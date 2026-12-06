// The page as a whole: following the window's visibility, focus and system
// theme, warming the favicon caches, the glass surfaces, resizing, and the
// page's keyboard shortcuts.
import * as NEWTAB_PAGE_KEYBOARD from '../../page-keyboard';
import * as NEWTAB_PAGE_RESIZE from '../../page-resize';
import * as NEWTAB_GLASS_SURFACES from '../../theme/glass-surfaces';
import type { PageContext } from '../../app/context';
import type { ServicesPart } from '../shell/services';
import type { BookmarkStorePart } from '../stores/bookmark-store';
import type { TransfersPart } from '../stores/transfers';
import type { BookmarkMenusPart } from '../menus/bookmark-menus';
import type { SearchCorePart } from '../sources/search-core';
import type { ThemePart } from '../appearance/theme';
import type { LayoutPart } from '../appearance/layout';
import type { HeadersPart } from '../sections/headers';
import type { DragsPart } from '../sections/drags';
import type { SearchUiPart } from './search-ui';

interface PagePartDeps {
  shell: ServicesPart;
  bookmarkStore: BookmarkStorePart;
  transfers: TransfersPart;
  bookmarkMenus: BookmarkMenusPart;
  searchCore: SearchCorePart;
  theme: ThemePart;
  layout: LayoutPart;
  sections: HeadersPart;
  drags: DragsPart;
  searchUi: SearchUiPart;
}

function createPagePart(ctx: PageContext, deps: PagePartDeps) {
  const { settings } = ctx;
  const suggestionsContainer = ctx.structure.suggestions.container;
  const { dismissStack, dragSessions, faviconCacheRuntime, hideToast, searchBox } = deps.shell;
  const { bookmarksShown } = deps.bookmarkStore;
  const { performBookmarkMoveHistoryAction } = deps.transfers;
  const {
    isFolderColorPickerOpen,
    positionBookmarkCascadeLevels,
    syncBookmarkTopbarSurfaceAppearance
  } = deps.bookmarkMenus;
  const { modeActions, scheduleThemeResolutionFlush, suggestionModifiers } = deps.searchCore;
  const { refreshThemeAwareFavicons, scheduleThemeAwareFaviconRescue, syncSystemThemeMode } = deps.theme;
  const {
    applyBookmarkGridColumns,
    applyNewtabShortcutColumns,
    applyNewtabWidthMode,
    getBookmarkLimit,
    keepBookmarkPageAnchorAfterLimitChange,
    rememberSearchEntryViewport,
    updateBookmarkSectionPosition,
    updateSuggestionsFloatingLayout,
    viewportActivity
  } = deps.layout;
  const { renderCurrentBookmarkPage, updateBookmarkGridHeightLock } = deps.sections;
  const { finishBookmarkDrag, finishShortcutDrag } = deps.drags;
  const { numberShortcutOptions, suggestionItems, tabKey } = deps.searchUi;

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') {
      rememberSearchEntryViewport();
      hideToast();
    }
    if (document.visibilityState !== 'visible') {
      return;
    }
    syncSystemThemeMode();
  });
  window.addEventListener('pageshow', () => {
    hideToast();
    syncSystemThemeMode();
  });
  window.addEventListener('focus', () => {
    hideToast();
    syncSystemThemeMode();
  });
  window.addEventListener('blur', hideToast);
  window.addEventListener('pagehide', hideToast);

  // Kick off favicon cache warmup early; theme tint work flushes when storage is ready.
  void faviconCacheRuntime.ensureCachesReady().then(() => {
    scheduleThemeResolutionFlush(0);
    refreshThemeAwareFavicons();
    scheduleThemeAwareFaviconRescue();
  });

  const {
    followNewtabGlassStyle
  } = NEWTAB_GLASS_SURFACES.createGlassSurfaces({
    settings,
    preview: ctx.preview,
    syncBookmarkTopbarSurfaceAppearance
  });

  NEWTAB_PAGE_RESIZE.createPageResize({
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
    viewport: viewportActivity
  });

  NEWTAB_PAGE_KEYBOARD.createPageKeyboard({
    isFolderColorPickerOpen,
    dragSessions,
    suggestionsContainer,
    searchBox,
    suggestionModifiers,
    handleSearchTabKey: tabKey.handle,
    dismissStack,
    finishShortcutDrag,
    finishBookmarkDrag,
    performBookmarkMoveHistoryAction,
    suggestionItems,
    numberShortcutOptions
  });

  return {
    followNewtabGlassStyle
  };
}

type PagePart = ReturnType<typeof createPagePart>;

export { createPagePart };
export type { PagePart };
