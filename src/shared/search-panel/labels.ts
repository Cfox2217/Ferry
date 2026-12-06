// What the search panel calls its local scopes: the input's prefix and tab
// hint and the scope icons, in the surface's language.
import type { LocalSearchScope } from '../../domain/search/types';
import type { InputModeProvider } from '../search/input-mode/types';
import type { RemixIconName } from '../ui/remix-icon';

// The surface's language: a message by key, or its fallback, with
// {name} placeholders filled in.
interface SearchLocale {
  t(key: string, fallback: string): string;
  formatMessage(key: string, fallback: string, values?: Record<string, string>): string;
}

function getLocalSearchScopeLabel({ t }: SearchLocale, scope: Pick<LocalSearchScope, 'sourceType'> | null | undefined): string {
  const sourceType = scope && scope.sourceType ? scope.sourceType : '';
  if (sourceType === 'bookmark') {
    return t('search_tag_bookmark', '书签');
  }
  return '';
}

function getLocalSearchScopeIconName(_sourceType: string): RemixIconName {
  return 'ri-bookmark-3-line';
}

// The tab hint a typed local scope trigger shows.
function getLocalSearchScopeTabHintProvider(locale: SearchLocale, scope: Pick<LocalSearchScope, 'sourceType'>): InputModeProvider {
  const source = getLocalSearchScopeLabel(locale, scope);
  return {
    key: `local:${scope.sourceType}`,
    name: source,
    tabHintLabel: locale.formatMessage('local_search_tab_hint', '仅搜索{source}', { source })
  };
}

export {
  getLocalSearchScopeIconName,
  getLocalSearchScopeLabel,
  getLocalSearchScopeTabHintProvider
};
export type { SearchLocale };
