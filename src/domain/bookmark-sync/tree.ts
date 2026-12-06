// The tree the bookmark sync compares: plain items plus the few operations
// the merge needs. A tree is rooted at a synthetic folder that is never
// written back; its children are the synced items.
import type { BookmarkSyncItem } from './types';
import { itemContentHash } from './xbel';

// URLs whose scheme a browser may keep as-is; new URL().href would rewrite
// the opaque payload of data: and the like.
const STRANGE_PROTOCOLS = ['data:', 'javascript:', 'about:', 'chrome:', 'file:'];

function normalizeUrl(url: string): string {
  if (!url) return '';
  if (STRANGE_PROTOCOLS.some((protocol) => url.startsWith(protocol))) return url;
  try {
    return new URL(url).href;
  } catch (_error) {
    return url;
  }
}

function createFolder(id: string, parentId: string, title: string): BookmarkSyncItem {
  return { id, parentId, type: 'folder', title, url: '', tags: [], children: [] };
}

function createBookmark(id: string, parentId: string, title: string, url: string): BookmarkSyncItem {
  return { id, parentId, type: 'bookmark', title, url: normalizeUrl(url), tags: [], children: [] };
}

function cloneItem(item: BookmarkSyncItem, parentId = item.parentId): BookmarkSyncItem {
  return {
    id: item.id,
    parentId,
    type: item.type,
    title: item.title,
    url: item.url,
    tags: item.tags.slice(),
    children: item.children.map((child) => cloneItem(child, item.id))
  };
}

interface TreeIndex {
  byId: Map<string, BookmarkSyncItem>;
  byParent: Map<string, BookmarkSyncItem[]>;
  parentOf: Map<string, string>;
}

function indexTree(root: BookmarkSyncItem): TreeIndex {
  const index: TreeIndex = { byId: new Map(), byParent: new Map(), parentOf: new Map() };
  index.byId.set(root.id, root);
  const visit = (folder: BookmarkSyncItem): void => {
    const children = index.byParent.get(folder.id) || [];
    index.byParent.set(folder.id, children);
    for (const child of folder.children) {
      children.push(child);
      index.byId.set(child.id, child);
      index.parentOf.set(child.id, folder.id);
      if (child.type === 'folder') visit(child);
    }
  };
  visit(root);
  return index;
}

function findItem(root: BookmarkSyncItem, id: string): BookmarkSyncItem | null {
  if (root.id === id) return root;
  const stack = [root];
  while (stack.length) {
    const folder = stack.pop();
    if (!folder) break;
    for (const child of folder.children) {
      if (child.id === id) return child;
      if (child.type === 'folder') stack.push(child);
    }
  }
  return null;
}

function findParent(root: BookmarkSyncItem, id: string): BookmarkSyncItem | null {
  const stack = [root];
  while (stack.length) {
    const folder = stack.pop();
    if (!folder) break;
    if (folder.children.some((child) => child.id === id)) return folder;
    for (const child of folder.children) {
      if (child.type === 'folder') stack.push(child);
    }
  }
  return null;
}

function parentOf(root: BookmarkSyncItem, id: string): string {
  return findParent(root, id)?.id || '';
}

function childIndexOf(root: BookmarkSyncItem, id: string): number {
  const parent = findParent(root, id);
  if (!parent) return -1;
  return parent.children.findIndex((child) => child.id === id);
}

function contains(root: BookmarkSyncItem, ancestorId: string, id: string): boolean {
  const ancestor = findItem(root, ancestorId);
  return Boolean(ancestor && findItem(ancestor, id));
}

function insertItem(root: BookmarkSyncItem, item: BookmarkSyncItem, parentId: string, index = -1): void {
  const parent = findItem(root, parentId);
  if (!parent || parent.type !== 'folder') throw new Error('parent-missing');
  item.parentId = parentId;
  if (index < 0 || index >= parent.children.length) parent.children.push(item);
  else parent.children.splice(index, 0, item);
}

