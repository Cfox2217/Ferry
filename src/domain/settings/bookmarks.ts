// New Tab bookmarks: the grid, the folder menu's debugging aid, and the
// folder colors.
import { defineSetting } from './define';
import { custom, flag, opaque } from './schema';

// How many bookmarks the grid shows: rows of four, up to eight rows; 0 hides
// them.
const bookmarkCount = defineSetting({
  key: '_x_extension_bookmark_count_2024_unique_',
  area: 'preferences',
  sync: 'browser',
  schema: custom((value) => {
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed >= 0 && parsed <= 32 && parsed % 4 === 0 ? parsed : 8;
  })
});

const bookmarkColumns = defineSetting({
  key: '_x_extension_bookmark_columns_2024_unique_',
  area: 'preferences',
  sync: 'browser',
  schema: custom((value) => {
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed >= 4 && parsed <= 8 ? parsed : 6;
  })
});

// Shows the bookmark folder menu's layout guides (a developer aid).
const bookmarkCascadeDebug = defineSetting({
  key: '_x_extension_bookmark_cascade_debug_2026_unique_',
  area: 'preferences',
  schema: flag(false)
});

// Folder colors are keyed by bookmark path, not the device-only bookmark id;
// the format belongs to newtab/bookmarks/bookmark-folder-icon.ts.
const bookmarkFolderColorRefs = defineSetting({
  key: '_x_extension_bookmark_folder_color_refs_2026_unique_',
  area: 'preferences',
  sync: 'browser',
  schema: opaque()
});

const bookmarkFolderColorPresets = defineSetting({
  key: '_x_extension_bookmark_folder_color_presets_2026_unique_',
  area: 'preferences',
  sync: 'browser',
  schema: opaque()
});

// Folder colors by this device's bookmark ids, as older versions kept them;
// moved into the synced references on first read.
const bookmarkFolderColorsLegacy = defineSetting({
  key: '_x_extension_bookmark_folder_colors_2026_unique_',
  area: 'device',
  schema: opaque()
});

export {
  bookmarkCascadeDebug,
  bookmarkColumns,
  bookmarkCount,
  bookmarkFolderColorPresets,
  bookmarkFolderColorRefs,
  bookmarkFolderColorsLegacy
};
