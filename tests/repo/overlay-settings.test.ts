import { describe, expect, it } from 'vitest';
import { readLocaleMessages } from './repository';

// What the overlay font and opening animation settings need from the
// manifests and the locales. How the overlay applies them is covered by
// tests/pages/overlay/font.test.ts and entry-motion.test.ts.

describe('overlay font wiring', () => {
  it.each([
    ['en', ['Opening animation', 'Spring', 'Fade']],
    ['zh_CN', ['进入动画', '弹性', '淡入']]
  ])('names the choices in %s', (locale, labels) => {
    const messages = readLocaleMessages(locale);
    expect([
      messages.settings_overlay_enter_animation_title,
      messages.overlay_enter_animation_elastic,
      messages.overlay_enter_animation_fade
    ]).toEqual(labels);
  });
});
