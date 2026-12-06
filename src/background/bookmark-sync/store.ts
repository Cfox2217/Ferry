// Where the bookmark sync keeps its profile, its id mappings and the cache
// that is the base of the next three-way merge. Everything is local to this
// device; the server only ever holds the XBEL file.
import type { BookmarkSyncCache, BookmarkSyncMappings, BookmarkSyncState } from '../../domain/bookmark-sync/types';
import { defaultState, normalizeInterval } from '../../domain/bookmark-sync/config';
import { createMappings, normalizeMappings } from '../../domain/bookmark-sync/mappings';
import { hydrateTree, serializeTree } from '../../domain/bookmark-sync/tree';

const STATE_KEY = '_x_lumno_bookmark_sync_state_2026_unique_';
const MAPPINGS_KEY = '_x_lumno_bookmark_sync_mappings_2026_unique_';
const CACHE_KEY = '_x_lumno_bookmark_sync_cache_2026_unique_';

interface StorageArea {
  get(keys: string | string[], callback: (items: Record<string, unknown>) => void): void;
  set(items: Record<string, unknown>, callback?: () => void): void;
  remove(keys: string | string[], callback?: () => void): void;
}

interface BookmarkSyncStorageChromeApi {
  storage: { local: StorageArea };
  runtime?: { lastError?: { message?: string } | null };
}

function storageError(chromeApi: BookmarkSyncStorageChromeApi): Error | null {
  const message = chromeApi.runtime && chromeApi.runtime.lastError
    ? chromeApi.runtime.lastError.message
    : '';
  return message ? new Error(message) : null;
}

function get(chromeApi: BookmarkSyncStorageChromeApi, keys: string | string[]): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    chromeApi.storage.local.get(keys, (items) => {
      const error = storageError(chromeApi);
      if (error) reject(error);
      else resolve(items || {});
    });
  });
}

function set(chromeApi: BookmarkSyncStorageChromeApi, items: Record<string, unknown>): Promise<void> {
  return new Promise((resolve, reject) => {
    chromeApi.storage.local.set(items, () => {
      const error = storageError(chromeApi);
      if (error) reject(error);
      else resolve();
    });
  });
}

function remove(chromeApi: BookmarkSyncStorageChromeApi, keys: string | string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    chromeApi.storage.local.remove(keys, () => {
      const error = storageError(chromeApi);
      if (error) reject(error);
      else resolve();
    });
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

// Values written by older versions (or by hand) are read back into a valid
// state rather than trusted.
function normalizeState(value: unknown): BookmarkSyncState {
  const defaults = defaultState();
  if (!isRecord(value)) return defaults;
  const record = value;
  const summary = isRecord(record.lastSummary) ? record.lastSummary : {};
  const status = record.status === 'syncing' || record.status === 'error' || record.status === 'idle'
    ? record.status
    : (record.enabled === true ? 'idle' : 'disabled');
  return {
    enabled: record.enabled === true,
    url: typeof record.url === 'string' ? record.url : '',
    username: typeof record.username === 'string' ? record.username : '',
    password: typeof record.password === 'string' ? record.password : '',
    fileName: typeof record.fileName === 'string' && record.fileName ? record.fileName : defaults.fileName,
    rootId: typeof record.rootId === 'string' ? record.rootId : '',
    rootTitle: typeof record.rootTitle === 'string' ? record.rootTitle : '',
    intervalMinutes: normalizeInterval(record.intervalMinutes),
    status,
    lastSync: Number(record.lastSync) || 0,
    lastAttempt: Number(record.lastAttempt) || 0,
    lastError: typeof record.lastError === 'string' ? record.lastError : '',
    errorCount: Number(record.errorCount) || 0,
    lastSummary: {
      localChanges: Number(summary.localChanges) || 0,
      remoteChanges: Number(summary.remoteChanges) || 0,
      conflicts: Number(summary.conflicts) || 0
    }
  };
}

async function readState(chromeApi: BookmarkSyncStorageChromeApi): Promise<BookmarkSyncState> {
  const items = await get(chromeApi, STATE_KEY);
  return normalizeState(items[STATE_KEY]);
}

function writeState(chromeApi: BookmarkSyncStorageChromeApi, state: BookmarkSyncState): Promise<void> {
  return set(chromeApi, { [STATE_KEY]: state });
}

async function readMappings(chromeApi: BookmarkSyncStorageChromeApi): Promise<BookmarkSyncMappings> {
  const items = await get(chromeApi, MAPPINGS_KEY);
  return normalizeMappings(items[MAPPINGS_KEY]);
}

function writeMappings(chromeApi: BookmarkSyncStorageChromeApi, mappings: BookmarkSyncMappings): Promise<void> {
  return set(chromeApi, { [MAPPINGS_KEY]: mappings });
}

async function readCache(chromeApi: BookmarkSyncStorageChromeApi): Promise<BookmarkSyncCache | null> {
  const items = await get(chromeApi, CACHE_KEY);
  const value = items[CACHE_KEY];
  if (!isRecord(value)) return null;
  const record = value;
  const root = hydrateTree(record.root);
  if (!root || typeof record.rootId !== 'string' || !record.rootId) return null;
  return { rootId: record.rootId, savedAt: Number(record.savedAt) || 0, root };
}

function writeCache(
  chromeApi: BookmarkSyncStorageChromeApi,
  rootId: string,
  root: ReturnType<typeof serializeTree>
): Promise<void> {
  const cache: BookmarkSyncCache = { rootId, savedAt: Date.now(), root };
  return set(chromeApi, { [CACHE_KEY]: cache });
}

function clearCache(chromeApi: BookmarkSyncStorageChromeApi): Promise<void> {
  return remove(chromeApi, [CACHE_KEY, MAPPINGS_KEY]);
}

function clearAll(chromeApi: BookmarkSyncStorageChromeApi): Promise<void> {
  return remove(chromeApi, [STATE_KEY, MAPPINGS_KEY, CACHE_KEY]);
}

export {
  CACHE_KEY,
  MAPPINGS_KEY,
  STATE_KEY,
  clearAll,
  clearCache,
  createMappings,
  readCache,
  readMappings,
  readState,
  remove,
  writeCache,
  writeMappings,
  writeState
};
export type { BookmarkSyncStorageChromeApi };
