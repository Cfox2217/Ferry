// Shortcut queries.
import { loadShortcutRules } from '../worker-context';
import type { HandlersFor } from '../message-router';
import { getConfiguredFallbackShortcut } from '../command-service';

type ShortcutAction =
  | 'getShowSearchShortcut' | 'getShortcutRules';

// Configured shortcuts.
const SHORTCUT_MESSAGE_HANDLERS: HandlersFor<ShortcutAction> = Object.freeze({
  getShowSearchShortcut(request, sender, sendResponse) {
    getConfiguredFallbackShortcut((shortcut) => {
      sendResponse({ shortcut: shortcut || '' });
    });
    return true;
  },
  getShortcutRules(request, sender, sendResponse) {
    loadShortcutRules().then((items) => {
      sendResponse({ items: items });
    });
    return true;
  }
});

export {
  SHORTCUT_MESSAGE_HANDLERS
};
export type {
  ShortcutAction
};
