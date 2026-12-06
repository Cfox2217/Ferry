// Pairs the same bookmark or folder on the two sides of the sync. Ids from
// the mappings are authoritative; unmapped items are matched by content
// inside folders that are already paired, which is what lets the first sync
// merge two existing trees without duplicating everything.
import type { BookmarkSyncItem, BookmarkSyncMappings } from './types';
import { bind } from './mappings';
import { indexTree, normalizeUrl, type TreeIndex } from './tree';

interface SyncPair {
  local?: BookmarkSyncItem;
  remote?: BookmarkSyncItem;
  // The same item in the last synced tree, when there is one.
  base?: BookmarkSyncItem;
  // Set once the planner has turned this pair into actions.
  done: boolean;
}

interface PairContext {
  root: SyncPair;
  pairs: SyncPair[];
  byLocal: Map<string, SyncPair>;
  byRemote: Map<string, SyncPair>;
  localIndex: TreeIndex;
  remoteIndex: TreeIndex;
  cacheIndex: TreeIndex | null;
}

function pairKey(item: BookmarkSyncItem): string {
  return item.type === 'bookmark' ? `bookmark\u0000${normalizeUrl(item.url)}` : `folder\u0000${item.title}`;
}

function sameKey(first: BookmarkSyncItem, second: BookmarkSyncItem): boolean {
  if (first.type !== second.type) return false;
  return pairKey(first) === pairKey(second);
}

function addPair(context: PairContext, pair: SyncPair): void {
  context.pairs.push(pair);
  if (pair.local) context.byLocal.set(pair.local.id, pair);
  if (pair.remote) context.byRemote.set(pair.remote.id, pair);
}

function pairOfLocal(context: PairContext, localId: string): SyncPair | undefined {
  return context.byLocal.get(localId);
}

function pairOfRemote(context: PairContext, remoteId: string): SyncPair | undefined {
  return context.byRemote.get(remoteId);
}

// Pairs every item the mappings know, including the ones whose counterpart
// has disappeared: the planner needs those to see a deletion.
function pairMappedItems(context: PairContext, mappings: BookmarkSyncMappings): void {
  const { localIndex, remoteIndex, cacheIndex } = context;
  const add = (localId: string | undefined, remoteId: string | undefined): void => {
    if ((!localId || !localIndex.byId.has(localId)) && (!remoteId || !remoteIndex.byId.has(remoteId))) return;
    const local = localId ? localIndex.byId.get(localId) : undefined;
    const remote = remoteId ? remoteIndex.byId.get(remoteId) : undefined;
    if (!local && !remote) return;
    if (local && context.byLocal.has(local.id)) return;
    if (remote && context.byRemote.has(remote.id)) return;
    addPair(context, {
      local,
      remote,
      base: localId && cacheIndex ? cacheIndex.byId.get(localId) : undefined,
      done: false
    });
  };

  // Mapped local items, whether or not the remote side still exists.
  for (const [localId, remoteId] of Object.entries(mappings.folders.localToRemote)) add(localId, remoteId);
  for (const [localId, remoteId] of Object.entries(mappings.bookmarks.localToRemote)) add(localId, remoteId);
  // Mapped remote items whose local counterpart is not in localToRemote (a
  // mapping written by an older or interrupted run).
  for (const [remoteId, localId] of Object.entries(mappings.folders.remoteToLocal)) add(localId, remoteId);
  for (const [remoteId, localId] of Object.entries(mappings.bookmarks.remoteToLocal)) add(localId, remoteId);
}

// Matches the children of a folder pair that no mapping knows yet. Bookmarks
// match by URL, folders by title; duplicates pair in order.
function pairFolderChildren(context: PairContext, pair: SyncPair, mappings: BookmarkSyncMappings): void {
  if (!pair.local || !pair.remote) return;
  if (pair.local.type !== 'folder' || pair.remote.type !== 'folder') return;
  const localChildren = pair.local.children.filter((child) => !context.byLocal.has(child.id));
  const remoteChildren = pair.remote.children.filter((child) => !context.byRemote.has(child.id));

  for (const remoteChild of remoteChildren) {
    const index = localChildren.findIndex((localChild) => sameKey(localChild, remoteChild));
    if (index < 0) continue;
    const localChild = localChildren.splice(index, 1)[0];
    const childPair: SyncPair = { local: localChild, remote: remoteChild, done: false };
    addPair(context, childPair);
    bind(mappings, localChild.type, localChild.id, remoteChild.id);
  }
}

