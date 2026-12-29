// ============================================================================
// ACCOUNT VAULT: SALTED SHA-256 AUTH + INDEXEDDB RECOVERY + CROSS-DEVICE SYNC
// - Salted SHA-256 passcode verification (WebCrypto + RFC-6234 pure-JS fallback
//   so HTTP LAN / WeChat WebView / headless Node never break)
// - Collects ALL 25+ per-account storage keys across `delta_lexicon_*`, `apex_*`,
//   `starlight_*`, and `global_*` namespaces
// - Automatic IndexedDB disaster-recovery mirror (`apex_lexicon_vault_db`)
// - Versioned checksummed JSON & compact `APEX-SYNC-v1:<base64>` sync codes
// ============================================================================

export const ACCOUNT_AUTH_STORAGE_PREFIX = 'apex_account_auth_v1_';
export const ACCOUNT_VAULT_DB_NAME = 'apex_lexicon_vault_db';
export const ACCOUNT_VAULT_STORE_NAME = 'account_snapshots';
export const ACCOUNT_SYNC_CODE_PREFIX = 'APEX-SYNC-v1:';

export const KNOWN_ACCOUNT_STORAGE_PREFIXES: readonly string[] = [
  'delta_lexicon_save_v1_',
  'delta_lexicon_k12_v1_',
  'delta_lexicon_region_v1_',
  'delta_lexicon_eco_v1_',
  'delta_lexicon_cosmetics_v1_',
  'delta_lexicon_env_v1_',
  'delta_lexicon_billing_v1_',
  'delta_lexicon_tournament_v1_',
  'delta_lexicon_ls_progress_v1_',
  'apex_grammar_mastery_v1_',
  'apex_unit_mission_draft_v1_',
  'apex_unit_mission_records_v1_',
  'apex_tactical_gacha_v1_',
  'apex_warehouse_v1_',
  'apex_antimem_v1_',
  'apex_transfer_v1_',
  'apex_sentence_notebook_v1_',
  'apex_listening_stats_v1_',
  'apex_universe_pref_v1_',
  'apex_edition_pref_v1_',
  'apex_global_prefs_v1_',
  'apex_global_billing_v1_',
  'apex_global_progress_v1_',
  'apex_loadout_v1_',
  'apex_tech_unlocks_v22_',
  'apex_gem_vault_v22_',
  'apex_deep_mastery_v23_',
  'apex_anticheat_v24_',
  ACCOUNT_AUTH_STORAGE_PREFIX,
  'starlight_atelier_v1_',
  'global_',
];

const ALLOWED_NAMESPACE_PREFIXES: readonly string[] = [
  'delta_lexicon_',
  'apex_',
  'starlight_',
  'global_',
];

const GLOBAL_NON_ACCOUNT_KEYS = new Set<string>([
  'delta_lexicon_active_account_v1',
  'apex_unit_mission_time_min_v1',
  'apex_global_streak_reminder_v1',
  'apex_cloud_api_base_v1',
]);

interface PersistedPasscodeRecord {
  v: 1;
  accountId: string;
  salt: string;
  hash: string;
  updatedAt: number;
}

export interface AccountVaultSnapshot {
  format: 'apex-account-vault';
  version: 1;
  accountId: string;
  exportedAt: number;
  keyCount: number;
  checksum: string;
  entries: Record<string, string>;
}

interface CompactSyncWirePayload {
  v: 1;
  a: string;
  t: number;
  c: string;
  e: Record<string, string>;
}

interface IndexedDbVaultRecord {
  accountId: string;
  version: 1;
  savedAt: number;
  checksum: string;
  entries: Record<string, string>;
}

export interface VerifyPasscodeResult {
  ok: boolean;
  reason?: 'wrong_passcode' | 'no_passcode';
}

export interface ImportAccountSnapshotResult {
  ok: boolean;
  accountId?: string;
  restoredKeys?: number;
  error?: string;
}

// ============================================================================
// SAFE STORAGE & ENVIRONMENT HELPERS
// ============================================================================

function normalizeAccountId(accountId: string): string {
  return (accountId || '').trim().toLowerCase();
}

function authKeyForAccount(accountId: string): string {
  return `${ACCOUNT_AUTH_STORAGE_PREFIX}${normalizeAccountId(accountId)}`;
}

