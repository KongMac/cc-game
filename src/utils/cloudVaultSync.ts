// ============================================================================
// CLOUD VAULT SYNC CLIENT (ALIYUN ECS / SELF-HOSTED REST API)
// - Offline-first: localStorage + IndexedDB always remain primary & instant
// - Supports URL bootstrap (`?api=https://api.yourdomain.com`), saved endpoint,
//   or build-time `VITE_CLOUD_API_BASE`
// - Automatic checksum de-duplication so unchanged snapshots never waste traffic
// ============================================================================

import {
  buildAccountSnapshotObject,
  importAccountSnapshot,
  mirrorAccountToIndexedDB,
  registerAccountPasscode,
  type AccountVaultSnapshot,
} from './accountVault';

export const CLOUD_API_BASE_STORAGE_KEY = 'apex_cloud_api_base_v1';
export const CLOUD_SESSION_STORAGE_PREFIX = 'apex_cloud_session_v1_';

export interface CloudSessionRecord {
  accountId: string;
  token: string;
  expiresAt: number;
  lastSyncedAt: number;
  lastRevision: number;
  lastChecksum: string;
}

export type CloudSyncState = 'unconfigured' | 'idle' | 'syncing' | 'synced' | 'offline';

export interface CloudHealthResult {
  ok: boolean;
  latencyMs: number;
  service?: string;
  error?: string;
}

export interface CloudAuthResult {
  ok: boolean;
  offline?: boolean;
  code?: string;
  error?: string;
  accountId?: string;
  hasSnapshot?: boolean;
  revision?: number;
  serverUpdatedAt?: number;
}

export interface CloudPullResult {
  ok: boolean;
  restored: boolean;
  offline?: boolean;
  revision?: number;
  restoredKeys?: number;
  error?: string;
}

export interface CloudPushResult {
  ok: boolean;
  skipped?: boolean;
  offline?: boolean;
  revision?: number;
  serverUpdatedAt?: number;
  error?: string;
}

function normalizeAccountId(accountId: string): string {
  return (accountId || '').trim().toLowerCase();
}

export function normalizeCloudApiBase(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.origin + parsed.pathname.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export function getCloudApiBase(): string {
  try {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const urlApi = params.get('api');
      if (urlApi !== null) {
        const normalized = normalizeCloudApiBase(urlApi);
        if (normalized) {
          window.localStorage.setItem(CLOUD_API_BASE_STORAGE_KEY, normalized);
          return normalized;
        }
      }
      const saved = window.localStorage.getItem(CLOUD_API_BASE_STORAGE_KEY);
      if (saved) {
        const normalized = normalizeCloudApiBase(saved);
        if (normalized) return normalized;
      }
    }
  } catch {
    // ignore storage errors
  }
  const envBase =
    typeof import.meta !== 'undefined' &&
    import.meta.env &&
    typeof import.meta.env.VITE_CLOUD_API_BASE === 'string'
      ? import.meta.env.VITE_CLOUD_API_BASE
      : '';
  return normalizeCloudApiBase(envBase);
}

export function setCloudApiBase(raw: string): string {
  const normalized = normalizeCloudApiBase(raw);
  try {
    if (typeof window !== 'undefined') {
      if (normalized) {
        window.localStorage.setItem(CLOUD_API_BASE_STORAGE_KEY, normalized);
      } else {
        window.localStorage.removeItem(CLOUD_API_BASE_STORAGE_KEY);
      }
    }
  } catch {
    // ignore
  }
  return normalized;
}

export function isCloudSyncConfigured(): boolean {
  return Boolean(getCloudApiBase());
}

function sessionKey(accountId: string): string {
  return `${CLOUD_SESSION_STORAGE_PREFIX}${normalizeAccountId(accountId)}`;
}

