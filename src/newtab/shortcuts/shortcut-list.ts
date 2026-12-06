// The shortcuts the page shows, in order. The shortcuts controller loads
// and saves them; a drag reorders the list while it previews a move.
import type { ShortcutItem } from '../../domain/shortcuts/types';

class ShortcutList {
  private list: ShortcutItem[] = [];

  get items(): ShortcutItem[] {
    return this.list;
  }

  replaceItems(items: ShortcutItem[]): void {
    this.list = items;
  }
}

export { ShortcutList };
