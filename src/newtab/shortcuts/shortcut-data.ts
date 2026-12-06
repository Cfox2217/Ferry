// The shortcut row as a view of one bookmarks folder: its children are the
// tiles, and every edit the page makes is a chrome.bookmarks change.
import {
  NEWTAB_SHORTCUT_LIST_SETTINGS,
  newtabShortcutIcons,
  newtabShortcutsLocalOverflow,
  shortcutFolderBindings,
  shortcutFolderId
} from '../../domain/settings/newtab-shortcuts';
import * as ShortcutNormalize from '../../domain/shortcuts/normalize';
import { isShortcutFolder } from '../../domain/shortcuts/normalize';
import type { StorageAreaLike } from '../../domain/storage-port';
import type { BookmarkItem } from '../bookmarks/bookmarks-store';
import type { BookmarksRuntime } from '../bookmarks/bookmarks-runtime';
import type { ProviderStorageRuntime } from '../../platform/settings-storage';
import type { SettingsStore } from '../../platform/settings-store';
import type { FolderBindingRuntime } from '../../platform/bookmark-folder-bindings';
import type { BookmarkMoveHistory } from '../bookmarks/bookmark-move-history';
import type { MoveHistoryLock } from '../bookmarks/move-history-lock';
import type { DragSessions } from '../drag-sessions';
import type { FormatMessage, ShowToast, Translate } from '../newtab-types';
import type { ShortcutFavicons } from './shortcut-favicons';
import type { ShortcutIconMap, ShortcutIconStore } from './shortcut-icon-store';
import type { ShortcutList } from './shortcut-list';
import type { PersistShortcutsOptions, ShortcutIconChange, ShortcutSite } from './shortcut-types';
import type {
  ShortcutFolder,
  ShortcutGroup,
  ShortcutItem,
  ShortcutLink,
  ShortcutNormalizeOptions,
  VisibleShortcutItem
} from '../../domain/shortcuts/types';
import { shortcutEvents } from './shortcut-events';

interface ShortcutDataDeps {
  settings: Pick<SettingsStore, 'get' | 'getStored' | 'include' | 'subscribe'>;
  storageArea: StorageAreaLike | null;
  providerStorageRuntime: Pick<ProviderStorageRuntime, 'getActiveAreaName'> | null;
  shortcutList: Pick<ShortcutList, 'icons' | 'items' | 'replaceIcons' | 'replaceItems'>;
  shortcutIconStore: Pick<ShortcutIconStore, 'readAll' | 'writeAll'>;
  shortcutFavicons: Pick<ShortcutFavicons, 'loadShortcutFavicons' | 'pruneShortcutFavicons'>;
  shortcutFolderRuntime: Pick<FolderBindingRuntime, 'ready' | 'flush' | 'getNode' | 'reconcile' | 'visibleItems'>;
  bookmarksRuntime: Pick<BookmarksRuntime, 'getFolderItems' | 'ensureReady' | 'create' | 'update' | 'move' | 'remove' | 'runControlledMutation' | 'subscribe'>;
  bookmarkMoveHistory: Pick<BookmarkMoveHistory, 'push'>;
  historyLock: Pick<MoveHistoryLock, 'busy' | 'hold' | 'release'>;
  dragSessions: Pick<DragSessions, 'shortcutDragging'>;
  normalizeHost: NonNullable<ShortcutNormalizeOptions['normalizeHost']>;
  sanitizeDisplayText(text: unknown): string;
  t: Translate;
  formatMessage: FormatMessage;
  showToast: ShowToast;
  onError?(error: unknown): void;
}

const DEFAULT_GROUP_ID = 'default';
const DEFAULT_GROUP: ShortcutGroup = Object.freeze({ id: DEFAULT_GROUP_ID, title: '' });

function toShortcutItem(item: BookmarkItem): ShortcutItem | null {
  if (item.type === 'folder') {
    const folder: ShortcutFolder = {
      id: item.id,
      groupId: DEFAULT_GROUP_ID,
      type: 'folder',
      title: item.title,
      folderId: item.id
    };
    return folder;
  }
  if (!item.url) return null;
  const link: ShortcutLink = {
    id: item.id,
    groupId: DEFAULT_GROUP_ID,
    title: item.title || item.host || item.url,
    url: item.url,
    host: item.host
  };
  return link;
}

