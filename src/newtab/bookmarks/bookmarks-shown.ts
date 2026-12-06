// The bookmarks the section shows: the bar's root folder, the page shown,
// its items, the pager's state, and what was last drawn. The section
// loaders and the pager change it; the drag and layout parts read it.
import type { BookmarkItem } from './bookmarks-store';
import { createViewStore } from '../../shared/react/view-store';
import type { BookmarkGridState, BookmarkItem as BookmarkCardItem } from '../react/bookmarks';

function getBookmarksSignature(items: BookmarkCardItem[]): string {
  if (!Array.isArray(items) || items.length === 0) {
    return '';
  }
  return items.map((item, index) => {
    const id = item?.id ? String(item.id) : '';
    const type = item?.type ? String(item.type) : '';
    const title = item?.title ? String(item.title) : '';
    const url = item?.url ? String(item.url) : '';
    const themeUrl = item?.themeUrl ? String(item.themeUrl) : '';
    return `${index}::${id}::${type}::${title}::${url}::${themeUrl}`;
  }).join('\n');
}

interface PagerAvailability {
  previous: boolean;
  next: boolean;
}

class BookmarksShown {
  private rootId = '1';
  private page = 0;
  private items: BookmarkItem[] = [];
  private animating = false;
  private availability: PagerAvailability = { previous: false, next: false };
  private drawnSignature = '';
  private loaded = false;
  // What the grid draws.
  readonly grid = createViewStore<BookmarkGridState>({ content: null });

  get rootFolderId(): string {
    return this.rootId;
  }

  get currentPage(): number {
    return this.page;
  }

  get allItems(): BookmarkItem[] {
    return this.items;
  }

  // Whether a page turn is sliding the cards.
  get pageAnimating(): boolean {
    return this.animating;
  }

  get pagerAvailability(): PagerAvailability {
    return this.availability;
  }

  get loadedOnce(): boolean {
    return this.loaded;
  }

  setRootFolderId(id: unknown): void {
    const nextId = String(id || '').trim();
    if (!nextId) {
      return;
    }
    this.rootId = nextId;
  }

  showPage(page: number): void {
    this.page = page;
  }

  setItems(items: BookmarkItem[]): void {
    this.items = items;
  }

  // Shows nothing: no items, the first page, every card drawn afresh.
  clear(): void {
    this.items = [];
    this.page = 0;
    this.drawnSignature = '';
    this.grid.setState({ content: null });
  }

  setPageAnimating(animating: boolean): void {
    this.animating = animating;
  }

  setPagerAvailability(availability: PagerAvailability): void {
    this.availability = availability;
  }

  // Draws the page's items unless they are what is drawn; true when it drew.
  draw(items: BookmarkCardItem[]): boolean {
    const signature = `${this.rootId}##${getBookmarksSignature(items)}`;
    if (signature === this.drawnSignature) {
      return false;
    }
    this.drawnSignature = signature;
    this.grid.setState({
      content: items.length > 0 ? { kind: 'cards', items: items.slice() } : null
    });
    return true;
  }

  // The next draw redraws every card.
  forgetSignature(): void {
    this.drawnSignature = '';
  }

  markLoaded(): void {
    this.loaded = true;
  }
}

export { BookmarksShown };
