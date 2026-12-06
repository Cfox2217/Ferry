import { describe, expect, it } from 'vitest';
import {
  normalizeGraphicsProbe,
  updateNoticeEnabled
} from './features';

describe('feature settings', () => {
  it('reads an unrecognised graphics probe answer as unknown, checked at no time', () => {
    expect(normalizeGraphicsProbe({ rendering: 'gpu', checkedAt: -1 })).toEqual({ rendering: 'unknown', checkedAt: 0 });
  });

});

describe('notice settings', () => {
  it('keeps the update notice on unless turned off', () => {
    expect([false, true, undefined, 'false'].map((value) => updateNoticeEnabled.parse(value))).toEqual([false, true, true, true]);
  });


});
