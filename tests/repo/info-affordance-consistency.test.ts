// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { parseStylesheet, type CssRule, type ParsedCss } from '../fakes/css';
import { readRepoText } from './repository';

// Info buttons look the same on every page. (Settings drawing every info
// affordance with the shared InfoButton is checked in tests/pages/options.)

const INFO = '._x_extension_info_button_2026_unique_';

function rule(css: ParsedCss, selector: string): CssRule {
  const found = css.rule(selector);
  if (!found) {
    throw new Error(`missing CSS rule for ${selector}`);
  }
  return found;
}

describe('info buttons', () => {
  const shared = parseStylesheet('src/shared/ui/info-button.css');

  it('gives the shared InfoButton a 20px circular hit area', () => {
    const button = rule(shared, INFO);

    expect([button.get('width'), button.get('height'), button.get('border-radius')]).toEqual(['20px', '20px', '999px']);
  });

  it.each(['src/options/options.html', 'newtab.html'])('load the shared info styles in %s', (page) => {
    const doc = new DOMParser().parseFromString(readRepoText(page), 'text/html');

    expect(doc.querySelector('link[href="../shared/ui/info-button.css"]')).not.toBeNull();
  });
});
