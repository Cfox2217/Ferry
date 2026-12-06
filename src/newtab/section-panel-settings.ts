// The appearance panel's bookmark section, as a model the panel draws.
// The page owns the values and stores them under the same keys as the Options page and
// the sections' own menus, so the model reads through getters, its actions write through
// setters, and it is drawn again whenever one of those keys changes elsewhere.
import type { StorageChanges } from '../domain/storage-port';
import type { Translate } from './newtab-types';
import type { SectionSettingsSlot } from './react/wallpaper-view';
import { createViewStore } from '../shared/react/view-store';
import type { SectionSettingsActions, SectionSettingsModel } from './react/wallpaper-panel/panel-model';
import type { SliderChange } from './react/wallpaper-panel/panel-primitives';

type PersistOptions = { persist: boolean };
type PersistedSetter<T> = (value: T, options: PersistOptions) => void;
type StorageChangeListener = (changes: StorageChanges) => void;

// Section counts are stored in multiples of four, one row each.
const ITEMS_PER_ROW = 4;
const BOOKMARK_ROWS_MIN = 1;
const BOOKMARK_ROWS_MAX = 8;
const BOOKMARK_COLUMNS_MIN = 4;
const BOOKMARK_COLUMNS_MAX = 8;
const SLIDER_SAVE_DELAY_MS = 140;
// Turning a section back on restores its last row count, or the stored defaults.
const BOOKMARK_COUNT_DEFAULT = 8;

// The page's section values, read through getters and changed through setters.
interface SectionPanelSettingsOptions {
  windowObj?: Window & typeof globalThis;
  chromeObj?: {
    storage?: {
      onChanged?: {
        addListener(listener: StorageChangeListener): void;
        removeListener(listener: StorageChangeListener): void;
      };
    };
  };
  t: Translate;
  // Storage keys whose changes elsewhere make the panel re-read the values.
  watchedKeys?: readonly string[];
  getBookmarkCount?(): number;
  setBookmarkCount?: PersistedSetter<number>;
  getBookmarkColumns?(): number;
  setBookmarkColumns?: PersistedSetter<number>;
}

