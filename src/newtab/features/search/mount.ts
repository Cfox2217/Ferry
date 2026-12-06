// Puts the page together once its parts exist: the top content, the search
// layer, the shortcuts and results in the document, the wallpaper control
// with its outside presses, the bookmark
// bar and the section's place in the flow, and the window events the parts
// follow from then on.
import { isNode } from '../../../shared/dom-guards';
import { adaptiveToneEvents } from '../../wallpaper/tone-requests';
import type { PageContext } from '../../app/context';
import type { ServicesPart } from '../shell/services';
import type { BookmarkStorePart } from '../stores/bookmark-store';
import type { NavigationPart } from '../shell/navigation';
import type { BookmarkMenusPart } from '../menus/bookmark-menus';
import type { ThemePart } from '../appearance/theme';
import type { TopContentPart } from '../appearance/top-content';
import type { WallpaperPart } from '../appearance/wallpaper';
import type { DragsPart } from '../sections/drags';
import type { SectionViewsPart } from '../sections/section-views';
import type { SearchUiPart } from './search-ui';
import type { LayoutPart } from '../appearance/layout';

interface MountPartDeps {
  shell: ServicesPart;
  bookmarkStore: BookmarkStorePart;
  navigation: NavigationPart;
  bookmarkMenus: BookmarkMenusPart;
  theme: ThemePart;
  topContent: TopContentPart;
  wallpaper: WallpaperPart;
  drags: DragsPart;
  sectionViews: SectionViewsPart;
  searchUi: SearchUiPart;
  layout: Pick<LayoutPart, 'updateSuggestionsFloatingLayout'>;
}

function createMountPart(ctx: PageContext, deps: MountPartDeps) {
  const { root } = ctx;
  const searchLayer = ctx.structure.searchLayer;
  const shortcutSection = ctx.structure.shortcut.section;
  const suggestionsContainer = ctx.structure.suggestions.container;
  const suggestionsOutline = ctx.structure.suggestions.outline;
  const suggestionsSurface = ctx.structure.suggestions.surface;
  const topContentContainer = ctx.structure.topContent;
  const { dismissStack } = deps.shell;
  const { bookmarkParts } = deps.bookmarkStore;
  const { positionBookmarkCascadeLevels } = deps.bookmarkMenus;
  const {
    applyNewtabTopContentVisibility,
    renderNewtabTopContent,
    shouldSkipNewtabEntryMotion
  } = deps.topContent;
  const { wallpaperRuntime } = deps.wallpaper;
  const { finishBookmarkDrag, finishShortcutDrag } = deps.drags;
  const { layoutRuntime, handleVisibilityChange } = deps.sectionViews;
  const { inputParts } = deps.searchUi;
  const { updateSuggestionsFloatingLayout } = deps.layout;

  renderNewtabTopContent(!shouldSkipNewtabEntryMotion());
  applyNewtabTopContentVisibility();

  wallpaperRuntime.createControls();
  document.addEventListener('pointerdown', function(event) {
    if (!wallpaperRuntime.isPanelOpen()) {
      return;
    }
    const target = isNode(event.target) ? event.target : null;
    if (wallpaperRuntime.containsTarget(target)) {
      return;
    }
    wallpaperRuntime.closePanel();
  }, true);
  dismissStack.register('wallpaper-panel', {
    isOpen: wallpaperRuntime.isPanelOpen,
    close: () => {
      // Escape dismisses an open filter menu before it closes the whole panel.
      if (wallpaperRuntime.closeOpenMenu()) {
        return;
      }
      wallpaperRuntime.closePanel({ restoreFocus: true });
    }
  });

  document.body.insertBefore(topContentContainer, root);
  searchLayer.appendChild(inputParts.container);
  root.appendChild(searchLayer);
  const newtabAnchor = root.nextSibling;
  document.body.insertBefore(shortcutSection, newtabAnchor);
  document.body.insertBefore(suggestionsSurface, newtabAnchor);
  document.body.insertBefore(suggestionsOutline, newtabAnchor);
  document.body.insertBefore(suggestionsContainer, newtabAnchor);
  layoutRuntime.mount(document.body);
  const wallpaperControl = wallpaperRuntime.getControlElement();
  if (wallpaperControl) {
    document.body.appendChild(wallpaperControl);
  }

  window.addEventListener('blur', () => {
    finishShortcutDrag(null, { cancel: true });
    finishBookmarkDrag(null, { canceled: true });
  });
  window.addEventListener('visibilitychange', handleVisibilityChange);
  window.addEventListener('resize', () => adaptiveToneEvents.emit('stale', {}), { passive: true });
  // An open folder menu follows its anchor once per frame while the page
  // scrolls; scroll events run before that frame's animation callbacks, so
  // the menu never trails the page. The fixed suggestions layers anchor to
  // the search box, which scrolls with the page, so they follow it too.
  let bookmarkCascadeScrollFrame = 0;
  let suggestionsScrollFrame = 0;
  window.addEventListener('scroll', () => {
    adaptiveToneEvents.emit('stale', {});
    if (!bookmarkCascadeScrollFrame && bookmarkParts.cascade && bookmarkParts.cascade.isOpen()) {
      bookmarkCascadeScrollFrame = window.requestAnimationFrame(() => {
        bookmarkCascadeScrollFrame = 0;
        positionBookmarkCascadeLevels();
      });
    }
    if (!suggestionsScrollFrame &&
        suggestionsContainer.getAttribute('data-visible') === 'true') {
      suggestionsScrollFrame = window.requestAnimationFrame(() => {
        suggestionsScrollFrame = 0;
        updateSuggestionsFloatingLayout();
      });
    }
  }, { passive: true });

  return {};
}

type MountPart = ReturnType<typeof createMountPart>;

export { createMountPart };
export type { MountPart };
