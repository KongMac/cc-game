import type { DeltaMapId, DeltaWeatherId } from './battlefieldMaps';
import { getPlayerProgressionStats } from './gameCatalog';
import type { DailyFullPlanSummary } from './regionCurriculumMap';
import { SECTORS } from './sectors';
import { VOCAB_LIST } from './vocab';
import type { PlayerState, SectorId, SkillDimension, VocabWord } from '../types/game';

export type TournamentGoalKind =
  | 'vocab_mastery'
  | 'skill_focus'
  | 'wrong_cleared'
  | 'combat_tournament';

export type PassScoreThreshold = 70 | 80 | 90 | 95;
export type CombatDifficultyId = 'relaxed' | 'standard' | 'hardcore';
export type ExamPaperSkillKey = 'vocab' | 'grammar' | 'listening' | 'reading' | 'writing';

export interface ParentExamConfig {
  /** Passing score threshold (0-100) required for unit tests & tournament phases (default: 90) */
  passScoreThreshold: PassScoreThreshold;
  /** Parent-adjustable combat difficulty for 3D arenas (default: 'hardcore') */
  combatDifficulty: CombatDifficultyId;
  /** Mix authentic local final-exam questions into unit-test missions (default: true) */
  mixFinalExamInUnitTests: boolean;
  /** Weave core exam sentences & situational dialogues into combat crates & unit tests (default: true) */
  includeSentencesInGame: boolean;
  /** Optional speaking module — off by default when local exam doesn't test oral; parent-togglable (default: false) */
  includeSpeakingOptional: boolean;
  /** Experience guardrail: max 1–2 speaking prompts per mission even when enabled, always w/ 1-tap silent 4-choice fallback */
  speakingCapPerMission: 1 | 2;
}

export interface GamePlayMixProfile {
  sentenceRatio: number;
  speakingMaxPerMission: number;
  mixFinalExamRatio: number;
  experienceGuardSummary: string;
}

export interface CombatDifficultyTuning {
  id: CombatDifficultyId;
  label: string;
  desc: string;
  enemyHpMul: number;
  enemyDmgMul: number;
  ammoMul: number;
  bossShieldChipRatio: number;
}

export interface ExamSkillScores {
  vocab: number; // 0-20
  grammar: number; // 0-20
  listening: number; // 0-20
  reading: number; // 0-20
  writing: number; // 0-20
}

export interface UnitExamRecord {
  unitId: string;
  unitLabel: string;
  bestScore: number; // 0-100
  passed: boolean;
  mixFinalIncluded: boolean;
  skillScores: ExamSkillScores;
  updatedAt?: string;
}

export interface ExamSectionReadiness {
  key: ExamPaperSkillKey;
  /** Parent-facing explicit exam section label (单词与拼写 / 语法与句型 / 听力理解 / 阅读理解 / 作文表达) */
  label: string;
  /** Child-facing immersive game dimension label (词弹精准 / 战术构装 / 声呐破译 / 情报解译 / 战地电报) */
  gameLabel: string;
  score: number; // 0-20
  maxScore: number; // 20
  minPassScore: number; // scales dynamically with passScoreThreshold (70->14, 80->16, 90->18, 95->19)
  passed: boolean;
  actionTab: 'vocab' | 'ops' | 'raid' | 'writing';
}

export interface TournamentGoalStatus {
  id: string;
  kind: TournamentGoalKind;
  label: string;
  detail: string;
  current: number;
  target: number;
  completed: boolean;
  actionRoute: 'range' | 'roam' | 'daily_plan' | 'wrong_revenge' | 'study_dock';
}

export interface TournamentPhaseSpec {
  id: string;
  phaseNumber: 1 | 2 | 3 | 4 | 5;
  title: string;
  /** Child-facing pure tactical game phase title (zero exam wording) */
  gameTitle: string;
  /** Child-facing pure tactical game mission subtitle (zero exam wording) */
  gameSubtitle: string;
  /** Child-facing game skill requirement label */
  gameSkillLabel: string;
  /** Parent-facing transparent equivalent exam title (displayed in ParentDashboard & ParentTournamentSummary) */
  examEquivalentTitle: string;
  linkedStage: number;
  linkedMapId: DeltaMapId;
  linkedWeatherId: DeltaWeatherId;
  requiredWords: number;
  requiredUnitPasses: number;
  requiredSkillDim?: 'vocab' | 'grammar' | 'listening' | 'cloze' | 'reading' | 'writing';
  requiredSkillLabel: string;
  minExamScore: number;
  rewardBadge: string;
  rewardCoins: number;
}

export interface TournamentPhaseEvaluation {
  spec: TournamentPhaseSpec;
  unlocked: boolean;
  completed: boolean;
  completionPct: number;
  estimatedExamScore: number;
  examGrade: 'S' | 'A' | 'B+' | 'B' | '待达标';
  pendingWrongCount: number;
  goals: TournamentGoalStatus[];
  missingGoalLabels: string[];
  lockedReason?: string;
  /** Parent-configured active exam blueprint settings & 100-pt matrix telemetry */
  passScoreThreshold: PassScoreThreshold;
  combatDifficulty: CombatDifficultyId;
  mixFinalExamInUnitTests: boolean;
  unitExamRecords: UnitExamRecord[];
  examSections: ExamSectionReadiness[];
  passedUnitsCount: number;
  totalUnitsCount: number;
}

export interface TournamentProgressState {
  accountId: string;
  clearedPhaseIds: string[];
  phaseBestScores: Record<
    string,
    { score: number; accuracy: number; clearedAt: string; cratesOpened: number }
  >;
  revengeClearedWordIds: string[];
  totalWrongRevengeClears: number;
  examConfig: ParentExamConfig;
  unitExamRecords: Record<string, UnitExamRecord>;
  updatedAt: string;
}

export interface PendingWrongWordItem {
  id: string;
  word: string;
  phonetic?: string;
  meaning: string;
  example?: string;
}

export interface StageAccessCheck {
  allowed: boolean;
  blockingPhase?: TournamentPhaseEvaluation;
  missingGoals: string[];
}

const TOURNAMENT_STORAGE_PREFIX = 'delta_lexicon_tournament_v1_';

export const PASS_SCORE_OPTIONS: PassScoreThreshold[] = [70, 80, 90, 95];

export const DEFAULT_PARENT_EXAM_CONFIG: ParentExamConfig = {
  passScoreThreshold: 90,
  combatDifficulty: 'hardcore',
  mixFinalExamInUnitTests: true,
  includeSentencesInGame: true,
  includeSpeakingOptional: false,
  speakingCapPerMission: 1,
};

