// Creates the page's layout controller, which places the search box and
// measures the sections, and the motion that slides the page's blocks
// together. The bookmark section is appended to the page's flow after the
// shortcuts, where its own margin sets the gap.
import * as LumnoNewtabLayoutMotion from '../layout-motion';
import { createLayoutController } from '../dom/layout';
import { NEWTAB_MOBILE_FLOW_BREAKPOINT_PX } from '../newtab-config';
import type { ViewportActivity } from '../viewport-activity';
import type { SearchBoxParts } from '../search/search-box-parts';
import type { BottomDockParts } from './bottom-dock-parts';
import { getNewtabTopOccupiedInsetPx } from '../dom/top-inset';

interface BottomDockRuntimeDeps {
  root: HTMLElement;
  bookmarkSection: HTMLElement | null;
  suggestionsSurface: HTMLElement | null;
  suggestionsOutline: HTMLElement | null;
  shouldAnimateNewtabLayoutShift(): boolean;
  applyNewtabWidthMode(): void;
  viewport: Pick<ViewportActivity, 'locked'>;
  searchBox: Pick<SearchBoxParts, 'inputParts'>;
  suggestionsContainer: HTMLElement;
  searchLayer: HTMLElement;
  shortcutSection: HTMLElement;
  topContentContainer: HTMLElement;
  bottomDockParts: Pick<BottomDockParts, 'mount'>;
}

function createBottomDockRuntime(deps: BottomDockRuntimeDeps) {
  const {
    topContentContainer,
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
    viewport,
    bottomDockParts
  } = deps;


  if (!bookmarkSection) {
    throw new Error('The New Tab bookmark section is unavailable.');
  }
  const SEARCH_LAYOUT_MIN_TOP_PX = 28;
  const SEARCH_LAYOUT_MIN_BOTTOM_PX = 20;
  const SEARCH_LAYOUT_UPSHIFT_RATIO = 0.06;
  const SEARCH_LAYOUT_UPSHIFT_MIN_PX = 24;
  const SEARCH_LAYOUT_UPSHIFT_MAX_PX = 80;
  const SEARCH_LAYOUT_CONTENT_SECTIONS_EXTRA_UPSHIFT_PX = 20;
  const SEARCH_LAYOUT_EMPTY_SECTIONS_EXTRA_UPSHIFT_PX = 96;
  const SEARCH_LAYOUT_NARROW_VIEWPORT_MIN_WIDTH_PX = 520;
  const SEARCH_LAYOUT_NARROW_VIEWPORT_MAX_WIDTH_PX = 1440;
  const SEARCH_LAYOUT_NARROW_TOP_INSET_PX = 16;
  const SEARCH_LAYOUT_NARROW_TOP_INSET_TRANSITION_PX = 64;
  const SEARCH_LAYOUT_SHORT_VIEWPORT_MAX_HEIGHT_PX = 680;
  const SEARCH_LAYOUT_SHORT_MIN_TOP_PX = 44;

  const layoutController = createLayoutController({
    documentObj: document,
    windowObj: window,
    root,
    searchLayer: () => searchLayer,
    inputParts: () => searchBox.inputParts,
    topContentContainer: () => topContentContainer,
    bookmarkSection,
    suggestionsContainer: suggestionsContainer,
    suggestionsSurface,
    suggestionsOutline,
    getTopInsetPx: getNewtabTopOccupiedInsetPx,
    constants: {
      minTopPx: SEARCH_LAYOUT_MIN_TOP_PX,
      minBottomPx: SEARCH_LAYOUT_MIN_BOTTOM_PX,
      upshiftRatio: SEARCH_LAYOUT_UPSHIFT_RATIO,
      upshiftMinPx: SEARCH_LAYOUT_UPSHIFT_MIN_PX,
      upshiftMaxPx: SEARCH_LAYOUT_UPSHIFT_MAX_PX,
      contentSectionsExtraUpshiftPx: SEARCH_LAYOUT_CONTENT_SECTIONS_EXTRA_UPSHIFT_PX,
      emptySectionsExtraUpshiftPx: SEARCH_LAYOUT_EMPTY_SECTIONS_EXTRA_UPSHIFT_PX,
      narrowViewportMinWidthPx: SEARCH_LAYOUT_NARROW_VIEWPORT_MIN_WIDTH_PX,
      narrowViewportMaxWidthPx: SEARCH_LAYOUT_NARROW_VIEWPORT_MAX_WIDTH_PX,
      narrowTopInsetPx: SEARCH_LAYOUT_NARROW_TOP_INSET_PX,
      narrowTopInsetTransitionPx: SEARCH_LAYOUT_NARROW_TOP_INSET_TRANSITION_PX,
      shortViewportMaxHeightPx: SEARCH_LAYOUT_SHORT_VIEWPORT_MAX_HEIGHT_PX,
      shortMinTopPx: SEARCH_LAYOUT_SHORT_MIN_TOP_PX,
      narrowLayoutBreakpointPx: NEWTAB_MOBILE_FLOW_BREAKPOINT_PX
    }
  });
  // Every block moves on its own when its sections change size.
  const layoutMotion = LumnoNewtabLayoutMotion.createLayoutMotion({
    documentObj: document,
    windowObj: window,
    getTargets: () => [
      { key: 'topContent', element: topContentContainer },
      { key: 'search', element: root },
      { key: 'shortcuts', element: shortcutSection },
      { key: 'bookmarks', element: bookmarkSection },
    ],
    canAnimate: () => shouldAnimateNewtabLayoutShift() &&
      !viewport.locked &&
      document.visibilityState === 'visible'
  });
  bottomDockParts.mount({
    layoutController,
    layoutMotion
  });
  applyNewtabWidthMode();

  // Puts the bookmark section after the shortcuts, in the page's flow.
  const bottomDockRuntime = {
    mount(parent?: HTMLElement | null): void {
      (parent || document.body).insertBefore(bookmarkSection, shortcutSection.nextSibling);
    }
  };

  return { bottomDockRuntime };
}

export { createBottomDockRuntime };
export type { BottomDockRuntimeDeps };
