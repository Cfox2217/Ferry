import { SettingSelect, type SelectControlRenderModel } from './select-control';

// The top of the General tab: the page's language.
export interface GeneralGlobalSectionModel {
  title: string;
  language: {
    title: string;
    select: SelectControlRenderModel;
  };
}

export interface GeneralGlobalSectionHandlers {
  onLanguage(mode: string): void;
  getViewportTopInset(): number;
}

export function GeneralGlobalSection({
  model,
  handlers
}: {
  model: GeneralGlobalSectionModel;
  handlers: GeneralGlobalSectionHandlers;
}) {
  const { language } = model;
  return (
    <>
      <div className="_x_extension_setting_row_2024_unique_ _x_extension_section_header_2026_unique_">
        <p className="_x_extension_section_title_2024_unique_">{model.title}</p>
      </div>
      <div className="_x_extension_setting_row_2024_unique_">
        <div>
          <p className="_x_extension_setting_title_2024_unique_" id={language.select.labelledBy}>{language.title}</p>
        </div>
        <SettingSelect
          model={language.select}
          options={{
            getViewportTopInset: handlers.getViewportTopInset,
            onSelect: handlers.onLanguage,
            searchable: true
          }}
        />
      </div>
    </>
  );
}
