import { describe, expect, it } from 'vitest';
import { formatShortcutReference } from './shortcut-display';
import { getBrowserShortcutDefinitions, getDefaultShortcut, getFixedShortcutDefinitions, getShortcutReferenceGroups } from './shortcut-reference';
import type { ShortcutDefinition } from './shortcut-reference';

const definitions = getBrowserShortcutDefinitions().concat(getFixedShortcutDefinitions());

function definition(id: string): ShortcutDefinition | undefined {
  return definitions.find((each) => each.id === id);
}

function searchItem(platform: string, id: string) {
  const group = getShortcutReferenceGroups({ platform }).find((each) => each.id === 'search');
  return group?.items.find((item) => item.id === id);
}

describe('shortcut reference', () => {
  it('lists only the show-search browser command', () => {
    expect(getBrowserShortcutDefinitions().map((each) => each.id)).toEqual(['show-search']);
    expect(definition('show-search')?.commandName).toBe('show-search');
    expect(definition('show-search-prefill')).toBeUndefined();
    expect(definition('show-search-prefill-v')).toBeUndefined();
  });

  it('lists the double-Tab search scope shortcut in the search group', () => {
    expect(definition('search-open-scope-menu')?.shortcut).toBe('Tab Tab');
    expect(searchItem('mac', 'search-open-scope-menu')).toBeDefined();
  });

  it('lists exactly the fixed keys that still exist', () => {
    expect(getFixedShortcutDefinitions().map((each) => each.id)).toEqual([
      'search-input-history',
      'search-navigate',
      'search-confirm',
      'search-tab-mode',
      'search-open-scope-menu',
      'search-close',
      'search-switch-new-tab'
    ]);
    expect(definition('search-number-jump')).toBeUndefined();
    expect(definition('search-current-tab')).toBeUndefined();
    expect(getShortcutReferenceGroups({}).map((each) => each.id)).toEqual(['search']);
  });

  it('gives the platform default chord for the browser command', () => {
    expect(getDefaultShortcut(definition('show-search'), 'mac')).toBe('Command+Shift+K');
    expect(getDefaultShortcut(definition('show-search'), 'windows')).toBe('Ctrl+Shift+K');
    // The search group lists the fixed keys only; the browser command has
    // its own row in Settings.
    expect(searchItem('mac', 'show-search')).toBeUndefined();
  });

  it.each(definitions.map((each) => [each.id, each]))('shows %s without Alt on macOS or raw arrow key names', (_id, each) => {
    const macLabel = formatShortcutReference(each.shortcut || each.defaultShortcut?.mac || '', { platform: 'mac' });
    const windowsLabel = formatShortcutReference(each.shortcut || each.defaultShortcut?.default || '', { platform: 'windows' });
    expect(macLabel).not.toMatch(/\bAlt\b|Arrow(?:Up|Down|Left|Right)/);
    expect(windowsLabel).not.toMatch(/Arrow(?:Up|Down|Left|Right)/);
  });
});
