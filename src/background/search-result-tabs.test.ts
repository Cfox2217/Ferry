import { describe, expect, it } from 'vitest';
import { bootWorker, settleWorker } from '../../tests/fakes/worker';
import type { WorkerFake } from '../../tests/fakes/worker';
import { defaultSearchEngine } from '../domain/settings/search';

// How a search or a typed URL reaches its tab: in front, in the background,
// or in the tab it came from. No placement settings and no tab groups.

const SOURCE = { id: 10, index: 5, windowId: 3, groupId: 42, url: 'https://page.test/' };
const SENDER: chrome.runtime.MessageSender = {
  tab: {
    ...SOURCE,
    active: true,
    pinned: false,
    highlighted: true,
    incognito: false,
    selected: true,
    discarded: false,
    autoDiscardable: true,
    frozen: false,
    lastAccessed: 0
  },
  url: SOURCE.url
};

interface WorkerOptions {
  closedSource?: boolean;
  createError?: boolean;
  noSearchApi?: boolean;
  searchError?: boolean;
  searchThrows?: boolean;
}

function readReply(value: unknown): { ok?: unknown } {
  return typeof value === 'object' && value !== null ? value : {};
}

async function createWorker(options: WorkerOptions = {}) {
  const fake: WorkerFake = await bootWorker({
    tabs: options.closedSource ? [] : [{ ...SOURCE }]
  });
  const { chrome } = fake;
  const searched: object[] = [];
  chrome.tabs.create.mockImplementation((properties, callback) => {
    setTimeout(() => {
      if (options.createError) {
        chrome.runtime.lastError = { message: 'create failed' };
      }
      callback?.({ ...properties, id: 100, groupId: -1, windowId: properties.windowId ?? 1 });
      chrome.runtime.lastError = null;
    }, 0);
    return undefined;
  });
  chrome.search.query.mockImplementation((properties, callback) => {
    searched.push({ ...(typeof properties === 'object' ? properties : {}) });
    if (options.searchThrows) throw new Error('search unavailable');
    setTimeout(() => {
      chrome.runtime.lastError = options.searchError ? { message: 'search failed' } : null;
      callback?.();
      chrome.runtime.lastError = null;
    }, 0);
    return undefined;
  });
  if (options.noSearchApi) {
    Reflect.deleteProperty(chrome, 'search');
  }
  const send = async (message: object, sender = SENDER) => readReply(await fake.sendMessage(message, sender, 1000));
  return {
    fake,
    search: (request: { query: string; disposition?: string }) => send({ action: 'searchOrNavigate', ...request }),
    open: (request: { url: string; disposition?: string }) => send({ action: 'createTab', ...request }),
    created: () => chrome.tabs.create.mock.calls.map(([properties]) => properties),
    updated: () => chrome.tabs.update.mock.calls.map(([id, properties]) => ({ id, ...properties })),
    searched
  };
}

describe('search result tabs', () => {
  it('runs a new-tab search through the browser search API', async () => {
    const worker = await createWorker();
    await worker.search({ query: 'hello' });
    expect(worker.created()).toHaveLength(0);
    expect(worker.searched).toEqual([{ text: 'hello', disposition: 'NEW_TAB' }]);
  });

  it('opens a typed URL in a new tab', async () => {
    const worker = await createWorker();
    await worker.search({ query: 'https://example.test/' });
    expect(worker.created()).toEqual([{ url: 'https://example.test/', active: true }]);
    expect(worker.searched).toHaveLength(0);
  });

  it('opens a background search at the engine URL in a background tab', async () => {
    const worker = await createWorker();
    await worker.search({ query: 'hello', disposition: 'backgroundTab' });
    const [tab] = worker.created();
    expect(tab?.active).toBe(false);
    expect(tab?.url).toBe('about:blank');
    expect(worker.searched).toEqual([{ text: 'hello', tabId: 100 }]);
    expect(worker.updated()).toHaveLength(0);
  });

  it('opens links in a new tab, in front or in the background', async () => {
    const worker = await createWorker();
    await worker.open({ url: 'https://example.test/' });
    await worker.open({ url: 'https://example.test/background', disposition: 'backgroundTab' });
    expect(worker.created()).toEqual([
      { url: 'https://example.test/', active: true },
      { url: 'https://example.test/background', active: false }
    ]);
  });

  it('reuses the source tab for a current-tab link', async () => {
    const worker = await createWorker();
    await worker.open({ url: 'https://example.test/', disposition: 'currentTab' });
    expect(worker.created()).toHaveLength(0);
    expect(worker.updated()).toEqual([{ id: 10, url: 'https://example.test/', active: true }]);
  });

  it('runs a current-tab search in the source tab, whose results page still teaches the default engine', async () => {
    const worker = await createWorker();
    await worker.search({ query: 'hello', disposition: 'currentTab' });
    expect(worker.created()).toHaveLength(0);
    expect(worker.searched).toEqual([{ text: 'hello', tabId: 10 }]);
    worker.fake.chrome.tabs.onUpdated.fire(10, { url: 'https://www.bing.com/search?q=hello' }, { ...SOURCE });
    await settleWorker(30);
    expect(worker.fake.storage.local.values[defaultSearchEngine.key]).toMatchObject({ id: 'bing' });
  });

  it('loads the engine URL in the source tab for a current-tab search without the search API', async () => {
    const worker = await createWorker({ noSearchApi: true });
    await worker.search({ query: 'hello', disposition: 'currentTab' });
    const [update] = worker.updated();
    expect(update?.id).toBe(10);
    expect(update?.url).toMatch(/hello/);
  });

  it.each([[{ searchError: true }], [{ searchThrows: true }]])('opens the engine URL when the browser search fails (%j)', async (failure) => {
    const worker = await createWorker(failure);
    const reply = await worker.search({ query: 'hello' });
    expect(reply.ok).toBe(true);
    expect(worker.created()).toHaveLength(1);
    expect(worker.created()[0]?.url).toMatch(/hello/);
  });

  it('fails without searching when the tab cannot be created', async () => {
    const worker = await createWorker({ createError: true });
    const reply = await worker.search({ query: 'hello', disposition: 'backgroundTab' });
    expect(reply.ok).toBe(false);
    expect(worker.searched).toHaveLength(0);
  });
});
