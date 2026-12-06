// Asks the worker for a query's rows. The answer reaches its handler only
// while its request is the current one and the query is still the one typed;
// a newer request or cancel() drops the rest.
import type { SearchContext } from '../../domain/messages';
import type { SearchSourceType, SuggestionLike } from '../../domain/search/types';
import * as LumnoMessaging from '../../platform/messaging';
import type { SearchQuery } from './search-query';
import type { SearchResults } from './search-results';

interface RowRequest {
  query: string;
  context: SearchContext;
  // Narrows the local results to one source (a local scope).
  sourceTypes?: SearchSourceType[];
  // How long the rows may take before onLocalLate runs.
  lateAfterMs?: number;
}

interface RowHandlers {
  // The rows.
  onLocal(rows: SuggestionLike[]): void;
  // The rows could not be asked for or did not come.
  onLocalFailed(): void;
  // The rows are late (see lateAfterMs); the request still runs.
  onLocalLate?(): void;
}

class SuggestionSource {
  private readonly query: Pick<SearchQuery, 'text'>;
  private readonly results: Pick<SearchResults<unknown>, 'beginRequest' | 'cancelRequests' | 'isCurrentRequest'>;
  private lateTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    query: Pick<SearchQuery, 'text'>,
    results: Pick<SearchResults<unknown>, 'beginRequest' | 'cancelRequests' | 'isCurrentRequest'>
  ) {
    this.query = query;
    this.results = results;
  }

  // Starts a request and returns it; its answer goes to the handlers.
  request(request: RowRequest, handlers: RowHandlers): number {
    this.clearTimers();
    const id = this.results.beginRequest();
    const isCurrent = () => this.results.isCurrentRequest(id) && request.query === this.query.text;
    const onLocalLate = handlers.onLocalLate;
    if (request.lateAfterMs !== undefined && onLocalLate) {
      this.lateTimer = setTimeout(() => {
        this.lateTimer = null;
        if (isCurrent()) {
          onLocalLate();
        }
      }, request.lateAfterMs);
    }
    const sent = this.send<'getSearchSuggestions'>({
      action: 'getSearchSuggestions',
      query: request.query,
      context: request.context,
      sourceTypes: request.sourceTypes,
      includeOpenTabs: request.sourceTypes ? false : undefined
    }, (response) => {
      this.clearLateTimer();
      if (!isCurrent()) {
        return;
      }
      if (chrome.runtime && chrome.runtime.lastError) {
        handlers.onLocalFailed();
        return;
      }
      const localRows = response && Array.isArray(response.suggestions) ? response.suggestions : [];
      handlers.onLocal(localRows);
    });
    if (!sent) {
      this.clearLateTimer();
      if (isCurrent()) {
        handlers.onLocalFailed();
      }
    }
    return id;
  }

  // Drops every request made so far and the waits that came with it.
  cancel(): void {
    this.results.cancelRequests();
    this.clearTimers();
  }

  private send<A extends 'getSearchSuggestions'>(
    message: Parameters<typeof LumnoMessaging.sendBackgroundMessage<A>>[1],
    callback: Parameters<typeof LumnoMessaging.sendBackgroundMessage<A>>[2]
  ): boolean {
    if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.sendMessage !== 'function') {
      return false;
    }
    try {
      LumnoMessaging.sendBackgroundMessage(chrome.runtime, message, callback);
      return true;
    } catch {
      return false;
    }
  }

  private clearTimers(): void {
    this.clearLateTimer();
  }

  private clearLateTimer(): void {
    if (this.lateTimer !== null) {
      clearTimeout(this.lateTimer);
      this.lateTimer = null;
    }
  }
}

export { SuggestionSource };
export type { RowHandlers, RowRequest };
