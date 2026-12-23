// ============================================================================
// ANTI-MEMORIZATION & SURFACE VARIATION ENGINE
// - Prevents students from memorizing question order or option letters (A/B/C/D)
// - Tracks per-account & per-scope seen question history (oldest → newest)
// - Prioritizes unseen exam twin variants first, then rotates least-recently-seen
//   with linguistically safe surface variation (gender-locked names & weekdays)
// - Uniform Fisher-Yates option shuffling with exact answerIndex recalculation
// ============================================================================

export interface ChoiceQuestionLike {
  id: string;
  prompt: string;
  options: [string, string, string, string] | string[];
  answerIndex: number;
  explanation: string;
  ruleHint?: string;
  /** Parent-only exam provenance tag; child views must never surface exam jargon */
  sourceTag?: string;
}

export type ShuffledChoiceQuestion<T extends ChoiceQuestionLike> = Omit<
  T,
  'options' | 'answerIndex'
> & {
  options: [string, string, string, string];
  answerIndex: number;
  originalOptionOrder: number[];
  variantSeed: number;
};

export interface AntiMemorizeOptions {
  allowSurfaceVariation?: boolean;
  sessionNonce?: number;
}

export interface AntiMemorizeStats {
  totalSeen: number;
  scopesTracked: number;
}

interface PersistedAntiMemStore {
  scopes: Record<string, string[]>;
  updatedAt: number;
}

export const ANTIMEM_STORAGE_PREFIX = 'apex_antimem_v1_';
const MAX_SEEN_PER_SCOPE = 600;

let runtimeEntropyCounter = 1;

function sanitizeAccountId(accountId: string): string {
  return (accountId || 'default').trim().toLowerCase() || 'default';
}

function sanitizeScope(scope: string): string {
  return (scope || 'global').trim().toLowerCase() || 'global';
}

function storageKeyForAccount(accountId: string): string {
  return `${ANTIMEM_STORAGE_PREFIX}${sanitizeAccountId(accountId)}`;
}

function hashString32(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function nextEntropySeed(salt: string): number {
  runtimeEntropyCounter = (runtimeEntropyCounter + 1) >>> 0;
  const raw = `${Date.now()}:${runtimeEntropyCounter}:${Math.floor(Math.random() * 0xffffffff)}:${salt}`;
  return hashString32(raw) || 1;
}

function loadStore(accountId: string): PersistedAntiMemStore {
  const empty: PersistedAntiMemStore = { scopes: {}, updatedAt: 0 };
  try {
    if (typeof window === 'undefined' || !window.localStorage) return empty;
    const raw = window.localStorage.getItem(storageKeyForAccount(accountId));
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<PersistedAntiMemStore> | null;
    if (!parsed || typeof parsed !== 'object' || !parsed.scopes || typeof parsed.scopes !== 'object') {
      return empty;
    }
    const cleanScopes: Record<string, string[]> = {};
    for (const [scopeKey, list] of Object.entries(parsed.scopes)) {
      if (!Array.isArray(list)) continue;
      const seen = new Set<string>();
      const deduped: string[] = [];
      for (const item of list) {
        if (typeof item === 'string' && item.trim() && !seen.has(item)) {
          seen.add(item);
          deduped.push(item);
        }
      }
      if (deduped.length > 0) {
        cleanScopes[scopeKey] = deduped.slice(-MAX_SEEN_PER_SCOPE);
      }
    }
    return {
      scopes: cleanScopes,
      updatedAt:
        typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)
          ? parsed.updatedAt
          : 0,
    };
  } catch {
    return empty;
  }
}

function saveStore(accountId: string, store: PersistedAntiMemStore): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(storageKeyForAccount(accountId), JSON.stringify(store));
  } catch {
    // Ignore storage quota or private-mode restrictions cleanly
  }
}

/**
 * Returns the ordered list (oldest → most recently seen) of question IDs
 * already completed by `accountId` under `scope`.
 */
export function loadSeenQuestionIds(accountId: string, scope: string): string[] {
  const store = loadStore(accountId);
  const key = sanitizeScope(scope);
  return [...(store.scopes[key] || [])];
}

/**
 * Records question IDs as newly seen for `accountId` under `scope`, moving
 * re-seen IDs to the tail so least-recently-seen rotation remains accurate.
 */
export function markQuestionsSeen(accountId: string, scope: string, ids: string[]): void {
  if (!Array.isArray(ids) || ids.length === 0) return;
  const cleanIds = ids
    .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
    .map((id) => id.trim());
  if (cleanIds.length === 0) return;

  const store = loadStore(accountId);
  const key = sanitizeScope(scope);
  const incomingSet = new Set(cleanIds);
  const existing = (store.scopes[key] || []).filter((id) => !incomingSet.has(id));
  const uniqueIncoming: string[] = [];
  const added = new Set<string>();
  for (const id of cleanIds) {
    if (!added.has(id)) {
      added.add(id);
      uniqueIncoming.push(id);
    }
  }
  const merged = [...existing, ...uniqueIncoming].slice(-MAX_SEEN_PER_SCOPE);
  store.scopes[key] = merged;
  store.updatedAt = Date.now();
  saveStore(accountId, store);
}

