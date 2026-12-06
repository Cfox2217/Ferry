// What the typed text matches in the rows: the bookmark scope a trigger
// narrows to. Both search panels ask this one owner.
import type { LocalSearchScope, LocalSearchScopeRule } from '../../domain/search/types';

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
  // The bookmark scope a typed trigger narrows to, when a rule names one.
  readonly getLocalSearchScopeCandidate = (
    input: unknown,
    rules: ReadonlyArray<LocalSearchScopeRule | null | undefined> | null | undefined
  ): LocalSearchScope | null => findLocalSearchScope(input, rules);
}

export { SearchMatching };
