// Bookmarks and shortcuts trading places: a bookmark dropped on the
// shortcuts (moved, or copied while the bookmark stays), and two website
// shortcuts stacked into a new bookmark folder. Each step writes its
// destination before it removes its source, rolls back what it wrote when
// a later step fails, and goes on the move history to undo.
import type { BookmarkLayoutAnimation } from '../dom/bookmark-layout-animation';
import type { FolderBindingRuntime } from '../../platform/bookmark-folder-bindings';
import type { FormatMessage, ShowToast, Translate } from '../newtab-types';
import type { PersistShortcuts, ShortcutIconChange } from '../shortcuts/shortcut-types';
import type {
  BookmarkMoveHistory,
  ShortcutDeleteRecord,
  ShortcutStackRecord,
  TransferRecord
} from './bookmark-move-history';
import type { BookmarkNode } from './bookmarks-store';
import type { BookmarksRuntime } from './bookmarks-runtime';
import type { FolderItemIcon, FolderItemIconMap } from './folder-item-icons';
import { isShortcutFolder } from '../../domain/shortcuts/normalize';
import type { ShortcutFolder, ShortcutGroup, ShortcutItem } from '../../domain/shortcuts/types';
import * as ShortcutNormalize from '../../domain/shortcuts/normalize';
import * as NEWTAB_CROSS_SURFACE_DRAG from '../cross-surface-drag';
import * as NEWTAB_BOOKMARK_MOVE_HISTORY from './bookmark-move-history';
import * as FOLDER_REFERENCES from '../../domain/bookmark-folder-reference';
import { DEFAULT_MAX_SHORTCUTS } from '../../domain/shortcuts/constants';
import type { ShortcutList } from '../shortcuts/shortcut-list';
import type { BookmarkSectionParts } from './bookmark-section-parts';
import type { MoveHistoryLock } from './move-history-lock';
import { bookmarkSectionEvents } from './bookmark-section-events';


interface BookmarkShortcutTransferDeps {
  bookmarksRuntime: BookmarksRuntime;
  getShortcutStoreOptions(): Parameters<typeof ShortcutNormalize.createShortcutRecord>[1];
  // The local bookmark folder a folder shortcut shows.
  getShortcutFolderId(shortcut: ShortcutItem): string;
  // The bookmark folder the shortcut row shows.
  getShortcutRowFolderId(): string;
  getShortcutGroups?(): ShortcutGroup[];
  bookmarkMoveHistory: BookmarkMoveHistory;
  shortcutFolderRuntime: Pick<FolderBindingRuntime, 'bind' | 'flush'>;
  getFolderItemIcon?(bookmarkId: string): FolderItemIcon | null;
  updateFolderItemIcons(changes: Readonly<Record<string, FolderItemIcon | null>>): Promise<FolderItemIconMap>;
  persistShortcuts: PersistShortcuts;
  refreshShortcutFolderReferences(): Promise<unknown>;
  isWebDavBackingUpShortcuts?(): Promise<boolean>;
  // Notes where the bookmark cards are, so the next render slides them; and
  // forgets that note when the change failed.
  layoutAnimation: Pick<BookmarkLayoutAnimation, 'queue' | 'drop'>;
  showToast: ShowToast;
  t: Translate;
  formatMessage: FormatMessage;
  shortcutList: Pick<ShortcutList, 'icons' | 'items'>;
  bookmarkParts: Pick<BookmarkSectionParts, 'cascade'>;
  historyLock: Pick<MoveHistoryLock, 'busy' | 'hold' | 'release'>;
}

// Where a bookmark joins the shortcuts as `record`.
interface ShortcutDropPlan {
  record: ShortcutItem | null;
  index: number;
  groupId: string;
}

