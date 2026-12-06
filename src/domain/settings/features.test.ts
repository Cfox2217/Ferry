import { describe, expect, it } from 'vitest';
import {
  normalizeGraphicsProbe,
  tabSwitcherEnabled,
  updateNoticeEnabled
} from './features';

describe('feature settings', () => {
  it('reads an unrecognised graphics probe answer as unknown, checked at no time', () => {
    expect(normalizeGraphicsProbe({ rendering: 'gpu', checkedAt: -1 })).toEqual({ rendering: 'unknown', checkedAt: 0 });
  });

  it('keeps the tab switcher on until it is turned off, under its stored key', () => {
    expect(tabSwitcherEnabled.key).toBe('_x_extension_tab_switcher_enabled_2026_unique_');
    expect(tabSwitcherEnabled.parse(undefined)).toBe(true);
  });
});

describe('notice and switcher settings', () => {
  it('keeps the update notice and the tab switcher on unless turned off', () => {
    expect([false, true, undefined, 'false'].map((value) => updateNoticeEnabled.parse(value))).toEqual([false, true, true, true]);
    expect([false, true, 'false'].map((value) => tabSwitcherEnabled.parse(value))).toEqual([false, true, true]);
  });


});
