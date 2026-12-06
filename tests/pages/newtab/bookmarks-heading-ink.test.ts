import { describe, expect, it } from 'vitest';
import { parsePageCss } from '../../fakes/css';
import { createAdaptiveToneTargets } from '../../../src/newtab/dom/adaptive-tone-targets';

// The heading of the bookmarks section follows the wallpaper under it, as the
// pager at the other end of its header does: plain black over a light
// wallpaper, light ink over a dark one.

const newtab = parsePageCss('newtab.html');

describe('the bookmarks heading over a wallpaper', () => {
  it('is a tone target of its own, beside the pager', () => {
    const titleWrap = document.createElement('div');
    const pager = document.createElement('div');
    const previousButton = document.createElement('button');
    pager.appendChild(previousButton);
    const getTargets = createAdaptiveToneTargets({
      root: document.createElement('div'),
      shortcutGrid: document.createElement('div'),
      shortcutTiles: [],
      shortcutGroupHeaders: [],
      topContentContainer: document.createElement('div'),
      bookmarkTitleWrap: titleWrap,
      bookmarkPagerPrevButton: previousButton
    });

    const targets = getTargets();
    const heading = targets.find((target) => target?.element === titleWrap);
    const pagerTarget = targets.find((target) => target?.element === pager);

    // Each reads the wallpaper under itself, not one sample for the whole row.
    expect(heading?.sampleElement).toBe(titleWrap);
    expect(heading?.toneGroup).toBeUndefined();
    expect(heading?.iconButton).toBeUndefined();
    expect(pagerTarget?.iconButton).toBe(true);
  });

  it('draws plain black where the wallpaper under it calls for dark ink', () => {
    const overDarkInk = newtab.rule(
      'body[data-wallpaper-active="true"] .x-nt-bookmarks-title-wrap[data-wallpaper-ink="dark"] .x-nt-bookmarks-heading'
    );
    const overLightInk = newtab.rule(
      'body[data-wallpaper-active="true"] .x-nt-bookmarks-title-wrap .x-nt-bookmarks-heading'
    );

    expect(overDarkInk?.get('color')).toBe('#000');
    expect(overLightInk?.get('color')).toBe('var(--x-nt-wallpaper-adaptive-ink)');
  });
});
