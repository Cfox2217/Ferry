// The search overlay: its size, open tabs, and what the search shortcut
// does where the extension cannot run.
import { defineSetting } from './define';
import { custom, flag } from './schema';

type OverlaySizeMode = 'compact' | 'standard' | 'large';

interface OverlaySizePreset {
  // The panel width in CSS px before zoom compensation.
  width: number;
  maxHeightVh: number;
  // The scale applied to the panel's contents.
  uiScale: number;
}

// What each size draws: the panel width before zoom compensation, its height
// cap and the scale applied to its contents.
const OVERLAY_SIZE_PRESETS: Readonly<Record<OverlaySizeMode, Readonly<OverlaySizePreset>>> = Object.freeze({
  compact: Object.freeze({ width: 680, maxHeightVh: 72, uiScale: 0.94 }),
  standard: Object.freeze({ width: 760, maxHeightVh: 75, uiScale: 1 }),
  large: Object.freeze({ width: 840, maxHeightVh: 80, uiScale: 1.06 })
});

const overlaySizeMode = defineSetting({
  key: '_x_extension_overlay_size_mode_2026_unique_',
  area: 'preferences',
  sync: 'browser',
  schema: custom((value): OverlaySizeMode => (value === 'compact' || value === 'large' ? value : 'standard'))
});

const overlayOpenTabsDefaultVisible = defineSetting({
  key: '_x_extension_overlay_open_tabs_default_visible_2026_unique_',
  area: 'preferences',
  sync: 'browser',
  schema: flag(true)
});

// Results of the webpage search bar open in the current tab instead of a
// new one.
const overlayOpenInCurrentTab = defineSetting({
  key: '_x_extension_overlay_open_in_current_tab_2026_unique_',
  area: 'preferences',
  sync: 'browser',
  schema: flag(false)
});

// Whether Enter on a result that is already open switches to its tab
// instead of opening it again. Older versions stored the mode names.
const overlayTabPriority = defineSetting({
  key: '_x_extension_overlay_tab_priority_2024_unique_',
  area: 'preferences',
  sync: 'browser',
  schema: custom((value) => value !== 'newtabFirst' && value !== false)
});

function getOverlaySizePreset(mode: unknown): Readonly<OverlaySizePreset> {
  return OVERLAY_SIZE_PRESETS[overlaySizeMode.parse(mode)];
}

export {
  OVERLAY_SIZE_PRESETS,
  getOverlaySizePreset,
  overlayOpenInCurrentTab,
  overlayOpenTabsDefaultVisible,
  overlaySizeMode,
  overlayTabPriority
};
export type { OverlaySizeMode, OverlaySizePreset };