function getLocalStorageSafe(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
      return (globalThis as { localStorage?: Storage }).localStorage ?? null;
    }
  } catch {
    return null;
  }
  return null;
}

function getIndexedDBSafe(): IDBFactory | null {
  try {
    if (typeof window !== 'undefined' && window.indexedDB) return window.indexedDB;
    if (typeof globalThis !== 'undefined' && 'indexedDB' in globalThis) {
      return (globalThis as { indexedDB?: IDBFactory }).indexedDB ?? null;
    }
  } catch {
    return null;
  }
  return null;
}

function isAllowedAppStorageKey(key: string): boolean {
  if (!key || GLOBAL_NON_ACCOUNT_KEYS.has(key)) return false;
  if (key.startsWith('apex_cloud_session_v1_')) return false;
  return ALLOWED_NAMESPACE_PREFIXES.some((prefix) => key.startsWith(prefix));
}

function keyMatchesAccount(key: string, safeAccountId: string): boolean {
  if (!safeAccountId || !isAllowedAppStorageKey(key)) return false;
  const keyLower = key.toLowerCase();

  for (const prefix of KNOWN_ACCOUNT_STORAGE_PREFIXES) {
    if (!keyLower.startsWith(prefix)) continue;
    const remainder = keyLower.slice(prefix.length);
    if (
      remainder === safeAccountId ||
      remainder.startsWith(`${safeAccountId}_`) ||
      remainder.startsWith(`${safeAccountId}:`)
    ) {
      return true;
    }
  }

  // Catch any future per-account key inside the 4 app namespaces (e.g. `apex_future_v1_<acc>`)
  if (
    keyLower.endsWith(`_${safeAccountId}`) ||
    keyLower.includes(`_v1_${safeAccountId}_`) ||
    keyLower.includes(`_v2_${safeAccountId}_`)
  ) {
    return true;
  }

  return false;
}

// ============================================================================
// RFC-6234 PURE-JS SHA-256 + WEBCRYPTO SHA-256 (IDENTICAL DIGESTS EVERYWHERE)
// ============================================================================

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function utf8Encode(input: string): Uint8Array {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(input);
  }
  const encoded = unescape(encodeURIComponent(input));
  const bytes = new Uint8Array(encoded.length);
  for (let i = 0; i < encoded.length; i += 1) {
    bytes[i] = encoded.charCodeAt(i);
  }
  return bytes;
}

function utf8Decode(bytes: Uint8Array): string {
  if (typeof TextDecoder !== 'undefined') {
    return new TextDecoder().decode(bytes);
  }
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return decodeURIComponent(escape(bin));
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function sha256PureJsHex(input: string): string {
  const bytes = utf8Encode(input);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  view.setUint32(paddedLen - 8, highBits, false);
  view.setUint32(paddedLen - 4, lowBits, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];
      const s0 = ((w15 >>> 7) | (w15 << 25)) ^ ((w15 >>> 18) | (w15 << 14)) ^ (w15 >>> 3);
      const s1 = ((w2 >>> 17) | (w2 << 15)) ^ ((w2 >>> 19) | (w2 << 13)) ^ (w2 >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  outView.setUint32(20, h5, false);
  outView.setUint32(24, h6, false);
  outView.setUint32(28, h7, false);
  return bytesToHex(out);
}

async function sha256Hex(input: string): Promise<string> {
  try {
    const subtle = typeof crypto !== 'undefined' ? crypto.subtle : undefined;
    if (subtle && typeof subtle.digest === 'function') {
      const encoded = utf8Encode(input);
      const buffer = encoded.buffer.slice(
        encoded.byteOffset,
        encoded.byteOffset + encoded.byteLength
      ) as ArrayBuffer;
      const digest = await subtle.digest('SHA-256', buffer);
      return bytesToHex(new Uint8Array(digest));
    }
  } catch {
    // Fall back seamlessly to pure-JS SHA-256 in insecure HTTP / restricted WebViews
  }
  return sha256PureJsHex(input);
}

function generateSaltHex(byteLen = 16): string {
  const bytes = new Uint8Array(byteLen);
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      crypto.getRandomValues(bytes);
      return bytesToHex(bytes);
    }
  } catch {
    // Fallback below
  }
  for (let i = 0; i < byteLen; i += 1) {
    bytes[i] = Math.floor(Math.random() * 256);
  }
  return bytesToHex(bytes);
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function computeCanonicalEntriesChecksum(
  accountId: string,
  entries: Record<string, string>
): string {
  const safeId = normalizeAccountId(accountId);
  const sortedKeys = Object.keys(entries).sort();
  const parts: string[] = [`v1:${safeId}`];
  for (const k of sortedKeys) {
    parts.push(`${k}=${entries[k]}`);
  }
  return sha256PureJsHex(parts.join('\n')).slice(0, 16);
}

// ============================================================================
// UNICODE-SAFE BASE64 ENCODE / DECODE (BROWSER + PURE-JS RFC-4648 FALLBACK)
// ============================================================================

const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function encodeBytesPureBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const has1 = i + 1 < bytes.length;
    const has2 = i + 2 < bytes.length;
    const b1 = has1 ? bytes[i + 1] : 0;
    const b2 = has2 ? bytes[i + 2] : 0;
    const triple = (b0 << 16) | (b1 << 8) | b2;
    out += BASE64_ALPHABET[(triple >>> 18) & 63];
    out += BASE64_ALPHABET[(triple >>> 12) & 63];
    out += has1 ? BASE64_ALPHABET[(triple >>> 6) & 63] : '=';
    out += has2 ? BASE64_ALPHABET[triple & 63] : '=';
  }
  return out;
}

