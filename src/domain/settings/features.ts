// The worker and content scripts' session state and the release-page marker.
import { defineSetting, defineSettingFamily } from './define';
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

// When the release page last opened after an update.
const releasePageOpened = defineSetting({
  key: '_x_lumno_release_page_opened_2026_unique_',
  area: 'preferences',
  schema: opaque()
});

export {
  overlayLoadingRecord,
  overlayNavigationState,
  releasePageOpened,
};
