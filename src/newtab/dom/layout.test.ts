import { afterEach, describe, expect, it } from 'vitest';
import {
  CONTENT_MAX_WIDTH_PX,
  SEARCH_WIDTH_CONFIG,
  STANDARD_SEARCH_MAX_WIDTH_PX,
  createLayoutController,
  getAdaptiveGridColumnCount,
  getGridContentWidthForColumns,
  type LayoutConstants
} from './layout';
import { createLayout, type Box, type Layout } from '../../../tests/fakes/layout';

// The layout controller over a page of plain elements: the search entry
// (root, layer and input), the wordmark above it, the shortcuts and the
// bookmark section, each with a box.

interface FixtureOptions {
  innerWidth?: number;
  innerHeight?: number;
  rootBox?: Partial<Box>;
  bookmarkBox?: Partial<Box>;
  bookmarkVisible?: boolean;
  bookmarkMarginTopPx?: number;
  topInsetPx?: number;
  constants?: LayoutConstants;
}

afterEach(() => {
  document.body.removeAttribute('style');
  document.body.removeAttribute('class');
  Array.from(document.body.attributes).forEach((attribute) => document.body.removeAttribute(attribute.name));
});

function element(style: Record<string, string> = {}): HTMLElement {
  const node = document.createElement('div');
  Object.entries(style).forEach(([name, value]) => node.style.setProperty(name, value));
  return node;
}

function box(left: number, top: number, width: number, height: number): Box {
  return { left, top, width, height };
}

function createFixture(layout: Layout, options: FixtureOptions = {}) {
  layout.viewport({ width: options.innerWidth ?? 1280, height: options.innerHeight ?? 900 });
  const root = layout.place(element({ 'padding-top': '4px', 'padding-bottom': '4px', 'border-top': '1px solid', 'border-bottom': '1px solid', 'min-height': '55px' }),
    { ...box(180, 200, 720, 55), ...options.rootBox });
  const searchLayer = layout.place(element({ 'border-top': '1px solid', 'border-bottom': '1px solid', 'min-height': '45px' }), box(180, 200, 720, 45));
  const inputContainer = layout.place(element(), box(184, 204, 712, 45));
  const wordmark = layout.place(element(), box(180, 98, 720, 74));
  wordmark.setAttribute('data-visible', 'true');
  const shortcutSection = layout.place(element(), box(420, 270, 240, 72));
  shortcutSection.setAttribute('data-visible', 'true');
  const bookmarkSection = layout.place(
    element({ 'margin-top': `${options.bookmarkMarginTopPx ?? 28}px` }),
    { ...box(120, 652, 1040, 220), ...options.bookmarkBox }
  );
  bookmarkSection.setAttribute('data-visible', options.bookmarkVisible === false ? 'false' : 'true');
  const suggestionsContainer = layout.place(element({ 'padding-top': '8px', 'padding-bottom': '12px' }), box(180, 255, 720, 0));
  const suggestionsSurface = element();
  const suggestionsOutline = element();
  const controller = createLayoutController({
    documentObj: document,
    windowObj: window,
    root,
    searchLayer,
    inputParts: { container: inputContainer },
    topContentContainer: wordmark,
    bookmarkSection,
    suggestionsContainer,
    suggestionsSurface,
    suggestionsOutline,
    getTopInsetPx: () => options.topInsetPx || 0,
    constants: {
      minTopPx: 28,
      minBottomPx: 20,
      upshiftRatio: 0.06,
      upshiftMinPx: 24,
      upshiftMaxPx: 80,
      contentSectionsExtraUpshiftPx: 20,
      emptySectionsExtraUpshiftPx: 96,
      ...options.constants
    }
  });
  return {
    body: document.body,
    bookmarkSection,
    shortcutSection,
    suggestionsContainer,
    suggestionsSurface,
    suggestionsOutline,
    controller
  };
}

const searchTop = () => Number.parseFloat(document.body.style.getPropertyValue('padding-top'));

// The fixture's wordmark (74) and search entry (57) above the bookmarks.
const SEARCH_BLOCK_HEIGHT = 131;

// The centring formula, with the room the bookmark section's outer box takes
// from the bottom and the 20px the content sections add to the upshift.
function expectedTop(viewportHeight: number, occupiedBottom: number, extraUpshift = 20): number {
  const centeringHeight = viewportHeight - occupiedBottom;
  const upshift = Math.min(80, Math.max(24, centeringHeight * 0.06)) + extraUpshift;
  return Math.round(Math.max(28, ((centeringHeight - SEARCH_BLOCK_HEIGHT) / 2) - upshift));
}

