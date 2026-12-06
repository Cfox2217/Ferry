import { describe, expect, it } from 'vitest';
import type { SuggestionLike } from '../types';
import { areOnlySearchActionSuggestions, isSearchActionSuggestion, rankSearchSuggestionSlate } from './suggestion-slate';

// The slate the search box shows: quick-navigation rows, then the search
// action, then every local match in its ranked place, with the first row
// highlighted.
describe('ranking the suggestion slate', () => {
  const directUrl: SuggestionLike = { type: 'directUrl', title: 'open github.com', url: 'https://github.com/' };
  const searchAction: SuggestionLike & { searchQuery: string } = { type: 'newtab', title: 'Search "git"', url: 'https://search.test/?q=git', searchQuery: 'git' };
  const history: SuggestionLike = { type: 'history', title: 'Git docs', url: 'https://git-scm.com/docs' };
  const bookmark: SuggestionLike = { type: 'bookmark', title: 'GitHub', url: 'https://github.com/' };
  const tabRow: SuggestionLike = { type: 'bookmark', title: 'GitHub repo', url: 'https://github.com/x', _xMatchedTabId: 7 };

  it('keeps the composed order: quick navigation, the search action, then local matches', () => {
    const input = [directUrl, searchAction, history, bookmark, tabRow];
    const result = rankSearchSuggestionSlate(input, { query: 'git' });
    expect(result.suggestions, 'the rows stay in the order the surface composed them').toEqual([directUrl, searchAction, history, bookmark, tabRow]);
    expect(result.primaryHighlightIndex, 'the first row is highlighted').toBe(0);
    expect(result.primaryHighlightReason).toBe('default');
    expect(result.primarySuggestion, 'the first row is the typed address').toBe(directUrl);
    expect(input, 'the input list is not reordered').toEqual([directUrl, searchAction, history, bookmark, tabRow]);
  });

  it('highlights the search action when no address is typed', () => {
    const result = rankSearchSuggestionSlate([searchAction, history, bookmark], { query: 'git' });
    expect(result.suggestions).toEqual([searchAction, history, bookmark]);
    expect(result.primaryHighlightIndex).toBe(0);
    expect(result.primarySuggestion).toBe(searchAction);
    expect(result.primaryHighlightReason).toBe('default');
  });

  it('keeps local matches in their existing relative order below the search action', () => {
    const result = rankSearchSuggestionSlate([searchAction, tabRow, bookmark, history], { query: 'git' });
    expect(result.suggestions.map((item) => item.title)).toEqual(['Search "git"', 'GitHub repo', 'GitHub', 'Git docs']);
    expect(result.primaryHighlightIndex).toBe(0);
  });

  it('highlights nothing without a query', () => {
    const result = rankSearchSuggestionSlate([history], { query: '' });
    expect(result.primaryHighlightIndex).toBe(-1);
    expect(result.primarySuggestion).toBe(null);
    expect(result.primaryHighlightReason).toBe('none');
  });

  it('highlights nothing for an empty slate', () => {
    const result = rankSearchSuggestionSlate([], { query: 'git' });
    expect(result.primaryHighlightIndex).toBe(-1);
    expect(result.primarySuggestion).toBe(null);
  });

  it('copies the list it is given', () => {
    const input = [searchAction, history];
    const result = rankSearchSuggestionSlate(input, { query: 'git' });
    expect(result.suggestions).not.toBe(input);
    expect(result.suggestions).toEqual(input);
  });
});

describe('search action rows', () => {
  it('tells the search action row apart', () => {
    expect(isSearchActionSuggestion({ type: 'newtab' })).toBe(true);
    expect(isSearchActionSuggestion({ type: 'bookmark' })).toBe(false);
    expect(isSearchActionSuggestion(null)).toBe(false);
  });

  it('answers whether a slate is only the search action', () => {
    expect(areOnlySearchActionSuggestions([{ type: 'newtab' }])).toBe(true);
    expect(areOnlySearchActionSuggestions([{ type: 'newtab' }, { type: 'history' }])).toBe(false);
    expect(areOnlySearchActionSuggestions([])).toBe(false);
    expect(areOnlySearchActionSuggestions(null)).toBe(false);
  });
});
