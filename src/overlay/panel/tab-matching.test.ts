import { describe, expect, it } from 'vitest';
import { createMemorySettings } from '../../../tests/fakes/memory-settings';
import { createTabMatching } from './tab-matching';

const TABS = [
  { id: 1, title: 'Current page', url: 'https://current.example/' },
  { id: 2, title: 'Mail', url: 'https://mail.example/' },
  { id: 3, title: 'Docs', url: 'https://docs.example/' }
];

function matchingFor() {
  const { store } = createMemorySettings({});
  return createTabMatching({
    overlayTabs: { currentTabId: 1, tabs: [] },
    settings: store
  });
}

describe('open tabs listed before anything is typed', () => {
  it('leaves the current tab out; the list is ordered by recent use', () => {
    expect(matchingFor().filterTabsForOverlay(TABS, '').map((tab) => tab.id)).toEqual([2, 3]);
  });

  it('keeps the current tab among the matches of a query', () => {
    expect(matchingFor().filterTabsForOverlay(TABS, 'example').map((tab) => tab.id)).toEqual([1, 2, 3]);
  });
});
