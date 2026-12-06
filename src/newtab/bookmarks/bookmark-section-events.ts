// What happens to the bookmark section that other parts follow.
// `changed`: this page changed the bookmarks (a move, an edit, an undo);
// the section loads them again, and an open folder menu, when kept, draws
// again (`cascadeRefresh` says which row slides in from where).
// `loaded`: the section's data arrived and is drawn.
// `pageRequested`: the header's pager asks for the page `step` away.
import { createEventBus } from '../../shared/state/events';
import type { CascadeRefreshOptions } from '../dom/bookmark-cascade-menu';

interface BookmarkSectionEvents {
  changed: { keepCascadeOpen: boolean; cascadeRefresh?: CascadeRefreshOptions };
  loaded: null;
  pageRequested: { step: -1 | 1 };
}

const bookmarkSectionEvents = createEventBus<BookmarkSectionEvents>();

export { bookmarkSectionEvents };
