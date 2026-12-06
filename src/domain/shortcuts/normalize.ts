// Reading shortcuts and folders from any stored shape.
import * as references from '../bookmark-folder-reference';
import { BROWSER_INTERNAL_PROTOCOLS, DEFAULT_MAX_SHORTCUTS, ICON_PLATE_COLOR_PATTERN, ICON_PLATE_MODES, ICON_SOURCES, ID_PATTERN, SCHEME_PATTERN } from './constants';
import type { PortableShortcutFolder, ShortcutFolder, ShortcutIconPlate, ShortcutIconSource, ShortcutItem, ShortcutNormalizeOptions, VisibleShortcutItem } from './types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object';
}

function isUnknownArray(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

// Type guards rather than property checks narrow the item unions, so the
// narrowing also holds where strictNullChecks is off.
function isShortcutFolder<T extends ShortcutItem | VisibleShortcutItem>(item: T): item is Extract<T, { type: 'folder' }> {
  return item.type === 'folder';
}

// A link's page; '' for a folder, which has none of its own.
function getShortcutUrl(item: ShortcutItem | VisibleShortcutItem): string {
  return isShortcutFolder(item) ? '' : item.url;
}

function isPortableFolder(item: ShortcutFolder): item is PortableShortcutFolder {
  return Boolean(item.folderRef);
}

function isIconSource(value: unknown): value is ShortcutIconSource {
  return typeof value === 'string' && ICON_SOURCES.has(value);
}

function isIconPlate(value: unknown): value is ShortcutIconPlate {
  return typeof value === 'string' && ICON_PLATE_MODES.has(value);
}

function defaultNormalizeHost(hostname: string): string {
  return String(hostname || '').trim().toLowerCase().replace(/^www\./i, '');
}

function sanitizeDisplayText(text: unknown, options: ShortcutNormalizeOptions): string {
  const value = typeof options.sanitizeDisplayText === 'function'
    ? options.sanitizeDisplayText(text)
    : text;
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function getMaxShortcuts(options: ShortcutNormalizeOptions): number {
  const raw = Number(options.maxShortcuts);
  return Number.isFinite(raw) ? Math.max(0, Math.floor(raw)) : DEFAULT_MAX_SHORTCUTS;
}

function normalizeShortcutUrl(value: unknown): string {
  const raw = String(value || '').trim();
  if (!raw) {
    return '';
  }
  const candidate = SCHEME_PATTERN.test(raw) ? raw : `https://${raw}`;
  try {
    const parsed = new URL(candidate);
    const isBrowserInternal = BROWSER_INTERNAL_PROTOCOLS.has(parsed.protocol);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:' && !isBrowserInternal) {
      return '';
    }
    if (!parsed.hostname) {
      return '';
    }
    if (isBrowserInternal) {
      if (parsed.username || parsed.password || parsed.port) {
        return '';
      }
      parsed.hostname = parsed.hostname.toLowerCase();
      parsed.pathname = parsed.pathname || '/';
    }
    return parsed.toString();
  } catch (_error) {
    return '';
  }
}

function normalizeId(value: unknown): string {
  const id = String(value || '').trim();
  return ID_PATTERN.test(id) ? id : '';
}

function normalizeIconPlate(source: Record<string, unknown>): { iconPlate?: ShortcutIconPlate; iconPlateColor?: string } {
  const mode = isIconPlate(source.iconPlate) ? source.iconPlate : '';
  const color = typeof source.iconPlateColor === 'string' ? source.iconPlateColor.trim().toUpperCase() : '';
  return {
    ...(mode ? { iconPlate: mode } : {}),
    ...(mode !== 'off' && ICON_PLATE_COLOR_PATTERN.test(color) ? { iconPlateColor: color } : {})
  };
}

// A folder shortcut: a bookmark folder by reference, or by its id.
function normalizeFolderShortcut(
  source: Record<string, unknown>,
  group: { groupId?: string },
  title: string,
  opts: ShortcutNormalizeOptions
): ShortcutItem | null {
  const folderRef = references.normalizeReference(source.folderRef);
  const folderId = String(source.folderId || '').trim();
  if (!folderRef && (!folderId || folderId === '0')) {
    return null;
  }
  const id = sanitizeDisplayText(source.id || '', opts);
  if (folderRef) {
    return id ? { id, ...group, type: 'folder', folderRef, title } : null;
  }
  return { id: id || `shortcut-folder-${folderId}`, ...group, type: 'folder', folderId, title };
}

function readShortcutHost(url: string, opts: ShortcutNormalizeOptions): string {
  const normalizeHost = typeof opts.normalizeHost === 'function' ? opts.normalizeHost : defaultNormalizeHost;
  try {
    return normalizeHost(new URL(url).hostname);
  } catch (_error) {
    return '';
  }
}

function normalizeShortcutItem(item: unknown, options?: ShortcutNormalizeOptions | null): ShortcutItem | null {
  const opts = options && typeof options === 'object' ? options : {};
  const source = isRecord(item) ? item : {};
  const groupId = normalizeId(source.groupId);
  const group = groupId ? { groupId } : {};
  const title = sanitizeDisplayText(source.title || source.name || '', opts);
  if (source.type === 'folder') {
    return normalizeFolderShortcut(source, group, title, opts);
  }
  const url = normalizeShortcutUrl(source.url);
  if (!url) {
    return null;
  }
  const host = readShortcutHost(url, opts);
  const id = sanitizeDisplayText(source.id || '', opts) || `s${host}`;
  return {
    id,
    ...group,
    title: title || host || url,
    url,
    host,
    ...(isIconSource(source.iconSource) ? { iconSource: source.iconSource } : {}),
    ...normalizeIconPlate(source),
    ...(source.fromBookmark === true ? { fromBookmark: true } : {})
  };
}

function createShortcutRecord(input: unknown, options?: ShortcutNormalizeOptions | null): ShortcutItem | null {
  const opts = options && typeof options === 'object' ? options : {};
  const source = isRecord(input) ? input : {};
  return normalizeShortcutItem({
    ...source,
    ...(source.type === 'folder' && references.normalizeReference(source.folderRef) && !source.id
      ? { id: references.createEntryId() } : {})
  }, opts);
}

function normalizeShortcuts(items: unknown, options?: ShortcutNormalizeOptions | null): ShortcutItem[] {
  const opts = options && typeof options === 'object' ? options : {};
  const maxShortcuts = getMaxShortcuts(opts);
  if (!isUnknownArray(items) || maxShortcuts <= 0) {
    return [];
  }
  const normalized: ShortcutItem[] = [];
  const seenUrls = new Set<string>();
  const seenIds = new Set<string>();
  for (let i = 0; i < items.length; i += 1) {
    const item = normalizeShortcutItem(items[i], opts);
    if (!item) {
      continue;
    }
    const identity = isShortcutFolder(item)
      ? (isPortableFolder(item) ? `folder-entry:${item.id}` : `folder:${item.folderId}`) : item.url;
    if (seenUrls.has(identity) || seenIds.has(item.id)) {
      continue;
    }
    seenUrls.add(identity);
    seenIds.add(item.id);
    normalized.push(item);
    if (normalized.length >= maxShortcuts) {
      break;
    }
  }
  return normalized;
}

export {
  createShortcutRecord,
  defaultNormalizeHost,
  getShortcutUrl,
  isIconPlate,
  isIconSource,
  isPortableFolder,
  isRecord,
  isShortcutFolder,
  isUnknownArray,
  normalizeFolderShortcut,
  normalizeIconPlate,
  normalizeId,
  normalizeShortcutItem,
  normalizeShortcutUrl,
  normalizeShortcuts,
  readShortcutHost,
  sanitizeDisplayText
};
