// The bookmark settings section: the section's switch and its grid rows and
// columns. Its runtime (newtab/section-panel-settings.ts) hands it a model.
import { SectionTrigger } from './panel-controls';
import { collapsible, type SectionSettingsModel } from './panel-model';
import { ref, Switch, PanelSlider } from './panel-primitives';
import type { WallpaperPanelContext } from './use-wallpaper-panel';

const BODY_ID = '_x_extension_newtab_bookmarkSettings_body_2026_unique_';

export function BookmarkSettingsSection({ panel, settings }: {
  panel: WallpaperPanelContext;
  settings: SectionSettingsModel;
}) {
  const { sliderBubble } = panel;
  const { bookmark, actions } = settings;
  const open = bookmark.enabled && bookmark.expanded;
  return (
    <div {...ref('bookmarkSettingsSection')} className="x-nt-wallpaper-section">
      <div className="x-nt-wallpaper-panel-header">
        <SectionTrigger
          bodyId={BODY_ID}
          disabled={!bookmark.enabled}
          expanded={open}
          label={bookmark.title}
          onToggle={actions.toggleBookmarkExpanded}
          title={bookmark.title}
          titleRef="bookmarkSettingsTitle"
          triggerRef="bookmarkSettingsTrigger"
        />
        <Switch
          name="bookmarkSettingsToggle"
          onChange={actions.setBookmarkVisible}
          toggle={{ checked: bookmark.enabled, label: bookmark.title }}
        />
      </div>
      <div
        {...ref('bookmarkSettingsBody')}
        {...collapsible(open)}
        className="x-nt-panel-section-body x-nt-panel-collapsible"
        id={BODY_ID}
      >
        <div {...ref('bookmarkGridSettings')} className="x-nt-panel-field-group">
          <div className="x-nt-overlay-control">
            <PanelSlider
              bubble={sliderBubble}
              labelRef="bookmarkRowsLabel"
              marks={[0, 300 / 7, 100]}
              name="bookmarkRowsSlider"
              onChange={actions.setBookmarkRows}
              slider={bookmark.rows}
            />
          </div>
          <div className="x-nt-overlay-control">
            <PanelSlider
              bubble={sliderBubble}
              labelRef="bookmarkColumnsLabel"
              marks={[0, 50, 100]}
              name="bookmarkColumnsSlider"
              onChange={actions.setBookmarkColumns}
              slider={bookmark.columns}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