function decodeBytesPureBase64(clean: string): Uint8Array {
  if (clean.length % 4 !== 0) {
    throw new Error('Invalid base64 length');
  }
  const out: number[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    const c0 = BASE64_ALPHABET.indexOf(clean[i]);
    const c1 = BASE64_ALPHABET.indexOf(clean[i + 1]);
    const c2 = clean[i + 2] === '=' ? -2 : BASE64_ALPHABET.indexOf(clean[i + 2]);
    const c3 = clean[i + 3] === '=' ? -2 : BASE64_ALPHABET.indexOf(clean[i + 3]);
    if (c0 < 0 || c1 < 0 || c2 === -1 || c3 === -1) {
      throw new Error('Invalid base64 character');
    }
    out.push((c0 << 2) | (c1 >>> 4));
    if (c2 >= 0) out.push(((c1 & 15) << 4) | (c2 >>> 2));
    if (c3 >= 0) out.push(((c2 & 3) << 6) | c3);
  }
  return new Uint8Array(out);
}

function encodeUtf8Base64(text: string): string {
  const bytes = utf8Encode(text);
  if (typeof btoa === 'function') {
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const slice = bytes.subarray(i, Math.min(bytes.length, i + chunkSize));
      let chunk = '';
      for (let j = 0; j < slice.length; j += 1) {
        chunk += String.fromCharCode(slice[j]);
      }
      binary += chunk;
    }
    return btoa(binary);
  }
  return encodeBytesPureBase64(bytes);
}

function decodeUtf8Base64(base64: string): string {
  const clean = base64.replace(/\s+/g, '');
  if (typeof atob === 'function') {
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return utf8Decode(bytes);
  }
  return utf8Decode(decodeBytesPureBase64(clean));
}

// ============================================================================
// 1. SALTED SHA-256 PASSCODE AUTHENTICATION
// ============================================================================