/**
 * Computes the experience-guarded gameplay content mix driven by ParentExamConfig:
 * - Sentences weave smoothly into 25% of in-mission tasks when enabled.
 * - Optional speaking is strictly capped at 1–2 prompts per mission (0 when off) with 1-tap silent 4-choice fallback.
 * - Final-exam mixing adds 30% real district exam items into unit-test missions when enabled.
 */
export function getGamePlayMixProfile(config: ParentExamConfig): GamePlayMixProfile {
  const safeSentence = config?.includeSentencesInGame !== false;
  const safeSpeaking = Boolean(config?.includeSpeakingOptional);
  const speakingCap: 1 | 2 = config?.speakingCapPerMission === 2 ? 2 : 1;
  const safeMixFinal = config?.mixFinalExamInUnitTests !== false;

  const sentenceRatio = safeSentence ? 0.25 : 0;
  const speakingMaxPerMission = safeSpeaking ? speakingCap : 0;
  const mixFinalExamRatio = safeMixFinal ? 0.3 : 0;

  const activeParts: string[] = [];
  if (safeSentence) activeParts.push('核心句型融入实战（25%）');
  if (safeMixFinal) activeParts.push('单元测试混入期末真题（30%）');
  if (safeSpeaking) {
    activeParts.push(`备选口语开启（体验护栏锁定每局最多 ${speakingCap} 次呼号，支持一键静音4选1）`);
  } else {
    activeParts.push('口语备选当前关闭（专注笔试与听力射击心流）');
  }

  return {
    sentenceRatio,
    speakingMaxPerMission,
    mixFinalExamRatio,
    experienceGuardSummary: activeParts.join(' · '),
  };
}

const DIFFICULTY_TUNING_MAP: Record<CombatDifficultyId, CombatDifficultyTuning> = {
  relaxed: {
    id: 'relaxed',
    label: '轻松启航',
    desc: '敌军血量与伤害更柔和、弹药更充裕，适合打基础或低年级稳步拿 90+ 过关',
    enemyHpMul: 0.72,
    enemyDmgMul: 0.65,
    ammoMul: 1.35,
    bossShieldChipRatio: 0.45,
  },
  standard: {
    id: 'standard',
    label: '标准特战',
    desc: '均衡对抗强度与解码节奏，兼顾战斗爽感与全维高分稳定输出',
    enemyHpMul: 0.9,
    enemyDmgMul: 0.85,
    ammoMul: 1.12,
    bossShieldChipRatio: 0.25,
  },
  hardcore: {
    id: 'hardcore',
    label: '硬核摸金',
    desc: '苍穹战术高强度实战压制，重甲巡逻与 BOSS 护盾须靠开箱破译与战术道具破局',
    enemyHpMul: 1.0,
    enemyDmgMul: 1.0,
    ammoMul: 1.0,
    bossShieldChipRatio: 0.15,
  },
};

export function getDifficultyTuning(difficulty: CombatDifficultyId): CombatDifficultyTuning {
  return DIFFICULTY_TUNING_MAP[difficulty] || DIFFICULTY_TUNING_MAP.hardcore;
}

export const SEMESTER_UNIT_LIST: { unitId: SectorId; unitLabel: string }[] = SECTORS.filter(
  (s) => s.id !== 'G7'
).map((s) => ({
  unitId: s.id,
  unitLabel: `${s.id} · ${s.unitLabel}`,
}));

export const EXAM_TOURNAMENT_PHASES: TournamentPhaseSpec[] = [
  {
    id: 'phase-1',
    phaseNumber: 1,
    title: '第一阶段 · 沧澜水坝前哨定级赛',
    gameTitle: '第一阶段 · 沧澜水坝前哨定级赛',
    gameSubtitle: '星区主线：前哨星区清缴与高阶精英战',
    gameSkillLabel: '五大核心战力（词弹/构装/声呐/情报/电报）+ 1 星区清缴',
    examEquivalentTitle: '等价考试：各单元过关测（含期末真题混测）',
    linkedStage: 1,
    linkedMapId: 'zero_dam',
    linkedWeatherId: 'clear_day',
    requiredWords: 10,
    requiredUnitPasses: 1,
    requiredSkillDim: 'vocab',
    requiredSkillLabel: '期末五大必考板块（词/语/听/读/写）+ 单元达标',
    minExamScore: 90,
    rewardBadge: '沧澜前哨精英徽章',
    rewardCoins: 1800,
  },
  {
    id: 'phase-2',
    phaseNumber: 2,
    title: '第二阶段 · 翠岭溪谷构装攻防赛',
    gameTitle: '第二阶段 · 翠岭溪谷构装攻防赛',
    gameSubtitle: '星区主线：战术构装防线突破 + 双星区连战',
    gameSkillLabel: '战术构装突破 + 五大战力达标 + 2 星区清缴',
    examEquivalentTitle: '等价考试：语法句型专项 + 双单元过关考',
    linkedStage: 2,
    linkedMapId: 'layali_grove',
    linkedWeatherId: 'golden_dusk',
    requiredWords: 22,
    requiredUnitPasses: 2,
    requiredSkillDim: 'grammar',
    requiredSkillLabel: '语法专项 + 五大板块过关 + 2 单元达标',
    minExamScore: 90,
    rewardBadge: '翠岭构装狙击徽章',
    rewardCoins: 2800,
  },
  {
    id: 'phase-3',
    phaseNumber: 3,
    title: '第三阶段 · 星港基地声呐突围赛',
    gameTitle: '第三阶段 · 星港基地声呐突围赛',
    gameSubtitle: '星区主线：声呐破译空袭突围 + 半程星区制霸',
    gameSkillLabel: '声呐破译与密文突围 + 五大战力达标 + 4 星区清缴',
    examEquivalentTitle: '等价考试：听力完形专项 + 半程单元大考',
    linkedStage: 3,
    linkedMapId: 'space_city',
    linkedWeatherId: 'storm_rain',
    requiredWords: 38,
    requiredUnitPasses: 4,
    requiredSkillDim: 'listening',
    requiredSkillLabel: '听力/完形专项 + 五大板块过关 + 4 单元达标',
    minExamScore: 90,
    rewardBadge: '星港空袭突围徽章',
    rewardCoins: 4000,
  },
  {
    id: 'phase-4',
    phaseNumber: 4,
    title: '第四阶段 · 赤沙古城绝密锦标赛',
    gameTitle: '第四阶段 · 赤沙古城绝密锦标赛',
    gameSubtitle: '星区主线：高危情报解译 + 装甲锦标赛',
    gameSkillLabel: '情报解译与战地电报 + 五大战力达标 + 6 星区清缴',
    examEquivalentTitle: '等价考试：本区县近3年全真期末模拟考',
    linkedStage: 4,
    linkedMapId: 'brakkesh',
    linkedWeatherId: 'sandstorm',
    requiredWords: 58,
    requiredUnitPasses: 6,
    requiredSkillDim: 'reading',
    requiredSkillLabel: '阅读/写作专项 + 五大板块过关 + 6 单元达标',
    minExamScore: 90,
    rewardBadge: '赤沙装甲锦标勋章',
    rewardCoins: 5800,
  },
  {
    id: 'phase-5',
    phaseNumber: 5,
    title: '第五阶段 · 极光科研站巅峰总决赛',
    gameTitle: '第五阶段 · 极光科研站巅峰总决赛',
    gameSubtitle: '星区主线：全星区制霸 + 极光联合兵种巅峰决战',
    gameSkillLabel: '五大核心战力全优 + 全域 8 星区清缴',
    examEquivalentTitle: '等价考试：全册单元清关 + 期末综合大考巅峰决赛',
    linkedStage: 5,
    linkedMapId: 'arctic_outpost',
    linkedWeatherId: 'blizzard_night',
    requiredWords: 85,
    requiredUnitPasses: 8,
    requiredSkillDim: 'writing',
    requiredSkillLabel: '五大期末板块全优 + 全册 8 单元过关',
    minExamScore: 90,
    rewardBadge: '极光巅峰统帅印章',
    rewardCoins: 8800,
  },
];

