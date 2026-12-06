// What the appearance panel's controls do: the action table the React view
// calls, and slider value inputs.
import type { Translate } from '../../newtab-types';
import type { EffectSliderKey, ThemeScope, WallpaperPanelActions } from '../../react/wallpaper-panel/panel-model';
import type { SliderChange } from '../../react/wallpaper-panel/panel-primitives';
import type { Store } from '../../../shared/state/store';
import type { SectionSettingsSlot } from '../../react/wallpaper-view';
import type { WallpaperEffectPrefs } from '../../dom/wallpaper-effects';
import type { FaviconChooser } from './favicon-chooser';
import type { PanelMotion } from './panel-motion';
import type { PanelSettings, SliderConfig } from './panel-settings';
import type { CrtParameterKey, PanelState } from './panel-state';
import type { WallpaperEffectPrefsRuntime } from './wallpaper-effect-prefs';
import type { WallpaperOverlay } from './wallpaper-overlay';
import type { WallpaperSelection } from './wallpaper-selection';
import type { CustomWallpapers } from './custom-wallpapers';
import type { SettingsStore } from '../../../platform/settings-store';
import { newtabTimeFont } from '../../../domain/settings/newtab-time';
import * as SETTINGS from '../../../domain/settings';
import { CRT_PARAMETER_PHYSICAL_MAX } from '../wallpaper-options';
import type { WallpaperPanelUi } from './panel-ui';
import type { WallpaperChoice } from './wallpaper-choice';
import type { WallpaperPanelView } from './panel-view';

// Whether a layout change is only shown or also saved.
type PersistOptions = { persist: boolean };

// The bookmark and site card settings, which the panel draws from their runtime's store.
interface SectionPanelSettings {
  bindSettings(): void;
  settingsState: Store<SectionSettingsSlot>;
}

interface PanelActionsDeps extends
  Pick<WallpaperEffectPrefsRuntime, 'getWallpaperEffectPrefsForEditMode' | 'persistWallpaperEffectPrefs'>,
  Pick<PanelState, 'getWallpaperStyleSliderValue' | 'getWallpaperButtonLabel' | 'renderWallpaperPanelState' | 'drawWallpaperPanelState'>,
  Pick<WallpaperSelection, 'persistNewtabWallpaper' | 'persistWallpaperEnabled' | 'persistWallpaperModeConsistency' |
    'primeWallpaperImage' | 'loadCustomWallpapers'>,
  Pick<PanelMotion, 'isWallpaperPanelOpen' | 'animateWallpaperAppearanceScopeChange' | 'setWallpaperActiveMode' |
    'setWallpaperActiveTab' | 'syncWallpaperSourceTabToEditMode' | 'setWallpaperPanelOpenState'>,
  Pick<PanelSettings, 'persistSearchWidthFromSlider' | 'persistTopContentMode' | 'persistTimeFontWeight' |
    'persistTimeFontSizeFromSlider' | 'persistTimeOpacityFromSlider' | 'persistLiquidGlassTintFromSlider' |
    'persistTimeInk' | 'persistTimeFont' |
    'persistTimeSecondsVisible' | 'persistTime12Hour' | 'persistShortcutColumnsFromSlider' |
    'persistShortcutSizeFromSlider' | 'persistShortcutGapFromSlider' | 'getShortcutLayoutDefault'>,
  Pick<CustomWallpapers, 'deleteCustomWallpaper' | 'importCustomWallpaperFile' |
    'showLocalWallpaperLimitToast'>,
  Pick<FaviconChooser, 'persistNewtabFavicon'> {
  settings: Pick<SettingsStore, 'get'>;
  getCrtParameterPercent(key: CrtParameterKey, value: unknown): number;
  getCrtParameterPhysicalValue(key: CrtParameterKey, percent: unknown): number;
  showTopActionTooltip(anchor: HTMLElement, text: string, options?: { placement?: string }): void;
  hideTopActionTooltip(): void;
  getThemeScope(): string;
  setThemeMode(mode: string): void;
  setInputAutoFocusEnabled(enabled: boolean): void;
  setGlassStyle(value: string): void;
  setGlassAdaptive(enabled: boolean): void;
  setShortcutsVisible(visible: boolean, options: PersistOptions): void;
  setShortcutAddVisible(visible: boolean, options: PersistOptions): void;
  setShortcutDockMagnificationEnabled(enabled: boolean, options: PersistOptions): void;
  shortcutSizeConfig: SliderConfig;
  shortcutGapConfig: SliderConfig;
  options: {
    getSectionPanelSettings?: () => SectionPanelSettings | null | undefined;
  };
  document: Document;
  t: Translate;
  panelUi: WallpaperPanelUi;
  choice: WallpaperChoice;
  overlay: Pick<WallpaperOverlay, 'getResolvedMode' | 'persist' | 'getOpacityForCurrentMode'>;
  panelView: WallpaperPanelView;
}

