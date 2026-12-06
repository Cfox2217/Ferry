import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as Settings from '../../../domain/settings';
import type { Setting } from '../../../domain/settings/define';
import { cleanUpOptionsViews, renderOptionsView } from '../../../../tests/fakes/options-page';
import { AppearanceOverlaySection } from './overlay-section';
import { getElement, getTag, getTags } from '../../../../tests/fakes/dom';
import enMessages from '../../../../_locales/en/messages.json';
import zhCnMessages from '../../../../_locales/zh_CN/messages.json';

// The fonts the next section reads as installed.
let installedFonts: Promise<chrome.fontSettings.FontName[]> = Promise.resolve([]);
vi.mock('../../options-installed-fonts', () => ({ listInstalledFonts: () => installedFonts }));

const FONT = '_x_extension_overlay_font_select_2026_unique_';
const FALLBACK = '_x_extension_overlay_font_fallback_select_2026_unique_';
const FONTS = [
  { fontId: 'PingFangSC', displayName: '苹方-简' },
  { fontId: 'Inter', displayName: 'Inter' },
  { fontId: 'Inter', displayName: 'Inter Duplicate' }
];
const sortedFontOptions = [['Inter', 'Inter'], ['PingFangSC', '苹方-简']]
  .sort((left, right) => left[1].localeCompare(right[1], undefined, { sensitivity: 'base' }));

async function setUp({ fonts = FONTS, browserFamily = 'chromium' } = {}) {
  installedFonts = Promise.resolve(fonts);
  const view = renderOptionsView(<AppearanceOverlaySection />, { page: { browserFamily } });
  act(() => view.page.locale.store.setState({
    messages: { settings_overlay_font_missing: { message: '{font} is missing' } }
  }));
  // The installed fonts arrive after the first draw.
  await view.settings.settle();
  const store = (setting: Setting<unknown>, raw: unknown) => view.settings.change(setting, raw);
  return { ...view, store };
}

function openMenu(selectId: string) {
  act(() => getElement(document, `[aria-controls="${selectId}_control_listbox"]`).click());
  return getTags(document, `#${selectId}_control_menu [role="option"]`, 'div');
}

function pick(selectId: string, value: string) {
  openMenu(selectId);
  const option = getElement(document, `#${selectId}_control_menu [role="option"][data-value="${value}"]`);
  act(() => {
    option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
    option.click();
  });
}

afterEach(cleanUpOptionsViews);

