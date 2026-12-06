import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createBookmarkHeaderModel } from './bookmark-header.fixtures';
import {
  createPageStructure,
  type PageStructureRuntime
} from './page-structure';
import { getElement, getTags } from '../../../tests/fakes/dom';

let runtime: PageStructureRuntime | null = null;

afterEach(() => {
  if (runtime) {
    act(() => runtime?.destroy());
  }
  runtime = null;
  document.body.replaceChildren();
});

function mount(): PageStructureRuntime {
  act(() => {
    runtime = createPageStructure({ documentObj: document });
  });
  if (!runtime) {
    throw new Error('Expected page structure runtime');
  }
  document.body.append(runtime.bookmark.section);
  return runtime;
}

describe('New Tab React page structure', () => {
  it('creates stable hosts and refs for the page adapters', () => {
    const page = mount();

    expect(page.shortcut.section.dataset.reactIsland).toBe('newtab-shortcut-section');
    expect(page.shortcut.grid.className).toBe('x-nt-shortcuts-grid');
    expect(page.bookmark.titleWrap.parentElement?.className).toBe('x-nt-bookmarks-header');
    expect(page.bookmark.previousButton.parentElement).toBe(page.bookmark.pager);
    expect(page.bookmark.grid.parentElement).toBe(page.bookmark.section);
    expect(page.suggestions.container.dataset.visible).toBe('false');
    expect(page.searchLayer.dataset.reactIsland).toBe('newtab-search-layer');
  });

  it('draws the bookmark header from its model', () => {
    const page = mount();
    const model = createBookmarkHeaderModel({ onPage: vi.fn(), onOpenManager: vi.fn(), showTooltip: vi.fn() });
    act(() => page.bookmark.headerStore.setState({ model }));

    const heading = getElement(page.bookmark.titleWrap, '.x-nt-bookmarks-heading');
    expect(heading.textContent).toBe('Bookmarks');
    expect(heading.getAttribute('role')).toBeNull();
    expect(heading.dataset.bookmarkDropFolderId).toBeUndefined();
    expect(page.bookmark.titleWrap.querySelector('.x-nt-bookmarks-breadcrumb')).toBeNull();

    const buttons = getTags(page.bookmark.pager, '.x-nt-bookmarks-pager-btn', 'button');
    expect(buttons.map((button) => button.dataset.tooltip)).toEqual(['Previous page', 'Next page', 'Open bookmark manager']);
    expect(buttons.every((button) => !button.hasAttribute('title') && !button.disabled)).toBe(true);
    expect(buttons.map((button) => button.getAttribute('aria-disabled'))).toEqual(['true', 'false', 'false']);
    expect(buttons[2].dataset.browserOnly).toBe('chromium');
    expect(page.bookmark.pager.lastElementChild).toBe(buttons[2]);

    act(() => buttons[0].click());
    act(() => buttons[1].click());
    act(() => buttons[2].click());
    expect(model.onPage).toHaveBeenCalledTimes(1);
    expect(model.onPage).toHaveBeenCalledWith(1);
    expect(model.onOpenManager).toHaveBeenCalledTimes(1);

    buttons[1].dispatchEvent(new MouseEvent('pointerover', { bubbles: true }));
    expect(model.showTooltip).toHaveBeenCalledWith(buttons[1], 'Next page', 'top');
  });

  it('gives a pager button that turns unavailable up from focus', () => {
    const page = mount();
    const model = createBookmarkHeaderModel({ hideTooltip: vi.fn() });
    act(() => page.bookmark.headerStore.setState({ model }));
    const next = getTags(page.bookmark.pager, '.x-nt-bookmarks-pager-btn', 'button')[1];
    next.focus();
    expect(document.activeElement).toBe(next);

    act(() => page.bookmark.headerStore.setState({ model: { ...model, next: { label: 'Next page', enabled: false } } }));
    expect(document.activeElement).not.toBe(next);
    expect(next.tabIndex).toBe(-1);
    expect(model.hideTooltip).toHaveBeenCalled();
  });
});
