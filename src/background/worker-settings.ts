// The settings the service worker reads, loaded into one store
// (worker-context.ts) on every wake.
import type { Setting } from '../domain/settings/define';
import {
  releasePageOpened
} from '../domain/settings/features';
import { language } from '../domain/settings/locale';
import {
  defaultSearchEngine,
  faviconEnhancedFetchEnabled,
  faviconVisitDirty,
  searchFuzzyPinyinEnabled
} from '../domain/settings/search';
import { themeMode } from '../domain/settings/appearance';
import {
  newtabShortcutFaviconCache,
  shortcutFolderItemIcons
} from '../domain/settings/newtab-shortcuts';

const WORKER_SETTINGS: readonly Setting<unknown>[] = Object.freeze([
  releasePageOpened,
  language,
  themeMode,
  defaultSearchEngine,
  searchFuzzyPinyinEnabled,
  faviconEnhancedFetchEnabled,
  faviconVisitDirty,
  newtabShortcutFaviconCache,
  shortcutFolderItemIcons
]);

export { WORKER_SETTINGS };
