// The worker's tab and window listeners: overlay recovery, favicon marks and
// the browser's own New Tab provider.
import { maybeAutoSelectRestrictedBrowserSetting } from './browser-urls-service';
import type { UrlTabLike } from './browser-urls-service';
import { finishOverlayOpening, overlayOpeningByTabId } from './overlay-open-service';
import { clearOverlayLoadingRecord, clearOverlayNavigationState, rememberOverlayTopFrameNavigation, updateOverlayTopFrameNavigation } from './overlay-loading-records';
import { markOverlayLoadingRecordUnstable, recoverOverlayAfterLoadingUpdate } from './overlay-loading-service';
import { markFaviconDirtyForUrl } from './favicon/visit-dirty';

type TabChange = chrome.tabs.OnUpdatedInfo;

function changedUrl(changeInfo: TabChange, tab: chrome.tabs.Tab | undefined): string {
  if (typeof changeInfo.url === 'string') {
    return changeInfo.url;
  }
  return tab && typeof tab.url === 'string' ? tab.url : '';
}

// The top frame's navigation, which the overlay's loading recovery follows.
function trackOverlayNavigation(tabId: number, changeInfo: TabChange, tab: chrome.tabs.Tab | undefined): void {
  if (changeInfo.status === 'loading') {
    rememberOverlayTopFrameNavigation({
      tabId,
      frameId: 0,
      url: typeof changeInfo.url === 'string'
        ? changeInfo.url
        : (tab && typeof tab.pendingUrl === 'string' ? tab.pendingUrl : '')
    });
    markOverlayLoadingRecordUnstable(tabId);
  } else if (typeof changeInfo.url === 'string') {
    updateOverlayTopFrameNavigation({ tabId, frameId: 0, url: changeInfo.url });
  }
  recoverOverlayAfterLoadingUpdate(tabId, changeInfo, tab);
  if (changeInfo.status === 'complete') {
    clearOverlayNavigationState(tabId);
  }
}

function trackBrowserNewtabProvider(tabId: number, changeInfo: TabChange, tab: chrome.tabs.Tab | undefined): void {
  if (typeof changeInfo.url !== 'string' && changeInfo.status !== 'complete') {
    return;
  }
  const providerTab: UrlTabLike = {
    id: tabId,
    url: typeof changeInfo.url === 'string' ? changeInfo.url : (tab ? tab.url : undefined),
    pendingUrl: tab ? tab.pendingUrl : undefined,
    status: changeInfo.status || (tab ? tab.status : undefined)
  };
  maybeAutoSelectRestrictedBrowserSetting(providerTab, changeInfo.status === 'complete' ? 'updated-complete' : 'updated');
}

// A new icon, or a page that finished without one, may mean the site's
// favicon changed.
function trackFaviconChange(changeInfo: TabChange, tab: chrome.tabs.Tab | undefined): void {
  const newIcon = typeof changeInfo.favIconUrl === 'string' && Boolean(changeInfo.favIconUrl);
  const completedWithoutIcon = changeInfo.status === 'complete' && !(tab && tab.favIconUrl);
  if (newIcon || completedWithoutIcon) {
    markFaviconDirtyForUrl(changedUrl(changeInfo, tab));
  }
}

function handleTabUpdated(tabId: number, changeInfo: TabChange, tab: chrome.tabs.Tab | undefined): void {
  if (!changeInfo) {
    return;
  }
  trackOverlayNavigation(tabId, changeInfo, tab);
  trackBrowserNewtabProvider(tabId, changeInfo, tab);
  trackFaviconChange(changeInfo, tab);
}

function handleTabRemoved(tabId: number, removeInfo: chrome.tabs.OnRemovedInfo): void {
  const overlayOpening = overlayOpeningByTabId.get(tabId);
  if (overlayOpening) {
    finishOverlayOpening(overlayOpening);
  }
  clearOverlayNavigationState(tabId);
  clearOverlayLoadingRecord(tabId);
}

function registerTabLifecycleEvents(): void {
  const tabs = chrome && chrome.tabs;
  if (tabs) {
    tabs.onRemoved?.addListener(handleTabRemoved);
    tabs.onUpdated?.addListener(handleTabUpdated);
  }
}

export { registerTabLifecycleEvents };
