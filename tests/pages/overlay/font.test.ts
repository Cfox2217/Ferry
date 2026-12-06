import { describe, expect, it } from 'vitest';
import { bootOverlayPage, OVERLAY_ID } from './boot';
import { parseCss, readRepoFile } from '../../fakes/css';

// The overlay draws its text in the extension's one system stack. tokens.css
// never reaches a web page, so the closed shadow root defines the same token
// itself and every text rule follows it.

const FONT_VAR = '--lumno-font-sans';
const SYSTEM_FONT_STACK = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, " +
  "'Helvetica Neue', Arial, 'PingFang SC', sans-serif";

describe('Overlay font', () => {
  it('styles inline input parts with the token, and defines the system stack in its shadow root', async () => {
    const page = await bootOverlayPage();
    const root = await page.open();
    const inlineFonts = Array.from(root.querySelectorAll('[style]'))
      .map((element) => (element instanceof HTMLElement ? element.style.fontFamily : ''))
      .filter(Boolean);
    expect(inlineFonts.length).toBeGreaterThan(0);
    inlineFonts.forEach((value) => expect(value).toContain(`var(${FONT_VAR}`));
    // tokens.css never reaches the shadow root.
    const panelStyles = parseCss(Array.from(root.querySelectorAll('style'), (style) => style.textContent || '').join('\n'));
    expect(panelStyles.rule(`:where(#${OVERLAY_ID})`)?.get(FONT_VAR)).toBe(SYSTEM_FONT_STACK);
  });

  it('holds the system stack in tokens.css, and every overlay text rule follows the token', () => {
    expect(parseCss(readRepoFile('src/shared/tokens.css')).rule(':root')?.get(FONT_VAR)).toBe(SYSTEM_FONT_STACK);
    // Each text rule names the token or inherits it; none repeats the stack.
    ['src/overlay/suggestions-view.css', 'src/shared/search/search-input.css'].forEach((file) => {
      const fontRules = parseCss(readRepoFile(file)).entries
        .filter((entry) => entry.style.getPropertyValue('font-family') || entry.style.getPropertyValue('font'));
      expect(fontRules.length).toBeGreaterThan(0);
      fontRules.forEach((entry) => {
        const value = entry.style.getPropertyValue('font-family') || entry.style.getPropertyValue('font');
        if (value === 'inherit') {
          return;
        }
        if (/remixicon/.test(value)) {
          // Only icon glyphs keep their own font.
          expect(entry.selectors.some((selector) => selector.includes('ri-'))).toBe(true);
          return;
        }
        expect(value, `${file} ${entry.selectors.join(', ')}`).toMatch(/var\(--lumno-font-sans, sans-serif\)/);
      });
    });
  });
});
