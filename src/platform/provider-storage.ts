// The area provider-scoped settings live in: browser sync, or this device's
// local storage when the user keeps them here (local-primary mode).
import type {
  StorageAreaLike,
  StorageChangeEventLike,
  StorageChangeListener,
  StorageItems,
  StorageKeys
} from '../domain/storage-port';

import type { AreaName, FacadeCallback, ProviderStorageOptions, ProviderStorageRuntime, StorageAreaFacade, StorageChromeApi, StorageMethod } from './settings-storage';
import { getStorageRetryDelay, isStorageRateLimitError, rateLimitRetryingAreas, toError } from './settings-storage';

// One provider storage runtime (and storage listener) per extension API
// object in each script.
const providerStorageRuntimes = new WeakMap<object, ProviderStorageRuntime>();

// Reading the local-primary flag picks the area every setting comes from,
// so a failed read is retried instead of silently choosing browser sync.
const MODE_READ_RETRY_DELAYS_MS = [100, 400, 1600];

// Settings now live on this device only. The sync area is still read once
// after upgrading: values the previous version kept there are copied into
// local storage where local has none, so a user's customization survives the
// removal of settings sync. Nothing is ever written back to sync.
const MIGRATED_FLAG_KEY = '_x_lumno_settings_migrated_from_sync_2026_unique_';
const SETTINGS_SYNC_MIGRATED_KEY = MIGRATED_FLAG_KEY;

class StorageMode {
  activeAreaName: AreaName = 'local';
  known = true;
  // Until the one-time copy from browser sync succeeded, a key missing from
  // local storage is still read from sync. Writes always go local.
  fallbackToSync = false;
  private readonly chromeApi: StorageChromeApi | null | undefined;
  readonly syncArea: StorageAreaLike | null;
  readonly localArea: StorageAreaLike | null;
  private readonly retryDelays: readonly number[];

  constructor(chromeApi: StorageChromeApi | null | undefined, retryDelays: readonly number[]) {
    const storage = chromeApi && chromeApi.storage ? chromeApi.storage : null;
    this.chromeApi = chromeApi;
    this.syncArea = storage && storage.sync ? storage.sync : null;
    this.localArea = storage && storage.local ? storage.local : this.syncArea;
    this.retryDelays = retryDelays;
  }

  activeArea(): StorageAreaLike | null {
    return this.localArea;
  }

  // Copies settings the previous version kept in browser sync into local
  // storage once. A failed read leaves the flag unset, so the next start
  // tries again; the active area is local either way.
  read(): Promise<AreaName> {
    return new Promise<AreaName>((resolve) => {
      const localArea = this.localArea;
      const syncArea = this.syncArea;
      if (!localArea || typeof localArea.get !== 'function'
          || !syncArea || typeof syncArea.get !== 'function' || syncArea === localArea) {
        resolve('local');
        return;
      }
      if (typeof localArea.set !== 'function') {
        // A read-only stand-in (tests, a locked storage): read through to
        // sync for the values local does not have yet.
        this.fallbackToSync = true;
        resolve('local');
        return;
      }
      localArea.get([MIGRATED_FLAG_KEY], (flagItems) => {
        if (!flagItems || flagItems[MIGRATED_FLAG_KEY] === true) {
          resolve('local');
          return;
        }
        const migrate = (syncItems: StorageItems | null | undefined): void => {
          if (!syncItems || typeof syncItems !== 'object') {
            resolve('local');
            return;
          }
          const keys = Object.keys(syncItems).filter((key) => key !== MIGRATED_FLAG_KEY);
          if (keys.length === 0) {
            // Nothing to carry over. Leave storage untouched (a flag write
            // here would look like a setting change to every page), and
            // simply check again the next time a worker starts.
            resolve('local');
            return;
          }
          localArea.get(keys, (localItems) => {
            const local = localItems && typeof localItems === 'object' ? localItems : {};
            const missing: StorageItems = {};
            for (const key of keys) {
              if (typeof syncItems[key] !== 'undefined' && typeof local[key] === 'undefined') {
                missing[key] = syncItems[key];
              }
            }
            if (Object.keys(missing).length === 0) {
              // Everything is already on this device; no flag is needed to
              // keep it that way.
              resolve('local');
              return;
            }
            localArea.set({ ...missing, [MIGRATED_FLAG_KEY]: true }, () => resolve('local'));
          });
        };
        // Chrome reads every key for null. A stand-in that cannot answer
        // that simply skips the copy; local storage stays authoritative.
        try {
          const pending = syncArea.get(null, (items) => {
            if (items === null || items === undefined) resolve('local');
            else migrate(items);
          });
          if (pending && typeof pending.then === 'function') {
            pending.then((items) => migrate(items)).catch(() => resolve('local'));
          }
        } catch (_error) {
          resolve('local');
        }
      });
    });
  }

