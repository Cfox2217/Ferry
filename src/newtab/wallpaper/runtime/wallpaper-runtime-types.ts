// The data the wallpaper runtime's parts in this folder share: the
// wallpapers they show and the preferences that pick them.
import type { WallpaperRecord } from '../../../shared/wallpaper-records';
import type { WallpaperMode } from '../wallpaper-preload-types';

// A wallpaper bundled with the extension, in assets/wallpapers.
interface BuiltInWallpaper {
  id: string;
  nameKey: string;
  fallbackName: string;
  file: string;
}

// Any wallpaper the runtime shows: bundled, or an upload. The runtime tells
// them apart by ID and reads each one's fields.
interface WallpaperItem extends
  Partial<Omit<BuiltInWallpaper, 'id'>>,
  Partial<Omit<WallpaperRecord, 'id'>> {
  id: string;
}

// The synced wallpaper choice per color mode.
interface WallpaperPrefs {
  version: number;
  sameForModes: boolean;
  light: string;
  dark: string;
}

// What this device shows instead of the synced choice: an upload's ID, the
// value that turns wallpaper off here, or null to follow the synced choice.
type LocalWallpaperOverrides = Record<WallpaperMode, string | null>;

type AppearanceMode = 'system' | 'light' | 'dark';

// The overlay's base opacity (percent) at the top, middle and bottom, per mode.
type WallpaperOverlayStops = Readonly<Record<WallpaperMode, Readonly<{ top: number; mid: number; bottom: number }>>>;

// Saves one setting after its slider settles; a final change saves at once.
type DebouncedSaver = (key: string, write: () => void, options?: { final?: boolean } | null) => void;

export type {
  AppearanceMode,
  BuiltInWallpaper,
  DebouncedSaver,
  LocalWallpaperOverrides,
  WallpaperItem,
  WallpaperMode,
  WallpaperOverlayStops,
  WallpaperPrefs
};
