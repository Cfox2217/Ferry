// The scripts the worker injects into web pages, and the commands it sends
// them. Each one is an ES module the browser loads once per page; the worker
// imports it in the page (src/platform/injection.ts) and calls its run() with
// one of these commands. Commands arrive from another world, so every app
// reads them as untrusted.

const INJECTED_APP_PATHS = Object.freeze({
  'icon-font-preload': 'build/injected/icon-font-preload.js',
  overlay: 'build/injected/overlay.js',
  'ai-prompt-submit': 'build/injected/ai-prompt-submit.js'
});

type InjectedAppName = keyof typeof INJECTED_APP_PATHS;

// The search overlay's host element, which the worker checks after a toggle.
const OVERLAY_HOST_ID = '_x_extension_overlay_host_2026_unique_';
// The search panel inside the host.
const OVERLAY_PANEL_ID = '_x_extension_overlay_2024_unique_';

// Opens or closes the search overlay with the window's tabs and the context
// the worker opened it with; the overlay reads both as untrusted.
interface OverlayToggleCommand {
  type: 'toggle';
  tabs: unknown;
  context: unknown;
}

interface OverlayReply {
  ok: boolean;
  reason?: string;
  overlayOpen?: boolean;
}

// Starts a script whose work then runs on messages and page events.
interface StartCommand {
  type: 'start';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object';
}

function readOverlayCommand(value: unknown): OverlayToggleCommand | null {
  if (!isRecord(value) || value.type !== 'toggle') {
    return null;
  }
  return { type: 'toggle', tabs: value.tabs, context: value.context };
}

function readStartCommand(value: unknown): StartCommand | null {
  return isRecord(value) && value.type === 'start' ? { type: 'start' } : null;
}

export {
  INJECTED_APP_PATHS,
  OVERLAY_HOST_ID,
  OVERLAY_PANEL_ID,
  readOverlayCommand,
  readStartCommand,
};
export type {
  InjectedAppName,
  OverlayReply,
  OverlayToggleCommand,
  StartCommand,
};
