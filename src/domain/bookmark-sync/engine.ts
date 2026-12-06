// Plans one bookmark sync: which items to create, update, move, reorder and
// remove on each side. The server tree is mutated in memory and committed by
// the caller before the local plan runs, so a failed upload never leaves the
// browser with bookmarks the server did not receive.
//
// The merge is three-way: the cache of the last successful sync is the
// common ancestor. A side that did not change an item takes the other
// side's change; when both changed it, this device wins (floccus's default
// strategy does the same). A deletion on this device wins over a concurrent
// server change, and a server deletion wins over an unchanged local item.
// The first sync has no base and never deletes: it merges both trees.
import type { BookmarkSyncItem, BookmarkSyncMappings, BookmarkSyncSummary } from './types';
import { bind, unbindLocal, unbindRemote } from './mappings';
import {
  childIndexOf,
  countItems,
  descendants,
  findItem,
  insertItem,
  moveItem,
  normalizeUrl,
  removeItem,
  sameContent,
  sameSubtree
} from './tree';
import { buildPairs, pairOfLocal, pairOfRemote, type PairContext, type SyncPair } from './pairing';

// Refuse a sync that would delete a large share of either tree: an empty or
// truncated remote file must not wipe the browser's bookmarks.
const FAILSAFE_MIN_ITEMS = 5;
const FAILSAFE_RATIO = 0.2;

interface LocalCreateAction {
  // An id the plan uses until the browser allocates the real one.
  tempId: string;
  parentId: string;
  index: number;
  type: BookmarkSyncItem['type'];
  title: string;
  url: string;
  // The remote item this local item mirrors, so the caller can bind the
  // mapping once the browser returns the real local id.
  remoteId: string;
  depth: number;
}

interface LocalUpdateAction {
  id: string;
  title: string;
  url: string;
}

interface LocalMoveAction {
  id: string;
  parentId: string;
  index: number;
}

interface LocalReorderAction {
  parentId: string;
  // Local ids, possibly temp ids for items created by this plan.
  order: string[];
}

interface LocalRemoveAction {
  id: string;
  isFolder: boolean;
  depth: number;
}

interface BookmarkSyncLocalPlan {
  creates: LocalCreateAction[];
  updates: LocalUpdateAction[];
  moves: LocalMoveAction[];
  reorders: LocalReorderAction[];
  removes: LocalRemoveAction[];
}

interface BookmarkSyncPlan {
  remoteRoot: BookmarkSyncItem;
  highestId: number;
  remoteChanged: boolean;
  local: BookmarkSyncLocalPlan;
  mappings: BookmarkSyncMappings;
  summary: BookmarkSyncSummary;
  hadBase: boolean;
}

function summaryOf(): BookmarkSyncSummary {
  return { localChanges: 0, remoteChanges: 0, conflicts: 0 };
}

function localPlanOf(): BookmarkSyncLocalPlan {
  return { creates: [], updates: [], moves: [], reorders: [], removes: [] };
}

function depthIn(parentOf: ReadonlyMap<string, string>, itemId: string): number {
  let depth = 0;
  let parentId = parentOf.get(itemId) || '';
  let guard = 0;
  while (parentId && guard < 1000) {
    depth += 1;
    guard += 1;
    parentId = parentOf.get(parentId) || '';
  }
  return depth;
}

// Whether the shared items of two orders appear in a different sequence.
// Items only one order knows are additions, not reorders.
function orderChanged(current: readonly string[], base: readonly string[]): boolean {
  const baseSet = new Set(base);
  const currentSet = new Set(current);
  const sharedBase = base.filter((id) => currentSet.has(id));
  const sharedCurrent = current.filter((id) => baseSet.has(id));
  if (sharedBase.length !== sharedCurrent.length) return true;
  return sharedBase.some((id, index) => id !== sharedCurrent[index]);
}

class Planner {
  private readonly context: PairContext;
  private readonly mappings: BookmarkSyncMappings;
  private readonly localRoot: BookmarkSyncItem;
  private readonly remoteRoot: BookmarkSyncItem;
  private readonly plan: BookmarkSyncLocalPlan = localPlanOf();
  private readonly summary: BookmarkSyncSummary = summaryOf();
  private readonly localRemoved = new Set<string>();
  private readonly remoteRemoved = new Set<string>();
  private highestId: number;
  private tempCounter = 0;
  private remoteChanged = false;
  private remoteRemovalCount = 0;
  private readonly hadBase: boolean;
  private readonly baseTotal: number;

