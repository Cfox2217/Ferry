// The shapes of shortcuts: links, folders, and the options their reader
// normalizes them with.
import type { FolderReference } from '../bookmark-folder-reference';

type ShortcutIconSource = 'service' | 'favicon-is' | 'cache' | 'custom' | 'builtin';

type ShortcutIconPlate = 'on' | 'off';

// A link to a page.
interface ShortcutLink {
  id: string;
  groupId?: string;
  // Never empty: falls back to the host, then the URL.
  title: string;
  url: string;
  host: string;
  // Where the icon comes from; absent picks automatically.
  iconSource?: ShortcutIconSource;
  // Plate behind the icon: absent follows the artwork (see-through icons get
  // one), 'on' or 'off' overrides it; a color replaces the picked tint.
  iconPlate?: ShortcutIconPlate;
  iconPlateColor?: string;
  // Copied from a bookmark that was kept where it was.
  fromBookmark?: true;
  type?: undefined;
}

interface ShortcutFolderBase {
  id: string;
  groupId?: string;
  type: 'folder';
  title: string;
}

// A bookmark folder named by its portable reference.
interface PortableShortcutFolder extends ShortcutFolderBase {
  folderRef: FolderReference;
  folderId?: undefined;
}

// A bookmark folder named by this device's bookmark ID, as older versions
// stored it.
interface LocalShortcutFolder extends ShortcutFolderBase {
  folderId: string;
  folderRef?: undefined;
}

type ShortcutFolder = PortableShortcutFolder | LocalShortcutFolder;

type ShortcutItem = ShortcutLink | ShortcutFolder;

// A folder entry as a page shows it: opened by this device's bookmark ID,
// keeping its portable reference when it has one.
interface VisibleShortcutFolder extends ShortcutFolderBase {
  folderId: string;
  folderRef?: FolderReference;
}

type VisibleShortcutItem = ShortcutLink | VisibleShortcutFolder;

interface ShortcutGroup {
  id: string;
  title: string;
}

interface ShortcutNormalizeOptions {
  // The clock, for new ids.
  now?: number;
  maxShortcuts?: number;
  maxGroups?: number;
  // The page's host identity; lowercase without www. when absent.
  normalizeHost?: (hostname: string) => string;
  // Cleans titles before whitespace is collapsed.
  sanitizeDisplayText?: (text: unknown) => string;
}

export type {
  LocalShortcutFolder,
  PortableShortcutFolder,
  ShortcutFolder,
  ShortcutFolderBase,
  ShortcutGroup,
  ShortcutIconPlate,
  ShortcutIconSource,
  ShortcutItem,
  ShortcutLink,
  ShortcutNormalizeOptions,
  VisibleShortcutFolder,
  VisibleShortcutItem
};
