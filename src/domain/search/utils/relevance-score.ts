// The relevance score of a suggestion for a query, the source ranks and the
// comparison results are sorted by.
import type {
  BrowserItem,
  SearchQueryContext,
  SearchRankingOptions,
  SearchSuggestion,
  SuggestionLike
} from '../types';
import { isSearchItemMatchedInsideWords, readSearchItemFields, scoreSearchItemText } from './item-matching';
import { getOwnExtensionUtilityPenalty, getSearchSourceAdjustment, getSearchSuggestionCategoryAdjustment, getSearchSuggestionClusterInfo, getSearchTermCoverageStats } from './query-intent';
import { getSearchSuggestionDisplayTitle } from './result-dedup';
import { SEARCH_POLICY } from './search-policy';
import { getNow } from './selection-stats';
import { getSearchDirectNavigationAdjustment } from './navigation-signals';

// What a ranking pass scores: a browser page, with the source it came from.
type ScoredItem = Pick<BrowserItem, 'url' | 'title' | 'lastVisitTime' | 'visitCount' | 'typedCount' | 'type'>;

// Extra fields for createSearchSuggestion; they are copied onto the result.
interface SuggestionExtras {
  favicon?: string;
  reasons?: string[];
  [field: string]: unknown;
}

// Recent, frequent and typed visits.
function scoreVisits(item: ScoredItem, now: number): number {
  let score = 0;
  const lastVisitTime = Number(item.lastVisitTime) || 0;
  if (lastVisitTime) {
    const hoursSinceVisit = (now - lastVisitTime) / (1000 * 60 * 60);
    const daysSinceVisit = hoursSinceVisit / 24;
    if (daysSinceVisit < 1) score += 10;
    else if (daysSinceVisit < 7) score += 5;
    else if (daysSinceVisit < 30) score += 2;
    if (hoursSinceVisit < 2) score += 20;
    else if (hoursSinceVisit < 24) score += 14;
    else if (hoursSinceVisit < 72) score += 8;
  }
  const visitCount = Number(item.visitCount) > 0 ? Number(item.visitCount) : 0;
  const typedCount = Number(item.typedCount) > 0 ? Number(item.typedCount) : 0;
  if (visitCount > 0) score += Math.min(18, Math.log2(visitCount + 1) * 4);
  if (typedCount > 0) score += Math.min(12, typedCount * 2);
  return score;
}

const SOURCE_BASE_SCORES: Readonly<Record<string, number>> = Object.freeze({ bookmark: 12 });

function scoreSource(sourceType: string, intentType: unknown): number {
  const base = Object.prototype.hasOwnProperty.call(SOURCE_BASE_SCORES, sourceType) ? SOURCE_BASE_SCORES[sourceType] : 0;
  return base + getSearchSourceAdjustment(sourceType, intentType);
}

function calculateSearchRelevanceScore(
  item: ScoredItem,
  sourceType: string,
  context: SearchQueryContext,
  options?: SearchRankingOptions | null
): number {
  const settings: SearchRankingOptions = options && typeof options === 'object' ? options : {};
  const fields = readSearchItemFields(item);
  const textScore = scoreSearchItemText(fields, context, settings);
  if (textScore <= 0) {
    return 0;
  }
  const coverageStats = getSearchTermCoverageStats(context, fields, settings);
  const clusterInfo = getSearchSuggestionClusterInfo(item.url);
  const isGenericBrandDeepTitle = context.intentType === 'brand' && fields.titleLower === context.queryLower && clusterInfo.depth > 0;
  // A site root or home page ranks up for a query that names its site, not
  // for one found inside its words ("over" in "Discover the World").
  const matchedInsideWords = isSearchItemMatchedInsideWords(fields, context, settings);
  const siteAdjustment = (adjustment: number) => (matchedInsideWords ? Math.min(0, adjustment) : adjustment);
  return textScore +
    scoreVisits(item, getNow(settings)) +
    scoreSource(sourceType, context.intentType) +
    siteAdjustment(getSearchSuggestionCategoryAdjustment(item, context, coverageStats)) +
    siteAdjustment(getSearchDirectNavigationAdjustment(item, sourceType, context, settings)) -
    (isGenericBrandDeepTitle ? SEARCH_POLICY.genericBrandDeepTitlePenalty : 0) -
    getOwnExtensionUtilityPenalty(item, {
      hasSettingsIntent: context.hasSettingsIntent,
      isOwnExtensionUrl: settings.isOwnExtensionUrl
    });
}

function getSearchSuggestionSourceRank(suggestion: SuggestionLike | null | undefined): number {
  if (!suggestion) {
    return 0;
  }
  if (suggestion.type === 'bookmark') {
    return 3;
  }
  return 0;
}

function compareSearchSuggestions(a: SuggestionLike, b: SuggestionLike): number {
  const scoreDiff = (b.score || 0) - (a.score || 0);
  if (scoreDiff !== 0) {
    return scoreDiff;
  }
  const sourceRankDiff = getSearchSuggestionSourceRank(b) - getSearchSuggestionSourceRank(a);
  if (sourceRankDiff !== 0) {
    return sourceRankDiff;
  }
  const visitDiff = (Number(b.visitCount) || 0) - (Number(a.visitCount) || 0);
  if (visitDiff !== 0) {
    return visitDiff;
  }
  const aVisit = a.lastVisitTime || 0;
  const bVisit = b.lastVisitTime || 0;
  return bVisit - aVisit;
}

// A result row; fields in extras are copied onto it and win over the
// ones worked out here.
function createSearchSuggestion(item: ScoredItem, sourceType: string, score: number): SearchSuggestion;
function createSearchSuggestion<E extends SuggestionExtras>(
  item: ScoredItem,
  sourceType: string,
  score: number,
  extras: E
): SearchSuggestion & E;
function createSearchSuggestion(
  item: ScoredItem,
  sourceType: string,
  score: number,
  extras?: SuggestionExtras | null
): SearchSuggestion {
  const suggestion: SearchSuggestion = {
    type: sourceType,
    title: getSearchSuggestionDisplayTitle(item, sourceType),
    url: item.url,
    favicon: extras && extras.favicon ? extras.favicon : '',
    score,
    lastVisitTime: Number(item.lastVisitTime) || 0,
    visitCount: Number(item.visitCount) || 0,
    typedCount: Number(item.typedCount) || 0,
    reasons: extras && Array.isArray(extras.reasons) ? extras.reasons : []
  };
  return extras ? { ...suggestion, ...extras } : suggestion;
}

export {
  calculateSearchRelevanceScore,
  compareSearchSuggestions,
  createSearchSuggestion,
  getSearchSuggestionSourceRank
};
export type { ScoredItem, SuggestionExtras };
