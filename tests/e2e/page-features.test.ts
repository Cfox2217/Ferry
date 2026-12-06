import { describe, expect } from 'vitest';
import {
  TAB_SWITCHER_HOST_ID,
  activeTabUrl,
  defineFlows,
  delay,
  dispatchCommand,
  focusTab,
  getText,
  strings,
} from './flow';

const flow = defineFlows();



describe('features on web pages', () => {
  flow('the tab switcher lists the open tabs and switches to the previously used one on Enter', async ({ browser, fixtures }) => {
    const first = await browser.openPage(fixtures.url('/fixture.html'));
    const second = await browser.openPage(fixtures.url('/page.html'));
    await focusTab(browser, first);
    await delay(300);
    await focusTab(browser, second);
    await dispatchCommand(browser, 'show-tab-switcher');
    await second.waitForShadow(TAB_SWITCHER_HOST_ID, '.x-tab-switcher-card', getText,
      (texts) => strings(texts).some((text) => text.includes('Lumno fixture page')) && strings(texts).some((text) => text.includes('Lumno web page')),
      { message: 'the tab switcher did not list both tabs' });
    await second.press('Enter');
    const expected = await first.evaluate('location.href');
    await browser.worker.waitFor(`chrome.tabs.query({ active: true, lastFocusedWindow: true })
      .then(([tab]) => tab && tab.url === ${JSON.stringify(expected)})`, { message: 'Enter did not switch to the previous tab' });
    expect(await activeTabUrl(browser)).toBe(expected);
  });

  flow('the copy-URL command confirms with a toast in the page', async ({ browser, fixtures }) => {
    const web = await browser.openPage(fixtures.url('/page.html'));
    await focusTab(browser, web);
    await dispatchCommand(browser, 'show-search-prefill-v');
    await web.waitFor(`Boolean(document.getElementById('_x_extension_page_toast_2026_unique_'))`, {
      message: 'the copy-URL command did not show its toast in the page'
    });
  });

  flow('"Add to Lumno New Tab" in the page menu shows its toast in the page', async ({ browser, fixtures }) => {
    const web = await browser.openPage(fixtures.url('/page.html'));
    await focusTab(browser, web);
    const href = JSON.stringify(await web.evaluate('location.href'));
    await browser.worker.evaluate(`(async () => {
      const [tab] = (await chrome.tabs.query({})).filter((candidate) => candidate.url === ${href});
      chrome.contextMenus.onClicked.dispatch({ menuItemId: 'lumno-add-page-shortcut', pageUrl: ${href} }, tab);
    })()`);
    await web.waitFor(`Boolean(document.getElementById('__lumno_page_shortcut_toast_2026__'))`, {
      message: 'adding the page did not show the toast in it'
    });
  });
});
