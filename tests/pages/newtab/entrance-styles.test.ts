import { describe, expect, it } from 'vitest';
import { parseCss, parsePageCss, readStylesheet, type CssCondition, type ParsedCss } from '../../fakes/css';

// New Tab's entrance as its stylesheets ship it: the page's own layers and
// controls, the shared search entry it opts into, and its feature hints.

const newtabCss = parsePageCss('newtab.html');
const searchInputCss = parseCss(readStylesheet('src/shared/search/search-input.css'));

function expectRule(selector: string, expected: Record<string, string | RegExp>, condition?: CssCondition, sheet: ParsedCss = newtabCss): void {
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

describe('the New Tab entrance', () => {
  it('hides the corner controls until their entrance state is installed', () => {
    ['.x-nt-wallpaper-control', '.x-nt-feedback-control', '.x-nt-bookmark-cascade-debug-control']
      .forEach((control) => expectRule(`body:not([data-nt-ready="1"]) ${control}`, { visibility: 'hidden' }));
  });

  it('enters shortcut tiles with a tight 10ms stagger and the bottom sections with them', () => {
    expectRule('body[data-nt-enter="run"] .x-nt-shortcuts-section[data-visible="true"] .x-nt-shortcut-tile', {
      animation: /calc\(20ms \+ \(var\(--x-nt-shortcut-enter-index\) \* 10ms\)\) both$/
    });
  });

  it('raises a visible appearance-button hint above the feedback button', () => {
    expectRule('.x-nt-wallpaper-control:has(> .x-lumno-feature-hint[data-visible="true"])', { 'z-index': '20' });
  });
});

describe('the shared search entry on New Tab', () => {
  it('leads with the New Tab timing and an ease-out from the center', () => {
    expectRule('.x-lumno-search-entry[data-lumno-search-entry="run"]', {
      animation: /^_x_lumno_search_entry_2026_unique_ .*var\(--x-lumno-search-entry-duration, 240ms\).*var\(--x-lumno-search-entry-delay, 20ms\) both$/,
      'transform-origin': 'center center'
    }, undefined, searchInputCss);
  });

  it('expands the field subtly without moving it or blurring its backdrop-filtered panel', () => {
    const frames = searchInputCss.keyframes('_x_lumno_search_entry_2026_unique_');
    expect(frames).not.toBeNull();
    const entry = frames || {};
    expect([entry['0%'].getPropertyValue('scale'), entry['100%'].getPropertyValue('scale')])
      .toEqual(['var(--x-lumno-search-entry-scale-start, 0.97) 1', '1']);
    Object.values(entry).forEach((frame) => {
      expect(frame.getPropertyValue('translate')).toBe('');
      expect(frame.getPropertyValue('filter')).not.toMatch(/blur/);
    });
  });

  it('is not duplicated by the page', () => {
    expect(newtabCss.keyframes('_x_lumno_search_entry_2026_unique_') || newtabCss.keyframes('_x_nt_search_entry_2026_unique_')).toBeNull();
  });

  it('is off for reduced-motion users', () => {
    expectRule('.x-lumno-search-entry[data-lumno-search-entry]', { animation: 'none', filter: 'none', opacity: '1', scale: '1' },
      /prefers-reduced-motion:\s*reduce/, searchInputCss);
  });
});

