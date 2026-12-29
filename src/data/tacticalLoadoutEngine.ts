/**
 * v21 Cross-Skill Weapon Loadout & Five-Dimension Synergy Engine
 * (`src/data/tacticalLoadoutEngine.ts`)
 *
 * Bridges all 5 English learning skills directly into 3D Gunsmith & Sandbox gameplay:
 *   - Grammar (`barrel_grammar`)    -> Precision Compensator Barrel (+Damage & Active Reload Window)
 *   - Listening (`radar_listening`) -> Sonar Tactical Radar Box (Faster Scan Cooldown & Longer Pulse)
 *   - Reading (`optic_reading`)     -> Holographic Precision Optic (Higher Weak-Spot Crit Multiplier)
 *   - Writing (`core_writing`)      -> Ace Star-Core Armor Plate (Bonus Starting Armor, EMP Charge & Ace Nameplate)
 *
 * Persisted per-account under `apex_loadout_v1_<accountId>`.
 * Strict invariants:
 *   - `'test'` demo account seeds realistic Lv.1-Lv.2 showcase attachments
 *   - `'aaa'`, `'cc'`, and all fresh accounts start strictly at Lv.0 across all 4 slots
 *   - Zero system emojis, zero child-facing exam jargon, zero third-party IP
 */

import type { PlayerState } from '../types/game';

export type LoadoutSlotId =
  | 'barrel_grammar'
  | 'radar_listening'
  | 'optic_reading'
  | 'core_writing';

export type LoadoutLevel = 0 | 1 | 2 | 3;

export type FiveDimKey = 'vocab' | 'grammar' | 'listening' | 'reading' | 'writing';

export interface LoadoutSlotState {
  id: LoadoutSlotId;
  name: string;
  skillLabel: string;
  level: LoadoutLevel;
  xp: number;
  nextLevelXp: number;
  chargedToday: boolean;
  bonusSummary: string;
}

export interface LoadoutCombatBonuses {
  damagePct: number;
  activeReloadWindowBoost: number;
  scanCooldownMult: number;
  scanDurationBonusSec: number;
  headshotMult: number;
  bonusArmor: number;
  empChargeBonus: number;
  hasAceNameplate: boolean;
  levels: Record<LoadoutSlotId, LoadoutLevel>;
}

export interface DailySynergyStatus {
  activeDimensions: string[];
  synergyMultiplier: 1 | 1.5 | 2;
  allDimAceKeyReady: boolean;
  prioritySlot: LoadoutSlotId | null;
}

export interface FiveDimBalanceReport {
  totalActions: number;
  shares: Array<{
    id: FiveDimKey;
    label: string;
    count: number;
    pct: number;
  }>;
  vocabOverReliance: boolean;
  recommendedSlot: LoadoutSlotId;
}

export interface LoadoutSlotMetaSpec {
  id: LoadoutSlotId;
  name: string;
  mpName: string;
  skillLabel: string;
  dimension: Exclude<FiveDimKey, 'vocab'>;
  targetTab: 'grammar' | 'ops' | 'raid' | 'writing';
  accentHex: string;
  unlockHint: string;
  levelSummaries: readonly [string, string, string, string];
}

export interface TacticalLoadoutData {
  accountId: string;
  slots: Record<LoadoutSlotId, LoadoutSlotState>;
  slotList: LoadoutSlotState[];
  dailyDate: string;
  dailyActiveDimensions: FiveDimKey[];
  allDimAceKeyClaimedDate: string | null;
  prioritySlot: LoadoutSlotId | null;
  skillActionCounts: Record<FiveDimKey, number>;
  updatedAt: number;
}

export interface ChargeLoadoutResult {
  prevLevel: LoadoutLevel;
  newLevel: LoadoutLevel;
  leveledUp: boolean;
  xpAdded: number;
  priorityBoostApplied: boolean;
  slot: LoadoutSlotState;
  loadout: TacticalLoadoutData;
  synergy: DailySynergyStatus;
}

interface PersistedSlotRecord {
  xp: number;
  lastChargedDate: string | null;
}

interface PersistedLoadoutStore {
  slots: Record<LoadoutSlotId, PersistedSlotRecord>;
  dailyDate: string;
  dailyActiveDimensions: FiveDimKey[];
  allDimAceKeyClaimedDate: string | null;
  prioritySlot: LoadoutSlotId | null;
  skillActionCounts: Record<FiveDimKey, number>;
  updatedAt: number;
}

