// The look of New Tab in the Appearance tab. Unset values stay unset, so
// opening Options does not write the defaults.
import { useMemo } from 'react';
import {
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
import { useSetting } from '../../../shared/react/use-setting';
import { useMessages, useOptionsPage } from '../../app/context';
import { saveSetting } from '../../app/save-setting';
import { SettingsRows, type SettingsRowsHandlers } from '../../react/settings-rows-view';
import { getNewtabLookRows } from './newtab-look-rows';

const TOGGLES = [newtabGlassAdaptive, newtabTimeSecondsVisible, newtabTime12Hour];

export function NewtabLookSection() {
  const { settingsStore, getViewportTopInset } = useOptionsPage();
  const t = useMessages();
  const values = {
    glassStyle: useSetting(settingsStore, newtabGlassStyle),
    glassAdaptive: useSetting(settingsStore, newtabGlassAdaptive),
    liquidTintLight: useSetting(settingsStore, newtabLiquidGlassTintLight),
    liquidTintDark: useSetting(settingsStore, newtabLiquidGlassTintDark),
    topContent: useSetting(settingsStore, newtabTopContentMode),
    timeFont: useSetting(settingsStore, newtabTimeFont),
    timeFontSize: useSetting(settingsStore, newtabTimeFontSize),
    timeSeconds: useSetting(settingsStore, newtabTimeSecondsVisible),
    time12Hour: useSetting(settingsStore, newtabTime12Hour)
  };
  const handlers = useMemo<SettingsRowsHandlers>(() => ({
    onToggle(key, checked) {
      const setting = TOGGLES.find((entry) => entry.key === key);
      if (setting) {
        saveSetting(settingsStore, setting, checked);
      }
    },
    onSelect(key, value) {
      switch (key) {
        case newtabGlassStyle.key:
          saveSetting(settingsStore, newtabGlassStyle, newtabGlassStyle.parse(value));
          break;
        case newtabTopContentMode.key:
          saveSetting(settingsStore, newtabTopContentMode, newtabTopContentMode.parse(value));
          break;
        case newtabTimeFont.key:
          saveSetting(settingsStore, newtabTimeFont, newtabTimeFont.parse(value));
          break;
      }
    },
    onSlide(key, value) {
      switch (key) {
        case newtabLiquidGlassTintLight.key:
          saveSetting(settingsStore, newtabLiquidGlassTintLight, newtabLiquidGlassTintLight.parse(value));
          break;
        case newtabLiquidGlassTintDark.key:
          saveSetting(settingsStore, newtabLiquidGlassTintDark, newtabLiquidGlassTintDark.parse(value));
          break;
        case newtabTimeFontSize.key:
          saveSetting(settingsStore, newtabTimeFontSize, newtabTimeFontSize.parse(value));
          break;
      }
    },
    getViewportTopInset
  }), [settingsStore, getViewportTopInset]);
  return <SettingsRows handlers={handlers} rows={getNewtabLookRows(t, values)} />;
}
