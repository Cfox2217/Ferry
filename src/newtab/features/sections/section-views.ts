// The bookmark section's view, the bottom dock, its data loading, reloads,
// and the startup preferences that wait for the first pass.
import * as NEWTAB_BOOKMARK_SECTION from '../../bookmarks/bookmark-section';
import * as NEWTAB_SECTION_LOADERS from './section-loaders';
import * as NEWTAB_SECTION_RELOAD from './section-reload';
import * as NEWTAB_BOTTOM_DOCK_RUNTIME from '../../shortcuts/bottom-dock-runtime';
import * as NEWTAB_STARTUP_PREFERENCES from './startup-preferences';
import { normalizeHost } from '../../../domain/favicon/brand-accents';
import { stableHashCode } from '../../../domain/color';
import type { PageContext } from '../../app/context';
import type { ServicesPart } from '../shell/services';
import type { BookmarkStorePart } from '../stores/bookmark-store';
import type { ShortcutStorePart } from '../stores/shortcut-store';
import type { NavigationPart } from '../shell/navigation';
import type { BookmarkMenusPart } from '../menus/bookmark-menus';
import type { SearchCorePart } from '../sources/search-core';
import type { ThemePart } from '../appearance/theme';
import type { LayoutPart } from '../appearance/layout';
import type { TopContentPart } from '../appearance/top-content';
import type { HeadersPart } from './headers';
import type { DragsPart } from './drags';

interface SectionViewsPartDeps {
  shell: ServicesPart;
  bookmarkStore: BookmarkStorePart;
  shortcutStore: ShortcutStorePart;
  navigation: NavigationPart;
  bookmarkMenus: BookmarkMenusPart;
  searchCore: SearchCorePart;
  theme: ThemePart;
  layout: LayoutPart;
  topContent: TopContentPart;
  sections: HeadersPart;
  drags: DragsPart;
}

