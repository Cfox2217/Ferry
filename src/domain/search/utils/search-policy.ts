// The limits search ranking works within, and how long chosen results are
// remembered.
import type { SearchPolicy, SearchSelectionPolicy } from '../types';

const SEARCH_POLICY: Readonly<SearchPolicy> = Object.freeze({
  maxEngineSuggestions: 5,
  maxEngineSuggestionsWithLocalResults: 3,
  candidatePoolLimit: 20,
  finalSuggestionLimit: 12,
  displaySuggestionLimit: 10,
  primaryHostLimit: 3,
  primaryClusterLimit: 1,
  secondaryHostLimit: 5,
  secondaryClusterLimit: 2,
  brandPrimaryFamilyLimit: 2,
  brandSecondaryFamilyLimit: 3,
  brandProtectedOpenTabLimit: 1,
  brandDeepSelectionBoostLimit: 64,
  genericBrandDeepTitlePenalty: 180
});

const SEARCH_SELECTION_POLICY: Readonly<SearchSelectionPolicy> = Object.freeze({
  retentionDays: 45,
  maxQueries: 80,
  maxEntriesPerQuery: 12,
  maxSelectionBoost: 320
});

export { SEARCH_POLICY, SEARCH_SELECTION_POLICY };

