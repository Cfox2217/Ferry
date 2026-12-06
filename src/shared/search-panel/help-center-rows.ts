// The help center is not part of the pure search: it contributes no rows.
import type { HelpArticleSuggestion, HelpFeedbackSuggestion } from '../../domain/search/help-center/types';
import type { SiteSearchProvider } from '../../domain/search/types';
import type { SurfaceLocale } from '../i18n/surface-locale';
import type { SearchQuery } from './search-query';

class HelpCenterRows {
  constructor(
    _locale?: Pick<SurfaceLocale, 't' | 'store'>,
    _query?: Pick<SearchQuery, 'text'>,
    _redraw?: (query: string) => void
  ) {}

  readonly getRows = (
    _query: string,
    _provider: SiteSearchProvider | null | undefined,
    _favicon: string
  ): Array<HelpArticleSuggestion | HelpFeedbackSuggestion> => [];
}

export { HelpCenterRows };
