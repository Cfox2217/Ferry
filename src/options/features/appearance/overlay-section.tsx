// The Appearance tab's webpage overlay section: the panel's size and its
// local fonts. The fonts are this device's own; the list of installed fonts
// is read once when the section first shows.
import { useEffect, useMemo, useState } from 'react';
import {
  normalizeOverlayFontFamily,
  normalizeOverlayFontLabels,
  overlayFontFallback,
  overlayFontFamily,
  overlayFontLabels,
  overlaySizeMode
} from '../../../domain/settings/overlay-panel';
import { useSetting } from '../../../shared/react/use-setting';
import { useMessages, useOptionsPage } from '../../app/context';
import { saveSetting } from '../../app/save-setting';
import { listInstalledFonts } from '../../options-installed-fonts';
import {
  AppearanceOverlaySection as AppearanceOverlayView,
  type AppearanceOverlaySectionHandlers
} from '../../react/appearance-overlay-section';
import { getFontLabel, getOverlayModel, type OverlayValues } from './overlay-rows';

// The installed fonts by name; null until read, and when the read failed.
function useInstalledFonts(): ReadonlyMap<string, string> | null {
  const [fonts, setFonts] = useState<ReadonlyMap<string, string> | null>(null);
  useEffect(() => {
    let active = true;
    void listInstalledFonts().then((list) => {
      const entries = new Map<string, string>();
      list.forEach((font) => {
        const family = font.fontId.trim();
        if (family && !entries.has(family)) {
          entries.set(family, font.displayName.trim() || family);
        }
      });
      // An empty list means the read failed, not that no font is installed.
      if (active) setFonts(entries.size ? entries : null);
    });
    return () => {
      active = false;
    };
  }, []);
  return fonts;
}

export function AppearanceOverlaySection() {
  const { settingsStore, browserFamily, getViewportTopInset } = useOptionsPage();
  const t = useMessages();
  const values: OverlayValues = {
    sizeMode: useSetting(settingsStore, overlaySizeMode),
    fontFamily: useSetting(settingsStore, overlayFontFamily),
    fontFallback: useSetting(settingsStore, overlayFontFallback),
    fontLabels: useSetting(settingsStore, overlayFontLabels),
    installedFonts: useInstalledFonts(),
    fontsUnsupported: browserFamily === 'firefox'
  };

  const { fontFamily, fontFallback, fontLabels, installedFonts } = values;
  const handlers = useMemo<AppearanceOverlaySectionHandlers>(() => {
    // A font is saved with its display name beside it, so another page (or
    // a device without the font) can still name it.
    function changeFont(key: string, value: string): void {
      const family = normalizeOverlayFontFamily(value);
      const setting = key === overlayFontFamily.key ? overlayFontFamily : key === overlayFontFallback.key ? overlayFontFallback : null;
      if (!setting) {
        return;
      }
      const label = family ? getFontLabel({ installedFonts, fontLabels }, family) : '';
      const chosen = setting === overlayFontFamily ? [family, fontFallback] : [fontFamily, family];
      const labels = normalizeOverlayFontLabels(family ? { ...fontLabels, [family]: label } : fontLabels, chosen);
      void settingsStore.setMany([[setting, family], [overlayFontLabels, labels]]).catch(() => {});
    }
    return {
      rows: {
        onToggle() {},
        onSelect(key, value) {
          if (key === overlaySizeMode.key) {
            saveSetting(settingsStore, overlaySizeMode, overlaySizeMode.parse(value));
          }
        },
        onSlide() {},
        getViewportTopInset
      },
      onFont: changeFont,
      onFontReset: (key) => changeFont(key, '')
    };
  }, [settingsStore, getViewportTopInset, fontFamily, fontFallback, fontLabels, installedFonts]);

  return <AppearanceOverlayView handlers={handlers} model={getOverlayModel(t, values)} />;
}
