// Matching open tabs and collecting query matches: comparable URLs and tab
// match URLs.
import { normalizeHost } from './direct-navigation';
import { matchesSearchQueryText } from './query-intent';
import type { IntentItem, QueryTextContext } from './query-intent';
import type { TitleMatchOptions } from './text-matching';

type CollectMatchesOptions = TitleMatchOptions;

function collectSearchMatches<T extends IntentItem>(
  items: readonly T[] | null | undefined,
  context: QueryTextContext,
  options?: CollectMatchesOptions | null
): T[] {
  const settings: CollectMatchesOptions = options && typeof options === 'object' ? options : {};
  return (items || []).filter((item) => matchesSearchQueryText(item, context, settings));
}

// A hash that is the page's route ("#/container/1", "#!/inbox") names a
// different page of a single-page app, so it counts when matching; any other
// hash only scrolls within the page and is left out. An empty route is none.
function readRouteHash(hash: string): string {
  if (!/^#!?\//.test(hash)) {
    return '';
  }
  const route = hash.replace(/\/+$/, '');
  return route === '#' || route === '#!' ? '' : route;
}

function buildComparableNavigationUrl(url: unknown): string {
  try {
    const parsed = new URL(String(url || '').trim());
    parsed.protocol = String(parsed.protocol || '').toLowerCase();
    parsed.hostname = normalizeHost(parsed.hostname);
    if ((parsed.protocol === 'http:' && parsed.port === '80') || (parsed.protocol === 'https:' && parsed.port === '443')) {
      parsed.port = '';
    }
    parsed.hash = readRouteHash(parsed.hash);
    parsed.pathname = parsed.pathname !== '/' ? (parsed.pathname.replace(/\/+$/, '') || '/') : '/';
    return parsed.toString();
  } catch (e) {
    return String(url || '').trim().toLowerCase();
  }
}

// includeSearch: false leaves the query string out.
function buildTabMatchUrl(url: unknown, options?: { includeSearch?: boolean } | null): string {
  if (!url) {
    return '';
  }
  const settings: { includeSearch?: boolean } = options && typeof options === 'object' ? options : {};
  try {
    const parsed = new URL(String(url));
    const protocol = String(parsed.protocol || '').toLowerCase();
    if (protocol !== 'http:' && protocol !== 'https:') {
      return String(url).trim().toLowerCase();
    }
    const hostname = normalizeHost(parsed.hostname);
    const authority = parsed.port ? `${hostname}:${parsed.port}` : hostname;
    let path = parsed.pathname || '/';
    path = path.replace(/\/+$/, '');
    if (!path) {
      path = '/';
    }
    const search = settings.includeSearch === false ? '' : (parsed.search || '');
    return `${authority}${path}${search}${readRouteHash(parsed.hash)}`;
  } catch (e) {
    return String(url).trim().toLowerCase();
  }
}

export {
  buildComparableNavigationUrl,
  buildTabMatchUrl,
  collectSearchMatches
};
