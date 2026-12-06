import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import * as Settings from '../../../domain/settings';
import { getElement, getTag, getTags } from '../../../../tests/fakes/dom';
import { cleanUpOptionsViews, renderOptionsView } from '../../../../tests/fakes/options-page';
import { GeneralGlobalSection } from './global-section';

const LANGUAGE_SELECT = '_x_extension_language_select_2024_unique_';

function setUp(sync: Record<string, unknown> = {}) {
  return renderOptionsView(<GeneralGlobalSection />, { sync });
}

afterEach(cleanUpOptionsViews);

describe('Options General global section', () => {
  it('lists every language in its own words after following the browser', () => {
    const { host } = setUp();
    const options = getTags(host, `#${LANGUAGE_SELECT} option`, 'option').map((option) => [option.value, option.textContent]);
    expect(options[0]).toEqual(['system', '跟随浏览器语言']);
    expect(options.slice(1)).toEqual(Settings.UI_LOCALES.map((locale) => [locale.htmlLang, locale.name]));
  });

  it('shows the applied language, and a dropped one as following the browser', () => {
    const { host, page } = setUp();
    act(() => page.locale.store.setState({ mode: 'zh-CN', locale: 'zh-CN' }));
    expect(getTag(host, `#${LANGUAGE_SELECT}`, 'select').value).toBe('zh-CN');
    act(() => page.locale.store.setState({ mode: 'it', locale: 'en' }));
    expect(getTag(host, `#${LANGUAGE_SELECT}`, 'select').value).toBe('system');
  });


  it('saves a language chosen in the picker', async () => {
    const { host, writes, settings } = setUp();
    const frame = getElement(host, `[data-select="${LANGUAGE_SELECT}"]`);
    await act(async () => {
      getTag(frame, '._x_extension_select_trigger_2024_unique_', 'button').click();
    });
    await act(async () => {
      getElement(frame, '[data-value="en"]').click();
    });
    await settings.settle();
    expect(writes).toContainEqual({ [Settings.language.key]: 'en' });
  });






});
