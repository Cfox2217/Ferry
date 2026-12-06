import { describe, expect, it } from 'vitest';
import { parsePageCss } from '../../fakes/css';
import { getElement, getTags } from '../../fakes/dom';
import { openDragPage } from './drag-page';

// The bookmarks pager on New Tab: previous / next / bookmark manager buttons
// with the page's own tooltips (no native title), and unavailable pages
// marked with aria-disabled so the buttons stay hoverable.

const BAR = Array.from({ length: 30 }, (_, index) => ({ id: String(100 + index), title: `Bookmark ${index}`, url: `https://b${index}.test/` }));

const click = (element: Element) => element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));

describe('the bookmarks pager', () => {
  it('explains each button with the page\'s tooltip and keeps the buttons hoverable', async () => {
    const newtab = await openDragPage({ unplaced: true, bookmarks: BAR });
    const pager = getElement(document, '.x-nt-bookmarks-pager');
    const buttons = getTags(pager, ':scope > button', 'button');
    expect(buttons).toHaveLength(3);
    expect(buttons.map((button) => button.getAttribute('data-tooltip'))).toEqual(['Previous page', 'Next page', 'Open bookmark manager']);
    buttons.forEach((button) => {
      expect(button.hasAttribute('title')).toBe(false);
      expect(button.disabled).toBe(false);
    });
    expect([buttons[0].getAttribute('aria-disabled'), buttons[1].getAttribute('aria-disabled')]).toEqual(['true', 'false']);

    click(buttons[1]);
    await newtab.advance(200);
    expect(buttons[0].getAttribute('aria-disabled')).toBe('false');

    click(buttons[2]);
    await newtab.advance(60);
    expect(newtab.browser.runtime.sendMessage.mock.calls.some((call) => JSON.stringify(call[0]).includes('"openBookmarkManager"'))).toBe(true);
  });
});

describe('the bookmarks pager look', () => {
  const css = parsePageCss('newtab.html');
  const selectors = css.selectors();

  it('styles unavailable buttons as such and skips their hover', () => {
    expect(selectors).toContain('.x-nt-bookmarks-pager-btn:hover:not([aria-disabled="true"])');
    expect(selectors).toContain('.x-nt-bookmarks-pager-btn[aria-disabled="true"]');
  });
});
