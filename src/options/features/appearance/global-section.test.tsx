import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import * as Settings from '../../../domain/settings';
import { cleanUpOptionsViews, renderOptionsView } from '../../../../tests/fakes/options-page';
import { AppearanceGlobalSection } from './global-section';
import { getElement, getTags } from '../../../../tests/fakes/dom';

function setUp() {
  return renderOptionsView(<AppearanceGlobalSection />);
}

afterEach(cleanUpOptionsViews);

describe('Options Appearance global section', () => {
  it('shows the page\'s color mode in the gallery and saves a choice', async () => {
    const { host, page, writes, settings } = setUp();
    const themeRow = getElement(host, '#_x_extension_theme_mode_row_2026_unique_');
    expect(themeRow).not.toBeNull();
    act(() => page.pageTheme.store.setState({ mode: 'dark' }));
    const buttons = getTags(host, '._x_extension_theme_gallery_2026_unique_ button', 'button');
    expect(buttons.map((button) => button.dataset.active)).toEqual(['false', 'false', 'true']);
    act(() => buttons[0]?.click());
    await settings.settle();
    expect(writes).toEqual([{ [Settings.themeMode.key]: 'system' }]);
  });
});
