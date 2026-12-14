// Reads and changes this browser's bookmarks for the sync. chrome.bookmarks
// ids are strings and only meaningful on this device, which is why the
// mappings translate them to XBEL ids.
import type { BookmarkSyncFolderOption, BookmarkSyncItem, BookmarkSyncMappings } from '../../domain/bookmark-sync/types';
import type { BookmarkSyncLocalPlan, LocalCreateAction, LocalUpdateAction } from '../../domain/bookmark-sync/engine';
import { hasAccountBookmarks } from '../../domain/bookmark-sync/account-sync';
import { rebindLocal } from '../../domain/bookmark-sync/mappings';
import { normalizeUrl } from '../../domain/bookmark-sync/tree';

interface BookmarkNode {
  id: string;
  parentId?: string;
  title?: string;
  url?: string;
  children?: BookmarkNode[];
  folderType?: string;
  syncing?: boolean;
}

interface BookmarksApi {
  getTree(callback: (tree: BookmarkNode[]) => void): void;
  getSubTree(id: string, callback: (tree: BookmarkNode[]) => void): void;
  create(details: { parentId?: string; index?: number; title?: string; url?: string }, callback: (node: BookmarkNode) => void): void;
  update(id: string, changes: { title?: string; url?: string }, callback?: (node: BookmarkNode) => void): void;
  move(id: string, destination: { parentId?: string; index?: number }, callback?: (node: BookmarkNode) => void): void;
  remove(id: string, callback?: () => void): void;
  removeTree(id: string, callback?: () => void): void;
}

interface BookmarkSyncChromeApi {
  bookmarks: BookmarksApi;
  runtime?: { lastError?: { message?: string } | null };
}

function lastError(chromeApi: BookmarkSyncChromeApi): Error | null {
  const message = chromeApi.runtime && chromeApi.runtime.lastError
    ? chromeApi.runtime.lastError.message
    : '';
  return message ? new Error(message) : null;
}

function getSubTree(chromeApi: BookmarkSyncChromeApi, id: string): Promise<BookmarkNode> {
  return new Promise((resolve, reject) => {
    chromeApi.bookmarks.getSubTree(id, (nodes) => {
      const error = lastError(chromeApi);
      if (error) reject(error);
      else if (!nodes || !nodes[0]) reject(new Error('folder-missing'));
      else resolve(nodes[0]);
    });
  });
}

function getTree(chromeApi: BookmarkSyncChromeApi): Promise<BookmarkNode> {
  return new Promise((resolve, reject) => {
    chromeApi.bookmarks.getTree((nodes) => {
      const error = lastError(chromeApi);
      if (error) reject(error);
      else if (!nodes || !nodes[0]) reject(new Error('bookmarks-unavailable'));
      else resolve(nodes[0]);
    });
  });
}

function nodeToItem(node: BookmarkNode, parentId: string): BookmarkSyncItem {
  const isFolder = typeof node.url === 'undefined';
  const item: BookmarkSyncItem = {
    id: String(node.id),
    parentId,
    type: isFolder ? 'folder' : 'bookmark',
    title: String(node.title || ''),
    url: isFolder ? '' : normalizeUrl(String(node.url || '')),
    tags: [],
    children: []
  };
  if (isFolder) {
    item.children = (node.children || []).map((child) => nodeToItem(child, item.id));
  }
  return item;
}

// The selected folder as a sync tree. Its own title is kept but never
// written to the server; only what is inside it syncs.
async function readLocalTree(chromeApi: BookmarkSyncChromeApi, rootId: string): Promise<BookmarkSyncItem> {
  const node = await getSubTree(chromeApi, rootId);
  return {
    id: String(node.id),
    parentId: '',
    type: 'folder',
    title: String(node.title || ''),
    url: '',
    tags: [],
    children: (node.children || []).map((child) => nodeToItem(child, String(node.id)))
  };
}

// Whether Chrome still mirrors bookmarks to an account on this profile. The
// whole tree is read, because any account bookmark means the second carrier
// is writing, whichever folder this profile mirrors.
async function readAccountSync(chromeApi: BookmarkSyncChromeApi): Promise<boolean> {
  try {
    const tree = await getTree(chromeApi);
    return hasAccountBookmarks([tree]);
  } catch (error) {
    // The warning only decorates the page; failing to read it must not fail
    // the status the page needs.
    return false;
  }
}

function rootKind(node: BookmarkNode): string {
  if (node.folderType) return node.folderType;
  switch (String(node.id)) {
    case '1': return 'bookmarks-bar';
    case '2': return 'other';
    case '3': return 'mobile';
    default: return 'folder';
  }
}

