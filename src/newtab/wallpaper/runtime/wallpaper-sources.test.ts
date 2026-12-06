import { describe, expect, it } from 'vitest';
import { createWallpaperSources } from './wallpaper-sources';
import { WallpaperLibrary } from './wallpaper-library';
import type { WallpaperRecord } from '../../../shared/wallpaper-records';

function upload(id: string, fields: Partial<WallpaperRecord>): WallpaperRecord {
  return { id, key: id, name: '', imageDataUrl: '', thumbnailDataUrl: '', sampleDataUrl: '', width: 0, height: 0, updatedAt: 1, ...fields };
}

function setup() {
  const library = new WallpaperLibrary();
  library.setUploads([
    upload('custom-wallpaper-a', {
      imageDataUrl: 'data:image/webp;base64,ZnVsbA==', thumbnailDataUrl: 'data:image/webp;base64,c21hbGw=', width: 2560, height: 1440
    }),
    upload('custom-wallpaper-b', {
      imageDataUrl: 'data:image/webp;base64,ZnVsbC1i',
      thumbnailDataUrl: 'data:image/webp;base64,dGh1bWItYg==',
      sampleDataUrl: 'data:image/webp;base64,c2FtcGxlLWI=',
      width: 2560,
      height: 1440
    }),
    // Records saved before thumbnails existed carry the full image as their thumbnail.
    upload('custom-wallpaper-old', { imageDataUrl: 'data:image/webp;base64,b2xk', thumbnailDataUrl: 'data:image/webp;base64,b2xk' })
  ]);
  const sources = createWallpaperSources({
    localWallpaperStore: { isCustomWallpaperId: (id) => /^custom-wallpaper-/.test(String(id)) },
    chrome: { runtime: { getURL: (path) => `chrome-extension://abc/${path}` } },
    t: (_key, fallback) => fallback || '',
    library
  });
  const sample = (id: string) => {
    const value = sources.getWallpaperSample(sources.getWallpaperById(id));
    return value && { ...value };
  };
  return { library, sample, sources };
}

const bundledSample = {
  url: 'chrome-extension://abc/assets/wallpapers/lumno-newtab-monet-coastal-white-sample.avif',
  width: 2048,
  height: 1152
};

describe('the image a wallpaper is sampled from', () => {
  it('is a bundled wallpaper\'s small copy, placed by the built-in size', () => {
    expect(setup().sample('monet-coastal-white')).toEqual(bundledSample);
  });

  it('is an upload\'s sampling copy, or its thumbnail for one saved before those, placed by the upload size', () => {
    const { sample } = setup();
    expect(sample('custom-wallpaper-b')).toEqual({ url: 'data:image/webp;base64,c2FtcGxlLWI=', width: 2560, height: 1440 });
    expect(sample('custom-wallpaper-a')).toEqual({ url: 'data:image/webp;base64,c21hbGw=', width: 2560, height: 1440 });
  });

  it('is nothing for an upload whose thumbnail is the full image', () => {
    expect(setup().sample('custom-wallpaper-old')).toBeNull();
  });

  it('is nothing without a wallpaper', () => {
    expect(setup().sources.getWallpaperSample(null)).toBeNull();
  });
});

describe('wallpaper ids and their sources', () => {
  it('resolves a built-in id, its legacy .png file, and its asset paths', () => {
    const { sources } = setup();
    expect(sources.normalizeNewtabWallpaperId('monet-coastal-white')).toBe('monet-coastal-white');
    expect(sources.normalizeNewtabWallpaperId('assets/wallpapers/lumno-newtab-monet-coastal-white.webp'))
      .toBe('monet-coastal-white');
    // Older versions stored the .png file name of the same bundled wallpaper.
    expect(sources.normalizeNewtabWallpaperId('assets/wallpapers/lumno-newtab-monet-coastal-white.png'))
      .toBe('monet-coastal-white');
    expect(sources.normalizeNewtabWallpaperId('unknown-photo-id')).toBe('');
  });

  it('resolves the single-upload id to the first upload, and upload ids to themselves', () => {
    const { sources, library } = setup();
    expect(sources.normalizeNewtabWallpaperId('custom-wallpaper-b')).toBe('custom-wallpaper-b');
    expect(sources.normalizeNewtabWallpaperId('custom-upload')).toBe('custom-wallpaper-a');
    library.setUploads([]);
    expect(sources.normalizeNewtabWallpaperId('custom-upload')).toBe('');
  });

  it('tells built-in and upload wallpapers apart, and an unknown id belongs to neither', () => {
    const { sources } = setup();
    expect(sources.getWallpaperById('monet-coastal-white')?.file).toContain('monet-coastal-white');
    expect(sources.getWallpaperById('custom-wallpaper-b')?.imageDataUrl).toBe('data:image/webp;base64,ZnVsbC1i');
    expect(sources.getWallpaperById('link-gone')).toBeNull();
    expect(sources.getWallpaperById('')).toBeNull();
  });

  it('resolves an upload\'s image and thumbnail to its record, and a built-in\'s to its bundled files', () => {
    const { sources } = setup();
    const bundled = sources.getWallpaperById('monet-coastal-white');
    expect(sources.getWallpaperImageUrl(bundled))
      .toBe('chrome-extension://abc/assets/wallpapers/lumno-newtab-monet-coastal-white.webp');
    expect(sources.getWallpaperThumbnailUrl(bundled))
      .toBe('chrome-extension://abc/assets/wallpapers/lumno-newtab-monet-coastal-white-thumb.webp');
    const uploadItem = sources.getWallpaperById('custom-wallpaper-a');
    expect(sources.getWallpaperImageUrl(uploadItem)).toBe('data:image/webp;base64,ZnVsbA==');
    expect(sources.getWallpaperThumbnailUrl(uploadItem)).toBe('data:image/webp;base64,c21hbGw=');
  });

  it('names a built-in wallpaper by its message, and an upload as a local wallpaper', () => {
    const { sources } = setup();
    expect(sources.getWallpaperDisplayName(sources.getWallpaperById('monet-coastal-white'))).toBe('Monet coast');
    expect(sources.getWallpaperDisplayName(sources.getWallpaperById('custom-wallpaper-a'))).toBe('Local wallpaper');
  });
});