/**
 * Returns parent-safe anti-memorization coverage telemetry across all tracked scopes.
 */
export function getAntiMemorizeStats(accountId: string): AntiMemorizeStats {
  const store = loadStore(accountId);
  const uniqueIds = new Set<string>();
  let scopesTracked = 0;

  for (const list of Object.values(store.scopes)) {
    if (list.length > 0) {
      scopesTracked += 1;
      for (const id of list) {
        uniqueIds.add(id);
      }
    }
  }

  return {
    totalSeen: uniqueIds.size,
    scopesTracked,
  };
}

// ============================================================================
// LINGUISTICALLY SAFE SURFACE VARIATION (ZERO GRAMMAR OR PRONOUN BREAKAGE)
// - Strictly gender-locked unambiguous given names (zero modal/noun/month collisions)
// - Consonant-initial weekdays (identical preposition `on` & article rules)
// - Never collides with names already present in the prompt or option list
// ============================================================================

const MALE_NAMES = [
  'Tom',
  'Leo',
  'Jack',
  'Ben',
  'Kevin',
  'Daniel',
  'Peter',
  'Henry',
  'Lucas',
  'Noah',
  'David',
  'Stephen',
  'Matt',
  'Mike',
] as const;

const FEMALE_NAMES = [
  'Lucy',
  'Lily',
  'Maya',
  'Emma',
  'Anna',
  'Chloe',
  'Sarah',
  'Alice',
  'Sophie',
  'Clara',
  'Nora',
  'Mia',
  'Ella',
  'Julie',
] as const;

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'] as const;

interface SurfaceMapping {
  from: string;
  to: string;
}

function buildSurfaceMappings(
  prompt: string,
  seed: number,
  forbiddenTokens?: ReadonlySet<string>
): SurfaceMapping[] {
  if (!prompt || seed === 0) return [];
  const rng = mulberry32(hashString32(`${seed}:${prompt.length}`));
  const usedInText = new Set<string>();
  const pools: readonly (readonly string[])[] = [MALE_NAMES, FEMALE_NAMES, WEEKDAYS];

  // Collect every pool token already occurring in prompt so replacements never collide
  for (const pool of pools) {
    for (const token of pool) {
      const re = new RegExp(`\\b${token}\\b`);
      if (re.test(prompt)) {
        usedInText.add(token);
      }
    }
  }

  const mappings: SurfaceMapping[] = [];
  const reserved = new Set<string>(usedInText);
  if (forbiddenTokens) {
    for (const tok of forbiddenTokens) reserved.add(tok);
  }

  for (const pool of pools) {
    const matched = pool.filter((tok) => usedInText.has(tok));
    for (const orig of matched) {
      // Never vary a token explicitly referenced inside the 4 answer choices
      if (forbiddenTokens?.has(orig)) continue;
      const candidates = pool.filter((cand) => cand !== orig && !reserved.has(cand));
      if (candidates.length === 0) continue;
      const picked = candidates[Math.floor(rng() * candidates.length)];
      reserved.add(picked);
      mappings.push({ from: orig, to: picked });
    }
  }

  return mappings;
}

function applyMappingsToText(text: string, mappings: SurfaceMapping[]): string {
  if (!text || mappings.length === 0) return text;
  // Two-pass placeholder replacement prevents transitive A→B then B→C collisions
  let out = text;
  mappings.forEach((m, idx) => {
    out = out.replace(new RegExp(`\\b${m.from}\\b`, 'g'), `__AMVAR_${idx}__`);
  });
  mappings.forEach((m, idx) => {
    out = out.replace(new RegExp(`__AMVAR_${idx}__`, 'g'), m.to);
  });
  return out;
}

/**
 * Applies linguistically safe surface variation (gender-locked names and
 * consonant-initial weekdays) to an English prompt without ever altering
 * grammatical structure, tense, pronoun agreement, or unique answer validity.
 */
export function applySafeSurfaceVariation(prompt: string, seed: number): string {
  const mappings = buildSurfaceMappings(prompt, seed);
  return applyMappingsToText(prompt, mappings);
}

function extractForbiddenOptionTokens(options: readonly string[]): Set<string> {
  const joined = options.join(' ');
  const forbidden = new Set<string>();
  const pools: readonly (readonly string[])[] = [MALE_NAMES, FEMALE_NAMES, WEEKDAYS];
  for (const pool of pools) {
    for (const token of pool) {
      if (new RegExp(`\\b${token}\\b`).test(joined)) {
        forbidden.add(token);
      }
    }
  }
  return forbidden;
}

/**
 * Uniformly shuffles the 4 choices of a multiple-choice question using
 * Fisher-Yates and accurately recomputes `answerIndex`, preserving every
 * other field on `q`.
 */