const VALID_PHASE_IDS = new Set<string>(EXAM_TOURNAMENT_PHASES.map((p) => p.id));

const VOCAB_BY_ID: Map<string, VocabWord> = new Map(VOCAB_LIST.map((w) => [w.id, w]));
const VOCAB_BY_WORD_LOWER: Map<string, VocabWord> = new Map(
  VOCAB_LIST.map((w) => [w.word.trim().toLowerCase(), w])
);
const VOCAB_BY_ZH: Map<string, VocabWord> = new Map(
  VOCAB_LIST.map((w) => [w.zh.trim(), w])
);

function sanitizePassScoreThreshold(raw: unknown): PassScoreThreshold {
  const n = Number(raw);
  if (n === 70 || n === 80 || n === 90 || n === 95) return n;
  return DEFAULT_PARENT_EXAM_CONFIG.passScoreThreshold;
}

function sanitizeCombatDifficulty(raw: unknown): CombatDifficultyId {
  if (raw === 'relaxed' || raw === 'standard' || raw === 'hardcore') return raw;
  return DEFAULT_PARENT_EXAM_CONFIG.combatDifficulty;
}

function sanitizeSpeakingCap(raw: unknown): 1 | 2 {
  return Number(raw) === 2 ? 2 : 1;
}

function sanitizeExamConfig(raw: unknown): ParentExamConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_PARENT_EXAM_CONFIG };
  }
  const obj = raw as Record<string, unknown>;
  return {
    passScoreThreshold: sanitizePassScoreThreshold(obj.passScoreThreshold),
    combatDifficulty: sanitizeCombatDifficulty(obj.combatDifficulty),
    mixFinalExamInUnitTests:
      typeof obj.mixFinalExamInUnitTests === 'boolean'
        ? obj.mixFinalExamInUnitTests
        : DEFAULT_PARENT_EXAM_CONFIG.mixFinalExamInUnitTests,
    includeSentencesInGame:
      typeof obj.includeSentencesInGame === 'boolean'
        ? obj.includeSentencesInGame
        : DEFAULT_PARENT_EXAM_CONFIG.includeSentencesInGame,
    includeSpeakingOptional:
      typeof obj.includeSpeakingOptional === 'boolean'
        ? obj.includeSpeakingOptional
        : DEFAULT_PARENT_EXAM_CONFIG.includeSpeakingOptional,
    speakingCapPerMission:
      obj.speakingCapPerMission !== undefined
        ? sanitizeSpeakingCap(obj.speakingCapPerMission)
        : DEFAULT_PARENT_EXAM_CONFIG.speakingCapPerMission,
  };
}

function clampSkill20(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(20, Math.round(n)));
}

function sanitizeUnitExamRecord(
  raw: unknown,
  threshold: PassScoreThreshold
): UnitExamRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.unitId !== 'string' || !obj.unitId.trim()) return null;
  const unitId = obj.unitId.trim();
  const unitMeta = SEMESTER_UNIT_LIST.find((u) => u.unitId === unitId);
  const rawSkills =
    obj.skillScores && typeof obj.skillScores === 'object'
      ? (obj.skillScores as Record<string, unknown>)
      : {};
  const skillScores: ExamSkillScores = {
    vocab: clampSkill20(rawSkills.vocab),
    grammar: clampSkill20(rawSkills.grammar),
    listening: clampSkill20(rawSkills.listening),
    reading: clampSkill20(rawSkills.reading),
    writing: clampSkill20(rawSkills.writing),
  };
  const computedSum =
    skillScores.vocab +
    skillScores.grammar +
    skillScores.listening +
    skillScores.reading +
    skillScores.writing;
  const rawBest = Number(obj.bestScore);
  const bestScore = Math.max(
    computedSum,
    Number.isFinite(rawBest) ? Math.max(0, Math.min(100, Math.round(rawBest))) : 0
  );
  return {
    unitId,
    unitLabel:
      typeof obj.unitLabel === 'string' && obj.unitLabel.trim()
        ? obj.unitLabel.trim()
        : unitMeta?.unitLabel || unitId,
    bestScore,
    passed: bestScore >= threshold,
    mixFinalIncluded: Boolean(obj.mixFinalIncluded),
    skillScores,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : undefined,
  };
}

function createEmptyTournamentState(accountId: string): TournamentProgressState {
  const safeAccount = (accountId || 'default').trim() || 'default';
  return {
    accountId: safeAccount,
    clearedPhaseIds: [],
    phaseBestScores: {},
    revengeClearedWordIds: [],
    totalWrongRevengeClears: 0,
    examConfig: { ...DEFAULT_PARENT_EXAM_CONFIG },
    unitExamRecords: {},
    updatedAt: new Date(0).toISOString(),
  };
}

function getTournamentStorageKey(accountId: string): string {
  const safeAccount = (accountId || 'default').trim() || 'default';
  return `${TOURNAMENT_STORAGE_PREFIX}${safeAccount}`;
}