function createSectionViewsPart(ctx: PageContext, deps: SectionViewsPartDeps) {
  const { formatMessage, preview, root, settings, t } = ctx;
  const bookmarkSection = ctx.structure.bookmark.section;
  const pageStructureRuntime = ctx.structure;
  const searchLayer = ctx.structure.searchLayer;
  const shortcutSection = ctx.structure.shortcut.section;
  const suggestionsContainer = ctx.structure.suggestions.container;
  const suggestionsOutline = ctx.structure.suggestions.outline;
  const suggestionsSurface = ctx.structure.suggestions.surface;
  const topContentContainer = ctx.structure.topContent;
  const {
    appliedTheme,
    areFaviconRenderCachesReady,
    bindCursorTooltip,
    bookmarkCascadeCopyTooltipController,
    copyBookmarkUrl,
    dismissStack,
    dragSessions,
    getBrowserPageFaviconUrl,
    getChromeFaviconUrl,
    getSiteDisplayName,
    getUrlDisplay,
    hideCursorTooltip,
    hideTopActionTooltip,
    isLocalNetworkHost,
    sanitizeDisplayText,
    searchBox,
    waitForFaviconRenderCaches
  } = deps.shell;
  const {
    bookmarkCards,
    bookmarkMoveHistory,
    bookmarkParts,
    bookmarksRuntime,
    bookmarksShown
  } = deps.bookmarkStore;
  const { getFolderItemIconUrl, refreshShortcutFolderReferences, shortcutList } = deps.shortcutStore;
  const { navigateToUrl, openUrlFromNewtabCard } = deps.navigation;
  const {
    closeBookmarkCascadeMenu,
    getTopBookmarks,
    handleBookmarkItemContextMenu,
    initFolderPathMorph,
    isBookmarkContextMenuNode,
    openBookmarkCascadeMenu,
    scheduleFolderColorSync,
    syncBookmarkTopbarSurfaceAppearance
  } = deps.bookmarkMenus;
  const {
    getHostFromUrl,
    getImmediateThemeForSuggestion,
    queueThemeForTarget
  } = deps.searchCore;
  const {
    applyBookmarkCardTheme,
    attachFaviconWithFallbacks,
    followTheme
  } = deps.theme;
  const {
    applyBookmarkGridColumns,
    applyNewtabWidthMode,
    bottomDockParts,
    getBookmarkLimit,
    isCardActivationSuppressed,
    keepBookmarkPageAnchorAfterLimitChange,
    setContentSectionVisible,
    updateBookmarkSectionPosition,
    viewportActivity
  } = deps.layout;
  const { shouldAnimateNewtabLayoutShift } = deps.topContent;
  const {
    getBookmarkPageCount,
    navigateBookmarkFolder,
    renderCurrentBookmarkPage,
    setBookmarkSurfaceVisible,
    setNewtabTopOccupied,
    syncBookmarkSurfaceMode,
    updateBookmarkGridHeightLock,
    updateBookmarkHeader,
    updateBookmarkPagerState
  } = deps.sections;
  const { handleBookmarkCascadeItemPointerDown, handleBookmarkDragPointerDown } = deps.drags;

  NEWTAB_BOOKMARK_SECTION.createBookmarkSection({
    navigateBookmarkFolder,
    dragSessions,
    bookmarkParts,
    bookmarksShown,
    settings,
    preview,
    setContentSectionVisible,
    bookmarkSection,
    pageStructureRuntime,
    t,
    handleBookmarkDragPointerDown,
    applyBookmarkGridColumns,
    bookmarkCards,
    formatMessage,
    sanitizeDisplayText,
    getHostFromUrl,
    getSiteDisplayName,
    getUrlDisplay,
    initFolderPathMorph,
    stableHashCode,
    normalizeHost,
    attachFaviconWithFallbacks,
    isLocalNetworkHost,
    getChromeFaviconUrl,
    getBrowserPageFaviconUrl,
    getImmediateThemeForSuggestion,
    queueThemeForTarget,
    applyBookmarkCardTheme,
    bindCursorTooltip,
    hideCursorTooltip,
    openBookmarkCascadeMenu,
    copyBookmarkUrl,
    handleBookmarkItemContextMenu,
    isCardActivationSuppressed,
    navigateToUrl,
    openUrlFromNewtabCard,
    dismissStack,
    getFolderItemIconUrl,
    bookmarksRuntime,
    bookmarkCascadeCopyTooltipController,
    hideTopActionTooltip,
    handleBookmarkCascadeItemPointerDown,
    isBookmarkContextMenuNode,
    setNewtabTopOccupied,
    syncBookmarkTopbarSurfaceAppearance,
    syncBookmarkSurfaceMode
  });

  const {
    bottomDockRuntime,
    bottomDock
  } = NEWTAB_BOTTOM_DOCK_RUNTIME.createBottomDockRuntime({
    topContentContainer,
    bottomDockParts,
    shortcutSection,
    searchLayer,
    suggestionsContainer,
    searchBox,
    root,
    bookmarkSection,
    suggestionsSurface,
    suggestionsOutline,
    shouldAnimateNewtabLayoutShift,
    applyNewtabWidthMode,
    viewport: viewportActivity
  });

  const {
    startSectionDataPass,
    markBookmarkDataDirty,
    markBookmarkTreeDirty,
    loadBookmarks,
    handleVisibilityChange
  } = NEWTAB_SECTION_LOADERS.createSectionLoaders({
    bookmarkParts,
    bookmarksShown,
    appliedTheme,
    preview,
    setBookmarkSurfaceVisible,
    updateBookmarkGridHeightLock,
    updateBookmarkSectionPosition,
    updateBookmarkPagerState,
    bookmarksRuntime,
    closeBookmarkCascadeMenu,
    followTheme,
    areFaviconRenderCachesReady,
    waitForFaviconRenderCaches,
    getTopBookmarks,
    getBookmarkLimit,
    getBookmarkPageCount,
    updateBookmarkHeader,
    renderCurrentBookmarkPage,
    setContentSectionVisible
  });

  NEWTAB_STARTUP_PREFERENCES.createStartupPreferences({
    bookmarkParts,
    bookmarksShown,
    preview,
    settings,
    getBookmarkLimit,
    applyNewtabWidthMode,
    applyBookmarkGridColumns,
    keepBookmarkPageAnchorAfterLimitChange,
    renderCurrentBookmarkPage,
    updateBookmarkGridHeightLock,
    updateBookmarkSectionPosition,
    markBookmarkDataDirty,
    loadBookmarks
  });

  const { scheduleBookmarkReloadIfVisible } = NEWTAB_SECTION_RELOAD.createSectionReload({
    bookmarkParts,
    shortcutList,
    loadBookmarks,
    bookmarksRuntime,
    refreshShortcutFolderReferences,
    scheduleFolderColorSync,
    markBookmarkTreeDirty,
    bookmarkMoveHistory
  });

  return {
    bottomDock,
    bottomDockRuntime,
    handleVisibilityChange,
    scheduleBookmarkReloadIfVisible,
    startSectionDataPass
  };
}

type SectionViewsPart = ReturnType<typeof createSectionViewsPart>;

export { createSectionViewsPart };
export type { SectionViewsPart };
