// Bookmark sync between this browser and a WebDAV server, modelled on
// floccus (https://github.com/floccusaddon/floccus, MPL-2.0): a selected
// local bookmark folder is mirrored to an XBEL file, and changes from both
// sides are merged against a cached copy of the last successful sync.

type BookmarkSyncItemType = 'folder' | 'bookmark';

// One bookmark or folder of a sync tree. Local items carry the browser's
// bookmark ids; remote items carry the ids stored in the XBEL file.
interface BookmarkSyncItem {
  id: string;
  parentId: string;
  type: BookmarkSyncItemType;
  title: string;
  // Bookmarks only. Folders have no url.
  url: string;
  // Tags floccus keeps in the XBEL metadata. Lumno does not edit them, but
  // keeps them so a file shared with floccus does not lose them.
  tags: string[];
  children: BookmarkSyncItem[];
}

// The ids a bookmark or folder has on both sides of the sync.
interface BookmarkSyncMappings {
  folders: BookmarkSyncMappingTable;
  bookmarks: BookmarkSyncMappingTable;
}

interface BookmarkSyncMappingTable {
  // Local bookmark id to remote XBEL id.
  localToRemote: Record<string, string>;
  // Remote XBEL id to local bookmark id.
  remoteToLocal: Record<string, string>;
}

// The last synced local tree, the base of the three-way merge.
interface BookmarkSyncCache {
  // The account's local root the tree was read from.
  rootId: string;
  // Local root id, or '' for none.
  savedAt: number;
  root: BookmarkSyncItem;
}

type BookmarkSyncStatus = 'disabled' | 'idle' | 'syncing' | 'error';

// Everything the options page and the popup show about the profile.
interface BookmarkSyncState {
  enabled: boolean;
  url: string;
  username: string;
  // The password stays on this device and is never mirrored anywhere else.
  password: string;
  // The file name under the WebDAV directory, e.g. bookmarks.xbel.
  fileName: string;
  // The local bookmark folder to sync; the whole folder, not its parent.
  rootId: string;
  rootTitle: string;
  // Minutes between automatic syncs; 0 syncs only on request.
  intervalMinutes: number;
  status: BookmarkSyncStatus;
  lastSync: number;
  lastAttempt: number;
  lastError: string;
  errorCount: number;
  // The last sync's summary, for the status line.
  lastSummary: BookmarkSyncSummary;
}

interface BookmarkSyncSummary {
  // Items the last sync created, updated or removed on this device.
  localChanges: number;
  // Items the last sync created, updated or removed on the server.
  remoteChanges: number;
  // Concurrent edits resolved with this device's version.
  conflicts: number;
}

// What one sync did, returned to the caller and stored in the state.
interface BookmarkSyncResult extends BookmarkSyncSummary {
  ok: boolean;
  // Why the sync failed; empty when it worked.
  error: string;
  lastSync: number;
  // First sync only: the bookmarks this profile already had were moved here,
  // outside the mirrored folder, so the server's copy could take their place.
  stashed?: { path: string; moved: number };
}

// A folder the user can choose to sync, as the options page lists it.
interface BookmarkSyncFolderOption {
  id: string;
  title: string;
  // 'bookmarks-bar', 'other', 'mobile' or 'folder'.
  kind: string;
  depth: number;
  path: string;
}

// The operations the options page asks the background for.
type BookmarkSyncOperation =
  | 'status'
  | 'folders'
  | 'save'
  | 'test'
  | 'sync'
  | 'disable'
  | 'forget';

interface BookmarkSyncRequest {
  operation: BookmarkSyncOperation;
  // The form values for 'save' and 'test'.
  config?: Record<string, unknown>;
}

interface BookmarkSyncReply {
  ok: boolean;
  state?: BookmarkSyncState;
  folders?: BookmarkSyncFolderOption[];
  result?: BookmarkSyncResult;
  error?: string;
  // Status only: Chrome still mirrors bookmarks to an account, which the
  // page warns about because two carriers duplicate items.
  accountSync?: boolean;
}

// A failure the UI can translate: a stable code plus the HTTP status when
// the server answered.
interface BookmarkSyncError extends Error {
  code: string;
  status?: number;
}

export type {
  BookmarkSyncCache,
  BookmarkSyncError,
  BookmarkSyncFolderOption,
  BookmarkSyncItem,
  BookmarkSyncItemType,
  BookmarkSyncMappings,
  BookmarkSyncMappingTable,
  BookmarkSyncOperation,
  BookmarkSyncReply,
  BookmarkSyncRequest,
  BookmarkSyncResult,
  BookmarkSyncState,
  BookmarkSyncStatus,
  BookmarkSyncSummary
};
