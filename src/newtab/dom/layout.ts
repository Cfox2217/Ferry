import { createSuggestionsMotion, SUGGESTIONS_MOTION_HEIGHT_PROPERTY } from './suggestions-motion';
import * as SUGGESTIONS_HEIGHT_LAYOUT from '../../shared/search/suggestions-height-layout';
import { isPinchZoomed } from '../viewport-insets';

// An element, or a function that reads it when the layout runs.
type ElementSource<T = HTMLElement> = T | null | undefined | (() => T | null | undefined);

type LayoutConstantName =
  | 'minTopPx' | 'minBottomPx' | 'upshiftRatio' | 'upshiftMinPx' | 'upshiftMaxPx'
  | 'contentSectionsExtraUpshiftPx' | 'emptySectionsExtraUpshiftPx'
  | 'narrowViewportMinWidthPx' | 'narrowViewportMaxWidthPx' | 'narrowTopInsetPx' | 'narrowTopInsetTransitionPx'
  | 'shortViewportMaxHeightPx' | 'shortMinTopPx' | 'occupiedTopUpshiftMaxPx'
  | 'narrowLayoutBreakpointPx' | 'suggestionsBottomInsetPx';

type LayoutConstants = Partial<Record<LayoutConstantName, number>>;

// The search input's parts; the layout reads their container.
interface SearchInputPartsLike {
  container?: HTMLElement | null;
}

// What the layout controller lays out.
interface LayoutControllerOptions {
  documentObj?: Document;
  windowObj?: Window;
  root?: ElementSource;
  searchLayer?: ElementSource;
  inputParts?: ElementSource<SearchInputPartsLike>;
  topContentContainer?: ElementSource;
  bookmarkSection?: ElementSource;
  suggestionsContainer?: ElementSource;
  suggestionsSurface?: ElementSource;
  suggestionsOutline?: ElementSource;
  // The height the bookmark top bar takes at the top of the page.
  getTopInsetPx?: () => number;
  constants?: LayoutConstants;
}

interface SearchEntryLayoutOptions {
  // Keeps the search entry where it is when it already has a position.
  preserveCurrentTop?: boolean;
}

interface PageLayoutOptions {
  preserveSearchEntryLayout?: boolean;
}

interface WidthModeConfig {
  searchMaxWidth?: number;
  contentMaxWidth?: number;
}

interface ResponsiveWidthOptions {
  viewportWidth?: number;
  viewportRatio?: number;
  contentMaxWidth?: number;
}

interface AdaptiveGridOptions extends ResponsiveWidthOptions {
  mobileBreakpointPx?: number;
  mobileColumns?: number;
  compactBreakpointPx?: number;
  compactColumns?: number;
  minColumns?: number;
  maxColumns?: number;
  targetColumnWidth?: number;
  gap?: number;
}

interface FixedFrame {
  left: number;
  top: number;
  width: number;
  height: number;
}

// New Tab widths, defined once. The standard search box and the content
// column; the search width slider runs from 640 to the content width and
// snaps to these points.
const STANDARD_SEARCH_MAX_WIDTH_PX = 720;
const CONTENT_MAX_WIDTH_PX = 1040;
const SEARCH_WIDTH_CONFIG = Object.freeze({
  min: 640,
  max: CONTENT_MAX_WIDTH_PX,
  fallback: 920,
  snapPoints: Object.freeze([640, STANDARD_SEARCH_MAX_WIDTH_PX, 920, CONTENT_MAX_WIDTH_PX]),
  snapThreshold: 14
});

function resolveElement(value: ElementSource): HTMLElement | null {
  if (typeof value === 'function') {
    return value() || null;
  }
  return value || null;
}

function resolveInputParts(value: ElementSource<SearchInputPartsLike>): SearchInputPartsLike | null {
  if (typeof value === 'function') {
    return value() || null;
  }
  return value || null;
}

function getOptionNumber(options: LayoutConstants, key: LayoutConstantName, fallback: number): number {
  const value = Number(options[key]);
  return Number.isFinite(value) ? value : fallback;
}

