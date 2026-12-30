// ============================================================================
// ANTI-MEMORIZATION & CROSS-MODAL CONCEPT TRANSFER MASTERY ENGINE (v18)
// - Prevents students from memorizing fixed stems, option letters (A/B/C/D),
//   or single-sentence surface cues instead of genuinely mastering concepts
// - Preserves 100% backward-compatible v17 exports while adding:
//   1. Balanced Fisher-Yates option shuffler (zero same-letter repeat on retry,
//      caps consecutive identical answer letters <= 2)
//   2. Smart POS/length/orthographic-confusable distractor engine
//   3. 6-Modality Vocabulary Transfer Rotation (en2zh, zh2en, blind audio_only,
//      inflection-safe multi-frame context_cloze, morph_form, usage_judge)
//   4. Isomorphic variant re-testing on mistakes (never replays verbatim!)
//   5. Cross-modal & multi-day True Mastery telemetry for Parent Dashboard
// ============================================================================

import type {
  SectorId,
  TransferMasteryTier,
  VocabMasteryRecord,
  VocabModality,
  VocabWord,
} from '../types/game';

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

export interface BalancedShuffleResult {
  options: [string, string, string, string];
  answerIndex: number;
  originalOptionOrder: number[];
}

export interface TransferVocabQuestion extends ChoiceQuestionLike {
  wordId: string;
  word: string;
  sector: SectorId;
  modality: VocabModality;
  modalityLabel: string;
  subPrompt: string;
  passageExcerpt?: string;
  ipa?: string;
  audioText: string;
  silentBeforeAnswer: boolean;
  blindAudio: boolean;
  correctText: string;
  tacticalTip: string;
  fingerprint: string;
}

export interface TransferConceptRecord {
  conceptId: string;
  conceptType: 'vocab' | 'grammar';
  distinctFingerprints: string[];
  modalitiesOrFormats: string[];
  distinctDays: string[];
  isomorphicRecoveries: number;
  lastPassedAt: number;
}

export interface MasteredSentenceEntry {
  id: string;
  en: string;
  zh: string;
  ruleLabel: string;
  moduleId: string;
  chunkedSlash: string;
  savedAt: number;
}

export interface TransferMasterySummary {
  exposedCount: number;
  transferVerifiedCount: number;
  masteredCount: number;
  totalTrackedVocab: number;
  grammarConceptsExposed: number;
  grammarConceptsVerified: number;
  grammarConceptsMastered: number;
  isomorphicRecoveries: number;
  dynamicMutationsServed: number;
  transferRatePct: number;
  /** v19 Dual Grammar Telemetry: Recognition (4-choice) vs Production (Sentence Build & Surgery) */
  grammarRecognitionPct: number;
  grammarProductionPct: number;
  grammarRecognitionAttempts: number;
  grammarProductionAttempts: number;
  notebookSentenceCount: number;
}

interface PersistedAntiMemStore {
  scopes: Record<string, string[]>;
  updatedAt: number;
}

interface PersistedTransferStore {
  concepts: Record<string, TransferConceptRecord>;
  dynamicMutationsServed: number;
  grammarRecognitionHits: number;
  grammarRecognitionAttempts: number;
  grammarProductionHits: number;
  grammarProductionAttempts: number;
  updatedAt: number;
}

export const ANTIMEM_STORAGE_PREFIX = 'apex_antimem_v1_';
export const TRANSFER_STORAGE_PREFIX = 'apex_transfer_v1_';
export const SENTENCE_NOTEBOOK_STORAGE_PREFIX = 'apex_sentence_notebook_v1_';
const MAX_SEEN_PER_SCOPE = 600;
const MAX_TRACKED_CONCEPTS = 1200;
const MAX_NOTEBOOK_SENTENCES = 80;

export const ALL_VOCAB_MODALITIES: readonly VocabModality[] = [
  'en2zh',
  'zh2en',
  'audio_only',
  'context_cloze',
  'morph_form',
  'usage_judge',
];

export const PRODUCTIVE_VOCAB_MODALITIES: readonly VocabModality[] = [
  'zh2en',
  'audio_only',
  'context_cloze',
  'morph_form',
  'usage_judge',
];

export const VOCAB_MODALITY_LABELS: Record<VocabModality, string> = {
  en2zh: '声形辨义',
  zh2en: '汉译锁词',
  audio_only: '盲听破译',
  context_cloze: '语境填词',
  morph_form: '词形变换',
  usage_judge: '用法判别',
};

let runtimeEntropyCounter = 1;
const lastAnswerIndexByConcept = new Map<string, number>();
const recentGlobalAnswerIndices: number[] = [];

export function resetBalancedShuffleHistory(): void {
  lastAnswerIndexByConcept.clear();
  recentGlobalAnswerIndices.length = 0;
}

function sanitizeAccountId(accountId: string): string {
  return (accountId || 'default').trim().toLowerCase() || 'default';
}

function sanitizeScope(scope: string): string {
  return (scope || 'global').trim().toLowerCase() || 'global';
}

function storageKeyForAccount(accountId: string): string {
  return `${ANTIMEM_STORAGE_PREFIX}${sanitizeAccountId(accountId)}`;
}

function transferStorageKeyForAccount(accountId: string): string {
  return `${TRANSFER_STORAGE_PREFIX}${sanitizeAccountId(accountId)}`;
}

