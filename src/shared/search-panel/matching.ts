// What the typed text matches in the rows: the address it leads to, and the
// bookmark scope a trigger narrows to. Both search panels ask this one
// owner; only how a surface shows and opens an address differs.
import type { LocalSearchScope, LocalSearchScopeRule, SuggestionLike } from '../../domain/search/types';
import * as SearchNavigationMatching from '../../domain/search/utils/navigation-matching';
import * as SearchDirectNavigation from '../../domain/search/utils/direct-navigation';

interface SearchMatchingOptions {
  // An address as the surface shows it.
  getUrlDisplay(url: string): string;
}

function normalizeLocalSearchScopeTrigger(value: unknown): string {
  return String(value || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

// The bookmark scope a typed trigger narrows to; other rules' scopes belong
// to sources the search no longer reads.
function findLocalSearchScope(input: unknown, rules: ReadonlyArray<LocalSearchScopeRule | null | undefined> | null | undefined): LocalSearchScope | null {
  const trigger = normalizeLocalSearchScopeTrigger(input);
  if (!trigger || !Array.isArray(rules)) {
    return null;
  }
  for (let i = 0; i < rules.length; i += 1) {
    const rule = rules[i];
    const sourceType = String(rule && rule.searchSourceType ? rule.searchSourceType : '').trim();
    const keys = rule && rule.keys;
    if (sourceType !== 'bookmark' || !Array.isArray(keys)) {
      continue;
    }
    const matchedKey = keys.find((key) => normalizeLocalSearchScopeTrigger(key) === trigger);
    if (!matchedKey) {
      continue;
    }
    return {
      sourceType: 'bookmark',
      trigger,
      key: String(matchedKey)
    };
  }
  return null;
}

class SearchMatching {
  private readonly options: SearchMatchingOptions;

  constructor(options: SearchMatchingOptions) {
    this.options = options;
  }

  readonly promoteStrongNavigationMatch = <T extends SuggestionLike>(list: T[] | null | undefined, rawQuery: unknown): T | null => (
    SearchNavigationMatching.promoteStrongNavigationMatch(list, rawQuery, {
      getDirectNavigationUrl: SearchDirectNavigation.getDirectNavigationUrl,
      getUrlDisplay: this.options.getUrlDisplay
    })
  );

  // The bookmark scope a typed trigger narrows to, when a rule names one.
  readonly getLocalSearchScopeCandidate = (
    input: unknown,
    rules: ReadonlyArray<LocalSearchScopeRule | null | undefined> | null | undefined
  ): LocalSearchScope | null => findLocalSearchScope(input, rules);
}

export { SearchMatching };