function loadPasscodeRecord(accountId: string): PersistedPasscodeRecord | null {
  const safeId = normalizeAccountId(accountId);
  if (!safeId) return null;
  try {
    const ls = getLocalStorageSafe();
    if (!ls) return null;
    const raw = ls.getItem(authKeyForAccount(safeId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedPasscodeRecord> | null;
    if (
      !parsed ||
      parsed.v !== 1 ||
      typeof parsed.salt !== 'string' ||
      !parsed.salt ||
      typeof parsed.hash !== 'string' ||
      parsed.hash.length !== 64
    ) {
      return null;
    }
    return {
      v: 1,
      accountId: safeId,
      salt: parsed.salt,
      hash: parsed.hash,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : 0,
    };
  } catch {
    return null;
  }
}

/**
 * Registers or updates a salted SHA-256 passcode for `accountId` (never stores plaintext!)
 * and mirrors the account snapshot to IndexedDB as disaster recovery.
 */
export async function registerAccountPasscode(
  accountId: string,
  passcode: string
): Promise<void> {
  const safeId = normalizeAccountId(accountId);
  const cleanPass = (passcode || '').trim();
  if (!safeId || !cleanPass) {
    throw new Error('账号名与口令均不能为空');
  }
  const salt = generateSaltHex(16);
  const hash = await sha256Hex(`apex-vault-v1:${safeId}:${salt}:${cleanPass}`);
  const record: PersistedPasscodeRecord = {
    v: 1,
    accountId: safeId,
    salt,
    hash,
    updatedAt: Date.now(),
  };
  const ls = getLocalStorageSafe();
  if (ls) {
    try {
      ls.setItem(authKeyForAccount(safeId), JSON.stringify(record));
    } catch {
      // Ignore quota restriction cleanly
    }
  }
  await mirrorAccountToIndexedDB(safeId);
}

/**
 * Returns true if `accountId` has a registered salted SHA-256 passcode in local storage.
 */
export function hasAccountPasscode(accountId: string): boolean {
  return loadPasscodeRecord(accountId) !== null;
}

/**
 * Verifies a user-supplied passcode against the stored salted SHA-256 digest.
 */
export async function verifyAccountPasscode(
  accountId: string,
  passcode: string
): Promise<VerifyPasscodeResult> {
  const safeId = normalizeAccountId(accountId);
  const record = loadPasscodeRecord(safeId);
  if (!record) {
    return { ok: false, reason: 'no_passcode' };
  }
  const cleanPass = (passcode || '').trim();
  if (!cleanPass) {
    return { ok: false, reason: 'wrong_passcode' };
  }
  const candidateHash = await sha256Hex(`apex-vault-v1:${safeId}:${record.salt}:${cleanPass}`);
  if (timingSafeEqualHex(candidateHash, record.hash)) {
    return { ok: true };
  }
  return { ok: false, reason: 'wrong_passcode' };
}

// ============================================================================
// 2. COMPLETE PER-ACCOUNT STORAGE COLLECTOR (ALL 25+ KEYS)
// ============================================================================

/**
 * Collects every localStorage key belonging to `accountId` across all namespaces
 * (`delta_lexicon_*`, `apex_*`, `starlight_*`, `global_*`), sorted deterministically.
 */
export function listAllAccountStorageEntries(accountId: string): Record<string, string> {
  const safeId = normalizeAccountId(accountId);
  const entries: Record<string, string> = {};
  if (!safeId) return entries;

  const ls = getLocalStorageSafe();
  if (!ls) return entries;

  try {
    const matchedKeys: string[] = [];
    for (let i = 0; i < ls.length; i += 1) {
      const key = ls.key(i);
      if (key && keyMatchesAccount(key, safeId)) {
        matchedKeys.push(key);
      }
    }
    // Also probe exact known prefix keys directly (defends against custom Storage mocks without .key())
    for (const prefix of KNOWN_ACCOUNT_STORAGE_PREFIXES) {
      const directKey = `${prefix}${safeId}`;
      if (!matchedKeys.includes(directKey) && ls.getItem(directKey) !== null) {
        matchedKeys.push(directKey);
      }
    }

    matchedKeys.sort();
    for (const key of matchedKeys) {
      const val = ls.getItem(key);
      if (typeof val === 'string') {
        entries[key] = val;
      }
    }
  } catch {
    return entries;
  }

  return entries;
}

// ============================================================================
// 3. INDEXEDDB DISASTER-RECOVERY MIRROR (`apex_lexicon_vault_db`)
// ============================================================================

function openVaultDatabase(): Promise<IDBDatabase | null> {
  const idb = getIndexedDBSafe();
  if (!idb) return Promise.resolve(null);

  return new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = idb.open(ACCOUNT_VAULT_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(ACCOUNT_VAULT_STORE_NAME)) {
          db.createObjectStore(ACCOUNT_VAULT_STORE_NAME, { keyPath: 'accountId' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/**
 * Mirrors all storage entries for `accountId` into IndexedDB (`apex_lexicon_vault_db`)
 * to protect against Safari ITP or accidental localStorage clearing.
 */
export async function mirrorAccountToIndexedDB(accountId: string): Promise<boolean> {
  const safeId = normalizeAccountId(accountId);
  if (!safeId) return false;
  const entries = listAllAccountStorageEntries(safeId);
  if (Object.keys(entries).length === 0) return false;

  const db = await openVaultDatabase();
  if (!db) return false;

  const record: IndexedDbVaultRecord = {
    accountId: safeId,
    version: 1,
    savedAt: Date.now(),
    checksum: computeCanonicalEntriesChecksum(safeId, entries),
    entries,
  };

  return new Promise<boolean>((resolve) => {
    try {
      const tx = db.transaction(ACCOUNT_VAULT_STORE_NAME, 'readwrite');
      const store = tx.objectStore(ACCOUNT_VAULT_STORE_NAME);
      store.put(record);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
      tx.onabort = () => {
        db.close();
        resolve(false);
      };
    } catch {
      try {
        db.close();
      } catch {
        // ignore
      }
      resolve(false);
    }
  });
}

/**
 * Restores `accountId` entries from IndexedDB if primary localStorage save is missing
 * (or backfills missing companion keys), verifying integrity checksum first.
 */
export async function restoreAccountFromIndexedDBIfMissing(accountId: string): Promise<boolean> {
  const safeId = normalizeAccountId(accountId);
  if (!safeId) return false;
  const ls = getLocalStorageSafe();
  if (!ls) return false;

  const primaryKey = `delta_lexicon_save_v1_${safeId}`;
  const hasPrimary = ls.getItem(primaryKey) !== null;
  const existingKeys = Object.keys(listAllAccountStorageEntries(safeId));
  if (hasPrimary && existingKeys.length >= 2) {
    return false;
  }

  const db = await openVaultDatabase();
  if (!db) return false;

  const record = await new Promise<IndexedDbVaultRecord | null>((resolve) => {
    try {
      const tx = db.transaction(ACCOUNT_VAULT_STORE_NAME, 'readonly');
      const store = tx.objectStore(ACCOUNT_VAULT_STORE_NAME);
      const req = store.get(safeId);
      req.onsuccess = () => {
        db.close();
        resolve((req.result as IndexedDbVaultRecord | undefined) ?? null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      try {
        db.close();
      } catch {
        // ignore
      }
      resolve(null);
    }
  });

  if (!record || !record.entries || typeof record.entries !== 'object') {
    return false;
  }

  const expectedChecksum = computeCanonicalEntriesChecksum(safeId, record.entries);
  if (record.checksum !== expectedChecksum) {
    return false;
  }

  let restored = 0;
  for (const [k, v] of Object.entries(record.entries)) {
    if (!isAllowedAppStorageKey(k) || typeof v !== 'string') continue;
    if (ls.getItem(k) === null) {
      try {
        ls.setItem(k, v);
        restored += 1;
      } catch {
        // Ignore quota error
      }
    }
  }

  return restored > 0;
}

// ============================================================================
// 4. CHECKSUMMED JSON & `APEX-SYNC-v1:<base64>` EXPORT / IMPORT
// ============================================================================

export function buildAccountSnapshotObject(accountId: string): AccountVaultSnapshot {
  const safeId = normalizeAccountId(accountId) || 'default';
  const entries = listAllAccountStorageEntries(safeId);
  const checksum = computeCanonicalEntriesChecksum(safeId, entries);
  return {
    format: 'apex-account-vault',
    version: 1,
    accountId: safeId,
    exportedAt: Date.now(),
    keyCount: Object.keys(entries).length,
    checksum,
    entries,
  };
}

/**
 * Exports a versioned, SHA-256 checksummed JSON snapshot containing ALL per-account keys.
 */
export function exportAccountSnapshotJson(accountId: string): string {
  const snapshot = buildAccountSnapshotObject(accountId);
  return JSON.stringify(snapshot, null, 2);
}

/**
 * Exports a compact, copy-paste-friendly, checksummed sync code (`APEX-SYNC-v1:<base64>`)
 * suitable for transferring full account progress across devices via WeChat or notes.
 */
export function exportAccountSyncCode(accountId: string): string {
  const snapshot = buildAccountSnapshotObject(accountId);
  const wire: CompactSyncWirePayload = {
    v: 1,
    a: snapshot.accountId,
    t: snapshot.exportedAt,
    c: snapshot.checksum,
    e: snapshot.entries,
  };
  const encoded = encodeUtf8Base64(JSON.stringify(wire));
  return `${ACCOUNT_SYNC_CODE_PREFIX}${encoded}`;
}

function parseSnapshotInput(
  rawInput: string
): { accountId: string; checksum: string; entries: Record<string, string> } | { error: string } {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) {
    return { error: '请输入档案同步码或备份 JSON 内容' };
  }

  let parsed: unknown;
  if (trimmed.startsWith(ACCOUNT_SYNC_CODE_PREFIX)) {
    const b64 = trimmed.slice(ACCOUNT_SYNC_CODE_PREFIX.length).trim();
    if (!b64) {
      return { error: '同步码内容为空，请重新复制完整同步码' };
    }
    try {
      const jsonStr = decodeUtf8Base64(b64);
      parsed = JSON.parse(jsonStr);
    } catch {
      return { error: '同步码格式无效或被截断，请核对是否复制完整' };
    }
  } else {
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return { error: '备份内容不是有效的同步码或 JSON 档案文件' };
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    return { error: '档案结构无效，无法解析' };
  }

  const obj = parsed as Record<string, unknown>;

  // Format A: Compact `APEX-SYNC-v1:` wire format
  if (obj.v === 1 && typeof obj.a === 'string' && typeof obj.c === 'string' && obj.e && typeof obj.e === 'object') {
    const safeId = normalizeAccountId(obj.a);
    const cleanEntries: Record<string, string> = {};
    for (const [k, v] of Object.entries(obj.e as Record<string, unknown>)) {
      if (typeof v === 'string') cleanEntries[k] = v;
    }
    if (!safeId) return { error: '档案中缺少有效账号名' };
    return { accountId: safeId, checksum: obj.c, entries: cleanEntries };
  }

  // Format B: Full JSON snapshot envelope
  if (
    obj.format === 'apex-account-vault' &&
    obj.version === 1 &&
    typeof obj.accountId === 'string' &&
    typeof obj.checksum === 'string' &&
    obj.entries &&
    typeof obj.entries === 'object'
  ) {
    const safeId = normalizeAccountId(obj.accountId);
    const cleanEntries: Record<string, string> = {};
    for (const [k, v] of Object.entries(obj.entries as Record<string, unknown>)) {
      if (typeof v === 'string') cleanEntries[k] = v;
    }
    if (!safeId) return { error: '备份 JSON 中缺少有效账号名' };
    return { accountId: safeId, checksum: obj.checksum, entries: cleanEntries };
  }

  return { error: '不支持的档案版本或格式（仅支持 APEX-SYNC-v1 同步码与标准 JSON 备份）' };
}

/**
 * Imports an exported JSON snapshot OR `APEX-SYNC-v1:<base64>` sync code, verifies its
 * SHA-256 integrity checksum, restores all valid app keys to localStorage, and mirrors to IndexedDB.
 */
export function importAccountSnapshot(rawJsonOrSyncCode: string): ImportAccountSnapshotResult {
  const parsed = parseSnapshotInput(rawJsonOrSyncCode);
  if ('error' in parsed) {
    return { ok: false, error: parsed.error };
  }

  const { accountId, checksum, entries } = parsed;
  const entryKeys = Object.keys(entries);
  if (entryKeys.length === 0) {
    return { ok: false, error: '该档案中没有任何可恢复的学习记录' };
  }

  const expectedChecksum = computeCanonicalEntriesChecksum(accountId, entries);
  if (!timingSafeEqualHex(checksum, expectedChecksum)) {
    return { ok: false, error: '档案校验码不匹配（数据可能已损坏或被截断），已安全拦截导入' };
  }

  const ls = getLocalStorageSafe();
  if (!ls) {
    return { ok: false, error: '当前浏览器环境不支持本地存档写入' };
  }

  let restoredKeys = 0;
  for (const [key, val] of Object.entries(entries)) {
    if (!isAllowedAppStorageKey(key)) continue;
    try {
      ls.setItem(key, val);
      restoredKeys += 1;
    } catch {
      return { ok: false, error: '本地存储空间不足，无法完整写入恢复档案' };
    }
  }

  if (restoredKeys === 0) {
    return { ok: false, error: '档案中未找到有效的学习存档键' };
  }

  // Trigger best-effort disaster-recovery mirror cleanly in the background
  void mirrorAccountToIndexedDB(accountId);

  return {
    ok: true,
    accountId,
    restoredKeys,
  };
}
