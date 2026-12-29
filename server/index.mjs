// ============================================================================
// APEX CLOUD VAULT — Zero-Dependency Node 22 + SQLite Auth & Save Sync Server
// Designed for Aliyun ECS (Docker + Caddy auto-HTTPS) & WeChat Mini-Program
// ============================================================================

import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '0.0.0.0';
const DATA_DIR = path.resolve(process.env.DATA_DIR || './data');
const DB_PATH = path.join(DATA_DIR, 'vault.db');
const SECRET_PATH = path.join(DATA_DIR, '.jwt_secret');
const MAX_BODY_BYTES = 2 * 1024 * 1024; // 2 MB max snapshot
const TOKEN_TTL_SECONDS = 30 * 24 * 3600; // 30 days
const PARENT_RESET_CODE = (process.env.PARENT_RESET_CODE || '').trim();

const DEFAULT_CORS_ORIGINS = [
  'https://kongmac.github.io',
  'http://localhost:5173',
  'http://localhost:4173',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:4173',
];

const EXTRA_CORS_ORIGINS = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const ALLOWED_ORIGINS = new Set([...DEFAULT_CORS_ORIGINS, ...EXTRA_CORS_ORIGINS]);

// Ensure persistent data directory exists
fs.mkdirSync(DATA_DIR, { recursive: true });

// Load or auto-generate persistent 256-bit JWT HMAC secret
function loadJwtSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16) {
    return process.env.JWT_SECRET.trim();
  }
  if (fs.existsSync(SECRET_PATH)) {
    const existing = fs.readFileSync(SECRET_PATH, 'utf8').trim();
    if (existing.length >= 16) return existing;
  }
  const generated = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(SECRET_PATH, generated, { mode: 0o600 });
  return generated;
}

const JWT_SECRET = loadJwtSecret();

// ============================================================================
// SQLITE DATABASE (WAL MODE + REVISION HISTORY FOR DISASTER RECOVERY)
// ============================================================================

const db = new DatabaseSync(DB_PATH);
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    account_id TEXT PRIMARY KEY,
    pass_salt TEXT NOT NULL,
    pass_hash TEXT NOT NULL,
    parent_pin_salt TEXT,
    parent_pin_hash TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    last_login_at INTEGER NOT NULL
  );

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
  INSERT INTO users (account_id, pass_salt, pass_hash, parent_pin_salt, parent_pin_hash, created_at, updated_at, last_login_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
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
// CRYPTO HELPERS (SCRYPT PASSWORD HASHING + HS256 JWT)
// ============================================================================

function normalizeAccountId(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase();
}

function isValidAccountId(accountId) {
  return /^[a-z0-9_\u4e00-\u9fa5-]{1,24}$/i.test(accountId);
}

function hashSecret(secret, saltHex) {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, salt, 32).toString('hex');
  return { salt, hash: derived };
}