function sentenceNotebookKeyForAccount(accountId: string): string {
  return `${SENTENCE_NOTEBOOK_STORAGE_PREFIX}${sanitizeAccountId(accountId)}`;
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

function getTodayIsoDate(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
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

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function loadStore(accountId: string): PersistedAntiMemStore {
  const empty: PersistedAntiMemStore = { scopes: {}, updatedAt: 0 };
  try {
    const ls = getLocalStorageSafe();
    if (!ls) return empty;
    const raw = ls.getItem(storageKeyForAccount(accountId));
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
    const ls = getLocalStorageSafe();
    if (!ls) return;
    ls.setItem(storageKeyForAccount(accountId), JSON.stringify(store));
  } catch {
    // Ignore storage quota or private-mode restrictions cleanly
  }
}

function createDefaultTransferStore(accountId: string): PersistedTransferStore {
  const isDemo = sanitizeAccountId(accountId) === 'test';
  if (isDemo) {
    return {
      concepts: {},
      dynamicMutationsServed: 28,
      grammarRecognitionHits: 17,
      grammarRecognitionAttempts: 20,
      grammarProductionHits: 11,
      grammarProductionAttempts: 16,
      updatedAt: Date.now() - 3600 * 1000,
    };
  }
  return {
    concepts: {},
    dynamicMutationsServed: 0,
    grammarRecognitionHits: 0,
    grammarRecognitionAttempts: 0,
    grammarProductionHits: 0,
    grammarProductionAttempts: 0,
    updatedAt: 0,
  };
}

function loadTransferStore(accountId: string): PersistedTransferStore {
  const fallback = createDefaultTransferStore(accountId);
  try {
    const ls = getLocalStorageSafe();
    if (!ls) return fallback;
    const raw = ls.getItem(transferStorageKeyForAccount(accountId));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedTransferStore> | null;
    if (!parsed || typeof parsed !== 'object') return fallback;
    const cleanConcepts: Record<string, TransferConceptRecord> = {};
    if (parsed.concepts && typeof parsed.concepts === 'object') {
      for (const [k, rec] of Object.entries(parsed.concepts)) {
        if (!rec || typeof rec !== 'object') continue;
        cleanConcepts[k] = {
          conceptId: typeof rec.conceptId === 'string' ? rec.conceptId : k,
          conceptType: rec.conceptType === 'grammar' ? 'grammar' : 'vocab',
          distinctFingerprints: Array.isArray(rec.distinctFingerprints)
            ? rec.distinctFingerprints.filter((x): x is string => typeof x === 'string').slice(-12)
            : [],
          modalitiesOrFormats: Array.isArray(rec.modalitiesOrFormats)
            ? rec.modalitiesOrFormats.filter((x): x is string => typeof x === 'string').slice(-8)
            : [],
          distinctDays: Array.isArray(rec.distinctDays)
            ? rec.distinctDays.filter((x): x is string => typeof x === 'string').slice(-14)
            : [],
          isomorphicRecoveries:
            typeof rec.isomorphicRecoveries === 'number' && Number.isFinite(rec.isomorphicRecoveries)
              ? Math.max(0, Math.floor(rec.isomorphicRecoveries))
              : 0,
          lastPassedAt:
            typeof rec.lastPassedAt === 'number' && Number.isFinite(rec.lastPassedAt)
              ? rec.lastPassedAt
              : 0,
        };
      }
    }
    const cleanNonNegInt = (val: unknown, defVal: number) =>
      typeof val === 'number' && Number.isFinite(val) ? Math.max(0, Math.floor(val)) : defVal;
    const recAttempts = cleanNonNegInt(
      parsed.grammarRecognitionAttempts,
      fallback.grammarRecognitionAttempts
    );
    const recHits = Math.min(
      recAttempts,
      cleanNonNegInt(parsed.grammarRecognitionHits, fallback.grammarRecognitionHits)
    );
    const prodAttempts = cleanNonNegInt(
      parsed.grammarProductionAttempts,
      fallback.grammarProductionAttempts
    );
    const prodHits = Math.min(
      prodAttempts,
      cleanNonNegInt(parsed.grammarProductionHits, fallback.grammarProductionHits)
    );

    return {
      concepts: cleanConcepts,
      dynamicMutationsServed: cleanNonNegInt(
        parsed.dynamicMutationsServed,
        fallback.dynamicMutationsServed
      ),
      grammarRecognitionHits: recHits,
      grammarRecognitionAttempts: recAttempts,
      grammarProductionHits: prodHits,
      grammarProductionAttempts: prodAttempts,
      updatedAt:
        typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)
          ? parsed.updatedAt
          : 0,
    };
  } catch {
    return fallback;
  }
}

function saveTransferStore(accountId: string, store: PersistedTransferStore): void {
  try {
    const ls = getLocalStorageSafe();
    if (!ls) return;
    // Cap tracked concepts cleanly by recency if store grows huge
    const keys = Object.keys(store.concepts);
    if (keys.length > MAX_TRACKED_CONCEPTS) {
      keys.sort((a, b) => (store.concepts[b]?.lastPassedAt || 0) - (store.concepts[a]?.lastPassedAt || 0));
      const trimmed: Record<string, TransferConceptRecord> = {};
      for (const k of keys.slice(0, MAX_TRACKED_CONCEPTS)) {
        trimmed[k] = store.concepts[k];
      }
      store.concepts = trimmed;
    }
    ls.setItem(transferStorageKeyForAccount(accountId), JSON.stringify(store));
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

const SURFACE_EN_TO_ZH: Readonly<Record<string, readonly string[]>> = {
  Tom: ['汤姆'],
  Leo: ['利奥'],
  Jack: ['杰克'],
  Ben: ['本'],
  Kevin: ['凯文'],
  Daniel: ['丹尼尔'],
  Peter: ['彼得'],
  Henry: ['亨利'],
  Lucas: ['卢卡斯'],
  Noah: ['诺亚'],
  David: ['大卫'],
  Stephen: ['斯蒂芬'],
  Matt: ['马特'],
  Mike: ['迈克'],
  Lucy: ['露西'],
  Lily: ['莉莉'],
  Maya: ['玛雅'],
  Emma: ['埃玛', '艾玛'],
  Anna: ['安娜'],
  Chloe: ['克洛伊'],
  Sarah: ['莎拉'],
  Alice: ['爱丽丝'],
  Sophie: ['索菲'],
  Clara: ['克拉拉'],
  Nora: ['诺拉'],
  Mia: ['米娅'],
  Ella: ['埃拉', '艾拉'],
  Julie: ['朱莉'],
  Monday: ['周一', '星期一'],
  Tuesday: ['周二', '星期二'],
  Wednesday: ['周三', '星期三'],
  Thursday: ['周四', '星期四'],
  Friday: ['周五', '星期五'],
};

function sanitizeChildCopy(text: string): string {
  return (text || '')
    .replace(/期末考试/g, '期末挑战')
    .replace(/考试/g, '考核')
    .replace(/试卷/g, '任务单')
    .replace(/测验/g, '挑战')
    .replace(/成绩单/g, '战绩单')
    .replace(/中考/g, '冲刺')
    .trim();
}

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

function applyMappingsToZh(zh: string, mappings: SurfaceMapping[]): string {
  if (!zh || mappings.length === 0) return zh;
  let out = zh;
  mappings.forEach((m, idx) => {
    const fromAliases = SURFACE_EN_TO_ZH[m.from];
    if (!fromAliases || fromAliases.length === 0) return;
    for (const alias of fromAliases) {
      if (alias.length >= 2 || m.from === 'Ben') {
        out = out.split(alias).join(`__AMZH_${idx}__`);
      }
    }
  });
  mappings.forEach((m, idx) => {
    const targetZh = SURFACE_EN_TO_ZH[m.to]?.[0];
    if (!targetZh) return;
    out = out.split(`__AMZH_${idx}__`).join(targetZh);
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
 * Position-Balanced Uniform Fisher-Yates Shuffler:
 * - Guarantees uniform A/B/C/D distribution
 * - Never lands the same `conceptKey` at its previous option slot on retry
 * - Prevents >2 identical consecutive answer letters across sequential items
 */
export function shuffleOptionsBalanced(
  options: readonly string[],
  correctIndex: number,
  conceptKey?: string,
  opts?: { avoidAnswerIndex?: number; seed?: number }
): BalancedShuffleResult {
  const rawOptions = Array.isArray(options) ? options.slice(0, 4) : [];
  while (rawOptions.length < 4) {
    rawOptions.push('—');
  }
  const safeCorrectIdx =
    Number.isInteger(correctIndex) && correctIndex >= 0 && correctIndex < 4 ? correctIndex : 0;

  const baseSeed =
    typeof opts?.seed === 'number' && Number.isFinite(opts.seed)
      ? (Math.abs(Math.floor(opts.seed)) || 1) >>> 0
      : nextEntropySeed(conceptKey || rawOptions[safeCorrectIdx] || 'balanced');
  const rng = mulberry32(baseSeed);

  const normalizedKey = conceptKey ? conceptKey.trim().toLowerCase() : '';
  const forbiddenSlots = new Set<number>();
  if (
    typeof opts?.avoidAnswerIndex === 'number' &&
    opts.avoidAnswerIndex >= 0 &&
    opts.avoidAnswerIndex < 4
  ) {
    forbiddenSlots.add(opts.avoidAnswerIndex);
  }
  if (normalizedKey && lastAnswerIndexByConcept.has(normalizedKey)) {
    const prevSlot = lastAnswerIndexByConcept.get(normalizedKey);
    if (prevSlot !== undefined) forbiddenSlots.add(prevSlot);
  }
  if (recentGlobalAnswerIndices.length >= 2) {
    const a = recentGlobalAnswerIndices[recentGlobalAnswerIndices.length - 1];
    const b = recentGlobalAnswerIndices[recentGlobalAnswerIndices.length - 2];
    if (a === b) forbiddenSlots.add(a);
  }

  let bestOrder = [0, 1, 2, 3];
  let bestAnswerIdx = safeCorrectIdx;

  // Attempt uniform Fisher-Yates up to 8 times to satisfy anti-repeat & anti-streak constraints
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const order = [0, 1, 2, 3];
    shuffleArrayInPlace(order, rng);
    const ansIdx = order.indexOf(safeCorrectIdx);
    bestOrder = order;
    bestAnswerIdx = ansIdx >= 0 ? ansIdx : 0;
    if (!forbiddenSlots.has(bestAnswerIdx)) {
      break;
    }
  }

  // Deterministic slot swap fallback if all random draws hit a forbidden slot
  if (forbiddenSlots.has(bestAnswerIdx)) {
    const allowedSlots = [0, 1, 2, 3].filter((s) => !forbiddenSlots.has(s));
    if (allowedSlots.length > 0) {
      const targetSlot = allowedSlots[Math.floor(rng() * allowedSlots.length)];
      const tmp = bestOrder[targetSlot];
      bestOrder[targetSlot] = bestOrder[bestAnswerIdx];
      bestOrder[bestAnswerIdx] = tmp;
      bestAnswerIdx = targetSlot;
    }
  }

  if (normalizedKey) {
    lastAnswerIndexByConcept.set(normalizedKey, bestAnswerIdx);
  }
  recentGlobalAnswerIndices.push(bestAnswerIdx);
  if (recentGlobalAnswerIndices.length > 16) {
    recentGlobalAnswerIndices.shift();
  }

  return {
    options: [
      rawOptions[bestOrder[0]],
      rawOptions[bestOrder[1]],
      rawOptions[bestOrder[2]],
      rawOptions[bestOrder[3]],
    ],
    answerIndex: bestAnswerIdx,
    originalOptionOrder: bestOrder,
  };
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
  const variantSeed =
    typeof seed === 'number' && Number.isFinite(seed)
      ? (Math.abs(Math.floor(seed)) || 1) >>> 0
      : nextEntropySeed(q.id);

  // When no explicit deterministic seed is forced, use balanced anti-repeat shuffling!
  if (seed === undefined) {
    const balanced = shuffleOptionsBalanced(q.options, q.answerIndex, q.id, { seed: variantSeed });
    return {
      ...q,
      options: balanced.options,
      answerIndex: balanced.answerIndex,
      originalOptionOrder: balanced.originalOptionOrder,
      variantSeed,
    };
  }

  const rawOptions = Array.isArray(q.options) ? q.options.slice(0, 4) : [];
  while (rawOptions.length < 4) {
    rawOptions.push('—');
  }
  const safeAnswerIdx =
    Number.isInteger(q.answerIndex) && q.answerIndex >= 0 && q.answerIndex < 4
      ? q.answerIndex
      : 0;

  const rng = mulberry32(hashString32(`${variantSeed}:${q.id}`));
  const order = [0, 1, 2, 3];
  shuffleArrayInPlace(order, rng);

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

  shuffleArrayInPlace(unseen, rng);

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

// ============================================================================
// SMART POS + LENGTH + ORTHOGRAPHIC CONFUSABLE DISTRACTOR ENGINE
// ============================================================================

type PosBucket = 'n' | 'v' | 'adj' | 'adv' | 'prep' | 'conj' | 'pron' | 'modal' | 'phrase' | 'other';

function resolvePosBuckets(word: VocabWord): Set<PosBucket> {
  const buckets = new Set<PosBucket>();
  const rawWord = (word.word || '').trim();
  if (word.isPhrase || /\s+/.test(rawWord)) {
    buckets.add('phrase');
  }
  const posLower = (word.pos || '').toLowerCase();
  if (posLower.includes('modal')) buckets.add('modal');
  if (/\badv\b/.test(posLower)) buckets.add('adv');
  if (/\badj\b/.test(posLower)) buckets.add('adj');
  if (/\bprep\b/.test(posLower)) buckets.add('prep');
  if (/\bconj\b/.test(posLower)) buckets.add('conj');
  if (/\bpron\b/.test(posLower)) buckets.add('pron');
  if (/\bv\b/.test(posLower)) buckets.add('v');
  if (/\bn\b/.test(posLower)) buckets.add('n');
  if (buckets.size === 0) buckets.add('other');
  return buckets;
}

function sharesPosBucket(a: ReadonlySet<PosBucket>, b: ReadonlySet<PosBucket>): boolean {
  for (const tag of a) {
    if (tag !== 'other' && b.has(tag)) return true;
  }
  return false;
}

function levenshteinBounded(a: string, b: string, maxDist = 3): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > maxDist) return maxDist + 1;
  const n = a.length;
  const m = b.length;
  let prev = new Array<number>(m + 1);
  let curr = new Array<number>(m + 1);
  for (let j = 0; j <= m; j += 1) prev[j] = j;
  for (let i = 1; i <= n; i += 1) {
    curr[0] = i;
    let rowMin = curr[0];
    for (let j = 1; j <= m; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (curr[j] < rowMin) rowMin = curr[j];
    }
    if (rowMin > maxDist) return maxDist + 1;
    const swap = prev;
    prev = curr;
    curr = swap;
  }
  return prev[m];
}

function normalizeZhCore(zh: string): string {
  return zh
    .replace(/[（(][^）)]*[）)]/g, '')
    .replace(/[；;，,、\s]/g, '')
    .trim();
}

/**
 * Picks high-quality, anti-elimination distractors matched by Part-of-Speech,
 * phrase/single-word shape, character length (±3), and orthographic similarity
 * so children cannot guess by visual length or mismatched POS.
 */
export function pickSmartVocabDistractors(
  target: VocabWord,
  pool: readonly VocabWord[],
  count = 3,
  opts?: {
    modality?: VocabModality;
    fallbackPool?: readonly VocabWord[];
    seed?: number;
  }
): VocabWord[] {
  const seed =
    typeof opts?.seed === 'number' && Number.isFinite(opts.seed)
      ? (Math.abs(Math.floor(opts.seed)) || 1) >>> 0
      : nextEntropySeed(`dist:${target.id}:${opts?.modality || 'any'}`);
  const rng = mulberry32(seed);

  const targetWordLower = target.word.trim().toLowerCase();
  const targetZhCore = normalizeZhCore(target.zh);
  const targetPos = resolvePosBuckets(target);
  const targetIsPhrase = Boolean(target.isPhrase || /\s+/.test(targetWordLower));
  const targetWordCount = targetWordLower.split(/\s+/).filter(Boolean).length;

  const combinedCandidates: VocabWord[] = [];
  const seenWords = new Set<string>([targetWordLower]);
  const seenZhs = new Set<string>([targetZhCore]);

  const ingest = (list: readonly VocabWord[] | undefined) => {
    if (!list) return;
    for (const item of list) {
      if (!item || item.id === target.id) continue;
      const wLower = item.word.trim().toLowerCase();
      const zCore = normalizeZhCore(item.zh);
      if (!wLower || seenWords.has(wLower)) continue;
      // Avoid synonyms with identical core Chinese meaning creating ambiguous options
      if (zCore && seenZhs.has(zCore)) continue;
      seenWords.add(wLower);
      if (zCore) seenZhs.add(zCore);
      combinedCandidates.push(item);
    }
  };

  ingest(pool);
  ingest(opts?.fallbackPool);

  const scored = combinedCandidates.map((cand) => {
    const cLower = cand.word.trim().toLowerCase();
    const cPos = resolvePosBuckets(cand);
    const cIsPhrase = Boolean(cand.isPhrase || /\s+/.test(cLower));
    const cWordCount = cLower.split(/\s+/).filter(Boolean).length;

    let score = rng() * 14; // Healthy jitter so repeated attempts never freeze the same 3 distractors
    if (sharesPosBucket(targetPos, cPos)) score += 36;
    if (cIsPhrase === targetIsPhrase) score += 24;
    if (cWordCount === targetWordCount) score += 10;

    const lenDiff = Math.abs(cLower.length - targetWordLower.length);
    if (lenDiff <= 2) score += 18;
    else if (lenDiff <= 4) score += 10;
    else score -= Math.min(18, lenDiff * 2);

    // Orthographic & phonetic near-neighbor boost (critical for zh2en & audio_only!)
    const orthoWeight =
      opts?.modality === 'zh2en' || opts?.modality === 'audio_only' ? 1.5 : 1.0;
    if (cLower[0] === targetWordLower[0]) score += 12 * orthoWeight;
    if (
      cLower.length >= 3 &&
      targetWordLower.length >= 3 &&
      cLower.slice(-2) === targetWordLower.slice(-2)
    ) {
      score += 10 * orthoWeight;
    }
    const editDist = levenshteinBounded(cLower, targetWordLower, 2);
    if (editDist <= 2) score += 22 * orthoWeight;

    if (cand.sector === target.sector) score += 6;

    return { cand, score };
  });

  scored.sort((a, b) => b.score - a.score);
  // Sample cleanly from the tightest top cohort (top 2.5x count) to avoid fixed distractor trios
  const cohortSize = Math.min(scored.length, Math.max(count + 2, Math.ceil(count * 2.5)));
  const topCohort = scored.slice(0, cohortSize).map((x) => x.cand);
  shuffleArrayInPlace(topCohort, rng);
  return topCohort.slice(0, count);
}

// ============================================================================
// 6-MODALITY VOCABULARY TRANSFER ENGINE (ZERO STATIC FREEZE / ZERO LEAKS)
// ============================================================================

interface MorphRuleEntry {
  targetForm: string;
  baseHint: string;
  promptTemplate: string;
  zhCue: string;
  distractors: [string, string, string];
  ruleFormula: string;
}

const CURATED_MORPH_RULES: Record<string, MorphRuleEntry> = {
  buy: {
    targetForm: 'bought',
    baseHint: 'buy',
    promptTemplate: 'Yesterday my cousin ____ a practical dictionary at the bookshop.',
    zhCue: '昨天我的表兄在书店买了一本实用的词典。',
    distractors: ['brought', 'buyed', 'buying'],
    ruleFormula: '一般过去时标志 Yesterday → 不规则动词 buy 变过去式 bought（注意区分 bring→brought）',
  },
  bought: {
    targetForm: 'bought',
    baseHint: 'buy',
    promptTemplate: 'Last weekend Emma ____ a silk scarf for her grandmother.',
    zhCue: '上周末埃玛给她的祖母买了一条丝绸围巾。',
    distractors: ['brought', 'buyed', 'buys'],
    ruleFormula: '一般过去时标志 Last weekend → buy 过去式 bought（不加 r，区别于 brought）',
  },
  teach: {
    targetForm: 'taught',
    baseHint: 'teach',
    promptTemplate: 'Mr. Lin ____ us how to find key clues in reading passages last term.',
    zhCue: '上学期林老师教我们如何在阅读文章中寻找关键线索。',
    distractors: ['teached', 'caught', 'teaching'],
    ruleFormula: '一般过去时标志 last term → 不规则动词 teach 变过去式 taught',
  },
  taught: {
    targetForm: 'taught',
    baseHint: 'teach',
    promptTemplate: 'Our coach ____ the team a smart listening method yesterday.',
    zhCue: '昨天我们的教练教了团队一个高效的听力方法。',
    distractors: ['teached', 'caught', 'teaches'],
    ruleFormula: '不规则动词过去式：teach → taught（勿写 teached，区分 catch → caught）',
  },
  decide: {
    targetForm: 'to join',
    baseHint: 'join',
    promptTemplate: 'After a short talk, Tom decided ____ the school English club.',
    zhCue: '简短交谈后，汤姆决定加入学校的英语俱乐部。',
    distractors: ['joining', 'join', 'joined'],
    ruleFormula: '固定搭配 decide to do sth.（决定做某事），后接动词不定式',
  },
  practice: {
    targetForm: 'speaking',
    baseHint: 'speak',
    promptTemplate: 'Lily practices ____ English aloud for twenty minutes every morning.',
    zhCue: '莉莉每天早上大声练习说二十分钟英语。',
    distractors: ['to speak', 'spoke', 'speaks'],
    ruleFormula: '高频固定搭配：practice doing sth.（只能接动名词 -ing，不能接 to do）',
  },
  spend: {
    targetForm: 'reviewing',
    baseHint: 'review',
    promptTemplate: 'Most students spend half an hour ____ new words after dinner.',
    zhCue: '大多数学生晚饭后花半小时复习新单词。',
    distractors: ['to review', 'reviewed', 'reviews'],
    ruleFormula: '人作主语：spend time (in) doing sth.，动词用 -ing 形式',
  },
  remember: {
    targetForm: 'to turn',
    baseHint: 'turn',
    promptTemplate: 'Remember ____ off the lights before you leave the classroom.',
    zhCue: '离开教室前记得把灯关掉。',
    distractors: ['turning', 'turned', 'turns'],
    ruleFormula: 'remember to do sth. 表示“记得要做某事（尚未做）”',
  },
  forget: {
    targetForm: 'forgot',
    baseHint: 'forget',
    promptTemplate: 'Oh no! Jack ____ to bring his notebook to the library this morning.',
    zhCue: '糟糕！杰克今天早上忘了把笔记本带到图书馆。',
    distractors: ['forgetted', 'forgets', 'forgetting'],
    ruleFormula: '过去发生动作 → 不规则动词 forget 过去式 forgot',
  },
  fight: {
    targetForm: 'fought',
    baseHint: 'fight',
    promptTemplate: 'The brave volunteers ____ hard against the heavy storm last night.',
    zhCue: '昨晚勇敢的志愿者们奋力抗击猛烈的暴风雨。',
    distractors: ['fighted', 'fighting', 'fights'],
    ruleFormula: '一般过去时 last night → 不规则动词 fight 过去式 fought',
  },
  scarf: {
    targetForm: 'scarves',
    baseHint: 'scarf',
    promptTemplate: 'The shop window displays three colorful silk ____ for winter.',
    zhCue: '商店橱窗里陈列着三条色彩鲜艳的冬季丝绸围巾。',
    distractors: ['scarfes', 'scarve', 'scarf'],
    ruleFormula: '以 f 结尾的易错名词复数：scarf → scarves（three 修饰可数名词复数）',
  },
  easy: {
    targetForm: 'easily',
    baseHint: 'easy',
    promptTemplate: 'With steady daily review, Nora solved the puzzle ____.',
    zhCue: '凭借每天稳步复习，诺拉轻松地解开了这道难题。',
    distractors: ['easy', 'easyly', 'easier'],
    ruleFormula: '副词修饰动词 solved：easy 变 y 为 i 加 -ly → easily',
  },
  easily: {
    targetForm: 'easily',
    baseHint: 'easy',
    promptTemplate: 'Once you spot the grammar clue, you can answer the item ____.',
    zhCue: '一旦找到语法线索，你就能轻松地解答这道题。',
    distractors: ['easy', 'easyly', 'easiest'],
    ruleFormula: '修饰动词 answer 用副词：easy → easily（去 y 变 i + ly）',
  },
  important: {
    targetForm: 'importance',
    baseHint: 'important',
    promptTemplate: 'Now everyone understands the ____ of healthy sleep habits.',
    zhCue: '现在每个人都明白了健康睡眠习惯的重要性。',
    distractors: ['important', 'importantly', 'more important'],
    ruleFormula: '定冠词 the + 名词 + of：important 派生名词为 importance',
  },
  different: {
    targetForm: 'difference',
    baseHint: 'different',
    promptTemplate: 'Can you tell the main ____ between these two sentences?',
    zhCue: '你能说出这两个句子之间的主要区别吗？',
    distractors: ['different', 'differently', 'more different'],
    ruleFormula: 'the main + 名词：形容词 different 变名词为 difference',
  },
  healthy: {
    targetForm: 'healthy',
    baseHint: 'health',
    promptTemplate: 'Jogging in the morning helps students stay ____ and focused.',
    zhCue: '晨跑有助于学生保持健康和专注。',
    distractors: ['health', 'healthily', 'unhealth'],
    ruleFormula: '系动词 stay/keep 后接形容词作表语：health → healthy',
  },
  improve: {
    targetForm: 'improvement',
    baseHint: 'improve',
    promptTemplate: 'Her teacher praised her great ____ in spoken English this month.',
    zhCue: '老师表扬了她这个月在英语口语上的巨大进步。',
    distractors: ['improve', 'improved', 'improving'],
    ruleFormula: '形容词性物主代词 her + great + 名词：improve → improvement',
  },
  relaxing: {
    targetForm: 'relaxed',
    baseHint: 'relax',
    promptTemplate: 'After finishing the big project, Leo felt completely ____.',
    zhCue: '完成这项大工程后，利奥感到彻底放松了。',
    distractors: ['relaxing', 'relax', 'relaxes'],
    ruleFormula: '-ed 形容词修饰人的感受（felt relaxed），-ing 修饰物（a relaxing trip）',
  },
  interest: {
    targetForm: 'interested',
    baseHint: 'interest',
    promptTemplate: 'Many Grade 8 students are deeply ____ in space robotics.',
    zhCue: '许多八年级学生对太空机器人技术抱有浓厚兴趣。',
    distractors: ['interesting', 'interest', 'interests'],
    ruleFormula: '固定搭配 be interested in（人对……感兴趣），不用 interesting',
  },
  strange: {
    targetForm: 'stranger',
    baseHint: 'strange',
    promptTemplate: 'A kind ____ showed us the way to the nearest metro station.',
    zhCue: '一位热心的陌生人给我们指了去最近地铁站的路。',
    distractors: ['strange', 'strangely', 'strangest'],
    ruleFormula: '冠词 A + kind + 可数名词单数：strange → stranger（陌生人）',
  },
  scenery: {
    targetForm: 'scenery',
    baseHint: 'scenery',
    promptTemplate: 'Look! How breathtaking the mountain ____ in autumn is!',
    zhCue: '看！秋天的山间风景是多么令人惊叹啊！',
    distractors: ['sceneries', 'a scenery', 'many scenery'],
    ruleFormula: 'scenery 为不可数名词，没有复数形式，也不能加 a / many',
  },
  nothing: {
    targetForm: 'nothing special',
    baseHint: 'nothing / special',
    promptTemplate: 'I checked the old box, and there was ____ inside.',
    zhCue: '我检查了这个旧盒子，里面没有什么特别的东西。',
    distractors: ['special nothing', 'something special', 'anything special'],
    ruleFormula: '形容词修饰复合不定代词必须后置（nothing special），且本身表否定含义',
  },
  somewhere: {
    targetForm: 'somewhere quiet',
    baseHint: 'somewhere / quiet',
    promptTemplate: 'Let’s find ____ to read our English storybooks this afternoon.',
    zhCue: '今天下午我们找个安静的地方读英语故事书吧。',
    distractors: ['quiet somewhere', 'anywhere quiet', 'nowhere quiet'],
    ruleFormula: '肯定建议句用 somewhere，且形容词必须后置 → somewhere quiet',
  },
  because: {
    targetForm: 'because',
    baseHint: 'because / so',
    promptTemplate: 'Mia arrived early ____ she wanted to preview the new dialogue.',
    zhCue: '米娅来得很早，因为她想预习新对话。',
    distractors: ['so', 'because so', 'but'],
    ruleFormula: '前果后因用 because；英语中 because 与 so 绝对不能连用',
  },
  although: {
    targetForm: 'Although',
    baseHint: 'although / but',
    promptTemplate: '____ the reading passage was long, Ben located every evidence clue.',
    zhCue: '虽然阅读短文很长，但本精准定位了每一条证据线索。',
    distractors: ['Although...but', 'Because', 'So'],
    ruleFormula: '表让步“虽然”用 Although，英语铁律：although 与 but 不能同时出现',
  },
  however: {
    targetForm: 'However',
    baseHint: 'however / but',
    promptTemplate: 'The math problem looked tricky. ____, Clara solved it step by step.',
    zhCue: '这道数学题看起来很棘手。然而，克拉拉一步步解开了它。',
    distractors: ['Because', 'So', 'Unless'],
    ruleFormula: '句首独立转折且后有逗号，必须用副词 However（不能用连词 but 后加逗号）',
  },
  usually: {
    targetForm: 'watches',
    baseHint: 'watch',
    promptTemplate: 'My brother usually ____ science documentaries on Friday evening.',
    zhCue: '我哥哥通常在周五晚上看科学纪录片。',
    distractors: ['watch', 'watched', 'watching'],
    ruleFormula: '频度副词 usually 触发一般现在时，第三人称单数主语 watch → watches',
  },
};

const IRREGULAR_STEM_FORMS: Record<string, readonly string[]> = {
  buy: ['bought', 'buys', 'buying'],
  bring: ['brought', 'brings', 'bringing'],
  teach: ['taught', 'teaches', 'teaching'],
  catch: ['caught', 'catches', 'catching'],
  fight: ['fought', 'fights', 'fighting'],
  forget: ['forgot', 'forgotten', 'forgets', 'forgetting'],
  spend: ['spent', 'spends', 'spending'],
  decide: ['decided', 'decides', 'deciding'],
  practice: ['practiced', 'practices', 'practicing'],
  improve: ['improved', 'improves', 'improving'],
  remember: ['remembered', 'remembers', 'remembering'],
  scarf: ['scarves', 'scarfs'],
  easy: ['easily', 'easier', 'easiest'],
  happy: ['happily', 'happier', 'happiest'],
  good: ['better', 'best', 'well'],
  bad: ['worse', 'worst', 'badly'],
  far: ['farther', 'farthest', 'further', 'furthest'],
  many: ['more', 'most'],
  much: ['more', 'most'],
  little: ['less', 'least'],
  slim: ['slimmer', 'slimmest', 'slimmed', 'slimming'],
  first: ['1st'],
  second: ['2nd'],
  third: ['3rd'],
  go: ['went', 'gone', 'goes', 'going'],
  come: ['came', 'comes', 'coming'],
  overcome: ['overcame', 'overcomes', 'overcoming'],
  become: ['became', 'becomes', 'becoming'],
  see: ['saw', 'seen', 'sees', 'seeing'],
  eat: ['ate', 'eaten', 'eats', 'eating'],
  take: ['took', 'taken', 'takes', 'taking'],
  make: ['made', 'makes', 'making'],
  give: ['gave', 'given', 'gives', 'giving'],
  write: ['wrote', 'written', 'writes', 'writing'],
  read: ['reads', 'reading'],
  speak: ['spoke', 'spoken', 'speaks', 'speaking'],
  feel: ['felt', 'feels', 'feeling'],
  find: ['found', 'finds', 'finding'],
  keep: ['kept', 'keeps', 'keeping'],
  leave: ['left', 'leaves', 'leaving'],
  meet: ['met', 'meets', 'meeting'],
  win: ['won', 'wins', 'winning'],
  lose: ['lost', 'loses', 'losing'],
  choose: ['chose', 'chosen', 'chooses', 'choosing'],
  grow: ['grew', 'grown', 'grows', 'growing'],
  know: ['knew', 'known', 'knows', 'knowing'],
  swim: ['swam', 'swum', 'swims', 'swimming'],
  run: ['ran', 'runs', 'running'],
  sit: ['sat', 'sits', 'sitting'],
  stand: ['stood', 'stands', 'standing'],
  understand: ['understood', 'understands', 'understanding'],
  tell: ['told', 'tells', 'telling'],
  sell: ['sold', 'sells', 'selling'],
  wear: ['wore', 'worn', 'wears', 'wearing'],
  hear: ['heard', 'hears', 'hearing'],
  build: ['built', 'builds', 'building'],
  send: ['sent', 'sends', 'sending'],
  sleep: ['slept', 'sleeps', 'sleeping'],
  oversleep: ['overslept', 'oversleeps', 'oversleeping'],
  fly: ['flew', 'flown', 'flies', 'flying'],
  fall: ['fell', 'fallen', 'falls', 'falling'],
  draw: ['drew', 'drawn', 'draws', 'drawing'],
  break: ['broke', 'broken', 'breaks', 'breaking'],
  sing: ['sang', 'sung', 'sings', 'singing'],
  begin: ['began', 'begun', 'begins', 'beginning'],
  drink: ['drank', 'drunk', 'drinks', 'drinking'],
  drive: ['drove', 'driven', 'drives', 'driving'],
  ride: ['rode', 'ridden', 'rides', 'riding'],
  rise: ['rose', 'risen', 'rises', 'rising'],
  hide: ['hid', 'hidden', 'hides', 'hiding'],
  wake: ['woke', 'woken', 'wakes', 'waking'],
  steal: ['stole', 'stolen', 'steals', 'stealing'],
  freeze: ['froze', 'frozen', 'freezes', 'freezing'],
  shake: ['shook', 'shaken', 'shakes', 'shaking'],
  blow: ['blew', 'blown', 'blows', 'blowing'],
  throw: ['threw', 'thrown', 'throws', 'throwing'],
  show: ['showed', 'shown', 'shows', 'showing'],
  hang: ['hung', 'hanged', 'hangs', 'hanging'],
  dig: ['dug', 'digs', 'digging'],
  stick: ['stuck', 'sticks', 'sticking'],
  hold: ['held', 'holds', 'holding'],
  lead: ['led', 'leads', 'leading'],
  feed: ['fed', 'feeds', 'feeding'],
  pay: ['paid', 'pays', 'paying'],
  say: ['said', 'says', 'saying'],
  lay: ['laid', 'lays', 'laying'],
  lie: ['lay', 'lain', 'lied', 'lies', 'lying'],
  think: ['thought', 'thinks', 'thinking'],
  mean: ['meant', 'means', 'meaning'],
  dream: ['dreamt', 'dreamed', 'dreams', 'dreaming'],
  learn: ['learnt', 'learned', 'learns', 'learning'],
  burn: ['burnt', 'burned', 'burns', 'burning'],
  smell: ['smelt', 'smelled', 'smells', 'smelling'],
  spell: ['spelt', 'spelled', 'spells', 'spelling'],
  lend: ['lent', 'lends', 'lending'],
  bend: ['bent', 'bends', 'bending'],
  sweep: ['swept', 'sweeps', 'sweeping'],
  deal: ['dealt', 'deals', 'dealing'],
  shine: ['shone', 'shined', 'shines', 'shining'],
  shoot: ['shot', 'shoots', 'shooting'],
  beat: ['beaten', 'beats', 'beating'],
  get: ['got', 'gotten', 'gets', 'getting'],
  have: ['had', 'has', 'having'],
  do: ['did', 'done', 'does', 'doing'],
  be: ['am', 'is', 'are', 'was', 'were', 'been', 'being'],
  child: ['children'],
  foot: ['feet'],
  tooth: ['teeth'],
  mouse: ['mice'],
  man: ['men'],
  woman: ['women'],
  person: ['people'],
  leaf: ['leaves'],
  knife: ['knives'],
  life: ['lives'],
  wife: ['wives'],
  shelf: ['shelves'],
  wolf: ['wolves'],
  potato: ['potatoes'],
  tomato: ['tomatoes'],
  hero: ['heroes'],
};

function isVowel(ch: string): boolean {
  return 'aeiou'.includes(ch.toLowerCase());
}

function makeRegularPast(verb: string): string {
  const v = verb.toLowerCase();
  if (v.endsWith('e')) return `${v}d`;
  if (v.length >= 2 && v.endsWith('y') && !isVowel(v[v.length - 2])) {
    return `${v.slice(0, -1)}ied`;
  }
  return `${v}ed`;
}

function makeRegularIng(verb: string): string {
  const v = verb.toLowerCase();
  if (v.endsWith('ie')) return `${v.slice(0, -2)}ying`;
  if (v.endsWith('e') && !v.endsWith('ee')) return `${v.slice(0, -1)}ing`;
  return `${v}ing`;
}

function makeRegularThirdPerson(verb: string): string {
  const v = verb.toLowerCase();
  if (/(s|sh|ch|x|o)$/.test(v)) return `${v}es`;
  if (v.length >= 2 && v.endsWith('y') && !isVowel(v[v.length - 2])) {
    return `${v.slice(0, -1)}ies`;
  }
  return `${v}s`;
}

function makeRegularPlural(noun: string): string {
  const n = noun.toLowerCase();
  if (/(s|sh|ch|x|o)$/.test(n)) return `${n}es`;
  if (n.length >= 2 && n.endsWith('y') && !isVowel(n[n.length - 2])) {
    return `${n.slice(0, -1)}ies`;
  }
  if (n.endsWith('f') && !n.endsWith('ff')) return `${n.slice(0, -1)}ves`;
  return `${n}s`;
}

function expandSingleWordForms(token: string): string[] {
  const lower = token.trim().toLowerCase();
  const forms = new Set<string>([lower]);
  if (!/^[a-z]+$/.test(lower)) {
    return Array.from(forms);
  }
  const irregular = IRREGULAR_STEM_FORMS[lower];
  if (irregular) {
    for (const f of irregular) forms.add(f);
  }
  forms.add(makeRegularPast(lower));
  forms.add(makeRegularIng(lower));
  forms.add(makeRegularThirdPerson(lower));
  forms.add(makeRegularPlural(lower));
  forms.add(`${lower}s`);

  // Short CVC doubled-consonant inflections (e.g. slim -> slimmer/slimmest, plan -> planned/planning)
  if (
    lower.length >= 3 &&
    /^[a-z]*[^aeiou][aeiou][bcdfghjklmnpqrstvz]$/.test(lower)
  ) {
    const lastChar = lower[lower.length - 1];
    forms.add(`${lower}${lastChar}ed`);
    forms.add(`${lower}${lastChar}ing`);
    forms.add(`${lower}${lastChar}er`);
    forms.add(`${lower}${lastChar}est`);
  }

  if (lower.endsWith('y') && lower.length > 3 && !isVowel(lower[lower.length - 2])) {
    forms.add(`${lower.slice(0, -1)}ily`);
    forms.add(`${lower.slice(0, -1)}ier`);
    forms.add(`${lower.slice(0, -1)}iest`);
  } else if (lower.endsWith('e')) {
    forms.add(`${lower}r`);
    forms.add(`${lower}st`);
    forms.add(`${lower}ly`);
    if (lower.length > 3) forms.add(`${lower.slice(0, -1)}ly`);
  } else {
    forms.add(`${lower}ly`);
    forms.add(`${lower}er`);
    forms.add(`${lower}est`);
  }

  return Array.from(forms);
}

function buildStemFormsForLeakGuard(word: string): string[] {
  const clean = word.trim();
  const lower = clean.toLowerCase();
  const forms = new Set<string>([clean, lower]);

  if (/^[a-z]+$/.test(lower)) {
    for (const f of expandSingleWordForms(lower)) {
      forms.add(f);
    }
  } else if (/^[a-z]+(?:-[a-z]+)+$/.test(lower)) {
    // Hyphenated compound (e.g. push-up -> push-ups, passer-by -> passers-by)
    const parts = lower.split('-');
    const lastIdx = parts.length - 1;
    for (const tailForm of expandSingleWordForms(parts[lastIdx])) {
      forms.add([...parts.slice(0, lastIdx), tailForm].join('-'));
    }
    for (const headForm of expandSingleWordForms(parts[0])) {
      forms.add([headForm, ...parts.slice(1)].join('-'));
    }
  } else if (/\s+/.test(lower)) {
    // Multi-word phrase (e.g. "pack up" -> "packed up", "take photos" -> "took photos")
    const tokens = lower.split(/\s+/).filter(Boolean);
    if (tokens.length >= 2) {
      if (/^[a-z]+$/.test(tokens[0])) {
        const rest = tokens.slice(1).join(' ');
        for (const headForm of expandSingleWordForms(tokens[0])) {
          forms.add(`${headForm} ${rest}`);
        }
      }
      const lastTok = tokens[tokens.length - 1];
      if (/^[a-z]+$/.test(lastTok)) {
        const prefix = tokens.slice(0, -1).join(' ');
        for (const tailForm of expandSingleWordForms(lastTok)) {
          forms.add(`${prefix} ${tailForm}`);
        }
      }
    }
  }

  // Sort longest first so multi-char inflections replace cleanly before shorter stems
  return Array.from(forms).sort((a, b) => b.length - a.length);
}

/**
 * Produces a guaranteed authentic, complete, leak-free context cloze sentence for `word`:
 * 1. ALWAYS uses the authentic textbook `word.example` / `word.exampleZh` (zero generic Mad-Libs).
 * 2. Reliably blanks ALL morphological forms (regular, irregular, CVC-doubled, hyphenated,
 *    multi-word phrases, placeholders, and safe fallback to `word.exampleBlank`) so `sentence`
 *    always contains a clean `____` blank and never leaks the target word.
 * 3. Applies safe name/weekday surface variation when `seed > 0` while keeping English and
 *    Chinese translations 100% aligned.
 */
export function buildCleanContextBlank(
  word: VocabWord,
  seed?: number
): { sentence: string; zhCue: string; matchedForm: string; frameIndex: number } {
  const safeSeed =
    typeof seed === 'number' && Number.isFinite(seed)
      ? Math.max(0, Math.floor(seed)) >>> 0
      : nextEntropySeed(`ctx:${word.id}`);

  const cleanWord = (word.word || '').trim();
  const forms = buildStemFormsForLeakGuard(cleanWord);
  const rawExample = (word.example || '').replace(/\s*\(___+\)\s*$/, '').trim();
  const rawExampleBlank = (word.exampleBlank || '').trim();
  let baseBlank = rawExample || rawExampleBlank.replace(/\s*\(___+\)\s*$/, '').trim();
  let matchedForm = cleanWord;

  let blanked = false;
  for (const f of forms) {
    if (!f) continue;
    const reSingle = new RegExp(`\\b${escapeRegExp(f)}\\b`, 'i');
    const match = baseBlank.match(reSingle);
    if (match) {
      if (!blanked) matchedForm = match[0];
      baseBlank = baseBlank.replace(new RegExp(`\\b${escapeRegExp(f)}\\b`, 'gi'), '____');
      blanked = true;
    }
  }

  // Handle placeholder phrases like "take one's breath away" or "remind sb. of sth."
  if (!blanked && /\b(?:one['’]s|sb\.['’]s|sb\.|sth\.)\b/i.test(cleanWord)) {
    const parts = cleanWord.split(/\s+/).map((tok, idx) => {
      if (/^(?:one['’]s|sb\.['’]s)$/i.test(tok)) {
        return "(?:my|your|his|her|its|our|their|[a-z]+['’]s)";
      }
      if (/^(?:sb\.|sth\.)$/i.test(tok)) {
        return '[a-z]+(?:\\s+[a-z]+){0,2}';
      }
      if (idx === 0 && /^[a-z]+$/i.test(tok)) {
        const verbForms = expandSingleWordForms(tok)
          .sort((a, b) => b.length - a.length)
          .map(escapeRegExp);
        return `(?:${verbForms.join('|')})`;
      }
      return escapeRegExp(tok);
    });
    const phraseRe = new RegExp(`\\b${parts.join('\\s+')}\\b`, 'i');
    const m = baseBlank.match(phraseRe);
    if (m) {
      matchedForm = m[0];
      baseBlank = baseBlank.replace(new RegExp(`\\b${parts.join('\\s+')}\\b`, 'gi'), '____');
      blanked = true;
    }
  }

  // Fallback to authentic inline `word.exampleBlank` if direct form matching missed
  const hasInlineExBlank =
    rawExampleBlank.includes('___') && !/\(___+\)\s*$/.test(rawExampleBlank);
  if (!blanked && hasInlineExBlank) {
    const blankParts = rawExampleBlank.split(/___+/);
    if (blankParts.length === 2 && rawExample) {
      const prefix = blankParts[0];
      const suffix = blankParts[1];
      if (
        rawExample.toLowerCase().startsWith(prefix.toLowerCase()) &&
        rawExample.toLowerCase().endsWith(suffix.toLowerCase())
      ) {
        const extracted = rawExample
          .slice(prefix.length, rawExample.length - suffix.length)
          .trim();
        if (extracted) matchedForm = extracted;
      }
    }
    baseBlank = rawExampleBlank.replace(/___+/g, '____');
    for (const f of forms) {
      if (!f) continue;
      const reGlobal = new RegExp(`\\b${escapeRegExp(f)}\\b`, 'gi');
      if (reGlobal.test(baseBlank)) {
        baseBlank = baseBlank.replace(reGlobal, '____');
      }
    }
    blanked = baseBlank.includes('____');
  }

  // Compound-word fallback (e.g. "storm" inside "rainstorm") when an authentic example exists
  if (!blanked && /^[a-z]{3,}$/i.test(cleanWord) && baseBlank) {
    const compoundRe = new RegExp(`\\b[a-z]*${escapeRegExp(cleanWord)}[a-z]*\\b`, 'i');
    if (compoundRe.test(baseBlank)) {
      baseBlank = baseBlank.replace(
        new RegExp(`\\b[a-z]*${escapeRegExp(cleanWord)}[a-z]*\\b`, 'gi'),
        '____'
      );
      matchedForm = cleanWord;
      blanked = true;
    }
  }

  // Final leak-guard normalization: collapse any legacy underscores to clean `____`
  baseBlank = baseBlank.replace(/_{3,}/g, '____');

  // Apply safe name/weekday surface variation while keeping English sentence and Chinese translation aligned
  const forbidden = new Set<string>([cleanWord, matchedForm]);
  const mappings = buildSurfaceMappings(baseBlank, safeSeed, forbidden);
  const variedTextbook = applyMappingsToText(baseBlank, mappings);

  const rawZhCue = (word.exampleZh || '').trim() || (word.zh || '').trim();
  const syncedZhCue =
    sanitizeChildCopy(applyMappingsToZh(rawZhCue, mappings)) ||
    sanitizeChildCopy(word.zh || '') ||
    '结合完整句意选出正确单词';

  const finalSentence = variedTextbook.includes('____')
    ? variedTextbook
    : rawExample
      ? `${rawExample} (____)`
      : `____ (${word.zh})`;

  return {
    sentence: finalSentence,
    zhCue: syncedZhCue,
    matchedForm: matchedForm || cleanWord,
    frameIndex: 0,
  };
}

/**
 * Selects the next vocabulary transfer modality for a word:
 * - Prioritizes modalities NOT yet passed in `record.modalitiesPassed`
 * - Strictly avoids repeating `record.lastModality` or `opts.avoidModality`
 * - Escalates smoothly from recognition into productive & structural transfer
 */
export function selectNextVocabModality(
  record?: VocabMasteryRecord,
  opts?: {
    avoidModality?: VocabModality;
    allowedModalities?: readonly VocabModality[];
    seed?: number;
  }
): VocabModality {
  const allowed =
    opts?.allowedModalities && opts.allowedModalities.length > 0
      ? opts.allowedModalities
      : ALL_VOCAB_MODALITIES;

  const passed = new Set<VocabModality>(record?.modalitiesPassed || []);
  const avoid = new Set<VocabModality>();
  if (record?.lastModality) avoid.add(record.lastModality);
  if (opts?.avoidModality) avoid.add(opts.avoidModality);

  const seed =
    typeof opts?.seed === 'number' && Number.isFinite(opts.seed)
      ? (Math.abs(Math.floor(opts.seed)) || 1) >>> 0
      : nextEntropySeed(`mod:${record?.wordId || 'new'}:${passed.size}`);
  const rng = mulberry32(seed);

  // 1. Unverified modalities not matching last/avoid modality
  const unverifiedFresh = allowed.filter((m) => !passed.has(m) && !avoid.has(m));
  if (unverifiedFresh.length > 0) {
    // If student already passed 1 recognition modality, strongly prefer productive transfer next!
    const productiveUnverified = unverifiedFresh.filter((m) =>
      PRODUCTIVE_VOCAB_MODALITIES.includes(m)
    );
    const bucket =
      passed.size >= 1 && productiveUnverified.length > 0 ? productiveUnverified : unverifiedFresh;
    return bucket[Math.floor(rng() * bucket.length)];
  }

  // 2. Any allowed modality different from last/avoid
  const nonRepeat = allowed.filter((m) => !avoid.has(m));
  if (nonRepeat.length > 0) {
    return nonRepeat[Math.floor(rng() * nonRepeat.length)];
  }

  return allowed[Math.floor(rng() * allowed.length)] || 'en2zh';
}

function matchInitialCase(candidate: string, reference: string): string {
  if (!candidate || !reference) return candidate;
  const startsUpper = /^[A-Z]/.test(reference) && !/^[A-Z]{2,}/.test(reference);
  if (startsUpper && /^[a-z]/.test(candidate)) {
    return candidate[0].toUpperCase() + candidate.slice(1);
  }
  return candidate;
}

function buildMorphQuestionInternal(
  word: VocabWord,
  pool: readonly VocabWord[],
  seed: number,
  avoidAnswerIndex?: number
): TransferVocabQuestion {
  const lower = word.word.trim().toLowerCase();

  const curated = CURATED_MORPH_RULES[lower];
  if (curated) {
    const cleanTemplate = curated.promptTemplate.replace(/_{3,}/g, '____');
    const mappings = buildSurfaceMappings(cleanTemplate, seed);
    const variedPrompt = applyMappingsToText(cleanTemplate, mappings);
    const syncedZhCue = sanitizeChildCopy(applyMappingsToZh(curated.zhCue, mappings));
    const shuffled = shuffleOptionsBalanced(
      [curated.targetForm, ...curated.distractors],
      0,
      `morph:${word.id}`,
      { avoidAnswerIndex, seed }
    );
    return {
      id: `tv-morph-${word.id}-${seed}`,
      wordId: word.id,
      word: word.word,
      sector: word.sector,
      modality: 'morph_form',
      modalityLabel: VOCAB_MODALITY_LABELS.morph_form,
      prompt: `${variedPrompt} (${curated.baseHint})`,
      subPrompt: `语境参考：${syncedZhCue}`,
      passageExcerpt: `${variedPrompt} (${curated.baseHint})`,
      ipa: word.ipa,
      audioText: word.word,
      silentBeforeAnswer: true,
      blindAudio: false,
      options: shuffled.options,
      answerIndex: shuffled.answerIndex,
      correctText: curated.targetForm,
      explanation: `${curated.ruleFormula}｜核心词：${word.word} ${word.ipa}（${word.zh}）`,
      tacticalTip: curated.ruleFormula,
      fingerprint: `vocab:${word.id}:morph_form:${curated.targetForm}:${seed % 7}`,
    };
  }

  // Authentic textbook inflection check: if word.example uses a genuinely inflected form
  // of word.word (e.g. slim -> slimmer, attend -> attended, push-up -> push-ups), test
  // that exact morphological transformation in its real textbook sentence!
  const ctx = buildCleanContextBlank(word, seed);
  const matchedLower = ctx.matchedForm.trim().toLowerCase();
  if (
    ctx.sentence.includes('____') &&
    matchedLower &&
    matchedLower !== lower &&
    /^[a-z]+(?:-[a-z]+)?$/.test(lower)
  ) {
    const candidatePool = Array.from(
      new Set([
        lower,
        ...expandSingleWordForms(lower.includes('-') ? lower.split('-').pop() || lower : lower).map(
          (f) => (lower.includes('-') ? `${lower.split('-').slice(0, -1).join('-')}-${f}` : f)
        ),
        `${lower}s`,
        `${lower}ed`,
        `${lower}ing`,
      ])
    )
      .filter((form) => form.toLowerCase() !== matchedLower)
      .map((form) => matchInitialCase(form, ctx.matchedForm));

    const uniqueDistractors: string[] = [];
    const seenOpt = new Set<string>([matchedLower]);
    for (const cand of candidatePool) {
      const k = cand.toLowerCase();
      if (!seenOpt.has(k)) {
        seenOpt.add(k);
        uniqueDistractors.push(cand);
      }
      if (uniqueDistractors.length >= 3) break;
    }

    if (uniqueDistractors.length === 3) {
      const shuffled = shuffleOptionsBalanced(
        [ctx.matchedForm, ...uniqueDistractors],
        0,
        `morph:${word.id}`,
        { avoidAnswerIndex, seed }
      );
      const cleanTip = sanitizeChildCopy(word.tip);
      return {
        id: `tv-morph-${word.id}-${seed}`,
        wordId: word.id,
        word: word.word,
        sector: word.sector,
        modality: 'morph_form',
        modalityLabel: VOCAB_MODALITY_LABELS.morph_form,
        prompt: `${ctx.sentence} (${word.word})`,
        subPrompt: `语境参考：${ctx.zhCue}`,
        passageExcerpt: `${ctx.sentence} (${word.word})`,
        ipa: word.ipa,
        audioText: word.word,
        silentBeforeAnswer: true,
        blindAudio: false,
        options: shuffled.options,
        answerIndex: shuffled.answerIndex,
        correctText: ctx.matchedForm,
        explanation: `完整例句：${word.example}（${ctx.zhCue}）｜原词 ${word.word} → 句中形态 ${ctx.matchedForm}｜${cleanTip}`,
        tacticalTip: cleanTip || `结合句意与语法结构确定 ${word.word} 的正确词形`,
        fingerprint: `vocab:${word.id}:morph_form:${matchedLower}`,
      };
    }
  }

  // Otherwise use authentic textbook contextual cloze (never nonsensical synthetic Mad-Libs!)
  return buildContextClozeInternal(word, pool, seed, avoidAnswerIndex, 'morph_form');
}

function buildUsageJudgeInternal(
  word: VocabWord,
  seed: number,
  avoidAnswerIndex?: number
): TransferVocabQuestion {
  const rng = mulberry32(seed);
  const male = MALE_NAMES[Math.floor(rng() * MALE_NAMES.length)];
  const female = FEMALE_NAMES[Math.floor(rng() * FEMALE_NAMES.length)];
  const day = WEEKDAYS[Math.floor(rng() * WEEKDAYS.length)];
  const lower = word.word.trim().toLowerCase();

  let correctSent = applySafeSurfaceVariation(word.example, seed);
  let wrongSents: [string, string, string];
  let ruleFormula = sanitizeChildCopy(word.tip);

  if (lower === 'because') {
    correctSent = `${male} stayed at home on ${day} because it rained heavily.`;
    wrongSents = [
      `Because it rained heavily, so ${male} stayed at home on ${day}.`,
      `${male} stayed at home because of it rained heavily on ${day}.`,
      `${male} stay at home yesterday because it rained heavily.`,
    ];
    ruleFormula = '铁律：because 与 so 绝对不能连用；because 后接完整句子，because of 后接名词/短语';
  } else if (lower === 'although') {
    correctSent = `Although the test was hard, ${female} stayed calm and finished it.`;
    wrongSents = [
      `Although the test was hard, but ${female} finished it on time.`,
      `Although ${female} tired, she finished the test on time.`,
      `${female} although finished the test on time, it was hard.`,
    ];
    ruleFormula = '铁律：although/though 与 but 绝对不能同时出现在同一句中！';
  } else if (lower === 'nothing' || lower === 'somewhere' || lower === 'anything' || lower === 'something') {
    const targetPhrase =
      lower === 'nothing'
        ? 'nothing special'
        : lower === 'somewhere'
          ? 'somewhere peaceful'
          : lower === 'anything'
            ? 'anything interesting'
            : 'something useful';
    const flipped = targetPhrase.split(' ').reverse().join(' ');
    correctSent =
      lower === 'anything'
        ? `Did ${male} find ${targetPhrase} in the museum on ${day}?`
        : `${female} found ${targetPhrase} during the trip on ${day}.`;
    wrongSents = [
      `${female} found ${flipped} during the trip on ${day}.`,
      `${male} didn’t found ${targetPhrase} during the trip.`,
      `${female} find ${targetPhrase} yesterday afternoon.`,
    ];
    ruleFormula = `核心规则：形容词修饰复合不定代词必须后置（${targetPhrase}），且助动词 didn’t 后动词用原形！`;
  } else if (lower === 'practice' || lower === 'spend') {
    correctSent =
      lower === 'practice'
        ? `${female} practices reading English aloud every ${day}.`
        : `${male} spends thirty minutes reviewing words every ${day}.`;
    wrongSents = [
      lower === 'practice'
        ? `${female} practices to read English aloud every ${day}.`
        : `${male} spends thirty minutes to review words every ${day}.`,
      lower === 'practice'
        ? `${female} practice reading English aloud every ${day}.`
        : `${male} spend thirty minutes reviewing words every ${day}.`,
      lower === 'practice'
        ? `${female} didn’t practiced reading English yesterday.`
        : `${male} didn’t spent any time reviewing words yesterday.`,
    ];
    ruleFormula =
      lower === 'practice'
        ? 'practice doing sth.（只能接 -ing）+ 三单主语加 s'
        : 'spend time doing sth.（人作主语，接 -ing，不能接 to do）';
  } else if (word.tip.includes('不可数')) {
    correctSent = `The natural ${word.word} in the park looks really amazing.`;
    wrongSents = [
      `There are many ${word.word}s in the park this autumn.`,
      `${male} saw a beautiful ${word.word} on ${day}.`,
      `How many ${word.word} did ${female} see there?`,
    ];
    ruleFormula = `${word.word} 为不可数名词：不能加 a/an，不能加复数 -s，也不能用 many/how many 修饰！`;
  } else {
    // General high-rigor syntax discrimination using the target word
    const safeSample =
      correctSent && correctSent.length >= 12
        ? correctSent
        : `${female} used "${word.word}" properly in her ${day} English report.`;
    correctSent = safeSample;
    wrongSents = [
      `${male} didn’t went to the library with ${word.word} notes yesterday.`,
      `Because ${female} practiced "${word.word}" hard, so she won the prize.`,
      `There are a new "${word.word}" card on ${male}’s desk right now.`,
    ];
    ruleFormula = `审清主谓一致、didn’t 后动词还原与 because/so 不连用铁律｜核心词：${word.word}（${word.zh}）`;
  }

  const shuffled = shuffleOptionsBalanced([correctSent, ...wrongSents], 0, `judge:${word.id}`, {
    avoidAnswerIndex,
    seed,
  });

  return {
    id: `tv-judge-${word.id}-${seed}`,
    wordId: word.id,
    word: word.word,
    sector: word.sector,
    modality: 'usage_judge',
    modalityLabel: VOCAB_MODALITY_LABELS.usage_judge,
    prompt: `语用排雷 · 选出包含目标词「${word.word}（${word.zh}）」且语法完全正确的一句：`,
    subPrompt: `${word.pos} · 排除 3 个初中高频语病陷阱`,
    ipa: word.ipa,
    audioText: word.word,
    silentBeforeAnswer: true,
    blindAudio: false,
    options: shuffled.options,
    answerIndex: shuffled.answerIndex,
    correctText: correctSent,
    explanation: `${ruleFormula}｜正确例句：${correctSent}`,
    tacticalTip: ruleFormula,
    fingerprint: `vocab:${word.id}:usage_judge:${male}:${day}`,
  };
}

function buildContextClozeInternal(
  word: VocabWord,
  pool: readonly VocabWord[],
  seed: number,
  avoidAnswerIndex?: number,
  modalityOverride: VocabModality = 'context_cloze'
): TransferVocabQuestion {
  const ctx = buildCleanContextBlank(word, seed);
  const distractors = pickSmartVocabDistractors(word, pool, 3, {
    modality: 'context_cloze',
    seed,
  });
  const answerToken = ctx.matchedForm || word.word;
  const shouldCapitalizeDistractors =
    ctx.sentence.startsWith('____') && /^[A-Z]/.test(answerToken);
  const distractorTokens = distractors.map((d) =>
    shouldCapitalizeDistractors ? matchInitialCase(d.word, answerToken) : d.word
  );
  const rawOptions = [answerToken, ...distractorTokens];
  const shuffled = shuffleOptionsBalanced(rawOptions, 0, `ctx:${word.id}`, {
    avoidAnswerIndex,
    seed,
  });
  const cleanTip = sanitizeChildCopy(word.tip);

  return {
    id: `tv-ctx-${word.id}-${seed}`,
    wordId: word.id,
    word: word.word,
    sector: word.sector,
    modality: modalityOverride,
    modalityLabel: VOCAB_MODALITY_LABELS[modalityOverride],
    prompt: ctx.sentence,
    subPrompt: `语境参考：${ctx.zhCue}`,
    passageExcerpt: ctx.sentence,
    ipa: word.ipa,
    audioText: word.word,
    silentBeforeAnswer: true,
    blindAudio: false,
    options: shuffled.options,
    answerIndex: shuffled.answerIndex,
    correctText: answerToken,
    explanation: `完整例句：${word.example}（${ctx.zhCue}）｜${cleanTip}`,
    tacticalTip: cleanTip,
    fingerprint: `vocab:${word.id}:${modalityOverride}:f${ctx.frameIndex}`,
  };
}

/**
 * Builds a complete, leak-free, POS-matched, position-balanced Transfer Vocabulary Question
 * across all 6 modalities (`en2zh`, `zh2en`, `audio_only`, `context_cloze`, `morph_form`, `usage_judge`).
 */
export function buildTransferVocabQuestion(
  word: VocabWord,
  pool: readonly VocabWord[],
  opts?: {
    modality?: VocabModality;
    record?: VocabMasteryRecord;
    avoidModality?: VocabModality;
    avoidAnswerIndex?: number;
    fallbackPool?: readonly VocabWord[];
    accountId?: string;
    seed?: number;
  }
): TransferVocabQuestion {
  const seed =
    typeof opts?.seed === 'number' && Number.isFinite(opts.seed)
      ? (Math.abs(Math.floor(opts.seed)) || 1) >>> 0
      : nextEntropySeed(`tv:${word.id}`);

  const modality =
    opts?.modality ||
    selectNextVocabModality(opts?.record, {
      avoidModality: opts?.avoidModality,
      seed,
    });

  if (opts?.accountId) {
    recordDynamicMutationServed(opts.accountId, 1);
  }

  const effectivePool = pool.length >= 4 ? pool : opts?.fallbackPool || pool;

  if (modality === 'morph_form') {
    return buildMorphQuestionInternal(word, effectivePool, seed, opts?.avoidAnswerIndex);
  }

  if (modality === 'usage_judge') {
    return buildUsageJudgeInternal(word, seed, opts?.avoidAnswerIndex);
  }

  if (modality === 'context_cloze') {
    return buildContextClozeInternal(word, effectivePool, seed, opts?.avoidAnswerIndex);
  }

  const distractors = pickSmartVocabDistractors(word, effectivePool, 3, {
    modality,
    fallbackPool: opts?.fallbackPool,
    seed,
  });

  if (modality === 'audio_only') {
    // True blind phonetic decoding: English text hidden until answered!
    const askEnglishSpelling = seed % 2 === 1;
    const correctText = askEnglishSpelling ? word.word : word.zh;
    const rawOpts = askEnglishSpelling
      ? [word.word, ...distractors.map((d) => d.word)]
      : [word.zh, ...distractors.map((d) => d.zh)];
    const shuffled = shuffleOptionsBalanced(rawOpts, 0, `audio:${word.id}`, {
      avoidAnswerIndex: opts?.avoidAnswerIndex,
      seed,
    });
    const cleanTip = sanitizeChildCopy(word.tip);
    return {
      id: `tv-aud-${word.id}-${seed}`,
      wordId: word.id,
      word: word.word,
      sector: word.sector,
      modality: 'audio_only',
      modalityLabel: VOCAB_MODALITY_LABELS.audio_only,
      prompt: '听声辨词 · 点击喇叭重听后锁定目标',
      subPrompt: askEnglishSpelling
        ? `盲听破译 · ${word.pos} · 选出你听到的正确英文单词`
        : `盲听破译 · ${word.pos} · 选出你听到的中文释义`,
      ipa: undefined, // Strictly hidden before answer to prevent reading instead of listening!
      audioText: word.word,
      silentBeforeAnswer: false,
      blindAudio: true,
      options: shuffled.options,
      answerIndex: shuffled.answerIndex,
      correctText,
      explanation: `${word.word} ${word.ipa}（${word.pos} ${word.zh}）｜${cleanTip}`,
      tacticalTip: cleanTip,
      fingerprint: `vocab:${word.id}:audio_only:${askEnglishSpelling ? 'en' : 'zh'}`,
    };
  }

  if (modality === 'zh2en') {
    const rawOpts = [word.word, ...distractors.map((d) => d.word)];
    const shuffled = shuffleOptionsBalanced(rawOpts, 0, `zh2en:${word.id}`, {
      avoidAnswerIndex: opts?.avoidAnswerIndex,
      seed,
    });
    return {
      id: `tv-z2e-${word.id}-${seed}`,
      wordId: word.id,
      word: word.word,
      sector: word.sector,
      modality: 'zh2en',
      modalityLabel: VOCAB_MODALITY_LABELS.zh2en,
      prompt: word.zh,
      subPrompt: `汉译锁词 · ${word.pos} · 静默选择唯一匹配英文`,
      ipa: undefined,
      audioText: word.word,
      silentBeforeAnswer: true,
      blindAudio: false,
      options: shuffled.options,
      answerIndex: shuffled.answerIndex,
      correctText: word.word,
      explanation: `${word.word} ${word.ipa}（${word.pos} ${word.zh}）｜${word.tip}`,
      tacticalTip: word.tip,
      fingerprint: `vocab:${word.id}:zh2en`,
    };
  }

  // Default: en2zh (POS- & shape-matched Chinese distractors + balanced position!)
  const rawOpts = [word.zh, ...distractors.map((d) => d.zh)];
  const shuffled = shuffleOptionsBalanced(rawOpts, 0, `en2zh:${word.id}`, {
    avoidAnswerIndex: opts?.avoidAnswerIndex,
    seed,
  });
  return {
    id: `tv-e2z-${word.id}-${seed}`,
    wordId: word.id,
    word: word.word,
    sector: word.sector,
    modality: 'en2zh',
    modalityLabel: VOCAB_MODALITY_LABELS.en2zh,
    prompt: word.word,
    subPrompt: `声形辨义 · ${word.pos} · 选出最准确中文释义`,
    ipa: word.ipa,
    audioText: word.word,
    silentBeforeAnswer: false,
    blindAudio: false,
    options: shuffled.options,
    answerIndex: shuffled.answerIndex,
    correctText: word.zh,
    explanation: `${word.word} ${word.ipa}（${word.pos} ${word.zh}）｜${word.tip}`,
    tacticalTip: word.tip,
    fingerprint: `vocab:${word.id}:en2zh`,
  };
}

/**
 * Generates an ISOMORPHIC VARIANT re-test for a missed vocabulary word:
 * - Strictly switches to a DIFFERENT modality than `missedModality`
 * - Strictly avoids `missedAnswerIndex`
 * - Uses fresh POS-matched distractors & varied sentence frames (ZERO verbatim echo replay!)
 */
export function buildIsomorphicVocabRetest(
  word: VocabWord,
  pool: readonly VocabWord[],
  missedModality: VocabModality,
  opts?: {
    missedAnswerIndex?: number;
    fallbackPool?: readonly VocabWord[];
    accountId?: string;
    seed?: number;
  }
): TransferVocabQuestion {
  const transferPriorityByMiss: Record<VocabModality, readonly VocabModality[]> = {
    en2zh: ['context_cloze', 'audio_only', 'zh2en'],
    zh2en: ['context_cloze', 'morph_form', 'audio_only'],
    audio_only: ['context_cloze', 'zh2en', 'morph_form'],
    context_cloze: ['morph_form', 'usage_judge', 'audio_only'],
    morph_form: ['usage_judge', 'context_cloze', 'zh2en'],
    usage_judge: ['morph_form', 'context_cloze', 'zh2en'],
  };

  const seed =
    typeof opts?.seed === 'number' && Number.isFinite(opts.seed)
      ? (Math.abs(Math.floor(opts.seed)) || 1) >>> 0
      : nextEntropySeed(`retest:${word.id}:${missedModality}`);
  const candidates = transferPriorityByMiss[missedModality] || ['context_cloze', 'audio_only'];
  const nextModality = candidates[seed % candidates.length];

  return buildTransferVocabQuestion(word, pool, {
    modality: nextModality,
    avoidModality: missedModality,
    avoidAnswerIndex: opts?.missedAnswerIndex,
    fallbackPool: opts?.fallbackPool,
    accountId: opts?.accountId,
    seed,
  });
}

// ============================================================================
// CROSS-MODAL CONCEPT TRANSFER MASTERY PROOF & PARENT TELEMETRY
// ============================================================================

/**
 * Classifies a vocabulary word's true mastery tier:
 * - `unseen`: zero correct hits
 * - `exposed` (仅初见): passed only 1 modality / single lucky click (never inflated to mastered!)
 * - `transfer_verified` (跨题型验证): >= 2 distinct modalities including >= 1 productive/transfer mode
 * - `mastered` (跨日真掌握): >= 3 distinct modalities OR >= 2 modalities across >= 2 calendar days
 */
export function classifyVocabTransferMastery(record?: VocabMasteryRecord): TransferMasteryTier {
  if (!record) return 'unseen';
  const totalHits = (record.recognitionHits || 0) + (record.spellingHits || 0);
  const modalities = new Set<VocabModality>(record.modalitiesPassed || []);
  const days = new Set<string>(record.distinctDaysPassed || []);

  // Backward-compatible inference for legacy saves created before v18 modality arrays
  if (modalities.size === 0) {
    if (record.recognitionHits > 0) modalities.add('en2zh');
    if (record.spellingHits > 0) modalities.add('zh2en');
  }

  if (totalHits === 0 && modalities.size === 0) return 'unseen';

  const hasProductive = Array.from(modalities).some((m) =>
    PRODUCTIVE_VOCAB_MODALITIES.includes(m)
  );

  // Strict multi-modal / multi-day proof for True Mastered
  if (
    modalities.size >= 3 ||
    (modalities.size >= 2 && hasProductive && days.size >= 2)
  ) {
    return 'mastered';
  }

  // Verified cross-modal transfer (>= 2 distinct modalities + >= 1 productive, OR isomorphic recovery)
  if (
    (modalities.size >= 2 && hasProductive) ||
    ((record.isomorphicRetestPassed || 0) >= 1 && hasProductive)
  ) {
    return 'transfer_verified';
  }

  return 'exposed';
}

/**
 * Persists a verified concept pass (vocab or parametric grammar rule) for Parent Dashboard
 * "真掌握 vs 仅初见" transfer telemetry.
 */
export function recordConceptTransferPass(
  accountId: string,
  payload: {
    conceptId: string;
    conceptType: 'vocab' | 'grammar';
    modalityOrFormat: string;
    fingerprint: string;
    isIsomorphicRetest?: boolean;
    todayKey?: string;
  }
): void {
  if (!payload.conceptId?.trim()) return;
  const store = loadTransferStore(accountId);
  const key = `${payload.conceptType}:${payload.conceptId.trim()}`;
  const today = payload.todayKey || getTodayIsoDate();
  const prev = store.concepts[key] || {
    conceptId: payload.conceptId.trim(),
    conceptType: payload.conceptType,
    distinctFingerprints: [],
    modalitiesOrFormats: [],
    distinctDays: [],
    isomorphicRecoveries: 0,
    lastPassedAt: 0,
  };

  if (payload.fingerprint && !prev.distinctFingerprints.includes(payload.fingerprint)) {
    prev.distinctFingerprints = [...prev.distinctFingerprints, payload.fingerprint].slice(-12);
  }
  if (payload.modalityOrFormat && !prev.modalitiesOrFormats.includes(payload.modalityOrFormat)) {
    prev.modalitiesOrFormats = [...prev.modalitiesOrFormats, payload.modalityOrFormat].slice(-8);
  }
  if (today && !prev.distinctDays.includes(today)) {
    prev.distinctDays = [...prev.distinctDays, today].slice(-14);
  }
  if (payload.isIsomorphicRetest) {
    prev.isomorphicRecoveries += 1;
  }
  prev.lastPassedAt = Date.now();

  store.concepts[key] = prev;
  store.updatedAt = Date.now();
  saveTransferStore(accountId, store);
}

/**
 * Increments the count of dynamic anti-memorization variants served to an account.
 */
export function recordDynamicMutationServed(accountId: string, count = 1): void {
  if (count <= 0) return;
  const store = loadTransferStore(accountId);
  store.dynamicMutationsServed += Math.floor(count);
  store.updatedAt = Date.now();
  saveTransferStore(accountId, store);
}

/**
 * Records a 4-choice grammar recognition attempt (for separating passive recognition vs active production).
 */
export function recordGrammarRecognitionAttempt(
  accountId: string,
  payload: { moduleId: string; ruleId: string; correct: boolean }
): void {
  const store = loadTransferStore(accountId);
  store.grammarRecognitionAttempts += 1;
  if (payload.correct) {
    store.grammarRecognitionHits += 1;
  }
  store.updatedAt = Date.now();
  saveTransferStore(accountId, store);
}

/**
 * Records an active grammar production attempt (Tap-to-Build sentence assembly or 2-step sentence surgery).
 * Passing a production task also strengthens the concept's cross-format transfer mastery record!
 */
export function recordGrammarProductionAttempt(
  accountId: string,
  payload: {
    moduleId: string;
    ruleId: string;
    taskType: 'sentence_build' | 'sentence_surgery';
    correct: boolean;
  }
): void {
  const store = loadTransferStore(accountId);
  store.grammarProductionAttempts += 1;
  if (payload.correct) {
    store.grammarProductionHits += 1;
  }
  store.updatedAt = Date.now();
  saveTransferStore(accountId, store);

  if (payload.correct) {
    const conceptId = (payload.ruleId || payload.moduleId || '').trim();
    if (conceptId) {
      recordConceptTransferPass(accountId, {
        conceptId,
        conceptType: 'grammar',
        modalityOrFormat: payload.taskType,
        fingerprint: `prod:${payload.moduleId}:${conceptId}:${payload.taskType}:${getTodayIsoDate()}`,
      });
    }
  }
}

// ============================================================================
// MASTERED GOLDEN SENTENCE NOTEBOOK (`apex_sentence_notebook_v1_<accountId>`)
// - Deduplicated by normalized English sentence, capped at 80 gems
// - Seeds 4 authentic golden sentences on `test` demo account; `aaa` & fresh accounts start at 0!
// ============================================================================

function normalizeSentenceKey(en: string): string {
  return (en || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function createDemoSentenceNotebook(): MasteredSentenceEntry[] {
  const now = Date.now();
  return [
    {
      id: 'snb-demo-1',
      en: 'Did you buy anything special for your family during the trip?',
      zh: '旅行期间你给家人买了什么特别的东西吗？',
      ruleLabel: '一般疑问句 any- + 形容词后置',
      moduleId: 'g8a-u1',
      chunkedSlash: 'Did you buy / anything special / for your family / during the trip?',
      savedAt: now - 3600 * 1000,
    },
    {
      id: 'snb-demo-2',
      en: 'Although the trail was steep, our team reached the top on time.',
      zh: '虽然山路很陡，但我们的小队还是按时登顶了。',
      ruleLabel: 'Although 引导让步从句（绝不连用 but）',
      moduleId: 'gram-pre-11',
      chunkedSlash: 'Although the trail was steep, / our team / reached the top / on time.',
      savedAt: now - 7200 * 1000,
    },
    {
      id: 'snb-demo-3',
      en: 'If it stays sunny tomorrow, we will practice together in the park.',
      zh: '如果明天天气晴朗，我们就在公园里一起练习。',
      ruleLabel: 'If 条件状语从句 · 主将从现',
      moduleId: 'g8a-u8',
      chunkedSlash: 'If it stays sunny tomorrow, / we will practice together / in the park.',
      savedAt: now - 14400 * 1000,
    },
    {
      id: 'snb-demo-4',
      en: 'My partner is much more careful than before when checking clues.',
      zh: '我的搭档在核对线索时比以前细心多了。',
      ruleLabel: 'much + 多音节形容词比较级',
      moduleId: 'g8a-u3',
      chunkedSlash: 'My partner / is much more careful / than before / when checking clues.',
      savedAt: now - 21600 * 1000,
    },
  ];
}

function sanitizeSentenceEntry(raw: unknown): MasteredSentenceEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<MasteredSentenceEntry>;
  const en = typeof obj.en === 'string' ? obj.en.trim().replace(/\s+/g, ' ') : '';
  if (!en) return null;
  return {
    id:
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim()
        : `snb-${hashString32(normalizeSentenceKey(en))}`,
    en,
    zh: typeof obj.zh === 'string' ? obj.zh.trim() : '',
    ruleLabel: typeof obj.ruleLabel === 'string' ? obj.ruleLabel.trim() : '高频句型',
    moduleId: typeof obj.moduleId === 'string' ? obj.moduleId.trim() : 'general',
    chunkedSlash:
      typeof obj.chunkedSlash === 'string' && obj.chunkedSlash.trim()
        ? obj.chunkedSlash.trim()
        : en,
    savedAt:
      typeof obj.savedAt === 'number' && Number.isFinite(obj.savedAt) ? obj.savedAt : Date.now(),
  };
}

/**
 * Loads the account's mastered golden sentence notebook (`apex_sentence_notebook_v1_<accountId>`).
 * Seeds 4 realistic golden sentences ONLY for the `test` preview account when uninitialized;
 * `aaa` and all fresh accounts strictly return `[]`.
 */
export function loadSentenceNotebook(accountId: string): MasteredSentenceEntry[] {
  const isDemo = sanitizeAccountId(accountId) === 'test';
  try {
    const ls = getLocalStorageSafe();
    if (!ls) return isDemo ? createDemoSentenceNotebook() : [];
    const raw = ls.getItem(sentenceNotebookKeyForAccount(accountId));
    if (!raw) return isDemo ? createDemoSentenceNotebook() : [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return isDemo ? createDemoSentenceNotebook() : [];
    const seen = new Set<string>();
    const clean: MasteredSentenceEntry[] = [];
    for (const item of parsed) {
      const entry = sanitizeSentenceEntry(item);
      if (!entry) continue;
      const key = normalizeSentenceKey(entry.en);
      if (seen.has(key)) continue;
      seen.add(key);
      clean.push(entry);
      if (clean.length >= MAX_NOTEBOOK_SENTENCES) break;
    }
    return clean;
  } catch {
    return isDemo ? createDemoSentenceNotebook() : [];
  }
}

/**
 * Saves a mastered sentence to the student's Golden Sentence Notebook.
 * Deduplicates by normalized `en`, places newest first, caps strictly at 80 entries.
 */
export function saveMasteredSentenceToNotebook(
  accountId: string,
  entry: Omit<MasteredSentenceEntry, 'id' | 'savedAt'>
): MasteredSentenceEntry[] {
  const cleanEn = (entry.en || '').trim().replace(/\s+/g, ' ');
  const existing = loadSentenceNotebook(accountId);
  if (!cleanEn) return existing;

  const normKey = normalizeSentenceKey(cleanEn);
  const now = Date.now();
  const nextEntry: MasteredSentenceEntry = {
    id: `snb-${hashString32(normKey)}-${now.toString(36).slice(-4)}`,
    en: cleanEn,
    zh: (entry.zh || '').trim(),
    ruleLabel: (entry.ruleLabel || '').trim() || '高频句型',
    moduleId: (entry.moduleId || '').trim() || 'general',
    chunkedSlash: (entry.chunkedSlash || '').trim() || cleanEn,
    savedAt: now,
  };

  const deduped = existing.filter((item) => normalizeSentenceKey(item.en) !== normKey);
  const nextList = [nextEntry, ...deduped].slice(0, MAX_NOTEBOOK_SENTENCES);

  try {
    const ls = getLocalStorageSafe();
    if (ls) {
      ls.setItem(sentenceNotebookKeyForAccount(accountId), JSON.stringify(nextList));
    }
  } catch {
    // Ignore storage quota or private-mode restrictions cleanly
  }

  return nextList;
}

/**
 * Aggregates cross-modal vocabulary & parametric grammar transfer mastery for Parent Dashboard.
 */
export function getTransferMasterySummary(
  accountId: string,
  vocabMastery?: Record<string, VocabMasteryRecord>
): TransferMasterySummary {
  const store = loadTransferStore(accountId);
  const notebook = loadSentenceNotebook(accountId);
  let exposedCount = 0;
  let transferVerifiedCount = 0;
  let masteredCount = 0;
  let vocabIsomorphic = 0;

  if (vocabMastery) {
    for (const rec of Object.values(vocabMastery)) {
      const tier = classifyVocabTransferMastery(rec);
      if (tier === 'exposed') exposedCount += 1;
      else if (tier === 'transfer_verified') transferVerifiedCount += 1;
      else if (tier === 'mastered') masteredCount += 1;
      vocabIsomorphic += rec.isomorphicRetestPassed || 0;
    }
  }

  let grammarConceptsExposed = 0;
  let grammarConceptsVerified = 0;
  let grammarConceptsMastered = 0;
  let storeIsomorphic = 0;

  for (const rec of Object.values(store.concepts)) {
    storeIsomorphic += rec.isomorphicRecoveries || 0;
    if (rec.conceptType !== 'grammar') continue;
    const variants = rec.distinctFingerprints.length;
    const formats = rec.modalitiesOrFormats.length;
    const days = rec.distinctDays.length;
    if (variants >= 3 || (variants >= 2 && days >= 2)) {
      grammarConceptsMastered += 1;
    } else if (variants >= 2 || formats >= 2 || rec.isomorphicRecoveries >= 1) {
      grammarConceptsVerified += 1;
    } else if (variants >= 1) {
      grammarConceptsExposed += 1;
    }
  }

  const totalTrackedVocab = exposedCount + transferVerifiedCount + masteredCount;
  const totalTouched =
    totalTrackedVocab +
    grammarConceptsExposed +
    grammarConceptsVerified +
    grammarConceptsMastered;
  const totalVerifiedOrBetter =
    transferVerifiedCount +
    masteredCount +
    grammarConceptsVerified +
    grammarConceptsMastered;

  const grammarRecognitionAttempts = store.grammarRecognitionAttempts;
  const grammarProductionAttempts = store.grammarProductionAttempts;
  const grammarRecognitionPct =
    grammarRecognitionAttempts > 0
      ? Math.round((store.grammarRecognitionHits / grammarRecognitionAttempts) * 100)
      : 0;
  const grammarProductionPct =
    grammarProductionAttempts > 0
      ? Math.round((store.grammarProductionHits / grammarProductionAttempts) * 100)
      : 0;

  return {
    exposedCount,
    transferVerifiedCount,
    masteredCount,
    totalTrackedVocab,
    grammarConceptsExposed,
    grammarConceptsVerified,
    grammarConceptsMastered,
    isomorphicRecoveries: Math.max(storeIsomorphic, vocabIsomorphic),
    dynamicMutationsServed: store.dynamicMutationsServed,
    transferRatePct:
      totalTouched > 0 ? Math.round((totalVerifiedOrBetter / totalTouched) * 100) : 0,
    grammarRecognitionPct,
    grammarProductionPct,
    grammarRecognitionAttempts,
    grammarProductionAttempts,
    notebookSentenceCount: notebook.length,
  };
}

// ============================================================================
// v20 LISTENING HEATMAP & FIRST/SECOND-PLAY ANALYTICS
// (`apex_listening_stats_v1_<accountId>`)
// - Seeds realistic demo telemetry strictly on `test` demo account
// - Keeps `aaa` and all new/fresh accounts strictly at 0
// ============================================================================

export type ListeningAnalyticsType =
  | 'short_dialogue'
  | 'long_dialogue'
  | 'monologue'
  | 'number_time_trap'
  | 'signal_catcher';

export interface ListeningTypeStat {
  taskType: ListeningAnalyticsType;
  label: string;
  attempts: number;
  hits: number;
  accuracyPct: number;
}

export interface ListeningAnalyticsSummary {
  totalAttempts: number;
  overallAccuracyPct: number;
  firstPlayAttempts: number;
  firstPlayAccuracyPct: number;
  secondPlayAttempts: number;
  secondPlayAccuracyPct: number;
  fastSpeedClearedCount: number;
  signalCatcherClearedCount: number;
  weakestType: ListeningTypeStat | null;
  byType: ListeningTypeStat[];
}

export const LISTENING_STATS_STORAGE_PREFIX = 'apex_listening_stats_v1_';

const LISTENING_TYPE_ORDER: readonly ListeningAnalyticsType[] = [
  'short_dialogue',
  'long_dialogue',
  'monologue',
  'number_time_trap',
  'signal_catcher',
];

const LISTENING_TYPE_LABELS: Record<ListeningAnalyticsType, string> = {
  short_dialogue: '短对话理解',
  long_dialogue: '长对话精听',
  monologue: '独白信息抓取',
  number_time_trap: '数字时间陷阱',
  signal_catcher: '信号词抓捕',
};

interface PersistedListeningBucket {
  attempts: number;
  hits: number;
}

interface PersistedListeningStatsStore {
  byType: Record<ListeningAnalyticsType, PersistedListeningBucket>;
  firstPlayAttempts: number;
  firstPlayHits: number;
  secondPlayAttempts: number;
  secondPlayHits: number;
  fastSpeedClearedCount: number;
  signalCatcherClearedCount: number;
  trapStats: Record<string, PersistedListeningBucket>;
  updatedAt: number;
}

function listeningStatsKeyForAccount(accountId: string): string {
  return `${LISTENING_STATS_STORAGE_PREFIX}${sanitizeAccountId(accountId)}`;
}

function createDefaultListeningStatsStore(accountId: string): PersistedListeningStatsStore {
  if (sanitizeAccountId(accountId) === 'test') {
    // Realistic Day-5 demo telemetry: short 90%, long 78%, monologue 72%, number/time 62%, signal 81%;
    // 1st-play 35/49 = 71% vs 2nd-play 15/17 = 88% (both sum coherently to 50/66 = 76% overall).
    return {
      byType: {
        short_dialogue: { attempts: 10, hits: 9 },
        long_dialogue: { attempts: 9, hits: 7 },
        monologue: { attempts: 18, hits: 13 },
        number_time_trap: { attempts: 13, hits: 8 },
        signal_catcher: { attempts: 16, hits: 13 },
      },
      firstPlayAttempts: 49,
      firstPlayHits: 35,
      secondPlayAttempts: 17,
      secondPlayHits: 15,
      fastSpeedClearedCount: 6,
      signalCatcherClearedCount: 13,
      trapStats: {
        teens_vs_tens: { attempts: 4, hits: 3 },
        time_conversion: { attempts: 5, hits: 3 },
        price_change: { attempts: 4, hits: 2 },
        twist_reversal: { attempts: 3, hits: 3 },
      },
      updatedAt: Date.now() - 1800 * 1000,
    };
  }

  return {
    byType: {
      short_dialogue: { attempts: 0, hits: 0 },
      long_dialogue: { attempts: 0, hits: 0 },
      monologue: { attempts: 0, hits: 0 },
      number_time_trap: { attempts: 0, hits: 0 },
      signal_catcher: { attempts: 0, hits: 0 },
    },
    firstPlayAttempts: 0,
    firstPlayHits: 0,
    secondPlayAttempts: 0,
    secondPlayHits: 0,
    fastSpeedClearedCount: 0,
    signalCatcherClearedCount: 0,
    trapStats: {},
    updatedAt: 0,
  };
}

function sanitizeListeningBucket(raw: unknown, fallback: PersistedListeningBucket): PersistedListeningBucket {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  const obj = raw as Partial<PersistedListeningBucket>;
  const attempts =
    typeof obj.attempts === 'number' && Number.isFinite(obj.attempts)
      ? Math.max(0, Math.floor(obj.attempts))
      : fallback.attempts;
  const rawHits =
    typeof obj.hits === 'number' && Number.isFinite(obj.hits)
      ? Math.max(0, Math.floor(obj.hits))
      : fallback.hits;
  return { attempts, hits: Math.min(attempts, rawHits) };
}

function loadListeningStatsStore(accountId: string): PersistedListeningStatsStore {
  const fallback = createDefaultListeningStatsStore(accountId);
  try {
    const ls = getLocalStorageSafe();
    if (!ls) return fallback;
    const raw = ls.getItem(listeningStatsKeyForAccount(accountId));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedListeningStatsStore> | null;
    if (!parsed || typeof parsed !== 'object') return fallback;

    const cleanByType = {} as Record<ListeningAnalyticsType, PersistedListeningBucket>;
    const parsedByType = parsed.byType && typeof parsed.byType === 'object' ? parsed.byType : {};
    for (const t of LISTENING_TYPE_ORDER) {
      cleanByType[t] = sanitizeListeningBucket(
        (parsedByType as Record<string, unknown>)[t],
        fallback.byType[t]
      );
    }

    const cleanNonNeg = (val: unknown, defVal: number) =>
      typeof val === 'number' && Number.isFinite(val) ? Math.max(0, Math.floor(val)) : defVal;

    const firstPlayAttempts = cleanNonNeg(parsed.firstPlayAttempts, fallback.firstPlayAttempts);
    const firstPlayHits = Math.min(
      firstPlayAttempts,
      cleanNonNeg(parsed.firstPlayHits, fallback.firstPlayHits)
    );
    const secondPlayAttempts = cleanNonNeg(parsed.secondPlayAttempts, fallback.secondPlayAttempts);
    const secondPlayHits = Math.min(
      secondPlayAttempts,
      cleanNonNeg(parsed.secondPlayHits, fallback.secondPlayHits)
    );

    const cleanTrapStats: Record<string, PersistedListeningBucket> = {};
    if (parsed.trapStats && typeof parsed.trapStats === 'object') {
      for (const [k, v] of Object.entries(parsed.trapStats)) {
        if (!k.trim()) continue;
        cleanTrapStats[k] = sanitizeListeningBucket(v, { attempts: 0, hits: 0 });
      }
    }

    return {
      byType: cleanByType,
      firstPlayAttempts,
      firstPlayHits,
      secondPlayAttempts,
      secondPlayHits,
      fastSpeedClearedCount: cleanNonNeg(
        parsed.fastSpeedClearedCount,
        fallback.fastSpeedClearedCount
      ),
      signalCatcherClearedCount: cleanNonNeg(
        parsed.signalCatcherClearedCount,
        fallback.signalCatcherClearedCount
      ),
      trapStats: cleanTrapStats,
      updatedAt:
        typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)
          ? parsed.updatedAt
          : 0,
    };
  } catch {
    return fallback;
  }
}

function saveListeningStatsStore(accountId: string, store: PersistedListeningStatsStore): void {
  try {
    const ls = getLocalStorageSafe();
    if (!ls) return;
    ls.setItem(listeningStatsKeyForAccount(accountId), JSON.stringify(store));
  } catch {
    // Ignore storage quota or private-mode restrictions cleanly
  }
}

/**
 * Records a listening attempt with play count (1st-play vs 2nd-play), playback speed, and optional trap category.
 */
export function recordListeningAttempt(
  accountId: string,
  payload: {
    taskType: ListeningAnalyticsType;
    correct: boolean;
    playsUsed: number;
    playbackRate?: number;
    trapType?: string;
  }
): void {
  const store = loadListeningStatsStore(accountId);
  const taskType: ListeningAnalyticsType = LISTENING_TYPE_ORDER.includes(payload.taskType)
    ? payload.taskType
    : 'short_dialogue';
  const bucket = store.byType[taskType];
  bucket.attempts += 1;
  if (payload.correct) {
    bucket.hits += 1;
  }

  const plays = Number.isFinite(payload.playsUsed) ? Math.max(1, Math.floor(payload.playsUsed)) : 1;
  if (plays <= 1) {
    store.firstPlayAttempts += 1;
    if (payload.correct) store.firstPlayHits += 1;
  } else {
    store.secondPlayAttempts += 1;
    if (payload.correct) store.secondPlayHits += 1;
  }

  if (payload.correct && typeof payload.playbackRate === 'number' && payload.playbackRate >= 1.1) {
    store.fastSpeedClearedCount += 1;
  }

  if (payload.correct && taskType === 'signal_catcher') {
    store.signalCatcherClearedCount += 1;
  }

  if (payload.trapType && payload.trapType.trim()) {
    const trapKey = payload.trapType.trim();
    const prevTrap = store.trapStats[trapKey] || { attempts: 0, hits: 0 };
    store.trapStats[trapKey] = {
      attempts: prevTrap.attempts + 1,
      hits: prevTrap.hits + (payload.correct ? 1 : 0),
    };
  }

  store.updatedAt = Date.now();
  saveListeningStatsStore(accountId, store);
}

/**
 * Returns structured 5-type listening heatmap & 1st-vs-2nd-play diagnostics for Parent Dashboard.
 */
export function getListeningAnalyticsSummary(accountId: string): ListeningAnalyticsSummary {
  const store = loadListeningStatsStore(accountId);
  let totalAttempts = 0;
  let totalHits = 0;

  const byType: ListeningTypeStat[] = LISTENING_TYPE_ORDER.map((taskType) => {
    const b = store.byType[taskType] || { attempts: 0, hits: 0 };
    totalAttempts += b.attempts;
    totalHits += b.hits;
    return {
      taskType,
      label: LISTENING_TYPE_LABELS[taskType],
      attempts: b.attempts,
      hits: b.hits,
      accuracyPct: b.attempts > 0 ? Math.round((b.hits / b.attempts) * 100) : 0,
    };
  });

  const attemptedTypes = byType.filter((item) => item.attempts > 0);
  let weakestType: ListeningTypeStat | null = null;
  for (const item of attemptedTypes) {
    if (
      !weakestType ||
      item.accuracyPct < weakestType.accuracyPct ||
      (item.accuracyPct === weakestType.accuracyPct && item.attempts > weakestType.attempts)
    ) {
      weakestType = item;
    }
  }

  const overallAccuracyPct = totalAttempts > 0 ? Math.round((totalHits / totalAttempts) * 100) : 0;
  const firstPlayAccuracyPct =
    store.firstPlayAttempts > 0
      ? Math.round((store.firstPlayHits / store.firstPlayAttempts) * 100)
      : 0;
  const secondPlayAccuracyPct =
    store.secondPlayAttempts > 0
      ? Math.round((store.secondPlayHits / store.secondPlayAttempts) * 100)
      : 0;

  return {
    totalAttempts,
    overallAccuracyPct,
    firstPlayAttempts: store.firstPlayAttempts,
    firstPlayAccuracyPct,
    secondPlayAttempts: store.secondPlayAttempts,
    secondPlayAccuracyPct,
    fastSpeedClearedCount: store.fastSpeedClearedCount,
    signalCatcherClearedCount: store.signalCatcherClearedCount,
    weakestType,
    byType,
  };
}

