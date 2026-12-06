// Wallpaper identity: modes, ids and their prefs, built-in and upload
// sources, and the files, URLs, thumbnails and names each resolves to.
import type { WallpaperLocalStore } from '../../../shared/wallpaper-records';
import type { Translate } from '../../newtab-types';
import type { WallpaperSample } from '../../dom/wallpaper-effects';
import { NEWTAB_CUSTOM_WALLPAPER_ID, NEWTAB_WALLPAPER_DEFAULT_ID, NEWTAB_WALLPAPER_EXTENSION_DIRECTORY, NEWTAB_WALLPAPER_MODE_DARK, NEWTAB_WALLPAPER_MODE_LIGHT, NEWTAB_WALLPAPER_OPTIONS, NEWTAB_WALLPAPER_PREFS_STORAGE_VERSION, NEWTAB_WALLPAPER_SAMPLE_SUFFIX, NEWTAB_WALLPAPER_SOURCE_SIZE, NEWTAB_WALLPAPER_THUMBNAIL_SUFFIX } from '../wallpaper-options';
import type {
  LocalWallpaperOverrides,
  WallpaperItem,
  WallpaperMode,
  WallpaperPrefs
} from './wallpaper-runtime-types';
import type { WallpaperLibrary } from './wallpaper-library';

// The extension API part that resolves bundled files.
interface RuntimeUrlApi {
  runtime?: { getURL?: (path: string) => string };
}

interface WallpaperSourcesDeps {
  localWallpaperStore: Pick<WallpaperLocalStore, 'isCustomWallpaperId'>;
  chrome: RuntimeUrlApi | null | undefined;
  t: Translate;
  library: Pick<WallpaperLibrary, 'state' | 'getUpload'>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object';
}

