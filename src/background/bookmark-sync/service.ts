// Runs the bookmark sync: the profile's WebDAV file is fetched, the plan is
// computed, the server is committed first, then the browser is changed, and
// only after both succeeded are the mappings and the cache stored. A
// failure therefore leaves the last successful base untouched, so the next
// run merges from a known state instead of guessing.
import type { BookmarkSyncItem, BookmarkSyncMappings, BookmarkSyncReply, BookmarkSyncResult, BookmarkSyncState, BookmarkSyncSummary } from '../../domain/bookmark-sync/types';
import { normalizeConfig, normalizeInterval } from '../../domain/bookmark-sync/config';
import { planBookmarkSync } from '../../domain/bookmark-sync/engine';
import { createMappings, unbindLocal, unbindRemote } from '../../domain/bookmark-sync/mappings';
import { indexTree, serializeTree } from '../../domain/bookmark-sync/tree';
import { createRoot, parseXbel, serializeXbel } from '../../domain/bookmark-sync/xbel';
import { applyLocalPlan, listSyncFolders, readAccountSync, readLocalTree, type BookmarkSyncChromeApi } from './local-bookmarks';
import { createWebDavClient, WebDavError } from './webdav';
import {
  clearAll,
  clearCache,
  readCache,
  readMappings,
  readState,
  writeCache,
  writeMappings,
  writeState
} from './store';
import type { BookmarkSyncStorageChromeApi } from './store';

const ALARM_NAME = 'lumno-bookmark-sync';
const LOCAL_CHANGE_DELAY_MS = 8000;

interface BookmarkSyncChrome extends BookmarkSyncChromeApi {
  storage: BookmarkSyncStorageChromeApi['storage'];
  alarms: {
    create(name: string, info: { periodInMinutes: number }): void;
    onAlarm: { addListener(listener: (alarm: { name: string }) => void): void };
  };
  bookmarks: BookmarkSyncChromeApi['bookmarks'] & {
    onCreated: { addListener(listener: () => void): void };
    onRemoved: { addListener(listener: () => void): void };
    onChanged: { addListener(listener: () => void): void };
    onMoved: { addListener(listener: () => void): void };
    onChildrenReordered: { addListener(listener: () => void): void };
    onImportEnded: { addListener(listener: () => void): void };
  };
}

interface BookmarkSyncRequestLike {
  operation?: unknown;
  config?: unknown;
}

interface BookmarkSyncResultLike extends BookmarkSyncResult {
  state: BookmarkSyncState;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function errorCode(error: unknown): string {
  if (isRecord(error)) {
    if (typeof error.code === 'string' && error.code) return error.code;
    if (typeof error.message === 'string' && error.message) return error.message;
  }
  if (error instanceof Error && error.message) return error.message;
  return 'sync-failed';
}

function summaryOfPlan(plan: { summary: BookmarkSyncSummary }): BookmarkSyncResult {
  return {
    ok: true,
    error: '',
    lastSync: Date.now(),
    localChanges: plan.summary.localChanges,
    remoteChanges: plan.summary.remoteChanges,
    conflicts: plan.summary.conflicts
  };
}

function emptyResult(error: string): BookmarkSyncResult {
  return { ok: false, error, lastSync: 0, localChanges: 0, remoteChanges: 0, conflicts: 0 };
}

// Drops mappings whose local id is gone and whose remote id is gone too.
// Mappings for an item deleted on one side only must survive: they are how
// the next sync finds the counterpart it has to delete or re-create.
function gcMappings(mappings: BookmarkSyncMappings, localRoot: BookmarkSyncItem, remoteRoot: BookmarkSyncItem): void {
  const local = indexTree(localRoot);
  const remote = indexTree(remoteRoot);
  for (const [localId, remoteId] of Object.entries(mappings.folders.localToRemote)) {
    if (!local.byId.has(localId) && !remote.byId.has(remoteId)) unbindLocal(mappings, 'folder', localId);
  }
  for (const [localId, remoteId] of Object.entries(mappings.bookmarks.localToRemote)) {
    if (!local.byId.has(localId) && !remote.byId.has(remoteId)) unbindLocal(mappings, 'bookmark', localId);
  }
  // A half-mapping (remoteToLocal without localToRemote) is only reachable
  // through a corrupt or interrupted write; drop it as well.
  for (const remoteId of Object.keys(mappings.folders.remoteToLocal)) {
    if (!mappings.folders.remoteToLocal[remoteId]) unbindRemote(mappings, 'folder', remoteId);
  }
  for (const remoteId of Object.keys(mappings.bookmarks.remoteToLocal)) {
    if (!mappings.bookmarks.remoteToLocal[remoteId]) unbindRemote(mappings, 'bookmark', remoteId);
  }
}

class BookmarkSyncService {
  private readonly chromeApi: BookmarkSyncChrome;
  private started = false;
  private applying = false;
  private syncing: Promise<BookmarkSyncResultLike> | null = null;
  private queued: Promise<BookmarkSyncResultLike> | null = null;
  private changeTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(chromeApi: BookmarkSyncChrome) {
    this.chromeApi = chromeApi;
  }