export const LOADOUT_STORAGE_PREFIX = 'apex_loadout_v1_';

export const LOADOUT_SLOT_ORDER: readonly LoadoutSlotId[] = [
  'barrel_grammar',
  'radar_listening',
  'optic_reading',
  'core_writing',
] as const;

export const LOADOUT_LEVEL_THRESHOLDS: readonly [number, number, number, number] = [
  0,
  30,
  80,
  160,
] as const;

export const LOADOUT_SLOT_META: Record<LoadoutSlotId, LoadoutSlotMetaSpec> = {
  barrel_grammar: {
    id: 'barrel_grammar',
    name: '精铸补偿枪管',
    mpName: '精铸聚能导轨',
    skillLabel: '语法构装',
    dimension: 'grammar',
    targetTab: 'grammar',
    accentHex: '#E2B86B',
    unlockHint: '完成语法构装、拼句或病句修复即可为枪管充能',
    levelSummaries: [
      '未充能 · 完成语法构装解锁 +8% 火力',
      '火力伤害 +8% · 完美换弹窗口 +18%',
      '火力伤害 +16% · 完美换弹窗口 +35%',
      '满阶火力 +25% · 完美换弹窗口 +50%',
    ],
  },
  radar_listening: {
    id: 'radar_listening',
    name: '声呐战术雷达盒',
    mpName: '声呐信标模组',
    skillLabel: '声呐精听',
    dimension: 'listening',
    targetTab: 'ops',
    accentHex: '#38BDF8',
    unlockHint: '完成声呐精听或信号词抓听即可挂载雷达盒',
    levelSummaries: [
      '未充能 · 完成声呐精听解锁雷达加速',
      '声呐扫描冷却 -15% · 扫描持续 +1.5s',
      '声呐扫描冷却 -28% · 扫描持续 +3.0s',
      '满阶扫描冷却 -40% · 扫描持续 +4.5s',
    ],
  },
  optic_reading: {
    id: 'optic_reading',
    name: '全息精瞄光学镜',
    mpName: '全息解析目镜',
    skillLabel: '密文阅读',
    dimension: 'reading',
    targetTab: 'raid',
    accentHex: '#34D399',
    unlockHint: '完成密文完形或双篇情报研判即可升级光学镜',
    levelSummaries: [
      '未充能 · 完成阅读研判解锁弱点暴击',
      '弱点精准暴击 1.35x',
      '弱点精准暴击 1.60x',
      '满阶弱点精准暴击 1.85x',
    ],
  },
  core_writing: {
    id: 'core_writing',
    name: '王牌星核装甲板',
    mpName: '王牌星核晶片',
    skillLabel: '电报写作',
    dimension: 'writing',
    targetTab: 'writing',
    accentHex: '#F59E0B',
    unlockHint: '完成五句成文或战地电报即可镶嵌星核装甲板',
    levelSummaries: [
      '未充能 · 完成战地电报解锁护甲与充能',
      '初始护甲 +20 · EMP 充能 +15%',
      '初始护甲 +40 · EMP 充能 +30%',
      '满阶护甲 +65 · EMP +45% · 王牌铭牌',
    ],
  },
};

const FIVE_DIM_LABELS: Record<FiveDimKey, string> = {
  vocab: '词汇靶场',
  grammar: '语法构装',
  listening: '声呐精听',
  reading: '密文阅读',
  writing: '战地电报',
};

const DIMENSION_TO_SLOT: Record<Exclude<FiveDimKey, 'vocab'>, LoadoutSlotId> = {
  grammar: 'barrel_grammar',
  listening: 'radar_listening',
  reading: 'optic_reading',
  writing: 'core_writing',
};

const VALID_FIVE_DIMS = new Set<string>(['vocab', 'grammar', 'listening', 'reading', 'writing']);

function sanitizeAccountId(accountId: string): string {
  return (accountId || 'default').trim().toLowerCase() || 'default';
}

function storageKeyFor(accountId: string): string {
  return `${LOADOUT_STORAGE_PREFIX}${sanitizeAccountId(accountId)}`;
}

function getTodayDateStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function computeLoadoutLevel(xp: number): LoadoutLevel {
  const safeXp = Math.max(0, Math.floor(xp || 0));
  if (safeXp >= LOADOUT_LEVEL_THRESHOLDS[3]) return 3;
  if (safeXp >= LOADOUT_LEVEL_THRESHOLDS[2]) return 2;
  if (safeXp >= LOADOUT_LEVEL_THRESHOLDS[1]) return 1;
  return 0;
}

