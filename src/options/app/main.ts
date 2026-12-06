// The Options page's entry, an ES module that runs once the markup is
// parsed: it makes the page's owners, draws the one root over the static
// skeleton theme-preload.ts painted, then starts what follows storage and
// marks the page ready once its settings are read.
import { createElement } from 'react';
import * as SETTINGS from '../../domain/settings';
import * as LumnoShortcutDisplay from '../../domain/shortcut-display';
import { getContextSettingsStore } from '../../platform/settings-store';
import { createToastController } from '../../shared/react/toast';
import * as LumnoTooltip from '../../shared/ui/tooltip';
import { APPEARANCE_TAB_SETTINGS } from '../features/appearance/appearance-tab';
import { PageTheme } from '../features/appearance/page-theme';
import { BLACKLIST_TAB_SETTINGS } from '../features/blacklist/blacklist-tab';
import { GENERAL_TAB_SETTINGS } from '../features/general/general-tab';
import { SurfaceLocale } from '../../shared/i18n/surface-locale';
import { loadExtensionLocaleMessages } from '../../shared/i18n/locale-messages';
import { OptionsNavigation } from '../features/navigation/navigation';
import { BrowserCommands } from '../features/shortcuts/browser-commands';
import type { OptionsPage } from './context';
import { createPageFeedback } from './feedback';
import { notifyNewtab } from './notify-newtab';
import { PanelMotion } from './panel-motion';
import { OptionsApp } from './root';
import { markReadyOnceRead, markRuntimeStart } from './startup';
import { getTabsRowInset } from '../dom/sticky-tabs';
import { PortalHost } from '../../shared/react/portal-host';

type PageFeedback = ReturnType<typeof createPageFeedback>;

function createFeedback(portals: PortalHost): PageFeedback {
  const toastElement = document.getElementById('_x_extension_toast_2024_unique_');
  return createPageFeedback({
    doc: document,
    tooltip: LumnoTooltip.createController({
      portals,
      documentObj: document,
      windowObj: window,
      id: '_x_extension_options_tooltip_2026_unique_',
      appendTo: document.body,
      maxWidth: 'min(360px, calc(100vw - 24px))'
    }),
    toast: createToastController(toastElement, portals, { windowObj: window, duration: 2200 }),
    toastElement
  });
}

// The page's owners and the context every view reads them from.
function createPage(portals: PortalHost, host: HTMLElement) {
  const settingsStore = getContextSettingsStore(chrome, window);
  const locale = new SurfaceLocale(settingsStore, loadExtensionLocaleMessages);
  const feedback = createFeedback(portals);
  const showLoadError = (what: string) => (error: unknown) => {
    console.warn(`[Lumno] Could not load ${what}.`, error);
    feedback.showToast(locale.t('toast_error', '操作失败，请重试。'), true);
  };
  void showLoadError;
  const panelMotion = new PanelMotion();
  const navigation = new OptionsNavigation({
    win: window,
    doc: document,
    cancelPanelMotion: () => panelMotion.cancel()
  });
  const page: OptionsPage = {
    portals,
    settingsStore,
    locale,
    commands: new BrowserCommands(),
    pageTheme: new PageTheme(settingsStore, { doc: document, win: window, animatePanel: (mutate) => panelMotion.animate(mutate) }),
    showToast: feedback.showToast,
    notifyNewtab,
    hideTooltip: feedback.hideTooltip,
    bindTooltips: feedback.bindTooltips,
    getViewportTopInset: () => getTabsRowInset(host),
    isMacPlatform: LumnoShortcutDisplay.getNavigatorPlatform(navigator) === 'mac',
    browserFamily: document.documentElement.getAttribute('data-browser-family') || ''
  };
  return { page, navigation, panelMotion };
}

// Everything that follows storage, the browser or the address starts once
// the root is drawn.
function follow(page: OptionsPage, navigation: OptionsNavigation): void {
  const { settingsStore, commands } = page;
  navigation.start();
  page.pageTheme.start();
  page.locale.follow();
  page.locale.store.subscribe(() => {
    document.documentElement.lang = SETTINGS.localeToHtmlLang(page.locale.store.getSnapshot().locale);
  });
  commands.follow(window, document);
  // The search shortcut falls back to another chord when the browser has none.
  settingsStore.subscribe(SETTINGS.fallbackShortcut, () => commands.load());
  page.bindTooltips();
}

function start(host: HTMLElement): void {
  const startedAt = markRuntimeStart(document);
  const portals = new PortalHost(host);
  const { page, navigation, panelMotion } = createPage(portals, host);
  portals.show(host, createElement(OptionsApp, { page, navigation, panelMotion, host }));
  follow(page, navigation);
  markReadyOnceRead(page.settingsStore.include([
    ...GENERAL_TAB_SETTINGS,
    ...APPEARANCE_TAB_SETTINGS,
    ...BLACKLIST_TAB_SETTINGS,
    SETTINGS.language,
    SETTINGS.themeMode
  ]), document, window, startedAt);
}

const host = document.getElementById('_x_extension_options_root_2024_unique_');
if (host && globalThis.chrome) {
  start(host);
}
