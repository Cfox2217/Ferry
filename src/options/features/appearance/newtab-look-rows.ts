// The rows of the New Tab look in the Appearance tab, from their values:
// the material, whether it adapts to the wallpaper and the liquid tint, what
// sits above the search box, and the clock's face, size and format.
import {
  NEWTAB_LIQUID_GLASS_TINT_DEFAULT,
  NEWTAB_LIQUID_GLASS_TINT_MAX,
  NEWTAB_LIQUID_GLASS_TINT_MIN,
  NEWTAB_TIME_FONTS,
  NEWTAB_TIME_FONT_SIZE_DEFAULT,
  NEWTAB_TIME_FONT_SIZE_MAX,
  NEWTAB_TIME_FONT_SIZE_MIN,
  newtabGlassAdaptive,
  newtabGlassStyle,
  newtabLiquidGlassTintDark,
  newtabLiquidGlassTintLight,
  newtabTime12Hour,
  newtabTimeFont,
  newtabTimeFontSize,
  newtabTimeSecondsVisible,
  newtabTopContentMode
} from '../../../domain/settings';
import type { NewtabGlassStyle } from '../../../domain/settings/newtab-page';
import type { NewtabTopContentMode } from '../../../domain/settings/newtab-time';
import type { GetMessage } from '../../options-types';
import type { SegmentedControlItemModel } from '../../react/segmented-control';
import type { SelectControlItemModel } from '../../react/select-control';
import type { SettingsRowModel } from '../../react/settings-rows-view';

interface NewtabLookValues {
  glassStyle: NewtabGlassStyle;
  glassAdaptive: boolean;
  liquidTintLight: number;
  liquidTintDark: number;
  topContent: NewtabTopContentMode;
  timeFont: string;
  timeFontSize: number;
  timeSeconds: boolean;
  time12Hour: boolean;
}

function getGlassStyleItems(t: GetMessage): SelectControlItemModel[] {
  const styles: readonly NewtabGlassStyle[] = ['none', 'frosted', 'liquid'];
  return styles.map((style) => {
    switch (style) {
      case 'none':
        return { value: style, labelKey: 'settings_newtab_glass_style_none', label: t('settings_newtab_glass_style_none', '默认') };
      case 'frosted':
        return {
          value: style,
          labelKey: 'settings_newtab_glass_style_frosted',
          label: t('settings_newtab_glass_style_frosted', '亚克力'),
          badge: 'Beta'
        };
      case 'liquid':
        return {
          value: style,
          labelKey: 'settings_newtab_glass_style_liquid',
          label: t('settings_newtab_glass_style_liquid', '液态玻璃'),
          badge: 'Beta'
        };
    }
  });
}

function getTopContentItems(t: GetMessage): SegmentedControlItemModel[] {
  const modes: readonly NewtabTopContentMode[] = ['brand', 'time', 'off'];
  return modes.map((mode) => {
    switch (mode) {
      case 'brand':
        return { value: mode, labelKey: 'newtab_top_content_brand', label: t('newtab_top_content_brand', '品牌标识') };
      case 'time':
        return { value: mode, labelKey: 'newtab_top_content_time', label: t('newtab_top_content_time', '时间') };
      case 'off':
        return { value: mode, labelKey: 'newtab_top_content_off', label: t('newtab_top_content_off', '隐藏') };
    }
  });
}

