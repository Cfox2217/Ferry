// The WebDAV transport for bookmark sync: one XBEL file under a directory,
// protected by an advisory lock file, written through a temp file and a
// MOVE so a reader never sees half a document. This follows floccus's
// WebDAV adapter, minus encryption, HTML files and the native branches.
import type { BookmarkSyncConfig } from '../../domain/bookmark-sync/config';
import { LOCK_TIMEOUT_MS, decideLock } from '../../domain/bookmark-sync/lock';

const REQUEST_TIMEOUT_MS = 30_000;
const XBEL_CONTENT_TYPE = 'application/xml';

class WebDavError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, status = 0) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

interface WebDavFile {
  exists: boolean;
  text: string;
}

function base64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function basicAuthorization(username: string, password: string): string {
  return `Basic ${base64Utf8(`${username}:${password}`)}`;
}

function encodePath(path: string): string {
  return path.split('/').map((segment) => encodeURIComponent(segment)).join('/');
}

function fileUrl(config: BookmarkSyncConfig): string {
  return `${config.url}${encodePath(config.fileName)}`;
}

function lockUrl(config: BookmarkSyncConfig): string {
  return `${fileUrl(config)}.lock`;
}

function tempUrl(config: BookmarkSyncConfig): string {
  return `${fileUrl(config)}.temp`;
}

function isSuccess(status: number): boolean {
  return status >= 200 && status < 300;
}

const WRITE_PRIVILEGES = ['write', 'write-content', 'write-properties', 'bind', 'unbind', 'all'];

// Reads a PROPFIND's current-user-privilege-set. Servers that do not send
// one are left alone: no answer is not a refusal.
function isReadOnlyPrivilegeSet(text: string): boolean {
  const privileges: string[] = [];
  const pattern = /<(?:[\w-]+:)?privilege[^>]*>\s*<(?:[\w-]+:)?([\w-]+)/g;
  let match = pattern.exec(text);
  while (match) {
    privileges.push(match[1].toLowerCase());
    match = pattern.exec(text);
  }
  return privileges.length > 0 && !privileges.some((privilege) => WRITE_PRIVILEGES.includes(privilege));
}

function statusError(status: number, action: string): WebDavError {
  if (status === 401 || status === 403) return new WebDavError('webdav-auth', status);
  if (status === 404) return new WebDavError('webdav-not-found', status);
  if (status === 409 || status === 423) return new WebDavError('webdav-locked', status);
  if (status >= 300 && status < 400) return new WebDavError('webdav-redirect', status);
  return new WebDavError(`webdav-${action}`, status);
}

interface WebDavRequestInit {
  headers?: Record<string, string>;
  body?: string;
}

class WebDavClient {
  private readonly config: BookmarkSyncConfig;
  private readonly fetchImpl: typeof fetch;

  constructor(config: BookmarkSyncConfig, fetchImpl: typeof fetch = fetch) {
    this.config = config;
    this.fetchImpl = fetchImpl;
  }

  private headers(extra: Record<string, string> = {}): Record<string, string> {
    return {
      Authorization: basicAuthorization(this.config.username, this.config.password),
      ...extra
    };
  }

