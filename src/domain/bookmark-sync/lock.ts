// Decides whether the lock file next to the XBEL document is still held by
// a device that is running right now. The age normally comes from the
// server's Last-Modified; when that header is missing or unreadable the
// timestamp the writer put in the file's own body is used instead. A lock
// that cannot be dated at all reads as abandoned, because the alternative is
// a profile that every device refuses to sync until somebody deletes the
// file by hand.
const LOCK_TIMEOUT_MS = 15 * 60 * 1000;
// Clocks that disagree by more than a round trip of HTTP cannot be compared
// meaningfully. A lock dated further into the future than this is not this
// device's clock saying "a sync is running"; it is the two clocks disagreeing,
// and honouring it would strand the profile exactly like an undated lock.
const CLOCK_SKEW_TOLERANCE_MS = 60 * 1000;

type LockAgeSource = 'last-modified' | 'body';

type LockDecision = {
  // True while another device's lock is young enough to be alive.
  held: boolean;
  reason: 'fresh' | 'expired' | 'undated' | 'clock-skew';
  // Age of the lock in milliseconds, never negative; 0 when it is unknown.
  ageMs: number;
  source: LockAgeSource | 'none';
};

interface LockFacts {
  // The Last-Modified header of the GET that fetched the lock, if any.
  lastModified: string | null;
  // The lock file's body; writers put an ISO timestamp in it.
  body: string;
  now: number;
}

const TIMESTAMP_IN_TEXT = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})/;

function parseTimestamp(text: string | null): number {
  if (!text) return Number.NaN;
  const value = Date.parse(text.trim());
  return Number.isFinite(value) ? value : Number.NaN;
}

// The first ISO timestamp anywhere in the body, so a lock left by another
// client that writes plain text still dates itself.
function timestampInBody(body: string): number {
  if (!body) return Number.NaN;
  const match = TIMESTAMP_IN_TEXT.exec(body);
  return match ? parseTimestamp(match[0]) : Number.NaN;
}

function decideLock(facts: LockFacts, timeoutMs = LOCK_TIMEOUT_MS): LockDecision {
  const fromHeader = parseTimestamp(facts.lastModified);
  const fromBody = timestampInBody(facts.body);
  const stamped = Number.isFinite(fromHeader) ? fromHeader : fromBody;
  const source: LockAgeSource | 'none' = Number.isFinite(fromHeader)
    ? 'last-modified'
    : (Number.isFinite(fromBody) ? 'body' : 'none');
  if (!Number.isFinite(stamped)) return { held: false, reason: 'undated', ageMs: 0, source };
  const ageMs = facts.now - stamped;
  if (ageMs < -CLOCK_SKEW_TOLERANCE_MS) return { held: false, reason: 'clock-skew', ageMs: 0, source };
  if (ageMs >= timeoutMs) return { held: false, reason: 'expired', ageMs, source };
  return { held: true, reason: 'fresh', ageMs: Math.max(0, ageMs), source };
}

export { CLOCK_SKEW_TOLERANCE_MS, LOCK_TIMEOUT_MS, decideLock, timestampInBody };
export type { LockDecision, LockFacts, LockAgeSource };
