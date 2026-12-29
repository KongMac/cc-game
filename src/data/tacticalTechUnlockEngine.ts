/**
 * v22 Progressive Tactical Tech Unlock Tree & 3-Step Unit Campaign Funnel Engine
 * (`src/data/tacticalTechUnlockEngine.ts`)
 *
 * Every high-adrenaline FPS tactical capability is earned permanently by completing
 * a real cross-skill English learning milestone (Range Reload, Reading, Grammar,
 * Listening Signal-Catcher, Guided Writing, and 6-Stage Unit Full Assault).
 *
 * Persisted per-account under `apex_tech_unlocks_v22_<accountId>` (synced automatically
 * via `accountVault.ts`).
 *
 * Strict Invariants:
 *   - `'test'` demo account seeds first 3 unlocked + 3 locked for instant dual-state QA
 *   - `'cc'`, `'aaa'`, and all fresh accounts start strictly at 0/6 unlocked
 *   - Zero heavy data imports (safe for root bundle), 0 UI emojis, 0 banned child exam words, 0 third-party IP
 */

import type { SectorId } from '../types/game';

export type TacticalTechId =
  | 'tactical_reload_ap'
  | 'optic_rangefinder'
  | 'tactical_slide_lean'
  | 'sonar_wallhack'
  | 'tactical_ordnance'
  | 'unit_assault_commander';

export type TacticalTechSkillKey =
  | 'range_reload'
  | 'reading'
  | 'grammar'
  | 'listening'
  | 'writing'
  | 'unit_exam';

export interface TacticalTechSpec {
  id: TacticalTechId;
  order: number;
  name: string;
  mpName: string;
  skill: TacticalTechSkillKey;
  skillLabel: string;
  unlockCondition: string;
  mpUnlockCondition: string;
  benefit: string;
  mpBenefit: string;
  targetTab: 'hub' | 'raid' | 'grammar' | 'ops' | 'writing';
  accentHex: string;
}

export interface TacticalTechUnlockRecord {
  unlocked: boolean;
  unlockedAt: number | null;
}

export interface TacticalTechUnlockState {
  accountId: string;
  unlocks: Record<TacticalTechId, TacticalTechUnlockRecord>;
  updatedAt: number;
}

export interface TechUnlockSummaryItem {
  id: TacticalTechId;
  name: string;
  mpName: string;
  skill: TacticalTechSkillKey;
  skillLabel: string;
  unlockCondition: string;
  mpUnlockCondition: string;
  benefit: string;
  mpBenefit: string;
  targetTab: 'hub' | 'raid' | 'grammar' | 'ops' | 'writing';
  accentHex: string;
  unlocked: boolean;
  unlockedAt: number | null;
}

export interface TechUnlockSummary {
  unlockedCount: number;
  totalCount: number;
  unlockedPct: number;
  items: TechUnlockSummaryItem[];
}

export interface TournamentStateLike {
  unitExamRecords?: Record<
    string,
    {
      bestScore?: number;
      passed?: boolean;
    }
  >;
}

export interface UnitCampaignFunnelState {
  sectorId: SectorId;
  step1RangeReady: boolean;
  step2LoadoutReady: boolean;
  step3UnitExamPassed: boolean;
  bestScore: number;
  passThresholdPct: number;
  readinessPct: number;
  nextSectorId: SectorId | null;
  recommendedStep: 1 | 2 | 3 | 4;
  recommendedCtaText: string;
}

export const TECH_UNLOCK_STORAGE_PREFIX = 'apex_tech_unlocks_v22_';

export const TACTICAL_TECH_ORDER: readonly TacticalTechId[] = [
  'tactical_reload_ap',
  'optic_rangefinder',
  'tactical_slide_lean',
  'sonar_wallhack',
  'tactical_ordnance',
  'unit_assault_commander',
] as const;