describe('the search entry', () => {
  it('stays put when a restore pass refreshes the sections', () => {
    const layout = createLayout();
    const { body, bookmarkSection, controller } = createFixture(layout);
    controller.updateBottomDockLayout();
    const initialTop = body.style.getPropertyValue('padding-top');
    expect(initialTop).toMatch(/px$/);

    layout.place(bookmarkSection, () => ({ ...box(120, 600, 1040, 360) }));
    controller.updateBottomDockLayout({ preserveSearchEntryLayout: true });

    expect(body.style.getPropertyValue('padding-top')).toBe(initialTop);
  });

  it('centres the search entry above the bookmark section, top margin included', () => {
    const layout = createLayout();
    const { controller } = createFixture(layout);

    controller.updateBottomDockLayout();

    // The section's 220px box plus its 28px top margin.
    expect(searchTop()).toBe(expectedTop(900, 220 + 28));
  });

  it('leaves the top margin out when the section has none', () => {
    const layout = createLayout();
    const { controller } = createFixture(layout, { bookmarkMarginTopPx: 0 });

    controller.updateBottomDockLayout();

    expect(searchTop()).toBe(expectedTop(900, 220));
  });

  it('centres as if no section were below when the bookmarks are hidden', () => {
    const layout = createLayout();
    const { body, controller } = createFixture(layout, { bookmarkVisible: false });

    controller.updateBottomDockLayout();

    expect(searchTop()).toBe(expectedTop(900, 0, 96));
    expect(body.classList.contains('x-nt-no-bookmarks')).toBe(true);
  });

  it('reserves an occupied top surface plus the normal gap on short viewports', () => {
    const layout = createLayout();
    const { controller } = createFixture(layout, {
      innerHeight: 460, topInsetPx: 36, constants: { shortViewportMaxHeightPx: 680, shortMinTopPx: 44 }
    });

    controller.updateSearchEntryLayout();

    expect(searchTop()).toBeGreaterThanOrEqual(80);
  });

  it('falls back to the minimum top when a tall bookmark section leaves no room', () => {
    const layout = createLayout();
    const { controller } = createFixture(layout, {
      innerHeight: 600, bookmarkBox: { top: 100, height: 500 }
    });

    controller.updateBottomDockLayout();

    expect(searchTop()).toBe(28);
  });

  it('moves up by the capped height of a desktop top bar', () => {
    const layout = createLayout();
    const regular = createFixture(layout, { innerHeight: 900 });
    regular.controller.updateSearchEntryLayout();
    const regularTop = searchTop();
    document.body.removeAttribute('style');
    const withTopbar = createFixture(layout, { innerHeight: 900, topInsetPx: 36 });
    withTopbar.controller.updateSearchEntryLayout();

    expect(regularTop - searchTop()).toBe(36);
  });

  it('takes the narrow inset gradually near the breakpoint', () => {
    const layout = createLayout();
    const topAt = (innerWidth: number) => {
      document.body.removeAttribute('style');
      const { controller } = createFixture(layout, {
        innerWidth, innerHeight: 900,
        constants: { narrowViewportMinWidthPx: 520, narrowViewportMaxWidthPx: 1440, narrowTopInsetPx: 16, narrowTopInsetTransitionPx: 64 }
      });
      controller.updateSearchEntryLayout();
      return searchTop();
    };
    const tops = [1441, 1440, 1439, 1438, 1437, 1436].map(topAt);
    tops.slice(1).forEach((top, index) => expect(Math.abs(top - tops[index])).toBeLessThanOrEqual(1));

    expect(topAt(1376) - topAt(1441)).toBe(16);
  });
});

describe('the page modes', () => {
  it('uses one centring for narrow windows and marks the page narrow', () => {
    const layout = createLayout();
    const { body, controller } = createFixture(layout, {
      innerWidth: 500, innerHeight: 900, constants: { narrowLayoutBreakpointPx: 640 }
    });
    body.classList.add('x-nt-bottom-layout', 'x-nt-mobile-flow');

    controller.updateBottomDockLayout();

    expect(body.classList.contains('x-nt-narrow')).toBe(true);
    expect(body.classList.contains('x-nt-mobile-flow')).toBe(false);
    expect(body.classList.contains('x-nt-bottom-layout')).toBe(false);
    // The same formula as the wide page, not a phone-only centring.
    expect(searchTop()).toBe(expectedTop(900, 220 + 28));
  });

  it('drops the narrow mark when the window widens', () => {
    const layout = createLayout();
    const { body, controller } = createFixture(layout, {
      innerWidth: 500, constants: { narrowLayoutBreakpointPx: 640 }
    });
    controller.updateBottomDockLayout();
    expect(body.classList.contains('x-nt-narrow')).toBe(true);

    layout.viewport({ width: 1024 });
    controller.updateBottomDockLayout();

    expect(body.classList.contains('x-nt-narrow')).toBe(false);
  });

  // The page scrolls now, so a tall shortcut grid is not capped into its
  // own scroller any more.
  it('leaves the shortcut area uncapped', () => {
    const layout = createLayout();
    const { shortcutSection, controller } = createFixture(layout);
    const grid = element();
    grid.className = 'x-nt-shortcuts-grid';
    shortcutSection.append(grid);
    layout.measure(grid, { offsetHeight: 900 });
    layout.measure(shortcutSection, { offsetWidth: 260, clientWidth: 240, clientHeight: 200, scrollHeight: 900 });

    controller.updateBottomDockLayout();

    expect(shortcutSection.getAttribute('data-shortcuts-scrollable')).toBeNull();
    expect(shortcutSection.style.getPropertyValue('--x-nt-shortcuts-max-height')).toBe('');
  });
});