function getFiniteNumber(value: unknown, fallback: number): number {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function getGridContentWidthForColumns(columnCount: number, columnWidth: number, gap: number): number {
  const columns = Math.max(1, Math.floor(getFiniteNumber(columnCount, 1)));
  const trackWidth = Math.max(1, getFiniteNumber(columnWidth, 1));
  const gapWidth = Math.max(0, getFiniteNumber(gap, 0));
  return Math.ceil((columns * trackWidth) + (Math.max(0, columns - 1) * gapWidth));
}

function getResponsiveContentWidth(options?: ResponsiveWidthOptions): number {
  const config = options || {};
  const viewportWidth = Math.max(0, getFiniteNumber(config.viewportWidth, 0));
  const viewportRatio = Math.max(0, getFiniteNumber(config.viewportRatio, 0.96));
  const contentMaxWidth = Math.max(
    0,
    getFiniteNumber(config.contentMaxWidth, viewportWidth * viewportRatio)
  );
  return Math.max(0, Math.min(Math.floor(viewportWidth * viewportRatio), contentMaxWidth));
}

function getAdaptiveGridColumnCount(options?: AdaptiveGridOptions): number {
  const config = options || {};
  const viewportWidth = Math.max(0, getFiniteNumber(config.viewportWidth, 0));
  const mobileBreakpointPx = Math.max(0, getFiniteNumber(config.mobileBreakpointPx, 0));
  if (mobileBreakpointPx > 0 && viewportWidth <= mobileBreakpointPx) {
    return Math.max(1, Math.floor(getFiniteNumber(config.mobileColumns, 1)));
  }
  const compactBreakpointPx = Math.max(0, getFiniteNumber(config.compactBreakpointPx, 0));
  if (compactBreakpointPx > 0 && viewportWidth <= compactBreakpointPx) {
    return Math.max(1, Math.floor(getFiniteNumber(config.compactColumns, 1)));
  }
  const minColumns = Math.max(1, Math.floor(getFiniteNumber(config.minColumns, 1)));
  const maxColumns = Math.max(minColumns, Math.floor(getFiniteNumber(config.maxColumns, minColumns)));
  const targetColumnWidth = Math.max(1, getFiniteNumber(config.targetColumnWidth, 1));
  const gap = Math.max(0, getFiniteNumber(config.gap, 0));
  const containerWidth = getResponsiveContentWidth(config);
  const idealColumns = Math.floor((containerWidth + gap) / (targetColumnWidth + gap));
  return Math.max(minColumns, Math.min(maxColumns, idealColumns || minColumns));
}

function createLayoutController(layoutOptions?: LayoutControllerOptions) {
  const options = layoutOptions || {};
  const documentObj = options.documentObj || document;
  const windowObj = options.windowObj || window;
  const constants = options.constants || {};
  const minTopPx = getOptionNumber(constants, 'minTopPx', 28);
  const minBottomPx = getOptionNumber(constants, 'minBottomPx', 20);
  const upshiftRatio = getOptionNumber(constants, 'upshiftRatio', 0.06);
  const upshiftMinPx = getOptionNumber(constants, 'upshiftMinPx', 24);
  const upshiftMaxPx = getOptionNumber(constants, 'upshiftMaxPx', 80);
  const contentSectionsExtraUpshiftPx = getOptionNumber(constants, 'contentSectionsExtraUpshiftPx', 20);
  const emptySectionsExtraUpshiftPx = getOptionNumber(constants, 'emptySectionsExtraUpshiftPx', 96);
  const narrowViewportMinWidthPx = getOptionNumber(constants, 'narrowViewportMinWidthPx', 0);
  const narrowViewportMaxWidthPx = getOptionNumber(constants, 'narrowViewportMaxWidthPx', 0);
  const narrowTopInsetPx = getOptionNumber(constants, 'narrowTopInsetPx', 0);
  const narrowTopInsetTransitionPx = Math.max(
    1,
    getOptionNumber(constants, 'narrowTopInsetTransitionPx', 64)
  );
  const shortViewportMaxHeightPx = getOptionNumber(constants, 'shortViewportMaxHeightPx', 0);
  const shortMinTopPx = getOptionNumber(constants, 'shortMinTopPx', minTopPx);
  const occupiedTopUpshiftMaxPx = getOptionNumber(constants, 'occupiedTopUpshiftMaxPx', 36);
  const narrowLayoutBreakpointPx = getOptionNumber(constants, 'narrowLayoutBreakpointPx', 0);
  const suggestionsBottomInsetPx = getOptionNumber(constants, 'suggestionsBottomInsetPx', 14);
  const suggestionsViewportFitMaxHeightProperty =
    '--x-nt-suggestions-viewport-fit-max-height';
  const suggestionsMotion = createSuggestionsMotion(windowObj, documentObj);
  // Set while the list opens or closes, when its own animation plays and a
  // height change it brings is not a resize.
  let changingSuggestionsVisibility = false;
  const visibleAttribute = 'data-visible';
  const suggestionsOpenAttribute = 'data-nt-suggestions-open';
  const getTopInsetPx = typeof options.getTopInsetPx === 'function'
    ? options.getTopInsetPx
    : function() {
      return 0;
    };

  function getRoot(): HTMLElement | null {
    return resolveElement(options.root);
  }

  function getSearchLayer(): HTMLElement | null {
    return resolveElement(options.searchLayer);
  }

  function getInputParts(): SearchInputPartsLike | null {
    return resolveInputParts(options.inputParts);
  }

  function getTopContentContainer(): HTMLElement | null {
    return resolveElement(options.topContentContainer);
  }

  function getBookmarkSection(): HTMLElement | null {
    return resolveElement(options.bookmarkSection);
  }

  function getSuggestionsContainer(): HTMLElement | null {
    return resolveElement(options.suggestionsContainer);
  }

  function getSuggestionsSurface(): HTMLElement | null {
    return resolveElement(options.suggestionsSurface);
  }

  function getSuggestionsOutline(): HTMLElement | null {
    return resolveElement(options.suggestionsOutline);
  }

  function isNarrowLayoutViewport(): boolean {
    const viewportWidth = Math.max(0, windowObj.innerWidth || 0);
    return narrowLayoutBreakpointPx > 0 && viewportWidth <= narrowLayoutBreakpointPx;
  }

  function setBooleanAttribute(element: Element | null | undefined, name: string, value: boolean): void {
    if (!element || typeof element.setAttribute !== 'function') {
      return;
    }
    element.setAttribute(name, value ? 'true' : 'false');
  }

  // The open plate shows and hides in one frame, so the search box hands its
  // edge and shadow over in that same frame: its focus shadow transition
  // would otherwise cross-fade them with the plate's.
  function setSuggestionsOpenState(open: boolean): void {
    const body = documentObj.body;
    const root = getRoot();
    const changed = Boolean(body) &&
      body.getAttribute(suggestionsOpenAttribute) !== (open ? 'true' : 'false');
    if (!changed || !root || !root.style || typeof windowObj.getComputedStyle !== 'function') {
      setBooleanAttribute(body, suggestionsOpenAttribute, Boolean(open));
      return;
    }
    const rootStyle = root.style;
    const inlineTransition = rootStyle.getPropertyValue('transition');
    rootStyle.setProperty('transition', 'none');
    setBooleanAttribute(body, suggestionsOpenAttribute, Boolean(open));
    void windowObj.getComputedStyle(root).boxShadow;
    if (inlineTransition) {
      rootStyle.setProperty('transition', inlineTransition);
    } else {
      rootStyle.removeProperty('transition');
    }
  }

  function setPixelStyle(element: HTMLElement | null | undefined, property: string, value: number): void {
    if (!element || !element.style) {
      return;
    }
    element.style.setProperty(property, `${Math.round(value)}px`);
  }

  function setFixedFrame(element: HTMLElement | null, frame: FixedFrame | null): void {
    if (!element || !frame) {
      return;
    }
    setPixelStyle(element, 'left', frame.left);
    setPixelStyle(element, 'top', frame.top);
    setPixelStyle(element, 'width', frame.width);
    setPixelStyle(element, 'height', frame.height);
    setPixelStyle(element, SUGGESTIONS_MOTION_HEIGHT_PROPERTY, frame.height);
  }

  function updateSuggestionsSurfaceFrame(): void {
    const suggestionsContainer = getSuggestionsContainer();
    const inputParts = getInputParts();
    if (!suggestionsContainer || !inputParts || !inputParts.container) {
      return;
    }
    const searchLayer = getSearchLayer();
    const root = getRoot();
    const suggestionsSurface = getSuggestionsSurface();
    const suggestionsOutline = getSuggestionsOutline();
    if (!suggestionsSurface && !suggestionsOutline) {
      return;
    }
    const anchor = searchLayer || inputParts.container;
    const anchorRect = anchor.getBoundingClientRect();
    const rootRect = root ? root.getBoundingClientRect() : anchorRect;
    const suggestionsRect = suggestionsContainer.getBoundingClientRect();
    // The content may be translating during its reveal. Use its layout box
    // rather than the transformed visual box so that the target stays still.
    const fixedTop = Number.parseFloat(suggestionsContainer.style.getPropertyValue('top'));
    const listTop = Number.isFinite(fixedTop) ? fixedTop : suggestionsRect.top;
    const listHeight = suggestionsContainer.offsetHeight || suggestionsRect.height;
    const surfaceBottom = Math.max(rootRect.bottom, listTop + listHeight);
    const surfaceFrame = {
      left: rootRect.left,
      top: rootRect.top,
      width: Math.max(0, rootRect.width),
      height: Math.max(0, surfaceBottom - rootRect.top)
    };
    const previousHeight = suggestionsSurface
      ? Number.parseFloat(suggestionsSurface.style.getPropertyValue(SUGGESTIONS_MOTION_HEIGHT_PROPERTY)) || 0
      : 0;
    // Where the surface is drawn now, which a playing animation may hold
    // apart from its frame.
    const drawnHeight = suggestionsSurface
      ? suggestionsSurface.getBoundingClientRect().height || previousHeight
      : previousHeight;
    setFixedFrame(suggestionsSurface, surfaceFrame);
    setFixedFrame(suggestionsOutline, surfaceFrame);
    const resized = previousHeight > 0 && Math.abs(previousHeight - surfaceFrame.height) >= 1;
    if (resized && !changingSuggestionsVisibility &&
        suggestionsContainer.getAttribute(visibleAttribute) === 'true') {
      suggestionsMotion.resize(
        { content: suggestionsContainer, surface: suggestionsSurface, outline: suggestionsOutline },
        drawnHeight,
        surfaceFrame.height,
        rootRect.height
      );
    }
  }

  function commitSuggestionsNaturalHeightAfterRender(): boolean {
    const suggestionsContainer = getSuggestionsContainer();
    if (!suggestionsContainer) {
      return false;
    }
    SUGGESTIONS_HEIGHT_LAYOUT.applyNaturalSuggestionsHeightLayout(
      suggestionsContainer
    );
    [getSuggestionsSurface(), getSuggestionsOutline()].forEach((element) => {
      if (!element || !element.style) {
        return;
      }
      element.style.removeProperty('transition');
      element.style.removeProperty('will-change');
    });
    updateSuggestionsFloatingLayout();
    return true;
  }

  function applyWidthMode(config?: WidthModeConfig | null): void {
    const rawSearchMax = Number(config && config.searchMaxWidth);
    const searchMax = Number.isFinite(rawSearchMax) ? Math.max(1, rawSearchMax) : STANDARD_SEARCH_MAX_WIDTH_PX;
    const contentMax = Math.max(CONTENT_MAX_WIDTH_PX, Number((config && config.contentMaxWidth) || CONTENT_MAX_WIDTH_PX));
    if (documentObj && documentObj.documentElement) {
      documentObj.documentElement.style.setProperty('--x-nt-search-max-width', `${searchMax}px`);
      documentObj.documentElement.style.setProperty('--x-nt-content-max-width', `${contentMax}px`);
    }
  }

  function getElementOuterHeight(element: HTMLElement | null): number {
    if (!element) {
      return 0;
    }
    const style = windowObj.getComputedStyle(element);
    if (!style || style.display === 'none') {
      return 0;
    }
    if (element.getAttribute && element.getAttribute('data-visible') === 'false') {
      return 0;
    }
    const rect = element.getBoundingClientRect();
    const marginTop = Number.parseFloat(style.marginTop) || 0;
    const marginBottom = Number.parseFloat(style.marginBottom) || 0;
    const targetHeight = element.getAttribute && element.getAttribute('data-visible') === 'true'
      ? Math.max(rect.height, Number(element.scrollHeight) || 0)
      : rect.height;
    return Math.max(0, targetHeight + marginTop + marginBottom);
  }

  function isSectionVisible(section: HTMLElement | null): boolean {
    if (!section) {
      return false;
    }
    const visibleAttr = typeof section.getAttribute === 'function'
      ? section.getAttribute(visibleAttribute)
      : '';
    if (visibleAttr === 'true') {
      return true;
    }
    if (visibleAttr === 'false') {
      return false;
    }
    return section.style.getPropertyValue('display') !== 'none';
  }

  function getCssPixelValue(style: CSSStyleDeclaration | null | undefined, property: string): number {
    if (!style || !property) {
      return 0;
    }
    const value = Number.parseFloat(style.getPropertyValue(property));
    return Number.isFinite(value) ? value : 0;
  }

  function getVerticalFrameHeight(element: Element | null, options?: { includeMargin?: boolean }): number {
    if (!element) {
      return 0;
    }
    const style = windowObj.getComputedStyle(element);
    if (!style || style.display === 'none') {
      return 0;
    }
    const includeMargin = Boolean(options && options.includeMargin);
    const boxFrame =
      getCssPixelValue(style, 'padding-top') +
      getCssPixelValue(style, 'padding-bottom') +
      getCssPixelValue(style, 'border-top-width') +
      getCssPixelValue(style, 'border-bottom-width');
    if (!includeMargin) {
      return boxFrame;
    }
    return boxFrame +
      getCssPixelValue(style, 'margin-top') +
      getCssPixelValue(style, 'margin-bottom');
  }

  function getElementMinHeight(element: Element | null): number {
    if (!element) {
      return 0;
    }
    const style = windowObj.getComputedStyle(element);
    if (!style || style.display === 'none') {
      return 0;
    }
    return getCssPixelValue(style, 'min-height');
  }

  function getSearchEntryBlockHeight(): number {
    const root = getRoot();
    const inputParts = getInputParts();
    const searchLayer = getSearchLayer();
    const rootFrameHeight = getVerticalFrameHeight(root);
    const rootMinHeight = getElementMinHeight(root);
    const inputHeight = inputParts && inputParts.container
      ? Math.max(0, Number(inputParts.container.getBoundingClientRect().height) || 0)
      : 44;
    const searchLayerFrameHeight = getVerticalFrameHeight(searchLayer, { includeMargin: true });
    const searchLayerMinHeight = getElementMinHeight(searchLayer);
    const searchLayerBaseHeight = Math.max(
      searchLayerMinHeight,
      inputHeight + searchLayerFrameHeight
    );
    return Math.max(55, rootMinHeight, rootFrameHeight + searchLayerBaseHeight);
  }

  function getCurrentBodyPaddingTop(body: HTMLElement | null | undefined): number | null {
    if (!body || !body.style) {
      return null;
    }
    const rawValue = body.style.getPropertyValue('padding-top');
    const value = Number.parseFloat(rawValue);
    return Number.isFinite(value) ? Math.round(value) : null;
  }

  function updateSearchEntryLayout(layoutOptions?: SearchEntryLayoutOptions): void {
    positionSearchEntry(layoutOptions);
  }

  function positionSearchEntry(layoutOptions?: SearchEntryLayoutOptions): void {
    const body = documentObj.body;
    const root = getRoot();
    if (!body || !root) {
      return;
    }
    const viewportHeight = Math.max(0, windowObj.innerHeight || 0);
    if (viewportHeight <= 0) {
      return;
    }
    const bookmarkSection = getBookmarkSection();
    const bookmarkVisible = isSectionVisible(bookmarkSection);
    // The section sits in the page's flow after the shortcuts, so the room it
    // takes from the bottom is its own box, top margin included.
    const occupiedBottomHeight = bookmarkVisible
      ? getElementOuterHeight(bookmarkSection)
      : 0;
    const occupiedTopHeight = Math.max(0, Number(getTopInsetPx()) || 0);
    const centeringHeight = Math.max(
      0,
      viewportHeight - occupiedBottomHeight
    );
    const topContentOuterHeight = getElementOuterHeight(getTopContentContainer());
    const searchBlockHeight = topContentOuterHeight + getSearchEntryBlockHeight();
    const viewportWidth = Math.max(0, windowObj.innerWidth || 0);
    const minimumTopGap = shortViewportMaxHeightPx > 0 && viewportHeight <= shortViewportMaxHeightPx
      ? Math.max(minTopPx, shortMinTopPx)
      : minTopPx;
    const extraUpshift = !bookmarkVisible
      ? emptySectionsExtraUpshiftPx
      : contentSectionsExtraUpshiftPx;
    const upwardOffset = Math.min(
      upshiftMaxPx,
      Math.max(upshiftMinPx, centeringHeight * upshiftRatio)
    ) + extraUpshift;
    const occupiedTopUpshift = Math.min(
      occupiedTopHeight,
      Math.max(0, occupiedTopUpshiftMaxPx)
    );
    const effectiveMinTopPx = occupiedTopHeight + minimumTopGap;
    const maxTop = Math.max(
      effectiveMinTopPx,
      centeringHeight - searchBlockHeight - minBottomPx
    );
    let targetTop =
      ((centeringHeight - searchBlockHeight) / 2) -
      upwardOffset -
      occupiedTopUpshift;
    if (!Number.isFinite(targetTop)) {
      targetTop = effectiveMinTopPx;
    }
    if (narrowTopInsetPx > 0 && narrowViewportMaxWidthPx > 0) {
      if (viewportWidth > narrowViewportMinWidthPx && viewportWidth <= narrowViewportMaxWidthPx) {
        const narrowViewportRange = Math.max(
          1,
          narrowViewportMaxWidthPx - narrowViewportMinWidthPx
        );
        const transitionWidth = Math.min(
          narrowTopInsetTransitionPx,
          narrowViewportRange
        );
        const narrowProgress = Math.min(
          1,
          Math.max(0, (narrowViewportMaxWidthPx - viewportWidth) / transitionWidth)
        );
        targetTop += narrowTopInsetPx * narrowProgress;
      }
    }
    targetTop = Math.max(effectiveMinTopPx, Math.min(maxTop, targetTop));
    const nextTop = Math.round(targetTop);
    if (layoutOptions && layoutOptions.preserveCurrentTop && getCurrentBodyPaddingTop(body) !== null) {
      return;
    }
    if (body.style.getPropertyValue('padding-top') === `${nextTop}px`) {
      return;
    }
    body.style.setProperty('padding-top', `${nextTop}px`, 'important');
  }

  // Marks whether the page is narrow enough for the phone layout (100% wide
  // sections, 24px side paddings) and whether the bookmark section shows;
  // then places the search entry in the room above the bookmarks.
  // Returns whether the pass moved the search entry.
  function layoutPagePass(callbacks?: PageLayoutOptions): boolean {
    const body = documentObj.body;
    if (!body) {
      return false;
    }
    body.classList.remove('x-nt-bottom-layout', 'x-nt-stack-layout', 'x-nt-mobile-flow');
    body.classList.toggle('x-nt-narrow', isNarrowLayoutViewport());
    body.classList.toggle('x-nt-no-bookmarks', !isSectionVisible(getBookmarkSection()));
    const previousSearchEntryTop = body.style.getPropertyValue('padding-top');
    positionSearchEntry({
      preserveCurrentTop: Boolean(callbacks && callbacks.preserveSearchEntryLayout)
    });
    return body.style.getPropertyValue('padding-top') !== previousSearchEntryTop;
  }

  // Lays the page out, then again while a pass moved the search entry, so
  // this settles within the call instead of over painted frames.
  const PAGE_LAYOUT_MAX_PASSES = 3;
  function updateBottomDockLayout(callbacks?: PageLayoutOptions): void {
    let passOptions = callbacks;
    for (let pass = 0; pass < PAGE_LAYOUT_MAX_PASSES; pass += 1) {
      if (!layoutPagePass(passOptions)) {
        break;
      }
      passOptions = { ...(callbacks || {}), preserveSearchEntryLayout: true };
    }
    updateSuggestionsFloatingLayout();
  }

  function setSuggestionsVisible(visible: boolean): void {
    const shouldShow = Boolean(visible);
    const suggestionsContainer = getSuggestionsContainer();
    const suggestionsSurface = getSuggestionsSurface();
    const suggestionsOutline = getSuggestionsOutline();
    if (!suggestionsContainer) {
      return;
    }
    const wasShown = suggestionsContainer.getAttribute(visibleAttribute) === 'true';
    const visibilityChanged = wasShown !== shouldShow;
    const motionLayers = { content: suggestionsContainer, surface: suggestionsSurface, outline: suggestionsOutline };
    // An opening cut short by closing (or the other way round) turns back
    // from where it is drawn.
    const interruptedMotion = visibilityChanged ? suggestionsMotion.capture(motionLayers) : null;
    if (!shouldShow) {
      // A hidden list lets go of a height held for pending suggestions.
      SUGGESTIONS_HEIGHT_LAYOUT.releaseSuggestionsHeight(suggestionsContainer, windowObj);
    }
    changingSuggestionsVisibility = visibilityChanged;
    // A closing list keeps the search box in its open look until the
    // backplate has shrunk back onto it (see suggestions-motion.ts).
    if (shouldShow || !visibilityChanged) {
      setSuggestionsOpenState(shouldShow);
    }
    setBooleanAttribute(suggestionsContainer, visibleAttribute, shouldShow);
    setBooleanAttribute(suggestionsSurface, visibleAttribute, shouldShow);
    setBooleanAttribute(suggestionsOutline, visibleAttribute, shouldShow);
    commitSuggestionsNaturalHeightAfterRender();
    changingSuggestionsVisibility = false;
    if (visibilityChanged) {
      const inputParts = getInputParts();
      const anchor = getRoot() || (inputParts ? inputParts.container : null);
      const collapsedHeight = anchor ? anchor.getBoundingClientRect().height : 0;
      const settleClosed = () => {
        // Reopened meanwhile: the open state stays.
        if (suggestionsContainer.getAttribute(visibleAttribute) !== 'true') {
          setSuggestionsOpenState(false);
        }
      };
      const playing = suggestionsMotion.play(
        shouldShow,
        motionLayers,
        collapsedHeight,
        interruptedMotion,
        shouldShow ? undefined : settleClosed
      );
      if (!shouldShow && !playing) {
        settleClosed();
      }
    }
    if (shouldShow) {
      if (typeof windowObj.requestAnimationFrame === 'function') {
        windowObj.requestAnimationFrame(updateSuggestionsFloatingLayout);
      } else {
        windowObj.setTimeout(updateSuggestionsFloatingLayout, 0);
      }
    }
  }

  function updateSuggestionsFloatingLayout(): void {
    const suggestionsContainer = getSuggestionsContainer();
    const inputParts = getInputParts();
    if (!suggestionsContainer || !inputParts || !inputParts.container) {
      return;
    }
    const searchLayer = getSearchLayer();
    const anchor = searchLayer || inputParts.container;
    const anchorRect = anchor.getBoundingClientRect();
    const visualViewport = windowObj.visualViewport;
    const viewportBottom = visualViewport && Number.isFinite(visualViewport.height) &&
      !isPinchZoomed(visualViewport)
      ? visualViewport.offsetTop + visualViewport.height
      : Math.max(0, windowObj.innerHeight || 0);
    const dropdownTopViewport = anchorRect.bottom - 1;
    const left = Math.round(anchorRect.left);
    const top = Math.round(dropdownTopViewport);
    const width = Math.max(0, Math.round(anchorRect.width));
    const availableWithoutInset = Math.max(0, viewportBottom - dropdownTopViewport);
    const available = Math.max(0, availableWithoutInset - suggestionsBottomInsetPx);
    const maxHeight = Math.floor(available);
    setPixelStyle(suggestionsContainer, 'left', left);
    setPixelStyle(suggestionsContainer, 'top', top);
    setPixelStyle(suggestionsContainer, 'width', width);
    suggestionsContainer.style.removeProperty('max-height');
    setPixelStyle(
      suggestionsContainer,
      suggestionsViewportFitMaxHeightProperty,
      maxHeight
    );
    updateSuggestionsSurfaceFrame();
  }

  return {
    applyWidthMode,
    updateBottomDockLayout,
    updateSearchEntryLayout,
    setSuggestionsVisible,
    updateSuggestionsFloatingLayout,
    commitSuggestionsNaturalHeightAfterRender
  };
}

type LayoutController = ReturnType<typeof createLayoutController>;

export {
  STANDARD_SEARCH_MAX_WIDTH_PX,
  CONTENT_MAX_WIDTH_PX,
  SEARCH_WIDTH_CONFIG,
  createLayoutController,
  getAdaptiveGridColumnCount,
  getGridContentWidthForColumns,
  getResponsiveContentWidth
};
export type {
  ElementSource,
  LayoutConstants,
  LayoutController,
  LayoutControllerOptions,
  PageLayoutOptions,
  SearchEntryLayoutOptions,
  WidthModeConfig
};
