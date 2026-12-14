import { afterEach, describe, expect, it, vi } from 'vitest';
import { createBookmarksFake } from '../../../tests/fakes/bookmarks';
import { createBookmarkSyncService } from './service';
import { parseXbel } from '../../domain/bookmark-sync/xbel';

const BASE = 'https://dav.example.com/dav/';
const FILE = `${BASE}bookmarks.xbel`;
const LOCK = `${FILE}.lock`;
const TEMP = `${FILE}.temp`;

interface FakeFile {
  text: string;
  lastModified: number;
}

function response(status: number, text = ''): Response {
  return new Response(text, {
    status,
    headers: { 'last-modified': new Date(Date.now() - 1000).toUTCString() }
  });
}

// A WebDAV collection in memory: PROPFIND, GET/PUT/DELETE, and the MOVE a
// staged write uses. Everything is one host, so paths key the files.
// A server that answers without Last-Modified, as the ones that used to
// leave a lock nobody could expire do.
function undatedResponse(status: number, text = ''): Response {
  return new Response(text, { status });
}

function createDav(options: { dated?: boolean } = {}) {
  const files = new Map<string, FakeFile>();
  const answer = options.dated === false ? undatedResponse : response;
  const fetchImpl = vi.fn(async (url: string, init: RequestInit = {}) => {
    const method = String(init.method || 'GET').toUpperCase();
    if (method === 'PROPFIND') return answer(207);
    if (method === 'GET') {
      const file = files.get(url);
      return file ? answer(200, file.text) : answer(404);
    }
    if (method === 'PUT') {
      files.set(url, { text: String(init.body || ''), lastModified: Date.now() });
      return answer(201);
    }
    if (method === 'MOVE') {
      const headers = new Headers(init.headers);
      const destination = headers.get('Destination') || '';
      const file = files.get(url);
      if (file) files.set(destination, { text: file.text, lastModified: Date.now() });
      files.delete(url);
      return answer(201);
    }
    if (method === 'DELETE') {
      files.delete(url);
      return answer(204);
    }
    return answer(405);
  });
  return { files, fetchImpl };
}

interface StorageArea {
  values: Record<string, unknown>;
}

function createStorage() {
  const local: StorageArea = { values: {} };
  const area = {
    get(keys: string | string[], callback: (items: Record<string, unknown>) => void) {
      const list = Array.isArray(keys) ? keys : [keys];
      const result = Object.fromEntries(list.filter((key) => key in local.values).map((key) => [key, local.values[key]]));
      setTimeout(() => callback(result), 0);
    },
    set(items: Record<string, unknown>, callback?: () => void) {
      Object.assign(local.values, items);
      setTimeout(() => callback?.(), 0);
    },
    remove(keys: string | string[], callback?: () => void) {
      (Array.isArray(keys) ? keys : [keys]).forEach((key) => { delete local.values[key]; });
      setTimeout(() => callback?.(), 0);
    }
  };
  return { local, area };
}

function createHarness() {
  const bookmarks = createBookmarksFake({
    bar: [{ id: 'b1', title: 'One', url: 'https://one.example/' }]
  });
  const storage = createStorage();
  const chromeApi = {
    bookmarks: bookmarks.api,
    storage: { local: storage.area },
    runtime: { lastError: null },
    alarms: { create() {}, onAlarm: { addListener() {} } }
  };
  const service = createBookmarkSyncService(chromeApi);
  return { bookmarks, storage, service };
}

function config(rootId = '1') {
  return {
    url: BASE,
    username: 'bob',
    password: 's3cret',
    fileName: 'bookmarks.xbel',
    rootId,
    intervalMinutes: 15
  };
}

const XBEL = '<?xml version="1.0" encoding="UTF-8"?>'
  + '<!DOCTYPE xbel PUBLIC "+//IDN python.org//DTD XML Bookmark Exchange Language 1.0//EN//XML" '
  + '"http://pyxml.sourceforge.net/topics/dtds/xbel.dtd">'
  + '<xbel version="1.0">'
  + '<bookmark href="https://one.example/" id="1"><title>One</title></bookmark>'
  + '<bookmark href="https://remote.example/" id="900"><title>Remote</title></bookmark>'
  + '</xbel>';

