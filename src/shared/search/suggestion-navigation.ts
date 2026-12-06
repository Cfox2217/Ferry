// Keyboard movement through search suggestions: the arrow keys, keeping the
// selected row in view.

// The keys and modifiers of a key event, or a test double.
interface NavigationKeyEvent {
  key?: string;
  code?: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
}

interface ViewportHeightOptions {
  visibleRowLimit?: number;
  itemCount?: number;
  rowHeight?: number;
  rowGap?: number;
  paddingTop?: number;
  paddingBottom?: number;
}

interface ScrollIntoViewOptions {
  direction?: 'up' | 'down' | string;
  // Space kept between the row and the list's edge.
  inset?: number;
  // The selection wrapped around the list's end.
  didWrap?: boolean;
}

function getSuggestionNavigationKey(event: NavigationKeyEvent | null | undefined): 'ArrowDown' | 'ArrowUp' | '' {
  const key = String(event && event.key || '');
  return key === 'ArrowDown' || key === 'ArrowUp' ? key : '';
}

// The height that shows `visibleRowLimit` rows, with a peek of the next
// gap when more rows follow.
function getVisibleRowsViewportHeight(options?: ViewportHeightOptions | null): number {
  const config: ViewportHeightOptions = options || {};
  const visibleRowLimit = Math.max(0, Math.floor(Number(config.visibleRowLimit) || 0));
  const itemCount = Math.max(0, Math.floor(Number(config.itemCount) || 0));
  const rowHeight = Math.max(0, Number(config.rowHeight) || 0);
  const rowGap = Math.max(0, Number(config.rowGap) || 0);
  const paddingTop = Math.max(0, Number(config.paddingTop) || 0);
  const paddingBottom = Math.max(0, Number(config.paddingBottom) || 0);
  const visibleRowCount = Math.min(visibleRowLimit, itemCount);
  if (visibleRowCount <= 0 || rowHeight <= 0) {
    return 0;
  }
  const hasOverflow = itemCount > visibleRowCount;
  const visibleGapCount = hasOverflow
    ? visibleRowCount
    : Math.max(0, visibleRowCount - 1);
  return paddingTop + paddingBottom +
    (visibleRowCount * rowHeight) +
    (visibleGapCount * rowGap);
}

function scrollItemIntoView(
  container: Pick<Element, 'getBoundingClientRect' | 'scrollTop' | 'scrollHeight'> | null | undefined,
  item: Pick<Element, 'getBoundingClientRect' | 'isConnected'> | null | undefined,
  options?: ScrollIntoViewOptions | null
): void {
  if (!container || !item || !item.isConnected) {
    return;
  }
  const config: ScrollIntoViewOptions = options || {};
  const direction = config.direction === 'down' ? 'down' : 'up';
  const inset = Number.isFinite(Number(config.inset)) ? Number(config.inset) : 8;

  if (config.didWrap) {
    container.scrollTop = direction === 'down'
      ? 0
      : container.scrollHeight;
    return;
  }

  const containerRect = container.getBoundingClientRect();
  const itemRect = item.getBoundingClientRect();
  if (itemRect.top < containerRect.top + inset) {
    container.scrollTop -= (containerRect.top + inset) - itemRect.top;
  } else if (itemRect.bottom > containerRect.bottom - inset) {
    container.scrollTop += itemRect.bottom - (containerRect.bottom - inset);
  }
}

export type {
  NavigationKeyEvent,
  ScrollIntoViewOptions,
  ViewportHeightOptions
};
export {
  getSuggestionNavigationKey,
  getVisibleRowsViewportHeight,
  scrollItemIntoView
};
