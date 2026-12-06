import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { getElement, getTag } from '../../../../tests/fakes/dom';
import { cleanUpOptionsViews, renderOptionsView } from '../../../../tests/fakes/options-page';
import { GeneralShortcutsSection } from './shortcuts-section';

function setUp() {
  const view = renderOptionsView(<GeneralShortcutsSection />, { page: { isMacPlatform: true } });
  return { ...view };
}

afterEach(cleanUpOptionsViews);

describe('Options General shortcuts section', () => {
  it('opens the browser\'s shortcuts page and reports a failure', () => {
    const { host, sendMessage, page } = setUp();
    act(() => getTag(host, '#_x_extension_open_shortcuts_page_2026_unique_', 'button').click());
    expect(sendMessage.mock.calls.map(([message]) => message)).toEqual([{ action: 'openExtensionShortcutsPage' }]);
    expect(page.showToast).not.toHaveBeenCalled();
    sendMessage.mockImplementation((_message: unknown, callback?: (reply: unknown) => void) => {
      if (callback) callback({ ok: false });
    });
    act(() => getTag(host, '#_x_extension_open_shortcuts_page_2026_unique_', 'button').click());
    expect(page.showToast).toHaveBeenCalledWith('操作失败，请重试。', true);
  });

  it('shows the search shortcut once the browser answers, or its default', () => {
    const { host, page } = setUp();
    const status = getElement(host, '#_x_extension_shortcuts_status_2024_unique_');
    expect(status.textContent).toBe('未设置');
    act(() => page.commands.store.setState({ read: true, commands: [{ name: 'show-search', shortcut: ' ⌥K ' }] }));
    expect(status.textContent).toBe('⌥K');
    act(() => page.commands.store.setState({ read: true, commands: undefined }));
    expect(status.textContent).toBe('⌘⇧K');
  });

  it('lists the fixed keys once the browser answers', () => {
    const { host, page } = setUp();
    expect(getElement(host, '#_x_extension_shortcut_reference_list_2026_unique_').childElementCount).toBe(0);
    act(() => page.commands.store.setState({ read: true, commands: [{ name: 'show-search', shortcut: '⌘⇧K' }] }));
    const reference = getElement(host, '#_x_extension_shortcut_reference_list_2026_unique_');
    // The browser command has its own row above; the list holds the fixed keys only.
    expect(host.querySelector('[data-shortcut-id="show-search"]')).toBeNull();
    for (const id of ['search-input-history', 'search-navigate', 'search-confirm', 'search-tab-mode', 'search-open-scope-menu', 'search-close', 'search-switch-new-tab']) {
      expect(getElement(reference, `[data-shortcut-id="${id}"]`)).toBeTruthy();
    }
    expect(reference.querySelector('[data-shortcut-id="search-number-jump"]')).toBeNull();
    expect(reference.querySelector('[data-shortcut-id="search-current-tab"]')).toBeNull();
  });
});
