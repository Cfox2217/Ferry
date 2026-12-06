// The limits search ranking works within.
import type { SearchPolicy } from '../types';

const SEARCH_POLICY: Readonly<SearchPolicy> = Object.freeze({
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
  genericBrandDeepTitlePenalty: 180
});

export { SEARCH_POLICY };
