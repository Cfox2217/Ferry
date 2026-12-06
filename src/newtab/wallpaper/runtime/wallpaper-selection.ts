// Choosing a wallpaper: loading custom wallpapers, applying the stored
// or picked wallpaper once it is ready, and saving the choice and whether
// wallpapers are on, per mode.
import type { WallpaperRecord } from '../../../shared/wallpaper-records';
import type { WallpaperEffectPrefsRuntime } from './wallpaper-effect-prefs';
import type { WallpaperSources } from './wallpaper-sources';
import type { StoredValue, WallpaperStorage } from './wallpaper-storage';
import type { WallpaperVisual } from './wallpaper-visual';
import { newtabLocalWallpaper, newtabWallpaper, newtabWallpaperEffect } from '../../../domain/settings/newtab-wallpaper';
import type { SettingsStore } from '../../../platform/settings-store';
import { NEWTAB_LOCAL_WALLPAPER_DISABLED_VALUE, NEWTAB_WALLPAPER_DEFAULT_ID, NEWTAB_WALLPAPER_MODES } from '../wallpaper-options';
import type {
  WallpaperItem,
  WallpaperMode
} from './wallpaper-runtime-types';
import type { WallpaperLibrary } from './wallpaper-library';
import type { WallpaperChoice } from './wallpaper-choice';
import type { InitialWallpaper } from './initial-wallpaper';
import { createWallpaperTransitionLayer, releaseWallpaperTransitionLayer } from '../../dom/wallpaper-transition-layer';
import type { WallpaperPreloadCache } from './wallpaper-preload-cache';
import { createEventBus } from '../../../shared/state/events';

interface WallpaperSelectionDeps extends
  Pick<WallpaperPreloadCache, 'writeWallpaperPreloadCache'>,
  Pick<WallpaperSources,
    'getWallpaperById' | 'getWallpaperImageUrl' | 'normalizeNewtabWallpaperId' | 'normalizeWallpaperMode' |
    'isCustomWallpaperId'>,
  Pick<WallpaperStorage, 'mergeCustomWallpaperRecords' |
    'readCustomWallpaperRecords' | 'normalizeCustomWallpaperRecord' | 'getEffectiveWallpaperIdForMode' | 'resolveSyncedWallpaperValue' |
    'resolveLocalWallpaperOverride' | 'applyLocalWallpaperMigrations' | 'setWallpaperPrefs' |
    'writeSyncedWallpaperValue' | 'writeLocalWallpaperValue' |
    'buildLocalWallpaperStorageValue' | 'readStoredSetting' |
    'getStoredCustomWallpaperIds' | 'hasLoadedStoredCustomWallpaper' | 'readCustomWallpaperRecordsByIds' |
    'getWritableWallpaperPrefs' | 'getWritableLocalWallpaperOverrides' | 'writeCurrentWallpaperPrefs' |
    'getWallpaperModePreferenceOrder' | 'hasAnyWallpaperEnabled' | 'getFirstEnabledWallpaperIdForModes' |
    'getCopyableWallpaperLocalOverrideForId' | 'getWallpaperLocalOverrideForMode'>,
  Pick<WallpaperVisual,
    'waitForWallpaperImageReady' | 'applyWallpaperVisualState' | 'scheduleWallpaperVisualRefresh' >,
  Pick<WallpaperEffectPrefsRuntime,
    'synchronizeWallpaperEffectPrefsWithWallpaperModes' | 'applyWallpaperEffectForResolvedMode' |
    'getWallpaperEffectStorageValue' | 'getWallpaperEffectPrefsForEditMode' | 'setSharedWallpaperEffectPrefs' |
    'getWallpaperEffectPrefsForMode'> {
  refreshWallpaperAdaptiveSampler(): void;
  settings: Pick<SettingsStore, 'getStored' | 'include' | 'set'>;
  // Adds the upload the preload already read, if any, to the loaded ones.
  takePreloadedCustomWallpaper(): Promise<void>;
  warnWallpaperStoreFailure(message: string): (error: unknown) => void;
  window: Window;
  library: WallpaperLibrary;
  choice: WallpaperChoice;
  initialWallpaper: InitialWallpaper;
  beginVisualChange(): number;
  isLatestVisualChange(seq: number): boolean;
  getAppliedVisual(): { url: string; active: boolean };
  document: Document;
}

