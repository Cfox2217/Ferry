// Settings → Bookmark sync: one WebDAV profile, the local folder to mirror,
// and the status of the last run. This replaces the old Account & sync tab;
// settings themselves stay on this device now.
import { useEffect, useMemo, useState } from 'react';
import type {
  BookmarkSyncFolderOption,
  BookmarkSyncReply,
  BookmarkSyncRequest,
  BookmarkSyncResult,
  BookmarkSyncState
} from '../../../domain/bookmark-sync/types';
import { RemixIcon } from '../../../shared/react/remix-icon';
import { useMessages } from '../../app/context';
import { SettingDivider } from '../../react/setting-rows';

type NoticeTone = 'success' | 'danger' | '';

interface Notice {
  text: string;
  tone: NoticeTone;
}

interface FormState {
  url: string;
  username: string;
  password: string;
  fileName: string;
  rootId: string;
  intervalMinutes: number;
}

const DEFAULT_FORM: FormState = {
  url: '',
  username: '',
  password: '',
  fileName: 'bookmarks.xbel',
  rootId: '',
  intervalMinutes: 15
};

const INTERVALS = [0, 1, 5, 15, 30, 60, 180, 360, 720, 1440];

function send(request: BookmarkSyncRequest): Promise<BookmarkSyncReply> {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage({ action: 'bookmarkSync', ...request }, (reply: BookmarkSyncReply | undefined) => {
      const error = chrome.runtime.lastError;
      if (error) reject(new Error(error.message || 'message-failed'));
      else if (!reply) reject(new Error('no-reply'));
      else resolve(reply);
    });
  });
}

function formatTime(timestamp: number): string {
  if (!timestamp) return '';
  try {
    return new Date(timestamp).toLocaleString();
  } catch (_error) {
    return '';
  }
}

function formOf(state: BookmarkSyncState): FormState {
  return {
    url: state.url,
    username: state.username,
    password: state.password,
    fileName: state.fileName,
    rootId: state.rootId,
    intervalMinutes: state.intervalMinutes
  };
}

// HTTP and WebDAV failures as one sentence each; the code is stable, the
// wording is the page's.
function errorCopy(t: ReturnType<typeof useMessages>, code: string): string {
  const known: Record<string, [string, string]> = {
    'url-required': ['bookmark_sync_error_url_required', '请填写 WebDAV 地址。'],
    'url-invalid': ['bookmark_sync_error_url_invalid', 'WebDAV 地址格式不正确。'],
    'url-insecure': ['bookmark_sync_error_url_insecure', '请使用 https:// 地址（本机测试可用 http://localhost）。'],
    'file-name-invalid': ['bookmark_sync_error_file_name', '书签文件名不能以 / 开头，也不能包含 ..、? 或 #。'],
    'folder-required': ['bookmark_sync_error_folder', '请选择要同步的本地书签文件夹。'],
    'folder-missing': ['bookmark_sync_error_folder_missing', '选中的书签文件夹已不存在，请重新选择。'],
    'webdav-auth': ['bookmark_sync_error_auth', '服务器拒绝了用户名或密码。'],
    'webdav-network': ['bookmark_sync_error_network', '无法连接服务器，请检查地址和网络。'],
    'webdav-timeout': ['bookmark_sync_error_timeout', '连接服务器超时。'],
    'webdav-locked': ['bookmark_sync_error_locked', '另一个设备正在同步，请稍后再试。'],
    'webdav-not-found': ['bookmark_sync_error_not_found', '服务器上找不到该目录或文件，或该目录不可写。'],
    'webdav-read-only': ['bookmark_sync_error_read_only', '该目录只读。请填写可写目录；坚果云根目录 /dav/ 不可写，请使用 /dav/我的坚果云/。'],
    'webdav-redirect': ['bookmark_sync_error_redirect', '服务器返回了重定向，请直接填写最终地址。'],
    'xbel-invalid': ['bookmark_sync_error_xbel', '服务器上的书签文件不是有效的 XBEL 文件。'],
    'deletion-failsafe': ['bookmark_sync_error_failsafe', '这次同步会删除过多书签，已停止以防误删。请检查服务器文件或重新保存配置。'],
    'profile-incomplete': ['bookmark_sync_error_profile', '同步配置不完整，请先保存服务器和文件夹。'],
    'bookmarks-unavailable': ['bookmark_sync_error_bookmarks', '浏览器书签接口不可用。'],
    disabled: ['bookmark_sync_error_disabled', '书签同步尚未开启。'],
    forbidden: ['bookmark_sync_error_forbidden', '只有设置页可以管理书签同步。']
  };
  const entry = known[code];
  if (entry) return t(entry[0], entry[1]);
  return t('bookmark_sync_error_generic', '同步失败：{reason}').replace('{reason}', code);
}

