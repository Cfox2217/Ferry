import { act } from 'react';
import { describe, expect, it } from 'vitest';
import enMessages from '../../../_locales/en/messages.json';
import { createBrowserFake } from '../../fakes/browser';
import { getElementById } from '../../fakes/dom';
import { bootOptionsPage, settle } from './boot';

// Links on the Settings page that depend on the platform and on how the
// user clicks.

function messagesWith(browser: ReturnType<typeof createBrowserFake>, action: string): unknown[] {
  return browser.runtime.sendMessage.mock.calls
    .map(([message]) => message)
    .filter((message) => typeof message === 'object' && message !== null && 'action' in message && message.action === action);
}


describe('Options page links', () => {
  it('opens the release page from the version badge in a new tab, behind it on a modified or middle click, never on a right click', async () => {
    const browser = createBrowserFake();
    await bootOptionsPage(browser);
    const badge = getElementById('_x_extension_settings_version_2024_unique_');
    expect(badge.tagName).toBe('BUTTON');
    expect(badge.getAttribute('type')).toBe('button');
    expect(badge.classList.contains('_x_extension_settings_version_badge_2024_unique_')).toBe(true);
    expect(badge.dataset.tooltip).toBe(enMessages.settings_version_tooltip.message);
    const press = (type: string, init: MouseEventInit) => {
      badge.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, ...init }));
    };
    await act(async () => {
      press('click', { button: 0 });
      press('click', { button: 0, metaKey: true });
      press('auxclick', { button: 1 });
      press('auxclick', { button: 2 });
    });
    await settle();
    expect(messagesWith(browser, 'openReleasePage')).toEqual([
      { action: 'openReleasePage', reason: 'options-version', disposition: 'newTab' },
      { action: 'openReleasePage', reason: 'options-version', disposition: 'backgroundTab' },
      { action: 'openReleasePage', reason: 'options-version', disposition: 'backgroundTab' }
    ]);
  });


});