export function loadTournamentState(accountId: string): TournamentProgressState {
  const fallback = createEmptyTournamentState(accountId);
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(getTournamentStorageKey(accountId));
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return fallback;
    const obj = parsed as Record<string, unknown>;

    const examConfig = sanitizeExamConfig(obj.examConfig);

    const clearedSet = new Set<string>();
    if (Array.isArray(obj.clearedPhaseIds)) {
      for (const id of obj.clearedPhaseIds) {
        if (typeof id === 'string' && VALID_PHASE_IDS.has(id)) {
          clearedSet.add(id);
        }
      }
    }

    const phaseBestScores: TournamentProgressState['phaseBestScores'] = {};
    if (obj.phaseBestScores && typeof obj.phaseBestScores === 'object') {
      for (const [phaseId, rec] of Object.entries(
        obj.phaseBestScores as Record<string, unknown>
      )) {
        if (!VALID_PHASE_IDS.has(phaseId) || !rec || typeof rec !== 'object') continue;
        const r = rec as Record<string, unknown>;
        const score = Number(r.score);
        const accuracy = Number(r.accuracy);
        const cratesOpened = Number(r.cratesOpened);
        phaseBestScores[phaseId] = {
          score: Number.isFinite(score) ? Math.max(0, Math.min(100, Math.round(score))) : 0,
          accuracy: Number.isFinite(accuracy)
            ? Math.max(0, Math.min(100, Math.round(accuracy)))
            : 0,
          clearedAt: typeof r.clearedAt === 'string' ? r.clearedAt : new Date().toISOString(),
          cratesOpened: Number.isFinite(cratesOpened) ? Math.max(0, Math.floor(cratesOpened)) : 0,
        };
      }
    }

    const unitExamRecords: Record<string, UnitExamRecord> = {};
    if (obj.unitExamRecords && typeof obj.unitExamRecords === 'object') {
      for (const [uid, rawRec] of Object.entries(
        obj.unitExamRecords as Record<string, unknown>
      )) {
        const clean = sanitizeUnitExamRecord(rawRec, examConfig.passScoreThreshold);
        if (clean) {
          unitExamRecords[uid] = clean;
        }
      }
    }

    const revengeSet = new Set<string>();
    if (Array.isArray(obj.revengeClearedWordIds)) {
      for (const wid of obj.revengeClearedWordIds) {
        if (typeof wid === 'string' && wid.trim()) {
          revengeSet.add(wid.trim());
        }
      }
    }

    const rawClears = Number(obj.totalWrongRevengeClears);
    const totalWrongRevengeClears =
      Number.isFinite(rawClears) && rawClears >= 0 ? Math.floor(rawClears) : revengeSet.size;

    return {
      accountId: fallback.accountId,
      clearedPhaseIds: Array.from(clearedSet),
      phaseBestScores,
      revengeClearedWordIds: Array.from(revengeSet),
      totalWrongRevengeClears,
      examConfig,
      unitExamRecords,
      updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : fallback.updatedAt,
    };
  } catch {
    return fallback;
  }
}

export function saveTournamentState(state: TournamentProgressState): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(getTournamentStorageKey(state.accountId), JSON.stringify(state));
  } catch {
    // Ignore quota or private-browsing storage errors safely
  }
}

/**
 * Updates parent-adjustable exam blueprint settings (passing score bar 70/80/90/95,
 * combat difficulty relaxed/standard/hardcore, and final-exam mixing inside unit tests).
 */
export function updateParentExamConfig(
  accountId: string,
  patch: Partial<ParentExamConfig>
): TournamentProgressState {
  const prev = loadTournamentState(accountId);
  const nextConfig: ParentExamConfig = {
    passScoreThreshold:
      patch.passScoreThreshold !== undefined
        ? sanitizePassScoreThreshold(patch.passScoreThreshold)
        : prev.examConfig.passScoreThreshold,
    combatDifficulty:
      patch.combatDifficulty !== undefined
        ? sanitizeCombatDifficulty(patch.combatDifficulty)
        : prev.examConfig.combatDifficulty,
    mixFinalExamInUnitTests:
      patch.mixFinalExamInUnitTests !== undefined
        ? Boolean(patch.mixFinalExamInUnitTests)
        : prev.examConfig.mixFinalExamInUnitTests,
    includeSentencesInGame:
      patch.includeSentencesInGame !== undefined
        ? Boolean(patch.includeSentencesInGame)
        : prev.examConfig.includeSentencesInGame,
    includeSpeakingOptional:
      patch.includeSpeakingOptional !== undefined
        ? Boolean(patch.includeSpeakingOptional)
        : prev.examConfig.includeSpeakingOptional,
    speakingCapPerMission:
      patch.speakingCapPerMission !== undefined
        ? sanitizeSpeakingCap(patch.speakingCapPerMission)
        : prev.examConfig.speakingCapPerMission,
  };

  // Re-evaluate pass status on stored unit exam records under the updated parent threshold!
  const updatedUnitRecords: Record<string, UnitExamRecord> = {};
  for (const [uid, rec] of Object.entries(prev.unitExamRecords || {})) {
    updatedUnitRecords[uid] = {
      ...rec,
      passed: rec.bestScore >= nextConfig.passScoreThreshold,
    };
  }

  // Re-evaluate combat phase certification against the updated parent threshold!
  const nextClearedIds = Object.entries(prev.phaseBestScores || {})
    .filter(([, rec]) => rec.score >= nextConfig.passScoreThreshold)
    .map(([pid]) => pid);

  const next: TournamentProgressState = {
    ...prev,
    examConfig: nextConfig,
    unitExamRecords: updatedUnitRecords,
    clearedPhaseIds: nextClearedIds,
    updatedAt: new Date().toISOString(),
  };

  saveTournamentState(next);
  return next;
}

/**
 * Records a 100-point Unit Exam result across the 5 real final-exam sections
 * (vocab/grammar/listening/reading/writing, 20 pts each) and checks against parent passScoreThreshold.
 */
export function recordUnitExamResult(
  accountId: string,
  unitId: string,
  skillScores: Partial<ExamSkillScores>,
  mixFinalIncluded?: boolean
): TournamentProgressState {
  const prev = loadTournamentState(accountId);
  const cleanUnitId = (unitId || 'U1').trim() || 'U1';
  const unitMeta = SEMESTER_UNIT_LIST.find((u) => u.unitId === cleanUnitId);
  const existing = prev.unitExamRecords[cleanUnitId];

  const mergedSkills: ExamSkillScores = {
    vocab: Math.max(existing?.skillScores.vocab || 0, clampSkill20(skillScores.vocab)),
    grammar: Math.max(existing?.skillScores.grammar || 0, clampSkill20(skillScores.grammar)),
    listening: Math.max(
      existing?.skillScores.listening || 0,
      clampSkill20(skillScores.listening)
    ),
    reading: Math.max(existing?.skillScores.reading || 0, clampSkill20(skillScores.reading)),
    writing: Math.max(existing?.skillScores.writing || 0, clampSkill20(skillScores.writing)),
  };

  const totalScore =
    mergedSkills.vocab +
    mergedSkills.grammar +
    mergedSkills.listening +
    mergedSkills.reading +
    mergedSkills.writing;
  const bestScore = Math.max(existing?.bestScore || 0, totalScore);
  const nowIso = new Date().toISOString();

  const updatedRecord: UnitExamRecord = {
    unitId: cleanUnitId,
    unitLabel: existing?.unitLabel || unitMeta?.unitLabel || cleanUnitId,
    bestScore,
    passed: bestScore >= prev.examConfig.passScoreThreshold,
    mixFinalIncluded:
      mixFinalIncluded !== undefined
        ? Boolean(mixFinalIncluded)
        : existing?.mixFinalIncluded ?? prev.examConfig.mixFinalExamInUnitTests,
    skillScores: mergedSkills,
    updatedAt: nowIso,
  };

  const next: TournamentProgressState = {
    ...prev,
    unitExamRecords: {
      ...prev.unitExamRecords,
      [cleanUnitId]: updatedRecord,
    },
    updatedAt: nowIso,
  };

  saveTournamentState(next);
  return next;
}

