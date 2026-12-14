import { describe, expect, it } from 'vitest';
import { createBookmarksFake } from '../../../tests/fakes/bookmarks';
import { stashLocalTree } from './local-bookmarks';

function chromeWith(bar: Array<{ id: string; title: string; url?: string }>, other: Array<{ id: string; title: string; url?: string }> = []) {
  const bookmarks = createBookmarksFake({ bar, other });
  return { bookmarks, chromeApi: { bookmarks: bookmarks.api } };
}

describe('stashLocalTree', () => {
  it('moves the mirrored folder\'s children under another root', async () => {
    const { bookmarks, chromeApi } = chromeWith([
      { id: 'b1', title: 'One', url: 'https://one.example/' },
      { id: 'b2', title: 'Two', url: 'https://two.example/' }
    ]);

    const stash = await stashLocalTree(chromeApi, '1', '本地书签 2026-12-14');

    expect(stash).toMatchObject({ moved: 2, path: 'Other bookmarks / 本地书签 2026-12-14' });
    expect(bookmarks.titles('1')).toEqual([]);
    expect(bookmarks.titles('2')).toEqual(['本地书签 2026-12-14']);
    const stashed = (bookmarks.find('2')?.children || [])[0];
    expect((stashed?.children || []).map((child) => child.title)).toEqual(['One', 'Two']);
  });

  it('leaves an empty folder alone', async () => {
    const { chromeApi } = chromeWith([]);
    expect(await stashLocalTree(chromeApi, '1', 'x')).toBeNull();
  });

  it('stashes under the bar when other bookmarks is the mirrored root', async () => {
    const { bookmarks, chromeApi } = chromeWith([], [{ id: 'o1', title: 'Other', url: 'https://other.example/' }]);
    const stash = await stashLocalTree(chromeApi, '2', '本地书签 2026-12-14');
    expect(stash).toMatchObject({ path: 'Bookmarks bar / 本地书签 2026-12-14', moved: 1 });
    expect(bookmarks.titles('2')).toEqual([]);
  });
});