function createBookmarkShortcutTransfer(deps: BookmarkShortcutTransferDeps) {
  const {
    historyLock,
    bookmarkParts,
    shortcutList,
    bookmarksRuntime,
    getShortcutStoreOptions,
    getShortcutFolderId,
    getShortcutRowFolderId,
    getShortcutGroups,
    bookmarkMoveHistory,
    shortcutFolderRuntime,
    updateFolderItemIcons,
    persistShortcuts,
    refreshShortcutFolderReferences,
    layoutAnimation,
    showToast,
    t,
    formatMessage
  } = deps;


  function hasShortcutForBookmarkFolder(bookmarkId: unknown): boolean {
    const id = String(bookmarkId || '');
    return Boolean(id) && shortcutList.items.some((item) => (
      item && isShortcutFolder(item) && String(getShortcutFolderId(item)) === id
    ));
  }

  // "Add to shortcuts" from a bookmark folder's context menu: the same
  // folder shortcut a drop makes, at the end of the last group. The folder
  // stays where it is and the step can be undone like a drop.
  function addBookmarkFolderToShortcuts(bookmarkId: unknown): Promise<boolean> {
    const node = bookmarksRuntime.getNode(String(bookmarkId || ''));
    if (!node || node.url || hasShortcutForBookmarkFolder(node.id)) {
      return Promise.resolve(false);
    }
    const record = ShortcutNormalize.createShortcutRecord(
      { type: 'folder', folderId: node.id, title: node.title },
      getShortcutStoreOptions()
    );
    if (!record) {
      return Promise.resolve(false);
    }
    if (shortcutList.items.length >= DEFAULT_MAX_SHORTCUTS) {
      showToast(formatMessage(
        'newtab_shortcuts_limit_reached',
        'You can add up to {count} shortcuts.',
        { count: DEFAULT_MAX_SHORTCUTS }
      ), true);
      return Promise.resolve(false);
    }
    const groups = typeof getShortcutGroups === 'function' ? getShortcutGroups() : [];
    const lastGroup = groups.length ? groups[groups.length - 1] : null;
    return moveBookmarkToShortcuts({ bookmarkId: node.id }, {
      record,
      index: shortcutList.items.length,
      groupId: lastGroup ? lastGroup.id : ''
    });
  }

  // A website bookmark moves into the shortcuts only while WebDAV backs
  // them up. Otherwise the drop adds a copy marked as coming from the
  // bookmarks and the bookmark stays, like a folder always does. A site
  // taken out of a shortcut folder always moves: it was already one of the
  // shortcuts, so leaving it in the folder would show it twice.
  // A bookmark dropped on the shortcut row moves into the row's folder (or
  // into a folder tile's folder); every shortcut tile is a bookmark now.
  function moveBookmarkToShortcuts(state: { bookmarkId: string }, target: ShortcutDropPlan): Promise<boolean> {
    const node = bookmarksRuntime.getNode(state.bookmarkId);
    if (!node || historyLock.busy) return Promise.resolve(false);
    const destinationFolderId = target.record && isShortcutFolder(target.record)
      ? getShortcutFolderId(target.record)
      : getShortcutRowFolderId();
    if (!destinationFolderId) return Promise.resolve(false);
    historyLock.hold();
    layoutAnimation.queue(state.bookmarkId);
    return bookmarksRuntime.runControlledMutation(() => bookmarksRuntime.move(node.id, {
      parentId: destinationFolderId,
      index: target.index
    })).then(() => refreshShortcutFolderReferences()).then(() => true).catch((error) => {
      console.warn('[Lumno] Failed to move bookmark into the shortcut folder', error);
      showToast(t('bookmarks_move_failed', 'Could not move bookmark'), true);
      return false;
    }).finally(() => {
      historyLock.release();
    });
  }

  // Moves a site between a bookmark and a shortcut, or back on undo: the
  // destination is saved first, and the source goes only once it holds.
  async function applyBookmarkShortcutTransfer(record: TransferRecord, isUndo: boolean): Promise<boolean> {
    const from = isUndo ? record.to : record.from;
    const to = isUndo ? record.from : record.to;
    const sourceShortcut = isUndo ? record.afterShortcut : record.beforeShortcut;
    const destinationShortcut = isUndo ? record.beforeShortcut : record.afterShortcut;
    const planShortcuts = (
      source: ShortcutDeleteRecord | null,
      destination: ShortcutDeleteRecord | null
    ): ShortcutItem[] | null => NEWTAB_CROSS_SURFACE_DRAG.planTransferShortcuts({
      shortcuts: shortcutList.items, source, destination, maxShortcuts: DEFAULT_MAX_SHORTCUTS
    });
    const persistShortcutState = async (items: ShortcutItem[], destination: ShortcutDeleteRecord | null): Promise<boolean> => {
      if (destination && isShortcutFolder(destination.snapshot)) {
        shortcutFolderRuntime.bind(destination.snapshot.id, record.bookmarkId);
        await shortcutFolderRuntime.flush();
      }
      const iconChange: ShortcutIconChange | undefined = destination && destination.iconDataUrl
        ? { shortcutId: destination.snapshot.id, action: 'replace', dataUrl: destination.iconDataUrl }
        : undefined;
      return persistShortcuts(items, '', iconChange, {
        syncOverflowShortcutId: destination ? destination.snapshot.id : undefined,
        animateLayout: true
      });
    };
    const rollbackState: { run: (() => Promise<unknown>) | null } = { run: null };
    let shortcutsSaved = false;
    const keepCascadeOpen = Boolean(bookmarkParts.cascade && bookmarkParts.cascade.isOpen());
    try {
      if (!planShortcuts(sourceShortcut, destinationShortcut)) {
        throw new Error('Shortcut transfer conflicts with the current shortcuts.');
      }
      return await bookmarksRuntime.runControlledMutation(async () => {
        await bookmarksRuntime.ensureReady(false);
        const bookmarkId = bookmarkMoveHistory.resolveBookmarkId(record.bookmarkId || record.runtime.currentBookmarkId);
        const node = from ? bookmarksRuntime.getNode(bookmarkId) : null;
        if (from && (!node || Boolean(node.url) !== Boolean(record.snapshot.url))) {
          throw new Error('The transferred bookmark is unavailable.');
        }
        let movedNode: BookmarkNode | null = node;
        if (to && !from) {
          const createdNode = await bookmarksRuntime.create({
            parentId: to.parentId, index: to.index,
            title: record.snapshot.title, url: record.snapshot.url
          });
          if (!createdNode || !createdNode.id) throw new Error('The restored bookmark id is unavailable.');
          movedNode = createdNode;
          rollbackState.run = () => bookmarksRuntime.remove(createdNode.id);
        } else if (to && from && node && (from.parentId !== to.parentId || from.index !== to.index)) {
          const originalLocation = { parentId: String(node.parentId), index: Number(node.index) || 0 };
          const relocatedNode = await bookmarksRuntime.move(bookmarkId, {
            parentId: to.parentId,
            index: NEWTAB_BOOKMARK_MOVE_HISTORY.getMoveApiDestinationIndex({
              sourceParentId: node.parentId, sourceIndex: node.index,
              targetParentId: to.parentId, targetIndex: to.index
            })
          });
          movedNode = relocatedNode;
          rollbackState.run = () => bookmarksRuntime.move(bookmarkId, {
            parentId: originalLocation.parentId,
            index: NEWTAB_BOOKMARK_MOVE_HISTORY.getMoveApiDestinationIndex({
              sourceParentId: relocatedNode.parentId, sourceIndex: relocatedNode.index,
              targetParentId: originalLocation.parentId, targetIndex: originalLocation.index
            })
          });
        }
        const nextShortcuts = planShortcuts(sourceShortcut, destinationShortcut);
        if (!nextShortcuts) throw new Error('Shortcuts changed during the transfer.');
        // A bookmark-only transfer leaves the shortcuts alone.
        if ((sourceShortcut || destinationShortcut) &&
            !await persistShortcutState(nextShortcuts, destinationShortcut)) {
          const rollback = rollbackState.run;
          rollbackState.run = null;
          if (rollback) await rollback();
          return false;
        }
        shortcutsSaved = Boolean(sourceShortcut || destinationShortcut);
        // The source goes only once the destination is known to hold the
        // site: a save can succeed yet keep a different list (a quota, a
        // duplicate the store folds away), and then removing the bookmark
        // would lose the site on both sides.
        if (!to && destinationShortcut &&
            !shortcutList.items.some((item) => item && item.id === destinationShortcut.snapshot.id)) {
          throw new Error('The shortcuts did not keep the transferred site.');
        }
        // Save the destination before removing the source. Folder aliases keep
        // the original tree, including every nested bookmark id.
        if (!to) {
          await bookmarksRuntime.remove(bookmarkId);
          if (record.snapshot.url) await updateFolderItemIcons({ [bookmarkId]: null }).catch(() => {});
        }
        if (to && !from && movedNode) {
          const restoredId = movedNode.id;
          await bookmarksRuntime.ensureReady(true);
          // A shortcut that left for the bookmarks comes back if its
          // bookmark is not there after all.
          if (sourceShortcut && !bookmarksRuntime.getNode(restoredId)) {
            throw new Error('The bookmarks did not keep the transferred site.');
          }
          if (record.itemIcon) await updateFolderItemIcons({ [restoredId]: record.itemIcon }).catch(() => {});
        }
        if (movedNode && to) {
          bookmarkMoveHistory.remapBookmarkId(record.bookmarkId, movedNode.id);
          record.runtime.currentBookmarkId = String(movedNode.id);
          record.runtime.location = { parentId: String(movedNode.parentId), index: Number(movedNode.index) || 0 };
        }
        return true;
      });
    } catch (error) {
      // Keep failures out of history and restore any completed destination write.
      try {
        const rollback = rollbackState.run;
        await bookmarksRuntime.runControlledMutation(async () => {
          if (rollback) await rollback();
          if (shortcutsSaved) {
            const originalShortcuts = planShortcuts(destinationShortcut, sourceShortcut);
            if (!originalShortcuts || !await persistShortcutState(originalShortcuts, sourceShortcut)) {
              throw new Error('Could not roll back shortcut transfer.');
            }
          }
        });
      } catch (rollbackError) {
        console.warn('[Lumno] Failed to roll back bookmark shortcut transfer', rollbackError);
      }
      layoutAnimation.drop();
      console.warn('[Lumno] Failed to transfer bookmark and shortcut', error);
      showToast(t('bookmarks_move_failed', 'Could not move bookmark'), true);
      return false;
    } finally {
      bookmarkSectionEvents.emit('changed', { keepCascadeOpen: keepCascadeOpen });
    }
  }

  // Shortcut folders are bookmark folders, so stacking two website shortcuts
  // creates one holding both sites and shows it where the stack target was.
  async function applyShortcutStack(record: ShortcutStackRecord, isUndo: boolean): Promise<boolean> {
    const keepCascadeOpen = Boolean(bookmarkParts.cascade && bookmarkParts.cascade.isOpen());
    const planShortcuts = (folderSnapshot: ShortcutFolder): ShortcutItem[] | null => NEWTAB_CROSS_SURFACE_DRAG.planShortcutStack({
      shortcuts: shortcutList.items,
      sources: record.sources,
      folder: { snapshot: folderSnapshot, index: record.folderShortcut.index, groupId: record.folderShortcut.groupId },
      undo: isUndo,
      maxShortcuts: DEFAULT_MAX_SHORTCUTS
    });
    const folderShortcutId = record.folderShortcut.id;
    // Only the folder entry's id decides whether the stack still fits; its
    // bookmark folder is not known until it is created.
    const folderStandIn: ShortcutFolder = {
      id: folderShortcutId,
      type: 'folder',
      title: record.runtime.title || record.snapshot.title,
      folderId: ''
    };
    const rollbackState: { run: (() => Promise<unknown>) | null } = { run: null };
    try {
      if (!planShortcuts(folderStandIn)) {
        throw new Error('Shortcut stack conflicts with the current shortcuts.');
      }
      return await bookmarksRuntime.runControlledMutation(async () => {
        await bookmarksRuntime.ensureReady(false);
        if (isUndo) {
          const folderId = bookmarkMoveHistory.resolveBookmarkId(record.bookmarkId);
          const node = bookmarksRuntime.getNode(folderId);
          if (!node || !NEWTAB_BOOKMARK_MOVE_HISTORY.isShortcutStackFolderIntact(node, record.snapshot)) {
            throw new Error('The stacked folder has changed.');
          }
          const nextShortcuts = planShortcuts(folderStandIn);
          const iconChanges = record.sources.filter((source) => source.iconDataUrl).map((source): ShortcutIconChange => ({
            shortcutId: source.snapshot.id, action: 'replace', dataUrl: source.iconDataUrl
          }));
          const previousShortcuts = shortcutList.items;
          if (!nextShortcuts || !await persistShortcuts(nextShortcuts, '', iconChanges, { animateLayout: true })) return false;
          try {
            await bookmarksRuntime.remove(folderId, { recursive: true });
          } catch (error) {
            await persistShortcuts(previousShortcuts, '');
            throw error;
          }
          await updateFolderItemIcons(Object.fromEntries((node.children || []).map((child) => [child.id, null])))
            .catch(() => {});
          // Redo recreates the folder where, and under the name, it was left.
          record.runtime.location = { parentId: String(node.parentId), index: Number(node.index) || 0 };
          record.runtime.title = String(node.title || '');
          record.runtime.currentBookmarkId = '';
          return true;
        }
        // New folders go to the end of the bookmarks bar shown on this page.
        const location = record.runtime.location;
        const parent = location ? bookmarksRuntime.getNode(location.parentId) : null;
        const children = parent && !parent.url && Array.isArray(parent.children) ? parent.children : null;
        const title = record.runtime.title || record.snapshot.title;
        const folderNode = await bookmarksRuntime.create({
          parentId: parent && children ? String(parent.id) : bookmarksRuntime.getRootFolderId(),
          ...(location && children ? { index: Math.min(location.index, children.length) } : {}),
          title
        });
        const folderId = String(folderNode && folderNode.id || '');
        if (!folderId) throw new Error('The stacked folder id is unavailable.');
        rollbackState.run = () => bookmarksRuntime.remove(folderId, { recursive: true });
        const itemIcons: Record<string, FolderItemIcon> = {};
        for (let index = 0; index < record.snapshot.children.length; index += 1) {
          const child = record.snapshot.children[index];
          const childNode = await bookmarksRuntime.create({ parentId: folderId, index, title: child.title, url: child.url });
          const itemIcon = record.itemIcons[index];
          if (childNode && childNode.id && itemIcon) itemIcons[childNode.id] = itemIcon;
        }
        await bookmarksRuntime.ensureReady(true);
        const folderRef = FOLDER_REFERENCES.describe(folderId, bookmarksRuntime.getNodeMap());
        if (!folderRef) throw new Error('The stacked folder cannot be referenced.');
        const nextShortcuts = planShortcuts({
          id: folderShortcutId, type: 'folder', folderRef, title
        });
        if (!nextShortcuts) throw new Error('Shortcuts changed while stacking.');
        shortcutFolderRuntime.bind(folderShortcutId, folderId);
        await shortcutFolderRuntime.flush();
        if (!await persistShortcuts(nextShortcuts, '', undefined, {
          syncOverflowShortcutId: folderShortcutId,
          animateLayout: true
        })) {
          const rollback = rollbackState.run;
          rollbackState.run = null;
          if (rollback) await rollback();
          return false;
        }
        rollbackState.run = null;
        await updateFolderItemIcons(itemIcons).catch(() => {});
        if (record.bookmarkId) bookmarkMoveHistory.remapBookmarkId(record.bookmarkId, folderId);
        record.runtime.currentBookmarkId = folderId;
        return true;
      });
    } catch (error) {
      const rollback = rollbackState.run;
      if (rollback) {
        try {
          await bookmarksRuntime.runControlledMutation(rollback);
        } catch (rollbackError) {
          console.warn('[Lumno] Failed to roll back shortcut stack', rollbackError);
        }
      }
      layoutAnimation.drop();
      console.warn('[Lumno] Failed to stack shortcuts', error);
      showToast(isUndo
        ? t('toast_error', 'Operation failed. Please try again.')
        : t('newtab_shortcuts_stack_failed', 'Could not create the folder'), true);
      return false;
    } finally {
      bookmarkSectionEvents.emit('changed', { keepCascadeOpen: keepCascadeOpen });
    }
  }

  return {
    hasShortcutForBookmarkFolder,
    addBookmarkFolderToShortcuts,
    moveBookmarkToShortcuts,
    applyBookmarkShortcutTransfer,
    applyShortcutStack
  };
}

type BookmarkShortcutTransfer = ReturnType<typeof createBookmarkShortcutTransfer>;

export { createBookmarkShortcutTransfer };
export type { BookmarkShortcutTransfer, ShortcutDropPlan };