  constructor(
    localRoot: BookmarkSyncItem,
    remoteRoot: BookmarkSyncItem,
    cacheRoot: BookmarkSyncItem | null,
    mappings: BookmarkSyncMappings,
    highestId: number
  ) {
    this.mappings = mappings;
    this.localRoot = localRoot;
    this.remoteRoot = remoteRoot;
    this.context = buildPairs(localRoot, remoteRoot, cacheRoot, mappings);
    this.highestId = Math.max(highestId, 0);
    this.hadBase = Boolean(cacheRoot);
    this.baseTotal = cacheRoot ? countItems(cacheRoot) : 0;
  }

  run(): BookmarkSyncPlan {
    this.planContent();
    this.planMoves();
    this.planOrders();
    this.applyFailsafe();
    return {
      remoteRoot: this.remoteRoot,
      highestId: this.highestId,
      remoteChanged: this.remoteChanged,
      local: this.plan,
      mappings: this.mappings,
      summary: this.summary,
      hadBase: this.hadBase
    };
  }

  private pairIsRemoved(pair: SyncPair): boolean {
    return Boolean(pair.local && this.localRemoved.has(pair.local.id))
      || Boolean(pair.remote && this.remoteRemoved.has(pair.remote.id));
  }

  private parentRemoteId(localItem: BookmarkSyncItem): string {
    if (localItem.parentId === this.context.root.local?.id) return this.context.root.remote?.id || '0';
    const parent = pairOfLocal(this.context, localItem.parentId);
    if (!parent || !parent.remote) throw new Error('parent-missing');
    return parent.remote.id;
  }

  private parentLocalId(remoteItem: BookmarkSyncItem): string {
    if (remoteItem.parentId === this.context.root.remote?.id) return this.context.root.local?.id || '';
    const parent = pairOfRemote(this.context, remoteItem.parentId);
    if (!parent || !parent.local) throw new Error('parent-missing');
    return parent.local.id;
  }

  private newRemoteId(): string {
    this.highestId += 1;
    return String(this.highestId);
  }

  private newTempId(): string {
    this.tempCounter += 1;
    return `new:${this.tempCounter}`;
  }

  // Creates the remote counterpart of a local item and of every child that
  // does not already have a remote pair. Children that do are moved by the
  // planner later, not copied here.
  private createRemoteSubtree(local: BookmarkSyncItem, parentRemoteId: string, index: number): void {
    const remote: BookmarkSyncItem = {
      id: this.newRemoteId(),
      parentId: parentRemoteId,
      type: local.type,
      title: local.title,
      url: local.type === 'bookmark' ? normalizeUrl(local.url) : '',
      tags: local.tags.slice(),
      children: []
    };
    insertItem(this.remoteRoot, remote, parentRemoteId, index);
    const pair = this.context.byLocal.get(local.id);
    if (!pair) throw new Error('pair-missing');
    if (pair.remote) {
      // Recreating an item the server had deleted: the old id is gone.
      this.context.byRemote.delete(pair.remote.id);
    }
    pair.remote = remote;
    pair.done = true;
    this.context.byRemote.set(remote.id, pair);
    bind(this.mappings, local.type, local.id, remote.id);
    this.remoteChanged = true;
    this.summary.remoteChanges += 1;

    let childIndex = 0;
    for (const child of local.children) {
      const childPair = this.context.byLocal.get(child.id);
      if (childPair && childPair.remote) {
        childIndex += 1;
        continue;
      }
      this.createRemoteSubtree(child, remote.id, childIndex);
      childIndex += 1;
    }
  }

  // Plans the local counterpart of a remote-only subtree. The browser
  // allocates the real ids when the plan runs; until then a temp id stands
  // in for each created item. The local mirror gets the temp item too, so
  // ordering sees it before the real tree does.
  private createLocalSubtree(remote: BookmarkSyncItem, parentLocalId: string, index: number, depth: number): void {
    const tempId = this.newTempId();
    this.plan.creates.push({
      tempId,
      parentId: parentLocalId,
      index,
      type: remote.type,
      title: remote.title,
      url: remote.type === 'bookmark' ? remote.url : '',
      remoteId: remote.id,
      depth
    });
    const mirror: BookmarkSyncItem = {
      id: tempId,
      parentId: parentLocalId,
      type: remote.type,
      title: remote.title,
      url: remote.type === 'bookmark' ? remote.url : '',
      tags: remote.tags.slice(),
      children: []
    };
    insertItem(this.localRoot, mirror, parentLocalId, index);
    const pair = this.context.byRemote.get(remote.id);
    if (!pair) throw new Error('pair-missing');
    pair.local = mirror;
    pair.done = true;
    this.context.byLocal.set(tempId, pair);
    bind(this.mappings, remote.type, tempId, remote.id);
    this.summary.localChanges += 1;

    let childIndex = 0;
    for (const child of remote.children) {
      const childPair = this.context.byRemote.get(child.id);
      if (childPair && childPair.local) {
        childIndex += 1;
        continue;
      }
      this.createLocalSubtree(child, tempId, childIndex, depth + 1);
      childIndex += 1;
    }
  }

