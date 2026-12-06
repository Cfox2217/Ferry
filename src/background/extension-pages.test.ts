import { describe, expect, it } from 'vitest';
import type { PageOpenOptions } from './extension-pages';
import { installWorkerFake } from '../../tests/fakes/worker';

async function loadPages() {
  const fake = installWorkerFake();
  const pages = await import('./extension-pages');
  const openWith = (open: (options: PageOpenOptions, done: (opened: boolean) => void) => void) =>
    (options: PageOpenOptions = {}) => new Promise<boolean>((resolve) => open(options, resolve));
  return {
    fake,
    pages,
    openOptions: openWith(pages.openExtensionOptionsPage),
    openShortcuts: openWith(pages.openExtensionShortcutsPage),
    created: () => fake.chrome.tabs.create.mock.calls.map(([properties]) => properties)
  };
}


describe('extension pages', () => {



  it('opens Settings and the shortcut settings in a background tab when asked', async () => {
    const page = await loadPages();

    expect(await page.openOptions({ hash: 'appearance', disposition: 'backgroundTab' })).toBe(true);
    expect(await page.openShortcuts({ disposition: 'backgroundTab' })).toBe(true);
    expect(page.created().map((properties) => properties.active)).toEqual([false, false]);
  });

});
