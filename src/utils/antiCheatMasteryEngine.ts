// ============================================================================
// v24 ANTI-CHEAT & 90+ TRUE-MASTERY CERTIFICATION ENGINE
// - Defends against BOTH human cheating (fast-guessing, skipping audio,
//   parent/friend copy-paste, photo-search static answers) AND AI cheating
//   (LLM essay paste, dictation burst injection, C2 boilerplate cliches).
// - Tracks verified 90+ certifications across:
//     English Reading, English Listening, English Writing, Math, Physics
// - Persisted per-account under `apex_anticheat_v24_<accountId>`
//   (auto-included in AccountVault IndexedDB + Aliyun ECS cloud sync!)
// - Strict Invariants:
//     * 'test' account seeds 1 verified 90+ per pillar so demo unlocks work
//     * 'cc', 'aaa', and all fresh accounts start strictly at 0
// ============================================================================

export const ANTICHEAT_STORAGE_PREFIX = 'apex_anticheat_v24_';

export type MasteryCertCategory =
  | 'reading_90'
  | 'listening_90'
  | 'writing_90'
  | 'math_90'
  | 'physics_90'
  | 'chinese_90'
  | 'history_90';

export interface WritingTelemetrySnapshot {
  keystrokes: number;
  backspaces: number;
  pasteAttempts: number;
  dropAttempts: number;
  burstInsertCount: number;
  maxSingleDelta: number;
  activeTypingMs: number;
  startedAt: number;
}

export interface WritingIntegrityVerdict {
  passed: boolean;
  integrityScore: number; // 0-100
  aiSuspectScore: number; // 0-100 (higher = more suspicious)
  requiresAuthorDefense: boolean;
  flags: string[];
  summary: string;
}