// Every folder the user may pick, with the path that makes duplicate names
// distinguishable in the list.
async function listSyncFolders(chromeApi: BookmarkSyncChromeApi): Promise<BookmarkSyncFolderOption[]> {
  const tree = await getTree(chromeApi);
  const options: BookmarkSyncFolderOption[] = [];
  const visit = (node: BookmarkNode, path: string[], depth: number): void => {
    const isRoot = depth === 0;
    if (!isRoot && typeof node.url === 'undefined') {
      const title = String(node.title || '');
      options.push({
        id: String(node.id),
        title: title || rootKind(node),
        kind: rootKind(node),
        depth,
        path: [...path, title].filter(Boolean).join(' / ')
      });
    }
    if (typeof node.url === 'undefined' && (node.children || []).length) {
      const nextPath = isRoot ? path : [...path, String(node.title || '')];
      (node.children || []).forEach((child) => visit(child, nextPath, depth + 1));
    }
  };
  visit(tree, [], 0);
  return options.slice(0, 2000);
}

function callCreate(
  chromeApi: BookmarkSyncChromeApi,
  create: LocalCreateAction,
  parentId: string
): Promise<BookmarkNode> {
  return new Promise((resolve, reject) => {
    const details: { parentId: string; index?: number; title: string; url?: string } = {
      parentId,
      index: create.index >= 0 ? create.index : undefined,
      title: create.title
    };
    if (create.type === 'bookmark') details.url = create.url;
    const attempt = (allowRetry: boolean): void => {
      chromeApi.bookmarks.create(details, (node) => {
        const error = lastError(chromeApi);
        if (!error) {
          resolve(node);
          return;
        }
        // A parent whose length shrank since the plan was made refuses the
        // index; appending is correct, and the reorder stage fixes the order.
        if (allowRetry && typeof details.index === 'number' && /index/i.test(error.message)) {
          delete details.index;
          attempt(false);
          return;
        }
        reject(error);
      });
    };
    attempt(true);
  });
}

function callUpdate(
  chromeApi: BookmarkSyncChromeApi,
  update: LocalUpdateAction,
  isBookmark: boolean
): Promise<void> {
  return new Promise((resolve, reject) => {
    const changes: { title: string; url?: string } = { title: update.title };
    if (isBookmark && update.url) changes.url = update.url;
    chromeApi.bookmarks.update(update.id, changes, () => {
      const error = lastError(chromeApi);
      if (error) reject(error);
      else resolve();
    });
  });
}

function callMove(chromeApi: BookmarkSyncChromeApi, id: string, parentId: string, index: number): Promise<void> {
  return new Promise((resolve, reject) => {
    chromeApi.bookmarks.move(id, { parentId, index }, () => {
      const error = lastError(chromeApi);
      if (error) reject(error);
      else resolve();
    });
  });
}

function callRemove(chromeApi: BookmarkSyncChromeApi, id: string, isFolder: boolean): Promise<void> {
  return new Promise((resolve) => {
    const done = (): void => {
      // A bookmark already gone (another client, a concurrent change) is
      // not an error for the plan.
      void lastError(chromeApi);
      resolve();
    };
    if (isFolder) chromeApi.bookmarks.removeTree(id, done);
    else chromeApi.bookmarks.remove(id, done);
  });
}

function resolveId(resolved: ReadonlyMap<string, string>, id: string): string {
  return resolved.get(id) || id;
}

// Runs the local half of a plan. Creations go first (parents before
// children), then updates, moves and the final order, and removals last.
// Mappings are updated as the browser hands out the real ids.
async function applyLocalPlan(
  chromeApi: BookmarkSyncChromeApi,
  plan: BookmarkSyncLocalPlan,
  mappings: BookmarkSyncMappings
): Promise<void> {
  const resolved = new Map<string, string>();
  const creates = plan.creates.slice().sort((first, second) => first.depth - second.depth);
  for (const create of creates) {
    const parentId = resolveId(resolved, create.parentId);
    const node = await callCreate(chromeApi, create, parentId);
    resolved.set(create.tempId, node.id);
    rebindLocal(mappings, create.type, create.tempId, node.id);
  }

  for (const update of plan.updates) {
    await callUpdate(chromeApi, update, true);
  }

  for (const move of plan.moves) {
    const parentId = resolveId(resolved, move.parentId);
    await callMove(chromeApi, move.id, parentId, move.index);
  }

  for (const reorder of plan.reorders) {
    const parentId = resolveId(resolved, reorder.parentId);
    for (let index = 0; index < reorder.order.length; index += 1) {
      const id = resolveId(resolved, reorder.order[index]);
      await callMove(chromeApi, id, parentId, index);
    }
  }

  const removes = plan.removes.slice().sort((first, second) => second.depth - first.depth);
  for (const remove of removes) {
    await callRemove(chromeApi, remove.id, remove.isFolder);
  }
}

export {
  applyLocalPlan,
  listSyncFolders,
  readAccountSync,
  readLocalTree
};
export type { BookmarkSyncChromeApi };
