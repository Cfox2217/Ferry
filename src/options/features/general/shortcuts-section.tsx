// The General tab's Shortcuts section: the way to the browser's shortcuts
// page, the search shortcut's chip, and the list of fixed keys.
import { useMemo } from 'react';
import * as LumnoMessaging from '../../../platform/messaging';
import { useStore } from '../../../shared/react/use-store';
import { useMessages, useOptionsPage } from '../../app/context';
import {
  GeneralShortcutsSection as GeneralShortcutsView,
  type GeneralShortcutsSectionHandlers
} from '../../react/general-shortcuts-section';
import { buildShortcutReference, getSearchShortcutLabel } from '../shortcuts/shortcut-copy';

export function GeneralShortcutsSection() {
  const { commands, isMacPlatform, showToast } = useOptionsPage();
  const t = useMessages();
  const commandsState = useStore(commands.store);

  const handlers = useMemo<GeneralShortcutsSectionHandlers>(() => ({
    onOpenShortcutsPage() {
      LumnoMessaging.sendBackgroundMessage(chrome.runtime, { action: 'openExtensionShortcutsPage' }, (response) => {
        if (chrome.runtime.lastError || !response || response.ok === false) {
          showToast(t('toast_error', '操作失败，请重试。'), true);
        }
      });
    }
  }), [showToast, t]);

  return (
    <GeneralShortcutsView
      handlers={handlers}
      model={{
        title: t('settings_shortcuts_section_title', '快捷键设置'),
        description: {
          prefix: t('settings_shortcuts_browser_desc_prefix', '需在 '),
          extensions: t('settings_shortcuts_browser_desc_path_extensions', '「扩展程序」'),
          shortcuts: t('settings_shortcuts_browser_desc_path_shortcuts', '「键盘快捷键」'),
          suffix: t('settings_shortcuts_browser_desc_suffix', ' 修改快捷键')
        },
        openLabel: t('settings_shortcuts_action', '前往快捷键设置'),
        search: {
          title: t('settings_shortcuts_title', '唤起聚焦搜索窗口'),
          status: getSearchShortcutLabel(commandsState, isMacPlatform, t)
        },
        referenceLabel: t('shortcut_reference_title', '快捷键列表'),
        reference: commandsState.read ? buildShortcutReference(commandsState, isMacPlatform, t) : null
      }}
    />
  );
}