function verifySecret(secret, saltHex, expectedHex) {
  if (!secret || !saltHex || !expectedHex) return false;
  const derived = crypto.scryptSync(secret, saltHex, 32);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function base64UrlEncode(input) {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlDecode(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  return Buffer.from(padded, 'base64').toString('utf8');
}

function signJwt(payload) {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const body = base64UrlEncode(
    JSON.stringify({
      ...payload,
      iat: now,
      exp: now + TOKEN_TTL_SECONDS,
    })
  );
  const sig = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${header}.${body}`)
    .digest();
  return `${header}.${body}.${base64UrlEncode(sig)}`;
}

function verifyJwt(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sigB64] = parts;
  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest()
  );
  const a = Buffer.from(sigB64);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(base64UrlDecode(body));
    const now = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || payload.exp < now) return null;
    if (typeof payload.sub !== 'string' || !payload.sub) return null;
    return payload;
  } catch {
    return null;
  }
}

// ============================================================================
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
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function setCorsHeaders(req, res) {
  const origin = req.headers.origin;
  if (origin && (ALLOWED_ORIGINS.has(origin) || process.env.CORS_ALLOW_ALL === 'true')) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  } else if (!origin) {
    res.setHeader('Access-Control-Allow-Origin', '*');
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
        req.destroy();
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
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(Object.assign(new Error('Invalid JSON'), { statusCode: 400 }));
      }
    });
    req.on('error', (err) => reject(err));
  });
}

function getAuthAccount(req) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const payload = verifyJwt(authHeader.slice(7).trim());
  return payload ? payload.sub : null;
}

function validateSnapshotObject(snapshot, expectedAccountId) {
  if (!snapshot || typeof snapshot !== 'object') {
    return '缺少有效的档案快照对象';
  }
  if (snapshot.format !== 'apex-account-vault' || snapshot.version !== 1) {
    return '不支持的档案格式版本';
  }
  const snapAcc = normalizeAccountId(snapshot.accountId);
  if (snapAcc !== expectedAccountId) {
    return '档案账号与当前登录账号不匹配';
  }
  if (typeof snapshot.checksum !== 'string' || snapshot.checksum.length < 16) {
    return '档案缺少有效校验码';
  }
  if (!snapshot.entries || typeof snapshot.entries !== 'object') {
    return '档案缺少键值条目';
  }
  return null;
}

function saveVaultSnapshot(accountId, snapshot, clientUpdatedAt) {
  const now = Date.now();
  const existing = stmtGetVault.get(accountId);
  const nextRevision = existing ? Number(existing.revision) + 1 : 1;
  const keyCount = Object.keys(snapshot.entries || {}).length;
  const snapshotJson = JSON.stringify(snapshot);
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
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname.replace(/\/+$/, '') || '/';
  const method = req.method || 'GET';

  if (method === 'OPTIONS') {
    setCorsHeaders(req, res);
    res.writeHead(204);
    res.end();
    return;
  }

  // 1. Health check
  if (method === 'GET' && pathname === '/api/health') {
    return sendJson(req, res, 200, {
      ok: true,
      service: 'apex-cloud-vault',
      version: 1,
      db: 'sqlite',
      serverTime: Date.now(),
    });
  }

  // 2. Register
  if (method === 'POST' && pathname === '/api/auth/register') {
    const ip = getClientIp(req);
    if (!checkRateLimit(ip, 'register', 20, 10 * 60 * 1000)) {
      return sendJson(req, res, 429, { ok: false, error: '操作过于频繁，请稍后再试' });
    }
    const body = await readJsonBody(req);
    const accountId = normalizeAccountId(body.accountId);
    const passcode = String(body.passcode || '').trim();
    const parentPin = String(body.parentPin || '').trim();

    if (!isValidAccountId(accountId)) {
      return sendJson(req, res, 400, { ok: false, error: '账号名需为 1–24 位字母、数字、中文或下划线' });
    }
    if (passcode.length < 4 || passcode.length > 32) {
      return sendJson(req, res, 400, { ok: false, error: '密码长度需在 4–32 位之间' });
    }

    const existing = stmtGetUser.get(accountId);
    if (existing) {
      return sendJson(req, res, 409, { ok: false, error: '该账号已在云端注册，请直接登录或换一个代号' });
    }

    const now = Date.now();
    const passRecord = hashSecret(passcode);
    const pinRecord = parentPin.length >= 4 ? hashSecret(parentPin) : { salt: null, hash: null };
    stmtInsertUser.run(
      accountId,
      passRecord.salt,
      passRecord.hash,
      pinRecord.salt,
      pinRecord.hash,
      now,
      now,
      now
    );

    let vaultMeta = { revision: 0, serverUpdatedAt: now, keyCount: 0 };
    if (body.snapshot) {
      const snapErr = validateSnapshotObject(body.snapshot, accountId);
      if (!snapErr) {
        vaultMeta = saveVaultSnapshot(accountId, body.snapshot, body.snapshot.exportedAt || now);
      }
    }

    const token = signJwt({ sub: accountId });
    return sendJson(req, res, 201, {
      ok: true,
      accountId,
      token,
      expiresAt: now + TOKEN_TTL_SECONDS * 1000,
      revision: vaultMeta.revision,
      serverUpdatedAt: vaultMeta.serverUpdatedAt,
    });
  }

  // 3. Login
  if (method === 'POST' && pathname === '/api/auth/login') {
    const ip = getClientIp(req);
    if (!checkRateLimit(ip, 'login', 40, 10 * 60 * 1000)) {
      return sendJson(req, res, 429, { ok: false, error: '登录尝试次数过多，请 10 分钟后再试' });
    }
    const body = await readJsonBody(req);
    const accountId = normalizeAccountId(body.accountId);
    const passcode = String(body.passcode || '').trim();

    if (!accountId || !passcode) {
      return sendJson(req, res, 400, { ok: false, error: '请输入账号和密码' });
    }

    const user = stmtGetUser.get(accountId);
    if (!user) {
      return sendJson(req, res, 404, { ok: false, code: 'ACCOUNT_NOT_FOUND', error: '云端未找到该账号，请先注册或核对账号名' });
    }

    if (!verifySecret(passcode, user.pass_salt, user.pass_hash)) {
      return sendJson(req, res, 401, { ok: false, code: 'WRONG_PASSCODE', error: '云端密码不正确，请重试或由家长重置' });
    }

    const now = Date.now();
    stmtUpdateUserLogin.run(now, accountId);
    const vault = stmtGetVault.get(accountId);
    const token = signJwt({ sub: accountId });

    return sendJson(req, res, 200, {
      ok: true,
      accountId,
      token,
      expiresAt: now + TOKEN_TTL_SECONDS * 1000,
      hasSnapshot: Boolean(vault),
      revision: vault ? Number(vault.revision) : 0,
      serverUpdatedAt: vault ? Number(vault.server_updated_at) : 0,
      snapshotKeyCount: vault ? Number(vault.key_count) : 0,
    });
  }

  // 4. Change password (authenticated)
  if (method === 'POST' && pathname === '/api/auth/change-password') {
    const accountId = getAuthAccount(req);
    if (!accountId) {
      return sendJson(req, res, 401, { ok: false, error: '登录状态已过期，请重新登录' });
    }
    const body = await readJsonBody(req);
    const currentPasscode = String(body.currentPasscode || '').trim();
    const newPasscode = String(body.newPasscode || '').trim();

    if (newPasscode.length < 4 || newPasscode.length > 32) {
      return sendJson(req, res, 400, { ok: false, error: '新密码长度需在 4–32 位之间' });
    }

    const user = stmtGetUser.get(accountId);
    if (!user || !verifySecret(currentPasscode, user.pass_salt, user.pass_hash)) {
      return sendJson(req, res, 401, { ok: false, error: '当前密码验证失败' });
    }

    const nextPass = hashSecret(newPasscode);
    stmtUpdateUserPass.run(nextPass.salt, nextPass.hash, Date.now(), accountId);
    return sendJson(req, res, 200, { ok: true, accountId });
  }

  // 5. Parent reset password (uses server PARENT_RESET_CODE or account's parentPin)
  if (method === 'POST' && pathname === '/api/auth/parent-reset-password') {
    const ip = getClientIp(req);
    if (!checkRateLimit(ip, 'reset', 15, 10 * 60 * 1000)) {
      return sendJson(req, res, 429, { ok: false, error: '重置请求过于频繁，请稍后再试' });
    }
    const body = await readJsonBody(req);
    const accountId = normalizeAccountId(body.accountId);
    const resetCode = String(body.parentResetCode || '').trim();
    const newPasscode = String(body.newPasscode || '').trim();

    if (!accountId || !resetCode) {
      return sendJson(req, res, 400, { ok: false, error: '请输入账号和家长重置口令' });
    }
    if (newPasscode.length < 4 || newPasscode.length > 32) {
      return sendJson(req, res, 400, { ok: false, error: '新密码长度需在 4–32 位之间' });
    }

    const user = stmtGetUser.get(accountId);
    if (!user) {
      return sendJson(req, res, 404, { ok: false, error: '云端未找到该账号' });
    }

    const matchesServerCode =
      PARENT_RESET_CODE.length >= 4 &&
      resetCode.length === PARENT_RESET_CODE.length &&
      crypto.timingSafeEqual(Buffer.from(resetCode), Buffer.from(PARENT_RESET_CODE));
    const matchesUserPin =
      user.parent_pin_salt &&
      user.parent_pin_hash &&
      verifySecret(resetCode, user.parent_pin_salt, user.parent_pin_hash);

    if (!matchesServerCode && !matchesUserPin) {
      return sendJson(req, res, 403, { ok: false, error: '家长重置口令不正确' });
    }

    const nextPass = hashSecret(newPasscode);
    stmtUpdateUserPass.run(nextPass.salt, nextPass.hash, Date.now(), accountId);
    const token = signJwt({ sub: accountId });
    return sendJson(req, res, 200, {
      ok: true,
      accountId,
      token,
      expiresAt: Date.now() + TOKEN_TTL_SECONDS * 1000,
    });
  }

  // 6. Pull latest cloud vault snapshot
  if (method === 'GET' && pathname === '/api/vault/pull') {
    const accountId = getAuthAccount(req);
    if (!accountId) {
      return sendJson(req, res, 401, { ok: false, error: '登录状态已过期，请重新登录' });
    }
    const vault = stmtGetVault.get(accountId);
    if (!vault) {
      return sendJson(req, res, 200, {
        ok: true,
        accountId,
        hasSnapshot: false,
        revision: 0,
        snapshot: null,
      });
    }

    return sendJson(req, res, 200, {
      ok: true,
      accountId,
      hasSnapshot: true,
      revision: Number(vault.revision),
      checksum: vault.checksum,
      keyCount: Number(vault.key_count),
      clientUpdatedAt: Number(vault.client_updated_at),
      serverUpdatedAt: Number(vault.server_updated_at),
      snapshot: JSON.parse(vault.snapshot_json),
    });
  }

  // 7. Push latest vault snapshot to cloud
  if (method === 'PUT' && pathname === '/api/vault/push') {
    const accountId = getAuthAccount(req);
    if (!accountId) {
      return sendJson(req, res, 401, { ok: false, error: '登录状态已过期，请重新登录' });
    }
    const body = await readJsonBody(req);
    const snapshot = body.snapshot;
    const snapErr = validateSnapshotObject(snapshot, accountId);
    if (snapErr) {
      return sendJson(req, res, 400, { ok: false, error: snapErr });
    }

    const saved = saveVaultSnapshot(accountId, snapshot, body.clientUpdatedAt || snapshot.exportedAt);
    return sendJson(req, res, 200, {
      ok: true,
      accountId,
      revision: saved.revision,
      serverUpdatedAt: saved.serverUpdatedAt,
      keyCount: saved.keyCount,
      checksum: snapshot.checksum,
    });
  }

  return sendJson(req, res, 404, { ok: false, error: 'Not Found' });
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
  console.log(`[apex-cloud-vault] listening on http://${HOST}:${PORT} (db: ${DB_PATH})`);
});
