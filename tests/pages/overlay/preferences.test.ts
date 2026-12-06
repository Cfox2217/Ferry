import { describe, expect, it } from 'vitest';
import * as settings from '../../../src/domain/settings';
import { bootOverlayPage, waitFor } from './boot';

// The overlay reads its preferences as it opens and follows them while open.
describe('Overlay preferences', () => {
  it('reads the synchronized size in its batched startup read', async () => {
    const page = await bootOverlayPage();

    await page.open();

    expect(page.storageReads.some((read) => read.keys.length > 1 && read.keys.includes(settings.overlaySizeMode.key))).toBe(true);
  });

  it('draws ordinary rows, without the removed simple-mode mark', async () => {
    const page = await bootOverlayPage();
    await page.open();

    await page.type('cats');
    await waitFor(() => page.suggestions().length > 0, 'the overlay showed no results');
    expect(page.suggestions().every((row) => row.getAttribute('data-simple-mode') === null)).toBe(true);
  });
});
