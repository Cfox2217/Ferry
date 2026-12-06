import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import newtabHtml from '../../../newtab.html?raw';
import {
  NEWTAB_TIME_FONTS,
  NEWTAB_TOP_CONTENT_TIME,
  newtabTimeFont,
  newtabTimeSecondsVisible,
  newtabTopContentMode
} from '../../../src/domain/settings/newtab-time';
import { createBrowserFake } from '../../fakes/browser';
import { parsePageCss, readRepoFile } from '../../fakes/css';
import { getElement, required } from '../../fakes/dom';
import { bootReadyNewtab } from './boot';
import { pause } from './search-page';

// The New Tab clock follows its face and seconds settings; its colons, its
// seconds and the seconds swap ship with the page, and no font does.
describe('New Tab clock', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('lang');
  });

  it('draws the stored face and seconds and follows changes from Settings', async () => {
    const browser = createBrowserFake({
      sync: {
        [newtabTopContentMode.key]: NEWTAB_TOP_CONTENT_TIME,
        [newtabTimeSecondsVisible.key]: true,
        [newtabTimeFont.key]: 'serif'
      }
    });
    // The page's markup names its language before its scripts set it.
    document.documentElement.lang = 'zh-CN';
    await bootReadyNewtab(browser);
    await pause(100);
    const clock = () => getElement(document, '#_x_extension_newtab_wordmark_2026_unique_ time.x-nt-time-mark');
    const face = required(NEWTAB_TIME_FONTS.find((item) => item.id === 'serif'), 'the serif face');
    const style = () => clock().getAttribute('style') || '';

    expect(clock().getAttribute('data-time-font')).toBe('serif');
    expect(clock().getAttribute('data-show-seconds')).toBe('true');
    expect(clock().getAttribute('datetime')).toMatch(/^\d\d:\d\d:\d\d$/);
    expect(style()).toContain('ui-serif');
    expect(style()).toMatch(/font-weight: 300/);
    // The default size at full width, narrowing with the window.
    expect(style()).toContain('clamp(56px, 5.6vw, 72px)');
    expect(face.weight).toBe(300);

    await act(async () => browser.storage.sync.externalSet({ [newtabTimeSecondsVisible.key]: false }));
    await pause(150);
    expect(clock().getAttribute('data-show-seconds')).toBe('false');
    expect(document.querySelectorAll('.x-nt-time-seconds-digit')).toHaveLength(0);
  });

  it('ships no font of its own: every face is one the system already has', () => {
    NEWTAB_TIME_FONTS.forEach((font) => expect(font.family).not.toMatch(/Lumno Clock/));
    const page = new DOMParser().parseFromString(newtabHtml, 'text/html');
    const stylesheets = Array.from(page.querySelectorAll('link[rel="stylesheet"]'), (link) => link.getAttribute('href') || '');
    expect(stylesheets.filter((href) => /clock/.test(href))).toEqual([]);
  });

  it('rests a faint colon between the digits and sets the seconds apart from them', () => {
    const css = parsePageCss('newtab.html');
    const colon = css.rule('#_x_extension_newtab_wordmark_2026_unique_ .x-nt-time-colon');
    const seconds = css.rule('#_x_extension_newtab_wordmark_2026_unique_ .x-nt-time-seconds-value');

    // The face decides how far the colon rises, through the variable it sets on the clock.
    expect(colon?.get('transform')).toBe('translateY(var(--x-nt-clock-colon-shift, -0.11em))');
    expect(Number(colon?.get('opacity'))).toBeLessThan(0.6);
    expect(seconds?.get('font-size')).toBe('0.36em');
    expect(Number(seconds?.get('opacity'))).toBeLessThan(0.7);
  });

  it('swaps the seconds with a slight scale, without blinking or moving off the line', () => {
    const css = parsePageCss('newtab.html');
    const frames = required(css.keyframes('_x_nt_time_seconds_soft_swap_2026_unique_'), 'the seconds swap keyframes');
    expect([frames['0%'].getPropertyValue('transform'), frames['100%'].getPropertyValue('transform')]).toEqual(['scale(0.985)', 'scale(1)']);
    expect(Object.values(frames).map((frame) => frame.cssText).join(' ')).not.toMatch(/opacity|translate/);
    const digit = required(css.rule('.x-nt-time-seconds-digit', '*'), 'the seconds digit style');
    expect(css.entries.filter((entry) => entry.selectors.some((selector) => selector.includes('.x-nt-time-seconds-digit')))
      .map((entry) => entry.style.getPropertyValue('animation')).join(' ')).toMatch(/_x_nt_time_seconds_soft_swap_2026_unique_ 120ms/);
    expect(digit.has('filter')).toBe(false);
    expect(digit.has('will-change')).toBe(false);
  });

  it.each([
    ['en', 'Clock font', 'Show seconds'],
    ['zh_CN', '时钟字体', '显示秒数'],
  ])('names the clock settings in %s', (locale, fontTitle, secondsTitle) => {
    const messages: Record<string, { message?: string } | undefined> = JSON.parse(readRepoFile(`_locales/${locale}/messages.json`));
    expect([messages.newtab_time_font_title?.message, messages.newtab_time_show_seconds_title?.message])
      .toEqual([fontTitle, secondsTitle]);
    // Every face has a name of its own in the page's language.
    expect(NEWTAB_TIME_FONTS.map((font) => messages[font.labelKey]?.message)).toEqual(
      locale === 'en' ? ['Sans', 'Serif', 'Mono'] : ['无衬线', '衬线', '等宽']
    );
  });
});
