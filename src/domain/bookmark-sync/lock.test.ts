import { describe, expect, it } from 'vitest';
import { CLOCK_SKEW_TOLERANCE_MS, LOCK_TIMEOUT_MS, decideLock, timestampInBody } from './lock';

const NOW = Date.parse('2026-12-14T06:00:00.000Z');

function at(offsetMs: number): string {
  return new Date(NOW + offsetMs).toUTCString();
}

function ago(offsetMs: number): string {
  return new Date(NOW - offsetMs).toISOString();
}

describe('decideLock', () => {
  it('holds a lock the server dates inside the timeout', () => {
    const decision = decideLock({ lastModified: at(-60_000), body: '', now: NOW });
    expect(decision).toMatchObject({ held: true, reason: 'fresh', source: 'last-modified', ageMs: 60_000 });
  });

  it('releases a lock the server dates past the timeout', () => {
    const decision = decideLock({ lastModified: at(-LOCK_TIMEOUT_MS), body: '', now: NOW });
    expect(decision).toMatchObject({ held: false, reason: 'expired', source: 'last-modified' });
  });

  // The bug this guards: a server that sends no Last-Modified used to read as
  // a lock that never expires, so the profile synced on no device at all.
  it('dates a lock from its body when the server sends no Last-Modified', () => {
    const decision = decideLock({ lastModified: null, body: `Lumno bookmark sync lock ${ago(120_000)}`, now: NOW });
    expect(decision).toMatchObject({ held: true, reason: 'fresh', source: 'body', ageMs: 120_000 });
  });

  it('releases a body-dated lock that is past the timeout', () => {
    const decision = decideLock({ lastModified: null, body: `Lumno bookmark sync lock ${ago(LOCK_TIMEOUT_MS + 1)}`, now: NOW });
    expect(decision).toMatchObject({ held: false, reason: 'expired', source: 'body' });
  });

  it('falls back to the body when the header is unreadable', () => {
    const decision = decideLock({ lastModified: 'not a date', body: `lock ${ago(1_000)}`, now: NOW });
    expect(decision).toMatchObject({ held: true, source: 'body' });
  });

  it('releases a lock that carries no date at all', () => {
    const decision = decideLock({ lastModified: null, body: 'held', now: NOW });
    expect(decision).toMatchObject({ held: false, reason: 'undated', source: 'none', ageMs: 0 });
  });

  it('releases a lock dated beyond any clock skew', () => {
    // The header carries whole seconds, so step well past the tolerance.
    const decision = decideLock({ lastModified: at(CLOCK_SKEW_TOLERANCE_MS + 5_000), body: '', now: NOW });
    expect(decision).toMatchObject({ held: false, reason: 'clock-skew' });
  });

  it('still holds a lock dated a little into the future', () => {
    const decision = decideLock({ lastModified: at(30_000), body: '', now: NOW });
    expect(decision).toMatchObject({ held: true, reason: 'fresh', ageMs: 0 });
  });

  it('picks the timestamp out of a body written by another client', () => {
    expect(timestampInBody('floccus lock 2026-12-14T05:58:12.345Z')).toBe(Date.parse('2026-12-14T05:58:12.345Z'));
    expect(timestampInBody('no date here')).toBeNaN();
    expect(timestampInBody('')).toBeNaN();
  });
});
