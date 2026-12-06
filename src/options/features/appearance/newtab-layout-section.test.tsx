import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import * as Settings from '../../../domain/settings';
import type { Setting } from '../../../domain/settings/define';
import { cleanUpOptionsViews, renderOptionsView } from '../../../../tests/fakes/options-page';
import { NewtabLayoutSection } from './newtab-layout-section';
import { getElement, getTag } from '../../../../tests/fakes/dom';

function setUp(stored: Record<string, unknown> = {}) {
  const view = renderOptionsView(<NewtabLayoutSection />, { sync: stored });
  const store = (setting: Setting<unknown>, raw: unknown) => view.settings.change(setting, raw);
  return { ...view, store, notifyNewtabSectionsRefresh: view.notifyNewtab };
}

function slide(host: HTMLElement, id: string, value: number) {
  const slider = getTag(host, `#${id}`, 'input');
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(slider, String(value));
    slider.dispatchEvent(new Event('input', { bubbles: true }));
  });
  return slider;
}

const toggle = (host: HTMLElement, name: string) => getTag(host, `#_x_extension_${name}_toggle_2026_unique_`, 'input');

afterEach(cleanUpOptionsViews);

describe('Options Appearance New Tab layout section', () => {
  it('infers the shortcut columns from the older width without writing anything back', async () => {
    const width = Settings.NEWTAB_SHORTCUT_WIDTH_MAX;
    const { host, writes, settings } = setUp({ [Settings.newtabShortcutWidth.key]: width });
    const columns = Settings.inferNewtabShortcutColumnsFromWidth(width);
    await settings.settle();
    expect(getTag(host, '#_x_extension_newtab_shortcut_columns_slider_2026_unique_', 'input').value).toBe(String(columns));
    expect(writes).toEqual([]);
  });

  it('dims the shortcut options while shortcuts are off', async () => {
    const { host, writes, settings } = setUp({
      [Settings.newtabShortcutsVisible.key]: true,
      [Settings.newtabShortcutColumns.key]: 8
    });
    await settings.settle();
    expect(toggle(host, 'newtab_shortcut_add').disabled).toBe(false);
    act(() => toggle(host, 'newtab_shortcuts').click());
    await settings.settle();
    expect(writes.at(-1)).toEqual({ [Settings.newtabShortcutsVisible.key]: false });
    expect(toggle(host, 'newtab_shortcut_add').disabled).toBe(true);
    expect(getElement(host, '#_x_extension_newtab_shortcut_gap_setting_row_2026_unique_').dataset.disabled).toBe('true');
    expect(getTag(host, '#_x_extension_newtab_shortcut_size_slider_2026_unique_', 'input').disabled).toBe(true);
  });

  it('saves the bookmark rows in fours and folds the bookmark layout when there are none', async () => {
    const { host, writes, notifyNewtabSectionsRefresh, store, settings } = setUp();
    await store(Settings.bookmarkCount, 8);
    const subrows = getElement(host, '#_x_extension_bookmark_subrows_2026_unique_');
    expect(subrows.dataset.expanded).toBe('true');
    slide(host, '_x_extension_bookmark_rows_slider_2026_unique_', 0);
    await settings.settle();
    expect(writes.at(-1)).toEqual({ [Settings.bookmarkCount.key]: 0 });
    expect(notifyNewtabSectionsRefresh).toHaveBeenCalledWith('bookmarks');
    expect(subrows.dataset.expanded).toBe('false');
    const info = getElement(host, '#_x_extension_bookmark_rows_setting_row_2026_unique_ ._x_extension_info_button_2026_unique_');
    expect(info.dataset.tooltip).toBe('该值为宽度充足时的最大数量，实际显示数量会根据可用空间自适应。');
  });

  it('folds the per-row bookmark setting when there are no rows, and brings it back', async () => {
    const { host, store, settings } = setUp({ [Settings.bookmarkCount.key]: 0 });
    await settings.settle();
    const subrows = getElement(host, '#_x_extension_bookmark_subrows_2026_unique_');
    expect(subrows.contains(getElement(host, '#_x_extension_bookmark_columns_setting_row_2026_unique_'))).toBe(true);
    expect(subrows.dataset.expanded).toBe('false');
    await store(Settings.bookmarkCount, 8);
    expect(subrows.dataset.expanded).toBe('true');
  });
});

describe('Options Appearance New Tab bookmark grid rows', () => {
  it('holds the bookmark rows and per-row settings, each with its info and slider, in place of the old count select', async () => {
    const { host, settings } = setUp();
    await settings.settle();
    ['rows', 'columns'].forEach((kind) => {
      const row = getElement(host, `#_x_extension_bookmark_${kind}_setting_row_2026_unique_`);
      expect(row.querySelector('._x_extension_info_button_2026_unique_')).not.toBeNull();
      expect(row.contains(getElement(host, `#_x_extension_bookmark_${kind}_control_2026_unique_`))).toBe(true);
    });
    expect(host.querySelector('#_x_extension_bookmark_count_select_2024_unique_')).toBeNull();
    const range = (id: string) => {
      const slider = getTag(host, `#${id}`, 'input');
      return [slider.min, slider.max, slider.step];
    };
    expect(range('_x_extension_bookmark_rows_slider_2026_unique_')).toEqual(['0', '8', '1']);
    expect(range('_x_extension_bookmark_columns_slider_2026_unique_')).toEqual(['4', '8', '1']);
  });
});
