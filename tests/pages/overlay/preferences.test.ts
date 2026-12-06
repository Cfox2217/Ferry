import { describe, expect, it } from 'vitest';
import * as settings from '../../../src/domain/settings';
import { bootOverlayPage, settle, waitFor } from './boot';

// The overlay reads its preferences as it opens and follows them while open:
// the opening animation and simple mode.
describe('Overlay preferences', () => {
  it('reads the synchronized opening animation in its batched startup read', async () => {
    const page = await bootOverlayPage();

    await page.open();

    expect(page.storageReads.some((read) => read.keys.length > 1 && read.keys.includes(settings.overlayEnterAnimation.key))).toBe(true);
  });

  it('shows simple-mode rows from the first results and decorated ones once it is turned off', async () => {
    const page = await bootOverlayPage({ settings: { [settings.simpleModeEnabled.key]: true } });
    await page.open();

    await page.type('cats');
    await waitFor(() => page.suggestions().length > 0, 'the overlay showed no results');
    expect(page.suggestions().map((row) => row.getAttribute('data-simple-mode'))).toEqual(page.suggestions().map(() => 'true'));

    page.changeSetting(settings.simpleModeEnabled.key, false);
    await settle(100);
    await page.type('cats!');
    await waitFor(() => page.suggestions().length > 0 && page.suggestions().every((row) => row.getAttribute('data-simple-mode') === 'false'),
      'turning simple mode off did not show the decorated rows again');
  });
});
