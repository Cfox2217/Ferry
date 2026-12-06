// The worker's long-lived controllers that message handlers use: progress
// tracking of pinned cards (Labs).
//
// They are created here and started by background.ts, which wires the
// browser events, so starting them keeps its place in the worker's startup.
import * as LumnoSettings from '../domain/settings';
import { workerSettings } from './worker-context';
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

export {
  isProgressTrackingEnabled,
  progressTracker,
  startProgressTracking
};
