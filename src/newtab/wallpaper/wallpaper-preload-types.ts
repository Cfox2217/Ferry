// What the wallpaper preload script hands the New Tab page: the wallpaper
// painted before the page's own scripts run.

// The shape of the stored preload record; a record of another version is ignored.
const PRELOAD_STORAGE_VERSION = 5;

type WallpaperMode = 'light' | 'dark';

// A small copy of the wallpaper, cropped the same way, with the full image's
// width and height (0 when unknown).
interface WallpaperSample {
  url: string;
  width: number;
  height: number;
}

// An image record read from one of the page's IndexedDB stores, holding the
// image as a data URL; its other fields are left for the page to read.
type PreloadImageRecord = Record<string, unknown> & { imageDataUrl: string };

// The wallpaper the preload painted, as far as it knows it.
interface PreloadWallpaper {
  id: string;
  // A bundled wallpaper's file.
  path?: string;
}

// The wallpaper's small copy being decoded for tone sampling; url is the
// full image it stands for.
interface PreloadDecodedImage {
  url: string;
  ready: Promise<HTMLImageElement | null>;
}

// A blob URL made for a large data URL, which the page adopts instead of
// making its own.
interface PreloadObjectUrl {
  source: string;
  url: string;
}

interface WallpaperPreloadState {
  mode: WallpaperMode;
  imageUrl: string;
  sample: WallpaperSample | null;
  decodedImage: PreloadDecodedImage | null;
  wallpaper: PreloadWallpaper | null;
  // A wallpaper read from this device's IndexedDB: the URL it paints with
  // once read, the record itself, and the upload's ID when it is one.
  imageReady?: Promise<string> | null;
  cachedImageRecord?: PreloadImageRecord | null;
  customImageId?: string;
  cssObjectUrl?: PreloadObjectUrl | null;
  // Set by the page once it paints the wallpaper itself.
  runtimeApplied?: boolean;
}

export type {
  PreloadDecodedImage,
  PreloadImageRecord,
  PreloadObjectUrl,
  PreloadWallpaper,
  WallpaperMode,
  WallpaperPreloadState,
  WallpaperSample
};

export { PRELOAD_STORAGE_VERSION };
