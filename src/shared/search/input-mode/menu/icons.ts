// Which icon a mode menu tile shows (a built-in line icon or a glyph) and
// its colors.
import { getModeLineIconPaths } from '../line-icons';
import { getModeMenuTileColors } from '../colors';
import type { ModeColorOptions } from '../colors';
import type { ModeMenuTileColors, ModeMenuTileIcon } from '../mode-menu-model';
import type { ModeMenuItem } from '../types';

type ModeMenuIconOptions = ModeColorOptions;

function getLineIconName(item: ModeMenuItem): string {
  const name = item.menuIconName ? String(item.menuIconName).trim() : '';
  return getModeLineIconPaths(name) ? name : '';
}

class ModeMenuIcons {
  private readonly options: ModeMenuIconOptions;

  constructor(options: ModeMenuIconOptions) {
    this.options = options;
  }

  tileColors(item: ModeMenuItem): ModeMenuTileColors {
    return getModeMenuTileColors(this.options, item.theme || this.options.defaultTheme, item.menuIconName);
  }

  tileIcon(item: ModeMenuItem): ModeMenuTileIcon {
    return {
      lineIcon: getLineIconName(item),
      glyphName: item.iconName || 'ri-search-line',
      iconUrl: '',
      iconHost: ''
    };
  }

  dispose(): void {}
}

export type { ModeMenuIconOptions };
export { ModeMenuIcons };
