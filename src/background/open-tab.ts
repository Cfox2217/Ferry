// Opening a tab and reporting the result in one shape, so callers do not
// each re-read chrome.runtime.lastError.

interface CreatedTabInfo {
  ok: boolean;
  reason: string;
  grouped: boolean;
}

type CreatedTabCallback = (tab: chrome.tabs.Tab | null, info: CreatedTabInfo) => void;

type TabLike = Partial<Pick<chrome.tabs.Tab, 'id' | 'windowId' | 'index' | 'url' | 'pendingUrl' | 'status' | 'groupId'>>;

function openTab(createProperties: chrome.tabs.CreateProperties, callback?: CreatedTabCallback | null): void {
  const done: CreatedTabCallback = typeof callback === 'function' ? callback : () => {};
  try {
    chrome.tabs.create(createProperties, (tab) => {
      const error = chrome.runtime && chrome.runtime.lastError;
      done(error || !tab ? null : tab, {
        ok: !error && Boolean(tab),
        reason: error ? String(error.message || 'tab-create-failed') : '',
        grouped: false
      });
    });
  } catch (error) {
    done(null, {
      ok: false,
      reason: error instanceof Error ? error.message : 'tab-create-failed',
      grouped: false
    });
  }
}

export { openTab };
export type { CreatedTabCallback, CreatedTabInfo, TabLike };