  private async request(method: string, url: string, init: WebDavRequestInit = {}): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      // Called on the global object: the browser's fetch is a method of
      // WorkerGlobalScope and throws "Illegal invocation" when called as a
      // property of another object.
      return await this.fetchImpl.call(globalThis, url, {
        ...init,
        method,
        headers: this.headers(init.headers),
        credentials: 'omit',
        redirect: 'manual',
        signal: controller.signal
      });
    } catch (error) {
      if (controller.signal.aborted) throw new WebDavError('webdav-timeout');
      throw new WebDavError('webdav-network');
    } finally {
      clearTimeout(timer);
    }
  }

  // PROPFIND on the directory: confirms it exists, WebDAV answers, and the
  // credentials are accepted, before the user turns the profile on.
  async test(): Promise<void> {
    const body = '<?xml version="1.0" encoding="UTF-8"?>'
      + '<d:propfind xmlns:d="DAV:"><d:prop><d:resourcetype/><d:current-user-privilege-set/></d:prop></d:propfind>';
    const response = await this.request('PROPFIND', this.config.url, {
      headers: { Depth: '0', 'Content-Type': 'application/xml' },
      body
    });
    if (isSuccess(response.status) || response.status === 207) {
      // Some servers (Nutstore's /dav/ root among them) answer reads but
      // refuse every write. Say so here instead of letting the first save
      // fail with a generic 404.
      const text = await response.text().catch(() => '');
      if (isReadOnlyPrivilegeSet(text)) throw new WebDavError('webdav-read-only', 403);
      return;
    }
    if (response.status === 405 || response.status === 501) {
      // A server that does not answer PROPFIND at all: a GET of the file is
      // still enough to tell the endpoint and the credentials work.
      const file = await this.request('GET', fileUrl(this.config));
      if (file.status === 200 || file.status === 404) return;
      throw statusError(file.status, 'test');
    }
    throw statusError(response.status, 'test');
  }

  private async readLock(): Promise<Response> {
    return this.request('GET', lockUrl(this.config));
  }

  private async writeLock(): Promise<void> {
    const response = await this.request('PUT', lockUrl(this.config), {
      headers: { 'Content-Type': 'text/plain' },
      body: `Lumno bookmark sync lock ${new Date().toISOString()}`
    });
    if (isSuccess(response.status)) return;
    if (response.status === 409 || response.status === 423) throw new WebDavError('webdav-locked', response.status);
    throw statusError(response.status, 'lock');
  }

  // Takes the advisory lock, or fails with 'webdav-locked' while another
  // device's lock is young enough to be alive. An abandoned lock is
  // overwritten; how old is old enough is decideLock's business, so a lock
  // the server does not date still expires instead of blocking every device.
  async lock(): Promise<void> {
    const response = await this.readLock();
    if (response.status === 404) {
      await this.writeLock();
      return;
    }
    if (response.status !== 200) throw statusError(response.status, 'lock');
    const body = await response.text().catch(() => '');
    const decision = decideLock({
      lastModified: response.headers.get('last-modified'),
      body,
      now: Date.now()
    }, LOCK_TIMEOUT_MS);
    if (decision.held) throw new WebDavError('webdav-locked', 423);
    await this.writeLock();
  }

  async unlock(): Promise<void> {
    try {
      const response = await this.request('DELETE', lockUrl(this.config));
      if (!isSuccess(response.status) && response.status !== 404) {
        throw statusError(response.status, 'unlock');
      }
    } catch (error) {
      // Releasing a lock must not turn a successful sync into a failure;
      // the next lock acquisition treats it as abandoned after 15 minutes.
      if (error instanceof WebDavError && error.code === 'webdav-locked') return;
      throw error;
    }
  }

  async download(): Promise<WebDavFile> {
    const response = await this.request('GET', fileUrl(this.config));
    if (response.status === 404) return { exists: false, text: '' };
    if (!isSuccess(response.status)) throw statusError(response.status, 'get');
    return { exists: true, text: await response.text() };
  }

  private async put(url: string, text: string): Promise<void> {
    const response = await this.request('PUT', url, {
      headers: { 'Content-Type': XBEL_CONTENT_TYPE },
      body: text
    });
    if (!isSuccess(response.status)) throw statusError(response.status, 'put');
  }

  private async move(source: string, destination: string): Promise<void> {
    const response = await this.request('MOVE', source, {
      headers: {
        Destination: destination,
        Overwrite: 'T'
      }
    });
    if (isSuccess(response.status)) return;
    if (response.status === 409) {
      // The destination already exists and the server ignores Overwrite.
      const removed = await this.request('DELETE', destination);
      if (isSuccess(removed.status) || removed.status === 404) {
        const retry = await this.request('MOVE', source, { headers: { Destination: destination, Overwrite: 'T' } });
        if (isSuccess(retry.status)) return;
        throw statusError(retry.status, 'move');
      }
    }
    throw statusError(response.status, 'move');
  }

  // Writes the document atomically where the server supports MOVE: a reader
  // sees either the previous file or the new one, never a partial PUT.
  async upload(text: string): Promise<void> {
    const target = fileUrl(this.config);
    const temp = tempUrl(this.config);
    await this.put(temp, text);
    try {
      await this.move(temp, target);
    } catch (error) {
      const unsupported = error instanceof WebDavError
        && (error.status === 405 || error.status === 501);
      if (!unsupported) {
        // Leave no temp file behind when MOVE fails for a real reason.
        await this.request('DELETE', temp).catch(() => undefined);
        throw error;
      }
      // A server without MOVE: replace the file in place.
      await this.put(target, text);
      await this.request('DELETE', temp).catch(() => undefined);
    }
  }
}

function createWebDavClient(config: BookmarkSyncConfig, fetchImpl?: typeof fetch): WebDavClient {
  return new WebDavClient(config, fetchImpl);
}

export { WebDavClient, WebDavError, createWebDavClient, fileUrl };
