import { describe, expect, it } from 'vitest';
import { createBrowserFake } from '../../fakes/browser';
import { getElementById } from '../../fakes/dom';
import { bootOptionsPage } from './boot';

// The version badge is a plain label; it opens nothing.
describe('Options page version badge', () => {
  it('shows the version without a link or tooltip', async () => {
    const browser = createBrowserFake();
    await bootOptionsPage(browser);
    const badge = getElementById('_x_extension_settings_version_2024_unique_');
    expect(badge.tagName).toBe('SPAN');
    expect(badge.classList.contains('_x_extension_settings_version_badge_2024_unique_')).toBe(true);
    expect(badge.textContent).toBe(`v${browser.runtime.getManifest().version}`);
    expect(badge.dataset.tooltip).toBeUndefined();
    expect(browser.runtime.sendMessage.mock.calls
      .some(([message]) => typeof message === 'object' && message !== null && 'action' in message && message.action === 'openReleasePage'))
      .toBe(false);
  });
});
