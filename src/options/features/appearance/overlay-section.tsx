// The Appearance tab's webpage overlay section: the panel's size.
import { useMemo } from 'react';
import { overlaySizeMode } from '../../../domain/settings/overlay-panel';
import { useSetting } from '../../../shared/react/use-setting';
import { useMessages, useOptionsPage } from '../../app/context';
import { saveSetting } from '../../app/save-setting';
import {
  AppearanceOverlaySection as AppearanceOverlayView,
  type AppearanceOverlaySectionHandlers
} from '../../react/appearance-overlay-section';
import { getOverlayModel, type OverlayValues } from './overlay-rows';

export function AppearanceOverlaySection() {
  const { settingsStore, getViewportTopInset } = useOptionsPage();
  const t = useMessages();
  const values: OverlayValues = {
    sizeMode: useSetting(settingsStore, overlaySizeMode)
  };

  const handlers = useMemo<AppearanceOverlaySectionHandlers>(() => ({
    onToggle() {},
    onSelect(key, value) {
      if (key === overlaySizeMode.key) {
        saveSetting(settingsStore, overlaySizeMode, overlaySizeMode.parse(value));
      }
    },
    onSlide() {},
    getViewportTopInset
  }), [settingsStore, getViewportTopInset]);

  return <AppearanceOverlayView handlers={handlers} model={getOverlayModel(t, values)} />;
}