  private markSubtreeRemoved(pair: SyncPair, side: 'local' | 'remote'): void {
    const item = side === 'local' ? pair.local : pair.remote;
    if (!item) return;
    const removed = side === 'local' ? this.localRemoved : this.remoteRemoved;
    for (const entry of [item, ...descendants(item)]) {
      removed.add(entry.id);
      if (side === 'local') unbindLocal(this.mappings, entry.type, entry.id);
      else unbindRemote(this.mappings, entry.type, entry.id);
      const entryPair = side === 'local' ? this.context.byLocal.get(entry.id) : this.context.byRemote.get(entry.id);
      if (entryPair) entryPair.done = true;
    }
  }

  private removeRemoteSubtree(pair: SyncPair): void {
    const remote = pair.remote;
    if (!remote) return;
    const size = 1 + countItems(remote);
    this.markSubtreeRemoved(pair, 'remote');
    removeItem(this.remoteRoot, remote.id);
    this.remoteChanged = true;
    this.remoteRemovalCount += size;
    this.summary.remoteChanges += size;
  }

  private removeLocalSubtree(pair: SyncPair): void {
    const local = pair.local;
    if (!local) return;
    const size = 1 + countItems(local);
    this.markSubtreeRemoved(pair, 'local');
    this.plan.removes.push({
      id: local.id,
      isFolder: local.type === 'folder',
      depth: depthIn(this.context.localIndex.parentOf, local.id)
    });
    this.summary.localChanges += size;
  }

  private planContent(): void {
    // Parents before children, so a local-only folder exists on the server
    // before a child needs to be placed in it.
    const depthOfPair = (pair: SyncPair): number => {
      if (pair.local) return depthIn(this.context.localIndex.parentOf, pair.local.id);
      if (pair.remote) return depthIn(this.context.remoteIndex.parentOf, pair.remote.id);
      return 0;
    };
    const pairs = this.context.pairs.slice().sort((first, second) => depthOfPair(first) - depthOfPair(second));
    for (const pair of pairs) {
      if (pair === this.context.root || pair.done) continue;
      if (pair.local && pair.remote) this.planBothSides(pair);
      else if (pair.local) this.planLocalOnly(pair);
      else if (pair.remote) this.planRemoteOnly(pair);
    }
  }

  private planBothSides(pair: SyncPair): void {
    const local = pair.local;
    const remote = pair.remote;
    if (!local || !remote) return;
    pair.done = true;
    bind(this.mappings, local.type, local.id, remote.id);
    if (sameContent(local, remote)) return;
    if (pair.base && sameContent(local, pair.base)) {
      // Only the server changed it.
      this.planLocalUpdate(local, remote);
      return;
    }
    if (pair.base && !sameContent(remote, pair.base)) {
      // Both changed it: this device's version wins.
      this.summary.conflicts += 1;
    }
    this.planRemoteUpdate(local, remote);
  }

  private planLocalUpdate(local: BookmarkSyncItem, remote: BookmarkSyncItem): void {
    this.plan.updates.push({
      id: local.id,
      title: remote.title,
      url: remote.type === 'bookmark' ? remote.url : ''
    });
    this.summary.localChanges += 1;
  }

  private planRemoteUpdate(local: BookmarkSyncItem, remote: BookmarkSyncItem): void {
    remote.title = local.title;
    if (remote.type === 'bookmark') remote.url = normalizeUrl(local.url);
    this.remoteChanged = true;
    this.summary.remoteChanges += 1;
  }

