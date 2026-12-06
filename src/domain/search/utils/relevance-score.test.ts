import { describe, expect, it } from 'vitest';
import { calculateSearchRelevanceScore, createSearchSuggestion } from './relevance-score';
import { buildSearchQueryContext } from './selection-stats';

const RANKING = { isLocalNetworkHost: () => false, isOwnExtensionUrl: () => false };

function score(item: { title: string; url: string }, query: string, sourceType = 'history'): number {
  return calculateSearchRelevanceScore(item, sourceType, buildSearchQueryContext(query), RANKING);
}

describe('search relevance score', () => {
  it("ranks a specific page over the site root for a path query", () => {
    const rootScore = score({ title: 'Lumno', url: 'https://lumno.kubai.design/' }, 'lumno release', 'topSite');
    const releaseScore = score({ title: 'Release | Lumno', url: 'https://lumno.kubai.design/release/' }, 'lumno release', 'history');
    expect(releaseScore > rootScore, 'specific release page should outrank root for path-intent queries').toBeTruthy();
  });

  it("ranks a descriptive product root over a generic brand title on a deep utility page", () => {
    const xiaohongshuCashierScore = score({
      title: '小红书',
      url: 'https://mall.xiaohongshu.com/finance/cashier/web'
    }, '小红书');
    const xiaohongshuCreatorScore = score({
      title: '小红书创作服务平台',
      url: 'https://creator.xiaohongshu.com/'
    }, '小红书');
    expect(xiaohongshuCreatorScore > xiaohongshuCashierScore, 'a generic brand title on a deep utility page should not outrank a descriptive product root').toBeTruthy();
  });

  it("gives a configured site root a stable title, leaving profile paths and bookmark titles alone", () => {
    const xRootSuggestion = createSearchSuggestion({
      title: '(1) نوف | Nouf (@Nouf0633) / X',
      url: 'https://x.com/'
    }, 'history', 100);
    expect(xRootSuggestion.title, 'configured site roots should use stable direct titles').toBe('X');

    const xProfileSuggestion = createSearchSuggestion({
      title: '(1) نوف | Nouf (@Nouf0633) / X',
      url: 'https://x.com/Nouf0633'
    }, 'history', 100);
    expect(xProfileSuggestion.title, 'configured titles should not replace profile paths').toBe('(1) نوف | Nouf (@Nouf0633) / X');

    const xBookmarkSuggestion = createSearchSuggestion({
      title: 'My X bookmark',
      url: 'https://x.com/'
    }, 'bookmark', 100);
    expect(xBookmarkSuggestion.title, 'bookmark titles should remain user controlled').toBe('My X bookmark');
  });
});
