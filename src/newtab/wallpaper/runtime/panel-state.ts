// The appearance panel's view model: the panel header, the theme, search
// and shortcut sections, the wallpaper sources' tiles, effects, favicons,
// and drawing the model into the React view.
import type * as LumnoExtensionRoutes from '../../../domain/extension-routes';
import type { FormatMessage, Translate } from '../../newtab-types';
import type {
  TileState,
  ThemeScope,
  TimeInk,
  TopContentMode,
  WallpaperPanelActions,
  WallpaperPanelModel,
  WallpaperPanelState,
  WallpaperSourceTab
} from '../../react/wallpaper-panel/panel-model';
import type { SegmentOption, SliderChange, SliderState, ToggleState } from '../../react/wallpaper-panel/panel-primitives';
import type { FaviconChooser } from './favicon-chooser';
import type { PanelSettings, SliderConfig } from './panel-settings';
import type { WallpaperEffectPrefsRuntime } from './wallpaper-effect-prefs';
import { normalizeWallpaperOverlayOpacity, snapWallpaperOverlaySliderValue } from './wallpaper-overlay';
import type { WallpaperOverlay } from './wallpaper-overlay';
import { clampNumber } from '../wallpaper-effect-pixels';
import type { WallpaperSources } from './wallpaper-sources';
import type { WallpaperStorage } from './wallpaper-storage';
import type {
  AppearanceMode,
  WallpaperItem
} from './wallpaper-runtime-types';
import type { SvgNode } from '../../../shared/ui/svg-tree';
import type { SettingsStore } from '../../../platform/settings-store';
import type { SettingPreview } from '../../setting-preview';
import { NEWTAB_TOP_CONTENT_SETTINGS, newtabTime12Hour, newtabTimeFont, newtabTimeFontSize, newtabTimeFontWeight, newtabTimeInk, newtabTimeOpacity, newtabTimeSecondsVisible, newtabTopContentMode } from '../../../domain/settings/newtab-time';
import * as SETTINGS from '../../../domain/settings';
import { BLOCK_PARAMETER_MAX, NEWTAB_FAVICON_OPTIONS, NEWTAB_FAVICON_SVG_MAIN_PATH, NEWTAB_FAVICON_SVG_SHADOW_PATH, NEWTAB_WALLPAPER_EFFECT_INK_TONES, NEWTAB_WALLPAPER_EFFECT_TYPES, NEWTAB_WALLPAPER_MODES, NEWTAB_WALLPAPER_MODE_DARK, NEWTAB_WALLPAPER_OPTIONS } from '../wallpaper-options';
import type { WallpaperPanelUi } from './panel-ui';
import type { WallpaperLibrary } from './wallpaper-library';
import type { WallpaperChoice } from './wallpaper-choice';
import { createWallpaperViewController } from '../../react/wallpaper-view';
import type { WallpaperPanelStateSlot } from '../../react/wallpaper-view';
import { createViewStore } from '../../../shared/react/view-store';
import type { Store } from '../../../shared/state/store';
import type { WallpaperPanelView } from './panel-view';
import { getAppearanceModeLabels } from './appearance-labels';
import { NEWTAB_SHORTCUT_GRID_SETTINGS } from '../../../domain/settings/newtab-shortcuts';
import { newtabGlassAdaptive, newtabGlassStyle, newtabInputAutoFocusEnabled, newtabLiquidGlassTintDark, newtabLiquidGlassTintLight, newtabSearchWidth, newtabWidthMode } from '../../../domain/settings/newtab-page';

// The CRT settings stored as physical values and shown as percentages.
type CrtParameterKey = 'crtStrength' | 'crtBloom' | 'crtRgbOffset' | 'crtCurvature';