// The liquid material's tint under each theme, in percent of the material's own.
function getLiquidTintRows(t: GetMessage, values: NewtabLookValues): SettingsRowModel[] {
  const min = NEWTAB_LIQUID_GLASS_TINT_MIN;
  const max = NEWTAB_LIQUID_GLASS_TINT_MAX;
  const tintSlider = (theme: 'light' | 'dark'): SettingsRowModel => {
    const setting = theme === 'dark' ? newtabLiquidGlassTintDark : newtabLiquidGlassTintLight;
    const title = theme === 'dark'
      ? t('settings_newtab_liquid_glass_tint_dark', '深色')
      : t('settings_newtab_liquid_glass_tint_light', '浅色');
    return {
      type: 'slider',
      key: setting.key,
      rowId: `_x_extension_newtab_liquid_glass_tint_${theme}_row_2026_unique_`,
      subrow: true,
      title: { text: title },
      hostId: `_x_extension_newtab_liquid_glass_tint_${theme}_control_2026_unique_`,
      slider: {
        ariaLabel: `${t('settings_newtab_liquid_glass_tint_title', '着色不透明度')} · ${title}`,
        defaultValue: NEWTAB_LIQUID_GLASS_TINT_DEFAULT,
        id: `_x_extension_newtab_liquid_glass_tint_${theme}_slider_2026_unique_`,
        min,
        max,
        resetAriaLabel: theme === 'dark'
          ? t('settings_newtab_liquid_glass_tint_dark_reset', '重置深色着色不透明度')
          : t('settings_newtab_liquid_glass_tint_light_reset', '重置浅色着色不透明度'),
        resetButtonId: `_x_extension_newtab_liquid_glass_tint_${theme}_reset_2026_unique_`,
        step: 5,
        ticks: [
          { align: 'start', label: `${min}%` },
          {
            label: `${NEWTAB_LIQUID_GLASS_TINT_DEFAULT}%`,
            percent: ((NEWTAB_LIQUID_GLASS_TINT_DEFAULT - min) / (max - min)) * 100
          },
          { align: 'end', label: `${max}%` }
        ],
        value: theme === 'dark' ? values.liquidTintDark : values.liquidTintLight,
        valueSuffix: '%'
      }
    };
  };
  return [
    {
      type: 'label',
      key: 'liquid-tint',
      subrow: true,
      title: {
        text: t('settings_newtab_liquid_glass_tint_title', '着色不透明度'),
        info: t(
          'settings_newtab_liquid_glass_tint_desc',
          '液态玻璃在各深浅色模式下保留多少着色。越低越通透，0% 时只保留模糊和边缘。'
        )
      }
    },
    tintSlider('light'),
    tintSlider('dark')
  ];
}

function getTimeRows(t: GetMessage, values: NewtabLookValues): SettingsRowModel[] {
  const sizeMin = NEWTAB_TIME_FONT_SIZE_MIN;
  const sizeMax = NEWTAB_TIME_FONT_SIZE_MAX;
  const sizeDefault = NEWTAB_TIME_FONT_SIZE_DEFAULT;
  const fontTitle = t('newtab_time_font_title', '时间字体');
  const secondsTitle = t('newtab_time_show_seconds_title', '显示秒数');
  const twelveHourTitle = t('newtab_time_12_hour_title', '12 小时制');
  return [
    {
      type: 'select',
      key: newtabTimeFont.key,
      rowId: '_x_extension_newtab_time_font_row_2026_unique_',
      subrow: true,
      title: { id: '_x_extension_newtab_time_font_select_2026_unique__title', text: fontTitle },
      select: {
        id: '_x_extension_newtab_time_font_select_2026_unique_',
        // Proper face names come straight from settings; the system face's
        // label is localized.
        items: NEWTAB_TIME_FONTS.map((font) => ({
          value: font.id,
          label: font.labelKey ? t(font.labelKey, font.label) : font.label,
          labelKey: font.labelKey
        })),
        labelledBy: '_x_extension_newtab_time_font_select_2026_unique__title',
        value: values.timeFont
      }
    },
    {
      type: 'slider',
      key: newtabTimeFontSize.key,
      rowId: '_x_extension_newtab_time_font_size_row_2026_unique_',
      subrow: true,
      title: { text: t('newtab_time_font_size_title', '时间字号') },
      hostId: '_x_extension_newtab_time_font_size_control_2026_unique_',
      slider: {
        ariaLabel: t('newtab_time_font_size_title', 'Time size'),
        defaultValue: sizeDefault,
        id: '_x_extension_newtab_time_font_size_slider_2026_unique_',
        min: sizeMin,
        max: sizeMax,
        resetAriaLabel: t('newtab_time_font_size_reset', 'Reset time size'),
        resetButtonId: '_x_extension_newtab_time_font_size_reset_2026_unique_',
        step: 1,
        ticks: [
          { align: 'start', label: String(sizeMin) },
          { label: String(sizeDefault), percent: ((sizeDefault - sizeMin) / (sizeMax - sizeMin)) * 100 },
          { align: 'end', label: String(sizeMax) }
        ],
        value: values.timeFontSize,
        valueSuffix: ' px'
      }
    },
    {
      type: 'toggle',
      key: newtabTimeSecondsVisible.key,
      rowId: '_x_extension_newtab_time_seconds_row_2026_unique_',
      subrow: true,
      title: { text: secondsTitle },
      toggle: {
        id: '_x_extension_newtab_time_seconds_toggle_2026_unique_',
        checked: values.timeSeconds,
        ariaLabel: secondsTitle,
        ariaLabelKey: 'newtab_time_show_seconds_title'
      }
    },
    {
      type: 'toggle',
      key: newtabTime12Hour.key,
      rowId: '_x_extension_newtab_time_12_hour_row_2026_unique_',
      subrow: true,
      title: { text: twelveHourTitle },
      toggle: {
        id: '_x_extension_newtab_time_12_hour_toggle_2026_unique_',
        checked: values.time12Hour,
        ariaLabel: twelveHourTitle,
        ariaLabelKey: 'newtab_time_12_hour_title'
      }
    }
  ];
}

