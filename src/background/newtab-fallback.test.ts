import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bootWorker, settleWorker } from '../../tests/fakes/worker';
import {
  buildNewtabFallbackUrl,
  isLocalFileLikeTargetUrl,
  openBrowserNewtabFallback,
  openNewtabFallback,
  openNewtabFallbackForUrl
} from './newtab-fallback';

const LUMNO_NEWTAB = 'chrome-extension://abc/src/newtab/lumno-newtab.html';

function tab(fields: Partial<chrome.tabs.Tab> & Pick<chrome.tabs.Tab, 'id'>): chrome.tabs.Tab {
  return {
    index: 0, windowId: 1, pinned: false, highlighted: false, active: false, incognito: false, selected: false,
    discarded: false, autoDiscardable: true, frozen: false, groupId: -1, lastAccessed: 0, ...fields
  };
}

// The worker's browser as the fallback reaches it: new tabs, groups and file
// access (off).
function stubBrowser() {
  const created: chrome.tabs.CreateProperties[] = [];
  const browser = {
    runtime: { getURL: (value: string) => `chrome-extension://abc/${value}`, lastError: null },
    extension: { isAllowedFileSchemeAccess: vi.fn((callback: (allowed: boolean) => void) => callback(false)) },
    tabs: {
      create: vi.fn((properties: chrome.tabs.CreateProperties, callback?: (created: chrome.tabs.Tab) => void) => {
        created.push({ ...properties });
        callback?.(tab({ id: 99 + created.length, url: properties.url || '' }));
      }),
      group: vi.fn((options: { groupId?: number }, callback?: (groupId: number) => void) => callback?.(options.groupId || 7))
    },
    tabGroups: { TAB_GROUP_ID_NONE: -1 }
  };
  vi.stubGlobal('chrome', browser);
  return { browser, created };
}

describe('New Tab fallback', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('treats file URLs, nested file sources and PDFs as local files, and web pages not', () => {
    expect(isLocalFileLikeTargetUrl('file:///Users/example/document.pdf')).toBe(true);
    expect(isLocalFileLikeTargetUrl('https://example.com/viewer?src=file:///tmp/a.html')).toBe(true);
    expect(isLocalFileLikeTargetUrl('https://example.com/docs/report.pdf')).toBe(true);
    expect(isLocalFileLikeTargetUrl('https://example.com/')).toBe(false);
  });

  describe('opening a tab', () => {
    let created: chrome.tabs.CreateProperties[] = [];
    let browser: ReturnType<typeof stubBrowser>['browser'];

    beforeEach(() => {
      ({ created, browser } = stubBrowser());
    });

    it('opens the focused standalone New Tab, with the file-access notice for a file without access', () => {
      expect(buildNewtabFallbackUrl({ notice: 'file-access' })).toBe(`${LUMNO_NEWTAB}?focus=1&notice=file-access&searchFallback=1`);
      openNewtabFallbackForUrl('file:///Users/example/document.pdf');
      openNewtabFallbackForUrl('https://example.com/');
      openBrowserNewtabFallback();

      expect(created.map((properties) => properties.url)).toEqual([`${LUMNO_NEWTAB}?focus=1&notice=file-access&searchFallback=1`, `${LUMNO_NEWTAB}?focus=1&searchFallback=1`, undefined]);
    });

    it('lets the browser pick its New Tab when following it, except to show the file-access notice', () => {
      openNewtabFallbackForUrl('file:///Users/example/document.pdf', { followBrowserNewtab: true });
      openNewtabFallbackForUrl('https://example.com/', { followBrowserNewtab: true });

      expect(created.map((properties) => properties.url)).toEqual([`${LUMNO_NEWTAB}?focus=1&notice=file-access&searchFallback=1`, undefined]);
    });

    it('opens a plain tab without joining the source tab’s group', () => {
      openNewtabFallback({ sourceTab: { id: 20, windowId: 5, groupId: 9 } });
      openBrowserNewtabFallback({ sourceTab: { id: 21, windowId: 6, groupId: 11 } });

      expect(created.every((properties) => properties.windowId === undefined && properties.index === undefined)).toBe(true);
      expect(browser.tabs.group.mock.calls).toHaveLength(0);
    });
  });
});

// When the overlay cannot be injected into the page (a store page, a PDF),
// the worker opens Lumno's New Tab.
describe('a search the page refuses', () => {
  it("opens one fallback tab on Lumno's New Tab", async () => {
    const fake = await bootWorker({
      tabs: [{ id: 7, windowId: 1, index: 0, active: true, title: 'Page', url: 'https://page.example.test/a', status: 'complete' }]
    });
    await settleWorker(50);
    fake.chrome.scripting.executeScript.mockImplementation((_injection, callback) => {
      if (!callback) {
        return Promise.reject(new Error('Frame with ID 0 is showing error page'));
      }
      setTimeout(() => {
        fake.chrome.runtime.lastError = { message: 'Frame with ID 0 is showing error page' };
        try {
          callback([]);
        } finally {
          fake.chrome.runtime.lastError = null;
        }
      }, 0);
      return undefined;
    });

    fake.chrome.commands.onCommand.fire('show-search');
    await vi.waitFor(() => expect(fake.chrome.tabs.create).toHaveBeenCalled(), { timeout: 3000, interval: 20 });
    await settleWorker(200);
    const created = fake.chrome.tabs.create.mock.calls.map((call) => call[0]);
    expect(created).toHaveLength(1);
    expect(created[0].url).toMatch(/src\/newtab\/lumno-newtab\.html\?focus=1&searchFallback=1$/);
  });
});