function createRuntime(options: SectionPanelSettingsOptions) {
  const config = options;
  const window = config.windowObj || globalThis.window;
  const t = config.t;
  const watchedKeys = new Set(config.watchedKeys || []);
  // The sections' model in the panel, set from the panel's first open on.
  const settingsState = createViewStore<SectionSettingsSlot>({ model: null });
  let bound = false;
  let bookmarkExpanded = false;
  let lastBookmarkCount = 0;
  let updateTimer = 0;
  let unsubscribe: (() => void) | null = null;
  // A slider being dragged keeps its thumb, whatever the page reads meanwhile,
  // until the value settles; a pause in the drag saves it.
  const drags = new Map<'rows' | 'columns', { value: number; timer: number }>();

  const getBookmarkCount = () => Number(config.getBookmarkCount?.()) || 0;

  function rememberCounts(): void {
    const bookmarkCount = getBookmarkCount();
    if (bookmarkCount > 0) lastBookmarkCount = bookmarkCount;
  }

  // A section switched on comes back with its last row count, or the default.
  function setSectionVisible(
    visible: boolean,
    expand: () => void,
    lastCount: () => number,
    fallbackCount: number,
    setCount: PersistedSetter<number> | undefined
  ): void {
    rememberCounts();
    if (visible) expand();
    setCount?.(visible ? lastCount() || fallbackCount : 0, { persist: true });
    update();
  }

  // The page previews each step; storage (and so sync) only sees where the thumb settles.
  function setCountFromSlider(
    key: 'rows' | 'columns',
    setter: PersistedSetter<number> | undefined,
    sliderValue: number,
    toCount: (value: number) => number,
    change: SliderChange
  ): void {
    const drag = drags.get(key);
    if (drag) window.clearTimeout(drag.timer);
    if (change.final) {
      drags.delete(key);
      setter?.(toCount(sliderValue), { persist: true });
    } else {
      setter?.(toCount(sliderValue), { persist: false });
      drags.set(key, {
        value: sliderValue,
        timer: window.setTimeout(() => {
          drags.delete(key);
          setter?.(toCount(sliderValue), { persist: true });
          update();
        }, SLIDER_SAVE_DELAY_MS)
      });
    }
    update();
  }

  const actions: SectionSettingsActions = {
    toggleBookmarkExpanded() {
      if (getBookmarkCount() <= 0) return;
      bookmarkExpanded = !bookmarkExpanded;
      update();
    },
    setBookmarkVisible(visible) {
      setSectionVisible(visible, () => { bookmarkExpanded = true; }, () => lastBookmarkCount,
        BOOKMARK_COUNT_DEFAULT, config.setBookmarkCount);
    },
    setBookmarkRows(rows, change) {
      setCountFromSlider('rows', config.setBookmarkCount, rows, (value) => value * ITEMS_PER_ROW, change);
    },
    setBookmarkColumns(columns, change) {
      setCountFromSlider('columns', config.setBookmarkColumns, columns, (value) => value, change);
    }
  };

  function getModel(): SectionSettingsModel {
    rememberCounts();
    const bookmarkCount = getBookmarkCount();
    const bookmarkRows = Math.round((bookmarkCount || lastBookmarkCount || BOOKMARK_COUNT_DEFAULT) / ITEMS_PER_ROW);
    return {
      bookmark: {
        title: t('bookmarks_heading', 'Bookmarks'),
        enabled: bookmarkCount > 0,
        expanded: bookmarkExpanded,
        rows: {
          label: t('settings_bookmarks_title', 'Bookmark rows'),
          min: BOOKMARK_ROWS_MIN,
          max: BOOKMARK_ROWS_MAX,
          value: drags.get('rows')?.value ?? Math.min(BOOKMARK_ROWS_MAX, Math.max(BOOKMARK_ROWS_MIN, bookmarkRows))
        },
        columns: {
          label: t('settings_bookmark_columns_title', 'Bookmarks per row'),
          min: BOOKMARK_COLUMNS_MIN,
          max: BOOKMARK_COLUMNS_MAX,
          value: drags.get('columns')?.value ?? (Number(config.getBookmarkColumns?.()) || 6)
        }
      },
      actions
    };
  }

  function update(): void {
    if (!bound) return;
    window.clearTimeout(updateTimer);
    updateTimer = 0;
    settingsState.setState({ model: getModel() });
  }

  // Storage listeners run in registration order; reading after them sees the page's new values.
  function scheduleUpdate(): void {
    if (!bound || updateTimer) return;
    updateTimer = window.setTimeout(update, 0);
  }

  function handleStorageChange(changes: StorageChanges | null | undefined): void {
    if (changes && Object.keys(changes).some((key) => watchedKeys.has(key))) scheduleUpdate();
  }

  // Sets the sections' model for the panel from now on.
  function bindSettings(): void {
    if (bound) return;
    bound = true;
    const onChanged = config.chromeObj && config.chromeObj.storage && config.chromeObj.storage.onChanged;
    if (onChanged) {
      onChanged.addListener(handleStorageChange);
      unsubscribe = () => onChanged.removeListener(handleStorageChange);
    }
    update();
  }

  return Object.freeze({
    bindSettings,
    settingsState,
    update,
    updateLanguage: update,
    handleStorageChange,
    destroy() {
      window.clearTimeout(updateTimer);
      drags.forEach((drag) => window.clearTimeout(drag.timer));
      drags.clear();
      if (unsubscribe) unsubscribe();
      bound = false;
    }
  });
}

type SectionPanelSettingsRuntime = ReturnType<typeof createRuntime>;

export { createRuntime };
export type { SectionPanelSettingsOptions, SectionPanelSettingsRuntime };
