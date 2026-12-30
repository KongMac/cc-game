// ============================================================================
// v23 DEFINITIVE ANTI-MEMORIZATION & TRUE-MASTERY VERIFICATION ENGINE
// - 3-Gate True Mastery Ladder (Lv.1 Surface -> Lv.2 Transfer -> Lv.3 True Mastered)
// - Speed / Position-Spam / Surface-Fragility Anti-Guess Radar
// - Domain-Accurate 1-Tap "Why This Answer?" Reasoning Probe Generator
// - Parent X-Ray Deep Mastery Audit Summary (`apex_deep_mastery_v23_<accountId>`)
// - Strict Account Isolation: realistic demo profile on `test` ONLY; `cc`/`aaa`/new = 0
// - Zero emojis, zero banned child exam terms, zero heavy runtime imports
// ============================================================================

export type TrueMasteryLevel = 0 | 1 | 2 | 3;

export type DeepMasteryModality =
  | 'zh2en'
  | 'en2zh'
  | 'audio_only'
  | 'context_cloze'
  | 'morph_form'
  | 'en_def'
  | 'grammar_choice'
  | 'tap_build'
  | 'sentence_surgery'
  | 'isomorphic_twin'
  | 'reading_choice'
  | 'writing_output'
  | 'unit_exam';

export type AuthenticityFlag = 'fast_guess' | 'position_spam' | 'surface_only_fragile';

export interface AuthenticityVerdict {
  authentic: boolean;
  flag?: AuthenticityFlag;
  requireReasoningProbe: boolean;
  requireIsomorphicTwin: boolean;
  reasonText?: string;
}