export const TACTICAL_TECH_SPECS: Record<TacticalTechId, TacticalTechSpec> = {
  tactical_reload_ap: {
    id: 'tactical_reload_ap',
    order: 1,
    name: '快速压弹 · 穿甲金弹匣',
    mpName: '快速充能 · 超频晶匣',
    skill: 'range_reload',
    skillLabel: '靶场压弹特训',
    unlockCondition: '完成 1 次靶场压弹装填训练',
    mpUnlockCondition: '完成 1 次星能晶匣充能训练',
    benefit: '满匣压弹触发 +25% 穿甲金弹伤害',
    mpBenefit: '满匣充能触发 +25% 星能连击增益',
    targetTab: 'hub',
    accentHex: '#E2B86B',
  },
  optic_rangefinder: {
    id: 'optic_rangefinder',
    order: 2,
    name: '激光测距仪 + 手控 +15% 爆头镜',
    mpName: '星距测绘仪 + 精准聚焦',
    skill: 'reading',
    skillLabel: '阅读密文研判',
    unlockCondition: '完成 1 轮阅读或完形密文研判',
    mpUnlockCondition: '完成 1 轮语篇密文解析任务',
    benefit: '解锁实时距离测绘与精准手控 +15% 暴击',
    mpBenefit: '解锁实时星距测绘与精准聚焦 +15% 评分',
    targetTab: 'raid',
    accentHex: '#34D399',
  },
  tactical_slide_lean: {
    id: 'tactical_slide_lean',
    order: 3,
    name: '战术滑铲 + Q/E 侧身探头',
    mpName: '星步滑行 + 侧翼规避',
    skill: 'grammar',
    skillLabel: '语法构装工坊',
    unlockCondition: '完成 1 阶语法构装工坊训练',
    mpUnlockCondition: '完成 1 阶句法构装工坊训练',
    benefit: '解锁 C/Ctrl 战术滑铲与 Q/E 探头闪避',
    mpBenefit: '解锁快速星步滑行与侧翼灵活闪避',
    targetTab: 'grammar',
    accentHex: '#F59E0B',
  },
  sonar_wallhack: {
    id: 'sonar_wallhack',
    order: 4,
    name: '声呐透视雷达 · 听音标点',
    mpName: '声呐频谱雷达',
    skill: 'listening',
    skillLabel: '信号词抓听',
    unlockCondition: '完成 1 组声呐精听或信号词抓听',
    mpUnlockCondition: '完成 1 组声呐精听或信号词抓听',
    benefit: '解锁敌情声呐定位与空投箱方位透视',
    mpBenefit: '解锁全域声呐定位与补给箱方位指引',
    targetTab: 'ops',
    accentHex: '#38BDF8',
  },
  tactical_ordnance: {
    id: 'tactical_ordnance',
    order: 5,
    name: '战术手雷 · 震撼弹与空中支援',
    mpName: '星能脉冲核心',
    skill: 'writing',
    skillLabel: '战地电报写作',
    unlockCondition: '完成 1 次五句成文或战地电报表达',
    mpUnlockCondition: '完成 1 次五句成文或星际电报表达',
    benefit: '解锁高爆战术道具与高额暴击倍率',
    mpBenefit: '解锁高能星域脉冲与高额积分倍率',
    targetTab: 'writing',
    accentHex: '#FB7185',
  },
  unit_assault_commander: {
    id: 'unit_assault_commander',
    order: 6,
    name: '单元总攻通行证 · 王牌金箱',
    mpName: '单元总攻通行证 · 星辉金箱',
    skill: 'unit_exam',
    skillLabel: '六幕单元总攻',
    unlockCondition: '达标通关任意 1 个单元的六幕完整总攻',
    mpUnlockCondition: '达标通关任意 1 个单元的六幕完整行动',
    benefit: '解锁下一单元战区地图与传奇补给金箱',
    mpBenefit: '解锁下一单元星域地图与星辉补给金箱',
    targetTab: 'raid',
    accentHex: '#F0CF8E',
  },
};

const SKILL_TO_TECH_ID: Record<TacticalTechSkillKey, TacticalTechId> = {
  range_reload: 'tactical_reload_ap',
  reading: 'optic_rangefinder',
  grammar: 'tactical_slide_lean',
  listening: 'sonar_wallhack',
  writing: 'tactical_ordnance',
  unit_exam: 'unit_assault_commander',
};

const SECTOR_SEQUENCE: readonly SectorId[] = [
  'G7',
  'U1',
  'U2',
  'U3',
  'U4',
  'U5',
  'U6',
  'U7',
  'U8',
] as const;

const TEST_SEED_UNLOCKED_IDS: readonly TacticalTechId[] = [
  'tactical_reload_ap',
  'optic_rangefinder',
  'tactical_slide_lean',
] as const;

function sanitizeAccountId(accountId: string): string {
  return (accountId || 'default').trim().toLowerCase() || 'default';
}

