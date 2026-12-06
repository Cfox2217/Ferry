import { describe, expect, it } from 'vitest';
import { isMachineTranslatedLocale, localeToHtmlLang, normalizeLocale, resolveSupportedLocale } from './locale';

describe('interface language', () => {
  it('maps browser tags onto the _locales folders', () => {
    expect(['', 'en-US', 'ja-JP', 'zh-CN', 'zh-HK', 'zh-Hant-TW'].map(normalizeLocale)).toEqual(['en', 'en', 'en', 'zh_CN', 'zh_CN', 'zh_CN']);
    expect(['de-AT', 'pt', 'pt-PT', 'es-419', 'ko-KR', 'ru'].map(normalizeLocale)).toEqual(['en', 'en', 'en', 'en', 'en', 'en']);
  });

  it('falls back to English for a language Lumno has no copy in', () => {
    expect(normalizeLocale('ar')).toBe('en');
    expect(normalizeLocale('it-IT')).toBe('en');
    expect(['he-IL', 'nl', 'system'].map(resolveSupportedLocale)).toEqual(['', '', '']);
  });

  it('gives the page its HTML language tag', () => {
    expect(['en-US', 'ja-JP', 'zh-CN', 'zh-HK', 'pt_BR'].map(localeToHtmlLang)).toEqual(['en', 'en', 'zh-CN', 'zh-CN', 'en']);
  });

  it('has no machine-translated languages left', () => {
    expect(isMachineTranslatedLocale('zh-CN')).toBe(false);
    expect(isMachineTranslatedLocale('en')).toBe(false);
  });
});
