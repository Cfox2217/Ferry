// The tab a search from the overlay or New Tab opened, until it loads, so
// the default engine can follow it.

let pendingSearchAt = 0;

let pendingSearchTabId: number | null = null;

function markPendingSearchTab(tabId: unknown, _sourceTab?: chrome.tabs.Tab | null | undefined): void {
  pendingSearchAt = Date.now();
  pendingSearchTabId = typeof tabId === 'number' ? tabId : null;
}

// The pending search's results tab once it is known.
function setPendingSearchTabId(tabId: number): void {
  pendingSearchTabId = tabId;
}

function clearPendingSearch(): void {
  pendingSearchAt = 0;
  pendingSearchTabId = null;
}


export { clearPendingSearch, markPendingSearchTab, pendingSearchAt, pendingSearchTabId, setPendingSearchTabId };
