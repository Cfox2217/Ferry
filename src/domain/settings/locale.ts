// The UI language: the languages Lumno ships, resolved from the browser's
// own UI language.

interface UiLocale {
  // The _locales folder.
  id: string;
  htmlLang: string;
  // The language in its own words.
  name: string;
}

// The UI languages Lumno ships: the _locales folder and the language in its
// own words.
const UI_LOCALE_ENTRIES: ReadonlyArray<readonly [string, string]> = [
  ['zh_CN', '简体中文'],
  ['en', 'English']
];
const UI_LOCALES: readonly UiLocale[] = Object.freeze(UI_LOCALE_ENTRIES.map(([id, name]) => Object.freeze({
  id,
  htmlLang: id.replace('_', '-'),
  name
})));
const UI_LOCALES_BY_ID: ReadonlyMap<string, UiLocale> = new Map(UI_LOCALES.map((entry) => [entry.id, entry]));

// The _locales folder for a browser language tag, or '' when Lumno has no
// copy in that language.
function resolveSupportedLocale(locale: unknown): string {
  const lower = String(locale || '').trim().toLowerCase().replace(/_/g, '-');
  if (!lower) {
    return '';
  }
  if (lower.startsWith('zh')) {
    return 'zh_CN';
  }
  const language = lower.split('-')[0];
  return UI_LOCALES_BY_ID.has(language) ? language : '';
}

function normalizeLocale(locale: unknown): string {
  return resolveSupportedLocale(locale) || 'en';
}

function getUiLocale(locale: unknown): UiLocale {
  const id = normalizeLocale(locale);
  const entry = UI_LOCALES_BY_ID.get(id);
  // normalizeLocale only returns ids of the UI locales.
  if (!entry) {
    throw new Error(`Unknown UI locale: ${id}`);
  }
  return entry;
}

function localeToHtmlLang(locale: unknown): string {
  return getUiLocale(locale).htmlLang;
}

export {
  UI_LOCALES,
  localeToHtmlLang,
  normalizeLocale,
  resolveSupportedLocale
};
export type { UiLocale };