function accountSyncWarning(t: ReturnType<typeof useMessages>): string {
  return t('bookmark_sync_account_sync_warning',
    '检测到 Chrome 账号仍在同步书签。两条通道同时开启会产生重复书签，请在 chrome://settings/syncSetup 关闭「书签」后再开启本扩展的同步。');
}

function resultCopy(t: ReturnType<typeof useMessages>, result: BookmarkSyncResult): string {
  if (!result.ok && result.error) {
    const failure = errorCopy(t, result.error);
    // Say where the bookmarks went even when the run failed after moving them.
    return result.stashed
      ? `${failure} ${t('bookmark_sync_stash_kept', '原有的本地书签已移到「{folder}」。').replace('{folder}', result.stashed.path)}`
      : failure;
  }
  if (result.stashed) {
    return t('bookmark_sync_stash_result', '首次同步完成：本地原有的 {moved} 项已移到「{folder}」，云端书签已就位。')
      .replace('{moved}', String(result.stashed.moved))
      .replace('{folder}', result.stashed.path);
  }
  return t('bookmark_sync_result', '完成：本地 {local} 项、服务器 {remote} 项变更，冲突 {conflicts} 个。')
    .replace('{local}', String(result.localChanges))
    .replace('{remote}', String(result.remoteChanges))
    .replace('{conflicts}', String(result.conflicts));
}