function nextThresholdForLevel(level: LoadoutLevel): number {
  if (level === 0) return LOADOUT_LEVEL_THRESHOLDS[1];
  if (level === 1) return LOADOUT_LEVEL_THRESHOLDS[2];
  return LOADOUT_LEVEL_THRESHOLDS[3];
}

function createZeroPersistedStore(today: string): PersistedLoadoutStore {
  return {
    slots: {
      barrel_grammar: { xp: 0, lastChargedDate: null },
      radar_listening: { xp: 0, lastChargedDate: null },
      optic_reading: { xp: 0, lastChargedDate: null },
      core_writing: { xp: 0, lastChargedDate: null },
    },
    dailyDate: today,
    dailyActiveDimensions: [],
    allDimAceKeyClaimedDate: null,
    prioritySlot: null,
    skillActionCounts: {
      vocab: 0,
      grammar: 0,
      listening: 0,
      reading: 0,
      writing: 0,
    },
    updatedAt: 0,
  };
}

function createInitialPersistedStore(accountId: string): PersistedLoadoutStore {
  const safeId = sanitizeAccountId(accountId);
  const today = getTodayDateStr();

  // Strict account invariant: 'aaa', 'cc', and all new accounts start cleanly at Lv.0!
  if (safeId !== 'test') {
    return createZeroPersistedStore(today);
  }

  // 'test' showcase account seeds realistic Lv.1-Lv.2 attachments & active multi-skill synergy
  return {
    slots: {
      barrel_grammar: { xp: 95, lastChargedDate: today },
      radar_listening: { xp: 45, lastChargedDate: today },
      optic_reading: { xp: 38, lastChargedDate: null },
      core_writing: { xp: 12, lastChargedDate: null },
    },
    dailyDate: today,
    dailyActiveDimensions: ['vocab', 'grammar', 'listening'],
    allDimAceKeyClaimedDate: null,
    prioritySlot: 'core_writing',
    skillActionCounts: {
      vocab: 24,
      grammar: 14,
      listening: 10,
      reading: 8,
      writing: 4,
    },
    updatedAt: Date.now(),
  };
}

function readPersistedStore(accountId: string): PersistedLoadoutStore {
  const safeId = sanitizeAccountId(accountId);
  const today = getTodayDateStr();
  const fallback = createInitialPersistedStore(safeId);

  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(storageKeyFor(safeId));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedLoadoutStore> | null;
    if (!parsed || typeof parsed !== 'object') return fallback;

    const slots = {} as Record<LoadoutSlotId, PersistedSlotRecord>;
    for (const slotId of LOADOUT_SLOT_ORDER) {
      const rec = parsed.slots?.[slotId];
      const xp =
        typeof rec?.xp === 'number' && Number.isFinite(rec.xp)
          ? Math.max(0, Math.floor(rec.xp))
          : 0;
      const lastChargedDate =
        typeof rec?.lastChargedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rec.lastChargedDate)
          ? rec.lastChargedDate
          : null;
      slots[slotId] = { xp, lastChargedDate };
    }

    const storedDate =
      typeof parsed.dailyDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.dailyDate)
        ? parsed.dailyDate
        : today;
    const sameDay = storedDate === today;

    const dailyActiveDimensions: FiveDimKey[] = sameDay && Array.isArray(parsed.dailyActiveDimensions)
      ? Array.from(
          new Set(
            parsed.dailyActiveDimensions.filter((d): d is FiveDimKey =>
              typeof d === 'string' && VALID_FIVE_DIMS.has(d)
            )
          )
        )
      : [];

    const prioritySlot: LoadoutSlotId | null =
      typeof parsed.prioritySlot === 'string' &&
      (LOADOUT_SLOT_ORDER as readonly string[]).includes(parsed.prioritySlot)
        ? (parsed.prioritySlot as LoadoutSlotId)
        : null;

    const skillActionCounts: Record<FiveDimKey, number> = {
      vocab: Math.max(0, Math.floor(Number(parsed.skillActionCounts?.vocab) || 0)),
      grammar: Math.max(0, Math.floor(Number(parsed.skillActionCounts?.grammar) || 0)),
      listening: Math.max(0, Math.floor(Number(parsed.skillActionCounts?.listening) || 0)),
      reading: Math.max(0, Math.floor(Number(parsed.skillActionCounts?.reading) || 0)),
      writing: Math.max(0, Math.floor(Number(parsed.skillActionCounts?.writing) || 0)),
    };

    const allDimAceKeyClaimedDate =
      typeof parsed.allDimAceKeyClaimedDate === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(parsed.allDimAceKeyClaimedDate)
        ? parsed.allDimAceKeyClaimedDate
        : null;

    return {
      slots,
      dailyDate: today,
      dailyActiveDimensions,
      allDimAceKeyClaimedDate,
      prioritySlot,
      skillActionCounts,
      updatedAt:
        typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)
          ? parsed.updatedAt
          : 0,
    };
  } catch {
    return fallback;
  }
}

