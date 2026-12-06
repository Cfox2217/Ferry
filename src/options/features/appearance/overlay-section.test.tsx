import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import * as Settings from '../../../domain/settings';
import { cleanUpOptionsViews, renderOptionsView } from '../../../../tests/fakes/options-page';
import { AppearanceOverlaySection } from './overlay-section';
import { getElement, getTags } from '../../../../tests/fakes/dom';

async function setUp() {
  const view = renderOptionsView(<AppearanceOverlaySection />);
  await view.settings.settle();
  return view;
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
});
