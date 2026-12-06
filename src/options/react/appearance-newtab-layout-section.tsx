// The New Tab layout rows of the Appearance tab.
import { SettingsRows, type SettingsRowModel, type SettingsRowsHandlers } from './settings-rows-view';

export interface AppearanceNewtabLayoutSectionModel {
  rows: SettingsRowModel[];
}

export interface AppearanceNewtabLayoutSectionHandlers {
  rows: SettingsRowsHandlers;
}

export function AppearanceNewtabLayoutSection({
  model,
  handlers
}: {
  model: AppearanceNewtabLayoutSectionModel;
  handlers: AppearanceNewtabLayoutSectionHandlers;
}) {
  return <SettingsRows handlers={handlers.rows} rows={model.rows} />;
}
