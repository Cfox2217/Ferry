import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getElement, getTag } from '../../../../tests/fakes/dom';
import { cleanUpOptionsViews, renderOptionsView } from '../../../../tests/fakes/options-page';
import { BookmarkSyncTab } from './bookmark-sync-tab';

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

afterEach(cleanUpOptionsViews);

describe('Bookmark sync settings tab', () => {
  it('draws the WebDAV profile and asks the worker for its status and folders', async () => {
    const view = renderOptionsView(<BookmarkSyncTab />);
    expect(getElement(view.host, '#lumno-bookmark-sync')).toBeTruthy();
    expect(getTag(view.host, '#lumno-bookmark-sync-url', 'input').type).toBe('url');
    expect(getTag(view.host, '#lumno-bookmark-sync-file', 'input').value).toBe('bookmarks.xbel');
    expect(getTag(view.host, '#lumno-bookmark-sync-folder', 'select')).toBeTruthy();
    await vi.waitFor(() => {
      expect(view.sendMessage.mock.calls.map(([message]) =>
        isRecord(message) && message.action === 'bookmarkSync' ? message.operation : ''
      )).toEqual(expect.arrayContaining(['status', 'folders']));
    });
  });

  it('saves the typed profile through the bookmark sync action', async () => {
    const view = renderOptionsView(<BookmarkSyncTab />);
    const url = getTag(view.host, '#lumno-bookmark-sync-url', 'input');
    const user = getTag(view.host, '#lumno-bookmark-sync-username', 'input');
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(url, 'https://dav.example.com/dav/');
      url.dispatchEvent(new Event('input', { bubbles: true }));
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(user, 'bob');
      user.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const save = getElement(view.host, '#lumno-bookmark-sync-save');
    await act(async () => {
      save.click();
    });
    const calls = view.sendMessage.mock.calls.filter(([message]) =>
      isRecord(message) && message.action === 'bookmarkSync');
    const saveCall = calls.find(([message]) => isRecord(message) && message.operation === 'save');
    expect(saveCall).toBeTruthy();
    expect(saveCall ? saveCall[0] : null).toMatchObject({
      config: {
        url: 'https://dav.example.com/dav/',
        username: 'bob',
        fileName: 'bookmarks.xbel'
      }
    });
  });
});