export interface AuthorDefenseQuestion {
  id: string;
  prompt: string;
  excerpt: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export interface CheatAuditEvent {
  at: number;
  category: 'writing' | 'reading' | 'listening' | 'math' | 'physics' | 'chinese' | 'history';
  severity: 'warn' | 'block';
  reason: string;
}

export interface MasteryCertificationRecord {
  reading90Count: number;
  listening90Count: number;
  writing90Count: number;
  math90Count: number;
  physics90Count: number;
  chinese90Count: number;
  history90Count: number;
  bestReadingScore: number;
  bestListeningScore: number;
  bestWritingScore: number;
  bestMathScore: number;
  bestPhysicsScore: number;
  bestChineseScore: number;
  bestHistoryScore: number;
  authorDefensePassed: number;
  authorDefenseFailed: number;
  pasteBlockedTotal: number;
  fastGuessFlagTotal: number;
  aiSuspectFlagTotal: number;
  integrityScore: number; // rolling 0-100
  recentEvents: CheatAuditEvent[];
  unlockedMapIds: string[];
  unlockedWeatherIds: string[];
  unlockedVehicleIds: string[];
}

export function createEmptyWritingTelemetry(): WritingTelemetrySnapshot {
  return {
    keystrokes: 0,
    backspaces: 0,
    pasteAttempts: 0,
    dropAttempts: 0,
    burstInsertCount: 0,
    maxSingleDelta: 0,
    activeTypingMs: 0,
    startedAt: Date.now(),
  };
}

// High-signal LLM / C2 boilerplate phrases rarely written organically by K7-K9 learners
const AI_CLICHE_PATTERNS: readonly { pattern: RegExp; label: string; weight: number }[] = [
  { pattern: /\buniversally acknowledged\b/i, label: 'AI 模板短语 (universally acknowledged)', weight: 28 },
  { pattern: /\bdelve into\b/i, label: 'AI 高频词 (delve into)', weight: 26 },
  { pattern: /\btapestry of\b/i, label: 'AI 高频比喻 (tapestry of)', weight: 26 },
  { pattern: /\bparamount importance\b/i, label: '超纲模板词 (paramount importance)', weight: 22 },
  { pattern: /\bmultifaceted\b/i, label: 'AI 高频形容词 (multifaceted)', weight: 22 },
  { pattern: /\bfoster a (deep |strong )?sense of\b/i, label: 'AI 模板句式 (foster a sense of)', weight: 20 },
  { pattern: /\bnotwithstanding\b/i, label: '超纲连接词 (notwithstanding)', weight: 20 },
  { pattern: /\bin light of the aforementioned\b/i, label: 'AI 学术模板 (aforementioned)', weight: 28 },
  { pattern: /\bundeniably\b/i, label: 'AI 模板副词 (undeniably)', weight: 15 },
  { pattern: /\btestament to\b/i, label: 'AI 模板短语 (testament to)', weight: 20 },
  { pattern: /\bembark on a journey\b/i, label: 'AI 模板短语 (embark on a journey)', weight: 18 },
];

export function evaluateWritingIntegrity(
  text: string,
  telemetry: WritingTelemetrySnapshot,
  mode: 'guided' | 'free'
): WritingIntegrityVerdict {
  const clean = (text || '').trim();
  const wordCount = clean.split(/\s+/).filter(Boolean).length;
  const flags: string[] = [];
  let integrityScore = 100;
  let aiSuspectScore = 0;

  if (telemetry.pasteAttempts > 0) {
    flags.push(`检测到 ${telemetry.pasteAttempts} 次粘贴拦截`);
    integrityScore -= Math.min(45, telemetry.pasteAttempts * 25);
    aiSuspectScore += Math.min(50, telemetry.pasteAttempts * 30);
  }
  if (telemetry.dropAttempts > 0) {
    flags.push(`检测到 ${telemetry.dropAttempts} 次拖拽文本拦截`);
    integrityScore -= 30;
    aiSuspectScore += 35;
  }

  // Free-writing mode enforces strict keystroke dynamics
  if (mode === 'free') {
    if (telemetry.burstInsertCount > 0) {
      flags.push(`检测到 ${telemetry.burstInsertCount} 次超常批量注入（单次 +${telemetry.maxSingleDelta} 字符）`);
      integrityScore -= Math.min(40, telemetry.burstInsertCount * 22);
      aiSuspectScore += Math.min(45, telemetry.burstInsertCount * 25);
    }
    const elapsedSec = Math.max(1, (Date.now() - telemetry.startedAt) / 1000);
    const wordsPerMin = (wordCount / elapsedSec) * 60;
    if (wordCount >= 45 && elapsedSec < 18) {
      flags.push(`成文耗时异常过短（${Math.round(elapsedSec)} 秒输出 ${wordCount} 词）`);
      integrityScore -= 32;
      aiSuspectScore += 35;
    } else if (wordCount >= 45 && wordsPerMin > 130) {
      flags.push(`输入速率异常偏高（${Math.round(wordsPerMin)} 词/分钟）`);
      integrityScore -= 18;
      aiSuspectScore += 20;
    }
    if (wordCount >= 50 && telemetry.keystrokes < clean.length * 0.45) {
      flags.push('实际按键次数远低于文本长度，疑似外部工具写入');
      integrityScore -= 35;
      aiSuspectScore += 40;
    }
    if (wordCount >= 65 && telemetry.backspaces === 0 && telemetry.keystrokes > 0) {
      flags.push('长文零修改零退格，触发人工抄录/AI 复核提醒');
      integrityScore -= 10;
      aiSuspectScore += 18;
    }
  }

  // Stylometric AI boilerplate check
  for (const rule of AI_CLICHE_PATTERNS) {
    if (rule.pattern.test(clean)) {
      flags.push(rule.label);
      aiSuspectScore += rule.weight;
      integrityScore -= Math.round(rule.weight * 0.5);
    }
  }

  integrityScore = Math.max(0, Math.min(100, integrityScore));
  aiSuspectScore = Math.max(0, Math.min(100, aiSuspectScore));

  const blocked =
    telemetry.pasteAttempts > 0 ||
    telemetry.dropAttempts > 0 ||
    (mode === 'free' && telemetry.burstInsertCount >= 2) ||
    integrityScore < 55;

  return {
    passed: !blocked,
    integrityScore,
    aiSuspectScore,
    requiresAuthorDefense: !blocked, // All 90+ writing certifications require 2-question author defense!
    flags,
    summary: blocked
      ? '触发防作弊拦截：请自主逐字构思写作，勿粘贴或使用 AI 代写'
      : flags.length > 0
        ? '已记录轻微异常信号，需通过下方「作者自证 2 问」完成 90+ 认证'
        : '键击节奏自然，完成下方「作者自证 2 问」即可获得 90+ 真实力认证',
  };
}

const CONNECTOR_ROLES: readonly {
  regex: RegExp;
  word: string;
  role: string;
  distractors: [string, string, string];
}[] = [
  {
    regex: /\b(because|since|as a result)\b/i,
    word: 'because / since',
    role: '引出原因或逻辑依据（因果关系）',
    distractors: ['表示时间先后顺序', '引出与前文相反的转折', '列举平行例子'],
  },
  {
    regex: /\b(however|but|although|though)\b/i,
    word: 'however / although / but',
    role: '表达语义转折或让步对比',
    distractors: ['表示纯粹的并列叠加', '表示动作发生的地点', '用于总结全文结尾'],
  },
  {
    regex: /\b(first|firstly|second|finally|then|after that)\b/i,
    word: 'first / then / finally',
    role: '梳理叙述层次与时间先后顺序',
    distractors: ['表示假设条件', '表达强烈转折冲突', '引出对比反例'],
  },
  {
    regex: /\b(so|therefore|thus)\b/i,
    word: 'so / therefore',
    role: '由前文原因顺理成章推出结果',
    distractors: ['提出反问质疑', '引入相反观点', '补充时间背景'],
  },
  {
    regex: /\b(for example|such as)\b/i,
    word: 'for example / such as',
    role: '给出具体事例支撑前文观点',
    distractors: ['表示因果推导', '表示条件假设', '表达让步转折'],
  },
];

/**
 * Generates 2 dynamic Author-Defense questions extracted directly from the student's OWN essay
 * so someone who pasted AI text or had an adult write it cannot pass without understanding the text.
 */
export function buildAuthorDefenseQuestions(
  essayText: string,
  expectedKeywords: string[]
): AuthorDefenseQuestion[] {
  const sentences = essayText
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 16);