/**
 * Extracts real, un-cleared wrong words from PlayerState (`vocabMastery` misses +
 * undefeated `wrongBounties`), excluding words already calibrated in revenge!
 */
export function getPendingWrongWords(
  playerState: PlayerState,
  tournamentState: TournamentProgressState
): PendingWrongWordItem[] {
  const clearedSet = new Set<string>(tournamentState.revengeClearedWordIds || []);
  const seenWordLower = new Set<string>();
  const seenIds = new Set<string>();
  const ranked: { item: PendingWrongWordItem; priority: number }[] = [];

  const pushItem = (item: PendingWrongWordItem, priority: number) => {
    const cleanId = item.id.trim();
    const wordKey = item.word.trim().toLowerCase();
    if (!cleanId || !wordKey) return;
    if (clearedSet.has(cleanId) || clearedSet.has(wordKey)) return;
    if (seenIds.has(cleanId) || seenWordLower.has(wordKey)) return;
    seenIds.add(cleanId);
    seenWordLower.add(wordKey);
    ranked.push({ item, priority });
  };

  // 1. Real vocabulary mastery misses (level < 3 or misses >= hits)
  for (const [wordId, rec] of Object.entries(playerState.vocabMastery || {})) {
    if (!rec) continue;
    const misses = (rec.recognitionMisses || 0) + (rec.spellingMisses || 0);
    const hits = (rec.recognitionHits || 0) + (rec.spellingHits || 0);
    const level = rec.level || 0;
    if (misses <= 0) continue;
    if (level >= 3 && hits > misses * 2) continue;

    const vocab = VOCAB_BY_ID.get(wordId);
    if (vocab) {
      pushItem(
        {
          id: vocab.id,
          word: vocab.word,
          phonetic: vocab.ipa,
          meaning: vocab.zh,
          example: vocab.example,
        },
        misses * 10 + (3 - Math.min(3, level)) * 5
      );
    }
  }

  // 2. Undefeated wrong bounties (vocab / listening / general matching words)
  for (const bounty of playerState.wrongBounties || []) {
    if (!bounty || bounty.defeated) continue;
    if (clearedSet.has(bounty.id)) continue;

    const ansRaw = (bounty.correctAnswer || '').trim();
    const ansLower = ansRaw.toLowerCase();
    const matchedVocab =
      VOCAB_BY_WORD_LOWER.get(ansLower) ||
      VOCAB_BY_ZH.get(ansRaw) ||
      VOCAB_LIST.find((w) => bounty.prompt && bounty.prompt.includes(w.word));

    if (matchedVocab) {
      pushItem(
        {
          id: matchedVocab.id,
          word: matchedVocab.word,
          phonetic: matchedVocab.ipa,
          meaning: matchedVocab.zh,
          example: matchedVocab.example,
        },
        20
      );
    } else if (
      (bounty.sourceType === 'vocab' || bounty.sourceType === 'listening') &&
      ansRaw &&
      bounty.prompt
    ) {
      pushItem(
        {
          id: bounty.id,
          word: ansRaw,
          meaning: bounty.prompt,
          example: bounty.ruleOrTip || undefined,
        },
        15
      );
    }
  }

  ranked.sort((a, b) => b.priority - a.priority);
  return ranked.map((r) => r.item);
}

function getDimAccuracyScore20(state: PlayerState, dims: SkillDimension[]): number {
  let correct = 0;
  let total = 0;
  for (const d of dims) {
    correct += Math.max(0, state.dimensionStats?.[d]?.correct || 0);
    total += Math.max(0, state.dimensionStats?.[d]?.total || 0);
  }
  if (total <= 0) return 0;
  // Require at least 4 real questions to earn full 20/20 so 1 lucky click cannot reach 20/20
  const effectiveAcc = correct / Math.max(4, total);
  return Math.max(0, Math.min(20, Math.round(effectiveAcc * 20)));
}

/**
 * Evaluates the 5 authentic Final-Exam Sections (单词 / 语法 / 听力 / 阅读理解 / 作文表达,
 * 20 pts each = 100 pts total) dynamically calibrated to the parent's passScoreThreshold!
 */
export function evaluateFiveExamSections(
  playerState: PlayerState,
  tournamentState: TournamentProgressState
): ExamSectionReadiness[] {
  const threshold = tournamentState.examConfig?.passScoreThreshold ?? 90;
  const minPassScore = Math.round(threshold * 0.2); // 70->14, 80->16, 90->18, 95->19

  // Best explicitly recorded skill scores across all unit exam records
  const recordedBest: ExamSkillScores = {
    vocab: 0,
    grammar: 0,
    listening: 0,
    reading: 0,
    writing: 0,
  };
  for (const rec of Object.values(tournamentState.unitExamRecords || {})) {
    if (!rec?.skillScores) continue;
    recordedBest.vocab = Math.max(recordedBest.vocab, clampSkill20(rec.skillScores.vocab));
    recordedBest.grammar = Math.max(recordedBest.grammar, clampSkill20(rec.skillScores.grammar));
    recordedBest.listening = Math.max(
      recordedBest.listening,
      clampSkill20(rec.skillScores.listening)
    );
    recordedBest.reading = Math.max(recordedBest.reading, clampSkill20(rec.skillScores.reading));
    recordedBest.writing = Math.max(recordedBest.writing, clampSkill20(rec.skillScores.writing));
  }

  // Derive live scores from PlayerState telemetry (strictly 0 on fresh accounts!)
  const liveVocab = getDimAccuracyScore20(playerState, ['vocab']);
  const liveGrammar = getDimAccuracyScore20(playerState, ['grammar']);
  const liveListening = getDimAccuracyScore20(playerState, ['listening']);
  const liveReading = getDimAccuracyScore20(playerState, ['reading', 'cloze']);

  const bestEssayScore15 = (playerState.savedEssays || []).reduce(
    (mx, e) => Math.max(mx, Math.max(0, Math.min(15, e?.score || 0))),
    0
  );
  const liveWritingFromEssay = bestEssayScore15 > 0 ? Math.round((bestEssayScore15 / 15) * 20) : 0;
  const liveWritingFromDim = getDimAccuracyScore20(playerState, ['writing']);
  const liveWriting = Math.max(liveWritingFromEssay, liveWritingFromDim);

  const scores: Record<ExamPaperSkillKey, number> = {
    vocab: Math.max(recordedBest.vocab, liveVocab),
    grammar: Math.max(recordedBest.grammar, liveGrammar),
    listening: Math.max(recordedBest.listening, liveListening),
    reading: Math.max(recordedBest.reading, liveReading),
    writing: Math.max(recordedBest.writing, liveWriting),
  };

  const defs: {
    key: ExamPaperSkillKey;
    label: string;
    gameLabel: string;
    actionTab: 'vocab' | 'ops' | 'raid' | 'writing';
  }[] = [
    { key: 'vocab', label: '单词与拼写', gameLabel: '词弹精准', actionTab: 'vocab' },
    { key: 'grammar', label: '语法与句型', gameLabel: '战术构装', actionTab: 'ops' },
    { key: 'listening', label: '听力理解', gameLabel: '声呐破译', actionTab: 'ops' },
    { key: 'reading', label: '阅读理解', gameLabel: '情报解译', actionTab: 'raid' },
    { key: 'writing', label: '作文表达', gameLabel: '战地电报', actionTab: 'writing' },
  ];

  return defs.map((d) => {
    const score = scores[d.key];
    return {
      key: d.key,
      label: d.label,
      gameLabel: d.gameLabel,
      score,
      maxScore: 20,
      minPassScore,
      passed: score >= minPassScore,
      actionTab: d.actionTab,
    };
  });
}

