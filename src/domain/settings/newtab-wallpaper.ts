// The New Tab wallpaper and favicon. The values' shapes belong to the
// wallpaper runtime (newtab/wallpaper/); the registry declares where they
// live and how they travel.
import { defineSetting } from './define';
import { opaque } from './schema';

// The wallpaper mode and the chosen built-in wallpaper.
const newtabWallpaper = defineSetting({
  key: '_x_extension_newtab_wallpaper_2026_unique_',
  area: 'preferences',
  sync: 'browser',
  schema: opaque()
});

// The selected local wallpaper. Browser sync carries no images, so it stays
// on the device and travels only through WebDAV, which carries the images.
const newtabLocalWallpaper = defineSetting({
  key: '_x_extension_newtab_local_wallpaper_2026_unique_',
  area: 'device',
  sync: 'webdav',
  schema: opaque()
});

const newtabWallpaperOverlay = defineSetting({
  key: '_x_extension_newtab_wallpaper_overlay_2026_unique_',
  area: 'preferences',
  sync: 'browser',
  schema: opaque()
});

const newtabWallpaperEffect = defineSetting({
  key: '_x_extension_newtab_wallpaper_effect_2026_unique_',
  area: 'preferences',
  sync: 'browser',
  schema: opaque()
});

const newtabFavicon = defineSetting({
  key: '_x_extension_newtab_favicon_2026_unique_',
  area: 'preferences',
  sync: 'browser',
  schema: opaque()
});

// What the next New Tab paints before its scripts load: the wallpaper, the
// favicon, and the ink the glass plates take over it.
const newtabWallpaperPreload = defineSetting({
  key: '_x_extension_newtab_wallpaper_preload_2026_unique_',
  area: 'page',
  schema: opaque()
});

const newtabFaviconPreload = defineSetting({
  key: '_x_extension_newtab_favicon_preload_2026_unique_',
  area: 'page',
  schema: opaque()
});

const newtabGlassInkHint = defineSetting({
  key: '_x_extension_newtab_glass_ink_hint_2026_unique_',
  area: 'page',
  schema: opaque()
});

export {
  newtabFavicon,
  newtabFaviconPreload,
  newtabGlassInkHint,
  newtabLocalWallpaper,
  newtabWallpaper,
  newtabWallpaperEffect,
  newtabWallpaperOverlay,
  newtabWallpaperPreload
};
