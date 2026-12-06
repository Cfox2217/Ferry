import { describe, expect, it } from 'vitest';

import { getElementById } from '../../fakes/dom';
import { openDragPage } from './drag-page';

// New Tab's page-level layout as it runs: grid columns by viewport.

const BOOKMARK_GRID_ID = '_x_extension_newtab_bookmarks_grid_2024_unique_';

function openPage(width: number, sync: Record<string, unknown> = {}) {
  return openDragPage({ unplaced: true, viewport: { width }, bookmarks: [{ title: 'A', url: 'https://a.example/' }], sync });
}

const columns = () => getElementById(BOOKMARK_GRID_ID).style.getPropertyValue('--x-nt-bookmark-columns');

describe('New Tab grid columns', () => {
  it('default to six bookmark columns on a wide window', async () => {
    await openPage(1600);
    expect(columns()).toBe('6');
  });
});