/**
 * Evaluates the full 100-point Unit Exam Matrix across all semester units (U1..U8),
 * combining recorded unit exams with real in-unit stage/vocab/writing performance.
 */
export function evaluateUnitExamMatrix(
  playerState: PlayerState,
  tournamentState: TournamentProgressState
): UnitExamRecord[] {
  const config = tournamentState.examConfig || DEFAULT_PARENT_EXAM_CONFIG;
  const threshold = config.passScoreThreshold;

  return SEMESTER_UNIT_LIST.map(({ unitId, unitLabel }) => {
    const stored = tournamentState.unitExamRecords?.[unitId];

    // Derive unit-level skill scores from actual campaign stage clears + vocab mastery + unit essays
    const s1 = playerState.campaignStages?.[`${unitId}-S1`];
    const s2 = playerState.campaignStages?.[`${unitId}-S2`];
    const s3 = playerState.campaignStages?.[`${unitId}-S3`];
    const s4 = playerState.campaignStages?.[`${unitId}-S4`];
    const s5 = playerState.campaignStages?.[`${unitId}-S5`];

    const stageScore20 = (rec: PlayerState['campaignStages'][string] | undefined) =>
      rec?.cleared ? Math.max(0, Math.min(20, Math.round(((rec.bestAccuracy || 0) / 100) * 20))) : 0;

    const unitVocabIds = VOCAB_LIST.filter((w) => w.sector === unitId);
    const masteredUnitWords = unitVocabIds.filter((w) => {
      const m = playerState.vocabMastery?.[w.id];
      return Boolean(m && ((m.recognitionHits || 0) > 0 || (m.spellingHits || 0) > 0));
    }).length;
    const vocabFromMastery =
      masteredUnitWords > 0
        ? Math.min(20, Math.round((masteredUnitWords / Math.min(12, Math.max(1, unitVocabIds.length))) * 20))
        : 0;

    const unitBestEssay = (playerState.savedEssays || [])
      .filter((e) => e.sector === unitId)
      .reduce((mx, e) => Math.max(mx, Math.max(0, Math.min(15, e.score || 0))), 0);
    const writingFromUnitEssay = unitBestEssay > 0 ? Math.round((unitBestEssay / 15) * 20) : 0;

    const skillScores: ExamSkillScores = {
      vocab: Math.max(
        stored?.skillScores.vocab || 0,
        stageScore20(s1),
        stageScore20(s2),
        vocabFromMastery
      ),
      grammar: Math.max(stored?.skillScores.grammar || 0, stageScore20(s3), stageScore20(s5)),
      listening: Math.max(stored?.skillScores.listening || 0, stageScore20(s4), stageScore20(s5)),
      reading: Math.max(stored?.skillScores.reading || 0, stageScore20(s4), stageScore20(s5)),
      writing: Math.max(
        stored?.skillScores.writing || 0,
        writingFromUnitEssay,
        playerState.sectorProgress?.[unitId]?.writingCleared ? 18 : 0
      ),
    };

    const summedScore =
      skillScores.vocab +
      skillScores.grammar +
      skillScores.listening +
      skillScores.reading +
      skillScores.writing;
    const bestScore = Math.max(stored?.bestScore || 0, summedScore);

    return {
      unitId,
      unitLabel,
      bestScore,
      passed: bestScore >= threshold,
      mixFinalIncluded: stored?.mixFinalIncluded ?? config.mixFinalExamInUnitTests,
      skillScores,
      updatedAt: stored?.updatedAt,
    };
  });
}

function getLegacyStageBestExamScore(playerState: PlayerState, linkedStage: number): number {
  let best = 0;
  const suffix = `-S${linkedStage}`;
  for (const [key, rec] of Object.entries(playerState.campaignStages || {})) {
    if (!key.endsWith(suffix) || !rec?.cleared) continue;
    const acc = Math.max(0, Math.min(100, Math.round(rec.bestAccuracy || 0)));
    const score = rec.bossDefeated
      ? Math.min(100, Math.round(acc * 0.85 + 15))
      : Math.min(88, Math.round(acc * 0.8 + 8));
    if (score > best) best = score;
  }
  return best;
}

function computeExamGrade(
  completed: boolean,
  estimatedExamScore: number
): 'S' | 'A' | 'B+' | 'B' | '待达标' {
  if (!completed) return '待达标';
  if (estimatedExamScore >= 92) return 'S';
  if (estimatedExamScore >= 85) return 'A';
  if (estimatedExamScore >= 78) return 'B+';
  return 'B';
}

/**
 * Evaluates all 5 exam-linked competitive tournament phases with strict sequential unlocking:
 * - Obeys parent-configured `passScoreThreshold` (default 90/100) & `mixFinalExamInUnitTests`.
 * - Tracks ALL 5 real final-exam sections (parent labels + child gameLabels) + semester unit matrix.
 * - HARD LOCK: Phase N+1 unlocks ONLY when Phase N has ALL required goals met.
 */
