import { describe, expect, it } from 'vitest';
import { SURFACES, openSearchSurface, type SearchSurface, type SurfaceMessage, type SurfaceName } from './surfaces';

// The arrow keys keep what was typed in the input while rows are selected;
// Tab on a selected page row puts its address in the input to edit. The
// preview itself is unit-tested beside
// src/domain/search/suggestion-input-preview.ts.

const LOCAL = [
  { type: 'bookmark', title: 'GitHub', url: 'https://github.com/' },
  { type: 'bookmark', title: 'git - Brave Search', url: 'https://search.brave.com/search?q=git' }
];

function respond(message: SurfaceMessage) {
  if (message.action === 'getSearchSuggestions') return { suggestions: LOCAL };
  if (message.action === 'getTabsForOverlay' || message.action === 'getTabs') return { tabs: [] };
  return undefined;
}

// Rows also read their action label.
function rowIndex(surface: SearchSurface, text: string): number {
  return surface.suggestions().findIndex((row) => (row.textContent || '').includes(text));
}

async function openWithSuggestions(name: SurfaceName, query = 'git') {
  const surface = await openSearchSurface(name, { respond });
  await surface.type(query);
  await surface.settle(120);
  expect(rowIndex(surface, 'GitHub')).toBeGreaterThanOrEqual(0);
  return surface;
}

// Presses ArrowDown until the row reading `text` is selected.
async function selectRow(surface: SearchSurface, text: string): Promise<void> {
  const target = rowIndex(surface, text);
  expect(target).toBeGreaterThanOrEqual(0);
  for (let step = 0; step <= surface.suggestions().length && surface.selectedIndex() !== target; step += 1) {
    surface.press('ArrowDown');
    await surface.settle(20);
  }
  expect(surface.selectedIndex()).toBe(target);
}

describe.each(SURFACES)('%s suggestion in the input', (name) => {
  it('keeps what was typed while rows are selected', async () => {
    const surface = await openWithSuggestions(name);
    await selectRow(surface, 'GitHub');
    expect(surface.input().value).toBe('git');
    surface.press('ArrowDown');
    await surface.settle(20);
    expect(surface.input().value).toBe('git');
    await selectRow(surface, 'git - Brave Search');
    expect(surface.input().value).toBe('git');
    expect(surface.suggestions().length).toBeGreaterThan(0);
  });

  it('keeps the typed text when typing on after a selection', async () => {
    const surface = await openWithSuggestions(name);
    await selectRow(surface, 'GitHub');
    await surface.type('github app');
    await surface.settle(150);
    expect(surface.input().value).toBe('github app');
  });

  it('puts a selected page address in the input on Tab, and Enter opens the edited address', async () => {
    const surface = await openWithSuggestions(name);
    await selectRow(surface, 'git - Brave Search');
    expect(surface.input().value).toBe('git');
    surface.press('Tab');
    await surface.settle(150);
    expect(surface.input().value).toBe('search.brave.com/search?q=git');
    await surface.type('search.brave.com/search?q=github');
    await surface.settle(150);
    surface.press('Enter');
    await surface.settle(150);
    expect(surface.navigation()).toEqual({ url: 'https://search.brave.com/search?q=github' });
  });
});