describe('bookmark sync service', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reports no account bookmarks when Chrome does not sync them', async () => {
    const { service } = createHarness();
    const reply = await service.handle({ operation: 'status' });
    expect(reply.accountSync).toBe(false);
  });

  it('reports that the account still carries bookmarks', async () => {
    // A bookmark that belongs to the account is what the page warns about:
    // while it is there, Chrome uploads and pulls a second copy of everything.
    const bookmarks = createBookmarksFake({
      bar: [{ id: 'b1', title: 'One', url: 'https://one.example/', syncing: true }]
    });
    const storage = createStorage();
    const chromeApi = {
      bookmarks: bookmarks.api,
      storage: { local: storage.area },
      runtime: { lastError: null },
      alarms: { create() {}, onAlarm: { addListener() {} } }
    };
    const service = createBookmarkSyncService(chromeApi);
    const reply = await service.handle({ operation: 'status' });
    expect(reply.accountSync).toBe(true);
  });

  it('saves a WebDAV profile and uploads the selected folder on the first sync', async () => {
    const dav = createDav();
    vi.stubGlobal('fetch', dav.fetchImpl);
    const { bookmarks, service, storage } = createHarness();

    const reply = await service.handle({ operation: 'save', config: config() });
    expect(reply).toMatchObject({ ok: true });
    expect(dav.files.has(FILE)).toBe(true);
    const parsed = parseXbel(dav.files.get(FILE)?.text || '');
    expect(parsed.root.children.map((item) => item.title)).toEqual(['One']);
    expect(bookmarks.titles('1')).toEqual(['One']);
    expect(storage.local.values).toHaveProperty('_x_lumno_bookmark_sync_state_2026_unique_');
    expect(storage.local.values).toHaveProperty('_x_lumno_bookmark_sync_cache_2026_unique_');
  });

  it('moves the bookmarks already here aside when the server has a copy', async () => {
    const dav = createDav();
    dav.files.set(FILE, { text: XBEL, lastModified: Date.now() });
    vi.stubGlobal('fetch', dav.fetchImpl);
    const { bookmarks, service } = createHarness();

    const reply = await service.handle({ operation: 'save', config: config() });

    expect(reply).toMatchObject({ ok: true });
    expect(reply.result?.stashed).toMatchObject({ moved: 1 });
    // The mirror now holds the server's copy, not a merge of both sides.
    expect(bookmarks.titles('1')).toEqual(['One', 'Remote']);
    // What was here survived, outside the mirrored folder.
    expect(bookmarks.titles('2')).toHaveLength(1);
    const stashFolder = bookmarks.find('2')?.children?.[0];
    expect((stashFolder?.children || []).map((child) => child.title)).toEqual(['One']);
  });

  it('creates the local tree from a server file on the first sync, folders first', async () => {
    const dav = createDav();
    dav.files.set(FILE, {
      text: '<?xml version="1.0" encoding="UTF-8"?><xbel version="1.0">'
        + '<folder id="10"><title>Reading</title>'
        + '<bookmark href="https://remote.example/" id="11"><title>Remote</title></bookmark>'
        + '</folder></xbel>',
      lastModified: Date.now()
    });
    vi.stubGlobal('fetch', dav.fetchImpl);
    const bookmarks = createBookmarksFake({ bar: [] });
    const storage = createStorage();
    const chromeApi = {
      bookmarks: bookmarks.api,
      storage: { local: storage.area },
      runtime: { lastError: null },
      alarms: { create() {}, onAlarm: { addListener() {} } }
    };
    const service = createBookmarkSyncService(chromeApi);

    const reply = await service.handle({ operation: 'save', config: config() });
    expect(reply).toMatchObject({ ok: true });
    expect(bookmarks.titles('1')).toEqual(['Reading']);
    const reading = bookmarks.find('1')?.children?.find((node) => node.title === 'Reading');
    expect(reading?.children?.map((node) => node.title)).toEqual(['Remote']);
  });

  it('does not rewrite an unchanged file on the next run', async () => {
    const dav = createDav();
    vi.stubGlobal('fetch', dav.fetchImpl);
    const { service } = createHarness();
    await service.handle({ operation: 'save', config: config() });
    dav.fetchImpl.mockClear();

    await service.handle({ operation: 'sync' });
    const fileWrites = dav.fetchImpl.mock.calls.filter(([url, init]) => {
      const method = String(init?.method || 'GET').toUpperCase();
      return method === 'MOVE' || (method === 'PUT' && url !== LOCK);
    });
    expect(fileWrites).toHaveLength(0);
  });

  it('pulls a bookmark another client wrote and pushes a local edit back', async () => {
    const dav = createDav();
    vi.stubGlobal('fetch', dav.fetchImpl);
    const { bookmarks, service } = createHarness();
    await service.handle({ operation: 'save', config: config() });

    // Another device adds a bookmark while this device is idle.
    dav.files.set(FILE, { text: XBEL, lastModified: Date.now() });
    await service.handle({ operation: 'sync' });
    expect(bookmarks.titles('1')).toContain('Remote');

    // A local edit reaches the file.
    const one = bookmarks.find('b1');
    if (!one) throw new Error('bookmark missing');
    bookmarks.api.update('b1', { title: 'One edited' });
    await service.handle({ operation: 'sync' });
    expect(dav.files.get(FILE)?.text).toContain('One edited');
  });

  it('deletes a bookmark on the server when it was deleted here', async () => {
    const dav = createDav();
    vi.stubGlobal('fetch', dav.fetchImpl);
    const { bookmarks, service } = createHarness();
    await service.handle({ operation: 'save', config: config() });
    bookmarks.api.remove('b1');
    await service.handle({ operation: 'sync' });
    expect(dav.files.get(FILE)?.text).not.toContain('One');
  });

  it('refuses to run while another device holds the lock', async () => {
    const dav = createDav();
    vi.stubGlobal('fetch', dav.fetchImpl);
    const { service, storage } = createHarness();
    await service.handle({ operation: 'save', config: config() });
    dav.files.set(LOCK, { text: 'held', lastModified: Date.now() });
    const reply = await service.handle({ operation: 'sync' });
    expect(reply).toMatchObject({ ok: false, error: 'webdav-locked' });
    expect(storage.local.values['_x_lumno_bookmark_sync_state_2026_unique_']).toMatchObject({ status: 'error' });
  });

  // The regression this guards: a lock left behind on a server that does not
  // date its answers used to read as "another device is syncing" for good.
  it('takes over a lock the server never dates, instead of blocking every device', async () => {
    const dav = createDav({ dated: false });
    vi.stubGlobal('fetch', dav.fetchImpl);
    const { service } = createHarness();
    await service.handle({ operation: 'save', config: config() });
    dav.files.set(LOCK, {
      text: `Lumno bookmark sync lock ${new Date(Date.now() - 60 * 60 * 1000).toISOString()}`,
      lastModified: Date.now()
    });

    const reply = await service.handle({ operation: 'sync' });
    expect(reply).toMatchObject({ ok: true });
    expect(dav.files.has(LOCK)).toBe(false);
  });

  it('takes over a lock that carries no date anywhere', async () => {
    const dav = createDav({ dated: false });
    vi.stubGlobal('fetch', dav.fetchImpl);
    const { service } = createHarness();
    await service.handle({ operation: 'save', config: config() });
    dav.files.set(LOCK, { text: '', lastModified: Date.now() });

    const reply = await service.handle({ operation: 'sync' });
    expect(reply).toMatchObject({ ok: true });
    expect(dav.files.has(LOCK)).toBe(false);
  });

  it('recreates a server file that disappeared instead of deleting local bookmarks', async () => {
    const dav = createDav();
    vi.stubGlobal('fetch', dav.fetchImpl);
    const { bookmarks, service } = createHarness();
    await service.handle({ operation: 'save', config: config() });
    dav.files.delete(FILE);

    const reply = await service.handle({ operation: 'sync' });
    expect(reply).toMatchObject({ ok: true });
    expect(bookmarks.titles('1')).toEqual(['One']);
    expect(dav.files.get(FILE)?.text).toContain('One');
  });

  it('keeps its mapping tables in step with the browser ids', async () => {
    const dav = createDav();
    vi.stubGlobal('fetch', dav.fetchImpl);
    const { service, storage } = createHarness();
    await service.handle({ operation: 'save', config: config() });
    expect(storage.local.values['_x_lumno_bookmark_sync_mappings_2026_unique_']).toMatchObject({
      bookmarks: { localToRemote: { b1: expect.any(String) } }
    });
    expect(dav.files.has(TEMP)).toBe(false);
  });
});
