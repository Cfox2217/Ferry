// The rows of the Appearance tab's webpage overlay section, from its values:
// the size row.
import { overlaySizeMode } from '../../../domain/settings/overlay-panel';
import type { OverlaySizeMode } from '../../../domain/settings/overlay-panel';
import type { GetMessage } from '../../options-types';
import type { AppearanceOverlaySectionModel } from '../../react/appearance-overlay-section';
import type { SegmentedControlItemModel } from '../../react/segmented-control';

const SIZE_MODES: readonly OverlaySizeMode[] = ['compact', 'standard', 'large'];

interface OverlayValues {
  sizeMode: OverlaySizeMode;
}

function getSizeItems(t: GetMessage): SegmentedControlItemModel[] {
  return SIZE_MODES.map((mode) => {
    switch (mode) {
      case 'compact':
        return { value: mode, labelKey: 'overlay_size_compact', label: t('overlay_size_compact', '小') };
      case 'standard':
        return { value: mode, labelKey: 'overlay_size_standard', label: t('overlay_size_standard', '标准') };
      case 'large':
        return { value: mode, labelKey: 'overlay_size_large', label: t('overlay_size_large', '大') };
    }
  });
}

function getOverlayModel(t: GetMessage, values: OverlayValues): AppearanceOverlaySectionModel {
  const sizeTitle = t('settings_overlay_size_title', '尺寸');
  return {
    rows: [
      { type: 'header', key: 'header', title: t('settings_webpage_focus_overlay_section_title', '网页聚焦搜索浮层') },
      {
        type: 'segmented',
        key: overlaySizeMode.key,
        compact: false,
        title: { text: sizeTitle },
        groupId: '_x_extension_overlay_size_tabs_wrap_2026_unique_',
        ariaLabel: sizeTitle,
        segmented: { activeValue: values.sizeMode, dataAttribute: 'data-overlay-size', items: getSizeItems(t) }
      }
    ]
  };
}

export { getOverlayModel };
export type { OverlayValues };