function writePersistedStore(accountId: string, store: PersistedLoadoutStore): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(storageKeyFor(accountId), JSON.stringify(store));
  } catch {
    // Ignore storage quota or private-mode restrictions cleanly
  }
}

function hydrateLoadoutData(accountId: string, store: PersistedLoadoutStore): TacticalLoadoutData {
  const today = getTodayDateStr();
  const slots = {} as Record<LoadoutSlotId, LoadoutSlotState>;

  for (const slotId of LOADOUT_SLOT_ORDER) {
    const meta = LOADOUT_SLOT_META[slotId];
    const rec = store.slots[slotId];
    const xp = Math.max(0, Math.floor(rec?.xp || 0));
    const level = computeLoadoutLevel(xp);
    slots[slotId] = {
      id: slotId,
      name: meta.name,
      skillLabel: meta.skillLabel,
      level,
      xp,
      nextLevelXp: nextThresholdForLevel(level),
      chargedToday: rec?.lastChargedDate === today,
      bonusSummary: meta.levelSummaries[level],
    };
  }

  return {
    accountId: sanitizeAccountId(accountId),
    slots,
    slotList: LOADOUT_SLOT_ORDER.map((id) => slots[id]),
    dailyDate: store.dailyDate,
    dailyActiveDimensions: [...store.dailyActiveDimensions],
    allDimAceKeyClaimedDate: store.allDimAceKeyClaimedDate,
    prioritySlot: store.prioritySlot,
    skillActionCounts: { ...store.skillActionCounts },
    updatedAt: store.updatedAt,
  };
}

function buildSynergyStatus(store: PersistedLoadoutStore): DailySynergyStatus {
  const today = getTodayDateStr();
  const active = store.dailyDate === today ? [...store.dailyActiveDimensions] : [];
  const count = active.length;
  const synergyMultiplier: 1 | 1.5 | 2 = count >= 3 ? 2 : count >= 2 ? 1.5 : 1;
  const allDimAceKeyReady = count >= 4 && store.allDimAceKeyClaimedDate !== today;
  return {
    activeDimensions: active,
    synergyMultiplier,
    allDimAceKeyReady,
    prioritySlot: store.prioritySlot,
  };
}

function normalizeFiveDim(dim: string): FiveDimKey {
  const lower = (dim || '').trim().toLowerCase();
  if (lower === 'cloze' || lower === 'reading') return 'reading';
  if (lower === 'grammar') return 'grammar';
  if (lower === 'listening' || lower === 'speaking') return 'listening';
  if (lower === 'writing') return 'writing';
  return 'vocab';
}

/**
 * Loads the complete hydrated tactical weapon loadout state for `accountId`.
 */
export function loadTacticalLoadout(accountId: string): TacticalLoadoutData {
  const store = readPersistedStore(accountId);
  return hydrateLoadoutData(accountId, store);
}

/**
 * Charges a weapon attachment slot when the student completes a non-vocab skill drill.
 * Parent-designated priority slots automatically grant 1.5x XP!
 */
