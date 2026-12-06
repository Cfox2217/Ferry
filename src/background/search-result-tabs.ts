// Running the browser's default search in an already open tab.

interface RuntimeErrorApi {
  runtime?: { lastError?: { message?: string } | null };
}

interface SearchChromeApi extends RuntimeErrorApi {
  tabs: {
    update(tabId: number, updateProperties: { url: string }, callback: () => void): void;
  };
  search: {
    query(queryInfo: { text: string; tabId: number }, callback: () => void): void;
  };
}

interface SearchInTabOptions {
  query: string;
  tabId: number;
  fallbackUrl: string;
  // Runs before the fallback URL loads.
  onFallback?: () => void;
}

// Runs the browser's default search in the tab, or loads the fallback search
// URL there when the search API refuses.
function searchInTab(
  chromeApi: SearchChromeApi,
  options: SearchInTabOptions,
  callback: (result: { ok: boolean; reason?: string }) => void
): void {
  const fallback = (): void => {
    if (typeof options.onFallback === 'function') {
      options.onFallback();
    }
    // Reuse the tab if the browser search API fails.
    try {
      chromeApi.tabs.update(options.tabId, { url: options.fallbackUrl }, () => {
        const error = chromeApi.runtime && chromeApi.runtime.lastError;
        callback({ ok: !error, reason: error ? error.message : '' });
      });
    } catch (error) {
      callback({ ok: false, reason: (error instanceof Error && error.message) || 'tab-update-failed' });
    }
  };
  try {
    chromeApi.search.query({ text: options.query, tabId: options.tabId }, () => {
      if (chromeApi.runtime && chromeApi.runtime.lastError) {
        fallback();
        return;
      }
      callback({ ok: true });
    });
  } catch (_error) {
    fallback();
  }
}

export { searchInTab };
export type { SearchChromeApi, SearchInTabOptions };
