import { describe, expect, it } from 'vitest';
import * as settings from '../domain/settings';
import {
  NEWTAB_CONTENT_WIDTH_CONFIG,
  SYNCED_PAGE_STORAGE_KEYS,
  createSiteDisplayNameOptions
} from './newtab-config';

describe('New Tab configuration', () => {
  it('names a few sites by their translated local brand', () => {
    const translated: string[] = [];
    const siteNames = createSiteDisplayNameOptions((key, fallback) => {
      translated.push(key);
      return `${fallback}*`;
    });

    expect(siteNames.getBrandName('mp.weixin.qq.com', 'Weixin')).toBe('微信公众号*');
    expect(siteNames.getBrandName('weibo.com', 'Weibo')).toBe('微博*');
    expect(siteNames.getBrandName('example.com', 'Example')).toBe('Example');
    expect(translated).toEqual(['site_brand_wechat_official', 'site_search_name_weibo']);
  });

  it('lays the page out in its wide content column', () => {
    expect(NEWTAB_CONTENT_WIDTH_CONFIG).toEqual({
      searchMaxWidth: 920,
      // The content column the bookmark grid sizes from.
      contentMaxWidth: 1548
    });
  });

  it('moves each preference and the shortcuts to browser sync once', () => {
    expect(new Set(SYNCED_PAGE_STORAGE_KEYS).size).toBe(SYNCED_PAGE_STORAGE_KEYS.length);
    SYNCED_PAGE_STORAGE_KEYS.forEach((key) => expect(key.startsWith('_x_extension_')).toBe(true));
  });

  it('keeps device-only data on this device', () => {
    [
      settings.newtabLocalWallpaper.key,
      ...settings.BOOKMARK_TOPBAR_SURFACE_KEYS,
      ...settings.OVERLAY_FONT_KEYS
    ].forEach((key) => expect(SYNCED_PAGE_STORAGE_KEYS).not.toContain(key));
  });
});