  // There is no mode to follow any more.
  watch(_onChanged: StorageChangeEventLike | null | undefined): void {
    // no-op
  }

  private retryAfterFailure(_modeArea: StorageAreaLike, _attempt: number, _lastError: unknown, resolve: (name: AreaName) => void): boolean {
    resolve('local');
    return false;
  }
}

// The order of writes: the latest write of each key, so a refused write
// that a newer one has replaced is not retried over it.
class WriteOrder {
  private sequence = 0;
  private readonly latest = new Map<string, number>();

  next(keys: readonly string[] | null): number {
    const sequence = ++this.sequence;
    (keys || []).forEach((key) => this.latest.set(key, sequence));
    return sequence;
  }

  isSuperseded(keys: readonly string[], sequence: number): boolean {
    return keys.length > 0 && keys.every((key) => (this.latest.get(key) || 0) > sequence);
  }
}

// One extension context's storage: the area its settings live in, and the
// writes in flight.
interface ProviderStorage {
  readonly chromeApi: StorageChromeApi | null | undefined;
  readonly mode: StorageMode;
  readonly writes: WriteOrder;
  readonly retryDelayMs: number;
}

interface StorageInvocation<R> {
  method: StorageMethod;
  // The keys a write changes; null for a read.
  writtenKeys: string[] | null;
  // What an area without this method answers: no items for a read.
  emptyResult: R | undefined;
  operation: (area: StorageAreaLike, done: (result?: R) => void) => PromiseLike<R | undefined> | void;
  callback: FacadeCallback<R> | null;
}

// Runs the operation on the area, retrying once a write the sync quota
// refused, unless a newer write has replaced every value it carried.
function runOnArea<R>(
  provider: ProviderStorage,
  target: StorageAreaLike,
  call: StorageInvocation<R>,
  sequence: number,
  settle: { complete(result: R | undefined, error: Error | null): void; reject(error: unknown): void }
): void {
  const isWrite = call.writtenKeys !== null;
  const keys = call.writtenKeys || [];
  let retried = false;
  const attempt = () => {
    let settled = false;
    const finish = (result: R | undefined, failure?: unknown) => {
      if (settled) return;
      settled = true;
      const lastError = failure || (provider.chromeApi && provider.chromeApi.runtime && provider.chromeApi.runtime.lastError);
      if (lastError && isWrite && !retried && isStorageRateLimitError(lastError)) {
        retried = true;
        if (provider.writes.isSuperseded(keys, sequence)) {
          // A newer write carries every value; report this one once the
          // refusal has left runtime.lastError.
          Promise.resolve().then(() => settle.complete(undefined, null));
          return;
        }
        setTimeout(attempt, provider.retryDelayMs);
        return;
      }
      settle.complete(result, lastError ? toError(lastError, 'Storage operation failed') : null);
    };
    try {
      const maybePromise = call.operation(target, (result) => finish(result));
      if (maybePromise && typeof maybePromise.then === 'function') {
        Promise.resolve(maybePromise).then((result) => finish(result))
          .catch((error: unknown) => finish(undefined, error || new Error('Storage operation failed')));
      }
    } catch (error) {
      if (!settled) {
        settled = true;
        settle.reject(error);
      }
    }
  };
  attempt();
}

// Runs an operation on the active area once the mode is known. A callback
// receives the storage error as its second argument (Chrome also leaves it
// in runtime.lastError while the callback runs); without a callback the
// returned promise rejects.
function invoke<R>(provider: ProviderStorage, modeReady: Promise<AreaName>, call: StorageInvocation<R>): Promise<R | undefined> {
  const isWrite = call.writtenKeys !== null;
  const sequence = provider.writes.next(call.writtenKeys);
  const { callback } = call;
  return modeReady.then(() => new Promise<R | undefined>((resolve, reject) => {
    const area = provider.mode.activeArea();
    if (!area || typeof area[call.method] !== 'function') {
      if (callback) callback(call.emptyResult);
      resolve(call.emptyResult);
      return;
    }
    runOnArea(provider, area, call, sequence, {
      complete(result, error) {
        if (callback) callback(result, error || undefined);
        if (error && callback && isWrite) {
          try { console.warn('[Lumno] Could not save settings.', error); } catch (_error) { /* ignore */ }
        }
        if (error && !callback) reject(error);
        else resolve(result);
      },
      reject
    });
  }));
}

