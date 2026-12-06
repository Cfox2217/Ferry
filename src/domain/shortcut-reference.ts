interface DefaultShortcut {
  default: string;
  mac?: string;
}

// A row of the shortcut reference: a browser command the user can rebind,
// or a fixed key inside Lumno's own surfaces.
interface ShortcutDefinition {
  id: string;
  commandName?: string;
  titleKey: string;
  titleFallback: string;
  descKey: string;
  descFallback: string;
  defaultShortcut?: DefaultShortcut;
  shortcut?: string;
  shortcutLabelKey?: string;
  shortcutLabelFallback?: string;
}

interface ShortcutReferenceItem extends ShortcutDefinition {
  editable: boolean;
  shortcut: string;
}

interface ShortcutReferenceGroup {
  id: string;
  titleKey: string;
  titleFallback: string;
  items: ShortcutReferenceItem[];
}

// The fields of chrome.commands.Command the reference reads.
interface CommandSnapshot {
  name?: string;
  shortcut?: string;
}

const BROWSER_SHORTCUTS: ShortcutDefinition[] = [
  {
    id: 'show-search',
    commandName: 'show-search',
    titleKey: 'shortcut_reference_show_search_title',
    titleFallback: 'Open command bar',
    descKey: 'shortcut_reference_show_search_desc',
    descFallback: 'Open Lumno on the current page',
    defaultShortcut: {
      default: 'Ctrl+Shift+K',
      mac: 'Command+Shift+K'
    }
  }
];

const FIXED_SHORTCUTS: ShortcutDefinition[] = [
  {
    id: 'search-input-history',
    titleKey: 'shortcut_reference_search_input_history_title',
    titleFallback: 'Previous or next input',
    descKey: 'shortcut_reference_search_input_history_desc',
    descFallback: 'Move backward or forward through submitted input history',
    shortcut: 'Alt+ArrowUp / Alt+ArrowDown'
  },
  {
    id: 'search-navigate',
    titleKey: 'shortcut_reference_search_navigate_title',
    titleFallback: 'Move through suggestions',
    descKey: 'shortcut_reference_search_navigate_desc',
    descFallback: 'Move the active result in Lumno search and New Tab',
    shortcut: 'ArrowUp / ArrowDown'
  },
  {
    id: 'search-confirm',
    titleKey: 'shortcut_reference_search_confirm_title',
    titleFallback: 'Run selected action',
    descKey: 'shortcut_reference_search_confirm_desc',
    descFallback: 'Open, search, or switch to the tab a result is open in',
    shortcut: 'Enter'
  },
  {
    id: 'search-tab-mode',
    titleKey: 'shortcut_reference_search_tab_mode_title',
    titleFallback: 'Complete or enter search scope',
    descKey: 'shortcut_reference_search_tab_mode_desc',
    descFallback: 'Complete the suggestion, or narrow search to the scope the input names',
    shortcut: 'Tab'
  },
  {
    id: 'search-open-scope-menu',
    titleKey: 'shortcut_reference_search_open_scope_menu_title',
    titleFallback: 'Open search scope panel',
    descKey: 'shortcut_reference_search_open_scope_menu_desc',
    descFallback: 'When the input is empty, press Tab twice; with a search scope selected, press Tab once',
    shortcut: 'Tab Tab'
  },
  {
    id: 'search-close',
    titleKey: 'shortcut_reference_search_close_title',
    titleFallback: 'Close or leave mode',
    descKey: 'shortcut_reference_search_close_desc',
    descFallback: 'Close Lumno search or leave the search scope',
    shortcut: 'Escape'
  },
  {
    id: 'search-switch-new-tab',
    titleKey: 'shortcut_reference_search_switch_new_tab_title',
    titleFallback: 'Open in the other tab',
    descKey: 'shortcut_reference_search_switch_new_tab_desc',
    descFallback: 'Flip where a result opens, and open a matched tab result in a new tab',
    shortcut: 'Shift+Enter'
  }
];

const REFERENCE_GROUPS: Array<{ id: string; titleKey: string; titleFallback: string; itemIds: string[] }> = [
  {
    id: 'search',
    titleKey: 'shortcut_reference_group_search',
    titleFallback: 'Command bar',
    itemIds: [
      'search-input-history',
      'search-navigate',
      'search-confirm',
      'search-tab-mode',
      'search-open-scope-menu',
      'search-close',
      'search-switch-new-tab'
    ]
  }
];

function cloneShortcut(item: ShortcutDefinition): ShortcutDefinition {
  return Object.assign({}, item, {
    defaultShortcut: item.defaultShortcut ? Object.assign({}, item.defaultShortcut) : item.defaultShortcut
  });
}

function getBrowserShortcutDefinitions() {
  return BROWSER_SHORTCUTS.map(cloneShortcut);
}

function getFixedShortcutDefinitions() {
  return FIXED_SHORTCUTS.map(cloneShortcut);
}

function getDefaultShortcut(definition: ShortcutDefinition | null | undefined, platform?: string): string {
  const defaults: Partial<DefaultShortcut> = definition && definition.defaultShortcut ? definition.defaultShortcut : {};
  const normalizedPlatform = String(platform || '').toLowerCase();
  if (normalizedPlatform.indexOf('mac') !== -1 && defaults.mac) {
    return defaults.mac;
  }
  return defaults.default || '';
}

function getCommandShortcutMap(commands: readonly CommandSnapshot[] | null | undefined): Map<string, string> {
  const map = new Map<string, string>();
  if (!commands) {
    return map;
  }
  commands.forEach((command) => {
    if (!command || !command.name) {
      return;
    }
    map.set(String(command.name), typeof command.shortcut === 'string' ? command.shortcut.trim() : '');
  });
  return map;
}

function getShortcutReferenceGroups(options?: { commands?: CommandSnapshot[]; platform?: string }): ShortcutReferenceGroup[] {
  const config = options || {};
  const hasCommandSnapshot = Array.isArray(config.commands);
  const commandShortcuts = getCommandShortcutMap(config.commands);
  const platform = config.platform || '';
  const browserItems = BROWSER_SHORTCUTS.map((item) => {
    const shortcut = hasCommandSnapshot && item.commandName && commandShortcuts.has(item.commandName)
      ? commandShortcuts.get(item.commandName) || ''
      : getDefaultShortcut(item, platform);
    return Object.assign(cloneShortcut(item), {
      editable: true,
      shortcut
    });
  });
  const fixedItems = FIXED_SHORTCUTS.map((item) => {
    const definition = cloneShortcut(item);
    return Object.assign(definition, {
      editable: false,
      shortcut: definition.defaultShortcut
        ? getDefaultShortcut(definition, platform)
        : definition.shortcut || ''
    });
  });
  const itemById = new Map<string, ShortcutReferenceItem>(browserItems.concat(fixedItems).map((item) => [item.id, item]));
  return REFERENCE_GROUPS.map((group) => ({
    id: group.id,
    titleKey: group.titleKey,
    titleFallback: group.titleFallback,
    items: group.itemIds
      .map((id) => itemById.get(id))
      .filter((item): item is ShortcutReferenceItem => Boolean(item))
  }));
}

export {
  getBrowserShortcutDefinitions,
  getFixedShortcutDefinitions,
  getDefaultShortcut,
  getShortcutReferenceGroups
};
export type { ShortcutDefinition, ShortcutReferenceGroup, ShortcutReferenceItem };
