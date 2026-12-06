// The browser's local sources a search reads (bookmarks, open tabs), with
// short-lived caches the browser's own change events invalidate.
import { getResolvedTabUrl, isLumnoSearchFallbackUrl } from '../browser-urls-service';
import { withTimeout } from './timeout';
import type { BookmarkItem, BookmarkNodeInfo, OpenTabItem, TimedCache } from './types';

const LOCAL_SUGGEST_SOURCE_TIMEOUT_MS = 800;

const LOCAL_SEARCH_INDEX_WARMUP_TIMEOUT_MS = 80;

const BOOKMARK_TREE_CACHE_TTL_MS = 2 * 60 * 1000;

let localSearchSourceCacheListenersBound = false;

let bookmarkTreeIndexCache: { expiresAt: number; map: Map<string, BookmarkNodeInfo> | null } = {
  expiresAt: 0,
  map: null
};

let bookmarkItemsCache: TimedCache<BookmarkItem> = {
  expiresAt: 0,
  items: []
};

let bookmarkItemsPromise: Promise<BookmarkItem[]> | null = null;

let bookmarkTreeCacheListenersBound = false;

function callChromeApiWithTimeout<T>(invoke: (done: (value: T) => void) => void, fallbackValue: T, timeoutMs: number): Promise<T> {
  return withTimeout(new Promise<T>((resolve) => {
    let settled = false;
    const finish = (value: T): void => {
      if (settled) {
        return;
      }
      settled = true;
      resolve(value);
    };
    try {
      invoke(finish);
    } catch (_error) {
      finish(fallbackValue);
    }
  }), timeoutMs, fallbackValue);
}

function invalidateBookmarkTreeCache(): void {
  bookmarkTreeIndexCache = {
    expiresAt: 0,
    map: null
  };
  bookmarkItemsCache = {
    expiresAt: 0,
    items: []
  };
  bookmarkItemsPromise = null;
}

function ensureLocalSearchSourceCacheListeners(): void {
  if (localSearchSourceCacheListenersBound || !chrome || !chrome.bookmarks) {
    return;
  }
  ensureBookmarkTreeCacheListeners();
  localSearchSourceCacheListenersBound = true;
}

function ensureBookmarkTreeCacheListeners(): void {
  if (bookmarkTreeCacheListenersBound || !chrome || !chrome.bookmarks) {
    return;
  }
  const events: Array<{ addListener(listener: () => void): void } | undefined> = [
    chrome.bookmarks.onCreated,
    chrome.bookmarks.onRemoved,
    chrome.bookmarks.onChanged,
    chrome.bookmarks.onMoved,
    chrome.bookmarks.onChildrenReordered,
    chrome.bookmarks.onImportEnded
  ];
  events.forEach((eventTarget) => {
    if (eventTarget && typeof eventTarget.addListener === 'function') {
      eventTarget.addListener(invalidateBookmarkTreeCache);
    }
  });
  bookmarkTreeCacheListenersBound = true;
}

function buildBookmarkNodeMap(tree: chrome.bookmarks.BookmarkTreeNode[] | null | undefined): Map<string, BookmarkNodeInfo> {
  const bookmarkNodeMap = new Map<string, BookmarkNodeInfo>();
  function indexBookmarkNodes(node: chrome.bookmarks.BookmarkTreeNode | null | undefined, parentId: string | null): void {
    if (!node || !node.id) {
      return;
    }
    bookmarkNodeMap.set(node.id, {
      title: node.title || '',
      parentId: parentId || null,
      hasUrl: Boolean(node.url)
    });
    if (Array.isArray(node.children)) {
      node.children.forEach((child) => indexBookmarkNodes(child, node.id));
    }
  }
  if (Array.isArray(tree)) {
    tree.forEach((node) => indexBookmarkNodes(node, null));
  }
  return bookmarkNodeMap;
}

