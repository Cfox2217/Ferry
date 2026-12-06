// The shortcut dialog: loaded on first use, it adds a site to the shortcut
// row and edits the bookmarks and folders in it (name and URL; a folder
// rename).
import { DEFAULT_MAX_SHORTCUTS } from '../../domain/shortcuts/constants';
import { shortcutFolderId } from '../../domain/settings/newtab-shortcuts';
import type { SettingsStore } from '../../platform/settings-store';
import type { SurfaceLocale } from '../../shared/i18n/surface-locale';
import { bookmarkSectionEvents } from '../bookmarks/bookmark-section-events';
import type { BookmarkSectionParts } from '../bookmarks/bookmark-section-parts';
import type { BookmarksRuntime } from '../bookmarks/bookmarks-runtime';
import { SHORTCUT_DIALOG_ITEM_FOLDER } from '../menu-values';
import type { FormatMessage, ShowToast, Translate } from '../newtab-types';
import type {
  ShortcutDialogCloseOptions,
  ShortcutDialogController,
  ShortcutDialogOpenOptions
} from '../react/shortcut-dialog';
import { createShortcutDialog } from '../react/shortcut-dialog-lazy';
import type { ShortcutList } from './shortcut-list';

// The tooltip binding the page's dialog tooltips use.
interface BindDialogTooltip {
  (
    target: HTMLElement,
    getText: () => string,
    options: { placement: string; maxWidth: number }
  ): unknown;
}

interface ShortcutDialogActionsDeps {
  settings: Pick<SettingsStore, 'get' | 'include' | 'set'>;
  locale: Pick<SurfaceLocale, 'store'>;
  t: Translate;
  formatMessage: FormatMessage;
  showToast: ShowToast;
  hideShortcutTooltip(): void;
  bindShortcutDialogTooltip: BindDialogTooltip;
  hideShortcutDialogTooltip(): void;
  shortcutList: Pick<ShortcutList, 'items'>;
  bookmarksRuntime: Pick<BookmarksRuntime, 'runControlledMutation' | 'update' | 'create' | 'ensureReady'>;
  bookmarkParts: Pick<BookmarkSectionParts, 'cascade'>;
}

// What the dialog submitted for a bookmark or folder in the shortcut row.
interface BookmarkDialogSubmission {
  itemType: string;
  mode: 'add' | 'edit';
  itemId: string;
}