export function chargeLoadoutSlot(
  accountId: string,
  slotId: LoadoutSlotId,
  xpGain = 20
): ChargeLoadoutResult {
  const store = readPersistedStore(accountId);
  const today = getTodayDateStr();
  const prevRec = store.slots[slotId];
  const prevLevel = computeLoadoutLevel(prevRec.xp);

  const baseGain = Math.max(1, Math.min(200, Math.round(xpGain || 20)));
  const priorityBoostApplied = store.prioritySlot === slotId;
  const xpAdded = priorityBoostApplied ? Math.round(baseGain * 1.5) : baseGain;
  const nextXp = Math.min(999, prevRec.xp + xpAdded);
  const newLevel = computeLoadoutLevel(nextXp);

  const dim = LOADOUT_SLOT_META[slotId].dimension;
  const nextDailyDims: FiveDimKey[] =
    store.dailyDate === today
      ? Array.from(new Set([...store.dailyActiveDimensions, dim]))
      : [dim];

  const nextStore: PersistedLoadoutStore = {
    ...store,
    slots: {
      ...store.slots,
      [slotId]: {
        xp: nextXp,
        lastChargedDate: today,
      },
    },
    dailyDate: today,
    dailyActiveDimensions: nextDailyDims,
    skillActionCounts: {
      ...store.skillActionCounts,
      [dim]: (store.skillActionCounts[dim] || 0) + 1,
    },
    updatedAt: Date.now(),
  };

  writePersistedStore(accountId, nextStore);
  const loadout = hydrateLoadoutData(accountId, nextStore);
  const synergy = buildSynergyStatus(nextStore);

  return {
    prevLevel,
    newLevel,
    leveledUp: newLevel > prevLevel,
    xpAdded,
    priorityBoostApplied,
    slot: loadout.slots[slotId],
    loadout,
    synergy,
  };
}

/**
 * Records daily activity in one of the 5 English skill dimensions to drive
 * the Daily Multi-Skill Synergy Multiplier (1.0x -> 1.5x -> 2.0x) and balance telemetry.
 */
export function recordDailySkillActivity(
  accountId: string,
  dim: FiveDimKey | 'cloze' | 'speaking' | string,
  count = 1
): DailySynergyStatus {
  const store = readPersistedStore(accountId);
  const today = getTodayDateStr();
  const normalized = normalizeFiveDim(dim);
  const safeCount = Math.max(1, Math.min(50, Math.floor(count || 1)));

  const nextDailyDims: FiveDimKey[] =
    store.dailyDate === today
      ? Array.from(new Set([...store.dailyActiveDimensions, normalized]))
      : [normalized];

  const nextStore: PersistedLoadoutStore = {
    ...store,
    dailyDate: today,
    dailyActiveDimensions: nextDailyDims,
    skillActionCounts: {
      ...store.skillActionCounts,
      [normalized]: (store.skillActionCounts[normalized] || 0) + safeCount,
    },
    updatedAt: Date.now(),
  };

  writePersistedStore(accountId, nextStore);
  return buildSynergyStatus(nextStore);
}

/**
 * Marks today's All-Dimension Ace Key reward as claimed (idempotent per day).
 */
export function claimAllDimAceKey(accountId: string): {
  claimed: boolean;
  synergy: DailySynergyStatus;
} {
  const store = readPersistedStore(accountId);
  const status = buildSynergyStatus(store);
  if (!status.allDimAceKeyReady) {
    return { claimed: false, synergy: status };
  }
  const today = getTodayDateStr();
  const nextStore: PersistedLoadoutStore = {
    ...store,
    allDimAceKeyClaimedDate: today,
    updatedAt: Date.now(),
  };
  writePersistedStore(accountId, nextStore);
  return { claimed: true, synergy: buildSynergyStatus(nextStore) };
}

/**
 * Computes live 3D Sandbox / Range combat bonuses derived strictly from the student's
 * 4 skill-charged weapon attachments.
 */
export function getLoadoutCombatBonuses(accountId: string): LoadoutCombatBonuses {
  const loadout = loadTacticalLoadout(accountId);
  const barrelLv = loadout.slots.barrel_grammar.level;
  const radarLv = loadout.slots.radar_listening.level;
  const opticLv = loadout.slots.optic_reading.level;
  const coreLv = loadout.slots.core_writing.level;

  const damageTable = [0, 8, 16, 25] as const;
  const reloadWindowTable = [0, 0.18, 0.35, 0.5] as const;
  const scanCooldownTable = [1, 0.85, 0.72, 0.6] as const;
  const scanDurationTable = [0, 1.5, 3, 4.5] as const;
  const headshotTable = [1.2, 1.35, 1.6, 1.85] as const;
  const armorTable = [0, 20, 40, 65] as const;
  const empChargeTable = [0, 0.15, 0.3, 0.45] as const;

  const hasAceNameplate =
    coreLv >= 3 || (barrelLv >= 2 && radarLv >= 2 && opticLv >= 2 && coreLv >= 2);

  return {
    damagePct: damageTable[barrelLv],
    activeReloadWindowBoost: reloadWindowTable[barrelLv],
    scanCooldownMult: scanCooldownTable[radarLv],
    scanDurationBonusSec: scanDurationTable[radarLv],
    headshotMult: headshotTable[opticLv],
    bonusArmor: armorTable[coreLv],
    empChargeBonus: empChargeTable[coreLv],
    hasAceNameplate,
    levels: {
      barrel_grammar: barrelLv,
      radar_listening: radarLv,
      optic_reading: opticLv,
      core_writing: coreLv,
    },
  };
}