function createWallpaperSources(deps: WallpaperSourcesDeps) {
  const {
    library,
    localWallpaperStore,
    chrome,
    t
  } = deps;

  const NEWTAB_WALLPAPER_DEFAULT_DIRECTORY = 'assets/wallpapers';

  function normalizeWallpaperMode(mode: unknown): WallpaperMode {
    return mode === NEWTAB_WALLPAPER_MODE_DARK
      ? NEWTAB_WALLPAPER_MODE_DARK
      : NEWTAB_WALLPAPER_MODE_LIGHT;
  }

  function getDefaultWallpaperPrefs(): WallpaperPrefs {
    return {
      version: NEWTAB_WALLPAPER_PREFS_STORAGE_VERSION,
      sameForModes: true,
      light: NEWTAB_WALLPAPER_DEFAULT_ID,
      dark: NEWTAB_WALLPAPER_DEFAULT_ID
    };
  }

  function getDefaultLocalWallpaperOverrides(): LocalWallpaperOverrides {
    return {
      light: null,
      dark: null
    };
  }

  function cloneWallpaperPrefs(prefs: unknown): WallpaperPrefs {
    const source = isRecord(prefs) ? prefs : getDefaultWallpaperPrefs();
    const lightId = normalizeNewtabWallpaperId(source.light) || '';
    const darkId = normalizeNewtabWallpaperId(source.dark) || lightId;
    const sameForModes = source.sameForModes !== false;
    return {
      version: NEWTAB_WALLPAPER_PREFS_STORAGE_VERSION,
      sameForModes,
      light: lightId,
      dark: sameForModes ? lightId : darkId
    };
  }

  function cloneLocalWallpaperOverrides(overrides: unknown): LocalWallpaperOverrides {
    const source = isRecord(overrides) ? overrides : {};
    return {
      light: typeof source.light === 'string' && source.light ? source.light : null,
      dark: typeof source.dark === 'string' && source.dark ? source.dark : null
    };
  }

  function isCustomWallpaperId(id: unknown): boolean {
    return localWallpaperStore.isCustomWallpaperId(id);
  }

  function getCustomWallpaperById(id: unknown): WallpaperItem | null {
    const normalizedId = String(id || '').trim();
    if (!normalizedId) {
      return null;
    }
    return library.getUpload(normalizedId);
  }

  function getWallpaperById(id: unknown): WallpaperItem | null {
    const normalizedId = String(id || '').trim();
    if (!normalizedId) {
      return null;
    }
    if (isCustomWallpaperId(normalizedId)) {
      return getCustomWallpaperById(normalizedId);
    }
    return NEWTAB_WALLPAPER_OPTIONS.find((item) => item && item.id === normalizedId) || null;
  }

  function normalizeNewtabWallpaperId(value: unknown): string {
    const raw = isRecord(value) && value.id
      ? value.id
      : value;
    const id = String(raw || '').trim();
    if (id === NEWTAB_CUSTOM_WALLPAPER_ID) {
      const firstCustomWallpaper = library.state.uploads[0];
      return firstCustomWallpaper ? firstCustomWallpaper.id : '';
    }
    if (getWallpaperById(id)) {
      return id;
    }
    const matchedByPath = NEWTAB_WALLPAPER_OPTIONS.find((item) => {
      const localPath = getWallpaperLocalPath(item);
      const runtimePath = getWallpaperRuntimePath(item);
      const legacyFile = getWallpaperLegacyFile(item);
      return id === localPath ||
        id === runtimePath ||
        id.endsWith(`/${item.file}`) ||
        (legacyFile && id.endsWith(`/${legacyFile}`));
    });
    return matchedByPath ? matchedByPath.id : '';
  }

  function getWallpaperLegacyFile(item: WallpaperItem | null | undefined): string {
    const file = item && item.file ? item.file : '';
    return file.endsWith('.webp') ? file.replace(/\.webp$/, '.png') : '';
  }

  function getWallpaperThumbnailFile(item: WallpaperItem | null | undefined, suffix?: string): string {
    const file = item && item.file ? item.file : '';
    return file ? file.replace(/\.[^.]+$/, suffix || NEWTAB_WALLPAPER_THUMBNAIL_SUFFIX) : '';
  }

  function getWallpaperLocalPath(item: WallpaperItem | null | undefined): string {
    if (!item || !item.file) {
      return '';
    }
    return `${NEWTAB_WALLPAPER_DEFAULT_DIRECTORY}/${item.file}`;
  }

  function getWallpaperRuntimePath(
    item: WallpaperItem | null | undefined,
    options?: { sample?: boolean; thumbnail?: boolean } | null
  ): string {
    if (item && isCustomWallpaperId(item.id)) {
      return '';
    }
    if (!item || !item.file) {
      return '';
    }
    let file = item.file;
    if (options && options.sample) {
      file = getWallpaperThumbnailFile(item, NEWTAB_WALLPAPER_SAMPLE_SUFFIX);
    } else if (options && options.thumbnail) {
      file = getWallpaperThumbnailFile(item);
    }
    return file ? `${NEWTAB_WALLPAPER_EXTENSION_DIRECTORY}/${file}` : '';
  }

  function getWallpaperImageUrl(item: WallpaperItem | null | undefined): string {
    if (item && isCustomWallpaperId(item.id)) {
      return item.imageDataUrl || '';
    }
    const runtimePath = getWallpaperRuntimePath(item);
    if (!runtimePath) {
      return '';
    }
    if (chrome && chrome.runtime && typeof chrome.runtime.getURL === 'function') {
      return chrome.runtime.getURL(runtimePath);
    }
    return `../../${runtimePath}`;
  }

  // A small local copy of the image the wallpaper shows, cropped the same way (the
  // copy saved for sampling, else for an older upload its thumbnail), as
  // { url, width, height }, or null when there is none. width and height are the full image's (0 when
  // unknown). Effects and adaptive tone sample a few hundred pixels across, so they read this copy
  // instead of decoding the full wallpaper, and place their samples by the full image's size.
  function getWallpaperSample(item: WallpaperItem | null | undefined): WallpaperSample | null {
    const url = getWallpaperImageUrl(item);
    if (!url) {
      return null;
    }
    if (item && isCustomWallpaperId(item.id)) {
      return item.imageDataUrl === url
        ? normalizeWallpaperSample({ url: item.sampleDataUrl || item.thumbnailDataUrl, width: item.width, height: item.height }, url)
        : null;
    }
    const runtimePath = getWallpaperRuntimePath(item, { sample: true });
    if (!runtimePath) {
      return null;
    }
    const sampleUrl = chrome && chrome.runtime && typeof chrome.runtime.getURL === 'function'
      ? chrome.runtime.getURL(runtimePath)
      : `../../${runtimePath}`;
    return normalizeWallpaperSample({ url: sampleUrl, ...NEWTAB_WALLPAPER_SOURCE_SIZE }, url);
  }

  function normalizeWallpaperSample(
    sample: { url?: unknown; width?: unknown; height?: unknown },
    fullUrl: string
  ): WallpaperSample | null {
    const url = typeof sample.url === 'string' ? sample.url : '';
    if (!url || url === fullUrl) {
      return null;
    }
    const width = Math.round(Number(sample.width));
    const height = Math.round(Number(sample.height));
    const known = width > 0 && height > 0;
    return { url, width: known ? width : 0, height: known ? height : 0 };
  }

  function getWallpaperThumbnailUrl(item: WallpaperItem | null | undefined): string {
    if (item && isCustomWallpaperId(item.id)) {
      return item.thumbnailDataUrl || item.imageDataUrl || '';
    }
    const runtimePath = getWallpaperRuntimePath(item, { thumbnail: true });
    if (!runtimePath) {
      return getWallpaperImageUrl(item);
    }
    if (chrome && chrome.runtime && typeof chrome.runtime.getURL === 'function') {
      return chrome.runtime.getURL(runtimePath);
    }
    return `../../${runtimePath}`;
  }

  function getWallpaperDisplayName(item: WallpaperItem | null | undefined): string {
    if (!item) {
      return '';
    }
    if (item.nameKey) {
      return t(item.nameKey, item.fallbackName || item.id || '');
    }
    const storedName = String(item.name || '').trim();
    if (!storedName) {
      return t('newtab_wallpaper_custom_name', 'Local wallpaper');
    }
    return storedName;
  }

  return {
    normalizeWallpaperMode,
    getDefaultWallpaperPrefs,
    getDefaultLocalWallpaperOverrides,
    cloneWallpaperPrefs,
    cloneLocalWallpaperOverrides,
    isCustomWallpaperId,
    getCustomWallpaperById,
    getWallpaperById,
    normalizeNewtabWallpaperId,
    getWallpaperLocalPath,
    getWallpaperRuntimePath,
    getWallpaperImageUrl,
    getWallpaperSample,
    getWallpaperThumbnailUrl,
    getWallpaperDisplayName
  };
}

type WallpaperSources = ReturnType<typeof createWallpaperSources>;

export { createWallpaperSources };
export type { WallpaperSources, WallpaperSourcesDeps };
