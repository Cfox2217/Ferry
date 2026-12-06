// The query context a ranking pass shares, and the clock it scores against.
import type { SearchQueryContext, SearchRankingOptions } from '../types';
import { classifySearchIntent } from './query-intent';
import { compactSearchQuery, normalizeSearchText, splitSearchTerms } from './text-normalize';
import { isSearchUnitQueryEligible } from './text-matching';

const SEARCH_SETTINGS_INTENT_TERMS = new Set([
  'setting',
  'settings',
  'option',
  'options',
  'config',
  'configure',
  'preference',
  'preferences',
  'prefs',
  '设置',
  '选项',
  '配置',
  '偏好',
  '管理'
]);

const SEARCH_INFORMATIONAL_TERMS = new Set([
  'how',
  'what',
  'why',
  'when',
  'where',
  'tutorial',
  'tutorials',
  'guide',
  'guides',
  'learn',
  'docs',
  'doc',
  'help',
  'review',
  'reviews',
  'compare',
  'comparison',
  'price',
  'pricing',
  'news',
  '下载',
  '教程',
  '文档',
  '帮助',
  '对比',
  '价格',
  '评测',
  '为什么',
  '怎么',
  '如何'
]);

function buildSearchQueryContext(query: unknown): SearchQueryContext {
  const lookupQuery = String(query || '');
  const queryLower = normalizeSearchText(lookupQuery).trim();
  // The query as title units spell it ("wxds", "gh ck", "微信 读书"); empty
  // when only plain text matching applies.
  const unitQuery = isSearchUnitQueryEligible(queryLower) ? compactSearchQuery(queryLower) : '';
  const coreQueryTerms = splitSearchTerms(queryLower);
  const queryTerms = splitSearchTerms(queryLower);
  if (queryLower && !queryTerms.includes(queryLower)) {
    queryTerms.unshift(queryLower);
  }
  return {
    lookupQuery,
    queryLower,
    unitQuery,
    coreQueryTerms,
    queryTerms,
    intentType: classifySearchIntent(lookupQuery, queryTerms),
    hasSettingsIntent: queryTerms.some((term) => SEARCH_SETTINGS_INTENT_TERMS.has(term)),
    hasInformationalIntent: queryTerms.some((term) => SEARCH_INFORMATIONAL_TERMS.has(term))
  };
}

function getNow(options?: Pick<SearchRankingOptions, 'now'> | null): number {
  const settings: Pick<SearchRankingOptions, 'now'> = options && typeof options === 'object' ? options : {};
  return Number(settings.now) || Date.now();
}

export {
  buildSearchQueryContext,
  getNow
};
