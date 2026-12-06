import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import * as Settings from '../../../domain/settings';
import type { Setting } from '../../../domain/settings/define';
import { cleanUpOptionsViews, renderOptionsView } from '../../../../tests/fakes/options-page';
import { NewtabLookSection } from './newtab-look-section';
import { getElement, getTag, getTags } from '../../../../tests/fakes/dom';

const TIME_FONT = '_x_extension_newtab_time_font_select_2026_unique_';

async function setUp() {
  const view = renderOptionsView(<NewtabLookSection />);
  // The selects mount their menus once their frames exist.
  await act(async () => {});
  const store = (setting: Setting<unknown>, raw: unknown) => view.settings.change(setting, raw);
  return { ...view, store };
}

const expanded = (host: HTMLElement, id: string) => getElement(host, `#${id}`).dataset.expanded;

function pick(selectId: string, value: string) {
  act(() => getElement(document, `[data-select="${selectId}"] ._x_extension_select_trigger_2024_unique_`).click());
  const option = getElement(document, `#${selectId}_control_menu [role="option"][data-value="${value}"]`);
  act(() => {
    option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
    option.click();
  });
}

afterEach(cleanUpOptionsViews);

describe('Options Appearance New Tab look section', () => {

  it('offers the wallpaper adaptation only with a glass material', async () => {
    const { host, writes, store, settings } = await setUp();
    const glassAdaptive = '_x_extension_newtab_glass_adaptive_subrows_2026_unique_';
    const toggle = () => getTag(host, '#_x_extension_newtab_glass_adaptive_toggle_2026_unique_', 'input');
    expect(expanded(host, glassAdaptive)).toBe('false');
    pick('_x_extension_newtab_glass_style_select_2026_unique_', 'liquid');
    await settings.settle();
    expect(writes).toEqual([{ [Settings.newtabGlassStyle.key]: 'liquid' }]);
    expect(expanded(host, glassAdaptive)).toBe('true');
    expect(toggle().checked).toBe(true);
    act(() => toggle().click());
    await settings.settle();
    expect(writes.at(-1)).toEqual({ [Settings.newtabGlassAdaptive.key]: false });
    await store(Settings.newtabGlassStyle, 'none');
    expect(expanded(host, glassAdaptive)).toBe('false');
  });

  it('offers the tint opacity for each theme only with liquid glass, and saves it', async () => {
    const { host, writes, store, settings } = await setUp();
    const tint = '_x_extension_newtab_liquid_glass_tint_subrows_2026_unique_';
    const slider = (theme: string) => getTag(host, `#_x_extension_newtab_liquid_glass_tint_${theme}_slider_2026_unique_`, 'input');
    expect(expanded(host, tint)).toBe('false');
    await store(Settings.newtabGlassStyle, 'frosted');
    expect(expanded(host, tint)).toBe('false');
    await store(Settings.newtabGlassStyle, 'liquid');
    await store(Settings.newtabLiquidGlassTintDark, 40);
    expect(expanded(host, tint)).toBe('true');
    expect([slider('light').value, slider('dark').value]).toEqual(['100', '40']);
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(slider('light'), '60');
      slider('light').dispatchEvent(new Event('input', { bubbles: true }));
    });
    await settings.settle();
    expect(writes.at(-1)).toEqual({ [Settings.newtabLiquidGlassTintLight.key]: 60 });
  });

  it('shows the clock options only while New Tab shows the time', async () => {
    const { host, writes, store, settings } = await setUp();
    const time = '_x_extension_newtab_time_subrows_2026_unique_';
    await store(Settings.newtabTopContentMode, Settings.NEWTAB_TOP_CONTENT_BRAND);
    expect(expanded(host, time)).toBe('false');
    // The same choices as New Tab's own panel.
    expect(getTags(host, '[data-newtab-top-content]', 'button').map((button) => button.dataset.newtabTopContent))
      .toEqual(['brand', 'time', 'off']);
    act(() => getElement(host, '[data-newtab-top-content="time"]').click());
    await settings.settle();
    expect(writes).toEqual([{ [Settings.newtabTopContentMode.key]: 'time' }]);
    expect(expanded(host, time)).toBe('true');
    expect(getTags(host, `#${time} ._x_extension_setting_row_2024_unique_`, 'div').map((row) => row.id)).toEqual(
      ['font', 'font_size', 'seconds', '12_hour']
        .map((name) => `_x_extension_newtab_time_${name}_row_2026_unique_`)
    );
  });

  it('saves the picked clock face', async () => {
    const { writes, settings } = await setUp();
    const face = Settings.NEWTAB_TIME_FONTS.find((font) => font.id !== Settings.newtabTimeFont.parse(undefined));
    if (!face) {
      throw new Error('expected a second clock face');
    }
    pick(TIME_FONT, face.id);
    await settings.settle();
    expect(writes).toEqual([{ [Settings.newtabTimeFont.key]: face.id }]);
  });

  it('saves the 12-hour switch', async () => {
    const { host, writes, settings } = await setUp();
    act(() => getTag(host, '#_x_extension_newtab_time_12_hour_toggle_2026_unique_', 'input').click());
    await settings.settle();
    expect(writes).toEqual([
      { [Settings.newtabTime12Hour.key]: !Settings.newtabTime12Hour.parse(undefined) }
    ]);
    expect(getTag(host, '#_x_extension_newtab_time_12_hour_toggle_2026_unique_', 'input').dataset.i18nAriaLabel)
      .toBe('newtab_time_12_hour_title');
  });
});