function storageKeyFor(accountId: string): string {
  return `${TECH_UNLOCK_STORAGE_PREFIX}${sanitizeAccountId(accountId)}`;
}

function createInitialUnlockState(accountId: string): TacticalTechUnlockState {
  const safeId = sanitizeAccountId(accountId);
  const unlocks = {} as Record<TacticalTechId, TacticalTechUnlockRecord>;
  const now = Date.now();
  const isTestDemo = safeId === 'test';

  for (let i = 0; i < TACTICAL_TECH_ORDER.length; i += 1) {
    const id = TACTICAL_TECH_ORDER[i];
    const seeded = isTestDemo && (TEST_SEED_UNLOCKED_IDS as readonly string[]).includes(id);
    unlocks[id] = {
      unlocked: seeded,
      unlockedAt: seeded ? now - (3 - i) * 3_600_000 : null,
    };
  }

  return {
    accountId: safeId,
    unlocks,
    updatedAt: isTestDemo ? now : 0,
  };
}

/**
 * Loads the persisted tactical tech unlock state for `accountId`.
 * `'test'` seeds the first 3 unlocked + 3 locked; `'cc'`, `'aaa'`, and all fresh accounts start 0/6.
 */
export function loadTechUnlocks(accountId: string): TacticalTechUnlockState {
  const safeId = sanitizeAccountId(accountId);
  const fallback = createInitialUnlockState(safeId);

  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(storageKeyFor(safeId));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<TacticalTechUnlockState> | null;
    if (!parsed || typeof parsed !== 'object' || !parsed.unlocks || typeof parsed.unlocks !== 'object') {
      return fallback;
    }

    const unlocks = {} as Record<TacticalTechId, TacticalTechUnlockRecord>;
    for (const id of TACTICAL_TECH_ORDER) {
      const rec = parsed.unlocks[id];
      const unlocked = Boolean(rec?.unlocked);
      const unlockedAt =
        unlocked && typeof rec?.unlockedAt === 'number' && Number.isFinite(rec.unlockedAt)
          ? rec.unlockedAt
          : null;
      unlocks[id] = { unlocked, unlockedAt };
    }

    return {
      accountId: safeId,
      unlocks,
      updatedAt:
        typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)
          ? parsed.updatedAt
          : 0,
    };
  } catch {
    return fallback;
  }
}

export function saveTechUnlocks(accountId: string, state: TacticalTechUnlockState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const safeId = sanitizeAccountId(accountId);
    const payload: TacticalTechUnlockState = {
      ...state,
      accountId: safeId,
      updatedAt: Date.now(),
    };
    window.localStorage.setItem(storageKeyFor(safeId), JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private-mode restrictions cleanly
  }
}

export function isTechUnlocked(accountId: string, techId: TacticalTechId): boolean {
  const state = loadTechUnlocks(accountId);
  return Boolean(state.unlocks[techId]?.unlocked);
}

/**
 * Permanently unlocks the tactical feature tied to `skillKey` when the child completes
 * the matching learning milestone. Strictly idempotent: returns the newly unlocked
 * `TacticalTechSpec` ONLY on first unlock, or `null` if already unlocked.
 */
export function recordTechLearningUnlock(
  accountId: string,
  skillKey: TacticalTechSkillKey
): TacticalTechSpec | null {
  const techId = SKILL_TO_TECH_ID[skillKey];
  if (!techId) return null;

  const prev = loadTechUnlocks(accountId);
  if (prev.unlocks[techId]?.unlocked) {
    return null;
  }

  const now = Date.now();
  const next: TacticalTechUnlockState = {
    accountId: sanitizeAccountId(accountId),
    unlocks: {
      ...prev.unlocks,
      [techId]: {
        unlocked: true,
        unlockedAt: now,
      },
    },
    updatedAt: now,
  };
  saveTechUnlocks(accountId, next);
  return TACTICAL_TECH_SPECS[techId];
}

/**
 * Returns the complete summary of all 6 tactical tech unlocks for Lobby drawer,
 * Sandbox HUD indicators, and Parent Dashboard tracker cards.
 */
