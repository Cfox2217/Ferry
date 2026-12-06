// The settings the service worker reads, loaded into one store
// (worker-context.ts) on every wake.
import type { Setting } from '../domain/settings/define';
import {
  releasePageOpened
} from '../domain/settings/features';
import { language } from '../domain/settings/locale';
import { restrictedAction, restrictedActionAutoBrowserSettingDone } from '../domain/settings/overlay-panel';
import {
  defaultSearchEngine,
  faviconEnhancedFetchEnabled,
  faviconVisitDirty,
  searchFuzzyPinyinEnabled,
  searchSelectionStats
} from '../domain/settings/search';
import { themeMode } from '../domain/settings/appearance';
import {
  newtabShortcutFaviconCache,
  shortcutFolderItemIcons
} from '../domain/settings/newtab-shortcuts';

const WORKER_SETTINGS: readonly Setting<unknown>[] = Object.freeze([
  restrictedAction,
  restrictedActionAutoBrowserSettingDone,
  releasePageOpened,
  language,
  themeMode,
  defaultSearchEngine,
  searchFuzzyPinyinEnabled,
  searchSelectionStats,
  faviconEnhancedFetchEnabled,
  faviconVisitDirty,
  newtabShortcutFaviconCache,
  shortcutFolderItemIcons
]);

export { WORKER_SETTINGS };