export function evaluateTournamentPhases(
  playerState: PlayerState,
  tournamentState: TournamentProgressState,
  dailyPlanProgress?: DailyFullPlanSummary,
  regionLabel?: string
): TournamentPhaseEvaluation[] {
  const config = tournamentState.examConfig || DEFAULT_PARENT_EXAM_CONFIG;
  const passScoreThreshold = config.passScoreThreshold;
  const stats = getPlayerProgressionStats(playerState);
  const pendingWrongWords = getPendingWrongWords(playerState, tournamentState);
  const pendingWrongCount = pendingWrongWords.length;
  const unitExamRecords = evaluateUnitExamMatrix(playerState, tournamentState);
  const examSections = evaluateFiveExamSections(playerState, tournamentState);
  const passedUnitsCount = unitExamRecords.filter((u) => u.passed).length;
  const totalUnitsCount = unitExamRecords.length;
  const passedSectionsCount = examSections.filter((s) => s.passed).length;
  const missingGameSectionNames = examSections.filter((s) => !s.passed).map((s) => s.gameLabel);
  const dailyDoneBonus = dailyPlanProgress?.allDone ? 1 : 0;

  const evaluations: TournamentPhaseEvaluation[] = [];

  for (let i = 0; i < EXAM_TOURNAMENT_PHASES.length; i++) {
    const baseSpec = EXAM_TOURNAMENT_PHASES[i];
    const mixTag = config.mixFinalExamInUnitTests ? ' · 含期末混测' : '';
    const eliteTag = config.mixFinalExamInUnitTests ? ' · 含高阶精英任务' : '';
    const spec: TournamentPhaseSpec = {
      ...baseSpec,
      minExamScore: passScoreThreshold,
      gameSubtitle: `${baseSpec.gameSubtitle}（星区评级 ≥${passScoreThreshold}${baseSpec.phaseNumber === 1 ? eliteTag : ''}）`,
      examEquivalentTitle:
        baseSpec.phaseNumber === 4 && regionLabel && regionLabel.trim()
          ? `等价考试：${regionLabel.trim()}近3年全真模拟考（≥${passScoreThreshold}分过关）`
          : `${baseSpec.examEquivalentTitle}（≥${passScoreThreshold}分过关${baseSpec.phaseNumber === 1 ? mixTag : ''}）`,
    };

    const prevEval = i > 0 ? evaluations[i - 1] : undefined;
    const unlocked = i === 0 ? true : Boolean(prevEval?.unlocked && prevEval?.completed);

    // Goal 1: Core Vocab Bullets Mastery (Child game copy)
    const vocabCurrent = stats.wordsMastered;
    const vocabGoal: TournamentGoalStatus = {
      id: `${spec.id}-vocab`,
      kind: 'vocab_mastery',
      label: `核心词弹破译（${Math.min(vocabCurrent, spec.requiredWords)}/${spec.requiredWords} 枚）`,
      detail: `累计稳定破译至少 ${spec.requiredWords} 枚战区核心词弹密钥`,
      current: vocabCurrent,
      target: spec.requiredWords,
      completed: vocabCurrent >= spec.requiredWords,
      actionRoute: 'range',
    };

    // Goal 2: 5 Core Tactical Dimensions + Sector Clear Count (Child game copy)
    const unitPassesMet = passedUnitsCount >= spec.requiredUnitPasses;
    const allFiveSectionsPassed = passedSectionsCount >= 5;
    const skillGoalCompleted = unitPassesMet && allFiveSectionsPassed;
    const skillGoalCurrent =
      Math.min(5, passedSectionsCount) + Math.min(spec.requiredUnitPasses, passedUnitsCount);
    const skillGoalTarget = 5 + spec.requiredUnitPasses;
    const missingParts: string[] = [];
    if (!unitPassesMet) {
      missingParts.push(
        `星区清缴 ${passedUnitsCount}/${spec.requiredUnitPasses}（需评级 ≥${passScoreThreshold}）`
      );
    }
    if (!allFiveSectionsPassed) {
      missingParts.push(`待强化战力：${missingGameSectionNames.join('/')}`);
    }

    const skillGoal: TournamentGoalStatus = {
      id: `${spec.id}-skill`,
      kind: 'skill_focus',
      label: skillGoalCompleted
        ? `五大核心战力 + ${spec.requiredUnitPasses} 星区清缴全达标（≥${passScoreThreshold}）`
        : `五大核心战力（${passedSectionsCount}/5）+ 星区清缴（${Math.min(passedUnitsCount, spec.requiredUnitPasses)}/${spec.requiredUnitPasses}）`,
      detail: skillGoalCompleted
        ? `词弹精准、战术构装、声呐破译、情报解译、战地电报五大核心战力及星区评级均已达 ≥${passScoreThreshold}！`
        : `${missingParts.join(' · ')}${config.mixFinalExamInUnitTests ? ' · 高阶精英挑战已同步开启' : ''}`,
      current: skillGoalCurrent,
      target: skillGoalTarget,
      completed: skillGoalCompleted,
      actionRoute: 'daily_plan',
    };

    // Goal 3: Shadow Bounty Clearance (Child game copy)
    const wrongCleared = pendingWrongCount === 0;
    const wrongGoal: TournamentGoalStatus = {
      id: `${spec.id}-wrong`,
      kind: 'wrong_cleared',
      label: wrongCleared
        ? '暗影悬赏清零（已清零）'
        : `暗影悬赏清零（待清 ${pendingWrongCount} 项）`,
      detail: wrongCleared
        ? tournamentState.totalWrongRevengeClears > 0
          ? `已累计靶向清零 ${tournamentState.totalWrongRevengeClears} 项暗影悬赏，当前 0 积压`
          : '当前无积压暗影悬赏，保持精准弹道！'
        : `完成「暗影悬赏清零赛」消灭全部 ${pendingWrongCount} 项悬赏目标后才可解锁下一阶段`,
      current: wrongCleared ? 1 : 0,
      target: wrongCleared ? 1 : pendingWrongCount,
      completed: wrongCleared,
      actionRoute: 'wrong_revenge',
    };

    // Goal 4: Linked Competitive Combat Tournament Mission (Child game copy)
    const recordedBest = tournamentState.phaseBestScores?.[spec.id]?.score || 0;
    const legacyBest = getLegacyStageBestExamScore(playerState, spec.linkedStage);
    const combatScore = Math.max(recordedBest, legacyBest);
    const combatCompleted = combatScore >= passScoreThreshold;
    const combatGoal: TournamentGoalStatus = {
      id: `${spec.id}-combat`,
      kind: 'combat_tournament',
      label: combatCompleted
        ? `战区实战闯关（${combatScore}/${passScoreThreshold} 评级）`
        : `战区实战闯关（需评级 ≥${passScoreThreshold}）`,
      detail: `出征第 ${spec.linkedStage} 关行动任务（${getDifficultyTuning(config.combatDifficulty).label}），达成 ≥${passScoreThreshold} 战区评级即可晋级！`,
      current: combatScore,
      target: passScoreThreshold,
      completed: combatCompleted,
      actionRoute: 'roam',
    };

    const goals: TournamentGoalStatus[] = [vocabGoal, skillGoal, wrongGoal, combatGoal];
    const allGoalsMet = goals.every((g) => g.completed);
    const completed = unlocked && allGoalsMet;
    const missingGoalLabels = goals.filter((g) => !g.completed).map((g) => g.label);

    const rawPct = Math.round(
      goals.reduce((sum, g) => {
        const ratio = g.completed ? 1 : Math.min(0.95, g.current / Math.max(1, g.target));
        return sum + ratio * 25;
      }, 0)
    );
    const completionPct = completed ? 100 : Math.max(0, Math.min(99, rawPct));

    // Authentic 100-point estimated final-exam score combining the 5 exam sections + combat exam score
    const fiveSectionTotal = examSections.reduce((sum, sec) => sum + sec.score, 0); // 0..100
    const bestUnitScore = unitExamRecords.reduce((mx, u) => Math.max(mx, u.bestScore), 0);
    const wrongPenalty = pendingWrongCount > 0 ? Math.min(12, pendingWrongCount * 2) : 0;
    const blendedScore = Math.round(
      Math.max(fiveSectionTotal, bestUnitScore) * 0.65 +
        combatScore * 0.35 +
        dailyDoneBonus * 2 -
        wrongPenalty
    );
    const estimatedExamScore = Math.max(
      0,
      Math.min(100, completed ? Math.max(blendedScore, passScoreThreshold) : blendedScore)
    );

    const lockedReason = !unlocked
      ? `需先完成上一阶段全部闯关与战力目标（星区评级 ≥${passScoreThreshold}，还差：${
          prevEval && prevEval.missingGoalLabels.length > 0
            ? prevEval.missingGoalLabels.join('、')
            : prevEval?.spec.gameTitle || '前置阶段'
        }）`
      : undefined;

    evaluations.push({
      spec,
      unlocked,
      completed,
      completionPct,
      estimatedExamScore,
      examGrade: computeExamGrade(completed, estimatedExamScore),
      pendingWrongCount,
      goals,
      missingGoalLabels,
      lockedReason,
      passScoreThreshold,
      combatDifficulty: config.combatDifficulty,
      mixFinalExamInUnitTests: config.mixFinalExamInUnitTests,
      unitExamRecords,
      examSections,
      passedUnitsCount,
      totalUnitsCount,
    });
  }

  return evaluations;
}