// Like chrome.storage: the callback comes last; get() with only a callback
// reads every key.
function createAreaFacade(provider: ProviderStorage, modeReady: Promise<AreaName>): StorageAreaFacade {
  return Object.freeze({
    get(keysOrCallback?: StorageKeys | FacadeCallback<StorageItems>, maybeCallback?: FacadeCallback<StorageItems>) {
      const callback = typeof keysOrCallback === 'function' ? keysOrCallback : maybeCallback;
      const keys = typeof keysOrCallback === 'function' || keysOrCallback === undefined ? null : keysOrCallback;
      return invoke<StorageItems>(provider, modeReady, {
        method: 'get', writtenKeys: null, emptyResult: {},
        operation: (target, done) => target.get(keys, (items) => {
          const syncArea = provider.mode.syncArea;
          if (!provider.mode.fallbackToSync || !syncArea || keys === null || !items) {
            done(items);
            return;
          }
          const keyList = Array.isArray(keys)
            ? keys
            : (typeof keys === 'string' ? [keys] : Object.keys(keys));
          const missing = keyList.filter((key) => typeof items[key] === 'undefined');
          if (!missing.length) {
            done(items);
            return;
          }
          syncArea.get(missing, (fallback) => done({ ...(fallback || {}), ...items }));
        }),
        callback: callback || null
      });
    },
    set(items: StorageItems, callback?: FacadeCallback<void>) {
      const keys = Object.keys(items && typeof items === 'object' ? items : {});
      return invoke<void>(provider, modeReady, {
        method: 'set', writtenKeys: keys, emptyResult: undefined, operation: (target, done) => target.set(items, () => done()), callback: callback || null
      }).then(() => undefined);
    },
    remove(keys: string | string[], callback?: FacadeCallback<void>) {
      const removed = (Array.isArray(keys) ? keys : [keys]).map(String);
      return invoke<void>(provider, modeReady, {
        method: 'remove',
        writtenKeys: removed,
        emptyResult: undefined,
        operation: (target, done) => (target.remove ? target.remove(keys, () => done()) : undefined),
        callback: callback || null
      }).then(() => undefined);
    },
    clear(callback?: FacadeCallback<void>) {
      return invoke<void>(provider, modeReady, {
        method: 'clear',
        writtenKeys: [],
        emptyResult: undefined,
        operation: (target, done) => (target.clear ? target.clear(() => done()) : undefined),
        callback: callback || null
      }).then(() => undefined);
    }
  });
}

function createProviderStorageRuntime(
  chromeApi: StorageChromeApi | null | undefined,
  options?: ProviderStorageOptions | null
): ProviderStorageRuntime {
  const known = chromeApi ? providerStorageRuntimes.get(chromeApi) : undefined;
  if (known) {
    return known;
  }
  const modeRetryDelays = options && Array.isArray(options.modeRetryDelaysMs) ? options.modeRetryDelaysMs : MODE_READ_RETRY_DELAYS_MS;
  const provider: ProviderStorage = {
    chromeApi,
    mode: new StorageMode(chromeApi, modeRetryDelays),
    writes: new WriteOrder(),
    retryDelayMs: getStorageRetryDelay(options)
  };
  const { mode } = provider;
  const modeReady = mode.read();
  mode.watch(chromeApi && chromeApi.storage ? chromeApi.storage.onChanged : null);
  const area = createAreaFacade(provider, modeReady);
  rateLimitRetryingAreas.add(area);

  const runtime: ProviderStorageRuntime = Object.freeze({
    area,
    get name() { return mode.activeAreaName; },
    ready: modeReady,
    getActiveAreaName() { return mode.activeAreaName; },
    isActiveAreaName(areaName: unknown) { return String(areaName || '') === mode.activeAreaName; },
    isModeKnown() { return mode.known; }
  });
  if (chromeApi) providerStorageRuntimes.set(chromeApi, runtime);
  return runtime;
}

// The area provider-scoped settings live in, plus the runtime that tracks
// it. The runtime always exists (it falls back to local storage when sync
// is missing), so callers need no sync/local fallback chain of their own.
// areaName is the name at the time of the call; ask the runtime for the
// current one once local-primary mode may have been read.
function getProviderStorage(chromeApi: StorageChromeApi | null | undefined) {
  const runtime = createProviderStorageRuntime(chromeApi);
  return Object.freeze({
    runtime,
    area: runtime.area,
    areaName: runtime.name
  });
}

function addStorageChangeListener(
  chromeApi: StorageChromeApi | null | undefined,
  listener: StorageChangeListener | null | undefined
): boolean {
  const onChanged = chromeApi && chromeApi.storage && chromeApi.storage.onChanged;
  if (!onChanged || typeof onChanged.addListener !== 'function' ||
      typeof listener !== 'function') {
    return false;
  }
  onChanged.addListener(listener);
  return true;
}

export {
  MODE_READ_RETRY_DELAYS_MS,
  SETTINGS_SYNC_MIGRATED_KEY,
  addStorageChangeListener,
  createProviderStorageRuntime,
  getProviderStorage
};
