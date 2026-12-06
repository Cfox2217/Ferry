import { describe, expect, it } from 'vitest';
import { REMOVED_OVERLAY_FONT_KEYS } from './removed';
import { BROWSER_SYNC_KEYS } from './registry';
import { overlayOpenTabsDefaultVisible, overlaySizeMode, overlayTabPriority } from './overlay-panel';

describe('Overlay panel settings', () => {
  it('shows the open tabs unless turned off', () => {
    expect([false, true, undefined, 'false'].map((value) => overlayOpenTabsDefaultVisible.parse(value))).toEqual([false, true, true, true]);
  });

  it('reads a known size, standard otherwise', () => {
    expect(['compact', 'large', 'standard', 'other'].map((value) => overlaySizeMode.parse(value))).toEqual(['compact', 'large', 'standard', 'standard']);
  });

  it('prefers switching to an open tab unless the new tab comes first', () => {
    expect(['switchTabFirst', 'newtabFirst', false, undefined].map((value) => overlayTabPriority.parse(value))).toEqual([true, false, false, true]);
  });

  it('lists the removed local font keys and syncs none of them', () => {
    expect(REMOVED_OVERLAY_FONT_KEYS).toEqual([
      '_x_extension_overlay_font_family_2026_unique_',
      '_x_extension_overlay_font_fallback_2026_unique_',
      '_x_extension_overlay_font_labels_2026_unique_'
    ]);
    REMOVED_OVERLAY_FONT_KEYS.forEach((key) => expect(BROWSER_SYNC_KEYS).not.toContain(key));
  });
});