/**
 * Records a competitive combat mission result for the linked tournament stage (1-5).
 * Automatically certifies the phase's combat exam goal when victory & passing score (>= parent passScoreThreshold) are achieved!
 */
export function recordTournamentCombatResult(
  accountId: string,
  stageNum: number,
  params: {
    victory: boolean;
    accuracyPct: number;
    cratesOpened: number;
    bossDefeated: boolean;
  }
): TournamentProgressState {
  const prev = loadTournamentState(accountId);
  const clampedStage = Math.max(1, Math.min(5, Math.round(stageNum || 1)));
  const phase =
    EXAM_TOURNAMENT_PHASES.find((p) => p.linkedStage === clampedStage) ||
    EXAM_TOURNAMENT_PHASES[0];
  const threshold = prev.examConfig?.passScoreThreshold ?? 90;

  const acc = Math.max(0, Math.min(100, Math.round(params.accuracyPct || 0)));
  const crates = Math.max(0, Math.floor(params.cratesOpened || 0));
  const runScore = params.victory
    ? params.bossDefeated
      ? Math.min(100, Math.round(acc * 0.8 + Math.min(4, crates) * 3 + 8))
      : Math.min(94, Math.round(acc * 0.78 + Math.min(4, crates) * 3))
    : Math.min(68, Math.round(acc * 0.6 + Math.min(4, crates) * 2));

  const nowIso = new Date().toISOString();
  const prevBest = prev.phaseBestScores[phase.id];
  const nextBest =
    !prevBest || runScore >= prevBest.score
      ? {
          score: runScore,
          accuracy: acc,
          clearedAt: nowIso,
          cratesOpened: Math.max(crates, prevBest?.cratesOpened || 0),
        }
      : prevBest;

  const clearedSet = new Set<string>(prev.clearedPhaseIds);
  if (params.victory && runScore >= threshold) {
    clearedSet.add(phase.id);
  }

  const next: TournamentProgressState = {
    ...prev,
    clearedPhaseIds: Array.from(clearedSet),
    phaseBestScores: {
      ...prev.phaseBestScores,
      [phase.id]: nextBest,
    },
    updatedAt: nowIso,
  };

  saveTournamentState(next);
  return next;
}

/**
 * Records shadow bounty words successfully calibrated in the clearance challenge.
 */
export function recordWrongRevengeCleared(
  accountId: string,
  clearedWordIds: string[]
): TournamentProgressState {
  const prev = loadTournamentState(accountId);
  const existingSet = new Set<string>(prev.revengeClearedWordIds);
  let newlyAdded = 0;

  for (const rawId of clearedWordIds || []) {
    const clean = (rawId || '').trim();
    if (!clean) continue;
    if (!existingSet.has(clean)) {
      existingSet.add(clean);
      newlyAdded++;
    }
  }

  const next: TournamentProgressState = {
    ...prev,
    revengeClearedWordIds: Array.from(existingSet),
    totalWrongRevengeClears: prev.totalWrongRevengeClears + newlyAdded,
    updatedAt: new Date().toISOString(),
  };

  saveTournamentState(next);
  return next;
}

/**
 * Enforces the hard sequential tournament stage lock across Lobby / 3D Arena launch paths.
 */
export function canAccessTournamentStage(
  stageNum: number,
  evaluations: TournamentPhaseEvaluation[]
): StageAccessCheck {
  const clamped = Math.max(1, Math.min(5, Math.round(stageNum || 1)));
  if (clamped <= 1) {
    return { allowed: true, missingGoals: [] };
  }

  const targetEval = evaluations.find((e) => e.spec.linkedStage === clamped);
  if (!targetEval || targetEval.unlocked) {
    return { allowed: true, missingGoals: [] };
  }

  const blockingPhase =
    evaluations.find((e) => e.spec.linkedStage < clamped && !e.completed) ||
    evaluations[Math.max(0, clamped - 2)];

  return {
    allowed: false,
    blockingPhase,
    missingGoals: blockingPhase
      ? [...blockingPhase.missingGoalLabels]
      : ['需先完成上一阶段全部闯关与战力目标'],
  };
}
