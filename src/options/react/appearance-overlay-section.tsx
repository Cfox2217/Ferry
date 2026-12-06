import {
  SettingsRows,
  type SettingsRowModel,
  type SettingsRowsHandlers
} from './settings-rows-view';

export interface AppearanceOverlaySectionModel {
  rows: SettingsRowModel[];
}

export type AppearanceOverlaySectionHandlers = SettingsRowsHandlers;

export function AppearanceOverlaySection({
  model,
  handlers
}: {
  model: AppearanceOverlaySectionModel;
  handlers: AppearanceOverlaySectionHandlers;
}) {
  return <SettingsRows handlers={handlers} rows={model.rows} />;
}
