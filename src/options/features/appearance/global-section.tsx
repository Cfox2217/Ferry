// The Appearance tab's global section: the color mode gallery.
import { useMemo } from 'react';
import { useStore } from '../../../shared/react/use-store';
import { useMessages, useOptionsPage } from '../../app/context';
import { playThemeOptionClickEffect } from './theme-click-effect';
import {
  AppearanceGlobalSection as AppearanceGlobalView,
  type AppearanceGlobalSectionHandlers
} from '../../react/appearance-global-section';

const THEME_PREVIEWS = Object.freeze({
  system: '../../assets/images/system.svg',
  light: '../../assets/images/light.svg',
  dark: '../../assets/images/dark.svg'
});

export function AppearanceGlobalSection() {
  const { pageTheme } = useOptionsPage();
  const t = useMessages();
  const { mode } = useStore(pageTheme.store);
  const handlers = useMemo<AppearanceGlobalSectionHandlers>(() => ({
    onTheme(next, button) {
      playThemeOptionClickEffect(button, window);
      pageTheme.choose(next);
    }
  }), [pageTheme]);
  return (
    <AppearanceGlobalView
      handlers={handlers}
      model={{
        title: t('settings_appearance_global_section_title', '全局'),
        theme: {
          title: t('settings_theme_title', '深浅色模式'),
          picker: {
            activeMode: mode,
            options: [
              { mode: 'system', labelKey: 'settings_theme_system', label: t('settings_theme_system', '跟随系统设置'), previewSrc: THEME_PREVIEWS.system },
              { mode: 'light', labelKey: 'settings_theme_light', label: t('settings_theme_light', '浅色'), previewSrc: THEME_PREVIEWS.light },
              { mode: 'dark', labelKey: 'settings_theme_dark', label: t('settings_theme_dark', '深色'), previewSrc: THEME_PREVIEWS.dark }
            ]
          }
        }
      }}
    />
  );
}
