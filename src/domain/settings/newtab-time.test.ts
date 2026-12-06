import { describe, expect, it } from 'vitest';
import { BROWSER_SYNC_KEYS } from './registry';
import {
  NEWTAB_TIME_FONTS,
  getNewtabTimeFontTracking,
  getNewtabTimeFontWeight,
  newtabTimeFont,
  newtabTimeSecondsVisible
} from './newtab-time';
import { newtabTime12Hour, newtabTimeFontSize, newtabTopContentMode } from './newtab-time';

// The New Tab clock's font, size and seconds settings.
describe('New Tab clock settings', () => {
  it('stores the clock settings under their keys and syncs them', () => {
    expect(newtabTimeSecondsVisible.key).toBe('_x_extension_newtab_time_seconds_visible_2026_unique_');
    expect(newtabTimeFont.key).toBe('_x_extension_newtab_time_font_2026_unique_');
    expect(BROWSER_SYNC_KEYS).toEqual(expect.arrayContaining([newtabTimeFont.key, newtabTimeSecondsVisible.key]));
  });

  it('reads a known face, and the system face otherwise', () => {
    expect(newtabTimeFont.parse(undefined)).toBe('system');
    expect(newtabTimeFont.parse('comic-sans')).toBe('system');
    // The bundled default's legacy id reads as the system face.
    expect(newtabTimeFont.parse('open-sans')).toBe('system');
    expect(newtabTimeFont.parse('bitcount')).toBe('bitcount');
    expect(NEWTAB_TIME_FONTS.map((font) => font.id)).toEqual(['system', 'geist', 'jetbrains-mono', 'bricolage-grotesque', 'unbounded', 'bitcount']);
  });

  it.each(NEWTAB_TIME_FONTS)('opens $id at a weight it can draw', (font) => {
    const weight = getNewtabTimeFontWeight(font.id);
    expect(weight).toBe(font.defaultWeight);
    expect(weight).toBeGreaterThanOrEqual(font.minWeight);
    expect(weight).toBeLessThanOrEqual(font.maxWeight);
  });

  it('falls back to the system face at its default weight', () => {
    expect(getNewtabTimeFontWeight('unknown')).toBe(400);
  });

  it('interpolates each face’s tracking from its lightest weight to its heaviest', () => {
    expect(getNewtabTimeFontTracking('system', 500)).toBe(0);
    NEWTAB_TIME_FONTS.forEach((font) => {
      const light = getNewtabTimeFontTracking(font.id, font.minWeight);
      const heavy = getNewtabTimeFontTracking(font.id, font.maxWeight);
      expect([light, heavy]).toEqual(font.tracking);
      expect(Number(light)).toBeLessThanOrEqual(Number(heavy));
    });
    expect(getNewtabTimeFontTracking('bitcount', 800)).toBe(0);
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

  it('keeps the clock size within 32 to 96, 54 by default', () => {
    expect([undefined, null, 10, '72.4', 500].map((value) => newtabTimeFontSize.parse(value))).toEqual([54, 54, 32, 72, 96]);
  });

  it('reads the seconds and the 12-hour clock off for a stored string', () => {
    expect(newtabTimeSecondsVisible.parse(false)).toBe(false);
    expect(newtabTimeSecondsVisible.parse('true')).toBe(false);
    expect(newtabTime12Hour.key).toBe('_x_extension_newtab_time_12_hour_2026_unique_');
    expect([undefined, false, true, 'true'].map((value) => newtabTime12Hour.parse(value))).toEqual([false, false, true, false]);
  });
});