export function BookmarkSyncTab() {
  const t = useMessages();
  const [state, setState] = useState<BookmarkSyncState | null>(null);
  const [folders, setFolders] = useState<BookmarkSyncFolderOption[]>([]);
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState<Notice>({ text: '', tone: '' });
  const [confirmForget, setConfirmForget] = useState(false);
  // Chrome still mirrors bookmarks to an account: the second carrier that
  // duplicates items, so the page says so before the sync is turned on.
  const [accountSync, setAccountSync] = useState(false);

  const applyState = (next: BookmarkSyncState | undefined): void => {
    if (!next) return;
    setState(next);
    setForm(formOf(next));
  };

  useEffect(() => {
    let cancelled = false;
    void Promise.all([send({ operation: 'status' }), send({ operation: 'folders' })])
      .then(([statusReply, folderReply]) => {
        if (cancelled) return;
        applyState(statusReply.state);
        setAccountSync(Boolean(statusReply.accountSync));
        const list = folderReply.folders || [];
        setFolders(list);
        setForm((current) => {
          if (current.rootId || !statusReply.state) return current;
          const preferred = list.find((folder) => folder.kind === 'bookmarks-bar')
            || list.find((folder) => folder.id === '1')
            || list[0];
          return preferred ? { ...current, rootId: preferred.id } : current;
        });
      })
      .catch((error: unknown) => {
        if (!cancelled) setNotice({ text: errorCopy(t, error instanceof Error ? error.message : 'message-failed'), tone: 'danger' });
      });
    return () => {
      cancelled = true;
    };
    // The page loads once; the tab keeps its form.
  }, []);

  const enabled = state ? state.enabled : false;
  const syncing = busy === 'sync' || busy === 'save' || state?.status === 'syncing';

  const update = (field: keyof FormState, value: string | number): void => {
    setNotice({ text: '', tone: '' });
    setForm((current) => ({ ...current, [field]: value }));
  };

  const runOperation = async (operation: BookmarkSyncRequest['operation'], successCopy?: string): Promise<void> => {
    setBusy(operation);
    setNotice({ text: '', tone: '' });
    try {
      const reply = await send({ operation });
      applyState(reply.state);
      if (reply.result) {
        setNotice({ text: resultCopy(t, reply.result), tone: reply.result.ok ? 'success' : 'danger' });
      } else if (reply.ok) {
        setNotice({ text: successCopy || '', tone: successCopy ? 'success' : '' });
      } else {
        setNotice({ text: errorCopy(t, reply.error || 'sync-failed'), tone: 'danger' });
      }
    } catch (error) {
      setNotice({ text: errorCopy(t, error instanceof Error ? error.message : 'sync-failed'), tone: 'danger' });
    } finally {
      setBusy('');
    }
  };

  const testConnection = async (): Promise<void> => {
    setBusy('test');
    setNotice({ text: '', tone: '' });
    try {
      const reply = await send({ operation: 'test', config: { ...form } });
      setNotice(reply.ok
        ? { text: t('bookmark_sync_test_ok', '连接成功。'), tone: 'success' }
        : { text: errorCopy(t, reply.error || 'sync-failed'), tone: 'danger' });
    } catch (error) {
      setNotice({ text: errorCopy(t, error instanceof Error ? error.message : 'sync-failed'), tone: 'danger' });
    } finally {
      setBusy('');
    }
  };

  const save = async (): Promise<void> => {
    setBusy('save');
    setNotice({ text: '', tone: '' });
    try {
      const reply = await send({ operation: 'save', config: { ...form, enabled: true } });
      applyState(reply.state);
      if (reply.result) {
        // Turning the sync on while the account still carries bookmarks is
        // the moment duplicates start, so the warning outranks the summary.
        setNotice(reply.result.ok && accountSync
          ? { text: accountSyncWarning(t), tone: 'danger' }
          : { text: resultCopy(t, reply.result), tone: reply.result.ok ? 'success' : 'danger' });
      } else if (reply.ok) {
        setNotice({ text: t('bookmark_sync_saved', '已保存并开启同步。'), tone: 'success' });
      } else {
        setNotice({ text: errorCopy(t, reply.error || 'sync-failed'), tone: 'danger' });
      }
    } catch (error) {
      setNotice({ text: errorCopy(t, error instanceof Error ? error.message : 'sync-failed'), tone: 'danger' });
    } finally {
      setBusy('');
    }
  };

  const intervalLabel = (minutes: number): string => {
    if (minutes <= 0) return t('bookmark_sync_interval_manual', '仅手动');
    if (minutes < 60) return t('bookmark_sync_interval_minutes', '{n} 分钟').replace('{n}', String(minutes));
    if (minutes < 1440) return t('bookmark_sync_interval_hours', '{n} 小时').replace('{n}', String(minutes / 60));
    return t('bookmark_sync_interval_days', '{n} 天').replace('{n}', String(minutes / 1440));
  };

  const statusText = useMemo(() => {
    if (!state) return t('bookmark_sync_status_loading', '正在读取状态…');
    if (!state.enabled) return state.rootId
      ? t('bookmark_sync_status_off', '未开启。')
      : t('bookmark_sync_status_unconfigured', '尚未配置。');
    if (state.status === 'syncing') return t('bookmark_sync_status_syncing', '正在同步…');
    if (state.status === 'error') return errorCopy(t, state.lastError || 'sync-failed');
    const last = formatTime(state.lastSync);
    return last
      ? t('bookmark_sync_status_last', '上次同步：{time}').replace('{time}', last)
      : t('bookmark_sync_status_ready', '已开启，等待首次同步。');
  }, [state, t]);

  const stateTone = state && (state.status === 'error' || (state.enabled && state.lastError)) ? 'danger' : '';

  return (
    <div className="lumno-bookmark-sync" id="lumno-bookmark-sync">
      <div className="lumno-bookmark-sync-heading">
        <div>
          <p className="_x_extension_section_title_2024_unique_">
            {t('bookmark_sync_title', '书签同步')}
          </p>
          <p className="_x_extension_setting_desc_2024_unique_">
            {t('bookmark_sync_desc', '把选中的书签文件夹同步到你自己的 WebDAV 服务器。只同步书签；设置与书签同步无关，只保存在本机。')}
          </p>
        </div>
        <span
          aria-live="polite"
          className="lumno-bookmark-sync-status"
          data-tone={stateTone || undefined}
          data-enabled={enabled ? 'true' : 'false'}
        >
          <RemixIcon name="ri-cloud-line" size={16} />
          <span>{statusText}</span>
        </span>
      </div>

      <p className="lumno-bookmark-sync-hint">
        {t('bookmark_sync_url_hint', '地址要填到可写目录。坚果云的 /dav/ 根目录不可写，请使用 /dav/我的坚果云/ 这类子目录。')}
      </p>

      {accountSync ? (
        <p className="lumno-bookmark-sync-notice" data-tone="danger">
          {accountSyncWarning(t)}
        </p>
      ) : null}

      <div className="lumno-bookmark-sync-form">
        <label className="lumno-bookmark-sync-field">
          <span>{t('bookmark_sync_url_label', 'WebDAV 地址')}</span>
          <input
            autoComplete="off"
            className="lumno-bookmark-sync-input"
            id="lumno-bookmark-sync-url"
            onChange={(event) => update('url', event.currentTarget.value)}
            placeholder="https://dav.example.com/dav/"
            spellCheck={false}
            type="url"
            value={form.url}
          />
        </label>
        <label className="lumno-bookmark-sync-field">
          <span>{t('bookmark_sync_file_label', '书签文件')}</span>
          <input
            autoComplete="off"
            className="lumno-bookmark-sync-input"
            id="lumno-bookmark-sync-file"
            onChange={(event) => update('fileName', event.currentTarget.value)}
            placeholder="bookmarks.xbel"
            spellCheck={false}
            type="text"
            value={form.fileName}
          />
        </label>
        <label className="lumno-bookmark-sync-field">
          <span>{t('bookmark_sync_username_label', '用户名')}</span>
          <input
            autoComplete="username"
            className="lumno-bookmark-sync-input"
            id="lumno-bookmark-sync-username"
            onChange={(event) => update('username', event.currentTarget.value)}
            spellCheck={false}
            type="text"
            value={form.username}
          />
        </label>
        <label className="lumno-bookmark-sync-field">
          <span>{t('bookmark_sync_password_label', '应用密码')}</span>
          <input
            autoComplete="current-password"
            className="lumno-bookmark-sync-input"
            id="lumno-bookmark-sync-password"
            onChange={(event) => update('password', event.currentTarget.value)}
            type="password"
            value={form.password}
          />
        </label>
        <label className="lumno-bookmark-sync-field lumno-bookmark-sync-field-wide">
          <span>{t('bookmark_sync_folder_label', '本地书签文件夹')}</span>
          <select
            className="lumno-bookmark-sync-input"
            id="lumno-bookmark-sync-folder"
            onChange={(event) => update('rootId', event.currentTarget.value)}
            value={form.rootId}
          >
            {!form.rootId ? <option value="">{t('bookmark_sync_folder_choose', '请选择…')}</option> : null}
            {folders.map((folder) => (
              <option key={folder.id} value={folder.id}>{folder.path || folder.title}</option>
            ))}
          </select>
        </label>
        <label className="lumno-bookmark-sync-field">
          <span>{t('bookmark_sync_interval_label', '自动同步')}</span>
          <select
            className="lumno-bookmark-sync-input"
            id="lumno-bookmark-sync-interval"
            onChange={(event) => update('intervalMinutes', Number(event.currentTarget.value))}
            value={form.intervalMinutes}
          >
            {INTERVALS.map((minutes) => (
              <option key={minutes} value={minutes}>{intervalLabel(minutes)}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="lumno-bookmark-sync-actions">
        <button
          className="_x_extension_shortcut_submit_2024_unique_ _x_extension_shortcut_save_2024_unique_"
          disabled={Boolean(busy)}
          id="lumno-bookmark-sync-save"
          onClick={() => { void save(); }}
          type="button"
        >
          <RemixIcon className={busy === 'save' ? 'x-lumno-busy-spin' : undefined} name="ri-check-line" size={16} />
          <span>{t('bookmark_sync_save', '保存并同步')}</span>
        </button>
        <button
          className="_x_extension_shortcut_submit_2024_unique_ _x_extension_shortcut_secondary_2024_unique_"
          disabled={Boolean(busy) || !enabled}
          id="lumno-bookmark-sync-now"
          onClick={() => { void runOperation('sync'); }}
          type="button"
        >
          <RemixIcon className={syncing ? 'x-lumno-busy-spin' : undefined} name="ri-refresh-line" size={16} />
          <span>{t('bookmark_sync_now', '立即同步')}</span>
        </button>
        <button
          className="_x_extension_shortcut_submit_2024_unique_ _x_extension_shortcut_secondary_2024_unique_"
          disabled={Boolean(busy)}
          id="lumno-bookmark-sync-test"
          onClick={() => { void testConnection(); }}
          type="button"
        >
          <RemixIcon className={busy === 'test' ? 'x-lumno-busy-spin' : undefined} name="ri-link-m" size={16} />
          <span>{t('bookmark_sync_test', '测试连接')}</span>
        </button>
        {enabled ? (
          <button
            className="_x_extension_shortcut_submit_2024_unique_ _x_extension_shortcut_secondary_2024_unique_"
            disabled={Boolean(busy)}
            id="lumno-bookmark-sync-disable"
            onClick={() => { void runOperation('disable', t('bookmark_sync_disabled', '已关闭自动同步。')); }}
            type="button"
          >
            <RemixIcon name="ri-forbid-2-fill" size={16} />
            <span>{t('bookmark_sync_disable', '关闭同步')}</span>
          </button>
        ) : null}
      </div>

      <p
        aria-live="polite"
        className="lumno-bookmark-sync-notice"
        data-tone={notice.tone || undefined}
        hidden={!notice.text}
      >
        {notice.text}
      </p>

      {state && state.lastSync ? (
        <p className="lumno-bookmark-sync-summary">
          {t('bookmark_sync_summary', '上次同步改动：本地 {local} 项，服务器 {remote} 项，冲突 {conflicts} 个。')
            .replace('{local}', String(state.lastSummary.localChanges))
            .replace('{remote}', String(state.lastSummary.remoteChanges))
            .replace('{conflicts}', String(state.lastSummary.conflicts))}
        </p>
      ) : null}

      <SettingDivider />

      <div className="lumno-bookmark-sync-danger">
        <div>
          <p className="_x_extension_setting_title_2024_unique_">{t('bookmark_sync_forget_title', '清除同步配置')}</p>
          <p className="_x_extension_setting_desc_2024_unique_">
            {t('bookmark_sync_forget_desc', '删除本机保存的服务器地址、密码和同步缓存；不会删除本机或服务器上的书签。')}
          </p>
        </div>
        {confirmForget ? (
          <div className="lumno-bookmark-sync-confirm">
            <button
              className="_x_extension_shortcut_submit_2024_unique_ _x_extension_shortcut_secondary_2024_unique_"
              onClick={() => setConfirmForget(false)}
              type="button"
            >
              {t('confirm_cancel', '取消')}
            </button>
            <button
              className="_x_extension_shortcut_submit_2024_unique_"
              data-danger="true"
              disabled={Boolean(busy)}
              onClick={() => {
                setConfirmForget(false);
                void runOperation('forget', t('bookmark_sync_forgotten', '同步配置已清除。'));
              }}
              type="button"
            >
              {t('bookmark_sync_forget_confirm', '确认清除')}
            </button>
          </div>
        ) : (
          <button
            className="_x_extension_shortcut_submit_2024_unique_ _x_extension_shortcut_secondary_2024_unique_"
            id="lumno-bookmark-sync-forget"
            onClick={() => setConfirmForget(true)}
            type="button"
          >
            <RemixIcon name="ri-delete-bin-6-line" size={16} />
            <span>{t('bookmark_sync_forget', '清除配置')}</span>
          </button>
        )}
      </div>
    </div>
  );
}
