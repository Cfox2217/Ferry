import { describe, expect, it } from 'vitest';
import { parsePageCss, type CssCondition, type ParsedCss } from '../../fakes/css';

// New Tab's layout as its stylesheets ship it: page scrolling, the bookmark
// section's frame and gaps, the narrow page and touch targets.

const css = parsePageCss('newtab.html');
const BOOKMARKS = '#_x_extension_newtab_bookmarks_2024_unique_';
const PHONE = /max-width:\s*640px/;
const TOUCH = /hover:\s*none/;

// The declarations `selector` gets (inside an @media / @supports block
// matching `condition`, when given); values are exact strings or RegExps.
function expectRule(selector: string, expected: Record<string, string | RegExp>, condition?: CssCondition, sheet: ParsedCss = css): void {
  const found = sheet.rule(selector, condition);
  expect(found, `a rule for ${selector}`).not.toBeNull();
  Object.entries(expected).forEach(([name, value]) => {
    const actual = found ? found.get(name) : null;
    if (value instanceof RegExp) {
      expect(String(actual), `${selector} ${name}`).toMatch(value);
    } else {
      expect(actual, `${selector} ${name}`).toBe(value);
    }
  });
}

function hasConditionalValue(condition: RegExp, name: string, value: string): boolean {
  return css.entries.some((entry) => entry.conditions.some((text) => condition.test(text)) &&
    entry.style.getPropertyValue(name).replace(/\s+/g, ' ').trim() === value);
}

describe('New Tab scrolling', () => {
  it('suppresses rubber-band overscroll at the root but keeps document scrolling as the fallback', () => {
    expectRule('html', { height: '100%', 'overscroll-behavior': 'none' });
    // The body grows with the page so the document, not a fixed-height body,
    // scrolls once the bookmarks run past the window.
    expectRule('body', { height: 'auto', 'min-height': '100%', 'overscroll-behavior': 'none', 'overflow-x': 'hidden', 'overflow-y': 'auto' });
  });
});