export function loadCloudSession(accountId: string): CloudSessionRecord | null {
  const safeId = normalizeAccountId(accountId);
  if (!safeId || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(sessionKey(safeId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CloudSessionRecord>;
    if (!parsed.token || typeof parsed.expiresAt !== 'number') return null;
    if (Date.now() > parsed.expiresAt - 60_000) return null;
    return {
      accountId: safeId,
      token: parsed.token,
      expiresAt: parsed.expiresAt,
      lastSyncedAt: Number(parsed.lastSyncedAt || 0),
      lastRevision: Number(parsed.lastRevision || 0),
      lastChecksum: String(parsed.lastChecksum || ''),
    };
  } catch {
    return null;
  }
}

export function saveCloudSession(record: CloudSessionRecord): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(sessionKey(record.accountId), JSON.stringify(record));
  } catch {
    // ignore
  }
}

export function clearCloudSession(accountId: string): void {
  const safeId = normalizeAccountId(accountId);
  if (!safeId || typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(sessionKey(safeId));
  } catch {
    // ignore
  }
}

async function fetchJsonWithTimeout<T>(
  url: string,
  options: RequestInit = {},
  timeoutMs = 7000
): Promise<{ ok: boolean; status: number; data: T | null; networkError?: boolean }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
    let data: T | null = null;
    try {
      data = (await res.json()) as T;
    } catch {
      data = null;
    }
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: null, networkError: true };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function checkCloudHealth(apiBaseOverride?: string): Promise<CloudHealthResult> {
  const base = apiBaseOverride !== undefined ? normalizeCloudApiBase(apiBaseOverride) : getCloudApiBase();
  if (!base) {
    return { ok: false, latencyMs: 0, error: '尚未填写有效的云端服务器地址' };
  }
  const started = Date.now();
  const res = await fetchJsonWithTimeout<{ ok?: boolean; service?: string }>(
    `${base}/api/health`,
    { method: 'GET' },
    5000
  );
  const latencyMs = Date.now() - started;
  if (res.networkError) {
    return { ok: false, latencyMs, error: '无法连接到服务器（请检查域名解析、HTTPS 证书或安全组 443 端口）' };
  }
  if (!res.ok || !res.data?.ok) {
    return { ok: false, latencyMs, error: `服务器响应异常（HTTP ${res.status}）` };
  }
  return { ok: true, latencyMs, service: res.data.service || 'apex-cloud-vault' };
}

export async function cloudRegisterAccount(
  accountId: string,
  passcode: string,
  parentPin?: string
): Promise<CloudAuthResult> {
  const base = getCloudApiBase();
  const safeId = normalizeAccountId(accountId);
  if (!base) return { ok: false, offline: true, error: '未配置云端服务器' };

  const snapshot = buildAccountSnapshotObject(safeId);
  const res = await fetchJsonWithTimeout<{
    ok?: boolean;
    token?: string;
    expiresAt?: number;
    revision?: number;
    serverUpdatedAt?: number;
    error?: string;
  }>(`${base}/api/auth/register`, {
    method: 'POST',
    body: JSON.stringify({
      accountId: safeId,
      passcode,
      parentPin: parentPin || undefined,
      snapshot,
    }),
  });

  if (res.networkError) {
    return { ok: false, offline: true, error: '云端暂时不可达，已先行保存在本地设备' };
  }
  if (!res.ok || !res.data?.ok || !res.data.token) {
    return {
      ok: false,
      error: res.data?.error || `云端注册失败（HTTP ${res.status}）`,
    };
  }

  saveCloudSession({
    accountId: safeId,
    token: res.data.token,
    expiresAt: res.data.expiresAt || Date.now() + 30 * 24 * 3600 * 1000,
    lastSyncedAt: res.data.serverUpdatedAt || Date.now(),
    lastRevision: res.data.revision || 1,
    lastChecksum: snapshot.checksum,
  });

  return {
    ok: true,
    accountId: safeId,
    revision: res.data.revision || 1,
    serverUpdatedAt: res.data.serverUpdatedAt || Date.now(),
  };
}