  private planLocalOnly(pair: SyncPair): void {
    const local = pair.local;
    if (!local || this.localRemoved.has(local.id)) return;
    const parentRemoteId = this.parentRemoteId(local);
    const index = childIndexOf(this.localRoot, local.id);
    if (pair.base) {
      // The server deleted it. If the local copy changed since the last
      // sync — including anything inside a folder — this device's version
      // wins and the server gets it back.
      const changed = local.type === 'folder'
        ? !sameSubtree(local, pair.base)
        : !sameContent(local, pair.base);
      if (changed) {
        this.summary.conflicts += 1;
        this.createRemoteSubtree(local, parentRemoteId, index);
      } else {
        this.removeLocalSubtree(pair);
      }
      return;
    }
    this.createRemoteSubtree(local, parentRemoteId, index);
  }

  private planRemoteOnly(pair: SyncPair): void {
    const remote = pair.remote;
    if (!remote || this.remoteRemoved.has(remote.id)) return;
    if (pair.base) {
      // Deleted on this device. The deletion wins even if the server changed
      // the item meanwhile.
      if (!sameContent(remote, pair.base)) this.summary.conflicts += 1;
      this.removeRemoteSubtree(pair);
      return;
    }
    const parentLocalId = this.parentLocalId(remote);
    const parentRemote = findItem(this.remoteRoot, remote.parentId) || this.remoteRoot;
    this.createLocalSubtree(remote, parentLocalId, childIndexOf(parentRemote, remote.id), this.plan.creates.length);
  }

  private planMoves(): void {
    for (const pair of this.context.pairs) {
      if (!pair.local || !pair.remote || pair === this.context.root) continue;
      if (this.pairIsRemoved(pair)) continue;
      this.planOneMove(pair);
    }
  }

  private planOneMove(pair: SyncPair): void {
    const local = pair.local;
    const remote = pair.remote;
    if (!local || !remote) return;
    const localParent = pairOfLocal(this.context, local.parentId);
    const remoteParent = pairOfRemote(this.context, remote.parentId);
    if (!pair.base) {
      if (localParent && localParent.remote && localParent.local && localParent !== remoteParent) {
        this.moveRemote(remote, localParent.remote.id, childIndexOf(localParent.local, local.id));
      } else if (remoteParent && remoteParent.local && remoteParent.remote && remoteParent !== localParent) {
        this.moveLocal(local, remoteParent.local.id, childIndexOf(remoteParent.remote, remote.id));
      }
      return;
    }
    const baseParent = pairOfLocal(this.context, pair.base.parentId);
    const localMoved = localParent !== baseParent;
    const remoteMoved = remoteParent !== baseParent;
    if (!localMoved && !remoteMoved) return;
    if (localMoved && !remoteMoved) {
      if (localParent && localParent.remote && localParent.local) {
        this.moveRemote(remote, localParent.remote.id, childIndexOf(localParent.local, local.id));
      }
      return;
    }
    if (!localMoved && remoteMoved) {
      if (remoteParent && remoteParent.local && remoteParent.remote) {
        this.moveLocal(local, remoteParent.local.id, childIndexOf(remoteParent.remote, remote.id));
      }
      return;
    }
    // Both moved. If they landed in the same folder, they agree.
    if (localParent && remoteParent && localParent === remoteParent) return;
    this.summary.conflicts += 1;
    if (localParent && localParent.remote && localParent.local) {
      this.moveRemote(remote, localParent.remote.id, childIndexOf(localParent.local, local.id));
    }
  }

  private moveRemote(remote: BookmarkSyncItem, parentRemoteId: string, index: number): void {
    const currentIndex = childIndexOf(this.remoteRoot, remote.id);
    if (remote.parentId === parentRemoteId && currentIndex === index) return;
    moveItem(this.remoteRoot, remote.id, parentRemoteId, index);
    this.remoteChanged = true;
    this.summary.remoteChanges += 1;
  }

  private moveLocal(local: BookmarkSyncItem, parentLocalId: string, index: number): void {
    this.plan.moves.push({ id: local.id, parentId: parentLocalId, index });
    this.summary.localChanges += 1;
  }

  private planOrders(): void {
    for (const pair of this.context.pairs) {
      if (!pair.local || !pair.remote || pair.local.type !== 'folder' || pair.remote.type !== 'folder') continue;
      if (this.pairIsRemoved(pair)) continue;
      this.planOneOrder(pair);
    }
  }

