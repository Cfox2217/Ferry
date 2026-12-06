import type { BookmarkHeaderModel } from './bookmark-header';

const noop = () => {};

// A bookmark header on its first page.
export function createBookmarkHeaderModel(overrides: Partial<BookmarkHeaderModel> = {}): BookmarkHeaderModel {
  return {
    heading: 'Bookmarks',
    previous: { label: 'Previous page', enabled: false },
    next: { label: 'Next page', enabled: true },
    managerLabel: 'Open bookmark manager',
    onPage: noop,
    onOpenManager: noop,
    showTooltip: noop,
    hideTooltip: noop,
    ...overrides
  };
}