export function shuffleOptionsForQuestion<T extends ChoiceQuestionLike>(
  q: T,
  seed?: number
): ShuffledChoiceQuestion<T> {
  const rawOptions = Array.isArray(q.options) ? q.options.slice(0, 4) : [];
  while (rawOptions.length < 4) {
    rawOptions.push('—');
  }
  const safeAnswerIdx =
    Number.isInteger(q.answerIndex) && q.answerIndex >= 0 && q.answerIndex < 4
      ? q.answerIndex
      : 0;

  const variantSeed =
    typeof seed === 'number' && Number.isFinite(seed)
      ? (Math.abs(Math.floor(seed)) || 1) >>> 0
      : nextEntropySeed(q.id);

  const rng = mulberry32(hashString32(`${variantSeed}:${q.id}`));
  const order = [0, 1, 2, 3];
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = order[i];
    order[i] = order[j];
    order[j] = tmp;
  }

  const shuffledOptions: [string, string, string, string] = [
    rawOptions[order[0]],
    rawOptions[order[1]],
    rawOptions[order[2]],
    rawOptions[order[3]],
  ];
  const newAnswerIndex = order.indexOf(safeAnswerIdx);

  return {
    ...q,
    options: shuffledOptions,
    answerIndex: newAnswerIndex >= 0 ? newAnswerIndex : 0,
    originalOptionOrder: order,
    variantSeed,
  };
}

function shuffleArrayInPlace<T>(arr: T[], rng: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Anti-memorization session selector:
 * 1. Prioritizes unseen questions for `(accountId, scope)`.
 * 2. When unseen items run short, rotates least-recently-seen items first and
 *    applies linguistically safe surface variation (never colliding with choices).
 * 3. Shuffles question order AND uniformly shuffles every question's A/B/C/D
 *    choices with exact `answerIndex` recalculation.
 */
export function selectAntiMemorizeSession<T extends ChoiceQuestionLike>(
  accountId: string,
  scope: string,
  pool: T[],
  count: number,
  options?: AntiMemorizeOptions
): ShuffledChoiceQuestion<T>[] {
  if (!Array.isArray(pool) || pool.length === 0 || count <= 0) {
    return [];
  }

  const targetCount = Math.min(pool.length, Math.max(1, Math.floor(count)));
  const allowSurfaceVariation = options?.allowSurfaceVariation !== false;
  const baseSeed =
    typeof options?.sessionNonce === 'number' && Number.isFinite(options.sessionNonce)
      ? (Math.abs(Math.floor(options.sessionNonce)) || 1) >>> 0
      : nextEntropySeed(`${accountId}:${scope}:${pool.length}`);
  const rng = mulberry32(baseSeed);

  const seenList = loadSeenQuestionIds(accountId, scope);
  const seenRank = new Map<string, number>();
  seenList.forEach((id, idx) => {
    seenRank.set(id, idx);
  });

  const unseen: T[] = [];
  const seen: T[] = [];
  for (const item of pool) {
    if (seenRank.has(item.id)) {
      seen.push(item);
    } else {
      unseen.push(item);
    }
  }

  // Shuffle unseen items uniformly
  shuffleArrayInPlace(unseen, rng);

  // Order recycled items least-recently-seen first, gently shuffling within small age buckets
  seen.sort((a, b) => (seenRank.get(a.id) ?? 0) - (seenRank.get(b.id) ?? 0));
  const bucketSize = 4;
  for (let start = 0; start < seen.length; start += bucketSize) {
    const end = Math.min(seen.length, start + bucketSize);
    const slice = seen.slice(start, end);
    shuffleArrayInPlace(slice, rng);
    for (let k = 0; k < slice.length; k += 1) {
      seen[start + k] = slice[k];
    }
  }

  const selected: Array<{ item: T; isRecycled: boolean }> = [];
  for (const item of unseen) {
    if (selected.length >= targetCount) break;
    selected.push({ item, isRecycled: false });
  }
  for (const item of seen) {
    if (selected.length >= targetCount) break;
    selected.push({ item, isRecycled: true });
  }

  // Shuffle combined session order so unseen & recycled positions are never predictable
  shuffleArrayInPlace(selected, rng);

  return selected.map(({ item, isRecycled }, idx) => {
    const itemSeed = hashString32(`${baseSeed}:${idx}:${item.id}`) || idx + 1;
    let candidate: T = item;

    if (isRecycled && allowSurfaceVariation) {
      const forbidden = extractForbiddenOptionTokens(item.options);
      const mappings = buildSurfaceMappings(item.prompt, itemSeed, forbidden);
      if (mappings.length > 0) {
        candidate = {
          ...item,
          prompt: applyMappingsToText(item.prompt, mappings),
          explanation: applyMappingsToText(item.explanation, mappings),
        };
      }
    }

    return shuffleOptionsForQuestion(candidate, itemSeed);
  });
}
