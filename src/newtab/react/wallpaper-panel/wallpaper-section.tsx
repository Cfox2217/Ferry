// The wallpaper section: per-mode wallpapers, the source tabs (built-in and
// local) with their tiles, the overlay and the effect controls.
import type { ChangeEvent } from 'react';
import { ref, Switch, SegmentedChoice, PanelSlider } from './panel-primitives';
import { SectionTrigger, PanelSelect } from './panel-controls';
import {
  controlVisibility,
  collapsible,
  type WallpaperSourceTab,
  sourceTabId,
  sourcePanelId,
  SOURCE_TAB_REFS,
  EFFECT_SELECT_ID,
  EFFECT_SLIDER_KEYS,
  EFFECT_SLIDER_REFS
} from './panel-model';
import { WallpaperTile, activateOnKey, CustomWallpaperTile } from './wallpaper-tiles';
import type { WallpaperPanelContext } from './use-wallpaper-panel';
import { isNode } from '../../../shared/dom-guards';
import { RemixIcon } from '../../../shared/react/remix-icon';

export function WallpaperSection({ panel }: { panel: WallpaperPanelContext }) {
  const {
    wallpaper,
    wallpaperOpen,
    setWallpaperExpanded,
    wallpaperExpanded,
    actions,
    fileInput,
    state,
    sourceTabPanel,
    local,
    openFilePicker,
    showUploadTooltip,
    documentObj,
    registerSelect,
    sliderBubble,
    effect
  } = panel;
  return (
    <div className="x-nt-wallpaper-section">
      <div {...ref('panelHeader')} className="x-nt-wallpaper-panel-header">
        <SectionTrigger
          bodyId="_x_extension_newtab_wallpaper_body_2026_unique_"
          disabled={!wallpaper.enabled}
          expanded={wallpaperOpen}
          label={wallpaper.title}
          onToggle={() => {
            if (wallpaper.enabled) setWallpaperExpanded(!wallpaperExpanded);
          }}
          title={wallpaper.title}
          titleRef="panelTitle"
          triggerRef="wallpaperAccordionTrigger"
        />
        <Switch
          name="enabledToggle"
          onChange={(checked) => {
            if (checked) setWallpaperExpanded(true);
            actions.setWallpaperEnabled(checked);
          }}
          toggle={wallpaper.toggle}
        />
      </div>
      <input
        {...ref('customInput')}
        accept="image/*"
        className="x-nt-wallpaper-file-input"
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          const file = event.currentTarget.files ? event.currentTarget.files[0] : null;
          // Reset so choosing the same file again still reports a change.
          event.currentTarget.value = '';
          if (file) actions.importWallpaperFile(file);
        }}
        ref={fileInput}
        tabIndex={-1}
        type="file"
      />
      <div
        {...ref('body')}
        {...controlVisibility(wallpaperOpen)}
        className="x-nt-wallpaper-body x-nt-panel-collapsible"
        data-active-tab={wallpaper.activeTab}
        id="_x_extension_newtab_wallpaper_body_2026_unique_"
      >
        <div className="x-nt-wallpaper-mode-sync">
          <span {...ref('modeSyncTitle')} className="x-nt-wallpaper-mode-sync-title">
            {wallpaper.modeSync.title}
          </span>
          <Switch name="modeSyncToggle" onChange={actions.setModeSync} toggle={wallpaper.modeSync.toggle} />
        </div>
        <div className="x-nt-wallpaper-tab-group">
          <div
            {...ref('modeRow')}
            {...collapsible(wallpaper.mode.visible)}
            className="x-nt-appearance-setting-row x-nt-wallpaper-mode-row x-nt-panel-collapsible"
          >
            <span {...ref('modeLabel')} className="x-nt-appearance-setting-title">{wallpaper.mode.label}</span>
            <SegmentedChoice
              buttonClassName="x-nt-segmented-tab x-nt-wallpaper-tab x-nt-wallpaper-mode-tab"
              className="x-nt-wallpaper-tabs x-nt-wallpaper-mode-tabs x-nt-row-tabs"
              indicatorClassName="x-nt-wallpaper-tabs-indicator x-nt-wallpaper-mode-tabs-indicator"
              indicatorRef="modeTabsIndicator"
              name="modeTabs"
              onSelect={actions.selectWallpaperMode}
              refFor={(mode) => (mode === 'light' ? 'lightModeTab' : 'darkModeTab')}
              role="tablist"
              segment={wallpaper.mode.tabs}
              valueAttribute="data-wallpaper-mode"
              visible={state.open && wallpaperOpen && wallpaper.mode.visible}
            />
          </div>
          <div className="x-nt-appearance-setting-row">
            <span {...ref('sourceLabel')} className="x-nt-appearance-setting-title">{wallpaper.source.label}</span>
            <SegmentedChoice<WallpaperSourceTab>
              buttonClassName="x-nt-segmented-tab x-nt-wallpaper-tab"
              className="x-nt-wallpaper-tabs x-nt-row-tabs"
              idFor={sourceTabId}
              indicatorClassName="x-nt-wallpaper-tabs-indicator"
              indicatorRef="tabsIndicator"
              name="tabs"
              onSelect={actions.selectSourceTab}
              panelIdFor={sourcePanelId}
              refFor={(tab) => SOURCE_TAB_REFS[tab]}
              role="tablist"
              segment={wallpaper.source.tabs}
              valueAttribute="data-wallpaper-tab"
              visible={state.open && wallpaperOpen}
            />
          </div>
        </div>
        <div
          {...ref('builtInGrid')}
          {...sourceTabPanel('built-in')}
          aria-label={wallpaper.builtIn.label || undefined}
          className="x-nt-wallpaper-grid x-nt-wallpaper-grid--built-in"
        >
          {wallpaper.builtIn.tiles.map((tile) => (
            <WallpaperTile
              key={tile.id}
              onPrime={() => actions.primeWallpaper(tile.id)}
              onSelect={() => actions.selectWallpaper(tile.id)}
              tile={tile}
            />
          ))}
        </div>
        <div
          {...ref('localGrid')}
          {...sourceTabPanel('local')}
          aria-label={local.label || undefined}
          className="x-nt-wallpaper-grid x-nt-wallpaper-grid--local"
        >
          <div
            {...ref('uploadTile')}
            aria-busy={local.upload.loading ? 'true' : 'false'}
            aria-disabled={local.upload.loading ? 'true' : 'false'}
            aria-label={local.upload.label || undefined}
            aria-pressed="false"
            className="x-nt-wallpaper-tile x-nt-wallpaper-upload-tile"
            data-loading={local.upload.loading ? 'true' : 'false'}
            data-selected="false"
            data-upload="true"
            onBlur={(event) => {
              const next = isNode(event.relatedTarget) ? event.relatedTarget : null;
              if (!next || !event.currentTarget.contains(next)) actions.hideTooltip();
            }}
            onClick={openFilePicker}
            onFocus={showUploadTooltip}
            onKeyDown={activateOnKey(openFilePicker)}
            onMouseEnter={showUploadTooltip}
            onMouseLeave={() => actions.hideTooltip()}
            role="button"
            tabIndex={0}
          >
            <span className="x-nt-wallpaper-thumb x-nt-wallpaper-upload-thumb">
              <span
                className="x-nt-wallpaper-upload-placeholder"
              >
                <RemixIcon name="ri-add-large-line" />
              </span>
            </span>
          </div>
          {local.tiles.map((tile) => (
            <CustomWallpaperTile
              actions={actions}
              deleteLabel={local.deleteLabel}
              key={tile.id}
              tile={tile}
            />
          ))}
        </div>
        <div className="x-nt-panel-divider x-nt-panel-divider--inset" />
        <div className="x-nt-effect-control">
          <div
            {...ref('overlayControl')}
            {...controlVisibility(true)}
            className="x-nt-overlay-control x-nt-overlay-control--effect"
          >
            <PanelSlider
              bubble={sliderBubble}
              labelClass="x-nt-appearance-setting-title x-nt-effect-slider-label"
              labelRef="overlayLabel"
              marks={[50]}
              name="overlaySlider"
              onChange={actions.setOverlay}
              slider={wallpaper.overlay}
            />
          </div>
          <div className="x-nt-appearance-setting-row x-nt-effect-control-header">
            <span {...ref('effectLabel')} className="x-nt-appearance-setting-title x-nt-effect-label">
              {effect.label}
            </span>
            <PanelSelect
              documentObj={documentObj}
              hostRef="effectSelectHost"
              id={EFFECT_SELECT_ID}
              registerControls={registerSelect}
              select={{ ...effect.select, onChange: actions.selectEffect }}
            />
          </div>
          <div
            {...ref('effectInkToneControl')}
            {...collapsible(effect.inkTone.visible)}
            className="x-nt-effect-slider-control x-nt-effect-ink-tone-control x-nt-panel-collapsible"
          >
            <div className="x-nt-appearance-setting-row">
              <span {...ref('effectInkToneLabel')} className="x-nt-appearance-setting-title">
                {effect.inkTone.label}
              </span>
              <SegmentedChoice
                buttonClassName="x-nt-segmented-tab x-nt-effect-option x-nt-effect-ink-tone-option"
                className="x-nt-effect-options x-nt-effect-ink-tone-options x-nt-row-tabs"
                indicatorClassName="x-nt-effect-indicator"
                indicatorRef="effectInkToneIndicator"
                name="effectInkToneOptions"
                onSelect={actions.selectInkTone}
                role="group"
                segment={effect.inkTone.tabs}
                valueAttribute="data-wallpaper-effect-ink-tone"
                visible={state.open && wallpaperOpen && effect.inkTone.visible}
              />
            </div>
          </div>
          {EFFECT_SLIDER_KEYS.map((key) => {
            const entry = effect.sliders[key];
            const refName = EFFECT_SLIDER_REFS[key];
            return (
              <div
                {...ref(`${refName}Control`)}
                {...collapsible(entry.visible)}
                className="x-nt-effect-slider-control x-nt-panel-collapsible"
                key={key}
              >
                <PanelSlider
                  bubble={sliderBubble}
                  className="x-nt-overlay-slider-wrap x-nt-effect-slider-wrap"
                  inputClass="x-nt-overlay-slider x-nt-effect-slider"
                  labelClass="x-nt-appearance-setting-title x-nt-effect-slider-label"
                  labelRef={`${refName}Label`}
                  marks={[50]}
                  name={`${refName}Slider`}
                  onChange={(value, change) => actions.setEffectParameter(key, value, change)}
                  slider={entry}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
