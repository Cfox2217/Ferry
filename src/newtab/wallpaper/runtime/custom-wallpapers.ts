// Wallpapers the user adds: imported files and deleting.
import type { ToastTask } from '../../../shared/ui/toast-screen';
import type { FormatMessage, ShowToast, Translate } from '../../newtab-types';
import type { WallpaperSelection } from './wallpaper-selection';
import type { WallpaperSources } from './wallpaper-sources';
import type { WallpaperStorage } from './wallpaper-storage';
import { NEWTAB_LOCAL_WALLPAPER_DISABLED_VALUE, NEWTAB_WALLPAPER_MODES } from '../wallpaper-options';
import type { WallpaperPanelUi } from './panel-ui';
import type { WallpaperLibrary } from './wallpaper-library';

interface CustomWallpapersDeps extends
  Pick<WallpaperStorage, 'buildCustomWallpaperRecordFromFile' | 'writeCustomWallpaperRecord' | 'normalizeCustomWallpaperRecord' |
    'getWritableWallpaperPrefs' | 'setWallpaperPrefs' |
    'getWritableLocalWallpaperOverrides' | 'deleteCustomWallpaperRecord' |
    'writeLocalWallpaperValue' | 'buildLocalWallpaperStorageValue'>,
  Pick<WallpaperSources, 'getCustomWallpaperById'>,
  Pick<WallpaperSelection, 'persistNewtabWallpaper' | 'applyResolvedNewtabWallpaper'> {
  showToast: ShowToast;
  formatMessage: FormatMessage;
  // Shows a toast that follows a task to its end.
  beginToast(message: string): ToastTask;
  t: Translate;
  panelUi: WallpaperPanelUi;
  library: WallpaperLibrary;
}

function createCustomWallpapers(deps: CustomWallpapersDeps) {
  const {
    library,
    panelUi,
    showToast,
    formatMessage,
    beginToast,
    t,
    buildCustomWallpaperRecordFromFile,
    writeCustomWallpaperRecord,
    normalizeCustomWallpaperRecord,
    persistNewtabWallpaper,
    getWritableWallpaperPrefs,
    setWallpaperPrefs,
    getWritableLocalWallpaperOverrides,
    getCustomWallpaperById,
    applyResolvedNewtabWallpaper,
    deleteCustomWallpaperRecord,
    writeLocalWallpaperValue,
    buildLocalWallpaperStorageValue
  } = deps;


  function showLocalWallpaperLimitToast(): void {
    showToast(formatMessage('newtab_wallpaper_local_limit',
      'You can keep up to {count} local wallpapers. Delete some and try again.',
      { count: library.limit }), true);
  }

  function importCustomWallpaperFile(file: File | null | undefined): void {
    if (!file || panelUi.state.importing) {
      return;
    }
    if (library.isFull()) {
      showLocalWallpaperLimitToast();
      return;
    }
    panelUi.setImporting(true);
    const toastTask = beginToast(t('newtab_wallpaper_importing', 'Importing wallpaper…'));
    void buildCustomWallpaperRecordFromFile(file).then((record) => {
      return writeCustomWallpaperRecord(record).then(() => record);
    }).then((record) => {
      const nextWallpaper = normalizeCustomWallpaperRecord(record);
      if (!nextWallpaper) {
        throw new Error('Invalid wallpaper record.');
      }
      library.setUploads(library.state.uploads.concat(nextWallpaper));
      persistNewtabWallpaper(nextWallpaper.id);
      toastTask.done(t('newtab_wallpaper_import_done', 'Wallpaper imported'));
    }).catch(() => {
      toastTask.fail(t('newtab_wallpaper_import_error', 'Failed to import wallpaper'));
    }).finally(() => {
      panelUi.setImporting(false);
    });
  }

  function deleteCustomWallpaper(id: string): void {
    const targetWallpaper = getCustomWallpaperById(id);
    if (!targetWallpaper || panelUi.state.importing) {
      return;
    }
    void deleteCustomWallpaperRecord(targetWallpaper).then(() => {
      library.setUploads(library.state.uploads.filter((item) => item && item.id !== targetWallpaper.id));
      const overrides = getWritableLocalWallpaperOverrides();
      let changed = false;
      NEWTAB_WALLPAPER_MODES.forEach((mode) => {
        if (overrides[mode] !== targetWallpaper.id) {
          return;
        }
        overrides[mode] = NEWTAB_LOCAL_WALLPAPER_DISABLED_VALUE;
        changed = true;
      });
      if (changed) {
        const prefs = getWritableWallpaperPrefs();
        setWallpaperPrefs(prefs, overrides);
        applyResolvedNewtabWallpaper();
        writeLocalWallpaperValue(buildLocalWallpaperStorageValue(
          getWritableLocalWallpaperOverrides(),
          prefs.sameForModes
        ), { showError: true });
      }
      showToast(t('newtab_wallpaper_delete_done', 'Deleted'), false);
    }).catch(() => {
      showToast(t('newtab_wallpaper_delete_error', 'Failed to delete wallpaper'), true);
    });
  }

  return {
    showLocalWallpaperLimitToast,
    importCustomWallpaperFile,
    deleteCustomWallpaper
  };
}

type CustomWallpapers = ReturnType<typeof createCustomWallpapers>;

export { createCustomWallpapers };
export type { CustomWallpapers, CustomWallpapersDeps };
