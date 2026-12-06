// The Appearance tab: the global section, the webpage overlay section, and
// New Tab's look and layout under one section.
import { Fragment } from 'react';
import {
  bookmarkColumns,
  bookmarkCount,
  newtabGlassAdaptive,
  newtabGlassStyle,
  newtabInputAutoFocusEnabled,
  newtabLiquidGlassTintDark,
  newtabLiquidGlassTintLight,
  newtabShortcutAddVisible,
  newtabShortcutColumns,
  newtabShortcutDockMagnificationEnabled,
  newtabShortcutGap,
  newtabShortcutSize,
  newtabShortcutsVisible,
  newtabShortcutWidth,
  newtabTime12Hour,
  newtabTimeFont,
  newtabTimeFontSize,
  newtabTimeSecondsVisible,
  newtabTopContentMode
} from '../../../domain/settings';
import type { Setting } from '../../../domain/settings/define';
import {
  overlayFontFallback,
  overlayFontFamily,
  overlayFontLabels,
  overlaySizeMode
} from '../../../domain/settings/overlay-panel';
import { SettingRows } from '../../react/setting-rows';
import { AppearanceGlobalSection } from './global-section';
import { NewtabLayoutSection } from './newtab-layout-section';
import { NewtabLookSection } from './newtab-look-section';
import { AppearanceOverlaySection } from './overlay-section';

// Every setting the tab shows, read with the page's other startup reads.
export const APPEARANCE_TAB_SETTINGS: readonly Setting<unknown>[] = [
  overlaySizeMode,
  overlayFontFamily,
  overlayFontFallback,
  overlayFontLabels,
  newtabGlassStyle,
  newtabGlassAdaptive,
  newtabLiquidGlassTintLight,
  newtabLiquidGlassTintDark,
  newtabTopContentMode,
  newtabTimeFont,
  newtabTimeFontSize,
  newtabTimeSecondsVisible,
  newtabTime12Hour,
  newtabInputAutoFocusEnabled,
  newtabShortcutsVisible,
  newtabShortcutAddVisible,
  newtabShortcutDockMagnificationEnabled,
  newtabShortcutColumns,
  newtabShortcutWidth,
  newtabShortcutSize,
  newtabShortcutGap,
  bookmarkCount,
  bookmarkColumns
];

export function AppearanceTab() {
  return (
    <SettingRows>
      {[
        <AppearanceGlobalSection key="global" />,
        <AppearanceOverlaySection key="overlay" />,
        <Fragment key="newtab">
          <NewtabLookSection />
          <NewtabLayoutSection />
        </Fragment>
      ]}
    </SettingRows>
  );
}
