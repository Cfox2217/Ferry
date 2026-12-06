import { describe, expect, it } from 'vitest';
import { buildTabMatchUrl } from './navigation-matching';

describe('navigation matching', () => {
  it("keeps the port of a numeric address when matching open tabs", () => {
    expect(buildTabMatchUrl('http://127.0.0.1:8765/'), 'open-tab matching should preserve an explicit numeric-IP port').toBe('127.0.0.1:8765/');
    expect(buildTabMatchUrl('http://127.0.0.1:8765/'), 'numeric-IP URLs on different ports should not match the same open tab').not.toBe(buildTabMatchUrl('https://127.0.0.1:5173/'));
    expect(buildTabMatchUrl('http://127.0.0.1:8765/path?mode=one', { includeSearch: false }), 'current-page matching may ignore the query while still preserving the port').toBe('127.0.0.1:8765/path');
  });

  it("tells single-page app routes apart but ignores in-page anchors", () => {
    const pasted = 'https://designspace.example.com/covibe/#/container/f7ee70bd';
    expect(buildTabMatchUrl(pasted), 'a hash route is part of the page an open tab shows')
      .not.toBe(buildTabMatchUrl('https://designspace.example.com/covibe/#/container/other'));
    expect(buildTabMatchUrl(pasted)).not.toBe(buildTabMatchUrl('https://designspace.example.com/covibe/'));
    expect(buildTabMatchUrl(pasted)).toBe(buildTabMatchUrl('https://designspace.example.com/covibe#/container/f7ee70bd/'));
    expect(buildTabMatchUrl('https://mail.example.com/#!/inbox')).not.toBe(buildTabMatchUrl('https://mail.example.com/#!/sent'));
    expect(buildTabMatchUrl('https://example.com/docs#install'), 'an anchor still matches the page')
      .toBe(buildTabMatchUrl('https://example.com/docs'));
    expect(buildTabMatchUrl('https://example.com/app/#/'), 'an empty route is the page itself')
      .toBe(buildTabMatchUrl('https://example.com/app'));
  });
});
