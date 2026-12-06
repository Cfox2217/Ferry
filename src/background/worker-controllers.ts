// The worker's long-lived controllers that message handlers use: progress
// tracking of pinned cards (Labs) and the page context menu item that adds a
// page to the New Tab shortcuts.
//
// They are created here and started by background.ts, which wires the
// browser events, so starting them keeps its place in the worker's startup.
import * as LumnoSettings from '../domain/settings';
import * as LumnoPageShortcutMenu from './page-shortcut-menu';
import {
  loadLocaleMessages,
  providerStorageRuntime,
  workerSettings
} from './worker-context';
import * as Tracker from './progress/tracker';

// Labs: tracked pinned cards follow the episode or chapter the person is on.
function isProgressTrackingEnabled(): boolean {
  return workerSettings.get(LumnoSettings.progressTrackingEnabled);
}

const progressTracker = Tracker.createProgressTracker({
  chromeApi: chrome,
  settingsStore: workerSettings,
  isEnabled: isProgressTrackingEnabled
});

// Attaches the tracker to tab events.
function startProgressTracking(): void {
  progressTracker.attach();
}

// The page context menu item that adds the page to the New Tab shortcuts;
// null where the browser has no context menus.
const pageShortcutMenuController = chrome.contextMenus
  ? LumnoPageShortcutMenu.createController({ chrome, provider: providerStorageRuntime,
    settingsStore: workerSettings, loadLocaleMessages }) : null;

export {
  isProgressTrackingEnabled,
  pageShortcutMenuController,
  progressTracker,
  startProgressTracking
};
