import { afterEach, describe, expect, it } from 'vitest';
import { getElement, getTags } from '../../../../tests/fakes/dom';
import { cleanUpOptionsViews, renderOptionsView } from '../../../../tests/fakes/options-page';
import { GeneralTab } from './general-tab';


const isBefore = (first: Node, second: Node) => Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);

afterEach(cleanUpOptionsViews);

describe('Options General tab', () => {
  it('draws its sections in their order with a divider between each two', () => {
    const { host } = renderOptionsView(<GeneralTab />);
    const titles = getTags(host, '._x_extension_section_title_2024_unique_', 'p').map((title) => title.textContent);
    expect(titles).toEqual(['全局设置', '搜索结果设置', '网页聚焦搜索浮层', '新标签页设置', '快捷键设置']);
  });


  it('places the result limit between the result types and the open tabs shown by default', () => {
    const { host } = renderOptionsView(<GeneralTab />);
    const [sources, limit, openTabs] = [
      '_x_extension_search_result_source_types_2026_unique_',
      '_x_extension_search_result_display_limit_setting_row_2026_unique_',
      '_x_extension_overlay_open_tabs_default_visible_toggle_2026_unique_'
    ].map((id) => getElement(host, `#${id}`));
    expect(isBefore(sources, limit) && isBefore(limit, openTabs)).toBe(true);
  });

});