  start(): void {
    if (this.started) return;
    this.started = true;
    this.chromeApi.alarms.create(ALARM_NAME, { periodInMinutes: 1 });
    this.chromeApi.alarms.onAlarm.addListener((alarm) => {
      if (alarm.name === ALARM_NAME) void this.onAlarm();
    });
    const onLocalChange = (): void => this.onBookmarkChange();
    // A browser build may lack one of these events; a missing one only
    // means that particular change waits for the next interval instead.
    [
      this.chromeApi.bookmarks.onCreated,
      this.chromeApi.bookmarks.onRemoved,
      this.chromeApi.bookmarks.onChanged,
      this.chromeApi.bookmarks.onMoved,
      this.chromeApi.bookmarks.onChildrenReordered,
      this.chromeApi.bookmarks.onImportEnded
    ].forEach((event) => {
      if (event && typeof event.addListener === 'function') event.addListener(onLocalChange);
    });
    void this.resetInterruptedSync();
  }

  private async resetInterruptedSync(): Promise<void> {
    const state = await readState(this.chromeApi);
    if (state.status !== 'syncing') return;
    // The worker was stopped mid-sync. Nothing was persisted after the
    // server commit unless the whole run finished, so showing the profile
    // as idle is accurate; the next tick resumes.
    await writeState(this.chromeApi, { ...state, status: state.enabled ? 'idle' : 'disabled' });
  }

  private onBookmarkChange(): void {
    if (this.applying || this.changeTimer) return;
    void readState(this.chromeApi).then((state) => {
      if (!state.enabled || state.intervalMinutes <= 0) return;
      this.changeTimer = setTimeout(() => {
        this.changeTimer = null;
        void this.sync();
      }, LOCAL_CHANGE_DELAY_MS);
    });
  }

  private async onAlarm(): Promise<void> {
    const state = await readState(this.chromeApi);
    if (!state.enabled || state.status === 'syncing' || state.intervalMinutes <= 0) return;
    if (Date.now() - state.lastAttempt < state.intervalMinutes * 60_000) return;
    await this.sync();
  }

  // One sync at a time. A request arriving during a run is queued once and
  // runs afterwards, so a bookmark edit made during the run is not lost.
  private startSync(): Promise<BookmarkSyncResultLike> {
    const run = this.runSync().finally(() => {
      if (this.syncing === run) this.syncing = null;
    });
    this.syncing = run;
    return run;
  }

  sync(): Promise<BookmarkSyncResultLike> {
    if (this.syncing) {
      if (!this.queued) {
        this.queued = this.syncing.then(() => {
          this.queued = null;
          return this.startSync();
        });
      }
      return this.queued;
    }
    return this.startSync();
  }

  private async runSync(): Promise<BookmarkSyncResultLike> {
    let state = await readState(this.chromeApi);
    if (!state.enabled) return { ...emptyResult('disabled'), state };
    if (!state.rootId || !state.url) return { ...emptyResult('profile-incomplete'), state };

    let config;
    try {
      config = normalizeConfig(state);
    } catch (error) {
      return this.fail(state, errorCode(error));
    }

    state = { ...state, status: 'syncing', lastAttempt: Date.now(), lastError: '' };
    await writeState(this.chromeApi, state);

    const client = createWebDavClient(config);
    let lockHeld = false;
    try {
      await client.lock();
      lockHeld = true;

      const downloaded = await client.download();
      let remoteRoot = createRoot();
      let highestId = 0;
      if (downloaded.exists) {
        const parsed = parseXbel(downloaded.text);
        remoteRoot = parsed.root;
        highestId = parsed.highestId;
      }

      const localRoot = await readLocalTree(this.chromeApi, state.rootId);
      let mappings = await readMappings(this.chromeApi);
      let cache = await readCache(this.chromeApi);
      if (!downloaded.exists || (cache && cache.rootId !== state.rootId)) {
        // A new server file (or a different local root) cannot reuse ids or
        // a base from the old one.
        mappings = createMappings();
        cache = null;
        await clearCache(this.chromeApi);
      }

      const plan = planBookmarkSync({
        localRoot,
        remoteRoot,
        cacheRoot: cache ? cache.root : null,
        mappings,
        highestId
      });

      if (plan.remoteChanged || !downloaded.exists) {
        await client.upload(serializeXbel(plan.remoteRoot, plan.highestId));
      }

      this.applying = true;
      try {
        await applyLocalPlan(this.chromeApi, plan.local, plan.mappings);
      } finally {
        this.applying = false;
      }

      const finalLocal = await readLocalTree(this.chromeApi, state.rootId);
      gcMappings(plan.mappings, finalLocal, plan.remoteRoot);
      await writeCache(this.chromeApi, state.rootId, serializeTree(finalLocal));
      await writeMappings(this.chromeApi, plan.mappings);

      const result = summaryOfPlan(plan);
      state = {
        ...state,
        status: 'idle',
        enabled: true,
        lastSync: result.lastSync,
        lastError: '',
        errorCount: 0,
        lastSummary: {
          localChanges: result.localChanges,
          remoteChanges: result.remoteChanges,
          conflicts: result.conflicts
        }
      };
      await writeState(this.chromeApi, state);
      return { ...result, state };
    } catch (error) {
      const failure = errorCode(error);
      return this.fail(state, failure, error);
    } finally {
      if (lockHeld) await client.unlock().catch(() => undefined);
    }
  }

