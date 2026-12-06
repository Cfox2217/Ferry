// Which Chromium-family browser this extension runs in: the scheme of its
// internal pages, and the name to show in "open {browser}: {url}" copy.
type BrowserInternalScheme = 'edge://' | 'brave://' | 'vivaldi://' | 'opera://' | 'chrome://';

// navigator, or the parts of it the profile reads.
interface NavigatorLike {
  userAgent?: string;
  userAgentData?: { brands?: Array<{ brand?: string } | null> } | null;
}

interface BrowserInternalProfile {
  scheme: BrowserInternalScheme;
  name: string;
}

function getBrowserInternalScheme(userAgent: unknown): BrowserInternalScheme {
  const ua = String(userAgent || '');
  if (ua.includes('Edg/')) {
    return 'edge://';
  }
  if (ua.includes('Brave')) {
    return 'brave://';
  }
  if (ua.includes('Vivaldi')) {
    return 'vivaldi://';
  }
  if (ua.includes('OPR/') || ua.includes('Opera')) {
    return 'opera://';
  }
  return 'chrome://';
}

function normalizeBrandName(brand: unknown): string {
  return String(brand || '').replace(/\s+/g, ' ').trim();
}

function isGreaseBrandName(brand: string): boolean {
  const compact = normalizeBrandName(brand).toLowerCase().replace(/[^a-z]/g, '');
  return compact.includes('not') && compact.includes('brand');
}

function isChromiumEngineBrandName(brand: string): boolean {
  return normalizeBrandName(brand).toLowerCase() === 'chromium';
}

function getClientHintBrowserName(userAgentData: NavigatorLike['userAgentData']): string {
  const brands = userAgentData && Array.isArray(userAgentData.brands)
    ? userAgentData.brands
    : [];
  const names = brands
    .map((item) => normalizeBrandName(item && item.brand))
    .filter((name) => name && !isGreaseBrandName(name));
  const productName = names.find((name) => {
    const lower = name.toLowerCase();
    return !isChromiumEngineBrandName(name) &&
      lower !== 'google chrome' &&
      lower !== 'chrome';
  });
  if (productName) {
    return productName;
  }
  return names.find((name) => !isChromiumEngineBrandName(name)) ||
    names.find((name) => isChromiumEngineBrandName(name)) ||
    '';
}

function getFallbackBrowserName(scheme: BrowserInternalScheme): string {
  if (scheme === 'edge://') {
    return 'Microsoft Edge';
  }
  if (scheme === 'brave://') {
    return 'Brave';
  }
  if (scheme === 'vivaldi://') {
    return 'Vivaldi';
  }
  if (scheme === 'opera://') {
    return 'Opera';
  }
  return 'Chrome';
}

// Takes navigator, or a user agent string on its own.
function getBrowserInternalProfile(navigatorLike?: NavigatorLike | string | null): Readonly<BrowserInternalProfile> {
  const source: NavigatorLike = typeof navigatorLike === 'object' && navigatorLike
    ? navigatorLike
    : { userAgent: typeof navigatorLike === 'string' ? navigatorLike : undefined };
  const scheme = getBrowserInternalScheme(source.userAgent);
  return Object.freeze({
    scheme,
    name: getClientHintBrowserName(source.userAgentData) ||
      getFallbackBrowserName(scheme)
  });
}

export {
  getBrowserInternalScheme,
  getClientHintBrowserName,
  getFallbackBrowserName,
  getBrowserInternalProfile
};
export type { BrowserInternalProfile, BrowserInternalScheme, NavigatorLike };