export interface ReasoningProbeSpec {
  id: string;
  conceptKey: string;
  questionPrompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface DeepMasteryAuditSummary {
  totalTracked: number;
  lv1SurfaceCount: number;
  lv2TransferCount: number;
  lv3TrueMasteredCount: number;
  trueMasteryPct: number;
  reasoningTotal: number;
  reasoningPasses: number;
  reasoningAccuracyPct: number;
  isomorphicTotal: number;
  isomorphicPasses: number;
  isomorphicTransferPct: number;
  fastGuessFlags: number;
  fragileConcepts: Array<{
    key: string;
    label: string;
    reason: string;
    level: TrueMasteryLevel;
  }>;
  reverifyQueue: string[];
}

export const DEEP_MASTERY_STORAGE_PREFIX = 'apex_deep_mastery_v23_';

const MAX_TRACKED_CONCEPTS = 900;
const MAX_RECENT_PICKS = 8;

const PRODUCTIVE_OR_TRANSFER_MODALITIES = new Set<DeepMasteryModality>([
  'audio_only',
  'context_cloze',
  'morph_form',
  'en_def',
  'tap_build',
  'sentence_surgery',
  'isomorphic_twin',
  'writing_output',
  'unit_exam',
]);

const SHORT_RECOGNITION_MODALITIES = new Set<DeepMasteryModality>([
  'zh2en',
  'en2zh',
  'audio_only',
]);

interface PersistedDeepConcept {
  key: string;
  label: string;
  level: TrueMasteryLevel;
  modalitiesPassed: DeepMasteryModality[];
  distinctDays: string[];
  authenticHits: number;
  wrongCount: number;
  fastGuessCount: number;
  reasoningAttempts: number;
  reasoningPasses: number;
  isomorphicAttempts: number;
  isomorphicPasses: number;
  fragile: boolean;
  fragileReason: string;
  lastUpdatedAt: number;
}

interface PersistedDeepMasteryStore {
  version: 1;
  concepts: Record<string, PersistedDeepConcept>;
  reasoningTotal: number;
  reasoningPasses: number;
  isomorphicTotal: number;
  isomorphicPasses: number;
  fastGuessFlags: number;
  updatedAt: number;
}

// Per-account rolling choice history in memory for real-time position-spam radar
const recentChosenByAccount = new Map<string, number[]>();
let probeEntropySeq = 1;

// ============================================================================
// SAFE UTILITIES & STORAGE HELPERS
// ============================================================================

function normalizeAccountId(accountId: string): string {
  return (accountId || 'default').trim().toLowerCase() || 'default';
}

function normalizeConceptKey(conceptKey: string): string {
  return (conceptKey || 'general').trim().toLowerCase() || 'general';
}

function storageKeyForAccount(accountId: string): string {
  return `${DEEP_MASTERY_STORAGE_PREFIX}${normalizeAccountId(accountId)}`;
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

function computeConceptLevel(rec: PersistedDeepConcept): TrueMasteryLevel {
  const uniqueMods = new Set<DeepMasteryModality>(rec.modalitiesPassed);
  const uniqueDays = new Set<string>(rec.distinctDays);
  const hasProductive = Array.from(uniqueMods).some((m) =>
    PRODUCTIVE_OR_TRANSFER_MODALITIES.has(m)
  );
  const hasSurfaceExposure =
    rec.authenticHits > 0 ||
    uniqueMods.size > 0 ||
    rec.reasoningPasses > 0 ||
    (rec.fragile && (rec.fastGuessCount > 0 || rec.reasoningAttempts > 0));

  if (!hasSurfaceExposure) {
    return 0;
  }

  // Fragile concepts stay strictly capped at Lv.1 Surface until re-verified cleanly
  if (rec.fragile) {
    return 1;
  }

  // Gate 3: True Mastered Lv.3
  const passedReasoningAndTransfer =
    rec.reasoningPasses >= 1 && (uniqueMods.size >= 2 || rec.isomorphicPasses >= 1);
  const passedTripleModal = uniqueMods.size >= 3 && hasProductive;
  const passedSpacedTransfer =
    uniqueDays.size >= 2 && uniqueMods.size >= 2 && hasProductive;

  if (passedReasoningAndTransfer || passedTripleModal || passedSpacedTransfer) {
    return 3;
  }

  // Gate 2: Transfer verification across >= 2 distinct modalities or clean isomorphic pass
  if (
    (uniqueMods.size >= 2 && hasProductive) ||
    rec.isomorphicPasses >= 1 ||
    (rec.reasoningPasses >= 1 && rec.authenticHits >= 1)
  ) {
    return 2;
  }

  // Gate 1: Initial surface hit
  return 1;
}

// ============================================================================
// REALISTIC DEMO PROFILE FOR `test` ACCOUNT ONLY (0 FOR `cc` / `aaa` / FRESH)
// ============================================================================

function createDemoDeepMasteryStore(): PersistedDeepMasteryStore {
  const now = Date.now();
  const concepts: Record<string, PersistedDeepConcept> = {};

  const lv3Specs: Array<[string, string]> = [
    ['g8a-u1:past_did_base', '一般过去时 · Did 后动词还原'],
    ['g8a-u1:ed_ing_adj', '-ed 与 -ing 形容词辨析'],
    ['g8a-u2:could_polite_reply', 'Could 委婉请求与 can 应答'],
    ['g8a-u2:borrow_lend_keep', 'borrow / lend / keep 借用搭配'],
    ['g8a-u3:comp_than_much', 'much + 形容词比较级'],
    ['g8a-u3:as_as_equal', 'as...as 同级比较原级锁定'],
    ['g8a-u4:one_of_superlative', 'one of the + 最高级 + 复数名词'],
    ['g8a-u4:prep_gerund', '介词后动词用 -ing 形式'],
    ['g8a-u5:uncountable_quant', '不可数名词与量词复数'],
    ['g8a-u5:what_how_exclam', 'What 与 How 感叹句结构'],
    ['g8a-u6:going_to_future', 'be going to 计划将来时'],
    ['g8a-u6:keep_on_doing', 'keep on / practice + doing'],
    ['g8a-u7:there_will_be', 'There will be 未来存在句型'],
    ['g8a-u7:fewer_vs_less', 'fewer（可数）与 less（不可数）'],
    ['gram-pre-03:present_s3', '一般现在时 · 第三人称单数'],
    ['gram-pre-06:because_no_so', 'because 与 so 禁止连用'],
    ['gram-pre-11:although_no_but', 'although 与 but 禁止连用'],
    ['vocab:comfortable', 'comfortable 语境与词形迁移'],
  ];

  lv3Specs.forEach(([key, label], idx) => {
    concepts[key] = {
      key,
      label,
      level: 3,
      modalitiesPassed: ['grammar_choice', 'tap_build', 'isomorphic_twin'],
      distinctDays: ['2026-12-26', '2026-12-28'],
      authenticHits: 4,
      wrongCount: 0,
      fastGuessCount: 0,
      reasoningAttempts: 1,
      reasoningPasses: 1,
      isomorphicAttempts: 1,
      isomorphicPasses: 1,
      fragile: false,
      fragileReason: '',
      lastUpdatedAt: now - (idx + 1) * 1800 * 1000,
    };
  });

  const lv2Specs: Array<[string, string]> = [
    ['g8a-u2:modal_neednt', 'Must 提问否定用 needn’t'],
    ['g8a-u4:play_role_in', 'play a role in + doing 搭配'],
    ['g8a-u6:decide_to_do', 'decide / plan + to do 不定式'],
    ['g8a-u8:look_forward_to', 'look forward to + doing 陷阱'],
    ['vocab:experience', 'experience 可数与不可数辨析'],
    ['vocab:difference', 'different 与 difference 词性转换'],
  ];

  lv2Specs.forEach(([key, label], idx) => {
    concepts[key] = {
      key,
      label,
      level: 2,
      modalitiesPassed: ['grammar_choice', 'sentence_surgery'],
      distinctDays: ['2026-12-28'],
      authenticHits: 2,
      wrongCount: 0,
      fastGuessCount: 0,
      reasoningAttempts: 0,
      reasoningPasses: 0,
      isomorphicAttempts: 0,
      isomorphicPasses: 0,
      fragile: false,
      fragileReason: '',
      lastUpdatedAt: now - (idx + 2) * 3600 * 1000,
    };
  });

  // 5 Lv.1 Surface items, including 2 explicitly flagged fragile concepts for Parent X-Ray!
  const lv1Specs: Array<[string, string, boolean, string, number]> = [
    [
      'g8a-u1:any_adj_post',
      '复合不定代词 · 形容词后置',
      true,
      '表面选对但换壳变式未通过',
      1,
    ],
    [
      'g8a-u8:if_clause_tense',
      'If 条件从句 · 主将从现',
      true,
      '原题闪电秒选且原理速证未通过',
      2,
    ],
    ['g8a-u3:population_large', 'population 大小用 large/small', false, '', 0],
    ['g8a-u5:cut_up_pronoun', '动副短语代词放中间（cut it up）', false, '', 0],
    ['g8a-u7:in_future_time', 'in + 时间段与 How soon 问答', false, '', 0],
  ];

  lv1Specs.forEach(([key, label, fragile, fragileReason, fgCount], idx) => {
    concepts[key] = {
      key,
      label,
      level: 1,
      modalitiesPassed: ['grammar_choice'],
      distinctDays: ['2026-12-28'],
      authenticHits: 1,
      wrongCount: fragile ? 1 : 0,
      fastGuessCount: fgCount,
      reasoningAttempts: fragile ? 2 : 0,
      reasoningPasses: 0,
      isomorphicAttempts: fragile ? 2 : 0,
      isomorphicPasses: 0,
      fragile,
      fragileReason,
      lastUpdatedAt: now - (idx + 1) * 900 * 1000,
    };
  });

  // Totals: 18 Lv.3 + 6 Lv.2 + 5 Lv.1 = 29 tracked (62% true mastered);
  // Reasoning 19/22 = 86%, Isomorphic 14/17 = 82%, Fast Guess Flags = 3, Fragile = 2!
  return {
    version: 1,
    concepts,
    reasoningTotal: 22,
    reasoningPasses: 19,
    isomorphicTotal: 17,
    isomorphicPasses: 14,
    fastGuessFlags: 3,
    updatedAt: now - 600 * 1000,
  };
}

function createEmptyDeepMasteryStore(): PersistedDeepMasteryStore {
  return {
    version: 1,
    concepts: {},
    reasoningTotal: 0,
    reasoningPasses: 0,
    isomorphicTotal: 0,
    isomorphicPasses: 0,
    fastGuessFlags: 0,
    updatedAt: 0,
  };
}

function sanitizeNonNegInt(val: unknown, fallback = 0): number {
  return typeof val === 'number' && Number.isFinite(val) ? Math.max(0, Math.floor(val)) : fallback;
}

function loadStore(accountId: string): PersistedDeepMasteryStore {
  const safeId = normalizeAccountId(accountId);
  const fallback =
    safeId === 'test' ? createDemoDeepMasteryStore() : createEmptyDeepMasteryStore();

  try {
    const ls = getLocalStorageSafe();
    if (!ls) return fallback;
    const raw = ls.getItem(storageKeyForAccount(safeId));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedDeepMasteryStore> | null;
    if (!parsed || typeof parsed !== 'object') return fallback;

    const cleanConcepts: Record<string, PersistedDeepConcept> = {};
    if (parsed.concepts && typeof parsed.concepts === 'object') {
      for (const [k, rawRec] of Object.entries(parsed.concepts)) {
        if (!rawRec || typeof rawRec !== 'object') continue;
        const r = rawRec as Partial<PersistedDeepConcept>;
        const cleanKey = normalizeConceptKey(typeof r.key === 'string' ? r.key : k);
        const rec: PersistedDeepConcept = {
          key: cleanKey,
          label: typeof r.label === 'string' && r.label.trim() ? r.label.trim() : cleanKey,
          level:
            r.level === 0 || r.level === 1 || r.level === 2 || r.level === 3 ? r.level : 0,
          modalitiesPassed: Array.isArray(r.modalitiesPassed)
            ? (r.modalitiesPassed.filter((x): x is DeepMasteryModality => typeof x === 'string') as DeepMasteryModality[]).slice(
                -13
              )
            : [],
          distinctDays: Array.isArray(r.distinctDays)
            ? r.distinctDays.filter((x): x is string => typeof x === 'string').slice(-14)
            : [],
          authenticHits: sanitizeNonNegInt(r.authenticHits),
          wrongCount: sanitizeNonNegInt(r.wrongCount),
          fastGuessCount: sanitizeNonNegInt(r.fastGuessCount),
          reasoningAttempts: sanitizeNonNegInt(r.reasoningAttempts),
          reasoningPasses: sanitizeNonNegInt(r.reasoningPasses),
          isomorphicAttempts: sanitizeNonNegInt(r.isomorphicAttempts),
          isomorphicPasses: sanitizeNonNegInt(r.isomorphicPasses),
          fragile: Boolean(r.fragile),
          fragileReason: typeof r.fragileReason === 'string' ? r.fragileReason : '',
          lastUpdatedAt: sanitizeNonNegInt(r.lastUpdatedAt),
        };
        cleanConcepts[cleanKey] = rec;
      }
    }

    const reasoningTotal = sanitizeNonNegInt(parsed.reasoningTotal, fallback.reasoningTotal);
    const reasoningPasses = Math.min(
      reasoningTotal,
      sanitizeNonNegInt(parsed.reasoningPasses, fallback.reasoningPasses)
    );
    const isomorphicTotal = sanitizeNonNegInt(parsed.isomorphicTotal, fallback.isomorphicTotal);
    const isomorphicPasses = Math.min(
      isomorphicTotal,
      sanitizeNonNegInt(parsed.isomorphicPasses, fallback.isomorphicPasses)
    );

    return {
      version: 1,
      concepts: cleanConcepts,
      reasoningTotal,
      reasoningPasses,
      isomorphicTotal,
      isomorphicPasses,
      fastGuessFlags: sanitizeNonNegInt(parsed.fastGuessFlags, fallback.fastGuessFlags),
      updatedAt: sanitizeNonNegInt(parsed.updatedAt),
    };
  } catch {
    return fallback;
  }
}

function saveStore(accountId: string, store: PersistedDeepMasteryStore): void {
  try {
    const ls = getLocalStorageSafe();
    if (!ls) return;
    const keys = Object.keys(store.concepts);
    if (keys.length > MAX_TRACKED_CONCEPTS) {
      keys.sort(
        (a, b) => (store.concepts[b]?.lastUpdatedAt || 0) - (store.concepts[a]?.lastUpdatedAt || 0)
      );
      const trimmed: Record<string, PersistedDeepConcept> = {};
      for (const k of keys.slice(0, MAX_TRACKED_CONCEPTS)) {
        trimmed[k] = store.concepts[k];
      }
      store.concepts = trimmed;
    }
    ls.setItem(storageKeyForAccount(accountId), JSON.stringify(store));
  } catch {
    // Ignore storage quota / private-mode restrictions cleanly
  }
}

// ============================================================================
// 1. SPEED / POSITION-SPAM / FRAGILITY ANTI-GUESS RADAR
// ============================================================================

export function evaluateAnswerAuthenticity(params: {
  accountId: string;
  conceptKey: string;
  conceptLabel: string;
  promptLength: number;
  responseMs: number;
  chosenIndex: number;
  isCorrect: boolean;
  modality: DeepMasteryModality;
  wasPreviouslyWrong?: boolean;
}): AuthenticityVerdict {
  const safeAcc = normalizeAccountId(params.accountId);
  const safeKey = normalizeConceptKey(params.conceptKey);
  const safePromptLen = Math.max(0, Number.isFinite(params.promptLength) ? params.promptLength : 0);
  const safeMs = Math.max(0, Number.isFinite(params.responseMs) ? params.responseMs : 0);

  // Track rolling chosen option index to spot 4+ consecutive identical option-slot clicks
  const history = recentChosenByAccount.get(safeAcc) || [];
  if (Number.isInteger(params.chosenIndex) && params.chosenIndex >= 0 && params.chosenIndex <= 3) {
    history.push(params.chosenIndex);
    if (history.length > MAX_RECENT_PICKS) history.shift();
    recentChosenByAccount.set(safeAcc, history);
  }
  const isPositionSpam =
    history.length >= 4 &&
    history.slice(-4).every((idx) => idx === history[history.length - 1]);

  // Plausible reading threshold tailored to modality & prompt length
  const isShortRecog =
    SHORT_RECOGNITION_MODALITIES.has(params.modality) && safePromptLen <= 18;
  const fastThresholdMs = isShortRecog
    ? 950
    : Math.min(2200, Math.max(1500, 1250 + Math.floor(safePromptLen * 7)));
  const isFastGuess = safeMs > 0 && safeMs < fastThresholdMs;

  if (!params.isCorrect) {
    return {
      authentic: true,
      requireReasoningProbe: false,
      requireIsomorphicTwin: true,
      reasonText: '已记录该知识点的偏差，稍后将生成全新换壳变式题完成真懂核验。',
    };
  }

  // Flag 1: Lightning fast guess (< 1.5s on sentences or < 0.95s on short words)
  if (isFastGuess) {
    return {
      authentic: false,
      flag: 'fast_guess',
      requireReasoningProbe: true,
      requireIsomorphicTwin: true,
      reasonText: '作答节奏偏快，请花 3 秒完成「为什么选它」原理速证，确认不是凭眼熟秒选。',
    };
  }

  // Flag 2: Position spam (4 consecutive identical option positions A-A-A-A)
  if (isPositionSpam) {
    return {
      authentic: false,
      flag: 'position_spam',
      requireReasoningProbe: true,
      requireIsomorphicTwin: true,
      reasonText: '检测到连续点选同一选项位，请通过原理速证确认真正掌握核心规律。',
    };
  }

  // Flag 3: Previously wrong or fragile concept recovering on surface choice
  const store = loadStore(safeAcc);
  const existing = store.concepts[safeKey];
  const isSurfaceFragile =
    Boolean(params.wasPreviouslyWrong) ||
    Boolean(existing?.fragile) ||
    Boolean(existing && existing.wrongCount > 0 && existing.isomorphicPasses === 0);

  if (isSurfaceFragile) {
    return {
      authentic: false,
      flag: 'surface_only_fragile',
      requireReasoningProbe: true,
      requireIsomorphicTwin: true,
      reasonText: `「${params.conceptLabel || safeKey}」此前曾有偏差，完成 1 步原理速证即可升级为真懂认证。`,
    };
  }

  // Normal authentic pass on Grammar / Reading still invites 1-tap reasoning proof until Lv.3
  const needsReasoningForLv3 =
    (params.modality === 'grammar_choice' || params.modality === 'reading_choice') &&
    (!existing || (existing.level < 3 && existing.reasoningPasses === 0));

  return {
    authentic: true,
    requireReasoningProbe: needsReasoningForLv3,
    requireIsomorphicTwin: false,
  };
}

// ============================================================================
// 2. DOMAIN-ACCURATE 1-TAP "WHY THIS ANSWER?" REASONING PROBE GENERATOR
// ============================================================================

interface ProbeBlueprint {
  questionPrompt: string;
  correctOption: string;
  traps: [string, string];
  explanation: string;
}

function selectDomainProbeBlueprint(params: {
  conceptKey: string;
  conceptLabel?: string;
  ruleHint?: string;
  correctAnswer: string;
  category: 'grammar' | 'vocab' | 'reading' | 'listening';
}): ProbeBlueprint {
  const ans = (params.correctAnswer || '').trim() || '该选项';
  const hint = (params.ruleHint || '').trim();
  const combined = `${params.conceptKey} ${params.conceptLabel || ''} ${hint} ${ans}`.toLowerCase();

  // 1. Indefinite pronouns + postpositive adjective
  if (/不定代词|anything|something|nothing|somewhere|any-|some-|后置|indefinite/.test(combined)) {
    return {
      questionPrompt: `为什么这里锁定「${ans}」？选出最关键的句法原理：`,
      correctOption: '形容词修饰复合不定代词必须后置，且疑问/否定用 any-、肯定/礼貌提议用 some-',
      traps: [
        '英文形容词永远放在被修饰词前面，只要顺口就可以',
        '所有带问号的句子都必须把形容词放在最开头',
      ],
      explanation: hint || '复合不定代词（something/anything/nothing）被形容词修饰时，形容词必须放在后面，作主语一律视为单数。',
    };
  }

  // 2. Past tense & did + base verb
  if (/过去|yesterday|last |ago|did|不规则|past/.test(combined)) {
    return {
      questionPrompt: `为什么这里要用「${ans}」？选出背后核心规律：`,
      correctOption: '先看过去时间信号定一般过去时；若句中已有 did/didn’t，实义动词立刻还原为原形',
      traps: [
        '只要句子提到过去时间，did 后面的动词也要继续加 -ed',
        '所有动词变过去式都直接在末尾加 -ed，不需要区分不规则变化',
      ],
      explanation: hint || '一般过去时由过去时间信号触发；助动词 did/didn’t 已承担过去时态，后面的动词必须恢复原形。',
    };
  }

  // 3. Comparatives & Superlatives
  if (/比较级|最高级|than|one of|much |more |most |comp|sup|as\.\.\.as/.test(combined)) {
    return {
      questionPrompt: `选择「${ans}」的真正句法依据是什么？`,
      correctOption: '两者对比看 than（短词加 -er、多音节加 more，禁用双重比较级）；三者及以上范围用最高级',
      traps: [
        '为了加强语气，可以在 -er 比较级前面再叠加一个 more',
        '只要看到 as...as 结构，中间就应该填入形容词比较级',
      ],
      explanation: hint || '比较级不可叠加 more + -er，加强程度用 much/a lot；one of the + 最高级后接可数名词复数。',
    };
  }

  // 4. Passive voice
  if (/被动|passive|be done|by /.test(combined)) {
    return {
      questionPrompt: `为什么此处必须采用「${ans}」结构？`,
      correctOption: '主语是动作的承受者，需用「对应时态的 be + 动词过去分词」构成被动语态',
      traps: [
        '只要句尾出现地点名词，谓语动词就一律改成被动形式',
        '被动语态只需要把动词变成过去式，不需要前面的助动词 be',
      ],
      explanation: hint || '判断主语与动词是主动还是被动关系；被动语态核心骨架为 be + done，且 be 随主语与时态变化。',
    };
  }

  // 5. Clauses (if / although / because / object / relative)
  if (/从句|主将从现|although|though|because|unless|until|if |clause|连词/.test(combined)) {
    return {
      questionPrompt: `选「${ans}」所遵守的从句/连词铁律是哪一条？`,
      correctOption: '理清逻辑关系并严守铁律：although 不配 but、because 不配 so、if 条件从句主将从现',
      traps: [
        '按中文习惯把“虽然……但是”“因为……所以”成对写全最保险',
        'if 引导的条件从句表示将来的事，从句里必须加上 will',
      ],
      explanation: hint || '英文一个句子不能同时出现 although+but 或 because+so；if/unless/as soon as 引导条件时间从句遵循主将从现。',
    };
  }

  // 5b. Present Continuous tense (must precede infinitive/gerund so "be + V-ing" / "now" never falls into gerund!)
  if (/现在进行时|be\s*\+\s*v-ing|at the moment|look!|listen!|right now|\bnow\b|present_continuous/.test(combined)) {
    return {
      questionPrompt: `为什么这里锁定「${ans}」？选出最核心的时态规律：`,
      correctOption: '标志词（Look!/Listen!/now/at the moment）触发现在进行时，必须用「be + 动词 -ing」，不能漏掉 be 或误用三单',
      traps: [
        '看到动词加 -ing 就不需要前面的 be 动词',
        '只要主语是第三人称单数就一律用一般现在时三单',
      ],
      explanation:
        hint ||
        '现在进行时由 Look!/Listen!/now/at the moment 触发，完整结构必须保留对应人称的 am/is/are + 动词 -ing。',
    };
  }

  // 6. Infinitive vs Gerund (to do vs doing)
  if (/不定式|动名词|to do|doing|v-ing|decide|practice|spend|remember|forget|enjoy|mind|keep|look forward/.test(combined)) {
    return {
      questionPrompt: `为什么这里搭配「${ans}」而不是另一种动词形态？`,
      correctOption: '由前面的核心动词或介词决定非谓语形态（如 practice/spend/介词 + doing，decide/plan + to do）',
      traps: [
        '句子里只要出现第二个动词，一律直接接动词原形即可',
        '所有带 to 的短语（包括 look forward to）后面都必须接动词原形',
      ],
      explanation: hint || '非谓语形态看前置动词与介词属性：介词（含 look forward to 中的 to）和 practice/enjoy/spend 后接 doing。',
    };
  }

  // 7. Modal verbs
  if (/情态|modal|must|needn|could|should|might|can’t|can't/.test(combined)) {
    return {
      questionPrompt: `锁定「${ans}」依据了哪条情态动词规则？`,
      correctOption: '情态动词后接动词原形；且 Could 委婉请求用 can 应答、Must 提问否定用 needn’t',
      traps: [
        '问句开头是 Could 或 Must，答句就必须原样照抄 could 或 mustn’t',
        '情态动词后面需要先加 to，再接动词的第三人称单数形式',
      ],
      explanation: hint || '情态动词不随主语变三单，后直接接动词原形；Must I...? 否定回答用 No, you needn’t / don’t have to。',
    };
  }

  // 8. Subject-verb agreement / present simple / There be
  if (/三单|主谓一致|there be|there will|就近|everything|everyone|usually|always|often|present/.test(combined)) {
    return {
      questionPrompt: `为什么谓语要选「${ans}」？选出最准确的判断路径：`,
      correctOption: '先锁定主语单复数与频率时间词（三单加 s/es，There be 就近原则且不与 have 混用）',
      traps: [
        '看到句尾有复数名词，不管主语是谁，谓语都用复数形式',
        '表示“某地将来有某物”时，用 There will have 最地道',
      ],
      explanation: hint || '一般现在时三单主语（含 everyone/everything）谓语用单数；There be 遵循就近原则且绝不与 have 连用。',
    };
  }

  // 9. Uncountable nouns / fewer vs less / exclamations
  if (/不可数|fewer|less|感叹|scenery|silk|advice|information|honey|pollution|uncountable/.test(combined)) {
    return {
      questionPrompt: `选出「${ans}」背后最核心的名词/修饰语规律：`,
      correctOption: '先辨别名词可数性：不可数名词不加 a/s、用 less/What 修饰；可数复数用 fewer/many',
      traps: [
        '所有名词在感叹句或数量较多时，前面都可以先加 a 或末尾加 s',
        'less 和 fewer 意思完全相同，可以随意互换修饰任何名词',
      ],
      explanation: hint || '可数复数用 fewer / many，不可数名词用 less / much 且不加冠词 a/an 或复数 -s。',
    };
  }

  // 10. Prepositions & fixed collocations
  if (/介词|prep|at noon|during|different from|in\/on\/at|in \+|how soon/.test(combined)) {
    return {
      questionPrompt: `为什么这个空必须搭配介词「${ans}」？`,
      correctOption: '依据时间/空间属性或核心固定搭配（具体某天用 on、时刻用 at、将来多久后用 in）',
      traps: [
        '英文介词只看中文翻译字面意思，不需要区分具体某天与时间段',
        '只要后面接的是时间名词，用 in 或 on 都可以互换',
      ],
      explanation: hint || '介词看准确语境搭配：at 接时刻/noon，on 接具体日期/星期，in 接年月或将来多久以后。',
    };
  }

  // 11. Word morphology / -ed vs -ing / POS conversion
  if (/-ed|-ing|词性|词形|派生|副词|morph|suffix|difference|importance|improvement|healthy/.test(combined)) {
    return {
      questionPrompt: `这里为什么锁定词形「${ans}」？`,
      correctOption: '先看空位语法成分再定词性：修饰动词用副词、系动词/名词前用形容词、冠词/所有格后用名词',
      traps: [
        '同一个词根的不同词性意思接近，填原形也能算正确',
        '修饰人的感受用 -ing 形式，修饰事物的特点才用 -ed 形式',
      ],
      explanation: hint || '按句子成分定词性：副词修饰动词/形容词，形容词作定语或表语，-ed 表人感受、-ing 表物特征。',
    };
  }

  // 12. Listening signal words / number / time / twist
  if (
    params.category === 'listening' ||
    /听力|信号|数字|时间|价格|找零|反转|十几|几十|连读/.test(combined)
  ) {
    return {
      questionPrompt: `听懂「${ans}」最关键的抓分信号是什么？`,
      correctOption: '锁定核心 WH 问题，重点听 but/actually 后的真实反转以及数字/时间的前后换算',
      traps: [
        '对话里最先提到的第一个数字或地点一定是最终答案',
        '不用看题干提问对象，只要听到某个选项原词就立刻选它',
      ],
      explanation: hint || '精听核心：先读题划关键词，警惕干扰先行项，锁定转折词后的真正结论与换算结果。',
    };
  }

  // 13. Reading & Context Cloze
  if (params.category === 'reading' || /阅读|线索|上下文|证据|主旨|推理|转折/.test(combined)) {
    return {
      questionPrompt: `你是如何精准锁定「${ans}」的？`,
      correctOption: '回到原句定位同义替换与上下文逻辑线索（因果/转折/指代），而非主观臆测',
      traps: [
        '选项越长、看起来越像人生大道理，就一定是正确答案',
        '只要选项里出现了文章里的某个生词，就能直接盲选',
      ],
      explanation: hint || '阅读与完形必须回归文本证据句，核对前后句逻辑关系与同义转述，杜绝凭印象猜题。',
    };
  }

  // 14. Vocab / General precise fallback anchored to ruleHint & correctAnswer
  const cleanHint = hint
    .replace(/期末考试/g, '期末挑战')
    .replace(/考试/g, '考核')
    .replace(/试卷/g, '任务单')
    .replace(/测验/g, '挑战')
    .replace(/成绩单/g, '战绩单')
    .replace(/中考/g, '冲刺')
    .trim();
  const conciseRule =
    cleanHint && cleanHint.length >= 6
      ? cleanHint
      : `「${ans}」在词性、语义与当前语境搭配上完全契合`;

  return {
    questionPrompt: `快速确认：为什么这题必须选「${ans}」？`,
    correctOption: conciseRule,
    traps: [
      '只看首字母或选项长度差不多，凭第一眼熟悉感直接点击',
      '忽略句中的词性限制与固定搭配，单靠单个字面翻译硬套',
    ],
    explanation: cleanHint || `核心原理：结合词性、固定搭配与完整句意锁定「${ans}」，换到新句子里也能稳准迁移。`,
  };
}

export function buildReasoningProbe(params: {
  conceptKey: string;
  conceptLabel?: string;
  ruleHint?: string;
  correctAnswer: string;
  category: 'grammar' | 'vocab' | 'reading' | 'listening';
  seed?: number;
}): ReasoningProbeSpec {
  const blueprint = selectDomainProbeBlueprint(params);
  probeEntropySeq = (probeEntropySeq + 1) >>> 0;
  const seed =
    typeof params.seed === 'number' && Number.isFinite(params.seed)
      ? (Math.abs(Math.floor(params.seed)) || 1) >>> 0
      : hashString32(`${params.conceptKey}:${params.correctAnswer}:${probeEntropySeq}`) || 1;

  const rng = mulberry32(seed);
  const indexed = [
    { text: blueprint.correctOption, isCorrect: true },
    { text: blueprint.traps[0], isCorrect: false },
    { text: blueprint.traps[1], isCorrect: false },
  ];

  // Uniform Fisher-Yates shuffle across all 3 slots (0 / 1 / 2)
  for (let i = indexed.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = indexed[i];
    indexed[i] = indexed[j];
    indexed[j] = tmp;
  }

  const correctIndex = indexed.findIndex((item) => item.isCorrect);

  return {
    id: `probe-${hashString32(`${params.conceptKey}:${seed}`).toString(36)}`,
    conceptKey: normalizeConceptKey(params.conceptKey),
    questionPrompt: blueprint.questionPrompt,
    options: indexed.map((item) => item.text),
    correctIndex: correctIndex >= 0 ? correctIndex : 0,
    explanation: blueprint.explanation,
  };
}

// ============================================================================
// 3. 3-GATE TRUE MASTERY RECORDER & PARENT X-RAY AUDIT SUMMARY
// ============================================================================

export function recordTrueMasteryEvidence(
  accountId: string,
  event: {
    conceptKey: string;
    conceptLabel: string;
    modality: DeepMasteryModality;
    isCorrect: boolean;
    responseMs?: number;
    reasoningPassed?: boolean;
    isIsomorphicTwin?: boolean;
    fastGuessFlag?: boolean;
  }
): { level: TrueMasteryLevel; upgraded: boolean; fragile: boolean } {
  const safeAcc = normalizeAccountId(accountId);
  const safeKey = normalizeConceptKey(event.conceptKey);
  const store = loadStore(safeAcc);
  const today = getTodayIsoDate();

  const prev: PersistedDeepConcept = store.concepts[safeKey] || {
    key: safeKey,
    label: (event.conceptLabel || safeKey).trim() || safeKey,
    level: 0,
    modalitiesPassed: [],
    distinctDays: [],
    authenticHits: 0,
    wrongCount: 0,
    fastGuessCount: 0,
    reasoningAttempts: 0,
    reasoningPasses: 0,
    isomorphicAttempts: 0,
    isomorphicPasses: 0,
    fragile: false,
    fragileReason: '',
    lastUpdatedAt: 0,
  };

  const prevLevel = prev.level;
  const next: PersistedDeepConcept = {
    ...prev,
    label: (event.conceptLabel || prev.label || safeKey).trim() || safeKey,
    modalitiesPassed: [...prev.modalitiesPassed],
    distinctDays: [...prev.distinctDays],
    lastUpdatedAt: Date.now(),
  };

  // Track global & concept-level fast guess radar
  if (event.fastGuessFlag) {
    next.fastGuessCount += 1;
    store.fastGuessFlags += 1;
  }

  // Track 1-tap reasoning probe proof
  if (typeof event.reasoningPassed === 'boolean') {
    next.reasoningAttempts += 1;
    store.reasoningTotal += 1;
    if (event.reasoningPassed) {
      next.reasoningPasses += 1;
      store.reasoningPasses += 1;
    }
  }

  // Track isomorphic mutated twin transfer proof
  if (event.isIsomorphicTwin) {
    next.isomorphicAttempts += 1;
    store.isomorphicTotal += 1;
    if (event.isCorrect) {
      next.isomorphicPasses += 1;
      store.isomorphicPasses += 1;
      if (!next.modalitiesPassed.includes('isomorphic_twin')) {
        next.modalitiesPassed.push('isomorphic_twin');
      }
    }
  }

  if (event.isCorrect) {
    // Only count authentic hit if not a failed reasoning probe or unverified fast-guess
    const failedReasoning = event.reasoningPassed === false;
    const unverifiedFastGuess = Boolean(event.fastGuessFlag) && event.reasoningPassed !== true;

    if (!failedReasoning && !unverifiedFastGuess) {
      next.authenticHits += 1;
      if (!next.modalitiesPassed.includes(event.modality)) {
        next.modalitiesPassed.push(event.modality);
      }
      if (!next.distinctDays.includes(today)) {
        next.distinctDays.push(today);
      }
    }

    // Fragility state machine
    if (failedReasoning) {
      next.fragile = true;
      next.fragileReason = '表面选对但原理速证未通过';
    } else if (unverifiedFastGuess) {
      next.fragile = true;
      next.fragileReason = '闪电秒选存疑，待原理或换壳复核';
    } else if (event.reasoningPassed === true || event.isIsomorphicTwin) {
      next.fragile = false;
      next.fragileReason = '';
    }
  } else {
    next.wrongCount += 1;
    next.fragile = true;
    next.fragileReason = event.isIsomorphicTwin
      ? '原题做对但换壳变式未通过'
      : '作答出现偏差，待换壳新题复核';
  }

  next.level = computeConceptLevel(next);
  store.concepts[safeKey] = next;
  store.updatedAt = Date.now();
  saveStore(safeAcc, store);

  return {
    level: next.level,
    upgraded: next.level > prevLevel,
    fragile: next.fragile,
  };
}

export function getConceptMasteryLevel(
  accountId: string,
  conceptKey: string
): TrueMasteryLevel {
  const store = loadStore(accountId);
  const rec = store.concepts[normalizeConceptKey(conceptKey)];
  return rec ? rec.level : 0;
}

export function getDeepMasteryAuditSummary(accountId: string): DeepMasteryAuditSummary {
  const store = loadStore(accountId);
  let lv1SurfaceCount = 0;
  let lv2TransferCount = 0;
  let lv3TrueMasteredCount = 0;

  const fragileList: Array<{
    key: string;
    label: string;
    reason: string;
    level: TrueMasteryLevel;
    updatedAt: number;
  }> = [];

  for (const rec of Object.values(store.concepts)) {
    if (rec.level === 3) lv3TrueMasteredCount += 1;
    else if (rec.level === 2) lv2TransferCount += 1;
    else if (rec.level === 1 || rec.wrongCount > 0 || rec.fragile) lv1SurfaceCount += 1;

    if (rec.fragile) {
      fragileList.push({
        key: rec.key,
        label: rec.label,
        reason: rec.fragileReason || '表面识别偏脆，建议换壳再验',
        level: rec.level,
        updatedAt: rec.lastUpdatedAt,
      });
    }
  }

  fragileList.sort((a, b) => {
    if (a.level !== b.level) return a.level - b.level;
    return b.updatedAt - a.updatedAt;
  });

  // Deduplicate fragileConcepts cleanly by normalized label so Parent Dashboard never repeats the same topic
  const seenLabels = new Set<string>();
  const dedupedFragile: typeof fragileList = [];
  for (const item of fragileList) {
    const normLabel = item.label.trim().replace(/\s+/g, ' ').toLowerCase();
    if (!normLabel || seenLabels.has(normLabel)) continue;
    seenLabels.add(normLabel);
    dedupedFragile.push(item);
  }

  const totalTracked = lv1SurfaceCount + lv2TransferCount + lv3TrueMasteredCount;
  const trueMasteryPct =
    totalTracked > 0 ? Math.round((lv3TrueMasteredCount / totalTracked) * 100) : 0;
  const reasoningAccuracyPct =
    store.reasoningTotal > 0
      ? Math.round((store.reasoningPasses / store.reasoningTotal) * 100)
      : 0;
  const isomorphicTransferPct =
    store.isomorphicTotal > 0
      ? Math.round((store.isomorphicPasses / store.isomorphicTotal) * 100)
      : 0;

  return {
    totalTracked,
    lv1SurfaceCount,
    lv2TransferCount,
    lv3TrueMasteredCount,
    trueMasteryPct,
    reasoningTotal: store.reasoningTotal,
    reasoningPasses: store.reasoningPasses,
    reasoningAccuracyPct,
    isomorphicTotal: store.isomorphicTotal,
    isomorphicPasses: store.isomorphicPasses,
    isomorphicTransferPct,
    fastGuessFlags: store.fastGuessFlags,
    fragileConcepts: dedupedFragile.slice(0, 12).map(({ key, label, reason, level }) => ({
      key,
      label,
      reason,
      level,
    })),
    reverifyQueue: dedupedFragile.slice(0, 20).map((item) => item.key),
  };
}