function buildBookmarkItems(tree: chrome.bookmarks.BookmarkTreeNode[] | null | undefined): BookmarkItem[] {
  const items: BookmarkItem[] = [];
  function collectBookmarkNodes(node: chrome.bookmarks.BookmarkTreeNode | null | undefined): void {
    if (!node || !node.id) {
      return;
    }
    if (node.url) {
      items.push({
        id: node.id,
        parentId: node.parentId || null,
        title: node.title || '',
        url: node.url
      });
    }
    if (Array.isArray(node.children)) {
      node.children.forEach((child) => collectBookmarkNodes(child));
    }
  }
  if (Array.isArray(tree)) {
    tree.forEach((node) => collectBookmarkNodes(node));
  }
  return items;
}

function getAllBookmarksCached(): Promise<BookmarkItem[]> {
  const now = Date.now();
  if (Array.isArray(bookmarkItemsCache.items) && bookmarkItemsCache.expiresAt > now) {
    return Promise.resolve(bookmarkItemsCache.items);
  }
  if (bookmarkItemsPromise) {
    return bookmarkItemsPromise;
  }
  if (!chrome || !chrome.bookmarks || typeof chrome.bookmarks.getTree !== 'function') {
    return Promise.resolve([]);
  }
  ensureBookmarkTreeCacheListeners();
  bookmarkItemsPromise = callChromeApiWithTimeout<BookmarkItem[]>((done) => {
    chrome.bookmarks.getTree((tree) => {
      const items = buildBookmarkItems(tree);
      const nodeMap = buildBookmarkNodeMap(tree);
      const expiresAt = Date.now() + BOOKMARK_TREE_CACHE_TTL_MS;
      bookmarkItemsCache = {
        items: items,
        expiresAt
      };
      bookmarkTreeIndexCache = {
        map: nodeMap,
        expiresAt
      };
      bookmarkItemsPromise = null;
      done(items);
    });
  }, [], LOCAL_SUGGEST_SOURCE_TIMEOUT_MS).catch((): BookmarkItem[] => {
    bookmarkItemsPromise = null;
    return [];
  });
  return bookmarkItemsPromise;
}

function getCachedBookmarkItemsOrWarm(): Promise<BookmarkItem[]> {
  const now = Date.now();
  if (Array.isArray(bookmarkItemsCache.items) && bookmarkItemsCache.expiresAt > now) {
    return Promise.resolve(bookmarkItemsCache.items);
  }
  return withTimeout(
    getAllBookmarksCached(),
    LOCAL_SEARCH_INDEX_WARMUP_TIMEOUT_MS,
    []
  );
}

function getCachedBookmarkNodeMap(): Map<string, BookmarkNodeInfo> {
  const now = Date.now();
  if (bookmarkTreeIndexCache.map && bookmarkTreeIndexCache.expiresAt > now) {
    return bookmarkTreeIndexCache.map;
  }
  return new Map();
}

function getOpenTabSearchItems(): Promise<OpenTabItem[]> {
  if (!chrome || !chrome.tabs || typeof chrome.tabs.query !== 'function') {
    return Promise.resolve([]);
  }
  return callChromeApiWithTimeout<OpenTabItem[]>((done) => {
    chrome.tabs.query({}, (tabs) => {
      const items: OpenTabItem[] = [];
      (Array.isArray(tabs) ? tabs : []).forEach((tab) => {
        const url = getResolvedTabUrl(tab);
        if (!url || typeof tab.id !== 'number' || isLumnoSearchFallbackUrl(url)) {
          return;
        }
        items.push({
          title: String(tab.title || '').replace(/\s+/g, ' ').trim() || url,
          url,
          _xMatchedTabId: tab.id
        });
      });
      done(items);
    });
  }, [], LOCAL_SUGGEST_SOURCE_TIMEOUT_MS).catch((): OpenTabItem[] => []);
}


export {
  LOCAL_SUGGEST_SOURCE_TIMEOUT_MS,
  callChromeApiWithTimeout,
  ensureLocalSearchSourceCacheListeners,
  getCachedBookmarkItemsOrWarm,
  getCachedBookmarkNodeMap,
  getOpenTabSearchItems
};