describe('the suggestions', () => {
  it('measures the stable list box while the content is visually translated', () => {
    const layout = createLayout();
    const { controller, suggestionsContainer, suggestionsSurface, suggestionsOutline } = createFixture(layout);
    layout.place(suggestionsContainer, box(180, 255, 720, 100));
    layout.measure(suggestionsContainer, { offsetHeight: 100 });
    controller.updateSuggestionsFloatingLayout();
    const before = suggestionsSurface.style.height;
    expect(before).toBe('144px');

    // A reveal transform moves the painted list, not its natural layout box.
    layout.place(suggestionsContainer, box(180, 247, 720, 100));
    controller.updateSuggestionsFloatingLayout();
    expect(suggestionsSurface.style.height).toBe(before);
    expect(suggestionsOutline.style.height).toBe(before);
  });

  it('commit their natural height without a tween after a render', () => {
    const layout = createLayout();
    const { controller, suggestionsContainer, suggestionsSurface, suggestionsOutline } = createFixture(layout);
    ['data-height-clipped', 'data-input-height-locked', 'data-resizing'].forEach((name) => suggestionsContainer.setAttribute(name, 'true'));
    Object.entries({
      height: '236px', 'overflow-y': 'hidden', 'padding-top': '8px', 'padding-bottom': '12px',
      transition: 'height 180ms ease', 'will-change': 'height'
    }).forEach(([name, value]) => suggestionsContainer.style.setProperty(name, value));
    [suggestionsSurface, suggestionsOutline].forEach((part) => {
      part.style.setProperty('transition', 'height 180ms ease');
      part.style.setProperty('will-change', 'height');
    });

    expect(controller.commitSuggestionsNaturalHeightAfterRender()).toBe(true);

    ['data-height-clipped', 'data-input-height-locked', 'data-resizing']
      .forEach((name) => expect(suggestionsContainer.getAttribute(name)).toBeNull());
    ['height', 'overflow-y', 'padding-top', 'padding-bottom', 'will-change']
      .forEach((name) => expect(suggestionsContainer.style.getPropertyValue(name)).toBe(''));
    expect(suggestionsContainer.style.getPropertyValue('transition')).toBe('none');
    [suggestionsSurface, suggestionsOutline].forEach((part) => {
      expect(part.style.getPropertyValue('transition')).toBe('');
      expect(part.style.getPropertyValue('will-change')).toBe('');
    });
  });
});

describe('widths and grid columns', () => {
  // The search width slider's range and snap points are defined once and run
  // from the narrowest setting to the content column.
  it('spans the search width from standard to the content column', () => {
    expect(SEARCH_WIDTH_CONFIG.min).toBe(640);
    expect(SEARCH_WIDTH_CONFIG.max).toBe(CONTENT_MAX_WIDTH_PX);
    expect(Array.from(SEARCH_WIDTH_CONFIG.snapPoints)).toEqual([640, 720, 920, 1040]);
    expect(SEARCH_WIDTH_CONFIG.snapPoints).toContain(STANDARD_SEARCH_MAX_WIDTH_PX);
    expect(SEARCH_WIDTH_CONFIG.snapPoints).toContain(SEARCH_WIDTH_CONFIG.fallback);
    expect(Object.isFrozen(SEARCH_WIDTH_CONFIG) && Object.isFrozen(SEARCH_WIDTH_CONFIG.snapPoints)).toBe(true);
  });

  it('uses the mobile tier before the compact tier', () => {
    const config = {
      mobileBreakpointPx: 640, mobileColumns: 1, compactBreakpointPx: 860, compactColumns: 2,
      contentMaxWidth: 1040, targetColumnWidth: 248, gap: 12, minColumns: 4, maxColumns: 6
    };
    expect(getAdaptiveGridColumnCount({ ...config, viewportWidth: 375 })).toBe(1);
    expect(getAdaptiveGridColumnCount({ ...config, viewportWidth: 768 })).toBe(2);
  });

  it('treats the bookmark column preference as an adaptive maximum', () => {
    const config = {
      mobileBreakpointPx: 640, mobileColumns: 2, compactBreakpointPx: 860, compactColumns: 2,
      contentMaxWidth: 1548, targetColumnWidth: 154, gap: 12, minColumns: 2, maxColumns: 7
    };
    expect([1600, 1000, 390].map((viewportWidth) => getAdaptiveGridColumnCount({ ...config, viewportWidth }))).toEqual([7, 5, 2]);
  });

  it('works out the content width from its columns and gaps', () => {
    expect(getGridContentWidthForColumns(6, 248, 12)).toBe(1548);
    expect(getGridContentWidthForColumns(1, 200, 10)).toBe(200);
    expect(getGridContentWidthForColumns(4, 154, 12)).toBe(652);
  });
});