describe('Options Appearance webpage overlay section', () => {

  it('saves the chosen size', async () => {
    const { host, writes, settings } = await setUp();
    act(() => getElement(host, '[data-overlay-size="large"]').click());
    await settings.settle();
    expect(writes).toEqual([{ [Settings.overlaySizeMode.key]: 'large' }]);
    expect(getTags(host, '[data-overlay-size]', 'button').map((button) => button.dataset.overlaySize))
      .toEqual(['compact', 'standard', 'large']);
  });

  it('lists the default, then each installed font once by name, and keeps a choice on this device', async () => {
    const { host, localWrites, settings } = await setUp();
    expect(openMenu(FONT).map((option) => [option.dataset.value, option.textContent])).toEqual([
      ['', '默认'],
      ...sortedFontOptions
    ]);
    expect(getElement(host, `[data-select="${FONT}"]`).dataset.selectSearchable).toBe('true');
    pick(FONT, 'PingFangSC');
    pick(FALLBACK, 'Inter');
    await settings.settle();
    expect(localWrites).toEqual([
      { [Settings.overlayFontFamily.key]: 'PingFangSC', [Settings.overlayFontLabels.key]: { PingFangSC: '苹方-简' } },
      {
        [Settings.overlayFontFallback.key]: 'Inter',
        [Settings.overlayFontLabels.key]: { PingFangSC: '苹方-简', Inter: 'Inter' }
      }
    ]);
  });

  it('names a chosen font this device lacks and clears it in one click', async () => {
    const { host, localWrites, store, settings } = await setUp();
    await store(Settings.overlayFontLabels, { 'Missing Sans': 'Missing Sans Display' });
    await store(Settings.overlayFontFamily, 'Missing Sans');
    const notice = getElement(host, '#_x_extension_overlay_font_missing_2026_unique_');
    expect(notice.hidden).toBe(false);
    expect(notice.textContent).toContain('Missing Sans Display is missing');
    expect(openMenu(FONT).at(-1)?.textContent).toBe('Missing Sans Display');
    expect(getElement(host, '#_x_extension_overlay_font_fallback_missing_2026_unique_').hidden).toBe(true);
    act(() => getTag(notice, '._x_extension_overlay_font_reset_2026_unique_', 'button').click());
    await settings.settle();
    expect(localWrites.at(-1)).toEqual({ [Settings.overlayFontFamily.key]: '', [Settings.overlayFontLabels.key]: {} });
    expect(notice.hidden).toBe(true);
  });

  it('offers the same fonts as an optional, searchable fallback and keeps both choices on this device', async () => {
    const { host, writes, settings } = await setUp();
    expect(getElement(host, `[data-select="${FALLBACK}"]`).dataset.selectSearchable).toBe('true');
    expect(openMenu(FALLBACK).map((option) => option.textContent)).toEqual([
      '无',
      ...sortedFontOptions.map(([, label]) => label)
    ]);
    pick(FONT, 'PingFangSC');
    pick(FALLBACK, 'Inter');
    await settings.settle();
    expect(writes).toContainEqual(expect.objectContaining({ [Settings.overlayFontFamily.key]: 'PingFangSC' }));
  });

  it('shows a font chosen on another Settings page', async () => {
    const { store } = await setUp();
    await store(Settings.overlayFontFamily, 'Inter');
    expect(getElement(document, `#${FONT}_control_value`).textContent).toBe('Inter');
  });

  it('words the missing font notice in the page language', async () => {
    const { host, page, store } = await setUp();
    await store(Settings.overlayFontFamily, 'Missing Sans');
    const notice = getElement(host, '#_x_extension_overlay_font_missing_2026_unique_');
    act(() => page.locale.store.setState({ messages: zhCnMessages }));
    expect(notice.textContent).toContain('这台设备');
    act(() => page.locale.store.setState({ messages: enMessages }));
    expect(notice.textContent).toContain('Missing Sans');
    expect(notice.textContent).not.toContain('这台设备');
  });

  it('flags nothing as missing when the font list could not be read', async () => {
    const { host, store } = await setUp({ fonts: [] });
    await store(Settings.overlayFontFamily, 'Inter');
    expect(getElement(host, '#_x_extension_overlay_font_missing_2026_unique_').hidden).toBe(true);
    expect(openMenu(FONT).map((option) => option.dataset.value)).toEqual(['', 'Inter']);
  });

  it('keeps the font rows visible but inert on Firefox', async () => {
    const { host } = await setUp({ fonts: [], browserFamily: 'firefox' });
    ['_x_extension_overlay_font_row_2026_unique_', '_x_extension_overlay_font_fallback_row_2026_unique_'].forEach((id) => {
      const row = getElement(host, `#${id}`);
      expect([row.dataset.browserUnsupported, row.dataset.unsupported]).toEqual(['firefox', 'true']);
      expect(row.dataset.unsupportedReasonKey).toBe('settings_overlay_font_unsupported_tooltip');
    });
    expect(getElement(host, `[data-select="${FONT}"]`).dataset.disabled).toBe('true');
  });

  it('lists the installed fonts once they arrive', async () => {
    let resolveFonts: (fonts: chrome.fontSettings.FontName[]) => void = () => {};
    installedFonts = new Promise((resolve) => { resolveFonts = resolve; });
    renderOptionsView(<AppearanceOverlaySection />);
    expect(openMenu(FONT).map((option) => option.dataset.value)).toEqual(['']);
    await act(async () => resolveFonts(FONTS));
    expect(openMenu(FONT).map((option) => option.dataset.value)).toEqual(['', ...sortedFontOptions.map(([value]) => value)]);
  });
});