  const questions: AuthorDefenseQuestion[] = [];

  // Q1: Connector / discourse role from the student's own sentence
  let matchedConn = CONNECTOR_ROLES[0];
  let matchedSentence = sentences[0] || essayText.slice(0, 90);
  for (const s of sentences) {
    const hit = CONNECTOR_ROLES.find((c) => c.regex.test(s));
    if (hit) {
      matchedConn = hit;
      matchedSentence = s;
      break;
    }
  }

  const q1Options = [matchedConn.role, ...matchedConn.distractors];
  const q1Shift = (matchedSentence.length % 4);
  const q1Rotated = q1Options.map((_, i) => q1Options[(i + q1Shift) % 4]);
  const q1Ans = q1Rotated.indexOf(matchedConn.role);

  questions.push({
    id: 'defense-discourse',
    prompt: `你在作文中写了下面这句话，其中连接表达（${matchedConn.word}）在这里起什么逻辑作用？`,
    excerpt: matchedSentence.slice(0, 120),
    options: q1Rotated,
    answerIndex: q1Ans,
    explanation: `正确理解自己使用的连接词逻辑，证明这篇作文确实是由你自主构思的。`,
  });

  // Q2: Tense / structural self-check on a sentence from the essay
  const targetSent = sentences[Math.min(1, sentences.length - 1)] || matchedSentence;
  const hasPast = /\b(was|were|went|visited|played|saw|had|did|felt|enjoyed|decided|took)\b/i.test(targetSent);
  const hasFuture = /\b(will|going to|plan to|hope to|would like)\b/i.test(targetSent);
  const hasModal = /\b(should|must|can|could|need to)\b/i.test(targetSent);

  let correctLabel = '一般现在时：描述常态习惯、客观事实或当前看法';
  let distractors = [
    '一般过去时：回忆已经发生过的具体经历',
    '一般将来时：表达未来计划或打算',
    '被动语态：强调动作承受者而非执行者',
  ];
  if (hasPast) {
    correctLabel = '一般过去时：回忆已经发生过的具体经历';
    distractors = [
      '一般将来时：表达未来计划或打算',
      '现在进行时：描述此刻正在进行的动作',
      '祈使句：直接发出命令或警告',
    ];
  } else if (hasFuture) {
    correctLabel = '一般将来时 / 意愿结构：表达接下来的计划或目标';
    distractors = [
      '一般过去时：叙述上周已经完成的事件',
      '过去进行时：描述过去某一时刻正在发生的事',
      '感叹句：单纯表达惊讶情绪',
    ];
  } else if (hasModal) {
    correctLabel = '情态动词结构：提出建议、能力或行动倡议';
    distractors = [
      '过去完成时：表示过去的过去',
      '纯名词短语：不含任何谓语动词',
      '反意疑问句：用来向读者求证',
    ];
  }

  const kwHit = expectedKeywords.find((kw) => essayText.toLowerCase().includes(kw.toLowerCase()));
  const q2Opts = [correctLabel, ...distractors];
  const q2Shift = (targetSent.length + (kwHit ? kwHit.length : 3)) % 4;
  const q2Rotated = q2Opts.map((_, i) => q2Opts[(i + q2Shift) % 4]);
  const q2Ans = q2Rotated.indexOf(correctLabel);

