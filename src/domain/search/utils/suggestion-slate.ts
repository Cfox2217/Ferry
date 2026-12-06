// The slate the search box shows: the search action leads, quick-navigation
// rows stay above it, and every local match keeps its rank below.
import type { SuggestionLike } from '../types';
import type { PrimaryHighlightReason, RankedSlate } from './slate-types';

// The search action row ('搜索 "{query}"').
function isSearchActionSuggestion(suggestion: SuggestionLike | null | undefined): boolean {
  return Boolean(suggestion && suggestion.type === 'newtab');
}

// A slate of nothing but the search action: nothing to complete and the
// action tags show the search action alone.
function areOnlySearchActionSuggestions(list: ReadonlyArray<SuggestionLike | null | undefined> | null | undefined): boolean {
  const suggestions: ReadonlyArray<SuggestionLike | null | undefined> = Array.isArray(list) ? list : [];
  return suggestions.length > 0 && suggestions.every(isSearchActionSuggestion);
}

// Orders a default-mode suggestion slate (no scope tag active) and decides
// which row the input highlights first. The order the caller built —
// quick-navigation rows, then the search action, then every local match in
// its ranked place — is the order shown; the first row is the one Enter
// opens. Shared by the Overlay and the New Tab search box.
// Returns a new list; `suggestions` itself is not reordered.
function rankSearchSuggestionSlate<T extends SuggestionLike>(
  suggestions: readonly T[] | null | undefined,
  options?: { query?: string } | null
): RankedSlate<T> {
  const list: T[] = Array.isArray(suggestions) ? suggestions.slice() : [];
  const config = options && typeof options === 'object' ? options : {};
  const hasQuery = Boolean(String(config.query || '').trim());
  const primaryHighlightIndex = hasQuery && list.length > 0 ? 0 : -1;
  const primaryHighlightReason: PrimaryHighlightReason = primaryHighlightIndex === 0 ? 'default' : 'none';
  const primarySuggestion = primaryHighlightIndex >= 0 ? (list[primaryHighlightIndex] || null) : null;
  return {
    suggestions: list,
    primaryHighlightIndex,
    primaryHighlightReason,
    primarySuggestion
  };
}

export {
  areOnlySearchActionSuggestions,
  isSearchActionSuggestion,
  rankSearchSuggestionSlate
};
