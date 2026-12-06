// The id tables that tie a local browser bookmark to the item in the XBEL
// file. Browser ids change when an item is re-created locally, and XBEL ids
// are missing or rewritten by other clients, so content alone cannot tell
// whether two items are the same one across syncs.
import type { BookmarkSyncItemType, BookmarkSyncMappings, BookmarkSyncMappingTable } from './types';

function emptyTable(): BookmarkSyncMappingTable {
  return { localToRemote: {}, remoteToLocal: {} };
}

function createMappings(value?: Partial<BookmarkSyncMappings> | null): BookmarkSyncMappings {
  const folders = value && value.folders ? value.folders : emptyTable();
  const bookmarks = value && value.bookmarks ? value.bookmarks : emptyTable();
  return {
    folders: {
      localToRemote: { ...(folders.localToRemote || {}) },
      remoteToLocal: { ...(folders.remoteToLocal || {}) }
    },
    bookmarks: {
      localToRemote: { ...(bookmarks.localToRemote || {}) },
      remoteToLocal: { ...(bookmarks.remoteToLocal || {}) }
    }
  };
}

function tableFor(mappings: BookmarkSyncMappings, type: BookmarkSyncItemType): BookmarkSyncMappingTable {
  return type === 'folder' ? mappings.folders : mappings.bookmarks;
}

function localToRemote(mappings: BookmarkSyncMappings, type: BookmarkSyncItemType, localId: string): string | undefined {
  return tableFor(mappings, type).localToRemote[localId];
}

function remoteToLocal(mappings: BookmarkSyncMappings, type: BookmarkSyncItemType, remoteId: string): string | undefined {
  return tableFor(mappings, type).remoteToLocal[remoteId];
}

// Binds two items. Both directions are always rewritten together, so a stale
// entry on one side cannot outlive the other.
function bind(mappings: BookmarkSyncMappings, type: BookmarkSyncItemType, localId: string, remoteId: string): void {
  const table = tableFor(mappings, type);
  const previousRemote = table.localToRemote[localId];
  if (previousRemote && previousRemote !== remoteId) delete table.remoteToLocal[previousRemote];
  const previousLocal = table.remoteToLocal[remoteId];
  if (previousLocal && previousLocal !== localId) delete table.localToRemote[previousLocal];
  table.localToRemote[localId] = remoteId;
  table.remoteToLocal[remoteId] = localId;
}

function unbindLocal(mappings: BookmarkSyncMappings, type: BookmarkSyncItemType, localId: string): void {
  const table = tableFor(mappings, type);
  const remoteId = table.localToRemote[localId];
  if (typeof remoteId !== 'undefined') delete table.remoteToLocal[remoteId];
  delete table.localToRemote[localId];
}

function unbindRemote(mappings: BookmarkSyncMappings, type: BookmarkSyncItemType, remoteId: string): void {
  const table = tableFor(mappings, type);
  const localId = table.remoteToLocal[remoteId];
  if (typeof localId !== 'undefined') delete table.localToRemote[localId];
  delete table.remoteToLocal[remoteId];
}

function rebindRemote(mappings: BookmarkSyncMappings, type: BookmarkSyncItemType, oldRemoteId: string, newRemoteId: string): void {
  const table = tableFor(mappings, type);
  const localId = table.remoteToLocal[oldRemoteId];
  if (typeof localId !== 'undefined') {
    delete table.remoteToLocal[oldRemoteId];
    table.localToRemote[localId] = newRemoteId;
    table.remoteToLocal[newRemoteId] = localId;
  }
}

// The browser allocated the real id for a locally created item that the plan
// only knew by a temp id.
function rebindLocal(mappings: BookmarkSyncMappings, type: BookmarkSyncItemType, oldLocalId: string, newLocalId: string): void {
  const table = tableFor(mappings, type);
  const remoteId = table.localToRemote[oldLocalId];
  if (typeof remoteId !== 'undefined') {
    delete table.localToRemote[oldLocalId];
    table.localToRemote[newLocalId] = remoteId;
    table.remoteToLocal[remoteId] = newLocalId;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isMappingTable(value: unknown): value is BookmarkSyncMappingTable {
  if (!isRecord(value)) return false;
  return isRecord(value.localToRemote) && isRecord(value.remoteToLocal);
}

function normalizeMappings(value: unknown): BookmarkSyncMappings {
  if (!isRecord(value)) return createMappings();
  return createMappings({
    folders: isMappingTable(value.folders) ? value.folders : undefined,
    bookmarks: isMappingTable(value.bookmarks) ? value.bookmarks : undefined
  });
}

export {
  bind,
  createMappings,
  localToRemote,
  normalizeMappings,
  rebindLocal,
  rebindRemote,
  remoteToLocal,
  unbindLocal,
  unbindRemote
};
