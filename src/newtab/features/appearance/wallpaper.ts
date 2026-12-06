// The wallpaper and what follows its reveal: the section panel settings,
// the wallpaper page and its first image, the appearance ready once both
// are in, and the page's entry motion.
import { createAdaptiveToneTargets } from '../../dom/adaptive-tone-targets';
import * as NEWTAB_ENTRY_MOTION from '../../entry-motion';
import * as LumnoNewtabSectionPanelSettings from '../../section-panel-settings';
import * as NEWTAB_WALLPAPER_PAGE from '../../wallpaper/wallpaper-page';
import { bookmarkColumns, bookmarkCount } from '../../../domain/settings';
import type { PageContext } from '../../app/context';
import type { ServicesPart } from '../shell/services';
import type { ShortcutStorePart } from '../stores/shortcut-store';
import type { NavigationPart } from '../shell/navigation';
import type { ThemePart } from './theme';
import type { LayoutPart } from './layout';
import type { TopContentPart } from './top-content';

interface WallpaperPartDeps {
  shell: ServicesPart;
  shortcutStore: ShortcutStorePart;
  navigation: NavigationPart;
  theme: ThemePart;
  layout: LayoutPart;
  topContent: TopContentPart;
}

function createWallpaperPart(ctx: PageContext, deps: WallpaperPartDeps) {
  const { formatMessage, locale, preview, root, settings, t } = ctx;
  const pageStructureRuntime = ctx.structure;
  const shortcutGrid = ctx.structure.shortcut.grid;
  const topContentContainer = ctx.structure.topContent;
  const { appliedTheme, beginToast, hideTopActionTooltip, showToast, showTopActionTooltip } = deps.shell;
  const { shortcutGroupHeaders, shortcutTiles } = deps.shortcutStore;
  const {
    followTheme,
    getScopedThemeMode,
    getSelectedThemeMode,
    getThemeScope,
    setThemeMode,
    setThemeScope
  } = deps.theme;
  const {
    finishEntryAnimationWait,
    getEffectiveNewtabSearchWidth,
    getSearchEntryViewportSnapshot,
    hasSearchEntryViewportChanged,
    initialNewtabInputAutoFocusReadyTask,
    newtabEntryAnimationReadyPromise,
    rememberSearchEntryViewport,
    setNewtabSearchWidth,
    setNewtabShortcutAddVisible,
    setNewtabShortcutColumns,
    setNewtabShortcutDockMagnificationEnabled,
    setNewtabShortcutGap,
    setNewtabShortcutSize,
    setNewtabShortcutsVisible,
    updateBookmarkSectionPosition,
    viewportActivity
  } = deps.layout;
  const { finishWordmarkEntryAnimation, shouldSkipNewtabEntryMotion } = deps.topContent;

  const sectionPanelSettings = LumnoNewtabSectionPanelSettings.createRuntime({
    windowObj: window,
    chromeObj: chrome,
    t,
    watchedKeys: [
      bookmarkCount.key,
      bookmarkColumns.key
    ],
    getBookmarkCount: () => preview.get(bookmarkCount),
    setBookmarkCount: (value, options) => {
      preview.set(bookmarkCount, value, options);
    },
    getBookmarkColumns: () => preview.get(bookmarkColumns),
    setBookmarkColumns: (value, options) => {
      preview.set(bookmarkColumns, value, options);
    }
  });

  // The surfaces that follow the wallpaper's tone, collected when it is applied.
  const getAdaptiveToneTargets = createAdaptiveToneTargets({
    root,
    shortcutGrid,
    shortcutTiles,
    shortcutGroupHeaders,
    topContentContainer,
    bookmarkTitleWrap: pageStructureRuntime.bookmark.titleWrap,
    bookmarkPagerPrevButton: pageStructureRuntime.bookmark.previousButton
  });
  const {
    wallpaperRuntime,
    bootstrapInitialWallpaper,
    markInitialWallpaperVisualReady,
    getWallpaperShownAt
  } = NEWTAB_WALLPAPER_PAGE.createWallpaperPage({
    getAdaptiveToneTargets,
    locale,
    appliedTheme,
    sectionPanelSettings,
    settings,
    preview,
    t,
    formatMessage,
    getSelectedThemeMode,
    getScopedThemeMode,
    getThemeScope,
    setThemeMode,
    setThemeScope,
    showToast,
    beginToast,
    showTopActionTooltip,
    hideTopActionTooltip,
    getEffectiveNewtabSearchWidth,
    setNewtabSearchWidth,
    setNewtabShortcutsVisible,
    setNewtabShortcutAddVisible,
    setNewtabShortcutDockMagnificationEnabled,
    setNewtabShortcutColumns,
    setNewtabShortcutSize,
    setNewtabShortcutGap,
    newtabEntryAnimationReadyPromise,
    initialNewtabInputAutoFocusReadyTask,
    followTheme
  });

  const initialWallpaperOverlayReadyTask = wallpaperRuntime.bootstrapInitialWallpaperOverlay();
  const initialWallpaperVisualReadyTask = Promise.all([
    followTheme(),
    initialWallpaperOverlayReadyTask.then(() => bootstrapInitialWallpaper()),
    initialWallpaperOverlayReadyTask
  ]).catch((error) => {
    console.warn('[Lumno] Initial new tab wallpaper setup failed.', error);
  }).then(() => {
    markInitialWallpaperVisualReady();
  });
  const initialAppearanceReadyTask = initialWallpaperVisualReadyTask.catch((error) => {
    console.warn('[Lumno] Initial new tab appearance setup failed.', error);
  });


  const {
    finishNewtabEntryAnimation,
    markNewtabReady
  } = NEWTAB_ENTRY_MOTION.createEntryMotion({
    getWallpaperShownAt,
    root,
    shouldSkipNewtabEntryMotion,
    updateBookmarkSectionPosition,
    finishWordmarkEntryAnimation,
    rememberSearchEntryViewport,
    getSearchEntryViewportSnapshot,
    hasSearchEntryViewportChanged,
    viewport: viewportActivity,
    onEntryDone: () => finishEntryAnimationWait()
  });

  return {
    finishNewtabEntryAnimation,
    initialAppearanceReadyTask,
    markNewtabReady,
    wallpaperRuntime
  };
}

type WallpaperPart = ReturnType<typeof createWallpaperPart>;

export { createWallpaperPart };
export type { WallpaperPart };
