import { describe, expect, it } from 'vitest';
import { bootOverlayPage, settle, waitFor, type OverlayPage, type OverlayPageOptions } from './boot';

// The favicon policy in the overlay: browser pages use the icon the browser
// keeps through Lumno's own _favicon endpoint, site pages' icons come from
// the icon service, and a policy change makes failed rows try again.

const ENHANCED_KEY = '_x_extension_favicon_enhanced_fetch_enabled_2026_unique_';
const OPEN_TABS_VISIBLE_KEY = '_x_extension_overlay_open_tabs_default_visible_2026_unique_';
const ICON_DATA = 'data:image/png;base64,iVBORw0KGgo=';
const TABS = [
  { id: 1, title: 'Public page', url: 'https://site.test/public', favIconUrl: 'https://site.test/favicon.ico' },
  { id: 2, title: 'Other page', url: 'https://site.test/other', favIconUrl: 'https://site.test/favicon.ico' },
  { id: 3, title: 'Extensions', url: 'chrome://extensions/', favIconUrl: '' }
];

function bootOpenTabsPage(settings: Record<string, unknown>, options: OverlayPageOptions = {}) {
  return bootOverlayPage({
    settings: { [OPEN_TABS_VISIBLE_KEY]: true, ...settings },
    respond(message) {
      if (message.action === 'getTabsForOverlay') return { tabs: TABS };
      if (message.action === 'getFaviconData') {
        const local = String(message.url).startsWith(chrome.runtime.getURL('_favicon/'));
        return local && String(message.pageUrl).startsWith('https://') ? {} : { data: ICON_DATA };
      }
      return undefined;
    },
    ...options
  });
}

const faviconRequestsFor = (page: OverlayPage, pageUrl: string) => page.messages
  .filter((message) => message.action === 'getFaviconData' && message.pageUrl === pageUrl)
  .map((message) => String(message.url));
const isOwnEndpoint = (url: string) => url.startsWith(chrome.runtime.getURL('_favicon/'));

function rowIcon(page: OverlayPage, title: string): string | null {
  const row = page.suggestions().find((item) => (item.textContent || '').includes(title));
  const img = row ? row.querySelector('img') : null;
  return img ? img.getAttribute('src') : null;
}

describe('Overlay favicon policy', () => {
  it('gives browser pages the icon the browser keeps', async () => {
    const page = await bootOpenTabsPage({ [ENHANCED_KEY]: false });
    const root = await page.open();
    await waitFor(() => (root.textContent || '').includes('Extensions'), 'the open tabs did not render');
    await waitFor(() => rowIcon(page, 'Extensions') === ICON_DATA, 'the browser page did not show its icon');
    const requests = faviconRequestsFor(page, 'chrome://extensions/');
    expect(requests.length).toBeGreaterThan(0);
    expect(requests.every(isOwnEndpoint)).toBe(true);
  });

  it('asks no icon service for a site page, and its row reads again when the policy changes', async () => {
    const page = await bootOpenTabsPage({ [ENHANCED_KEY]: false });
    const root = await page.open();
    await waitFor(() => (root.textContent || '').includes('Public page'), 'the open tabs did not render');
    await settle(200);
    const siteRequests = faviconRequestsFor(page, 'https://site.test/public');
    siteRequests.forEach((url) => expect(url).not.toMatch(/^https:\/\/site\.test\//));
    expect(rowIcon(page, 'Public page') || '').not.toMatch(/^https?:/);

    // Turning enhanced fetching on lets the row's icon read again.
    page.changeSetting(ENHANCED_KEY, true);
    await waitFor(() => rowIcon(page, 'Public page') === ICON_DATA, 'the policy change did not load the failed row\'s icon');
    expect(rowIcon(page, 'Other page')).toBe(ICON_DATA);
  });
});