  questions.push({
    id: 'defense-structure',
    prompt: kwHit
      ? `你在文中用到了核心词「${kwHit}」，下面这句主干采用了哪种时态或句式功能？`
      : '下面这句出自你刚刚提交的作文，它主要采用了哪种时态或句式功能？',
    excerpt: targetSent.slice(0, 120),
    options: q2Rotated,
    answerIndex: q2Ans,
    explanation: `能准确说出自己句子的时态与功能，说明你真正掌握了句型而非照搬 AI 成品。`,
  });

  return questions;
}

// ============================================================================
// PERSISTENCE & CERTIFICATION RECORD
// ============================================================================

function normalizeAccountId(accountId: string): string {
  return (accountId || 'default').trim().toLowerCase();
}

function storageKey(accountId: string): string {
  return `${ANTICHEAT_STORAGE_PREFIX}${normalizeAccountId(accountId)}`;
}

export function createInitialMasteryCertRecord(accountId: string): MasteryCertificationRecord {
  const safeId = normalizeAccountId(accountId);
  if (safeId === 'test') {
    // Demo account seeds 1 verified 90+ per pillar so reviewers can inspect unlocked & locked PUBG maps/weathers/vehicles
    return {
      reading90Count: 1,
      listening90Count: 1,
      writing90Count: 1,
      math90Count: 1,
      physics90Count: 1,
      chinese90Count: 1,
      history90Count: 1,
      bestReadingScore: 95,
      bestListeningScore: 94,
      bestWritingScore: 92,
      bestMathScore: 96,
      bestPhysicsScore: 92,
      bestChineseScore: 94,
      bestHistoryScore: 93,
      authorDefensePassed: 1,
      authorDefenseFailed: 0,
      pasteBlockedTotal: 0,
      fastGuessFlagTotal: 0,
      aiSuspectFlagTotal: 0,
      integrityScore: 98,
      recentEvents: [],
      unlockedMapIds: ['zero_dam', 'layali_grove', 'erangel_island'],
      unlockedWeatherIds: ['clear_day', 'golden_dusk', 'dense_fog'],
      unlockedVehicleIds: ['none', 'uaz_jeep'],
    };
  }
  // cc, aaa, and all new accounts start strictly at 0
  return {
    reading90Count: 0,
    listening90Count: 0,
    writing90Count: 0,
    math90Count: 0,
    physics90Count: 0,
    chinese90Count: 0,
    history90Count: 0,
    bestReadingScore: 0,
    bestListeningScore: 0,
    bestWritingScore: 0,
    bestMathScore: 0,
    bestPhysicsScore: 0,
    bestChineseScore: 0,
    bestHistoryScore: 0,
    authorDefensePassed: 0,
    authorDefenseFailed: 0,
    pasteBlockedTotal: 0,
    fastGuessFlagTotal: 0,
    aiSuspectFlagTotal: 0,
    integrityScore: 100,
    recentEvents: [],
    unlockedMapIds: ['zero_dam'],
    unlockedWeatherIds: ['clear_day'],
    unlockedVehicleIds: ['none'],
  };
}

export function loadMasteryCertRecord(accountId: string): MasteryCertificationRecord {
  const safeId = normalizeAccountId(accountId);
  const fallback = createInitialMasteryCertRecord(safeId);
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(storageKey(safeId));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<MasteryCertificationRecord>;
    return {
      ...fallback,
      ...parsed,
      unlockedMapIds: Array.isArray(parsed.unlockedMapIds)
        ? Array.from(new Set(['zero_dam', ...parsed.unlockedMapIds]))
        : fallback.unlockedMapIds,
      unlockedWeatherIds: Array.isArray(parsed.unlockedWeatherIds)
        ? Array.from(new Set(['clear_day', ...parsed.unlockedWeatherIds]))
        : fallback.unlockedWeatherIds,
      unlockedVehicleIds: Array.isArray(parsed.unlockedVehicleIds)
        ? Array.from(new Set(['none', ...parsed.unlockedVehicleIds]))
        : fallback.unlockedVehicleIds,
      recentEvents: Array.isArray(parsed.recentEvents) ? parsed.recentEvents.slice(0, 20) : [],
    };
  } catch {
    return fallback;
  }
}

export function saveMasteryCertRecord(
  accountId: string,
  record: MasteryCertificationRecord
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey(accountId), JSON.stringify(record));
  } catch {
    // ignore quota error
  }
}