export async function cloudLoginAccount(
  accountId: string,
  passcode: string
): Promise<CloudAuthResult> {
  const base = getCloudApiBase();
  const safeId = normalizeAccountId(accountId);
  if (!base) return { ok: false, offline: true, error: '未配置云端服务器' };

  const res = await fetchJsonWithTimeout<{
    ok?: boolean;
    token?: string;
    expiresAt?: number;
    hasSnapshot?: boolean;
    revision?: number;
    serverUpdatedAt?: number;
    code?: string;
    error?: string;
  }>(`${base}/api/auth/login`, {
    method: 'POST',
    body: JSON.stringify({ accountId: safeId, passcode }),
  });

  if (res.networkError) {
    return { ok: false, offline: true, error: '当前无法连接云端服务器，自动切换本地验证' };
  }
  if (!res.ok || !res.data?.ok || !res.data.token) {
    return {
      ok: false,
      code: res.data?.code,
      error: res.data?.error || `云端登录失败（HTTP ${res.status}）`,
    };
  }

  const prev = loadCloudSession(safeId);
  saveCloudSession({
    accountId: safeId,
    token: res.data.token,
    expiresAt: res.data.expiresAt || Date.now() + 30 * 24 * 3600 * 1000,
    lastSyncedAt: prev?.lastSyncedAt || 0,
    lastRevision: res.data.revision || 0,
    lastChecksum: prev?.lastChecksum || '',
  });

  return {
    ok: true,
    accountId: safeId,
    hasSnapshot: Boolean(res.data.hasSnapshot),
    revision: res.data.revision || 0,
    serverUpdatedAt: res.data.serverUpdatedAt || 0,
  };
}

export async function cloudPullAndRestore(
  accountId: string,
  forceOverwrite = false
): Promise<CloudPullResult> {
  const base = getCloudApiBase();
  const safeId = normalizeAccountId(accountId);
  const session = loadCloudSession(safeId);
  if (!base || !session) {
    return { ok: false, restored: false, offline: true };
  }

  const res = await fetchJsonWithTimeout<{
    ok?: boolean;
    hasSnapshot?: boolean;
    revision?: number;
    checksum?: string;
    serverUpdatedAt?: number;
    snapshot?: AccountVaultSnapshot | null;
    error?: string;
  }>(`${base}/api/vault/pull`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${session.token}` },
  });

  if (res.networkError) {
    return { ok: false, restored: false, offline: true, error: '云端连接超时' };
  }
  if (res.status === 401) {
    clearCloudSession(safeId);
    return { ok: false, restored: false, error: '云端登录态已过期，请重新输入密码登录' };
  }
  if (!res.ok || !res.data?.ok) {
    return { ok: false, restored: false, error: res.data?.error || '云端拉取失败' };
  }
  if (!res.data.hasSnapshot || !res.data.snapshot) {
    return { ok: true, restored: false, revision: 0 };
  }

  const localSnap = buildAccountSnapshotObject(safeId);
  const remoteSnap = res.data.snapshot;
  const remoteRev = Number(res.data.revision || 0);

  if (!forceOverwrite) {
    if (localSnap.checksum === remoteSnap.checksum) {
      saveCloudSession({
        ...session,
        lastSyncedAt: Date.now(),
        lastRevision: remoteRev,
        lastChecksum: localSnap.checksum,
      });
      return { ok: true, restored: false, revision: remoteRev };
    }
    // If local already has data and is newer than last synced revision without remote advancing, skip overwrite
    if (localSnap.keyCount >= 2 && session.lastRevision > 0 && remoteRev <= session.lastRevision) {
      return { ok: true, restored: false, revision: remoteRev };
    }
  }

  const importRes = importAccountSnapshot(JSON.stringify(remoteSnap));
  if (!importRes.ok) {
    return { ok: false, restored: false, error: importRes.error || '云端档案校验失败' };
  }

  saveCloudSession({
    ...session,
    lastSyncedAt: Date.now(),
    lastRevision: remoteRev,
    lastChecksum: remoteSnap.checksum,
  });
  void mirrorAccountToIndexedDB(safeId);

  return {
    ok: true,
    restored: true,
    revision: remoteRev,
    restoredKeys: importRes.restoredKeys,
  };
}

export async function cloudPushSnapshot(
  accountId: string,
  force = false
): Promise<CloudPushResult> {
  const base = getCloudApiBase();
  const safeId = normalizeAccountId(accountId);
  const session = loadCloudSession(safeId);
  if (!base || !session) {
    return { ok: false, offline: true };
  }

  const snapshot = buildAccountSnapshotObject(safeId);
  if (snapshot.keyCount === 0) {
    return { ok: true, skipped: true };
  }
  if (!force && session.lastChecksum && session.lastChecksum === snapshot.checksum) {
    return { ok: true, skipped: true, revision: session.lastRevision };
  }

  const res = await fetchJsonWithTimeout<{
    ok?: boolean;
    revision?: number;
    serverUpdatedAt?: number;
    error?: string;
  }>(`${base}/api/vault/push`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${session.token}` },
    body: JSON.stringify({
      snapshot,
      clientUpdatedAt: snapshot.exportedAt,
    }),
  });

  if (res.networkError) {
    return { ok: false, offline: true, error: '网络不可用，已保存在本地，联网后将自动补传' };
  }
  if (res.status === 401) {
    clearCloudSession(safeId);
    return { ok: false, error: '云端登录态已过期，请重新登录以恢复同步' };
  }
  if (!res.ok || !res.data?.ok) {
    return { ok: false, error: res.data?.error || '云端同步失败' };
  }

  saveCloudSession({
    ...session,
    lastSyncedAt: res.data.serverUpdatedAt || Date.now(),
    lastRevision: res.data.revision || session.lastRevision + 1,
    lastChecksum: snapshot.checksum,
  });

  return {
    ok: true,
    revision: res.data.revision,
    serverUpdatedAt: res.data.serverUpdatedAt,
  };
}

