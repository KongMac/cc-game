import {
  buildAccountSnapshotObject,
  importAccountSnapshot,
  type AccountVaultSnapshot,
} from './accountVault';

// No runtime overrides. A shared link must never change the destination of a password.
const legacyHost = ['ccgame.bykong.top', 'kongmac.github.io'].includes(location.hostname);
const API = (import.meta.env.VITE_CLOUD_API_BASE || (legacyHost
  ? 'https://ccgame.zhuamax.com' : location.origin)) + '/api';
const SESSION_KEY = 'ccgame.session.v2';
const EXPIRED = '登录已过期，请重新登录';
const OFFLINE = '连接服务器失败，请检查网络后重试';

interface Session {
  accountId: string;
  token: string;
  expiresAt: number;
  lastSyncedAt: number;
  lastRevision: number;
  lastChecksum: string;
}

interface Result {
  ok: boolean;
  error?: string;
  status?: number;
  accountId?: string;
  token?: string;
  expiresAt?: number;
  snapshot?: AccountVaultSnapshot | null;
  revision?: number;
  serverUpdatedAt?: number;
  restored?: boolean;
  restoredKeys?: number;
}

export function loadCloudSession(accountId: string): Session | null {
  try {
    const value: Session = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
    return value?.token && value.accountId === accountId && value.expiresAt > Date.now() ? value : null;
  } catch {
    return null;
  }
}

function saveSession(session: Session) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  if (session.lastChecksum) {
    localStorage.setItem('ccgame.synced.' + session.accountId, session.lastChecksum);
  }
  window.dispatchEvent(new Event('ccgame-sync'));
}

async function request(path: string, method: string, body?: object, session?: Session, keepalive = false): Promise<Result> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(API + path, {
      method, signal: controller.signal, redirect: 'error', cache: 'no-store',
      credentials: 'omit', keepalive,
      headers: {
        ...(body && { 'Content-Type': 'application/json' }),
        ...(session && { Authorization: 'Bearer ' + session.token }),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (response.status === 413) return { ok: false, error: '存档过大，请先导出备份' };
    const data = await response.json();
    if (!response.ok || !data?.ok) {
      return { ok: false, error: data?.error || OFFLINE, status: response.status };
    }
    return data;
  } catch {
    return { ok: false, error: OFFLINE };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function authenticate(accountId: string, passcode: string, snapshot?: AccountVaultSnapshot): Promise<Result> {
  const result = await request(snapshot ? '/auth/register' : '/auth/login', 'POST', { accountId, passcode, snapshot });
  if (!result.ok || !result.token || !result.expiresAt || result.accountId !== accountId) {
    return { ok: false, error: result.error || OFFLINE };
  }
  const session = {
    accountId, token: result.token, expiresAt: result.expiresAt,
    lastRevision: result.revision ?? 0, lastSyncedAt: result.serverUpdatedAt ?? 0,
    lastChecksum: snapshot?.checksum ?? '',
  };
  // Validate a fresh login against the server before allowing the game to mount.
  if (!snapshot) return restore(session, false);
  const imported = importAccountSnapshot(JSON.stringify(snapshot), accountId, true);
  if (!imported.ok) return { ok: false, error: '已注册。请清理浏览器存储空间后登录' };
  saveSession(session);
  return { ok: true };
}

async function restore(session: Session, force: boolean): Promise<Result> {
  const id = session.accountId;
  const result = await request('/vault/pull', 'GET', undefined, session);
  if (!result.ok || result.accountId !== id || typeof result.revision !== 'number') {
    return { ok: false, error: result.error || OFFLINE, status: result.status };
  }
  const remote = result.snapshot;
  if (!remote || remote.accountId !== id) return { ok: false, error: '未读到账号存档，请重试' };
  const local = buildAccountSnapshotObject(id);
  const last = localStorage.getItem('ccgame.synced.' + id);
  let restoredKeys = 0;
  if (force || local.checksum !== remote.checksum) {
    // An unchanged cloud version means this device may still have pending local edits.
    const pending = !force && last === remote.checksum && local.entries['delta_lexicon_save_v1_' + id];
    if (!pending) {
      if (!force && local.keyCount && local.checksum !== last) {
        localStorage.setItem('ccgame.previous.' + id, JSON.stringify(local));
      }
      const imported = importAccountSnapshot(JSON.stringify(remote), id, true);
      if (!imported.ok) return { ok: false, error: imported.error };
      restoredKeys = imported.restoredKeys || 0;
    }
  }
  saveSession({ ...session, lastRevision: result.revision, lastSyncedAt: result.serverUpdatedAt || 0, lastChecksum: remote.checksum });
  return { ok: true, restored: restoredKeys > 0, restoredKeys, revision: result.revision };
}

export async function cloudPullAndRestore(id: string, force = false): Promise<Result> {
  await pendingPush;
  const session = loadCloudSession(id);
  if (!session) return { ok: false, error: EXPIRED };
  return restore(session, force);
}

async function push(id: string, keepalive: boolean): Promise<Result> {
  const session = loadCloudSession(id);
  if (!session) return { ok: false, error: EXPIRED };
  const snapshot = buildAccountSnapshotObject(id);
  if (snapshot.checksum === session.lastChecksum) return { ok: true, revision: session.lastRevision };
  const payload = { snapshot, baseRevision: session.lastRevision };
  const small = keepalive && new Blob([JSON.stringify(payload)]).size < 60000;
  const result = await request('/vault/push', 'PUT', payload, session, small);
  if (loadCloudSession(id)?.token !== session.token) return { ok: false, error: EXPIRED };
  if (result.ok && result.revision !== undefined) {
    saveSession({ ...session, lastRevision: result.revision, lastSyncedAt: result.serverUpdatedAt || Date.now(), lastChecksum: snapshot.checksum });
  }
  return result;
}

// A second write reads both the snapshot and its base revision after the first commits.
let pendingPush: Promise<Result> | undefined;
export function cloudPushSnapshot(id: string, keepalive = false): Promise<Result> {
  const next = pendingPush ? pendingPush.then(() => push(id, keepalive)) : push(id, keepalive);
  pendingPush = next.catch(() => ({ ok: false, error: '存档同步失败，请检查存储空间' }));
  const current = pendingPush;
  void current.then(() => { if (pendingPush === current) pendingPush = undefined; });
  return current;
}

export async function cloudLogout(id: string): Promise<Result> {
  const session = loadCloudSession(id);
  if (!session) {
    sessionStorage.removeItem(SESSION_KEY);
    return { ok: true };
  }
  const saved = await cloudPushSnapshot(id);
  if (!saved.ok && !window.confirm((saved.error || OFFLINE) + '。进度尚未同步，仍要退出吗？')) return saved;
  sessionStorage.removeItem(SESSION_KEY);
  await request('/auth/logout', 'POST', undefined, session, true);
  return { ok: true };
}

export function cloudChangePassword(id: string, currentPasscode: string, newPasscode: string): Promise<Result> {
  const session = loadCloudSession(id);
  if (!session) return Promise.resolve({ ok: false, error: EXPIRED });
  return request('/auth/change-password', 'POST', { currentPasscode, newPasscode }, session);
}

export function formatSyncTimeLabel(ts: number): string {
  return new Date(ts).toLocaleString('zh-CN', { hour12: false });
}
