import { describe, expect, it } from 'vitest';
import { bootOverlayPage, suggestionOf, waitFor, type OverlayPage } from './boot';

// Commands and keyword shortcuts typed into the overlay.

const EDGE_USER_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/149.0 Safari/537.36 Edg/149.0';

const offered = (page: OverlayPage, type: string) => page.suggestions().map(suggestionOf).find((item) => item.type === type);

describe('Overlay commands', () => {
  it.each([
    ['Edge', EDGE_USER_AGENT, 'edge://extensions/'],
    ['Chrome', undefined, 'chrome://extensions/']
  ])('points the extensions keyword at %s\'s own page', async (_browser, userAgent, url) => {
    const page = await bootOverlayPage({ userAgent });
    await page.open();
    await page.type('扩展程序');
    await waitFor(() => offered(page, 'browserPage'), 'the extensions keyword offered no browser page');
    expect(offered(page, 'browserPage')?.url).toBe(url);
  });



});