interface WallpaperSelectionEvents {
  // The wallpaper the edited mode uses may have moved to another source.
  chosen: null;
}

function createWallpaperSelection(deps: WallpaperSelectionDeps) {
  const {
    mergeCustomWallpaperRecords,
    document,
    initialWallpaper,
    beginVisualChange,
    isLatestVisualChange,
    getAppliedVisual,
    choice,
    library,
    settings,
    getWallpaperById,
    waitForWallpaperImageReady,
    getWallpaperImageUrl,
    readCustomWallpaperRecords,
    normalizeNewtabWallpaperId,
    normalizeWallpaperMode,
    writeWallpaperPreloadCache,
    applyWallpaperVisualState,
    refreshWallpaperAdaptiveSampler,
    scheduleWallpaperVisualRefresh,
    getEffectiveWallpaperIdForMode,
    resolveSyncedWallpaperValue,
    resolveLocalWallpaperOverride,
    applyLocalWallpaperMigrations,
    setWallpaperPrefs,
    synchronizeWallpaperEffectPrefsWithWallpaperModes,
    applyWallpaperEffectForResolvedMode,
    writeSyncedWallpaperValue,
    writeLocalWallpaperValue,
    buildLocalWallpaperStorageValue,
    getWallpaperEffectStorageValue,
    readStoredSetting,
    takePreloadedCustomWallpaper,
    getStoredCustomWallpaperIds,
    hasLoadedStoredCustomWallpaper,
    readCustomWallpaperRecordsByIds,
    warnWallpaperStoreFailure,
    window,
    getWritableWallpaperPrefs,
    getWritableLocalWallpaperOverrides,
    writeCurrentWallpaperPrefs,
    isCustomWallpaperId,
    getWallpaperEffectPrefsForEditMode,
    getWallpaperModePreferenceOrder,
    hasAnyWallpaperEnabled,
    getFirstEnabledWallpaperIdForModes,
    getCopyableWallpaperLocalOverrideForId,
    setSharedWallpaperEffectPrefs,
    getWallpaperEffectPrefsForMode,
    getWallpaperLocalOverrideForMode
  } = deps;
  const events = createEventBus<WallpaperSelectionEvents>();


  let hasWallpaperBootstrapStarted = false;
  let customWallpaperCatalogPromise: Promise<WallpaperRecord[]> | null = null;
  let lastActiveWallpaperId = '';
  const lastActiveWallpaperIdsByMode: Record<WallpaperMode, string> = {
    light: '',
    dark: ''
  };
  function primeWallpaperImage(id: unknown): Promise<void> {
    const wallpaper = getWallpaperById(id);
    return waitForWallpaperImageReady(wallpaper ? getWallpaperImageUrl(wallpaper) : '');
  }
  function loadCustomWallpapers(): Promise<WallpaperRecord[]> {
    if (library.state.uploadsLoaded) {
      return Promise.resolve(library.state.uploads);
    }
    if (customWallpaperCatalogPromise) {
      return customWallpaperCatalogPromise;
    }
    customWallpaperCatalogPromise = readCustomWallpaperRecords().then((records) => {
      library.uploadsRead(records);
      return records;
    }).catch(() => {
      return library.state.uploads;
    }).finally(() => {
      customWallpaperCatalogPromise = null;
    });
    return customWallpaperCatalogPromise;
  }

  function refreshCustomWallpapers(): Promise<WallpaperRecord[]> {
    library.invalidateUploads();
    return loadCustomWallpapers();
  }

  function rememberActiveWallpaperId(mode: unknown, id: unknown): void {
    const nextId = normalizeNewtabWallpaperId(id);
    if (!nextId) {
      return;
    }
    const normalizedMode = normalizeWallpaperMode(mode);
    lastActiveWallpaperId = nextId;
    lastActiveWallpaperIdsByMode[normalizedMode] = nextId;
    if (choice.state.prefs && choice.state.prefs.sameForModes) {
      NEWTAB_WALLPAPER_MODES.forEach((item) => {
        lastActiveWallpaperIdsByMode[item] = nextId;
      });
    }
  }

  function applyNewtabWallpaper(value: unknown, options?: { mode?: WallpaperMode } | null): void {
    const config = options || {};
    const mode = normalizeWallpaperMode(config.mode || choice.getResolvedWallpaperMode());
    const nextId = normalizeNewtabWallpaperId(value);
    const wallpaper = getWallpaperById(nextId);
    const imageUrl = wallpaper ? getWallpaperImageUrl(wallpaper) : '';
    const isInitialWallpaperApply = !initialWallpaper.applied;
    const visualSeq = beginVisualChange();
    choice.setShownId(wallpaper ? wallpaper.id : '');
    if (choice.state.shownId) {
      rememberActiveWallpaperId(mode, choice.state.shownId);
    }
    writeWallpaperPreloadCache();
    if (isInitialWallpaperApply) {
      applyWallpaperVisualState(wallpaper);
      refreshWallpaperAdaptiveSampler();
      scheduleWallpaperVisualRefresh(visualSeq);
      initialWallpaper.finish();
      if (getAppliedVisual().url !== imageUrl) {
        showWallpaperWhenReady(wallpaper, imageUrl, visualSeq);
      }
      return;
    }
    initialWallpaper.finish();
    showWallpaperWhenReady(wallpaper, imageUrl, visualSeq);
  }

  // Keeps the current wallpaper until the next one has loaded, or until its fallback is ready.
  function showWallpaperWhenReady(wallpaper: WallpaperItem | null, imageUrl: string, visualSeq: number): void {
    void waitForWallpaperImageReady(imageUrl).then(() => {
      if (!isLatestVisualChange(visualSeq)) {
        return;
      }
      const applied = getAppliedVisual();
      const shouldAnimateVisualChange = imageUrl !== applied.url || Boolean(wallpaper) !== applied.active;
      const transitionLayer = shouldAnimateVisualChange ? createWallpaperTransitionLayer(document, window) : null;
      applyWallpaperVisualState(wallpaper);
      releaseWallpaperTransitionLayer(window, transitionLayer);
      scheduleWallpaperVisualRefresh(visualSeq);
    });
  }

  function applyResolvedNewtabWallpaper(options?: { mode?: WallpaperMode } | null): void {
    const mode = choice.getResolvedWallpaperMode();
    applyNewtabWallpaper(getEffectiveWallpaperIdForMode(mode), { ...options, mode });
  }

  // uploadsUnread: this device's uploads could not be read, so an upload the
  // local choice names may still exist; the page shows the default for now
  // and leaves the stored choice for the next start.
  function applyStoredWallpaperState(syncedValue: StoredValue, localValue: StoredValue, uploadsUnread = false): void {
    const syncedResolution = resolveSyncedWallpaperValue(syncedValue.value, syncedValue.hasValue);
    const localResolution = resolveLocalWallpaperOverride(localValue.value, localValue.hasValue);
    const migrated = applyLocalWallpaperMigrations(
      localResolution.overrides,
      syncedResolution.localMigrations
    );
    setWallpaperPrefs(syncedResolution.prefs, migrated.overrides);
    choice.markLoaded();
    choice.setEditMode(syncedResolution.prefs.sameForModes
      ? choice.getResolvedWallpaperMode()
      : normalizeWallpaperMode(choice.state.editMode));
    const didSyncWallpaperEffects = synchronizeWallpaperEffectPrefsWithWallpaperModes();
    applyWallpaperEffectForResolvedMode();
    applyResolvedNewtabWallpaper();
    events.emit('chosen', null);
    if (syncedResolution.sanitizedValue !== null) {
      writeSyncedWallpaperValue(syncedResolution.sanitizedValue);
    }
    if ((localResolution.shouldClear || migrated.changed) && !uploadsUnread) {
      writeLocalWallpaperValue(buildLocalWallpaperStorageValue(
        choice.state.overrides,
        syncedResolution.prefs.sameForModes
      ));
    }
    if (didSyncWallpaperEffects) {
      void settings.set(newtabWallpaperEffect, getWallpaperEffectStorageValue());
    }
  }

  function loadStoredWallpaperState(options?: { shouldApply?: () => boolean } | null): Promise<boolean> {
    const config = options || {};
    const changeSeq = choice.storageChange;
    return Promise.all([
      readStoredSetting(newtabWallpaper),
      readStoredSetting(newtabLocalWallpaper)
    ]).then((stored) => {
      let uploadsUnread = false;
      const customWallpaperPromise = takePreloadedCustomWallpaper().then(() => {
        const customWallpaperIds = getStoredCustomWallpaperIds(stored)
          .filter((id) => !hasLoadedStoredCustomWallpaper(id));
        return customWallpaperIds.length > 0
          ? readCustomWallpaperRecordsByIds(customWallpaperIds).then((records) => {
            mergeCustomWallpaperRecords(records);
          })
          : null;
      }).catch((error: unknown) => {
        uploadsUnread = true;
        warnWallpaperStoreFailure('Could not read local wallpapers; showing the default.')(error);
      });
      return customWallpaperPromise.then(() => {
        if (!choice.isLatestStorageChange(changeSeq) ||
            typeof config.shouldApply === 'function' && !config.shouldApply()) {
          return false;
        }
        applyStoredWallpaperState(stored[0], stored[1], uploadsUnread);
        return true;
      });
    });
  }

  function bootstrapInitialWallpaper(): Promise<void> {
    if (hasWallpaperBootstrapStarted) {
      return initialWallpaper.ready;
    }
    hasWallpaperBootstrapStarted = true;
    void loadStoredWallpaperState();
    return initialWallpaper.ready;
  }

  function normalizeWallpaperRestoreId(mode: unknown): string {
    const normalizedMode = normalizeWallpaperMode(mode);
    return normalizeNewtabWallpaperId(lastActiveWallpaperIdsByMode[normalizedMode]) ||
      normalizeNewtabWallpaperId(lastActiveWallpaperId) ||
      NEWTAB_WALLPAPER_DEFAULT_ID;
  }

  function persistWallpaperEnabled(enabled: boolean): void {
    choice.beginStorageChange();
    const prefs = getWritableWallpaperPrefs();
    const overrides = getWritableLocalWallpaperOverrides();
    if (enabled) {
      NEWTAB_WALLPAPER_MODES.forEach((mode) => {
        if (getEffectiveWallpaperIdForMode(mode)) {
          return;
        }
        overrides[mode] = null;
        prefs[mode] = normalizeWallpaperRestoreId(mode);
      });
      if (prefs.sameForModes) {
        const sharedId = prefs.light || prefs.dark || normalizeWallpaperRestoreId(choice.getResolvedWallpaperMode());
        prefs.light = sharedId;
        prefs.dark = sharedId;
        overrides.dark = overrides.light;
      }
      setWallpaperPrefs(prefs, overrides);
      applyResolvedNewtabWallpaper();
      events.emit('chosen', null);
      writeCurrentWallpaperPrefs({ showError: true });
      return;
    }
    NEWTAB_WALLPAPER_MODES.forEach((mode) => {
      const activeId = getEffectiveWallpaperIdForMode(mode);
      if (activeId) {
        rememberActiveWallpaperId(mode, activeId);
      }
      if (activeId && isCustomWallpaperId(activeId)) {
        overrides[mode] = NEWTAB_LOCAL_WALLPAPER_DISABLED_VALUE;
        return;
      }
      overrides[mode] = null;
      prefs[mode] = '';
    });
    if (prefs.sameForModes) {
      prefs.dark = prefs.light;
      overrides.dark = overrides.light;
    }
    setWallpaperPrefs(prefs, overrides);
    applyResolvedNewtabWallpaper();
    events.emit('chosen', null);
    writeCurrentWallpaperPrefs({ showError: true });
  }

  function persistWallpaperModeConsistency(sameForModes: unknown): void {
    const nextSameForModes = sameForModes !== false;
    const prefs = getWritableWallpaperPrefs();
    const overrides = getWritableLocalWallpaperOverrides();
    if (prefs.sameForModes === nextSameForModes) {
      return;
    }
    if (!nextSameForModes) {
      const sharedEffectPrefs = getWallpaperEffectPrefsForEditMode();
      const modeOrder = getWallpaperModePreferenceOrder();
      const sharedId = hasAnyWallpaperEnabled()
        ? getFirstEnabledWallpaperIdForModes(modeOrder)
        : '';
      const sharedOverride = getCopyableWallpaperLocalOverrideForId(modeOrder, sharedId);
      prefs.sameForModes = false;
      prefs.light = sharedOverride
        ? (prefs.light || NEWTAB_WALLPAPER_DEFAULT_ID)
        : sharedId;
      prefs.dark = prefs.light;
      if (sharedOverride) {
        overrides.light = sharedOverride;
        overrides.dark = sharedOverride;
      } else {
        overrides.light = null;
        overrides.dark = null;
      }
      choice.setEditMode(choice.getResolvedWallpaperMode());
      setSharedWallpaperEffectPrefs(sharedEffectPrefs);
    } else {
      const sharedMode = choice.getWallpaperEditMode();
      const sharedEffectPrefs = getWallpaperEffectPrefsForMode(sharedMode);
      const sharedId = getEffectiveWallpaperIdForMode(sharedMode);
      const sharedOverride = getWallpaperLocalOverrideForMode(sharedMode);
      prefs.sameForModes = true;
      prefs.light = sharedOverride && isCustomWallpaperId(sharedOverride)
        ? (prefs[sharedMode] || NEWTAB_WALLPAPER_DEFAULT_ID)
        : sharedId;
      prefs.dark = prefs.light;
      overrides.light = sharedOverride || null;
      overrides.dark = overrides.light;
      choice.setEditMode(choice.getResolvedWallpaperMode());
      setSharedWallpaperEffectPrefs(sharedEffectPrefs);
    }
    setWallpaperPrefs(prefs, overrides);
    applyWallpaperEffectForResolvedMode();
    applyResolvedNewtabWallpaper();
    events.emit('chosen', null);
    writeCurrentWallpaperPrefs({ showError: true });
    void settings.set(newtabWallpaperEffect, getWallpaperEffectStorageValue());
  }

  function persistNewtabWallpaper(id: unknown): void {
    choice.beginStorageChange();
    const nextId = normalizeNewtabWallpaperId(id);
    const prefs = getWritableWallpaperPrefs();
    const overrides = getWritableLocalWallpaperOverrides();
    const targetModes = prefs.sameForModes
      ? NEWTAB_WALLPAPER_MODES.slice()
      : [choice.getWallpaperEditMode()];
    targetModes.forEach((mode) => {
      if (nextId && isCustomWallpaperId(nextId)) {
        overrides[mode] = nextId;
        rememberActiveWallpaperId(mode, nextId);
        return;
      }
      overrides[mode] = null;
      prefs[mode] = nextId;
      if (nextId) {
        rememberActiveWallpaperId(mode, nextId);
      }
    });
    if (prefs.sameForModes) {
      prefs.dark = prefs.light;
      overrides.dark = overrides.light;
    }
    setWallpaperPrefs(prefs, overrides);
    applyResolvedNewtabWallpaper();
    if (nextId && isCustomWallpaperId(nextId)) {
      writeLocalWallpaperValue(
        buildLocalWallpaperStorageValue(choice.state.overrides, prefs.sameForModes),
        { showError: true }
      );
      return;
    }
    writeCurrentWallpaperPrefs({ showError: true });
  }

  return {
    events,
    primeWallpaperImage,
    loadCustomWallpapers,
    refreshCustomWallpapers,
    applyResolvedNewtabWallpaper,
    loadStoredWallpaperState,
    bootstrapInitialWallpaper,
    persistWallpaperEnabled,
    persistWallpaperModeConsistency,
    persistNewtabWallpaper
  };
}

type WallpaperSelection = ReturnType<typeof createWallpaperSelection>;

export { createWallpaperSelection };
export type { WallpaperSelection, WallpaperSelectionDeps };
