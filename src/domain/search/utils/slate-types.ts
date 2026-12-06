// The shapes the suggestion slate modules share.
import type { SearchQueryContext } from '../types';

// The part of the query context the navigation signals read.
type SlateContext = Pick<SearchQueryContext, 'queryLower' | 'queryTerms' | 'intentType' | 'hasSettingsIntent' |
  'hasInformationalIntent' | 'coreQueryTerms'>;

// Why a row is the one the input highlights: a strong navigation match, the
// browser's autocomplete target, the page the panel was opened from, the
// surface's own default (the first row), or none yet.
type PrimaryHighlightReason =
  | 'none' | 'navigation' | 'autocomplete' | 'currentOpenTab' | 'default';

interface RankedSlate<T> {
  suggestions: T[];
  primaryHighlightIndex: number;
  primaryHighlightReason: PrimaryHighlightReason;
  primarySuggestion: T | null;
}

export type {
  PrimaryHighlightReason,
  RankedSlate,
  SlateContext
};
