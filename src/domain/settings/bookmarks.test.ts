import { describe, expect, it } from 'vitest';
import { bookmarkColumns, bookmarkCount } from './bookmarks';

describe('bookmark grid settings', () => {
  it('reads four to eight bookmarks per row, six otherwise', () => {
    expect(bookmarkColumns.parse(undefined)).toBe(6);
    expect([3, 4, 8, 9, 5.5].map((value) => bookmarkColumns.parse(value))).toEqual([6, 4, 8, 6, 6]);
  });

  it('reads the bookmark count in steps of four up to eight rows, eight otherwise', () => {
    expect([0, 4, 32, 36, 6].map((value) => bookmarkCount.parse(value))).toEqual([0, 4, 32, 8, 8]);
  });

  it('reads every allowed bookmark count and column count, including a numeric string', () => {
    expect([8, 12, 20, 28, 2, 12.5].map((value) => bookmarkCount.parse(value))).toEqual([8, 12, 20, 28, 8, 8]);
    expect(['5', 6, 7].map((value) => bookmarkColumns.parse(value))).toEqual([5, 6, 7]);
  });
});
