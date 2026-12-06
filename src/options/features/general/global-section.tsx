// The top of the General tab: the page's language.
import { useStore } from '../../../shared/react/use-store';
import { UI_LOCALES } from '../../../domain/settings';
import { useMessages, useOptionsPage } from '../../app/context';
import {
  GeneralGlobalSection as GeneralGlobalView,
  type GeneralGlobalSectionHandlers
} from '../../react/general-global-section';

const LANGUAGE_SELECT_ID = '_x_extension_language_select_2024_unique_';

export function GeneralGlobalSection() {
  const { locale, getViewportTopInset } = useOptionsPage();
  const t = useMessages();
  const { mode } = useStore(locale.store);
  const handlers: GeneralGlobalSectionHandlers = {
    onLanguage(next) {
      locale.choose(next || 'system');
    },
    getViewportTopInset
  };
  const locales = UI_LOCALES.map((entry) => ({ value: entry.htmlLang, label: entry.name, labelKey: '' }));
  const known = mode === 'system' || locales.some((item) => item.value === mode);
  return (
    <GeneralGlobalView
      handlers={handlers}
      model={{
        title: t('settings_global_section_title', '全局设置'),
        language: {
          title: t('settings_language_title', '语言'),
          select: {
            id: LANGUAGE_SELECT_ID,
            labelledBy: `${LANGUAGE_SELECT_ID}_title`,
            value: known ? mode : 'system',
            searchPlaceholder: t('settings_language_search_placeholder', '搜索语言'),
            emptyLabel: t('settings_language_no_results', '没有匹配的语言'),
            items: [
              { value: 'system', labelKey: 'language_system', label: t('language_system', '跟随浏览器语言') },
              ...locales
            ]
          }
        }
      }}
    />
  );
}
