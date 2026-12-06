// Types and helpers the New Tab search modules share.
import type { Suggestion } from '../../shared/react/search/suggestion-list/types';

// What a suggestion request asks for besides the query.
interface RequestSuggestionsOptions {
  // Skip the wait before asking for remote suggestions.
  immediate?: boolean;
  // Show a direct address only once the open tabs have been matched.
  deferInitialDirectNavigationRender?: boolean;
}

type RequestSuggestions = (query: string, options?: RequestSuggestionsOptions) => unknown;

// Shows the suggestions for the query.
// pendingRemote: rows shown while the search engine's suggestions are on
// their way, which keep the list's height.
type RenderSuggestions = (suggestions: Suggestion[], query: string, options?: { pendingRemote?: boolean }) => unknown;

// The completion inline autocomplete shows after the typed text.
interface AutocompleteState {
  // The input's text with the completion: the typed part as typed.
  completion: string;
  displayText: string;
  url: string;
  // The text as typed, to put back.
  rawQuery: string;
  title: string;
  type: string;
}

// A slash command the input offers.
interface SlashCommand {
  type: string;
  primary: string;
  aliases: string[];
  // Offered only where the browser has a website appearance setting.
  requiresWebAppearance?: boolean;
}

export type {
  AutocompleteState,
  RenderSuggestions,
  RequestSuggestions,
  RequestSuggestionsOptions,
  SlashCommand
};
