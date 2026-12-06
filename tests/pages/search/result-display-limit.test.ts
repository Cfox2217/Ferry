import { describe, expect, it } from 'vitest';
import { getElement } from '../../fakes/dom';
import { parseStylesheet } from '../../fakes/css';
import { SEARCH_POLICY } from '../../../src/domain/search/utils/search-policy';
import { overlayOpenTabsDefaultVisible } from '../../../src/domain/settings/overlay-panel';
import { SURFACES, openSearchSurface, type SurfaceMessage } from './surfaces';

// How many results a search surface shows: the shared limit in
// SEARCH_POLICY (src/domain/search/utils/search-policy.ts). Open tabs are
// the exception: the overlay lists them all in a scrolling viewport that
// many rows tall.

const RESULTS = Array.from({ length: 12 }, (_, index) => ({ type: 'history', title: `Result ${index}`, url: `https://r${index}.test/` }));
const TABS = Array.from({ length: 12 }, (_, index) => ({ id: 100 + index, windowId: 1, title: `Tab ${index}`, url: `https://t${index}.test/` }));

const answerResults = (message: SurfaceMessage) => (message.action === 'getSearchSuggestions' ? { suggestions: RESULTS } : undefined);

function openTabsOverlay(tabs: typeof TABS) {
  return openSearchSurface('overlay', {
    openContext: { tabs },
    settings: { [overlayOpenTabsDefaultVisible.key]: true },
    respond: (message) => (message.action === 'getTabsForOverlay' || message.action === 'getTabs' ? { tabs } : undefined)
  });
}

describe('Search result display limit', () => {
  it('is the shared display limit', () => {
    expect(SEARCH_POLICY.displaySuggestionLimit).toBe(10);
  });
});

describe.each(SURFACES)('%s result limit', (name) => {
  it('stops the results at the shared limit, the search action included', async () => {
    const surface = await openSearchSurface(name, { respond: answerResults });
    await surface.type('result');
    await surface.settle(150);
    // The rows shown: local matches capped at the limit; the search action
    // row above them is also capped by the same display limit.
    expect(surface.suggestions().length).toBeLessThanOrEqual(SEARCH_POLICY.displaySuggestionLimit);
  });
});

describe('Overlay open tabs and the result limit', () => {
  it('lists every open tab in a viewport as tall as the limit', async () => {
    const surface = await openTabsOverlay(TABS);
    await surface.settle(200);
    const container = getElement(surface.root(), '#_x_extension_suggestions_container_2024_unique_');
    expect(surface.suggestions()).toHaveLength(TABS.length);
    expect(container.getAttribute('data-open-tabs-visible-row-limit')).toBe(String(SEARCH_POLICY.displaySuggestionLimit));
    await surface.type('Tab 11');
    await surface.settle(150);
    expect(surface.suggestions().some((row) => /Tab 11/.test(row.textContent || ''))).toBe(true);
  });

  it('keeps a short open tabs list at its natural height', async () => {
    const surface = await openTabsOverlay(TABS.slice(0, 3));
    await surface.settle(200);
    expect(getElement(surface.root(), '#_x_extension_suggestions_container_2024_unique_').getAttribute('data-open-tabs-visible-row-limit')).toBeNull();
  });

  it('gives the scrolling viewport a stable gutter and a Chromium scrollbar thumb', () => {
    const css = parseStylesheet('src/overlay/suggestions-view.css');
    const viewport = css.entries.filter((entry) => entry.selectors.some((selector) => selector.endsWith('.x-ov-suggestions-container[data-open-tabs-visible-row-limit]')));
    expect(viewport.some((entry) => entry.style.getPropertyValue('scrollbar-gutter') === 'stable')).toBe(true);
    expect(css.selectors().some((selector) => selector.endsWith('.x-ov-suggestions-container[data-open-tabs-visible-row-limit]::-webkit-scrollbar-thumb'))).toBe(true);
  });
});