interface PanelStateDeps extends
  Pick<PanelSettings,
    'getSearchWidthSnapPoints' | 'getSearchWidthPercent' | 'getShortcutColumnsTickValues' |
    'getShortcutColumnsPercent' | 'normalizeShortcutSizeValue' | 'getShortcutLayoutPercent' |
    'normalizeShortcutGapValue' | 'normalizeSearchWidthValue' | 'getSearchWidthMin' | 'getSearchWidthMax' |
    'formatSearchWidthValue' | 'normalizeShortcutColumnsValue' | 'getShortcutColumnsMin' |
    'getShortcutColumnsMax' | 'getShortcutLayoutMin' | 'getShortcutLayoutMax' | 'getShortcutLayoutDefault'>,
  Pick<WallpaperSources,
    'getWallpaperThumbnailUrl' | 'getWallpaperDisplayName' | 'normalizeWallpaperMode' |
    'getWallpaperLocalPath'>,
  Pick<WallpaperEffectPrefsRuntime,
    'getWallpaperEffectPrefsForEditMode' | 'getWallpaperEffectControlVisibility' | 'getWallpaperEffectLabel' |
    'getWallpaperEffectInkToneForUi' | 'getWallpaperEffectInkToneLabel' | 'getWallpaperEffectStrengthLabel' |
    'getWallpaperEffectSizeLabel' | 'getWallpaperEffectSpacingLabel' | 'getWallpaperEffectTextureLabel'>,
  Pick<WallpaperStorage,
    'hasAnyWallpaperEnabled' | 'getWallpaperSelectionIdForUi' | 'getWallpaperModeLabel'>,
  Pick<FaviconChooser, 'getNewtabFaviconUrl' | 'buildNewtabFaviconState'> {
  t: Translate;
  formatMessage: FormatMessage;
  shortcutSizeConfig: SliderConfig;
  shortcutGapConfig: SliderConfig;
  // The page's theme settings: its scope, mode and the global mode.
  getThemeScope(): string;
  getGlobalThemeMode(): string;
  getThemeMode(): string;
  getRuntimeAssetUrl(path: unknown): string;
  settings: Pick<SettingsStore, 'get' | 'subscribe'>;
  // The clock's size and opacity as shown, a dragged slider's value included.
  preview: Pick<SettingPreview, 'get' | 'store'>;
  getSearchWidth(): unknown;
  getInputAutoFocusEnabled(): unknown;
  getShortcutsVisible(): unknown;
  getShortcutSize(): unknown;
  getShortcutGap(): unknown;
  getShortcutAddVisible(): unknown;
  getShortcutDockMagnificationEnabled(): unknown;
  getShortcutColumns(): unknown;
  getGlassStyle(): string;
  getGlassAdaptive(): unknown;
  getCrtParameterPercent(key: CrtParameterKey, value: unknown): number;
  // Runs a change to the open panel while animating its height.
  animateWallpaperPanelResize(mutate: () => void): void;
  document: Document;
  extensionRoutes: Pick<typeof LumnoExtensionRoutes, 'buildOptionsUrl'> | null | undefined;
  chrome: { runtime?: { getURL?: (path: string) => string } } | null | undefined;
  window: Window;
  panelUi: WallpaperPanelUi;
  library: WallpaperLibrary;
  choice: WallpaperChoice;
  overlay: Pick<WallpaperOverlay, 'store' | 'getOpacityForCurrentMode'>;
  panelView: WallpaperPanelView;
  effectPrefsStore: WallpaperEffectPrefsRuntime['store'];
  faviconStore: FaviconChooser['store'];
}

const WALLPAPER_APPEARANCE_MODES: readonly AppearanceMode[] = ['system', 'light', 'dark'];
const THEME_SCOPES: readonly ThemeScope[] = ['global', 'home'];