describe('the bookmark section', () => {
  it('sits a fixed gap below the shortcuts in the page flow', () => {
    expectRule(':root', { '--x-nt-bookmarks-gap': '28px' });
    expectRule(BOOKMARKS, {
      position: 'relative',
      'flex-direction': 'column',
      margin: 'var(--x-nt-bookmarks-gap, 28px) auto 0'
    });
    expectRule(`${BOOKMARKS}[data-visible="false"]`, { display: 'none' });
  });

  it('carries the card sizes itself, with no dock wrapper', () => {
    expectRule(BOOKMARKS, {
      '--x-nt-bookmarks-heading-size': '14px',
      '--x-nt-bookmark-card-height': '51px',
      '--x-nt-bookmark-card-padding': '13px 15px',
      '--x-nt-bookmark-icon-size': '22px',
      '--x-nt-bookmark-title-size': '14px'
    });
    expectRule('.x-nt-bookmarks-heading', { 'font-size': 'var(--x-nt-bookmarks-heading-size, 14px)' });
    expectRule('.x-nt-bookmark-card', {
      height: 'var(--x-nt-bookmark-card-height, 51px)',
      padding: 'var(--x-nt-bookmark-card-padding, 13px 15px)'
    });
  });

  it('aligns folder previews and keeps room for their rotation', () => {
    expectRule('.x-nt-folder-preview', { 'margin-right': '-2px' });
    expectRule('.x-nt-bookmark-card--folder.x-nt-bookmark-card--folder-expanded .x-nt-folder-preview', { padding: '2px 0 2px 3px' });
  });

  // The bottom dock, its densities and its scroller are gone; a rule for any
  // of them would style nothing.
  it('leaves no dock rule or token behind', () => {
    const leftovers = css.entries.filter((entry) => entry.selectors.some((selector) => (
      /bottom_dock|data-nt-bottom-dock-density|data-density|\.x-nt-bottom-layout|\.x-nt-stack-layout|\.x-nt-mobile-flow/.test(selector)
    )) || entry.style.names.some((name) => /^--x-nt-(bottom-)?dock-/.test(name)));
    expect(leftovers.map((entry) => entry.selectors.join(', '))).toEqual([]);
  });

  it('limits the suggestions by content, viewport and an open scope panel', () => {
    expectRule('#_x_extension_newtab_suggestions_container_2024_unique_', {
      'max-height': /^min\(.*--x-nt-suggestions-max-height.*--x-nt-suggestions-viewport-fit-max-height.*--x-nt-suggestions-menu-fit-max-height/
    });
  });
});

describe('the narrow page', () => {
  it('does not force wide content sections on phones', () => {
    expectRule(BOOKMARKS, { 'min-width': '0', width: 'min(96vw, var(--x-nt-content-max-width, 1040px))' }, /max-width:\s*520px/);
  });

  it('scrolls the document, respecting the safe areas and the visual viewport top', () => {
    expectRule('body.x-nt-narrow', {
      'min-height': '100dvh',
      'overflow-y': 'auto',
      'padding-top': /^max\(.*48px.*var\(--x-nt-visual-viewport-top-inset,.*env\(safe-area-inset-top\)/,
      'padding-bottom': 'max(48px, env(safe-area-inset-bottom))',
      'padding-inline': 'max(24px, env(safe-area-inset-left)) max(24px, env(safe-area-inset-right))'
    }, PHONE);
  });

  it('widens the bookmark section to the page column', () => {
    expectRule('body.x-nt-narrow #_x_extension_newtab_bookmarks_2024_unique_', { width: '100%', 'max-width': 'none' }, PHONE);
  });

  it('shows two columns on narrow viewports', () => {
    expectRule('#_x_extension_newtab_bookmarks_grid_2024_unique_', { 'grid-template-columns': 'repeat(2, minmax(0, 1fr))' }, /max-width:\s*860px/);
  });

  it('uses the compact vertical spacing budget and touch-safe shortcuts', () => {
    expectRule(':root', {
      '--x-nt-section-inner-gap': '10px',
      '--x-nt-grid-row-gap': '8px',
      '--x-nt-shortcuts-reserved-height': '64px',
      '--x-nt-shortcuts-section-margin-top': '10px',
      '--x-nt-shortcut-tile-size': 'min(var(--x-nt-shortcut-user-tile-size), 52px)',
      '--x-nt-shortcut-icon-size': 'min(var(--x-nt-shortcut-user-icon-size), 40px)'
    }, PHONE);
  });
});

describe('the corner controls', () => {
  it('take the corner size, 44px wherever input is by touch', () => {
    ['.x-nt-wallpaper-button', '.x-nt-feedback-button'].forEach((button) => {
      expectRule(button, { width: /^var\(--x-nt-corner-size/, height: /^var\(--x-nt-corner-size/ });
    });
    [PHONE, TOUCH].forEach((condition) => {
      expect(hasConditionalValue(condition, '--x-nt-corner-size', '44px'), String(condition)).toBe(true);
    });
  });

  it('clear the bottom safe area on phones', () => {
    expect(hasConditionalValue(PHONE, '--x-nt-corner-inset-y', 'max(10px, env(safe-area-inset-bottom))')).toBe(true);
  });

  it('keep the appearance button distinct over a wallpaper on phones', () => {
    expectRule('.x-nt-wallpaper-button', {
      background: 'var(--control-bg)',
      'border-color': 'var(--tab-border)',
      'backdrop-filter': 'blur(16px)'
    }, PHONE);
  });
});

describe('the appearance panel', () => {
  it('is safe-area aware and scrolls on its own on phones', () => {
    expectRule('.x-nt-wallpaper-panel', {
      position: 'fixed',
      left: 'max(12px, env(safe-area-inset-left))',
      right: 'max(12px, env(safe-area-inset-right))',
      bottom: 'calc(max(12px, env(safe-area-inset-bottom)) + 56px)',
      width: 'auto',
      'max-width': 'none',
      'max-height': 'calc(100dvh - 80px - var(--x-nt-top-safe-inset) - var(--x-nt-bottom-safe-inset))',
      '--x-nt-panel-padding': '16px'
    }, PHONE);
    expectRule('.x-nt-wallpaper-panel-scroll', { 'scrollbar-gutter': 'auto' }, PHONE);
  });
});