function getNewtabLookRows(t: GetMessage, values: NewtabLookValues): SettingsRowModel[] {
  const glassAdaptiveTitle = t('settings_newtab_glass_adaptive_title', '随壁纸调整材质深浅');
  const topContentTitle = t('settings_newtab_wordmark_title', '搜索框上方内容');
  return [
    { type: 'header', key: 'header', title: t('settings_newtab_section_title', '新标签页') },
    {
      type: 'select',
      key: newtabGlassStyle.key,
      compact: false,
      title: { id: '_x_extension_newtab_glass_style_select_2026_unique__title', text: t('settings_newtab_glass_style_title', '材质') },
      description: t('settings_newtab_glass_style_desc', '更换新标签页 UI 元素的材质'),
      select: {
        id: '_x_extension_newtab_glass_style_select_2026_unique_',
        items: getGlassStyleItems(t),
        labelledBy: '_x_extension_newtab_glass_style_select_2026_unique__title',
        value: values.glassStyle
      }
    },
    {
      // Adapting to the wallpaper only matters while a glass material is on.
      type: 'reveal',
      key: 'glass-adaptive',
      id: '_x_extension_newtab_glass_adaptive_subrows_2026_unique_',
      expanded: values.glassStyle !== 'none',
      rows: [{
        type: 'toggle',
        key: newtabGlassAdaptive.key,
        rowId: '_x_extension_newtab_glass_adaptive_row_2026_unique_',
        subrow: true,
        title: { text: glassAdaptiveTitle },
        description: t(
          'settings_newtab_glass_adaptive_desc',
          '浅色模式下，壁纸较暗时材质改用深色，让文字保持清晰。关闭后，材质始终与新标签页的深浅色一致。'
        ),
        toggle: {
          id: '_x_extension_newtab_glass_adaptive_toggle_2026_unique_',
          checked: values.glassAdaptive,
          ariaLabel: glassAdaptiveTitle,
          ariaLabelKey: 'settings_newtab_glass_adaptive_title'
        }
      }]
    },
    {
      // The tint sliders belong to the liquid material alone.
      type: 'reveal',
      key: 'liquid-tint',
      id: '_x_extension_newtab_liquid_glass_tint_subrows_2026_unique_',
      expanded: values.glassStyle === 'liquid',
      rows: getLiquidTintRows(t, values)
    },
    {
      type: 'segmented',
      key: newtabTopContentMode.key,
      title: { text: topContentTitle },
      groupId: '_x_extension_newtab_top_content_tabs_wrap_2026_unique_',
      ariaLabel: topContentTitle,
      groupClassName: '_x_extension_top_content_tabs_2026_unique_',
      segmented: { activeValue: values.topContent, dataAttribute: 'data-newtab-top-content', items: getTopContentItems(t) }
    },
    {
      // The clock's own options only matter while New Tab shows the time.
      type: 'reveal',
      key: 'time',
      id: '_x_extension_newtab_time_subrows_2026_unique_',
      expanded: values.topContent === 'time',
      rows: getTimeRows(t, values)
    }
  ];
}

export { getNewtabLookRows };
export type { NewtabLookValues };
