import { afterEach, describe, expect, it, vi } from 'vitest';
import { createBrowserFake } from '../../../tests/fakes/browser';
import { createStartupStorage } from './startup-storage';

// The New Tab's settings area: settings now live on this device, so every
// change the page makes is its own and nothing is copied into browser sync.
const LOCAL_KEY = '_x_extension_theme_mode_2024_unique_';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

async function setUp(local: Record<string, unknown>, sync: Record<string, unknown>) {
  const browser = createBrowserFake({ local, sync });
  vi.stubGlobal('chrome', browser);
  const storage = createStartupStorage();
  await storage.providerStorageRuntime.ready;
  return { storage, browser };
}

describe('New Tab startup storage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('keeps settings on this device', async () => {
    const { storage, browser } = await setUp({ [LOCAL_KEY]: 'dark' }, {});

    expect(storage.isPrimaryStorageAreaName('local')).toBe(true);
    expect(storage.isPrimaryStorageAreaName('sync')).toBe(false);
    storage.migrateLocalSettingsIfNeeded([LOCAL_KEY]);
    await flush();
    await flush();
    expect(browser.storage.local.values[LOCAL_KEY]).toBe('dark');
    expect(browser.storage.sync.values).not.toHaveProperty(LOCAL_KEY);
  });

  it('never writes settings back to browser sync', async () => {
    const { storage, browser } = await setUp({}, { [LOCAL_KEY]: 'light' });
    storage.migrateLocalSettingsIfNeeded([LOCAL_KEY]);
    await flush();
    await flush();
    expect(browser.storage.sync.values[LOCAL_KEY]).toBe('light');
  });
});