function createShortcutData(deps: ShortcutDataDeps) {
  const {
    settings,
    shortcutList,
    bookmarksRuntime,
    showToast,
    historyLock,
    dragSessions
  } = deps;
  let loaded = false;
  let loadChain: Promise<ShortcutItem[]> = Promise.resolve([]);
  const errorListener = deps.onError || null;

  function report(error: unknown): void {
    if (errorListener) errorListener(error);
  }

  function getFolderId(): string {
    const stored = settings.getStored(shortcutFolderId);
    return String(stored || '1');
  }

  function getShortcutFolderId(shortcut: ShortcutItem | VisibleShortcutItem | null | undefined): string {
    if (!shortcut || !isShortcutFolder(shortcut)) return '';
    return String(shortcut.folderId || '');
  }

  function getShortcutById(shortcutId: unknown): ShortcutItem | null {
    const id = String(shortcutId || '');
    return shortcutList.items.find((item) => item.id === id) || null;
  }

  function getVisibleShortcuts(): VisibleShortcutItem[] {
    return shortcutList.items.flatMap((item): VisibleShortcutItem[] => {
      if (!isShortcutFolder(item)) return [item];
      const folderId = getShortcutFolderId(item);
      return folderId ? [{ ...item, folderId }] : [];
    });
  }

  function getShortcutTitle(shortcut: ShortcutItem | VisibleShortcutItem): string {
    if (shortcut.title) return shortcut.title;
    return isShortcutFolder(shortcut) ? '' : shortcut.host || shortcut.url;
  }

  function getShortcutIconDataUrl(_shortcutId: unknown): string {
    return '';
  }

  function getShortcutStoreOptions(): ShortcutNormalizeOptions {
    return {
      normalizeHost: deps.normalizeHost,
      sanitizeDisplayText: deps.sanitizeDisplayText,
      maxShortcuts: Number.POSITIVE_INFINITY
    };
  }

  function getShortcutGroups(): ShortcutGroup[] {
    return [DEFAULT_GROUP];
  }

  function isShortcutGroupLayoutActive(): boolean {
    return false;
  }

  function getLastShortcutGroupId(): string {
    return DEFAULT_GROUP_ID;
  }

  function getShortcutGroupDisplayTitle(_groupId: string): string {
    return '';
  }

  function showGroupLimitToast(): void {}

  function createShortcutLinkRecord(fields: Readonly<Record<string, unknown>>): ShortcutLink | null {
    const record = ShortcutNormalize.createShortcutRecord(fields, getShortcutStoreOptions());
    return record && !isShortcutFolder(record) ? record : null;
  }

  function load(): Promise<ShortcutItem[]> {
    return bookmarksRuntime.ensureReady(false).then(() => {
      const folderId = getFolderId();
      const items = bookmarksRuntime.getFolderItems(folderId)
        .map(toShortcutItem)
        .filter((item): item is ShortcutItem => Boolean(item));
      shortcutList.replaceItems(items);
      shortcutList.replaceIcons({});
      loaded = true;
      shortcutEvents.emit('changed', { animateLayout: false });
      return items;
    });
  }

  function loadVisibleShortcuts(): Promise<ShortcutItem[]> {
    loadChain = loadChain.catch(() => []).then(() => load());
    return loadChain.catch((error) => {
      report(error);
      return shortcutList.items;
    });
  }

  function refreshShortcutFolderReferences(): Promise<boolean> {
    if (historyLock.busy) return Promise.resolve(false);
    return loadVisibleShortcuts().then(() => true, (error) => {
      report(error);
      return false;
    });
  }

  function followStoredShortcutData(): void {
    const reload = () => {
      if (!loaded || dragSessions.shortcutDragging) return;
      void loadVisibleShortcuts();
    };
    settings.subscribe([shortcutFolderId, newtabShortcutIcons, newtabShortcutsLocalOverflow, shortcutFolderBindings, ...NEWTAB_SHORTCUT_LIST_SETTINGS], reload);
    bookmarksRuntime.subscribe(() => reload());
    void settings.include([shortcutFolderId]).then(() => {
      if (!loaded) void loadVisibleShortcuts();
    });
  }

  function sameLink(item: ShortcutItem, target: BookmarkItem): boolean {
    return !isShortcutFolder(item) && item.title === target.title && item.url === target.url;
  }

  function persistShortcuts(
    items: readonly ShortcutItem[],
    toastMessage?: string,
    _iconChange?: ShortcutIconChange | readonly ShortcutIconChange[],
    _options?: PersistShortcutsOptions
  ): Promise<boolean> {
    const folderId = getFolderId();
    return bookmarksRuntime.ensureReady(false).then(() => bookmarksRuntime.runControlledMutation(async () => {
      const current = bookmarksRuntime.getFolderItems(folderId);
      const currentById = new Map(current.map((item) => [item.id, item]));
      const desired = items.filter((item) => item && item.id);
      const desiredIds = new Set(desired.map((item) => item.id));
      for (const item of desired) {
        const existing = currentById.get(item.id);
        if (!existing) {
          if (!isShortcutFolder(item) && item.url) {
            await bookmarksRuntime.create({ parentId: folderId, title: item.title, url: item.url });
          }
          continue;
        }
        if (sameLink(item, existing)) continue;
        if (isShortcutFolder(item)) continue;
        await bookmarksRuntime.update(item.id, { title: item.title, url: item.url });
      }
      let index = 0;
      for (const item of desired) {
        if (!currentById.has(item.id)) continue;
        await bookmarksRuntime.move(item.id, { parentId: folderId, index });
        index += 1;
      }
      for (const item of current) {
        if (!desiredIds.has(item.id)) {
          await bookmarksRuntime.remove(item.id, { recursive: item.type === 'folder' });
        }
      }
    })).then(() => {
      if (toastMessage) showToast(toastMessage, false);
      return loadVisibleShortcuts().then(() => true);
    }).catch((error) => {
      report(error);
      return false;
    });
  }

  function createShortcutGroup(_title: string): Promise<boolean> {
    return Promise.resolve(false);
  }

  function renameShortcutGroup(_groupId: string, _title: string): Promise<boolean> {
    return Promise.resolve(false);
  }

  function moveShortcutGroup(_groupId: string, _offset: number): Promise<boolean> {
    return Promise.resolve(false);
  }

  function moveShortcutGroupToIndex(_groupId: string, _targetIndex: number): Promise<boolean> {
    return Promise.resolve(false);
  }

  function deleteShortcutGroup(_groupId: string, _keepSites: boolean): Promise<boolean> {
    return Promise.resolve(false);
  }

  function applyShortcutGroupDeleteRecord(_record: unknown, _isUndo: boolean): Promise<boolean> {
    return Promise.resolve(false);
  }

  function hasShortcutForSite(site: ShortcutSite): boolean {
    const url = String((site && site.url) || '');
    return Boolean(url) && shortcutList.items.some((item) => !isShortcutFolder(item) && item.url === url);
  }

  function addSiteToShortcuts(site: ShortcutSite): Promise<boolean> {
    if (!site || !site.url || hasShortcutForSite(site)) return Promise.resolve(false);
    return bookmarksRuntime.ensureReady(false).then(() => bookmarksRuntime.runControlledMutation(() => (
      bookmarksRuntime.create({ parentId: getFolderId(), title: site.title || site.url, url: site.url })
    ))).then(() => loadVisibleShortcuts()).then(() => true, (error) => {
      report(error);
      return false;
    });
  }

  function removeShortcutById(shortcutId: string): Promise<boolean> {
    const item = getShortcutById(shortcutId);
    if (!item) return Promise.resolve(false);
    return bookmarksRuntime.runControlledMutation(() => (
      bookmarksRuntime.remove(item.id, { recursive: isShortcutFolder(item) })
    )).then(() => loadVisibleShortcuts()).then(() => true, (error) => {
      report(error);
      return false;
    });
  }

  function isWebDavBackingUpShortcuts(): Promise<boolean> {
    // Row edits move the bookmarks themselves, never copy them.
    return Promise.resolve(true);
  }

  return {
    getShortcutById,
    getShortcutFolderId,
    getVisibleShortcuts,
    getShortcutTitle,
    getShortcutIconDataUrl,
    getShortcutStoreOptions,
    refreshShortcutFolderReferences,
    followStoredShortcutData,
    loadVisibleShortcuts,
    persistShortcuts,
    isWebDavBackingUpShortcuts,
    getShortcutGroups,
    isShortcutGroupLayoutActive,
    getLastShortcutGroupId,
    getShortcutGroupDisplayTitle,
    showGroupLimitToast,
    createShortcutLinkRecord,
    createShortcutGroup,
    renameShortcutGroup,
    moveShortcutGroup,
    moveShortcutGroupToIndex,
    deleteShortcutGroup,
    applyShortcutGroupDeleteRecord,
    hasShortcutForSite,
    addSiteToShortcuts,
    removeShortcutById
  };
}

type ShortcutData = ReturnType<typeof createShortcutData>;

function getShortcutIconMap(): ShortcutIconMap {
  return {};
}

export { createShortcutData, getShortcutIconMap };
export type { ShortcutData, ShortcutDataDeps };
