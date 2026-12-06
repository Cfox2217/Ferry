// Device state that is not a preference: the asset revision open pages
// watch, the last settings transfer, and the storage schema version.
import { defineSetting } from './define';
import { custom, opaque } from './schema';

// Changes whenever images this device keeps are replaced, so open pages
// reload them.
const assetRevision = defineSetting({
  key: '_x_extension_asset_revision_2026_unique_',
  area: 'device',
  schema: opaque()
});

// When and how settings were last written by a settings file. Kept as file
// metadata; settings no longer sync between devices.
const syncMeta = defineSetting({
  key: '_x_extension_sync_meta_2024_unique_',
  area: 'preferences',
  schema: opaque()
});

// The storage schema version this device's migrations have reached
// (domain/settings/migrations.ts).
// A whole number, 0 for a device that never migrated.
const settingsSchemaVersion = defineSetting({
  key: '_x_extension_settings_schema_version_2026_unique_',
  area: 'device',
  schema: custom((value) => (typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : 0))
});

export {
  assetRevision,
  settingsSchemaVersion,
  syncMeta
};
