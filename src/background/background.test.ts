import { describe, expect, it, vi } from 'vitest';
import * as settings from '../domain/settings';
import { LANGUAGE_MESSAGES_KEY } from '../domain/settings/removed';
import { siteSearchIconCache } from '../domain/settings/search';
import { bootWorker } from '../../tests/fakes/worker';

// The worker keeps settings on this device: nothing is copied into browser
// sync, and values already in sync are neither read nor written back.
describe('worker startup settings', () => {
  it('keeps settings on this device and out of browser sync', async () => {
    const fake = await bootWorker({
      local: {
        [settings.overlayEnterAnimation.key]: 'fade',
        [settings.bookmarkViewMode.key]: 'top',
        [settings.bookmarkFolderIconsVisible.key]: false
      },
      sync: { [LANGUAGE_MESSAGES_KEY]: { hello: 'world' } }
    });
    const local = fake.storage.local.values;
    const sync = fake.storage.sync.values;

    await vi.waitFor(() => {
      expect([local[settings.overlayEnterAnimation.key], local[settings.bookmarkViewMode.key], local[settings.bookmarkFolderIconsVisible.key]])
        .toEqual(['fade', 'top', false]);
      expect(Object.hasOwn(sync, settings.overlayEnterAnimation.key)).toBe(false);
      expect(Object.hasOwn(sync, settings.bookmarkViewMode.key)).toBe(false);
    });
  });
});

describe('worker startup site search icons', () => {
  it('warms the provider icons as soon as it starts, from the canonical icon cache', async () => {
    const fake = await bootWorker();
    await vi.waitFor(() => {
      const readKeys = fake.storage.local.get.mock.calls.flatMap(([keys]) => (Array.isArray(keys) ? keys : [keys]));
      expect(readKeys).toContain(siteSearchIconCache.key);
    });
  });
});

// The worker entry runs its service modules before its own code; none may
// touch a binding of another before it is initialized.
describe('the worker entry', () => {
  it('boots with its message router ready and answering', async () => {
    const fake = await bootWorker({ tabs: [{ id: 3, windowId: 1, index: 0, active: true, url: 'https://example.com/', title: 'Example' }] });
    const { backgroundMessageRouter } = await import('./background');

    expect(backgroundMessageRouter.has('getSearchSuggestions')).toBe(true);
    expect(await fake.sendMessage({ action: 'getShowSearchShortcut' })).toMatchObject({ shortcut: expect.any(String) });
  });
});