function createShortcutDialogActions(deps: ShortcutDialogActionsDeps) {
  const {
    settings,
    locale,
    t,
    formatMessage,
    showToast,
    hideShortcutTooltip,
    bindShortcutDialogTooltip,
    hideShortcutDialogTooltip,
    shortcutList,
    bookmarksRuntime,
    bookmarkParts
  } = deps;

  // The bookmark folder the shortcut row shows.
  function getShortcutRowFolderId(): string {
    void settings.include([shortcutFolderId]);
    return String(settings.get(shortcutFolderId) || '1');
  }

  // The dialog shows its copy in the page's language.
  locale.store.subscribe(() => {
    if (shortcutDialogController) {
      shortcutDialogController.updateLanguage();
    }
  });

  // The shortcut dialog, loaded on first use.
  let shortcutDialogController: ShortcutDialogController | null = null;
  let shortcutDialogLoadPromise: Promise<void> | null = null;
  let shortcutDialogOpenRevision = 0;

  function setShortcutError(message: string): void {
    if (shortcutDialogController) {
      shortcutDialogController.setError(message);
    }
  }

  function closeShortcutDialog(options?: ShortcutDialogCloseOptions): void {
    shortcutDialogOpenRevision += 1;
    if (shortcutDialogController) {
      shortcutDialogController.close({
        ...(options || {}),
        force: true
      });
    }
  }

  async function openShortcutDialog(options: ShortcutDialogOpenOptions): Promise<void> {
    const revision = ++shortcutDialogOpenRevision;
    try {
      if (!shortcutDialogController) {
        if (!shortcutDialogLoadPromise) {
          shortcutDialogLoadPromise = createShortcutDialogComponent().then((controller) => {
            if (!controller) throw new Error('Shortcut dialog unavailable');
            shortcutDialogController = controller;
            controller.mount(document.body);
          }).finally(() => { shortcutDialogLoadPromise = null; });
        }
        await shortcutDialogLoadPromise;
      }
      if (revision === shortcutDialogOpenRevision && shortcutDialogController) {
        shortcutDialogController.open(options);
      }
    } catch (error) {
      console.warn('[Lumno] Failed to load shortcut dialog', error);
      if (revision === shortcutDialogOpenRevision) showToast(t('toast_error', 'Operation failed. Please try again.'), true);
    }
  }

  // The add tile: a new site joins the shortcut row's folder as a bookmark.
  function openShortcutAddDialog(sourceElement: HTMLElement | null): void {
    hideShortcutTooltip();
    void openShortcutDialog({ sourceElement });
  }

  // Adds a website bookmark to the shortcut row's folder.
  function saveAddedBookmarkFromDialog(title: string, url: string): Promise<boolean> {
    const nextUrl = String(url || '').trim();
    if (!nextUrl) {
      setShortcutError(t('newtab_shortcuts_invalid_url', 'Enter a valid http, https, or browser internal URL.'));
      return Promise.resolve(false);
    }
    if (shortcutList.items.length >= DEFAULT_MAX_SHORTCUTS) {
      setShortcutError(formatMessage(
        'newtab_shortcuts_limit_reached',
        'You can add up to {count} shortcuts.',
        { count: DEFAULT_MAX_SHORTCUTS }
      ));
      return Promise.resolve(false);
    }
    const parentFolderId = getShortcutRowFolderId();
    const keepCascadeOpen = Boolean(bookmarkParts.cascade && bookmarkParts.cascade.isOpen());
    return bookmarksRuntime.ensureReady(false).then(() => bookmarksRuntime.runControlledMutation(() => (
      bookmarksRuntime.create({ parentId: parentFolderId, title, url: nextUrl })
    ))).then(() => {
      bookmarkSectionEvents.emit('changed', { keepCascadeOpen });
      showToast(t('newtab_shortcuts_added', 'Shortcut added'));
      return true;
    }).catch((error: unknown) => {
      console.warn('[Lumno] Failed to add the shortcut', error);
      setShortcutError(t('bookmarks_update_failed', 'Could not update bookmark.'));
      return false;
    });
  }

  // Edits a bookmark or folder in the shortcut row: name and URL, or a
  // folder's name.
  function saveEditedBookmarkFromDialog(title: string, url: string, dialogState: BookmarkDialogSubmission): Promise<boolean> {
    const itemId = String(dialogState.itemId || '');
    const isFolder = dialogState.itemType === SHORTCUT_DIALOG_ITEM_FOLDER;
    const nextUrl = String(url || '').trim();
    if (!itemId || (!isFolder && !nextUrl)) {
      setShortcutError(t('bookmarks_invalid_url', 'Enter a valid URL.'));
      return Promise.resolve(false);
    }
    const changes: { title: string; url?: string } = {
      title: String(title || '').trim()
    };
    if (!isFolder) {
      changes.url = nextUrl;
    }
    const keepCascadeOpen = Boolean(bookmarkParts.cascade && bookmarkParts.cascade.isOpen());
    return bookmarksRuntime.runControlledMutation(() => {
      return bookmarksRuntime.update(itemId, changes);
    }).then(() => {
      bookmarkSectionEvents.emit('changed', { keepCascadeOpen: keepCascadeOpen });
      showToast(t(
        isFolder ? 'bookmarks_folder_updated' : 'bookmarks_updated',
        isFolder ? 'Folder updated' : 'Bookmark updated'
      ));
      return true;
    }).catch((error: unknown) => {
      console.warn('[Lumno] Failed to update bookmark', error);
      setShortcutError(t('bookmarks_update_failed', 'Could not update bookmark.'));
      return false;
    });
  }


  // The dialog module loads on first use.
  function createShortcutDialogComponent(): Promise<ShortcutDialogController | null> {
    return createShortcutDialog({
      documentObj: document,
      windowObj: window,
      t,
      bindTooltip: bindShortcutDialogTooltip,
      hideTooltip: hideShortcutDialogTooltip,
      onSubmit(payload) {
        if (payload.mode === 'add') {
          return saveAddedBookmarkFromDialog(payload.title, payload.url);
        }
        return saveEditedBookmarkFromDialog(payload.title, payload.url, {
          itemType: payload.itemType,
          mode: payload.mode,
          itemId: payload.itemId
        });
      }
    });
  }

  return {
    openShortcutDialog,
    closeShortcutDialog,
    openShortcutAddDialog
  };
}

type ShortcutDialogActions = ReturnType<typeof createShortcutDialogActions>;

export { createShortcutDialogActions };
export type { ShortcutDialogActions, ShortcutDialogActionsDeps };