export function getTechUnlockSummary(accountId: string): TechUnlockSummary {
  const state = loadTechUnlocks(accountId);
  let unlockedCount = 0;

  const items: TechUnlockSummaryItem[] = TACTICAL_TECH_ORDER.map((id) => {
    const spec = TACTICAL_TECH_SPECS[id];
    const rec = state.unlocks[id];
    const unlocked = Boolean(rec?.unlocked);
    if (unlocked) unlockedCount += 1;
    return {
      id: spec.id,
      name: spec.name,
      mpName: spec.mpName,
      skill: spec.skill,
      skillLabel: spec.skillLabel,
      unlockCondition: spec.unlockCondition,
      mpUnlockCondition: spec.mpUnlockCondition,
      benefit: spec.benefit,
      mpBenefit: spec.mpBenefit,
      targetTab: spec.targetTab,
      accentHex: spec.accentHex,
      unlocked,
      unlockedAt: rec?.unlockedAt ?? null,
    };
  });

  const totalCount = TACTICAL_TECH_ORDER.length;
  return {
    unlockedCount,
    totalCount,
    unlockedPct: totalCount > 0 ? Math.round((unlockedCount / totalCount) * 100) : 0,
    items,
  };
}

/**
 * Computes the 3-step Unit Campaign Funnel state for `sectorId`, cleanly guiding
 * the student from:
 *   Step 1: Home 3D Range Live Warmup / Ammo Reload (`lobbyStreakCount >= 3`)
 *   Step 2: Cross-Skill Loadout Attachment Charge (`loadoutActiveCount >= 1`)
 *   Step 3: 6-Stage 100-Point Unit Full Assault Clearance (`bestScore >= passThresholdPct`)
 * into the next sector cleanly (0 child-facing exam jargon!).
 */
export function getUnitCampaignFunnelState(
  sectorId: SectorId,
  tournamentState: TournamentStateLike | null | undefined,
  passThresholdPct = 90,
  lobbyStreakCount = 0,
  loadoutActiveCount = 0
): UnitCampaignFunnelState {
  const safeThreshold = Math.max(50, Math.min(100, Math.round(passThresholdPct || 90)));
  const records = tournamentState?.unitExamRecords || {};
  const rec =
    records[sectorId] ||
    records[sectorId.toUpperCase()] ||
    records[sectorId.toLowerCase()];

  const bestScore = Math.max(0, Math.min(100, Math.round(Number(rec?.bestScore) || 0)));
  const step3UnitExamPassed = Boolean(rec?.passed) || bestScore >= safeThreshold;
  const step1RangeReady = step3UnitExamPassed || Math.max(0, Math.floor(lobbyStreakCount || 0)) >= 3;
  const step2LoadoutReady = step3UnitExamPassed || Math.max(0, Math.floor(loadoutActiveCount || 0)) >= 1;

  const idx = SECTOR_SEQUENCE.indexOf(sectorId);
  const nextSectorId: SectorId | null =
    idx >= 0 && idx + 1 < SECTOR_SEQUENCE.length ? SECTOR_SEQUENCE[idx + 1] : null;

  const stepsDone =
    (step1RangeReady ? 1 : 0) + (step2LoadoutReady ? 1 : 0) + (step3UnitExamPassed ? 1 : 0);
  const readinessPct = Math.round((stepsDone / 3) * 100);

  let recommendedStep: 1 | 2 | 3 | 4;
  let recommendedCtaText: string;

  if (step3UnitExamPassed) {
    recommendedStep = 4;
    recommendedCtaText = nextSectorId
      ? `${sectorId} 已收复 · 推进至 ${nextSectorId} 战区`
      : '全战区总攻全通 · 冲刺满星王牌纪录';
  } else if (!step1RangeReady) {
    recommendedStep = 1;
    recommendedCtaText = `先打 3 发靶场热身连击 · 解锁 ${sectorId} 总攻势能`;
  } else if (!step2LoadoutReady) {
    recommendedStep = 2;
    recommendedCtaText = `充能 1 件武器配件 · 满编发起 ${sectorId} 六幕总攻`;
  } else {
    recommendedStep = 3;
    recommendedCtaText =
      bestScore > 0
        ? `冲刺 ${sectorId} 六幕总攻（当前 ${bestScore}/${safeThreshold} 分）`
        : `发起 ${sectorId} 六幕完整总攻（100 分 · 赢星穹金箱）`;
  }

  return {
    sectorId,
    step1RangeReady,
    step2LoadoutReady,
    step3UnitExamPassed,
    bestScore,
    passThresholdPct: safeThreshold,
    readinessPct,
    nextSectorId,
    recommendedStep,
    recommendedCtaText,
  };
}
