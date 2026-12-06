// The preload cache the next New Tab reads before the runtime starts: per
// mode, where the wallpaper's image is, with the overlay, so the first frame
// paints the page as it was.
import { NEWTAB_WALLPAPER_MODE_DARK, NEWTAB_WALLPAPER_MODE_LIGHT, NEWTAB_WALLPAPER_OVERLAY_STOPS } from '../wallpaper-options';
import { PRELOAD_STORAGE_VERSION } from '../wallpaper-preload-types';
import { newtabWallpaperPreload } from '../../../domain/settings/newtab-wallpaper';
import type { WallpaperChoice } from './wallpaper-choice';
import { getWallpaperOverlayStopPercent } from './wallpaper-overlay';
import type { WallpaperOverlay } from './wallpaper-overlay';
import type { WallpaperItem, WallpaperMode } from './wallpaper-runtime-types';
import type { WallpaperSources } from './wallpaper-sources';
import type { WallpaperStorage } from './wallpaper-storage';

// What the preload reads for one mode to paint before the runtime starts.
interface WallpaperPreloadEntry {
  id: string;
  // A bundled file, with the full image's size when known.
  path?: string;
  width?: number;
  height?: number;
  // An upload in the local wallpaper library.
  customImage?: { id: string; key?: string };
}

interface WallpaperPreloadCacheDeps extends Pick<WallpaperSources,
  'isCustomWallpaperId' | 'getWallpaperById' |
  'getWallpaperRuntimePath' | 'getWallpaperSample'>,
  Pick<WallpaperStorage, 'getEffectiveWallpaperIdForMode'> {
  window: Window;
  getEffectiveThemeMode(): string;
  choice: Pick<WallpaperChoice, 'state' | 'getResolvedWallpaperMode'>;
  overlay: Pick<WallpaperOverlay, 'opacity'>;
}

function createWallpaperPreloadCache(deps: WallpaperPreloadCacheDeps) {
  const {
    isCustomWallpaperId,
    getWallpaperById,
    getWallpaperRuntimePath,
    getWallpaperSample,
    getEffectiveWallpaperIdForMode,
    window,
    getEffectiveThemeMode,
    choice,
    overlay
  } = deps;

  function getWallpaperPreloadImageEntry(wallpaper: WallpaperItem | null): WallpaperPreloadEntry | null {
    // An upload lives only in this device's IndexedDB; the preload reads it there by its record key.
    if (wallpaper && isCustomWallpaperId(wallpaper.id)) {
      const key = String(wallpaper.key || wallpaper.id);
      return { id: wallpaper.id, customImage: key === wallpaper.id ? { id: wallpaper.id } : { id: wallpaper.id, key } };
    }
    const path = wallpaper ? getWallpaperRuntimePath(wallpaper) : '';
    if (!wallpaper || !path) {
      return null;
    }
    // The full image's size, by which the preload places samples taken from its small copy.
    const sample = getWallpaperSample(wallpaper);
    return sample && sample.width
      ? { id: wallpaper.id, path, width: sample.width, height: sample.height }
      : { id: wallpaper.id, path };
  }

  function getWallpaperPreloadOverlayStops(): Record<WallpaperMode, { top: number; mid: number; bottom: number }> {
    const stopsFor = (mode: WallpaperMode) => {
      const stops = NEWTAB_WALLPAPER_OVERLAY_STOPS[mode];
      const opacity = overlay.opacity[mode];
      return {
        top: Number(getWallpaperOverlayStopPercent(stops.top, opacity).toFixed(1)),
        mid: Number(getWallpaperOverlayStopPercent(stops.mid, opacity).toFixed(1)),
        bottom: Number(getWallpaperOverlayStopPercent(stops.bottom, opacity).toFixed(1))
      };
    };
    return { light: stopsFor('light'), dark: stopsFor('dark') };
  }

  function writeWallpaperPreloadCache(): void {
    try {
      if (!window.localStorage) {
        return;
      }
      const wallpapers = {
        light: getWallpaperPreloadImageEntry(getWallpaperById(getEffectiveWallpaperIdForMode(NEWTAB_WALLPAPER_MODE_LIGHT))),
        dark: getWallpaperPreloadImageEntry(getWallpaperById(getEffectiveWallpaperIdForMode(NEWTAB_WALLPAPER_MODE_DARK)))
      };
      window.localStorage.setItem(newtabWallpaperPreload.key, JSON.stringify({
        version: PRELOAD_STORAGE_VERSION,
        mode: choice.getResolvedWallpaperMode(),
        themeMode: getEffectiveThemeMode(),
        wallpapers,
        overlayStops: getWallpaperPreloadOverlayStops(),
        updatedAt: Date.now()
      }));
    } catch {
      // localStorage may be unavailable in constrained contexts; storage is only a fast-path cache.
    }
  }

  return {
    writeWallpaperPreloadCache
  };
}

type WallpaperPreloadCache = ReturnType<typeof createWallpaperPreloadCache>;

export { createWallpaperPreloadCache };
export type { WallpaperPreloadCache };