export function recordMasteryAttempt(
  accountId: string,
  payload: {
    category: MasteryCertCategory;
    score: number;
    integrityPassed: boolean;
    authorDefensePassed?: boolean;
    pasteBlocked?: number;
    fastGuessFlags?: number;
    aiSuspectFlags?: number;
    auditNote?: string;
  }
): { record: MasteryCertificationRecord; certified90: boolean } {
  const rec = loadMasteryCertRecord(accountId);
  const score = Math.max(0, Math.min(100, Math.round(payload.score)));

  if (payload.pasteBlocked && payload.pasteBlocked > 0) {
    rec.pasteBlockedTotal += payload.pasteBlocked;
    rec.integrityScore = Math.max(20, rec.integrityScore - payload.pasteBlocked * 6);
  }
  if (payload.fastGuessFlags && payload.fastGuessFlags > 0) {
    rec.fastGuessFlagTotal += payload.fastGuessFlags;
    rec.integrityScore = Math.max(30, rec.integrityScore - payload.fastGuessFlags * 3);
  }
  if (payload.aiSuspectFlags && payload.aiSuspectFlags > 0) {
    rec.aiSuspectFlagTotal += payload.aiSuspectFlags;
    rec.integrityScore = Math.max(25, rec.integrityScore - payload.aiSuspectFlags * 5);
  }

  if (payload.authorDefensePassed === true) {
    rec.authorDefensePassed += 1;
    rec.integrityScore = Math.min(100, rec.integrityScore + 2);
  } else if (payload.authorDefensePassed === false) {
    rec.authorDefenseFailed += 1;
    rec.integrityScore = Math.max(20, rec.integrityScore - 10);
  }

  const certified90 =
    score >= 90 &&
    payload.integrityPassed &&
    (payload.category !== 'writing_90' || payload.authorDefensePassed === true);

  if (payload.category === 'reading_90') {
    rec.bestReadingScore = Math.max(rec.bestReadingScore, score);
    if (certified90) rec.reading90Count += 1;
  } else if (payload.category === 'listening_90') {
    rec.bestListeningScore = Math.max(rec.bestListeningScore, score);
    if (certified90) rec.listening90Count += 1;
  } else if (payload.category === 'writing_90') {
    rec.bestWritingScore = Math.max(rec.bestWritingScore, score);
    if (certified90) rec.writing90Count += 1;
  } else if (payload.category === 'math_90') {
    rec.bestMathScore = Math.max(rec.bestMathScore, score);
    if (certified90) rec.math90Count += 1;
  } else if (payload.category === 'physics_90') {
    rec.bestPhysicsScore = Math.max(rec.bestPhysicsScore, score);
    if (certified90) rec.physics90Count += 1;
  } else if (payload.category === 'chinese_90') {
    rec.bestChineseScore = Math.max(rec.bestChineseScore, score);
    if (certified90) rec.chinese90Count += 1;
  } else if (payload.category === 'history_90') {
    rec.bestHistoryScore = Math.max(rec.bestHistoryScore, score);
    if (certified90) rec.history90Count += 1;
  }

  if (certified90) {
    rec.integrityScore = Math.min(100, rec.integrityScore + 1);
  } else if (!payload.integrityPassed && payload.auditNote) {
    const catMap: Record<MasteryCertCategory, CheatAuditEvent['category']> = {
      reading_90: 'reading',
      listening_90: 'listening',
      writing_90: 'writing',
      math_90: 'math',
      physics_90: 'physics',
      chinese_90: 'chinese',
      history_90: 'history',
    };
    const auditEvent: CheatAuditEvent = {
      at: Date.now(),
      category: catMap[payload.category],
      severity: 'block',
      reason: payload.auditNote,
    };
    rec.recentEvents = [auditEvent, ...rec.recentEvents].slice(0, 20);
  }

  saveMasteryCertRecord(accountId, rec);
  return { record: rec, certified90 };
}

export function unlockWorldAssetInRecord(
  accountId: string,
  kind: 'map' | 'weather' | 'vehicle',
  assetId: string
): MasteryCertificationRecord {
  const rec = loadMasteryCertRecord(accountId);
  if (kind === 'map' && !rec.unlockedMapIds.includes(assetId)) {
    rec.unlockedMapIds = [...rec.unlockedMapIds, assetId];
  } else if (kind === 'weather' && !rec.unlockedWeatherIds.includes(assetId)) {
    rec.unlockedWeatherIds = [...rec.unlockedWeatherIds, assetId];
  } else if (kind === 'vehicle' && !rec.unlockedVehicleIds.includes(assetId)) {
    rec.unlockedVehicleIds = [...rec.unlockedVehicleIds, assetId];
  }
  saveMasteryCertRecord(accountId, rec);
  return rec;
}
