import { describe, expect, it } from 'vitest';
import {
  getSuggestionNavigationKey,
  getVisibleRowsViewportHeight,
  scrollItemIntoView
} from './suggestion-navigation';

describe('suggestion navigation keys', () => {
  it('moves with the arrow keys', () => {
    expect(getSuggestionNavigationKey({ key: 'ArrowDown' })).toBe('ArrowDown');
    expect(getSuggestionNavigationKey({ key: 'ArrowUp' })).toBe('ArrowUp');
  });

  it('ignores other keys and chords', () => {
    expect(getSuggestionNavigationKey({ key: 'n', ctrlKey: true })).toBe('');
    expect(getSuggestionNavigationKey({ key: 'j' })).toBe('');
    expect(getSuggestionNavigationKey(null)).toBe('');
    expect(getSuggestionNavigationKey({})).toBe('');
  });
});

describe('visible rows viewport', () => {
  const rows = { visibleRowLimit: 5, rowHeight: 52, rowGap: 4, paddingTop: 12, paddingBottom: 12 };

  it('includes the gap after the last visible row only when more rows follow', () => {
    expect(getVisibleRowsViewportHeight({ ...rows, itemCount: 10 })).toBe(304);
    expect(getVisibleRowsViewportHeight({ ...rows, itemCount: 5 })).toBe(300);
  });

  it('forces no height on an empty list', () => {
    expect(getVisibleRowsViewportHeight({ ...rows, itemCount: 0 })).toBe(0);
  });

  it('forces no height without a row height', () => {
    expect(getVisibleRowsViewportHeight({ ...rows, rowHeight: 0, itemCount: 10 })).toBe(0);
  });
});

describe('scrolling the selected row into view', () => {
  function rect(top: number, bottom: number): DOMRect {
    return {
      top,
      bottom,
      height: bottom - top,
      left: 0,
      right: 0,
      width: 0,
      x: 0,
      y: 0,
      toJSON() {
        return this;
      }
    };
  }

  it('scrolls up to bring a row above the viewport under the top inset', () => {
    const container = {
      getBoundingClientRect: () => rect(100, 500),
      scrollTop: 40,
      scrollHeight: 2000
    };
    const item = { getBoundingClientRect: () => rect(90, 130), isConnected: true };
    scrollItemIntoView(container, item, { direction: 'up', inset: 8 });
    expect(container.scrollTop).toBe(40 - ((100 + 8) - 90));
  });

  it('scrolls down to bring a row below the viewport above the bottom inset', () => {
    const container = {
      getBoundingClientRect: () => rect(100, 500),
      scrollTop: 0,
      scrollHeight: 2000
    };
    const item = { getBoundingClientRect: () => rect(520, 560), isConnected: true };
    scrollItemIntoView(container, item, { direction: 'down', inset: 8 });
    expect(container.scrollTop).toBe(560 - (500 - 8));
  });

  it('jumps to the ends after a wrap', () => {
    const container = {
      getBoundingClientRect: () => rect(0, 400),
      scrollTop: 200,
      scrollHeight: 3000
    };
    const item = { getBoundingClientRect: () => rect(0, 30), isConnected: true };
    scrollItemIntoView(container, item, { direction: 'up', didWrap: true });
    expect(container.scrollTop).toBe(3000);
    scrollItemIntoView(container, item, { direction: 'down', didWrap: true });
    expect(container.scrollTop).toBe(0);
  });

  it('does nothing for a detached row', () => {
    const container = {
      getBoundingClientRect: () => rect(0, 400),
      scrollTop: 12,
      scrollHeight: 3000
    };
    const item = { getBoundingClientRect: () => rect(0, 30), isConnected: false };
    scrollItemIntoView(container, item, { direction: 'up' });
    expect(container.scrollTop).toBe(12);
  });
});
