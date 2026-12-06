// The appearance panel's styles, as shipped.
import { describe, expect, it } from 'vitest';
import { parsePageCss, readRepoFile } from '../../fakes/css';
import type { CssRule } from '../../fakes/css';
import { required } from '../../fakes/dom';

const css = parsePageCss('newtab.html');
const rule = (selector: string): CssRule => required(css.rule(selector), selector);

describe('the appearance panel styles', () => {
  it('give segmented tab indicators and buttons one inner radius, derived from the full inset', () => {
    expect(rule('.x-nt-segmented-tabs').get('--x-nt-segmented-tabs-inner-radius'))
      .toMatch(/^calc\(.*--x-nt-segmented-tabs-radius.*--x-nt-segmented-tabs-border-width.*--x-nt-segmented-tabs-inset/);
    ['.x-nt-segmented-tabs-indicator', '.x-nt-segmented-tab'].forEach((selector) => {
      expect(rule(selector).get('border-radius')).toBe('var(--x-nt-segmented-tabs-inner-radius)');
    });
  });

  it('size the filter dropdown like the other row controls, as tall as the slider inputs', () => {
    expect(rule('.x-nt-row-select').get('flex')).toBe('0 0 var(--x-nt-row-control-width)');
    expect(rule('.x-nt-row-select ._x_extension_select_trigger_2024_unique_').get('height')).toBe('30px');
  });

});

describe('the copy for the content above the search bar', () => {
  it.each([
    ['zh_CN', '搜索框上方内容', '品牌标识', '时间', '隐藏'],
    ['en', 'Content above the search bar', 'Brand', 'Time', 'Hide'],
  ])('reads naturally in %s', (locale, title, brand, time, off) => {
    const messages: unknown = JSON.parse(readRepoFile(`_locales/${locale}/messages.json`));
    const message = (key: string): unknown => {
      const entry: unknown = typeof messages === 'object' && messages !== null ? Reflect.get(messages, key) : undefined;
      return typeof entry === 'object' && entry !== null ? Reflect.get(entry, 'message') : undefined;
    };
    expect(['settings_newtab_wordmark_title', 'newtab_top_content_brand', 'newtab_top_content_time', 'newtab_top_content_off']
      .map(message)).toEqual([title, brand, time, off]);
  });
});
