import { describe, expect, it } from 'vitest';
import { openDragPage } from './drag-page';

// The shortcut row is a view of one bookmark folder: reordering a tile,
// dropping a bookmark into it, and dropping a row tile on the bookmark grid
// are chrome.bookmarks.move calls.

const ROW_FOLDER = 'shortcut-folder';

function moves(api: { calls: Array<{ name: string; args: unknown[] }> }, from = 0) {
  return api.calls.slice(from).filter((call) => call.name === 'move').map((call) => call.args);
}

describe('the shortcut folder row', () => {
  it('moves a dropped bookmark into the selected folder and shows it', async () => {
    const newtab = await openDragPage({
      shortcuts: [{ url: 'https://one.example/', title: 'One' }],
      bookmarks: [{ id: '7', title: 'Grid site', url: 'https://grid.example/' }]
    });
    const before = newtab.bookmarks.calls.length;

    const [x, y] = newtab.shortcutSlot(1);
    await newtab.drag(newtab.card('7'), [[320, 300], [x, y]]);
    await newtab.advance(400);

    const calls = newtab.bookmarks.calls.slice(before);
    expect(calls).toContainEqual({
      name: 'move',
      args: ['7', { parentId: ROW_FOLDER, index: 1 }]
    });
    expect(newtab.shortcuts()).toEqual(['One', 'Grid site']);
    expect(newtab.bar()).toEqual([]);
  });

  it('moves a row tile onto the bookmark grid', async () => {
    const newtab = await openDragPage({
      shortcuts: [{ id: '70', url: 'https://one.example/', title: 'One' }],
      bookmarks: [{ id: '7', title: 'Grid site', url: 'https://grid.example/' }]
    });
    const before = newtab.bookmarks.calls.length;

    const [x, y] = newtab.bookmarkSlot(0);
    await newtab.drag(newtab.tile('One'), [[320, 300], [x, y]]);
    await newtab.advance(400);

    const move = moves(newtab.bookmarks, before).find((args) => args[0] === '70');
    expect(move).toBeTruthy();
    expect(move && move[1]).toMatchObject({ parentId: '1', index: 0 });
    expect(newtab.shortcuts()).toEqual([]);
    expect(newtab.bar()).toEqual(['One', 'Grid site']);
  });

  it('reorders the folder with moves', async () => {
    const newtab = await openDragPage({
      shortcuts: [
        { id: '70', url: 'https://one.example/', title: 'One' },
        { id: '71', url: 'https://two.example/', title: 'Two' }
      ]
    });
    const before = newtab.bookmarks.calls.length;

    const [x, y] = newtab.shortcutSlot(2);
    await newtab.drag(newtab.tile('One'), [[320, 300], [x, y]]);
    await newtab.advance(400);

    expect(moves(newtab.bookmarks, before)).toContainEqual(['70', { parentId: ROW_FOLDER, index: 1 }]);
    expect(newtab.shortcuts()).toEqual(['Two', 'One']);
  });
});
