// ============================================================================
// APEX CLOUD VAULT — Zero-Dependency Node 22.13+ + SQLite Auth & Save Sync Server
// Designed for Aliyun ECS behind a local reverse proxy
// ============================================================================

import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { keyMatchesAccount, validUsername, validPassword } from './vaultKeys.mjs';
import { promisify } from 'node:util';

const PORT = Number(process.env.PORT || 18787);
const HOST = process.env.HOST || '127.0.0.1';
const DATA_DIR = path.resolve(process.env.DATA_DIR || './data');
const DB_PATH = path.join(DATA_DIR, 'vault.db');
const MAX_BODY_BYTES = 2 * 1024 * 1024;
const SESSION_TTL = 30 * 24 * 3600 * 1000;
const ALLOWED_ORIGINS = new Set((process.env.CORS_ORIGINS ||
  'https://ccgame.zhuamax.com,https://ccgame.bykong.top,https://kongmac.github.io').split(',').map(s => s.trim()));

process.umask(0o077);
fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    account_id TEXT PRIMARY KEY,
    pass_salt TEXT NOT NULL,
    pass_hash TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    last_login_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    digest TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES users(account_id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS sessions_acc ON sessions(account_id);
  CREATE TABLE IF NOT EXISTS vaults (
    account_id TEXT PRIMARY KEY REFERENCES users(account_id) ON DELETE CASCADE,
    revision INTEGER NOT NULL DEFAULT 1,
    checksum TEXT NOT NULL,
    key_count INTEGER NOT NULL DEFAULT 0,
    snapshot_json TEXT NOT NULL,
    client_updated_at INTEGER NOT NULL,
    server_updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS vault_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    account_id TEXT NOT NULL REFERENCES users(account_id) ON DELETE CASCADE,
    revision INTEGER NOT NULL,
    checksum TEXT NOT NULL,
    snapshot_json TEXT NOT NULL,
    saved_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_vault_history_acc ON vault_history(account_id, saved_at DESC);
`);

const stmtGetUser = db.prepare('SELECT * FROM users WHERE account_id = ?');
const stmtInsertUser = db.prepare(`
  INSERT INTO users (account_id, pass_salt, pass_hash, created_at, updated_at, last_login_at)
  VALUES (?, ?, ?, ?, ?, ?)
`);
const stmtUpdateUserLogin = db.prepare('UPDATE users SET last_login_at = ? WHERE account_id = ?');
const stmtUpdateUserPass = db.prepare(
  'UPDATE users SET pass_salt = ?, pass_hash = ?, updated_at = ? WHERE account_id = ?'
);
const stmtGetVault = db.prepare('SELECT * FROM vaults WHERE account_id = ?');
const stmtUpsertVault = db.prepare(`
  INSERT INTO vaults (account_id, revision, checksum, key_count, snapshot_json, client_updated_at, server_updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(account_id) DO UPDATE SET
    revision = excluded.revision,
    checksum = excluded.checksum,
    key_count = excluded.key_count,
    snapshot_json = excluded.snapshot_json,
    client_updated_at = excluded.client_updated_at,
    server_updated_at = excluded.server_updated_at
`);
const stmtInsertHistory = db.prepare(`
  INSERT INTO vault_history (account_id, revision, checksum, snapshot_json, saved_at)
  VALUES (?, ?, ?, ?, ?)
`);
const stmtPruneHistory = db.prepare(`
  DELETE FROM vault_history
  WHERE account_id = ? AND id NOT IN (
    SELECT id FROM vault_history WHERE account_id = ? ORDER BY saved_at DESC LIMIT 10
  )
`);

// ============================================================================
// Only digests of the random session identifiers are persisted.
const derive = promisify(crypto.scrypt);
const digest = value => crypto.createHash('sha256').update(value).digest('hex');
const findSession = db.prepare('SELECT account_id FROM sessions WHERE digest = ? AND expires_at > ?');
const removeSession = db.prepare('DELETE FROM sessions WHERE digest = ?');
const removeOtherSessions = db.prepare('DELETE FROM sessions WHERE account_id = ? AND digest != ?');

function issueSession(accountId) {
  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = Date.now() + SESSION_TTL;
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now());
  db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(digest(token), accountId, expiresAt);
  return { token, expiresAt };
}

function transaction(update) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = update();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

async function hashSecret(secret, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = await derive(secret, salt, 32, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 });
  return { salt, hash: hash.toString('hex') };
}

async function verifySecret(secret, user) {
  const result = await hashSecret(secret, user?.pass_salt);
  return !!user && crypto.timingSafeEqual(Buffer.from(result.hash, 'hex'), Buffer.from(user.pass_hash, 'hex'));
}

// SIMPLE PER-IP RATE LIMITING (AUTH BRUTE-FORCE PROTECTION)
// ============================================================================

const rateBuckets = new Map();
function checkRateLimit(ip, bucketKey, maxHits, windowMs) {
  const now = Date.now();
  const key = `${ip}:${bucketKey}`;
  const entry = rateBuckets.get(key);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxHits) return false;
  entry.count += 1;
  return true;
}

setInterval(() => {
  const now = Date.now();
  for (const [k, v] of rateBuckets.entries()) {
    if (now > v.resetAt) rateBuckets.delete(k);
  }
}, 5 * 60 * 1000).unref();

// ============================================================================
// HTTP HELPERS
// ============================================================================

function getClientIp(req) {
  const client = req.socket.remoteAddress;
  if (process.env.TRUST_PROXY === '1' && req.headers['x-real-ip']) return req.headers['x-real-ip'];
  return client;
}

function setCorsHeaders(req, res) {
  const origin = req.headers.origin;
  if (ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Max-Age', '86400');
}

function sendJson(req, res, statusCode, data) {
  setCorsHeaders(req, res);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Payload too large'), { statusCode: 413 }));
        req.resume();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error();
        resolve(body);
      } catch {
        reject(Object.assign(new Error('Invalid JSON'), { statusCode: 400 }));
      }
    });
    req.on('error', (err) => reject(err));
  });
}

function validSnapshot(snapshot, accountId) {
  if (!snapshot || snapshot.format !== 'apex-account-vault' || snapshot.version !== 1 ||
      snapshot.accountId !== accountId || !snapshot.entries || typeof snapshot.entries !== 'object' ||
      Array.isArray(snapshot.entries) || !Number.isSafeInteger(snapshot.exportedAt)) return false;
  const keys = Object.keys(snapshot.entries).sort();
  if (!keys.length || keys.length !== snapshot.keyCount) return false;
  const parts = ['v1:' + accountId];
  for (const key of keys) {
    if (!keyMatchesAccount(key, accountId) || typeof snapshot.entries[key] !== 'string') return false;
    parts.push(key + '=' + snapshot.entries[key]);
  }
  return digest(parts.join('\n')).slice(0, 16) === snapshot.checksum;
}

function saveVaultSnapshot(accountId, snapshot, clientUpdatedAt) {
  const now = Date.now();
  const existing = stmtGetVault.get(accountId);
  const nextRevision = existing ? Number(existing.revision) + 1 : 1;
  const keyCount = Object.keys(snapshot.entries || {}).length;
  const snapshotJson = JSON.stringify({
    format: snapshot.format, version: snapshot.version, accountId,
    exportedAt: snapshot.exportedAt, keyCount, checksum: snapshot.checksum, entries: snapshot.entries,
  });
  const safeClientTs = Number.isFinite(Number(clientUpdatedAt)) ? Number(clientUpdatedAt) : now;

  if (existing && existing.checksum !== snapshot.checksum) {
    stmtInsertHistory.run(
      accountId,
      existing.revision,
      existing.checksum,
      existing.snapshot_json,
      existing.server_updated_at
    );
    stmtPruneHistory.run(accountId, accountId);
  }

  stmtUpsertVault.run(
    accountId,
    nextRevision,
    snapshot.checksum,
    keyCount,
    snapshotJson,
    safeClientTs,
    now
  );

  return { revision: nextRevision, serverUpdatedAt: now, keyCount };
}

// ============================================================================
// ROUTE HANDLERS
// ============================================================================

async function handleRequest(req, res) {
  const route = req.method + ' ' + new URL(req.url, 'http://localhost').pathname;
  const respond = (status, data) => sendJson(req, res, status, data);
  const fail = (status, error) => respond(status, { ok: false, error });
  if (req.headers.origin && !ALLOWED_ORIGINS.has(req.headers.origin)) return fail(403, '来源不允许');
  if (req.method === 'OPTIONS') {
    setCorsHeaders(req, res);
    res.writeHead(204);
    return res.end();
  }
  if (route === 'GET /api/health') return respond(200, { ok: true, service: 'apex-cloud-vault', version: 2 });
  const register = route === 'POST /api/auth/register';
  const login = route === 'POST /api/auth/login';
  const change = route === 'POST /api/auth/change-password';
  const push = route === 'PUT /api/vault/push';
  const pull = route === 'GET /api/vault/pull';
  const logout = route === 'POST /api/auth/logout';
  if (!(register || login || change || push || pull || logout)) return fail(404, 'Not Found');
  if (register || login || change) {
    if (!checkRateLimit(getClientIp(req), route, register ? 12 : 40, 600000)) {
      return fail(429, '操作过于频繁，请稍后重试');
    }
  }
  if (req.method !== 'GET' && !logout && !/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) {
    return fail(415, '请使用 JSON');
  }

  if (register || login) {
    const body = await readJsonBody(req);
    const accountId = typeof body.accountId === 'string' ? body.accountId.trim().toLowerCase() : '';
    const { passcode, snapshot } = body;
    const fields = register ? ['accountId', 'passcode', 'snapshot'] : ['accountId', 'passcode'];
    if (!validUsername(accountId) || Object.keys(body).some(key => !fields.includes(key))) {
      return fail(400, '请使用有效的游戏用户名和密码');
    }
    if (!validPassword(passcode)) return fail(400, '请输入 8–64 位密码');
    if (register) {
      if (snapshot !== undefined && !validSnapshot(snapshot, accountId)) return fail(400, '初始存档无效');
      const { salt, hash } = await hashSecret(passcode);
      const now = Date.now();
      const created = transaction(() => {
        if (stmtGetUser.get(accountId)) return null;
        stmtInsertUser.run(accountId, salt, hash, now, now, now);
        const key = 'apex_universe_pref_v1_' + accountId;
        const initial = snapshot ?? {
          format: 'apex-account-vault', version: 1, accountId, exportedAt: now, keyCount: 1,
          entries: { [key]: 'tactical' },
          checksum: digest('v1:' + accountId + '\n' + key + '=tactical').slice(0, 16),
        };
        const meta = saveVaultSnapshot(accountId, initial, initial.exportedAt);
        return { ...issueSession(accountId), ...meta };
      });
      if (!created) return fail(409, '用户名已被使用，请登录或换一个名字');
      return respond(201, { ok: true, accountId, ...created });
    }
    const user = stmtGetUser.get(accountId);
    if (!await verifySecret(passcode, user) || stmtGetUser.get(accountId)?.pass_hash !== user.pass_hash) {
      return fail(401, '用户名或密码不正确，请核对或先注册');
    }
    stmtUpdateUserLogin.run(Date.now(), accountId);
    return respond(200, { ok: true, accountId, ...issueSession(accountId) });
  }

  const bearer = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization || '');
  const session = bearer && digest(bearer[1]);
  const accountId = session && findSession.get(session, Date.now())?.account_id;
  if (!accountId) return fail(401, '登录已过期，请重新登录');
  if (logout) {
    removeSession.run(session);
    return respond(200, { ok: true });
  }
  if (change) {
    const { currentPasscode, newPasscode } = await readJsonBody(req);
    if (!validPassword(newPasscode)) return fail(400, '新密码需为 8–64 位');
    const user = stmtGetUser.get(accountId);
    if (!validPassword(currentPasscode) || !await verifySecret(currentPasscode, user)) {
      return fail(403, '当前密码不正确');
    }
    const next = await hashSecret(newPasscode);
    if (!findSession.get(session, Date.now()) || stmtGetUser.get(accountId).pass_hash !== user.pass_hash) {
      return fail(401, '请重新登录');
    }
    transaction(() => {
      stmtUpdateUserPass.run(next.salt, next.hash, Date.now(), accountId);
      removeOtherSessions.run(accountId, session);
    });
    return respond(200, { ok: true });
  }
  if (pull) {
    const vault = stmtGetVault.get(accountId);
    return respond(200, {
      ok: true, accountId, revision: vault?.revision ?? 0,
      snapshot: vault ? JSON.parse(vault.snapshot_json) : null,
      serverUpdatedAt: vault?.server_updated_at ?? 0,
    });
  }
  const { snapshot, baseRevision } = await readJsonBody(req);
  if (!findSession.get(session, Date.now())) return fail(401, '请重新登录');
  if (!validSnapshot(snapshot, accountId)) return fail(400, '存档账号或内容不正确');
  const vault = stmtGetVault.get(accountId);
  if (vault && snapshot.checksum === vault.checksum) {
    return respond(200, { ok: true, revision: vault.revision, serverUpdatedAt: vault.server_updated_at });
  }
  if (baseRevision !== (vault?.revision ?? 0)) {
    return fail(409, '其他设备有更新，请从家长终端拉取最新存档');
  }
  const saved = transaction(() => saveVaultSnapshot(accountId, snapshot, snapshot.exportedAt));
  return respond(200, { ok: true, ...saved });
}

const server = http.createServer((req, res) => {
  handleRequest(req, res).catch((err) => {
    const statusCode = err && typeof err.statusCode === 'number' ? err.statusCode : 500;
    const message = statusCode < 500 ? err.message : '服务器内部错误';
    if (!res.headersSent) {
      sendJson(req, res, statusCode, { ok: false, error: message });
    }
  });
});

server.listen(PORT, HOST, () => {
  console.log(`[apex-cloud-vault] listening on http://${HOST}:${server.address().port} (db: ${DB_PATH})`);
});