// The effect settings an effect slider writes to.
type EffectParameterKey = Exclude<EffectSliderKey, 'strength' | 'size'> | 'strength' | 'crtStrength' | 'size' | 'blockSize';

function isCrtParameterKey(key: EffectParameterKey): key is CrtParameterKey {
  return key === 'crtStrength' || key === 'crtBloom' || key === 'crtRgbOffset' || key === 'crtCurvature';
}

function createPanelActions(deps: PanelActionsDeps) {
  const {
    drawWallpaperPanelState,
    panelView,
    overlay,
    choice,
    panelUi,
    settings,
    getWallpaperEffectPrefsForEditMode,
    getCrtParameterPercent,
    getWallpaperStyleSliderValue,
    persistWallpaperEffectPrefs,
    getCrtParameterPhysicalValue,
    showTopActionTooltip,
    hideTopActionTooltip,
    isWallpaperPanelOpen,
    getWallpaperButtonLabel,
    animateWallpaperAppearanceScopeChange,
    getThemeScope,
    setThemeMode,
    persistSearchWidthFromSlider,
    setInputAutoFocusEnabled,
    renderWallpaperPanelState,
    setGlassStyle,
    setGlassAdaptive,
    persistTopContentMode,
    persistTimeFontWeight,
    persistTimeFontSizeFromSlider,
    persistTimeOpacityFromSlider,
    persistLiquidGlassTintFromSlider,
    persistTimeInk,
    persistTimeFont,
    persistTimeSecondsVisible,
    persistTime12Hour,
    setShortcutsVisible,
    setShortcutAddVisible,
    setShortcutDockMagnificationEnabled,
    persistShortcutColumnsFromSlider,
    persistShortcutSizeFromSlider,
    persistShortcutGapFromSlider,
    getShortcutLayoutDefault,
    shortcutSizeConfig,
    shortcutGapConfig,
    persistWallpaperEnabled,
    persistWallpaperModeConsistency,
    setWallpaperActiveMode,
    setWallpaperActiveTab,
    persistNewtabWallpaper,
    primeWallpaperImage,
    deleteCustomWallpaper,
    importCustomWallpaperFile,
    showLocalWallpaperLimitToast,
    persistNewtabFavicon,
    options,
    document,
    syncWallpaperSourceTabToEditMode,
    setWallpaperPanelOpenState,
    loadCustomWallpapers
  } = deps;


  let wallpaperPanelRendered = false;

  function setWallpaperEffectParameter(sliderKey: EffectSliderKey, value: number, change: SliderChange): void {
    const currentPrefs = getWallpaperEffectPrefsForEditMode();
    const key: EffectParameterKey = sliderKey === 'strength'
      ? (currentPrefs.type === 'crt' ? 'crtStrength' : 'strength')
      : sliderKey === 'size'
        ? (currentPrefs.type === 'blocks' ? 'blockSize' : 'size')
        : sliderKey;
    const crtKey = currentPrefs.type === 'crt' && isCrtParameterKey(key) && CRT_PARAMETER_PHYSICAL_MAX[key] ? key : null;
    const fallbackValue = crtKey
      ? getCrtParameterPercent(crtKey, currentPrefs[crtKey])
      : currentPrefs[key];
    const sliderValue = getWallpaperStyleSliderValue(value, fallbackValue, change, sliderKey === 'strength');
    const nextPrefs: Partial<WallpaperEffectPrefs> = {};
    nextPrefs[key] = crtKey ? getCrtParameterPhysicalValue(crtKey, sliderValue) : sliderValue;
    persistWallpaperEffectPrefs(nextPrefs);
  }

  function createWallpaperPanelActions(): WallpaperPanelActions {
    const actions: WallpaperPanelActions = {
      togglePanel: toggleWallpaperPanel,
      showTooltip: showTopActionTooltip,
      hideTooltip: () => hideTopActionTooltip(),
      showButtonTooltip(anchor) {
        if (isWallpaperPanelOpen()) {
          hideTopActionTooltip();
          return;
        }
        showTopActionTooltip(anchor, getWallpaperButtonLabel(), { placement: 'top' });
      },
      selectThemeScope: (scope: ThemeScope) => animateWallpaperAppearanceScopeChange(getThemeScope(), scope),
      selectThemeMode: setThemeMode,
      setSearchWidth: persistSearchWidthFromSlider,
      setInputAutoFocus(enabled) {
        setInputAutoFocusEnabled(enabled);
        renderWallpaperPanelState();
      },
      setGlassStyle(value) {
        setGlassStyle(value);
        renderWallpaperPanelState();
      },
      setGlassAdaptive(enabled) {
        setGlassAdaptive(enabled);
        renderWallpaperPanelState();
      },
      setLiquidGlassTint: persistLiquidGlassTintFromSlider,
      resetLiquidGlassTint: (theme) =>
        persistLiquidGlassTintFromSlider(theme, SETTINGS.NEWTAB_LIQUID_GLASS_TINT_DEFAULT, { final: true }),
      selectTopContent: persistTopContentMode,
      setTimeFontWeight: persistTimeFontWeight,
      resetTimeFontWeight: () => persistTimeFontWeight(SETTINGS.getNewtabTimeFont(settings.get(newtabTimeFont)).defaultWeight),
      setTimeFontSize: persistTimeFontSizeFromSlider,
      resetTimeFontSize: () => persistTimeFontSizeFromSlider(SETTINGS.NEWTAB_TIME_FONT_SIZE_DEFAULT, { final: true }),
      setTimeOpacity: persistTimeOpacityFromSlider,
      resetTimeOpacity: () => persistTimeOpacityFromSlider(SETTINGS.NEWTAB_TIME_OPACITY_DEFAULT, { final: true }),
      selectTimeInk: persistTimeInk,
      setTimeFont: persistTimeFont,
      setTimeSecondsVisible: persistTimeSecondsVisible,
      setTime12Hour: persistTime12Hour,
      setShortcutsVisible(visible) {
        setShortcutsVisible(visible, { persist: true });
        renderWallpaperPanelState();
      },
      setShortcutAddVisible(visible) {
        setShortcutAddVisible(visible, { persist: true });
        renderWallpaperPanelState();
      },
      setShortcutDockMagnification(enabled) {
        setShortcutDockMagnificationEnabled(enabled, { persist: true });
        renderWallpaperPanelState();
      },
      setShortcutColumns: persistShortcutColumnsFromSlider,
      setShortcutSize: persistShortcutSizeFromSlider,
      setShortcutGap: persistShortcutGapFromSlider,
      resetShortcutSize: () => persistShortcutSizeFromSlider(
        getShortcutLayoutDefault(shortcutSizeConfig, 48, 112, 64),
        { final: true }
      ),
      resetShortcutGap: () => persistShortcutGapFromSlider(
        getShortcutLayoutDefault(shortcutGapConfig, 0, 24, 4),
        { final: true }
      ),
      setWallpaperEnabled: persistWallpaperEnabled,
      setModeSync: persistWallpaperModeConsistency,
      selectWallpaperMode: setWallpaperActiveMode,
      selectSourceTab: setWallpaperActiveTab,
      selectWallpaper: persistNewtabWallpaper,
      primeWallpaper: (id) => { void primeWallpaperImage(id); },
      deleteWallpaper: deleteCustomWallpaper,
      importWallpaperFile: importCustomWallpaperFile,
      showLocalWallpaperLimit: () => showLocalWallpaperLimitToast(),
      setOverlay(value, change) {
        const mode = overlay.getResolvedMode();
        overlay.persist(mode, getWallpaperStyleSliderValue(
          value,
          overlay.getOpacityForCurrentMode(),
          change,
          true
        ));
      },
      selectEffect: (type) => persistWallpaperEffectPrefs({ type }),
      selectInkTone: (tone) => persistWallpaperEffectPrefs({ inkTone: tone }),
      setEffectParameter: setWallpaperEffectParameter,
      selectFavicon: persistNewtabFavicon
    };
    return Object.freeze(actions);
  }

  // The bookmark, site card and quote sections belong to their own runtimes; they
  // join the panel the first time it opens.
  function bindWallpaperPanelSectionRuntimes(): void {
    if (wallpaperPanelRendered) {
      return;
    }
    wallpaperPanelRendered = true;
    const controller = panelView.controller;

    const sectionSettings = options.getSectionPanelSettings && options.getSectionPanelSettings();
    if (sectionSettings) {
      sectionSettings.bindSettings();
      if (controller) controller.attachSettings({ section: sectionSettings.settingsState });
    }
  }



  function openWallpaperPanel(): void {
    if (!panelView.panel || !panelView.button) {
      return;
    }
    // The panel opens on the wallpaper the page shows. With light and dark
    // set apart, the mode picked on an earlier open (or the light default
    // a page starts with) would leave every change to the other mode's
    // wallpaper and filter, out of sight.
    const shownMode = choice.getResolvedWallpaperMode();
    const modeChanged = choice.state.editMode !== shownMode;
    choice.setEditMode(shownMode);
    if (!wallpaperPanelRendered) {
      bindWallpaperPanelSectionRuntimes();
    }
    if (!wallpaperPanelRendered || modeChanged) {
      // The source tab shows where that wallpaper comes from.
      syncWallpaperSourceTabToEditMode({ force: true });
    }
    panelUi.setOpen(true);
    setWallpaperPanelOpenState(true);
    if (panelUi.state.tab === 'local') {
      void loadCustomWallpapers();
    }
  }
  function toggleWallpaperPanel(): void {
    if (isWallpaperPanelOpen()) {
      closeWallpaperPanel();
      return;
    }
    openWallpaperPanel();
  }

  function cancelWallpaperPanelActiveControls(): void {
    const activeElement = document.activeElement;
    if (!activeElement || !panelView.panel || !panelView.panel.contains(activeElement)) {
      return;
    }
    if ('blur' in activeElement && typeof activeElement.blur === 'function') {
      activeElement.blur();
    }
  }

  function closeWallpaperPanel(closeOptions?: { restoreFocus?: boolean } | null): void {
    const button = panelView.button;
    if (!panelView.panel || !button) {
      return;
    }
    cancelWallpaperPanelActiveControls();
    if (panelView.controller) {
      panelView.controller.closeOpenSelect();
    }
    const wasOpen = panelUi.state.open;
    panelUi.setOpen(false);
    // The close itself is drawn, so the panel animates out.
    if (wasOpen) {
      drawWallpaperPanelState();
    } else {
      renderWallpaperPanelState();
    }
    setWallpaperPanelOpenState(false);
    if (closeOptions && closeOptions.restoreFocus) {
      try {
        button.focus({ preventScroll: true });
      } catch {
        button.focus();
      }
    }
  }

  return {
    closeWallpaperPanel,
    createWallpaperPanelActions,
  };
}

type PanelActions = ReturnType<typeof createPanelActions>;

export { createPanelActions };
export type { PanelActions, PanelActionsDeps, SectionPanelSettings };
