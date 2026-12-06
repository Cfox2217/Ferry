import { describe, expect, it } from 'vitest';
import { restrictedAction } from '../domain/settings/overlay-panel';
import { bootWorker, injectedModules, injectionsInto, installWorkerFake, settleWorker } from '../../tests/fakes/worker';

describe('the search shortcut on a page the extension cannot run on', () => {
  // A worker woken by the shortcut, before its stored settings arrive.
  async function pressOnSettings(storedAction: string) {
    const fake = installWorkerFake({
      tabs: [{ id: 21, windowId: 1, index: 0, active: true, url: 'chrome://settings/', title: 'Settings' }],
      sync: { [restrictedAction.key]: storedAction },
      storage: { sync: { hold: true } }
    });
    await import('./background');
    fake.chrome.commands.onCommand.fire('show-search');
    await settleWorker(20);
    fake.storage.sync.release();
    await settleWorker(50);
    return fake.chrome.tabs.create.mock.calls.map(([properties]) => properties);
  }

  it("opens the browser's New Tab provider for the browser-setting action stored before the wake", async () => {
    const created = await pressOnSettings('none');

    expect(created).toHaveLength(1);
    expect(created[0].url).toBeUndefined();
  });

  it("opens Lumno's New Tab for the default action", async () => {
    const created = await pressOnSettings('default');

    expect(created).toHaveLength(1);
    expect(String(created[0].url)).toMatch(/newtab\.html/);
  });
});

describe('the search shortcut on a New Tab', () => {
  it('focuses the New Tab\'s own search box instead of opening the overlay there', async () => {
    const fake = await bootWorker({ tabs: [{ id: 61, windowId: 1, active: true, url: 'chrome://newtab/', status: 'complete' }] });
    fake.chrome.runtime.sendMessage.mockClear();
    fake.chrome.commands.onCommand.fire('show-search');
    await settleWorker(100);
    const focus = fake.chrome.runtime.sendMessage.mock.calls.map(([message]) => message)
      .filter((message) => message && typeof message === 'object' && Reflect.get(message, 'action') === 'lumno:newtab-focus-input');

    expect(focus.map((message) => Reflect.get(Object(message), 'tabId'))).toEqual([61]);
    expect(injectionsInto(fake, 61).some((injection) => injectedModules(injection).includes('build/injected/overlay.js'))).toBe(false);
  });
});