export async function cloudChangePassword(
  accountId: string,
  currentPasscode: string,
  newPasscode: string
): Promise<{ ok: boolean; cloudSynced: boolean; error?: string }> {
  const safeId = normalizeAccountId(accountId);
  const base = getCloudApiBase();
  const session = loadCloudSession(safeId);

  if (base && session) {
    const res = await fetchJsonWithTimeout<{ ok?: boolean; error?: string }>(
      `${base}/api/auth/change-password`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.token}` },
        body: JSON.stringify({ currentPasscode, newPasscode }),
      }
    );
    if (!res.networkError && (!res.ok || !res.data?.ok)) {
      return { ok: false, cloudSynced: false, error: res.data?.error || '云端修改密码失败' };
    }
    await registerAccountPasscode(safeId, newPasscode);
    return { ok: true, cloudSynced: !res.networkError };
  }

  await registerAccountPasscode(safeId, newPasscode);
  return { ok: true, cloudSynced: false };
}

export async function cloudParentResetPassword(
  accountId: string,
  parentResetCode: string,
  newPasscode: string
): Promise<{ ok: boolean; cloudSynced: boolean; error?: string }> {
  const safeId = normalizeAccountId(accountId);
  const base = getCloudApiBase();

  if (base) {
    const res = await fetchJsonWithTimeout<{
      ok?: boolean;
      token?: string;
      expiresAt?: number;
      error?: string;
    }>(`${base}/api/auth/parent-reset-password`, {
      method: 'POST',
      body: JSON.stringify({
        accountId: safeId,
        parentResetCode,
        newPasscode,
      }),
    });

    if (!res.networkError) {
      if (!res.ok || !res.data?.ok) {
        return { ok: false, cloudSynced: false, error: res.data?.error || '云端重置密码失败' };
      }
      if (res.data.token) {
        saveCloudSession({
          accountId: safeId,
          token: res.data.token,
          expiresAt: res.data.expiresAt || Date.now() + 30 * 24 * 3600 * 1000,
          lastSyncedAt: 0,
          lastRevision: 0,
          lastChecksum: '',
        });
      }
      await registerAccountPasscode(safeId, newPasscode);
      return { ok: true, cloudSynced: true };
    }
  }

  // Offline / local fallback: verify against default parent PIN (2026)
  if (parentResetCode.trim() !== '2026') {
    return { ok: false, cloudSynced: false, error: '本地家长安全口令不正确（默认 2026）' };
  }
  await registerAccountPasscode(safeId, newPasscode);
  return { ok: true, cloudSynced: false };
}

export function formatSyncTimeLabel(ts: number): string {
  if (!ts) return '尚未同步';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 15) return '刚刚已同步';
  if (diffSec < 60) return `${diffSec} 秒前`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} 分钟前`;
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${d.getMonth() + 1}/${d.getDate()} ${hh}:${mm}`;
}