  private async fail(state: BookmarkSyncState, code: string, error?: unknown): Promise<BookmarkSyncResultLike> {
    const failed: BookmarkSyncState = {
      ...state,
      status: 'error',
      lastError: code,
      errorCount: state.errorCount + 1
    };
    await writeState(this.chromeApi, failed);
    if (error instanceof WebDavError && error.status === 401) {
      failed.lastError = 'webdav-auth';
      await writeState(this.chromeApi, failed);
    }
    return { ...emptyResult(code), state: failed };
  }

  async handle(request: BookmarkSyncRequestLike): Promise<BookmarkSyncReply> {
    const operation = typeof request.operation === 'string' ? request.operation : '';
    switch (operation) {
      case 'status': {
        const state = await readState(this.chromeApi);
        return { ok: true, state, accountSync: await readAccountSync(this.chromeApi) };
      }
      case 'folders': {
        return { ok: true, folders: await listSyncFolders(this.chromeApi) };
      }
      case 'test': {
        try {
          const config = normalizeConfig(request.config || {});
          await createWebDavClient(config).test();
          return { ok: true };
        } catch (error) {
          return { ok: false, error: errorCode(error) };
        }
      }
      case 'save':
        return this.save(request.config);
      case 'sync': {
        const result = await this.sync();
        return { ok: result.ok, result, state: result.state, error: result.error };
      }
      case 'disable': {
        const state = await readState(this.chromeApi);
        const next: BookmarkSyncState = { ...state, enabled: false, status: 'disabled' };
        await writeState(this.chromeApi, next);
        return { ok: true, state: next };
      }
      case 'forget': {
        await clearAll(this.chromeApi);
        const state = await readState(this.chromeApi);
        return { ok: true, state };
      }
      default:
        return { ok: false, error: 'invalid-operation' };
    }
  }

  private async save(rawConfig: unknown): Promise<BookmarkSyncReply> {
    let config;
    let rootId: string;
    let rootTitle: string;
    let intervalMinutes: number;
    const input = isRecord(rawConfig) ? rawConfig : {};
    try {
      config = normalizeConfig(input);
      rootId = typeof input.rootId === 'string' ? input.rootId : '';
      if (!rootId) throw new Error('folder-required');
      // Confirms the folder still exists before it is written into a profile.
      const local = await readLocalTree(this.chromeApi, rootId);
      rootTitle = local.title;
      intervalMinutes = normalizeInterval(input.intervalMinutes);
    } catch (error) {
      const state = await readState(this.chromeApi);
      return { ok: false, error: errorCode(error), state };
    }

    const previous = await readState(this.chromeApi);
    const wantsEnabled = input.enabled !== false;
    let connectionError = '';
    if (wantsEnabled) {
      try {
        await createWebDavClient(config).test();
      } catch (error) {
        connectionError = errorCode(error);
      }
    }

    const identityChanged = previous.rootId !== rootId
      || previous.url !== config.url
      || previous.fileName !== config.fileName;
    if (identityChanged) await clearCache(this.chromeApi);

    const state: BookmarkSyncState = {
      ...previous,
      enabled: wantsEnabled && !connectionError,
      url: config.url,
      username: config.username,
      password: config.password,
      fileName: config.fileName,
      rootId,
      rootTitle,
      intervalMinutes,
      status: wantsEnabled && !connectionError ? 'idle' : (connectionError ? 'error' : 'disabled'),
      lastError: connectionError
    };
    await writeState(this.chromeApi, state);
    if (connectionError) return { ok: false, error: connectionError, state };
    if (!state.enabled) return { ok: true, state };
    const result = await this.sync();
    return { ok: result.ok, result, state: result.state, error: result.error };
  }
}

function createBookmarkSyncService(chromeApi: BookmarkSyncChrome): BookmarkSyncService {
  return new BookmarkSyncService(chromeApi);
}

export { ALARM_NAME, BookmarkSyncService, createBookmarkSyncService, errorCode };