/**
 * Returns today's cross-skill synergy status (1.0x / 1.5x / 2.0x), Ace Key readiness,
 * and active parent priority slot.
 */
export function getDailySynergyStatus(accountId: string): DailySynergyStatus {
  const store = readPersistedStore(accountId);
  return buildSynergyStatus(store);
}

/**
 * Sets or clears the Parent Dashboard's designated Priority Training Slot
 * (grants 1.5x attachment XP when the child trains that skill).
 */
export function setParentPrioritySlot(
  accountId: string,
  slotId: LoadoutSlotId | null
): TacticalLoadoutData {
  const store = readPersistedStore(accountId);
  const validSlot: LoadoutSlotId | null =
    slotId && (LOADOUT_SLOT_ORDER as readonly string[]).includes(slotId) ? slotId : null;

  const nextStore: PersistedLoadoutStore = {
    ...store,
    prioritySlot: validSlot,
    updatedAt: Date.now(),
  };
  writePersistedStore(accountId, nextStore);
  return hydrateLoadoutData(accountId, nextStore);
}

/**
 * Computes a transparent 5-dimension learning balance report across Vocab, Grammar,
 * Listening, Reading/Cloze, and Writing, flagging vocab over-reliance (>= 55% when >= 8 actions)
 * and recommending the highest-impact attachment slot to charge next.
 */
export function computeFiveDimBalance(
  accountId: string,
  playerState?: Pick<PlayerState, 'dimensionStats' | 'savedEssays'> | null
): FiveDimBalanceReport {
  const store = readPersistedStore(accountId);
  const loadout = hydrateLoadoutData(accountId, store);
  const ds = playerState?.dimensionStats;

  const counts: Record<FiveDimKey, number> = {
    vocab: (store.skillActionCounts.vocab || 0) + (ds?.vocab?.total || 0),
    grammar: (store.skillActionCounts.grammar || 0) + (ds?.grammar?.total || 0),
    listening: (store.skillActionCounts.listening || 0) + (ds?.listening?.total || 0),
    reading:
      (store.skillActionCounts.reading || 0) +
      (ds?.reading?.total || 0) +
      (ds?.cloze?.total || 0),
    writing:
      (store.skillActionCounts.writing || 0) +
      (ds?.writing?.total || 0) +
      (playerState?.savedEssays?.length || 0) * 3,
  };

  const order: readonly FiveDimKey[] = ['vocab', 'grammar', 'listening', 'reading', 'writing'];
  const totalActions = order.reduce((sum, k) => sum + counts[k], 0);

  const shares = order.map((id) => ({
    id,
    label: FIVE_DIM_LABELS[id],
    count: counts[id],
    pct: totalActions > 0 ? Math.round((counts[id] / totalActions) * 100) : 0,
  }));

  const vocabPct = shares[0].pct;
  const vocabOverReliance = totalActions >= 8 && vocabPct >= 55;

  // Recommend parent priority slot first if set & not yet maxed + charged today
  let recommendedSlot: LoadoutSlotId = 'barrel_grammar';
  if (
    store.prioritySlot &&
    (loadout.slots[store.prioritySlot].level < 3 || !loadout.slots[store.prioritySlot].chargedToday)
  ) {
    recommendedSlot = store.prioritySlot;
  } else {
    const nonVocabDims: Array<Exclude<FiveDimKey, 'vocab'>> = [
      'grammar',
      'listening',
      'reading',
      'writing',
    ];
    let lowestDim: Exclude<FiveDimKey, 'vocab'> = 'grammar';
    let lowestScore = Number.POSITIVE_INFINITY;
    for (const dim of nonVocabDims) {
      const slotId = DIMENSION_TO_SLOT[dim];
      const slot = loadout.slots[slotId];
      // Combine action count & current slot level to prioritize the most neglected skill
      const compositeScore = counts[dim] + slot.level * 6;
      if (compositeScore < lowestScore) {
        lowestScore = compositeScore;
        lowestDim = dim;
      }
    }
    recommendedSlot = DIMENSION_TO_SLOT[lowestDim];
  }

  return {
    totalActions,
    shares,
    vocabOverReliance,
    recommendedSlot,
  };
}
