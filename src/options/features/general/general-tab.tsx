// The General tab: its sections in order, with a divider between each two.
import {
  newtabOpenInNewTab,
  overlayTabPriority,
  restrictedAction,
  updateNoticeEnabled
} from '../../../domain/settings';
import type { Setting } from '../../../domain/settings/define';
import { overlayOpenInCurrentTab, overlayOpenTabsDefaultVisible, overlayOpenTabsOrder } from '../../../domain/settings/overlay-panel';
import { SettingRows } from '../../react/setting-rows';
import { GeneralGlobalSection } from './global-section';
import { GeneralNewtabSection } from './newtab-section';
import { GeneralOverlaySection } from './overlay-section';
import { GeneralShortcutsSection } from './shortcuts-section';

// Every setting the tab shows, read with the page's other startup reads.
export const GENERAL_TAB_SETTINGS: readonly Setting<unknown>[] = [
  updateNoticeEnabled,
  overlayOpenInCurrentTab,
  overlayOpenTabsDefaultVisible,
  overlayOpenTabsOrder,
  newtabOpenInNewTab,
  restrictedAction,
  overlayTabPriority
];

export function GeneralTab() {
  return (
    <SettingRows>
      {[
        <GeneralGlobalSection key="global" />,
        <GeneralOverlaySection key="overlay" />,
        <GeneralNewtabSection key="newtab" />,
        <GeneralShortcutsSection key="shortcuts" />
      ]}
    </SettingRows>
  );
}
