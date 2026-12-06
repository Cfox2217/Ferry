import { describe, expect, it } from 'vitest';
import { OVERLAY_ICON_FAMILY, buildOverlayFontFaceCss, getOverlayFontFaces } from './overlay-icon-font';

const getUrl = (assetPath: string) => `chrome-extension://lumno/${assetPath}`;

describe('overlay icon face', () => {
  it('registers one Lumno-scoped icon face and no text face', () => {
    const faces = getOverlayFontFaces(getUrl);

    expect(faces).toEqual([
      {
        family: 'lumno-remixicon',
        url: 'chrome-extension://lumno/assets/remixicon/fonts/remixicon.woff2',
        descriptors: { display: 'swap' }
      }
    ]);
    expect(OVERLAY_ICON_FAMILY).toBe('lumno-remixicon');
  });

  it('declares the face as an @font-face rule with an escaped URL', () => {
    const css = buildOverlayFontFaceCss(getUrl);

    expect(css).toContain('@font-face {');
    expect(css).toContain('font-family: "lumno-remixicon";');
    expect(css).toContain('src: url("chrome-extension://lumno/assets/remixicon/fonts/remixicon.woff2") format("woff2");');
    expect(css).toContain('font-display: swap;');
  });
});
