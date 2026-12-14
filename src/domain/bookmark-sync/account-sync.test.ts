import { describe, expect, it } from 'vitest';
import { hasAccountBookmarks } from './account-sync';

describe('hasAccountBookmarks', () => {
  it('is false when nothing belongs to the account', () => {
    expect(hasAccountBookmarks([{ syncing: false, children: [{ syncing: false }] }])).toBe(false);
  });

  it('finds an account bookmark at any depth', () => {
    expect(hasAccountBookmarks([{ children: [{ children: [{ syncing: true }] }] }])).toBe(true);
  });

  it('reads a build that does not report the flag as no account bookmarks', () => {
    expect(hasAccountBookmarks([{ children: [{}] }])).toBe(false);
  });

  it('is false for a missing tree', () => {
    expect(hasAccountBookmarks([])).toBe(false);
    expect(hasAccountBookmarks(null)).toBe(false);
  });
});
