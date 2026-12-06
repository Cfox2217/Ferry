import { describe, expect, it } from 'vitest';

import { getElementById } from '../../fakes/dom';
import { openDragPage } from './drag-page';

// New Tab's page-level layout as it runs: grid columns by viewport, resizing
// without reloading recent sites, and the entrance sequence.

const BOOKMARK_GRID_ID = '_x_extension_newtab_bookmarks_grid_2024_unique_';
const RECENT_GRID_ID = '_x_extension_newtab_recent_sites_grid_2024_unique_';
const HISTORY = Array.from({ length: 20 }, (_, index) => ({
  url: `https://site${index}.example/`,
  title: `Site ${index}`,
  lastVisitTime: Date.now() - index * 1000,
  visitCount: 3
}));

function openPage(width: number, sync: Record<string, unknown> = {}) {
  return openDragPage({ unplaced: true, viewport: { width }, recent: HISTORY, bookmarks: [{ title: 'A', url: 'https://a.example/' }], sync });
}

const columns = () => [
  getElementById(BOOKMARK_GRID_ID).style.getPropertyValue('--x-nt-bookmark-columns'),
  getElementById(RECENT_GRID_ID).style.getPropertyValue('--x-nt-recent-columns')
];

describe('New Tab grid columns', () => {
  it('default to six bookmark columns on a wide window', async () => {
    await openPage(1600);
    expect(columns()[0]).toBe('6');
  });


});