  private planOneOrder(pair: SyncPair): void {
    const localFolder = pair.local;
    const remoteFolder = pair.remote;
    if (!localFolder || !remoteFolder) return;
    const localIds = localFolder.children.map((child) => child.id).filter((id) => !this.localRemoved.has(id));
    const remoteIds = remoteFolder.children.map((child) => child.id).filter((id) => !this.remoteRemoved.has(id));
    const localMappedToRemote = localIds.map((id) => {
      const childPair = pairOfLocal(this.context, id);
      return childPair && childPair.remote ? childPair.remote.id : '';
    });
    if (localMappedToRemote.some((id) => !id)) return;

    let push = false;
    if (pair.base) {
      const baseIds = pair.base.children.map((child) => child.id);
      const remoteIdsAsLocal = remoteIds
        .map((id) => pairOfRemote(this.context, id)?.local?.id || '')
        .filter(Boolean);
      const localChanged = orderChanged(localIds, baseIds);
      const remoteChanged = orderChanged(remoteIdsAsLocal, baseIds);
      if (!localChanged && !remoteChanged) {
        // No side reordered an existing sequence, but newly added items may
        // still leave the two orders different.
        push = localMappedToRemote.join('\u0000') !== remoteIds.join('\u0000');
      } else if (localChanged && !remoteChanged) {
        push = true;
      } else if (remoteChanged && !localChanged) {
        push = false;
      } else {
        push = localMappedToRemote.join('\u0000') !== remoteIds.join('\u0000');
        if (push) this.summary.conflicts += 1;
      }
      if (!push) {
        this.pullOrder(localFolder, remoteIds);
        return;
      }
    } else {
      if (localMappedToRemote.join('\u0000') === remoteIds.join('\u0000')) return;
      push = true;
    }
    if (!push) return;
    if (localMappedToRemote.join('\u0000') === remoteIds.join('\u0000')) return;
    const ordered: BookmarkSyncItem[] = [];
    for (const id of localMappedToRemote) {
      const item = findItem(this.remoteRoot, id);
      if (!item) throw new Error('order-item-missing');
      ordered.push(item);
    }
    remoteFolder.children = ordered;
    this.remoteChanged = true;
    this.summary.remoteChanges += 1;
  }

  private pullOrder(localFolder: BookmarkSyncItem, remoteIds: readonly string[]): void {
    const order = remoteIds.map((id) => pairOfRemote(this.context, id)?.local?.id || '');
    if (order.some((id) => !id)) return;
    const current = localFolder.children.map((child) => child.id);
    if (current.join('\u0000') === order.join('\u0000')) return;
    this.plan.reorders.push({ parentId: localFolder.id, order });
    this.summary.localChanges += 1;
  }

  private applyFailsafe(): void {
    if (!this.hadBase) return;
    const localTotal = countItems(this.localRoot);
    const remoteTotal = countItems(this.remoteRoot);
    const localRemovals = this.plan.removes.reduce((total, action) => {
      const item = this.context.localIndex.byId.get(action.id);
      return total + 1 + (item ? countItems(item) : 0);
    }, 0);
    // A server file that lost every item while this device still has the
    // last synced ones is almost always a wipe or a truncated upload, not an
    // edit. Refuse it even below the ratio limit.
    if (remoteTotal === 0 && localTotal > 0 && this.baseTotal > 1) throw new Error('deletion-failsafe');
    const localLimit = Math.max(FAILSAFE_MIN_ITEMS, Math.floor(localTotal * FAILSAFE_RATIO));
    const remoteLimit = Math.max(FAILSAFE_MIN_ITEMS, Math.floor(remoteTotal * FAILSAFE_RATIO));
    if (localRemovals > localLimit && localRemovals > 0) throw new Error('deletion-failsafe');
    if (this.remoteRemovalCount > remoteLimit && this.remoteRemovalCount > 0 && remoteTotal > 0) {
      throw new Error('deletion-failsafe');
    }
  }
}

// Merges one local subtree with one remote tree. The returned plan leaves the
// remote tree mutated; the caller must upload it before running the local
// plan (see the module comment).
function planBookmarkSync(input: {
  localRoot: BookmarkSyncItem;
  remoteRoot: BookmarkSyncItem;
  cacheRoot: BookmarkSyncItem | null;
  mappings: BookmarkSyncMappings;
  highestId: number;
}): BookmarkSyncPlan {
  return new Planner(
    input.localRoot,
    input.remoteRoot,
    input.cacheRoot,
    input.mappings,
    input.highestId
  ).run();
}

export { planBookmarkSync };
export type {
  BookmarkSyncLocalPlan,
  BookmarkSyncPlan,
  LocalCreateAction,
  LocalMoveAction,
  LocalRemoveAction,
  LocalReorderAction,
  LocalUpdateAction
};
