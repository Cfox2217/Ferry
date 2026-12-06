// The worker and content scripts' session state.
import { defineSettingFamily } from './define';
import { opaque } from './schema';

// The worker's record of each tab's top frame navigation and of the search
// overlay loading in it, so a restarted worker can finish what it started.
const overlayNavigationState = defineSettingFamily({
  prefix: '_x_extension_overlay_navigation_state_2026_unique_:',
  area: 'session',
  schema: opaque()
});

const overlayLoadingRecord = defineSettingFamily({
  prefix: '_x_extension_overlay_loading_record_2026_unique_:',
  area: 'session',
  schema: opaque()
});

export {
  overlayLoadingRecord,
  overlayNavigationState,
};
