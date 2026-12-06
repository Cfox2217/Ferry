import { describe, expect, it } from 'vitest';
import { getBrowserInternalProfile, getBrowserInternalScheme } from './browser-profile';

describe('browser internal pages', () => {
  it('names the internal scheme of each Chromium browser from its user agent', () => {
    expect(getBrowserInternalScheme('Chrome Edg/123')).toBe('edge://');
    expect(getBrowserInternalScheme('Chrome Brave')).toBe('brave://');
    expect(getBrowserInternalScheme('Vivaldi')).toBe('vivaldi://');
    expect(getBrowserInternalScheme('OPR/99')).toBe('opera://');
    expect(getBrowserInternalScheme('Chrome')).toBe('chrome://');
    expect(getBrowserInternalScheme('')).toBe('chrome://');
  });

  it('names a Chromium browser by its client hint brand', () => {
    const userAgent = 'Mozilla/5.0 Chrome/149 Safari/537.36';

    expect(getBrowserInternalProfile({
      userAgent,
      userAgentData: {
        brands: [
          { brand: 'Not.A/Brand' },
          { brand: 'Chromium' },
          { brand: 'Dia' }
        ]
      }
    })).toEqual({ scheme: 'chrome://', name: 'Dia' });
    expect(getBrowserInternalProfile({
      userAgent,
      userAgentData: { brands: [{ brand: 'Comet' }, { brand: 'Chromium' }] }
    })).toEqual({ scheme: 'chrome://', name: 'Comet' });
  });

  it('names Edge from its user agent without client hints', () => {
    expect(getBrowserInternalProfile({ userAgent: 'Mozilla/5.0 Chrome Edg/149 Safari/537.36' }))
      .toEqual({ scheme: 'edge://', name: 'Microsoft Edge' });
  });
});
