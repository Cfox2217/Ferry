// Routes a New Tab to the focus route, where the search box can take
// keyboard focus from the address bar, when input auto-focus is on.
import * as LumnoSettings from '../domain/settings';
import * as LumnoNewtabFocusResume from './focus-resume';
import { newtabInputAutoFocusEnabled } from '../domain/settings/newtab-page';
import * as ProviderStorage from '../platform/provider-storage';
import * as SettingsStorage from '../platform/settings-storage';

(function() {
  const locationUrl = new URL(window.location.href);
  // The focus route reloads the page with ?focus=1.
  if (locationUrl.searchParams.get('focus') === '1') {
    const documentElement = document.documentElement;
    if (documentElement) {
      documentElement.setAttribute('data-nt-focus-route', 'true');
      // When the search shortcut reloaded the page, keep the old frame up
      // until the search it carries is back on screen.
      const focusResume = LumnoNewtabFocusResume;
      if (focusResume) {
        focusResume.prepareResumeLoad();
      }
    }
    return;
  }

  const documentElement = document.documentElement;
  if (documentElement) {
    documentElement.setAttribute('data-nt-focus-route-pending', 'true');
  }

  const settings = LumnoSettings;
  const storageKey = settings.newtabInputAutoFocusEnabled.key ||
    newtabInputAutoFocusEnabled.key;
  const normalizeEnabled = settings.newtabInputAutoFocusEnabled.parse;
  const chromeApi = window.chrome || null;

  function revealPage(): void {
    if (documentElement) {
      documentElement.removeAttribute('data-nt-focus-route-pending');
    }
  }

  // Reloads the page on the focus route, which the browser treats as the
  // same tab and which hands the search box keyboard focus.
  function redirectToFocusRoute(): void {
    locationUrl.searchParams.set('focus', '1');
    window.location.replace(locationUrl.href);
  }

  function settle(enabled: unknown): void {
    SettingsStorage.cacheNewtabInputAutoFocusEnabled(enabled);
    if (!normalizeEnabled(enabled)) {
      revealPage();
      return;
    }
    redirectToFocusRoute();
  }

  // The choice the last New Tab saw routes this one at once, before the page loads any further. The
  // focused page reads storage and corrects the copy if the setting changed on another device.
  let cachedEnabled: string | null = null;
  try {
    cachedEnabled = window.localStorage
      ? window.localStorage.getItem(settings.newtabInputAutoFocusCache.key)
      : null;
  } catch {
    cachedEnabled = null;
  }
  if (cachedEnabled === 'true') {
    redirectToFocusRoute();
    return;
  }

  const providerRuntime = ProviderStorage.createProviderStorageRuntime(chromeApi);
  const storage = providerRuntime.area;
  if (!storage || typeof storage.get !== 'function') {
    settle(false);
    return;
  }

  try {
    void storage.get([storageKey], (result) => {
      settle(result && result[storageKey]);
    });
  } catch {
    settle(false);
  }
})();
