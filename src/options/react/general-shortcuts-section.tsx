import { ShortcutReference, type ShortcutReferenceRenderModel } from './shortcut-reference';

// The General tab's Shortcuts section: where the browser's shortcuts are
// changed, the search shortcut, and the list of fixed keys.
export interface GeneralShortcutsSectionModel {
  title: string;
  // "Change them in <Extensions> -> <Keyboard shortcuts>", in parts.
  description: { prefix: string; extensions: string; shortcuts: string; suffix: string };
  openLabel: string;
  search: { title: string; status: string };
  referenceLabel: string;
  // Null until the browser's commands are read.
  reference: ShortcutReferenceRenderModel | null;
}

export interface GeneralShortcutsSectionHandlers {
  onOpenShortcutsPage(): void;
}

export function GeneralShortcutsSection({
  model,
  handlers
}: {
  model: GeneralShortcutsSectionModel;
  handlers: GeneralShortcutsSectionHandlers;
}) {
  const { description, search } = model;
  return (
    <>
      <div className="_x_extension_setting_row_2024_unique_ _x_extension_section_header_2026_unique_">
        <div className="_x_extension_shortcuts_section_block_2026_unique_">
          <div className="_x_extension_shortcuts_section_title_row_2026_unique_">
            <div className="_x_extension_shortcuts_section_copy_2026_unique_">
              <p className="_x_extension_section_title_2024_unique_">{model.title}</p>
              <p className="_x_extension_shortcuts_section_desc_2026_unique_">
                <span>{description.prefix}</span>
                <span className="_x_extension_shortcuts_section_desc_path_2026_unique_">{description.extensions}</span>
                <span className="_x_extension_shortcuts_section_desc_path_2026_unique_"> -&gt; </span>
                <span className="_x_extension_shortcuts_section_desc_path_2026_unique_">{description.shortcuts}</span>
                <span>{description.suffix}</span>
              </p>
            </div>
            <button
              className="_x_extension_sync_button_2024_unique_ _x_extension_shortcut_submit_2024_unique_ _x_extension_shortcut_submit_primary_2024_unique_ _x_extension_shortcuts_link_2026_unique_"
              id="_x_extension_open_shortcuts_page_2026_unique_"
              onClick={handlers.onOpenShortcutsPage}
              type="button"
            >
              <span>{model.openLabel}</span>
            </button>
          </div>
        </div>
      </div>
      <div className="_x_extension_setting_row_2024_unique_">
        <div>
          <p className="_x_extension_setting_title_2024_unique_ _x_extension_setting_title_with_icon_2024_unique_">
            <span>{search.title}</span>
          </p>
        </div>
        <div className="_x_extension_sync_actions_2024_unique_ _x_extension_shortcuts_actions_2024_unique_">
          <div className="_x_extension_shortcuts_status_chip_2026_unique_" id="_x_extension_shortcuts_status_2024_unique_">
            {search.status}
          </div>
        </div>
      </div>
      <div aria-label={model.referenceLabel} className="_x_extension_shortcut_reference_2026_unique_" id="_x_extension_shortcut_reference_2026_unique_">
        <div className="_x_extension_shortcut_reference_list_2026_unique_" id="_x_extension_shortcut_reference_list_2026_unique_">
          {model.reference ? <ShortcutReference model={model.reference} /> : null}
        </div>
      </div>
    </>
  );
}