function createPanelState(deps: PanelStateDeps) {
  const {
    faviconStore,
    effectPrefsStore,
    panelView,
    overlay,
    choice,
    library,
    panelUi,
    t,
    getNewtabFaviconUrl,
    getSearchWidthSnapPoints,
    getSearchWidthPercent,
    getShortcutColumnsTickValues,
    getShortcutColumnsPercent,
    normalizeShortcutSizeValue,
    getShortcutLayoutPercent,
    shortcutSizeConfig,
    normalizeShortcutGapValue,
    shortcutGapConfig,
    getThemeScope,
    getRuntimeAssetUrl,
    getGlobalThemeMode,
    getThemeMode,
    formatMessage,
    settings,
    preview,
    normalizeSearchWidthValue,
    getSearchWidth,
    getSearchWidthMin,
    getSearchWidthMax,
    formatSearchWidthValue,
    getInputAutoFocusEnabled,
    getShortcutsVisible,
    getShortcutSize,
    getShortcutGap,
    getShortcutAddVisible,
    getShortcutDockMagnificationEnabled,
    normalizeShortcutColumnsValue,
    getShortcutColumns,
    getShortcutColumnsMin,
    getShortcutColumnsMax,
    getShortcutLayoutMin,
    getShortcutLayoutMax,
    getShortcutLayoutDefault,
    getWallpaperThumbnailUrl,
    getWallpaperDisplayName,
    getWallpaperEffectPrefsForEditMode,
    getWallpaperEffectControlVisibility,
    getCrtParameterPercent,
    getWallpaperEffectLabel,
    getWallpaperEffectInkToneForUi,
    getWallpaperEffectInkToneLabel,
    getWallpaperEffectStrengthLabel,
    getWallpaperEffectSizeLabel,
    getWallpaperEffectSpacingLabel,
    getWallpaperEffectTextureLabel,
    hasAnyWallpaperEnabled,
    getWallpaperSelectionIdForUi,
    normalizeWallpaperMode,
    getWallpaperModeLabel,
    getWallpaperLocalPath,
    getGlassStyle,
    getGlassAdaptive,
    buildNewtabFaviconState,
    animateWallpaperPanelResize,
    document,
    extensionRoutes,
    chrome,
    window
  } = deps;


  // A closed panel is drawn again only when it next opens; meanwhile this records that its
  // drawn state is out of date.
  let wallpaperPanelDrawPending = false;

  function getWallpaperButtonLabel(): string {
    return t('settings_tab_appearance', 'Appearance');
  }

  // ---- Appearance panel ----
  // The panel view renders from the state built here and calls back through
  // wallpaperPanelActions; this runtime owns the settings and their storage.

  function buildPanelToggle(checked: unknown, label: string): ToggleState {
    return { checked: Boolean(checked), label };
  }

  function getSliderMarks(values: readonly number[], toPercent: (value: number) => number): number[] {
    return values.map((value) => toPercent(value));
  }

  // Asset URLs, icons and slider marks: fixed for the page's lifetime.
  function createWallpaperPanelModel(): WallpaperPanelModel {
    const faviconInlineSvg: SvgNode = ['svg', { viewBox: '0 0 104 104', fill: 'none' }, [
      ['path', { opacity: 'var(--x-nt-favicon-shadow-opacity, 0.2)', d: NEWTAB_FAVICON_SVG_SHADOW_PATH, fill: 'currentColor' }],
      ['path', { d: NEWTAB_FAVICON_SVG_MAIN_PATH, fill: 'currentColor', 'fill-opacity': 'var(--x-nt-favicon-main-opacity, 0.5)' }]
    ]];
    const uniqueSorted = (values: number[]) => values
      .filter((value, index, array) => array.indexOf(value) === index)
      .sort((a, b) => a - b);
    return {
      appearanceOptions: WALLPAPER_APPEARANCE_MODES.map((mode) => ({ mode })),
      favicons: NEWTAB_FAVICON_OPTIONS.map((item) => ({
        id: item.id,
        inlineSvg: item.preview === 'inlineSvg' ? faviconInlineSvg : undefined,
        previewUrl: item.preview === 'inlineSvg' ? '' : getNewtabFaviconUrl(item)
      })),
      marks: {
        // One mark per snap point, so the marks show where the slider settles.
        searchWidth: getSliderMarks(getSearchWidthSnapPoints(), getSearchWidthPercent),
        shortcutColumns: getSliderMarks(getShortcutColumnsTickValues(), getShortcutColumnsPercent),
        shortcutSize: getSliderMarks(
          uniqueSorted([48, 64, 80, 96, 112].map((value) => normalizeShortcutSizeValue(value))),
          (value) => getShortcutLayoutPercent(value, shortcutSizeConfig, 48, 112, 64)
        ),
        shortcutGap: getSliderMarks(
          uniqueSorted([0, 8, 16, 24].map((value) => normalizeShortcutGapValue(value))),
          (value) => getShortcutLayoutPercent(value, shortcutGapConfig, 0, 24, 4)
        ),
        timeWeight: [50],
        // The default size, which the reset button returns to.
        timeSize: [getSliderMarkPercent(
          SETTINGS.NEWTAB_TIME_FONT_SIZE_DEFAULT,
          SETTINGS.NEWTAB_TIME_FONT_SIZE_MIN,
          SETTINGS.NEWTAB_TIME_FONT_SIZE_MAX
        )]
      }
    };
  }

  function getSliderMarkPercent(value: number, min: number, max: number): number {
    return max > min ? Math.round(((value - min) / (max - min)) * 10000) / 100 : 0;
  }

  function buildWallpaperPanelHeaderState(): WallpaperPanelState['header'] {
    return {
      title: t('newtab_appearance_settings_title', 'Appearance settings'),
      moreSettingsLabel: t('newtab_more_settings', 'More settings'),
      moreSettingsUrl: buildAppearanceSettingsUrl(),
      helpPrompt: t('newtab_help_footer_prompt', 'Not sure what an option does?'),
      helpText: t('newtab_help_footer_action', 'Visit the Help Center'),
      helpUrl: ''
    };
  }

  function getWallpaperAppearancePreviewUrl(mode: AppearanceMode): string {
    // Global covers every page, so it keeps the shared previews; New Tab gets miniature New Tabs.
    if (getThemeScope() !== 'home') {
      return getRuntimeAssetUrl(`assets/images/${mode}.svg`);
    }
    // Following "Global" looks like whatever Global is set to, not like following the system.
    const previewMode = mode === 'system' ? getGlobalThemeMode() : mode;
    return getRuntimeAssetUrl(`assets/images/newtab-${previewMode}.svg`);
  }

  function buildWallpaperThemeState(): WallpaperPanelState['theme'] {
    const scope: ThemeScope = panelUi.state.pendingThemeScope || (getThemeScope() === 'home' ? 'home' : 'global');
    const themeMode = getThemeMode();
    // While the options slide between scopes they keep the labels they left with.
    const modeLabels = panelUi.state.heldModeLabels || getAppearanceModeLabels(t, getThemeScope());
    return {
      title: t('settings_theme_title', 'Theme mode'),
      infoLabel: t('newtab_theme_scope_help_label', 'Theme scope info'),
      infoTooltip: t(
        'newtab_theme_scope_help',
        'Global: the default theme for all pages.\nNew Tab: applies only to the new tab page. Choose Follow "Global" to keep it in sync.'
      ),
      scope: {
        active: scope,
        label: t('newtab_theme_scope_label', 'Theme scope'),
        options: THEME_SCOPES.map((value) => {
          const label = value === 'home'
            ? t('newtab_theme_scope_home', 'New Tab')
            : t('newtab_theme_scope_global', 'Global');
          return {
            value,
            label,
            ariaLabel: formatMessage(
              'newtab_theme_scope_select_label',
              'Apply theme changes to {scope}',
              { scope: label }
            )
          };
        })
      },
      modes: WALLPAPER_APPEARANCE_MODES.map((mode) => ({
        mode,
        selected: mode === themeMode,
        label: modeLabels[mode],
        imageUrl: getWallpaperAppearancePreviewUrl(mode),
        // Marks the card that hands the choice back to Lumno's global setting.
        badgeUrl: mode === 'system' && getThemeScope() === 'home'
          ? getRuntimeAssetUrl('assets/images/lumno.png')
          : '',
        ariaLabel: formatMessage('mode_switch_title', '{name}: switch to {mode} mode', {
          name: 'Lumno',
          mode: modeLabels[mode]
        })
      }))
    };
  }

  function buildWallpaperSearchState(): WallpaperPanelState['search'] {
    const topContentMode = settings.get(newtabTopContentMode);
    const timeFont = SETTINGS.getNewtabTimeFont(settings.get(newtabTimeFont));
    const timeFontWeight = SETTINGS.resolveNewtabTimeFontWeight(timeFont.id, settings.get(newtabTimeFontWeight));
    const timeFontTitle = t('newtab_time_font_title', 'Time font');
    const timeFontSize = preview.get(newtabTimeFontSize);
    const timeOpacity = preview.get(newtabTimeOpacity);
    const timeInkTitle = t('newtab_time_ink_title', 'Time color');
    const width = normalizeSearchWidthValue(getSearchWidth());
    const timeVisible = topContentMode === 'time';
    const autoFocusTitle = t('newtab_input_auto_focus_title', 'Automatically focus input');
    const topContentTitle = t('settings_newtab_wordmark_title', 'Content above the search bar');
    const secondsTitle = t('newtab_time_show_seconds_title', 'Show seconds');
    const twelveHourTitle = t('newtab_time_12_hour_title', '12-hour clock');
    return {
      title: t('newtab_search_section_title', 'Search box'),
      width: {
        label: t('newtab_search_width_title', 'Search box width'),
        ariaLabel: t('newtab_search_width_aria', 'Adjust New Tab search box width'),
        value: width,
        min: getSearchWidthMin(),
        max: getSearchWidthMax(),
        suffix: ' px',
        valueText: formatSearchWidthValue(width)
      },
      autoFocus: {
        title: autoFocusTitle,
        infoLabel: t('newtab_input_auto_focus_help_label', 'Input auto-focus info'),
        infoTooltip: t(
          'newtab_input_auto_focus_help',
          'If you prefer to use the browser’s native address bar, turn this option off. The extension URL will no longer appear in the address bar.'
        ),
        toggle: buildPanelToggle(getInputAutoFocusEnabled(), autoFocusTitle)
      },
      topContent: {
        title: topContentTitle,
        tabs: {
          active: topContentMode,
          label: topContentTitle,
          options: withAriaLabels<TopContentMode>([
            { value: 'brand', label: t('newtab_top_content_brand', 'Brand') },
            { value: 'time', label: t('newtab_top_content_time', 'Time') },
            { value: 'off', label: t('newtab_top_content_off', 'Hide') }
          ])
        }
      },
      timeFont: {
        visible: timeVisible,
        title: timeFontTitle,
        ariaLabel: timeFontTitle,
        value: timeFont.id,
        options: SETTINGS.NEWTAB_TIME_FONTS.map((font) => ({ value: font.id, label: font.label }))
      },
      timeWeight: {
        visible: timeVisible,
        label: t('newtab_time_font_weight_title', 'Time font weight'),
        value: timeFontWeight,
        min: timeFont.minWeight,
        max: timeFont.maxWeight,
        resetLabel: t('newtab_time_font_weight_reset', 'Reset time font weight'),
        resetVisible: timeFontWeight !== timeFont.defaultWeight
      },
      timeSize: {
        visible: timeVisible,
        label: t('newtab_time_font_size_title', 'Time size'),
        value: timeFontSize,
        min: SETTINGS.NEWTAB_TIME_FONT_SIZE_MIN,
        max: SETTINGS.NEWTAB_TIME_FONT_SIZE_MAX,
        suffix: ' px',
        resetLabel: t('newtab_time_font_size_reset', 'Reset time size'),
        resetVisible: timeFontSize !== SETTINGS.NEWTAB_TIME_FONT_SIZE_DEFAULT
      },
      timeOpacity: {
        visible: timeVisible,
        label: t('newtab_time_opacity_title', 'Time opacity'),
        value: timeOpacity,
        min: SETTINGS.NEWTAB_TIME_OPACITY_MIN,
        max: SETTINGS.NEWTAB_TIME_OPACITY_MAX,
        suffix: '%',
        valueText: `${timeOpacity}%`,
        resetLabel: t('newtab_time_opacity_reset', 'Reset time opacity'),
        resetVisible: timeOpacity !== SETTINGS.NEWTAB_TIME_OPACITY_DEFAULT
      },
      timeInk: {
        visible: timeVisible,
        title: timeInkTitle,
        tabs: {
          active: settings.get(newtabTimeInk),
          label: timeInkTitle,
          options: withAriaLabels<TimeInk>([
            { value: 'auto', label: t('newtab_time_ink_auto', 'Auto') },
            { value: 'light', label: t('newtab_time_ink_light', 'Light') },
            { value: 'dark', label: t('newtab_time_ink_dark', 'Dark') }
          ])
        }
      },
      seconds: {
        visible: timeVisible,
        title: secondsTitle,
        toggle: buildPanelToggle(settings.get(newtabTimeSecondsVisible), secondsTitle)
      },
      twelveHour: {
        visible: timeVisible,
        title: twelveHourTitle,
        toggle: buildPanelToggle(settings.get(newtabTime12Hour), twelveHourTitle)
      }
    };
  }

  // Segment options whose buttons are named by their labels.
  function withAriaLabels<V extends string>(options: Array<SegmentOption<V>>): Array<SegmentOption<V>> {
    return options.map((option) => Object.assign(option, { ariaLabel: option.label }));
  }

  function buildWallpaperShortcutsState(): WallpaperPanelState['shortcuts'] {
    const enabled = Boolean(getShortcutsVisible());
    const title = t('settings_newtab_shortcuts_title', 'Shortcuts');
    const addTitle = t('settings_newtab_shortcut_add_title', 'Show “+”');
    const dockTitle = t(
      'settings_newtab_shortcut_dock_magnification_title',
      'macOS Dock-style magnification'
    );
    const size = normalizeShortcutSizeValue(getShortcutSize());
    const gap = normalizeShortcutGapValue(getShortcutGap());
    return {
      enabled,
      title,
      toggle: buildPanelToggle(enabled, title),
      add: { title: addTitle, toggle: buildPanelToggle(getShortcutAddVisible(), addTitle) },
      dock: { title: dockTitle, toggle: buildPanelToggle(getShortcutDockMagnificationEnabled(), dockTitle) },
      columns: {
        label: t('settings_newtab_shortcut_columns_title', 'Shortcuts per row'),
        value: normalizeShortcutColumnsValue(getShortcutColumns()),
        min: getShortcutColumnsMin(),
        max: getShortcutColumnsMax()
      },
      size: {
        label: t('settings_newtab_shortcut_size_title', 'Shortcut size'),
        value: size,
        min: getShortcutLayoutMin(shortcutSizeConfig, 48),
        max: getShortcutLayoutMax(shortcutSizeConfig, 48, 112),
        suffix: ' px',
        valueText: `${size} px`,
        resetLabel: t('settings_newtab_shortcut_size_reset', 'Reset shortcut size'),
        resetVisible: size !== getShortcutLayoutDefault(shortcutSizeConfig, 48, 112, 64)
      },
      gap: {
        label: t('settings_newtab_shortcut_gap_title', 'Shortcut spacing'),
        value: gap,
        min: getShortcutLayoutMin(shortcutGapConfig, 0),
        max: getShortcutLayoutMax(shortcutGapConfig, 0, 24),
        suffix: ' px',
        valueText: `${gap} px`,
        resetLabel: t('settings_newtab_shortcut_gap_reset', 'Reset shortcut spacing'),
        resetVisible: gap !== getShortcutLayoutDefault(shortcutGapConfig, 0, 24, 4)
      }
    };
  }

  function getWallpaperSelectLabel(name: string): string {
    return formatMessage('newtab_wallpaper_select_label', 'Select {name}', { name });
  }

  function buildWallpaperTileState(item: WallpaperItem, selectedTileId: string): TileState {
    return {
      id: item.id,
      thumbnailUrl: getWallpaperThumbnailUrl(item),
      selected: item.id === selectedTileId,
      label: getWallpaperSelectLabel(getWallpaperDisplayName(item))
    };
  }

  function getLocalWallpaperItems(): WallpaperItem[] {
    return [...library.state.uploads]
      .filter((item) => Boolean(item))
      .sort((a, b) => (a.updatedAt || 0) - (b.updatedAt || 0));
  }

  function buildLocalWallpaperState(label: string, selectedTileId: string): WallpaperPanelState['wallpaper']['local'] {
    return {
      label,
      deleteLabel: t('newtab_wallpaper_delete_local', 'Delete imported wallpaper'),
      upload: {
        label: t('newtab_wallpaper_add_local', 'Add local wallpaper'),
        loading: panelUi.state.importing,
        full: library.isFull()
      },
      tiles: getLocalWallpaperItems().map((item) => buildWallpaperTileState(item, selectedTileId))
    };
  }

  function buildWallpaperEffectSliderState(
    labelInfo: { labelKey: string; fallback: string },
    value: unknown,
    visible: boolean,
    max: number,
    percent: boolean
  ): SliderState & { visible: boolean } {
    const number = Number(value);
    const normalizedValue = Number.isFinite(number) ? number : 0;
    return {
      label: t(labelInfo.labelKey, labelInfo.fallback),
      value: normalizedValue,
      min: 0,
      max,
      visible,
      disabled: !visible,
      suffix: percent ? '%' : '',
      valueText: percent ? `${normalizedValue}%` : String(normalizedValue)
    };
  }

  function buildWallpaperEffectState(): WallpaperPanelState['wallpaper']['effect'] {
    const prefs = getWallpaperEffectPrefsForEditMode();
    const visibility = getWallpaperEffectControlVisibility(prefs);
    const title = t('newtab_wallpaper_effect_title', 'Wallpaper filter');
    const inkTitle = t('newtab_wallpaper_effect_ink_title', 'Sample tones');
    const blockMax = prefs.type === 'blocks' ? BLOCK_PARAMETER_MAX : 100;
    const crtSlider = (key: 'crtBloom' | 'crtRgbOffset' | 'crtCurvature', labelKey: string, fallback: string) => buildWallpaperEffectSliderState(
      { labelKey, fallback },
      getCrtParameterPercent(key, prefs[key]),
      visibility[key],
      100,
      true
    );
    return {
      label: title,
      select: {
        ariaLabel: title,
        value: prefs.type,
        options: NEWTAB_WALLPAPER_EFFECT_TYPES.map((item) => ({
          value: item.type,
          label: getWallpaperEffectLabel(item.type)
        }))
      },
      inkTone: {
        visible: visibility.inkTone,
        label: inkTitle,
        tabs: {
          active: getWallpaperEffectInkToneForUi(prefs),
          label: inkTitle,
          options: NEWTAB_WALLPAPER_EFFECT_INK_TONES.map((item) => {
            const label = getWallpaperEffectInkToneLabel(item.tone);
            return {
              value: item.tone,
              label,
              ariaLabel: formatMessage(
                'newtab_wallpaper_effect_ink_select_label',
                'Sample {tone} for dots or characters',
                { tone: label }
              )
            };
          })
        }
      },
      sliders: {
        strength: buildWallpaperEffectSliderState(
          getWallpaperEffectStrengthLabel(prefs),
          prefs.type === 'crt' ? getCrtParameterPercent('crtStrength', prefs.crtStrength) : prefs.strength,
          visibility.strength,
          100,
          prefs.type === 'crt'
        ),
        size: buildWallpaperEffectSliderState(
          getWallpaperEffectSizeLabel(prefs),
          prefs.type === 'blocks' ? prefs.blockSize : prefs.size,
          visibility.size,
          blockMax,
          false
        ),
        spacing: buildWallpaperEffectSliderState(
          getWallpaperEffectSpacingLabel(prefs),
          Math.round(clampNumber(prefs.spacing, 0, prefs.type === 'blocks' ? 5 : 100)),
          visibility.spacing,
          blockMax,
          true
        ),
        texture: buildWallpaperEffectSliderState(
          getWallpaperEffectTextureLabel(),
          prefs.texture,
          visibility.texture,
          100,
          false
        ),
        crtBloom: crtSlider('crtBloom', 'newtab_wallpaper_effect_crt_bloom', 'Bloom'),
        crtRgbOffset: crtSlider('crtRgbOffset', 'newtab_wallpaper_effect_crt_rgb_offset', 'RGB offset'),
        crtCurvature: crtSlider('crtCurvature', 'newtab_wallpaper_effect_crt_curvature', 'Screen curvature')
      }
    };
  }

  function buildWallpaperSectionState(): WallpaperPanelState['wallpaper'] {
    const enabled = hasAnyWallpaperEnabled();
    const selectedId = getWallpaperSelectionIdForUi();
    const split = Boolean(choice.state.prefs && choice.state.prefs.sameForModes === false);
    const builtInLabel = t('newtab_wallpaper_builtin_section', 'Built-in');
    const localLabel = t('newtab_wallpaper_local_section', 'Local');
    const sourceLabel = t('newtab_wallpaper_source_title', 'Source');
    return {
      title: t('newtab_wallpaper_title', 'Wallpaper'),
      enabled,
      toggle: buildPanelToggle(enabled, t('newtab_wallpaper_toggle_label', 'Toggle wallpaper')),
      activeTab: panelUi.state.tab,
      modeSync: {
        title: t('newtab_wallpaper_mode_sync_title', 'Match light and dark mode'),
        toggle: buildPanelToggle(
          !split,
          t('newtab_wallpaper_mode_sync_toggle_label', 'Use the same wallpaper for light and dark mode')
        )
      },
      mode: {
        visible: split,
        label: t('newtab_wallpaper_mode_row_title', 'Mode'),
        tabs: {
          active: normalizeWallpaperMode(choice.state.editMode),
          label: t('newtab_wallpaper_mode_tabs_label', 'Wallpaper color mode'),
          options: NEWTAB_WALLPAPER_MODES.map((mode) => ({
            value: mode,
            label: mode === NEWTAB_WALLPAPER_MODE_DARK
              ? t('newtab_wallpaper_dark_mode_tab', 'Dark')
              : t('newtab_wallpaper_light_mode_tab', 'Light'),
            ariaLabel: formatMessage(
              'newtab_wallpaper_mode_select_label',
              'Edit {mode} wallpaper',
              { mode: getWallpaperModeLabel(mode) }
            )
          }))
        }
      },
      source: {
        label: sourceLabel,
        tabs: {
          active: panelUi.state.tab,
          label: sourceLabel,
          options: withAriaLabels<WallpaperSourceTab>([
            { value: 'built-in', label: builtInLabel },
            { value: 'local', label: localLabel }
          ])
        }
      },
      builtIn: {
        label: builtInLabel,
        tiles: NEWTAB_WALLPAPER_OPTIONS.map((item) => Object.assign(
          buildWallpaperTileState(item, selectedId),
          { path: getWallpaperLocalPath(item) }
        ))
      },
      local: buildLocalWallpaperState(localLabel, selectedId),
      overlay: {
        label: t('newtab_wallpaper_overlay_opacity', 'Mask effect'),
        value: overlay.getOpacityForCurrentMode(),
        min: 0,
        max: 100
      },
      effect: buildWallpaperEffectState()
    };
  }

  // The liquid material's tint sliders, one per theme, in percent of the material's own.
  function buildLiquidGlassTintState(visible: boolean): WallpaperPanelState['glassStyle']['tint'] {
    const slider = (setting: typeof newtabLiquidGlassTintLight, label: string, resetLabel: string) => {
      const value = preview.get(setting);
      return {
        label,
        value,
        min: SETTINGS.NEWTAB_LIQUID_GLASS_TINT_MIN,
        max: SETTINGS.NEWTAB_LIQUID_GLASS_TINT_MAX,
        step: 5,
        suffix: '%',
        valueText: `${value}%`,
        resetLabel,
        resetVisible: value !== SETTINGS.NEWTAB_LIQUID_GLASS_TINT_DEFAULT
      };
    };
    return {
      visible,
      title: t('settings_newtab_liquid_glass_tint_title', 'Tint opacity'),
      infoTooltip: t(
        'settings_newtab_liquid_glass_tint_desc',
        'How much tint liquid glass keeps in each theme. Lower is clearer; at 0% only the blur and the edge remain.'
      ),
      light: slider(
        newtabLiquidGlassTintLight,
        t('settings_newtab_liquid_glass_tint_light', 'Light'),
        t('settings_newtab_liquid_glass_tint_light_reset', 'Reset light tint')
      ),
      dark: slider(
        newtabLiquidGlassTintDark,
        t('settings_newtab_liquid_glass_tint_dark', 'Dark'),
        t('settings_newtab_liquid_glass_tint_dark_reset', 'Reset dark tint')
      )
    };
  }

  // The panel's state, once its actions exist.
  function buildWallpaperPanelState(): WallpaperPanelState | null {
    const actions = panelActions;
    if (!actions) {
      return null;
    }
    const glassStyleValue = getGlassStyle();
    const glassAdaptiveTitle = t('settings_newtab_glass_adaptive_title', 'Adapt material to wallpaper');
    return {
      actions,
      open: panelUi.state.open,
      panelLabel: t('settings_tab_appearance', 'Appearance'),
      button: { active: Boolean(choice.state.shownId), label: getWallpaperButtonLabel() },
      header: buildWallpaperPanelHeaderState(),
      theme: buildWallpaperThemeState(),
      glassStyle: {
        sectionTitle: t('newtab_style_section_title', 'Style'),
        title: t('settings_newtab_glass_style_title', 'Material'),
        infoTooltip: t('settings_newtab_glass_style_desc', 'Change the material of New Tab UI elements.'),
        ariaLabel: t('settings_newtab_glass_style_title', 'Material'),
        value: glassStyleValue,
        options: [
          { value: 'none', label: t('settings_newtab_glass_style_none', 'Default') },
          { value: 'frosted', label: t('settings_newtab_glass_style_frosted', 'Frosted glass'), badge: 'Beta' },
          { value: 'liquid', label: t('settings_newtab_glass_style_liquid', 'Liquid glass'), badge: 'Beta' }
        ],
        adaptive: {
          visible: glassStyleValue !== 'none',
          title: glassAdaptiveTitle,
          infoTooltip: t('settings_newtab_glass_adaptive_desc', 'In light mode, the material turns dark over darker wallpapers to keep text legible. When off, the material always matches the New Tab theme.'),
          toggle: buildPanelToggle(getGlassAdaptive(), glassAdaptiveTitle)
        },
        tint: buildLiquidGlassTintState(glassStyleValue === 'liquid')
      },
      search: buildWallpaperSearchState(),
      shortcuts: buildWallpaperShortcutsState(),
      wallpaper: buildWallpaperSectionState(),
      favicon: buildNewtabFaviconState()
    };
  }

  // What changes the panel's height: a change here animates the resize.
  function getWallpaperPanelLayoutKey(state: WallpaperPanelState): string {
    const wallpaper = state.wallpaper;
    return JSON.stringify([
      wallpaper.activeTab,
      wallpaper.mode.visible ? wallpaper.mode.tabs.active : '',
      wallpaper.local.tiles.length
    ]);
  }

  // The panel's actions, and the state and layout last drawn.
  let panelActions: WallpaperPanelActions | null = null;
  let drawnState: WallpaperPanelState | null = null;
  let drawnLayoutKey = '';
  // The state the panel draws, from its first draw on.
  let panelStateStore: Store<WallpaperPanelStateSlot> | null = null;

  // Draws the panel for the first time, with the actions its controls call.
  function mountWallpaperPanel(actions: WallpaperPanelActions): void {
    panelActions = actions;
    const state = buildWallpaperPanelState();
    if (!state) {
      return;
    }
    drawnState = state;
    drawnLayoutKey = getWallpaperPanelLayoutKey(state);
    panelStateStore = createViewStore<WallpaperPanelStateSlot>({ state });
    panelView.mount(createWallpaperViewController({
      documentObj: document,
      model: createWallpaperPanelModel(),
      state: panelStateStore
    }));
  }

  // Rebuilds the panel state and renders it; while the panel is open the DOM is current when
  // this returns. A closed panel waits for its next open, and only its button, which stays on
  // the page, follows the state at once: the New Tab start-up changes the state many times,
  // and drawing the whole hidden panel for each change held the page back.
  function renderWallpaperPanelState(): void {
    if (!panelView.controller) {
      return;
    }
    if (!panelUi.state.open) {
      wallpaperPanelDrawPending = true;
      syncClosedWallpaperButton();
      return;
    }
    drawWallpaperPanelState();
  }

  // The button's attributes as the view draws them; React leaves an attribute alone while its
  // value matches the last render, so the DOM set here stays right until the next draw.
  function syncClosedWallpaperButton(): void {
    if (!panelView.button) {
      return;
    }
    const label = getWallpaperButtonLabel();
    const active = choice.state.shownId ? 'true' : 'false';
    if (label) {
      panelView.button.setAttribute('aria-label', label);
    } else {
      panelView.button.removeAttribute('aria-label');
    }
    panelView.button.setAttribute('aria-pressed', active);
    panelView.button.setAttribute('data-active', active);
  }

  function drawWallpaperPanelState(): void {
    const stateStore = panelStateStore;
    const state = stateStore ? buildWallpaperPanelState() : null;
    if (!stateStore || !state) {
      return;
    }
    const previous = wallpaperPanelDrawPending ? null : drawnState;
    wallpaperPanelDrawPending = false;
    const layoutKey = getWallpaperPanelLayoutKey(state);
    const layoutChanged = Boolean(previous) && layoutKey !== drawnLayoutKey;
    drawnState = state;
    drawnLayoutKey = layoutKey;
    // Rows that show or hide (mode, effect controls) animate their own height
    // through .x-nt-panel-collapsible.
    const apply = () => stateStore.setState({ state });
    if (layoutChanged) {
      animateWallpaperPanelResize(apply);
      return;
    }
    apply();
  }

  function getWallpaperPanelRefs(): Readonly<Partial<Record<string, HTMLElement>>> {
    return panelView.controller ? panelView.controller.getRefs() : {};
  }

  // Overlay and filter sliders snap to their marks while dragged.
  function getWallpaperStyleSliderValue(
    value: unknown,
    fallbackValue: unknown,
    change: SliderChange | null | undefined,
    snap: boolean
  ): number {
    return change && change.dragging && snap
      ? snapWallpaperOverlaySliderValue(value)
      : normalizeWallpaperOverlayOpacity(value, fallbackValue);
  }

  function buildAppearanceSettingsUrl(): string {
    if (extensionRoutes && typeof extensionRoutes.buildOptionsUrl === 'function') {
      return extensionRoutes.buildOptionsUrl(chrome, 'appearance');
    }
    if (chrome && chrome.runtime && typeof chrome.runtime.getURL === 'function') {
      return `${chrome.runtime.getURL('src/options/options.html')}#appearance`;
    }
    try {
      return new URL('../options/options.html#appearance', document.baseURI || window.location.href).toString();
    } catch {
      return '../options/options.html#appearance';
    }
  }


  // The panel draws whatever it shows as soon as that changes.
  panelUi.store.subscribe(() => renderWallpaperPanelState());
  library.store.subscribe(() => renderWallpaperPanelState());
  choice.store.subscribe(() => renderWallpaperPanelState());
  overlay.store.subscribe(() => renderWallpaperPanelState());
  effectPrefsStore.subscribe(() => renderWallpaperPanelState());
  faviconStore.subscribe(() => renderWallpaperPanelState());
  // The settings the panel shows, whoever changed them, and the sliders' previews.
  settings.subscribe(
    [
      ...NEWTAB_TOP_CONTENT_SETTINGS,
      ...NEWTAB_SHORTCUT_GRID_SETTINGS,
      newtabWidthMode,
      newtabSearchWidth,
      newtabInputAutoFocusEnabled,
      newtabGlassStyle,
      newtabGlassAdaptive,
      newtabLiquidGlassTintLight,
      newtabLiquidGlassTintDark
    ],
    () => renderWallpaperPanelState()
  );
  preview.store.subscribe(() => renderWallpaperPanelState());

  return {
    mountWallpaperPanel,
    getWallpaperButtonLabel,
    createWallpaperPanelModel,
    buildWallpaperPanelState,
    getWallpaperPanelLayoutKey,
    renderWallpaperPanelState,
    drawWallpaperPanelState,
    getWallpaperPanelRefs,
    getWallpaperStyleSliderValue
  };
}

type PanelState = ReturnType<typeof createPanelState>;

export { createPanelState };
export type { CrtParameterKey, PanelState, PanelStateDeps };
