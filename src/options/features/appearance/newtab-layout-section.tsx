// The layout of New Tab in the Appearance tab. A column count never saved
// shows the one inferred from the older width setting, without saving it.
import { useEffect, useMemo, useState } from 'react';
import {
  bookmarkColumns,
  bookmarkCount,
  bookmarkFolderIconsVisible,
  inferNewtabShortcutColumnsFromWidth,
  newtabAppearanceButtonVisible,
  newtabInputAutoFocusEnabled,
  newtabShortcutAddVisible,
  newtabShortcutColumns,
  newtabShortcutDockMagnificationEnabled,
  newtabShortcutGap,
  newtabShortcutSize,
  newtabShortcutsVisible,
  newtabShortcutWidth,
  shortcutFolderId,
} from '../../../domain/settings';
import { useSetting } from '../../../shared/react/use-setting';
import { useMessages, useOptionsPage } from '../../app/context';
import { saveSetting } from '../../app/save-setting';
import {
  AppearanceNewtabLayoutSection as NewtabLayoutView,
  type AppearanceNewtabLayoutSectionHandlers
} from '../../react/appearance-newtab-layout-section';
import { getNewtabLayoutRows, type NewtabLayoutValues } from './newtab-layout-rows';

const TOGGLES = [
  newtabInputAutoFocusEnabled,
  newtabShortcutsVisible,
  newtabShortcutAddVisible,
  newtabShortcutDockMagnificationEnabled,
  bookmarkFolderIconsVisible,
  newtabAppearanceButtonVisible
];

function readFolders(): Promise<Array<{ value: string; label: string; labelKey: string }>> {
  return new Promise((resolve) => {
    if (!chrome || !chrome.bookmarks || typeof chrome.bookmarks.getTree !== 'function') {
      resolve([]);
      return;
    }
    chrome.bookmarks.getTree((tree) => {
      const folders: Array<{ value: string; label: string; labelKey: string }> = [];
      const walk = (nodes: chrome.bookmarks.BookmarkTreeNode[] | undefined, path: string[]): void => {
        (nodes || []).forEach((node) => {
          if (node.url) return;
          const nextPath = node.id === '0' ? path : path.concat(node.title || '');
          if (node.id !== '0') {
            folders.push({ value: node.id, label: nextPath.join(' / ') || node.title || node.id, labelKey: '' });
          }
          walk(node.children, nextPath);
        });
      };
      walk(Array.isArray(tree) ? tree : [], []);
      resolve(folders);
    });
  });
}

export function NewtabLayoutSection() {
  const { settingsStore, notifyNewtab } = useOptionsPage();
  const t = useMessages();
  const [folders, setFolders] = useState<Array<{ value: string; label: string; labelKey: string }>>([]);
  useEffect(() => {
    let active = true;
    void readFolders().then((list) => {
      if (active) setFolders(list);
    });
    return () => { active = false; };
  }, []);
  const storedColumns = useSetting(settingsStore, newtabShortcutColumns);
  // Read so the inferred count follows it.
  useSetting(settingsStore, newtabShortcutWidth);
  const values: NewtabLayoutValues = {
    autoFocus: useSetting(settingsStore, newtabInputAutoFocusEnabled),
    shortcutsVisible: useSetting(settingsStore, newtabShortcutsVisible),
    shortcutAdd: useSetting(settingsStore, newtabShortcutAddVisible),
    shortcutDock: useSetting(settingsStore, newtabShortcutDockMagnificationEnabled),
    shortcutColumns: settingsStore.getStored(newtabShortcutColumns) === undefined
      ? inferNewtabShortcutColumnsFromWidth(settingsStore.getStored(newtabShortcutWidth))
      : storedColumns,
    shortcutSize: useSetting(settingsStore, newtabShortcutSize),
    shortcutGap: useSetting(settingsStore, newtabShortcutGap),
    shortcutFolder: useSetting(settingsStore, shortcutFolderId),
    folders,
    bookmarkCount: useSetting(settingsStore, bookmarkCount),
    bookmarkColumns: useSetting(settingsStore, bookmarkColumns),
    folderIcons: useSetting(settingsStore, bookmarkFolderIconsVisible),
    appearanceButton: useSetting(settingsStore, newtabAppearanceButtonVisible)
  };
  const handlers = useMemo<AppearanceNewtabLayoutSectionHandlers>(() => ({
    rows: {
      onToggle(key, checked) {
        const setting = TOGGLES.find((entry) => entry.key === key);
        if (setting) {
          saveSetting(settingsStore, setting, checked);
        }
      },
      onSelect(key, value) {
        if (key === shortcutFolderId.key) {
          saveSetting(settingsStore, shortcutFolderId, shortcutFolderId.parse(value));
        }
      },
      onSlide(key, value) {
        switch (key) {
          case newtabShortcutColumns.key:
            saveSetting(settingsStore, newtabShortcutColumns, newtabShortcutColumns.parse(value));
            break;
          case newtabShortcutSize.key:
            saveSetting(settingsStore, newtabShortcutSize, newtabShortcutSize.parse(value));
            break;
          case newtabShortcutGap.key:
            saveSetting(settingsStore, newtabShortcutGap, newtabShortcutGap.parse(value));
            break;
          case bookmarkCount.key:
            // The slider counts rows of four bookmarks.
            saveSetting(settingsStore, bookmarkCount, bookmarkCount.parse(value * 4));
            notifyNewtab('bookmarks');
            break;
          case bookmarkColumns.key:
            saveSetting(settingsStore, bookmarkColumns, bookmarkColumns.parse(value));
            notifyNewtab('bookmarks');
            break;
        }
      }
    },
  }), [settingsStore, notifyNewtab]);
  return (
    <NewtabLayoutView
      handlers={handlers}
      model={{ rows: getNewtabLayoutRows(t, values) }}
    />
  );
}
