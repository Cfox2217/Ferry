import { afterEach, describe, expect, it, vi } from 'vitest';
import type { StorageChanges } from '../domain/storage-port';
import { required } from '../../tests/fakes/dom';
import { createRuntime } from './section-panel-settings';

// The appearance panel's bookmark section, as the model the panel draws,
// over page state read through getters and changed through setters.
function setUp() {
  const page = {
    bookmarkCount: 8,
    bookmarkColumns: 6
  };
  const calls: unknown[][] = [];
  let messages: Record<string, string> = {};
  let storageListener: ((changes: StorageChanges, area?: string) => void) | null = null;
  const runtime = createRuntime({
    chromeObj: {
      storage: {
        onChanged: {
          addListener(listener) { storageListener = listener; },
          removeListener() { storageListener = null; }
        }
      }
    },
    t: (key, fallback) => messages[key] || fallback,
    watchedKeys: ['bookmark_count'],
    getBookmarkCount: () => page.bookmarkCount,
    setBookmarkCount: (value, options) => { calls.push(['bookmarkCount', value, options.persist]); page.bookmarkCount = value; },
    getBookmarkColumns: () => page.bookmarkColumns,
    setBookmarkColumns: (value, options) => { calls.push(['bookmarkColumns', value, options.persist]); page.bookmarkColumns = value; }
  });
  runtime.bindSettings();
  return {
    page,
    calls,
    runtime,
    model: () => required(runtime.settingsState.getSnapshot().model, 'the section settings model'),
    // A change another page or a section menu made.
    storageChange(changes: StorageChanges, area: string) {
      required(storageListener, 'the storage listener')(changes, area);
      vi.advanceTimersByTime(5);
    },
    setMessages(next: Record<string, string>) { messages = next; },
    listening: () => storageListener !== null
  };
}

const drag = { dragging: true, final: false };
const settled = { dragging: false, final: true };

describe('New Tab section panel settings', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('mirrors the page on first render, collapsed, and expands only when the section is on', () => {
    vi.useFakeTimers();
    const { model } = setUp();
    const { bookmark } = model();

    expect([bookmark.title, bookmark.enabled, bookmark.expanded]).toEqual(['Bookmarks', true, false]);
    expect([bookmark.rows.value, bookmark.rows.label, bookmark.columns.value]).toEqual([2, 'Bookmark rows', 6]);
    expect(bookmark.columns.value).toBe(6);
    model().actions.toggleBookmarkExpanded();
    expect(model().bookmark.expanded).toBe(true);
  });

  it('previews each step of a drag and saves only the settled value, or the value a pause leaves', () => {
    vi.useFakeTimers();
    const { model, calls, page, storageChange } = setUp();

    model().actions.setBookmarkRows(3, drag);
    expect(calls.pop()).toEqual(['bookmarkCount', 12, false]);
    // A storage change for the old value lands mid-drag; the thumb stays where it is.
    page.bookmarkCount = 8;
    storageChange({ bookmark_count: { newValue: 8 } }, 'sync');
    expect(model().bookmark.rows.value).toBe(3);
    model().actions.setBookmarkRows(3, settled);
    expect(calls.pop()).toEqual(['bookmarkCount', 12, true]);
    expect(page.bookmarkCount).toBe(12);
    model().actions.setBookmarkRows(4, drag);
    expect(calls.pop()).toEqual(['bookmarkCount', 16, false]);
    vi.advanceTimersByTime(200);
    expect(calls.pop()).toEqual(['bookmarkCount', 16, true]);

    model().actions.setBookmarkColumns(8, drag);
    model().actions.setBookmarkColumns(8, settled);
    expect(calls.slice(-2)).toEqual([['bookmarkColumns', 8, false], ['bookmarkColumns', 8, true]]);
  });

  it('hides the bookmarks by saving zero rows and brings back the last row count', () => {
    vi.useFakeTimers();
    const { model, calls } = setUp();
    model().actions.toggleBookmarkExpanded();
    model().actions.setBookmarkRows(4, settled);

    model().actions.setBookmarkVisible(false);
    expect(calls.pop()).toEqual(['bookmarkCount', 0, true]);
    expect(model().bookmark.enabled).toBe(false);
    expect(model().bookmark.rows.value).toBe(4);
    model().actions.setBookmarkVisible(true);
    expect(calls.pop()).toEqual(['bookmarkCount', 16, true]);
    expect(model().bookmark.expanded).toBe(true);
  });

  it('shows changes made elsewhere, ignoring unrelated keys, in the current language', () => {
    vi.useFakeTimers();
    const { model, page, runtime, storageChange, setMessages, listening } = setUp();
    model().actions.setBookmarkRows(4, settled);

    page.bookmarkCount = 8;
    storageChange({ unrelated_key: { newValue: 1 } }, 'local');
    expect(model().bookmark.rows.value).toBe(4);
    storageChange({ bookmark_count: { newValue: 8 } }, 'sync');
    expect(model().bookmark.rows.value).toBe(2);

    setMessages({ bookmarks_heading: '书签' });
    runtime.updateLanguage();
    expect(model().bookmark.title).toBe('书签');
    runtime.destroy();
    expect(listening()).toBe(false);
  });
});
