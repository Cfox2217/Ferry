// Reads and validates the bookmark sync profile. Everything except the
// password is also shown back in the options form; the password never leaves
// this device except as a WebDAV Basic auth header.
import type { BookmarkSyncState } from './types';

const DEFAULT_FILE_NAME = 'bookmarks.xbel';
const MAX_FILE_NAME_LENGTH = 200;

interface BookmarkSyncConfig {
  // The WebDAV collection, with a trailing slash.
  url: string;
  username: string;
  password: string;
  // Relative to url, e.g. bookmarks.xbel or bookmarks/lumno.xbel.
  fileName: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isSecureUrl(url: URL): boolean {
  if (url.protocol === 'https:') return true;
  // Self-hosted test servers on the loopback interface are the common
  // exception; every other plain-HTTP endpoint would send the password in
  // the clear.
  return url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '[::1]');
}

function normalizeBaseUrl(input: unknown): string {
  const text = String(input || '').trim();
  if (!text) throw new Error('url-required');
  let url: URL;
  try {
    url = new URL(text);
  } catch (error) {
    throw new Error('url-invalid', { cause: error });
  }
  if (!isSecureUrl(url)) throw new Error('url-insecure');
  url.search = '';
  url.hash = '';
  const path = url.pathname.endsWith('/') ? url.pathname : `${url.pathname}/`;
  return `${url.origin}${path}`;
}

function normalizeFileName(input: unknown): string {
  const text = String(input || '').trim() || DEFAULT_FILE_NAME;
  if (text.length > MAX_FILE_NAME_LENGTH) throw new Error('file-name-invalid');
  if (text.startsWith('/') || text.endsWith('/') || text.includes('\\')) throw new Error('file-name-invalid');
  const segments = text.split('/');
  if (segments.some((segment) => !segment || segment === '.' || segment === '..')) {
    throw new Error('file-name-invalid');
  }
  if (/[?#]/.test(text)) throw new Error('file-name-invalid');
  return text;
}

function normalizeConfig(input: unknown): BookmarkSyncConfig {
  const record = isRecord(input) ? input : {};
  return {
    url: normalizeBaseUrl(record.url),
    username: String(record.username || '').trim(),
    password: String(record.password || ''),
    fileName: normalizeFileName(record.fileName)
  };
}

function defaultState(): BookmarkSyncState {
  return {
    enabled: false,
    url: '',
    username: '',
    password: '',
    fileName: DEFAULT_FILE_NAME,
    rootId: '',
    rootTitle: '',
    intervalMinutes: 15,
    status: 'disabled',
    lastSync: 0,
    lastAttempt: 0,
    lastError: '',
    errorCount: 0,
    lastSummary: { localChanges: 0, remoteChanges: 0, conflicts: 0 }
  };
}

function normalizeInterval(input: unknown): number {
  const value = Math.round(Number(input));
  if (!Number.isFinite(value)) return 15;
  // 0 means manual only. Anything else is clamped to a useful range; alarms
  // can fire every minute at the fastest.
  if (value <= 0) return 0;
  return Math.min(24 * 60, Math.max(1, value));
}

function isSyncFolderId(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 64;
}

export {
  DEFAULT_FILE_NAME,
  defaultState,
  isSyncFolderId,
  normalizeBaseUrl,
  normalizeConfig,
  normalizeFileName,
  normalizeInterval
};
export type { BookmarkSyncConfig };