// Children of a paired folder recurse only after their parents are paired,
// so content matching always happens inside the right folder.
function pairUnmappedChildren(context: PairContext, mappings: BookmarkSyncMappings): void {
  const queue: SyncPair[] = [context.root];
  const seen = new Set<SyncPair>();
  while (queue.length) {
    const pair = queue.shift();
    if (!pair || seen.has(pair)) continue;
    seen.add(pair);
    pairFolderChildren(context, pair, mappings);
    if (pair.local && pair.remote && pair.local.type === 'folder' && pair.remote.type === 'folder') {
      for (const child of pair.local.children) {
        const childPair = context.byLocal.get(child.id);
        if (childPair && childPair.remote) queue.push(childPair);
      }
    }
  }
}

// A browser import or a server rewrite can give an existing item a new id
// while the mapping still names the old one. Before treating a missing
// counterpart as a deletion, look for an unpaired item with the same content
// in the corresponding folder; re-bind to it and keep the pair (and its
// base), instead of deleting and re-creating.
function repairMissingCounterparts(context: PairContext, mappings: BookmarkSyncMappings): void {
  for (const pair of context.pairs) {
    if (pair.local && pair.remote) continue;
    if (pair.local) {
      const local = pair.local;
      const localParent = local.parentId ? context.byLocal.get(local.parentId) : undefined;
      if (!localParent || !localParent.remote) continue;
      const twin = localParent.remote.children.find((child) =>
        !context.byRemote.has(child.id) && sameKey(child, local));
      if (!twin) continue;
      pair.remote = twin;
      context.byRemote.set(twin.id, pair);
      bind(mappings, twin.type, local.id, twin.id);
    } else if (pair.remote) {
      const remote = pair.remote;
      const remoteParent = remote.parentId ? context.byRemote.get(remote.parentId) : undefined;
      if (!remoteParent || !remoteParent.local) continue;
      const twin = remoteParent.local.children.find((child) =>
        !context.byLocal.has(child.id) && sameKey(child, remote));
      if (!twin) continue;
      pair.local = twin;
      context.byLocal.set(twin.id, pair);
      bind(mappings, twin.type, twin.id, remote.id);
    }
  }
}

// Any item left unpaired exists on one side only: a creation or a deletion
// the planner decides on.
function pairLeftovers(context: PairContext): void {
  const { localIndex, remoteIndex } = context;
  for (const item of localIndex.byId.values()) {
    if (item.id === context.root.local?.id || context.byLocal.has(item.id)) continue;
    addPair(context, { local: item, done: false });
  }
  for (const item of remoteIndex.byId.values()) {
    if (item.id === context.root.remote?.id || context.byRemote.has(item.id)) continue;
    addPair(context, { remote: item, done: false });
  }
}

function buildPairs(
  localRoot: BookmarkSyncItem,
  remoteRoot: BookmarkSyncItem,
  cacheRoot: BookmarkSyncItem | null,
  mappings: BookmarkSyncMappings
): PairContext {
  const context: PairContext = {
    root: { local: localRoot, remote: remoteRoot, base: cacheRoot || undefined, done: false },
    pairs: [],
    byLocal: new Map(),
    byRemote: new Map(),
    localIndex: indexTree(localRoot),
    remoteIndex: indexTree(remoteRoot),
    cacheIndex: cacheRoot ? indexTree(cacheRoot) : null
  };
  addPair(context, context.root);
  pairMappedItems(context, mappings);
  pairUnmappedChildren(context, mappings);
  repairMissingCounterparts(context, mappings);
  pairLeftovers(context);
  return context;
}

export {
  buildPairs,
  pairKey,
  pairOfLocal,
  pairOfRemote,
  sameKey
};
export type { PairContext, SyncPair };