// Takes an item out of its folder without touching its children.
function detachItem(root: BookmarkSyncItem, id: string): BookmarkSyncItem | null {
  const parent = findParent(root, id);
  if (!parent) return null;
  const index = parent.children.findIndex((child) => child.id === id);
  if (index < 0) return null;
  return parent.children.splice(index, 1)[0];
}

// Removes an item and everything below it.
function removeItem(root: BookmarkSyncItem, id: string): BookmarkSyncItem | null {
  const item = detachItem(root, id);
  if (item) item.children = [];
  return item;
}

function moveItem(root: BookmarkSyncItem, id: string, parentId: string, index = -1): void {
  const item = detachItem(root, id);
  if (!item) throw new Error('item-missing');
  insertItem(root, item, parentId, index);
}

// Every item below the folder, parents before children; the folder itself
// is not included.
function descendants(folder: BookmarkSyncItem): BookmarkSyncItem[] {
  const result: BookmarkSyncItem[] = [];
  const visit = (item: BookmarkSyncItem): void => {
    for (const child of item.children) {
      result.push(child);
      if (child.type === 'folder') visit(child);
    }
  };
  visit(folder);
  return result;
}

function countItems(root: BookmarkSyncItem): number {
  return descendants(root).length;
}

function sameContent(first: BookmarkSyncItem, second: BookmarkSyncItem): boolean {
  if (first.type !== second.type) return false;
  if (first.type === 'bookmark') {
    return first.title === second.title && first.url === second.url;
  }
  return first.title === second.title;
}

function contentHash(item: BookmarkSyncItem): string {
  return itemContentHash(item);
}

// A folder's whole content as one string, ignoring ids and the order of its
// children: used to tell a genuinely unchanged folder from one whose child
// was added, removed or edited before a deletion is applied.
function subtreeSignature(item: BookmarkSyncItem): string {
  if (item.type === 'bookmark') return `b\u0000${item.title}\u0000${item.url}`;
  const children = item.children.map(subtreeSignature).sort();
  return `f\u0000${item.title}\u0000[${children.join('\u0001')}]`;
}

function sameSubtree(first: BookmarkSyncItem, second: BookmarkSyncItem): boolean {
  return subtreeSignature(first) === subtreeSignature(second);
}

// The cache stores plain trees; write helpers keep every id and parent
// explicit so a reload rebuilds exactly the same shape.
function serializeTree(root: BookmarkSyncItem): BookmarkSyncItem {
  return cloneItem(root);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function hydrateTree(value: unknown): BookmarkSyncItem | null {
  if (!isRecord(value)) return null;
  const record = value;
  const id = typeof record.id === 'string' ? record.id : String(record.id || '');
  if (!id || (record.type !== 'folder' && record.type !== 'bookmark')) return null;
  const item: BookmarkSyncItem = {
    id,
    parentId: typeof record.parentId === 'string' ? record.parentId : '',
    type: record.type,
    title: typeof record.title === 'string' ? record.title : '',
    url: typeof record.url === 'string' ? record.url : '',
    tags: Array.isArray(record.tags) ? record.tags.filter((tag): tag is string => typeof tag === 'string') : [],
    children: []
  };
  if (Array.isArray(record.children)) {
    for (const child of record.children) {
      const hydrated = hydrateTree(child);
      if (hydrated) {
        hydrated.parentId = item.id;
        item.children.push(hydrated);
      }
    }
  }
  return item;
}

export {
  childIndexOf,
  cloneItem,
  contains,
  contentHash,
  countItems,
  createBookmark,
  createFolder,
  descendants,
  detachItem,
  findItem,
  findParent,
  hydrateTree,
  indexTree,
  insertItem,
  moveItem,
  normalizeUrl,
  parentOf,
  removeItem,
  sameContent,
  sameSubtree,
  serializeTree
};
export type { TreeIndex };
