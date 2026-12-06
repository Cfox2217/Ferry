import { describe, expect, it } from 'vitest';
import { BROWSER_SYNC_KEYS } from './registry';
import { NEWTAB_TIME_FONTS, newtabTimeFont, newtabTimeSecondsVisible } from './newtab-time';
import { newtabTime12Hour, newtabTimeFontSize, newtabTopContentMode } from './newtab-time';

// The New Tab clock's face, size and seconds settings.
describe('New Tab clock settings', () => {
  it('stores the clock settings under their keys and syncs them', () => {
    expect(newtabTimeSecondsVisible.key).toBe('_x_extension_newtab_time_seconds_visible_2026_unique_');
    expect(newtabTimeFont.key).toBe('_x_extension_newtab_time_font_2026_unique_');
    expect(BROWSER_SYNC_KEYS).toEqual(expect.arrayContaining([newtabTimeFont.key, newtabTimeSecondsVisible.key]));
  });

  it('reads a known face, and the system face otherwise', () => {
    expect(newtabTimeFont.parse(undefined)).toBe('system');
    expect(newtabTimeFont.parse('comic-sans')).toBe('system');
    expect(newtabTimeFont.parse('serif')).toBe('serif');
    // The bundled faces that went away, and the older default, read as the system face.
    expect(['open-sans', 'geist', 'jetbrains-mono', 'bricolage-grotesque', 'unbounded', 'bitcount'].map((value) => newtabTimeFont.parse(value)))
      .toEqual(['system', 'system', 'system', 'system', 'system', 'system']);
    expect(NEWTAB_TIME_FONTS.map((font) => font.id)).toEqual(['system', 'serif', 'mono']);
  });

  it.each(NEWTAB_TIME_FONTS)('draws $id light, set tighter than text, with its colon lifted to the digits\' middle', (font) => {
    expect(font.weight).toBeLessThan(400);
    expect(font.tracking).toBeLessThan(0);
    expect(font.colonShift).toBeLessThan(-0.05);
    // A font the system already has: nothing is shipped and loaded for it.
    expect(font.family).not.toMatch(/Lumno Clock/);
    expect(font.labelKey).toMatch(/^newtab_time_font_/);
  });

  it('hides the seconds by default', () => {
    expect(newtabTimeSecondsVisible.parse(undefined)).toBe(false);
    expect(newtabTimeSecondsVisible.parse(true)).toBe(true);
  });
});

describe('New Tab top content and clock look', () => {
  it('reads the old wordmark switch as the brand or nothing, and keeps the brand, the time or nothing', () => {
    expect(newtabTopContentMode.key).toBe('_x_extension_newtab_wordmark_visible_2026_unique_');
    expect([false, true, 'brand', 'time', 'off', undefined].map((value) => newtabTopContentMode.parse(value)))
      .toEqual(['off', 'brand', 'brand', 'time', 'off', 'brand']);
  });

  it('keeps the clock size within 32 to 96, 72 by default', () => {
    expect([undefined, null, 10, '54.4', 500].map((value) => newtabTimeFontSize.parse(value))).toEqual([72, 72, 32, 54, 96]);
  });

  it('reads the seconds and the 12-hour clock off for a stored string', () => {
    expect(newtabTimeSecondsVisible.parse(false)).toBe(false);
    expect(newtabTimeSecondsVisible.parse('true')).toBe(false);
    expect(newtabTime12Hour.key).toBe('_x_extension_newtab_time_12_hour_2026_unique_');
    expect([undefined, false, true, 'true'].map((value) => newtabTime12Hour.parse(value))).toEqual([false, false, true, false]);
  });
});
