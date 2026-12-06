import { describe, expect, it, vi } from 'vitest';
import type { StorageItems, StorageKeys } from '../domain/storage-port';
import { SETTINGS_SYNC_MIGRATED_KEY, createProviderStorageRuntime, getProviderStorage } from './provider-storage';

const LANGUAGE_KEY = '_x_extension_language_2024_unique_';

function listOf(keys: StorageKeys | undefined, values: StorageItems): string[] {
  if (keys === null || keys === undefined) return Object.keys(values);
  if (Array.isArray(keys)) return keys;
  return typeof keys === 'string' ? [keys] : Object.keys(keys);
}

function pick(values: StorageItems, keys: StorageKeys | undefined): StorageItems {
  return Object.fromEntries(listOf(keys, values).filter((key) => Object.hasOwn(values, key)).map((key) => [key, values[key]]));
}

function createArea(initial: StorageItems = {}) {
  const values: StorageItems = { ...initial };
  return {
    values,
    get(keys: StorageKeys, callback?: (items: StorageItems | undefined) => void) {
      callback?.(pick(values, keys));
    },
    set(payload: StorageItems, callback?: () => void) {
      Object.assign(values, payload);
      callback?.();
    },
    remove(keys: string | string[], callback?: () => void) {
      (Array.isArray(keys) ? keys : [keys]).forEach((key) => { delete values[key]; });
      callback?.();
    }
  };
}

describe('provider storage', () => {
  it('keeps preferences on this device', async () => {
    const sync = createArea({ [LANGUAGE_KEY]: 'zh_CN' });
    const local = createArea({ [SETTINGS_SYNC_MIGRATED_KEY]: true });
    const runtime = createProviderStorageRuntime({ storage: { sync, local } });
    await runtime.ready;

    expect(runtime.getActiveAreaName()).toBe('local');
    expect(await runtime.area.get([LANGUAGE_KEY])).toEqual({});
    await runtime.area.set({ theme: 'chrome' });
    expect(local.values.theme).toBe('chrome');
    expect(sync.values.theme).toBeUndefined();
  });

  it('copies values the previous version kept in browser sync into local storage once', async () => {
    const sync = createArea({ [LANGUAGE_KEY]: 'zh_CN', theme: 'chrome' });
    const local = createArea({ theme: 'lumno' });
    const runtime = createProviderStorageRuntime({ storage: { sync, local } });
    await runtime.ready;

    expect(local.values[LANGUAGE_KEY]).toBe('zh_CN');
    // The device's own value is newer and stays.
    expect(local.values.theme).toBe('lumno');
    expect(local.values[SETTINGS_SYNC_MIGRATED_KEY]).toBe(true);
    expect(await runtime.area.get([LANGUAGE_KEY, 'theme'])).toEqual({
      [LANGUAGE_KEY]: 'zh_CN',
      theme: 'lumno'
    });
  });

  it('does not read browser sync again once the copy was made', async () => {
    const sync = createArea({ [LANGUAGE_KEY]: 'zh_CN' });
    const local = createArea({ [SETTINGS_SYNC_MIGRATED_KEY]: true });
    const runtime = createProviderStorageRuntime({ storage: { sync, local } });
    await runtime.ready;
    expect(await runtime.area.get([LANGUAGE_KEY])).toEqual({});
  });

  it('gives each browser one runtime, and works without storage', async () => {
    const chromeApi = { storage: { sync: createArea(), local: createArea() } };
    const runtime = createProviderStorageRuntime(chromeApi);
    const provider = getProviderStorage(chromeApi);
    expect(provider.runtime).toBe(runtime);
    expect(provider.area).toBe(runtime.area);
    expect(provider.areaName).toBe('local');

    const localOnly = getProviderStorage({ storage: { local: createArea({ [LANGUAGE_KEY]: 'ja' }) } });
    expect(localOnly.areaName).toBe('local');
    expect(await localOnly.area.get([LANGUAGE_KEY])).toEqual({ [LANGUAGE_KEY]: 'ja' });

    const noStorage = getProviderStorage(null);
    expect(noStorage.runtime).toBeTruthy();
    expect(noStorage.area).toBeTruthy();
    expect(await noStorage.area.get(['x'])).toEqual({});
  });

  it('passes a storage error to the callback, with runtime.lastError still set, or rejects without one', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const runtimeApi: { lastError: { message: string } | null } = { lastError: null };
    const local = createArea();
    local.set = (payload: StorageItems, callback?: () => void) => {
      runtimeApi.lastError = { message: 'QUOTA_BYTES quota exceeded' };
      callback?.();
      runtimeApi.lastError = null;
    };
    const runtime = createProviderStorageRuntime({ runtime: runtimeApi, storage: { sync: createArea(), local } }, { retryDelayMs: 0 });
    await runtime.ready;

    let seen: { error?: Error; lastError: { message: string } | null } | null = null;
    await runtime.area.set({ a: 1 }, (_result, error) => { seen = { error, lastError: runtimeApi.lastError }; });
    expect(seen).toMatchObject({ error: { message: expect.stringMatching(/QUOTA_BYTES/) } });

    await expect(runtime.area.set({ a: 2 })).rejects.toThrow(/QUOTA_BYTES/);
  });
});
