import {
  STARLIGHT_BRAND,
  STARLIGHT_CITIES,
  STARLIGHT_GOODS,
  STARLIGHT_MUSIC_STAGES,
  STARLIGHT_OUTFITS,
  STARLIGHT_PETS,
  STARLIGHT_TEAS,
  STARLIGHT_WEATHERS,
  getStarlightCity,
  getStarlightGoods,
  getStarlightMusicStageByPhase,
  getStarlightOutfit,
  getStarlightPet,
  getStarlightTea,
  getStarlightWeather,
  type StarlightCityId,
  type StarlightGoodsSpec,
  type StarlightOutfitSpec,
  type StarlightPetSpec,
  type StarlightTeaSpec,
  type StarlightUnlockRequirement,
  type StarlightWeatherId,
} from './starlightCatalog';
import {
  getPendingWrongWords,
  type TournamentProgressState,
} from '../data/examTournamentEngine';
import type { PlayerState } from '../types/game';
import { getTodayKey } from '../utils/storage';

// ============================================================================
// 《星穹手账 · 梦想咖啡与时尚学院》 (STARLIGHT ATELIER)
// Per-account persistence, 6-slot Ita-Bag state, pet postcard journal,
// Nova Echo concert cheer points, and strict learning-gated unlock evaluators.
// ============================================================================

export const STARLIGHT_STORAGE_PREFIX = 'starlight_atelier_v1_';
export const MAX_ITABAG_SLOTS = 6;
export const INITIAL_STARLIGHT_COINS = 300;

export interface StarlightAtelierState {
  accountId: string;
  activeCityId: StarlightCityId;
  activeWeatherId: StarlightWeatherId;
  equippedOutfitId: string;
  equippedHairstyleId: string;
  equippedAccessoryId: string;
  equippedPetId: string;
  activeTeaId: string;
  ownedOutfitIds: string[];
  ownedPetIds: string[];
  ownedGoodsIds: string[];
  unlockedTeaIds: string[];
  /** Ita-Bag (痛包) transparent window showcase slots (max 6) */
  pinnedGoodsIds: string[];
  /** Claimed bilingual pet travel postcards */
  claimedPostcardIds: string[];
  /** Pet affection hearts earned through travel reading postcards */
  petHearts: Record<string, number>;
  /** 星尘币 earned strictly through English study missions */
  starCoins: number;
  totalCafeOrdersCompleted: number;
  dailyCafeOrdersCompleted: number;
  dailyPostcardsRead: number;
  dailyConcertStagesCleared: number;
  dailyActivityDate: string;
  /** 「星音社 · NOVA ECHO」 concert cheer energy */
  novaCheerPoints: number;
  clearedMusicStageIds: string[];
  updatedAt: string;
}

export interface StarlightLearningMetrics {
  wordsMastered: number;
  spelledWords: number;
  phasesPassed: number;
  cafeOrdersCompleted: number;
  wrongCleared: number;
  pendingWrongCount: number;
  starCoins: number;
  passScoreThreshold: number;
}

export interface StarlightMilestoneProgress {
  key: 'words' | 'phases' | 'cafe' | 'wrong' | 'coins';
  label: string;
  current: number;
  target: number;
  met: boolean;
}

export interface StarlightUnlockCheck {
  owned: boolean;
  canUnlock: boolean;
  missingReasons: string[];
  progressPct: number;
  starCoinsCost: number;
  hasEnoughCoins: boolean;
  meetsLearningMilestones: boolean;
  milestoneItems: StarlightMilestoneProgress[];
}

export interface StarlightTeaUnlockCheck {
  unlocked: boolean;
  currentWords: number;
  requiredWords: number;
  missingReason?: string;
}

export interface StarlightDailyLoopItem {
  id: 'cafe_order' | 'pet_postcard' | 'nova_concert' | 'wrong_zero';
  label: string;
  subtitle: string;
  current: number;
  target: number;
  done: boolean;
}

export interface StarlightDailyLoopStatus {
  dateKey: string;
  items: StarlightDailyLoopItem[];
  completedCount: number;
  totalCount: number;
  allDone: boolean;
  dailyCafeOrdersCompleted: number;
  dailyPostcardsRead: number;
  dailyConcertStagesCleared: number;
  pendingWrongCount: number;
  nextRecommendedAction: 'cafe_order' | 'pet_postcard' | 'nova_concert';
  nextRecommendedLabel: string;
  cheerSummary: string;
}

const VALID_CITY_IDS = new Set<string>(STARLIGHT_CITIES.map((c) => c.id));
const VALID_WEATHER_IDS = new Set<string>(STARLIGHT_WEATHERS.map((w) => w.id));
const VALID_OUTFIT_IDS = new Set<string>(STARLIGHT_OUTFITS.map((o) => o.id));
const VALID_PET_IDS = new Set<string>(STARLIGHT_PETS.map((p) => p.id));
const VALID_GOODS_IDS = new Set<string>(STARLIGHT_GOODS.map((g) => g.id));
const VALID_TEA_IDS = new Set<string>(STARLIGHT_TEAS.map((t) => t.id));
const VALID_POSTCARD_IDS = new Set<string>(STARLIGHT_PETS.map((p) => p.postcardId));
const VALID_STAGE_IDS = new Set<string>(STARLIGHT_MUSIC_STAGES.map((s) => s.id));

const STARTER_OUTFIT_IDS = STARLIGHT_OUTFITS.filter((o) => o.isStarter).map((o) => o.id);
const STARTER_PET_IDS = STARLIGHT_PETS.filter((p) => p.isStarter).map((p) => p.id);
const STARTER_GOODS_IDS = STARLIGHT_GOODS.filter((g) => g.isStarter).map((g) => g.id);
const STARTER_TEA_IDS = STARLIGHT_TEAS.filter((t) => t.unlockWordsRequired <= 0).map((t) => t.id);

function uniqueValidIds(ids: unknown, validSet: Set<string>, mustInclude: string[]): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  for (const id of mustInclude) {
    if (validSet.has(id) && !seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  }
  if (Array.isArray(ids)) {
    for (const raw of ids) {
      if (typeof raw === 'string' && validSet.has(raw) && !seen.has(raw)) {
        seen.add(raw);
        result.push(raw);
      }
    }
  }
  return result;
}

function getDefaultStarterByCategory(category: StarlightOutfitSpec['category']): string {
  return (
    STARLIGHT_OUTFITS.find((o) => o.category === category && o.isStarter)?.id ??
    STARLIGHT_OUTFITS.find((o) => o.category === category)?.id ??
    STARLIGHT_OUTFITS[0].id
  );
}

export function getStarlightStorageKey(accountId: string): string {
  const safeId = (accountId || 'default').trim() || 'default';
  return `${STARLIGHT_STORAGE_PREFIX}${safeId}`;
}

export function createInitialStarlightState(accountId = 'default'): StarlightAtelierState {
  const safeId = (accountId || 'default').trim() || 'default';
  const today = getTodayKey();
  const starterPet = STARTER_PET_IDS[0] ?? STARLIGHT_PETS[0].id;
  return {
    accountId: safeId,
    activeCityId: 'london_bookshop',
    activeWeatherId: 'warm_sun',
    equippedOutfitId: getDefaultStarterByCategory('daily'),
    equippedHairstyleId: getDefaultStarterByCategory('hairstyle'),
    equippedAccessoryId: getDefaultStarterByCategory('accessory'),
    equippedPetId: starterPet,
    activeTeaId: STARTER_TEA_IDS[0] ?? STARLIGHT_TEAS[0].id,
    ownedOutfitIds: [...STARTER_OUTFIT_IDS],
    ownedPetIds: [...STARTER_PET_IDS],
    ownedGoodsIds: [...STARTER_GOODS_IDS],
    unlockedTeaIds: [...STARTER_TEA_IDS],
    pinnedGoodsIds: STARTER_GOODS_IDS.slice(0, MAX_ITABAG_SLOTS),
    claimedPostcardIds: [],
    petHearts: { [starterPet]: 1 },
    starCoins: INITIAL_STARLIGHT_COINS,
    totalCafeOrdersCompleted: 0,
    dailyCafeOrdersCompleted: 0,
    dailyPostcardsRead: 0,
    dailyConcertStagesCleared: 0,
    dailyActivityDate: today,
    novaCheerPoints: 0,
    clearedMusicStageIds: [],
    updatedAt: new Date().toISOString(),
  };
}

function normalizeDailyRollover(state: StarlightAtelierState, todayKey = getTodayKey()): StarlightAtelierState {
  if (state.dailyActivityDate === todayKey) {
    return state;
  }
  return {
    ...state,
    dailyCafeOrdersCompleted: 0,
    dailyPostcardsRead: 0,
    dailyConcertStagesCleared: 0,
    dailyActivityDate: todayKey,
  };
}

function sanitizeStarlightState(accountId: string, raw: unknown): StarlightAtelierState {
  const base = createInitialStarlightState(accountId);
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<StarlightAtelierState>;

  const activeCityId: StarlightCityId =
    typeof obj.activeCityId === 'string' && VALID_CITY_IDS.has(obj.activeCityId)
      ? (obj.activeCityId as StarlightCityId)
      : base.activeCityId;
  const activeWeatherId: StarlightWeatherId =
    typeof obj.activeWeatherId === 'string' && VALID_WEATHER_IDS.has(obj.activeWeatherId)
      ? (obj.activeWeatherId as StarlightWeatherId)
      : getStarlightCity(activeCityId).defaultWeather;

  const ownedOutfitIds = uniqueValidIds(obj.ownedOutfitIds, VALID_OUTFIT_IDS, STARTER_OUTFIT_IDS);
  const ownedPetIds = uniqueValidIds(obj.ownedPetIds, VALID_PET_IDS, STARTER_PET_IDS);
  const ownedGoodsIds = uniqueValidIds(obj.ownedGoodsIds, VALID_GOODS_IDS, STARTER_GOODS_IDS);
  const unlockedTeaIds = uniqueValidIds(obj.unlockedTeaIds, VALID_TEA_IDS, STARTER_TEA_IDS);

  const ownedOutfitSet = new Set(ownedOutfitIds);
  const ownedPetSet = new Set(ownedPetIds);
  const ownedGoodsSet = new Set(ownedGoodsIds);

  const equippedOutfitId =
    typeof obj.equippedOutfitId === 'string' && ownedOutfitSet.has(obj.equippedOutfitId)
      ? obj.equippedOutfitId
      : base.equippedOutfitId;
  const equippedHairstyleId =
    typeof obj.equippedHairstyleId === 'string' && ownedOutfitSet.has(obj.equippedHairstyleId)
      ? obj.equippedHairstyleId
      : base.equippedHairstyleId;
  const equippedAccessoryId =
    typeof obj.equippedAccessoryId === 'string' && ownedOutfitSet.has(obj.equippedAccessoryId)
      ? obj.equippedAccessoryId
      : base.equippedAccessoryId;
  const equippedPetId =
    typeof obj.equippedPetId === 'string' && ownedPetSet.has(obj.equippedPetId)
      ? obj.equippedPetId
      : base.equippedPetId;
  const activeTeaId =
    typeof obj.activeTeaId === 'string' && VALID_TEA_IDS.has(obj.activeTeaId)
      ? obj.activeTeaId
      : base.activeTeaId;

  const pinnedGoodsIds = Array.isArray(obj.pinnedGoodsIds)
    ? Array.from(
        new Set(
          obj.pinnedGoodsIds.filter(
            (id): id is string => typeof id === 'string' && ownedGoodsSet.has(id)
          )
        )
      ).slice(0, MAX_ITABAG_SLOTS)
    : base.pinnedGoodsIds;

  const claimedPostcardIds = uniqueValidIds(obj.claimedPostcardIds, VALID_POSTCARD_IDS, []);
  const clearedMusicStageIds = uniqueValidIds(obj.clearedMusicStageIds, VALID_STAGE_IDS, []);

  const petHearts: Record<string, number> = { ...base.petHearts };
  if (obj.petHearts && typeof obj.petHearts === 'object') {
    for (const [k, v] of Object.entries(obj.petHearts)) {
      if (VALID_PET_IDS.has(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        petHearts[k] = Math.floor(v);
      }
    }
  }

  const nonNegInt = (val: unknown, fallback: number): number =>
    typeof val === 'number' && Number.isFinite(val) && val >= 0 ? Math.floor(val) : fallback;

  const hydrated: StarlightAtelierState = {
    accountId: base.accountId,
    activeCityId,
    activeWeatherId,
    equippedOutfitId,
    equippedHairstyleId,
    equippedAccessoryId,
    equippedPetId,
    activeTeaId,
    ownedOutfitIds,
    ownedPetIds,
    ownedGoodsIds,
    unlockedTeaIds,
    pinnedGoodsIds,
    claimedPostcardIds,
    petHearts,
    starCoins: nonNegInt(obj.starCoins, base.starCoins),
    totalCafeOrdersCompleted: nonNegInt(obj.totalCafeOrdersCompleted, 0),
    dailyCafeOrdersCompleted: nonNegInt(obj.dailyCafeOrdersCompleted, 0),
    dailyPostcardsRead: nonNegInt(obj.dailyPostcardsRead, 0),
    dailyConcertStagesCleared: nonNegInt(obj.dailyConcertStagesCleared, 0),
    dailyActivityDate:
      typeof obj.dailyActivityDate === 'string' && obj.dailyActivityDate.trim()
        ? obj.dailyActivityDate
        : base.dailyActivityDate,
    novaCheerPoints: nonNegInt(obj.novaCheerPoints, 0),
    clearedMusicStageIds,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : base.updatedAt,
  };

  return normalizeDailyRollover(hydrated);
}

export function loadStarlightState(accountId: string): StarlightAtelierState {
  try {
    const raw = localStorage.getItem(getStarlightStorageKey(accountId));
    if (!raw) return createInitialStarlightState(accountId);
    return sanitizeStarlightState(accountId, JSON.parse(raw));
  } catch {
    return createInitialStarlightState(accountId);
  }
}

export function saveStarlightState(accountId: string, state: StarlightAtelierState): void {
  try {
    const sanitized = sanitizeStarlightState(accountId, {
      ...state,
      updatedAt: new Date().toISOString(),
    });
    localStorage.setItem(getStarlightStorageKey(accountId), JSON.stringify(sanitized));
  } catch {
    // Ignore storage quota / privacy-mode errors cleanly
  }
}

// ============================================================================
// REAL LEARNING METRICS & STRICT MILESTONE UNLOCK EVALUATORS
// ============================================================================

export function getStarlightLearningMetrics(
  starlightState: StarlightAtelierState,
  playerState: PlayerState,
  tournamentState: TournamentProgressState
): StarlightLearningMetrics {
  const masteryRecords = Object.values(playerState.vocabMastery || {});
  const wordsMastered = masteryRecords.filter(
    (m) => m.level >= 1 || m.spellingHits > 0 || m.recognitionHits >= 2
  ).length;
  const spelledWords = masteryRecords.filter((m) => m.spellingHits > 0).length;

  const phasesPassed = Array.isArray(tournamentState?.clearedPhaseIds)
    ? tournamentState.clearedPhaseIds.length
    : 0;

  const defeatedBounties = (playerState.wrongBounties || []).filter((b) => b.defeated).length;
  const wrongCleared = defeatedBounties + (tournamentState?.totalWrongRevengeClears || 0);
  const pendingWrongCount = getPendingWrongWords(playerState, tournamentState).length;
  const passScoreThreshold = tournamentState?.examConfig?.passScoreThreshold ?? 90;

  return {
    wordsMastered,
    spelledWords,
    phasesPassed,
    cafeOrdersCompleted: starlightState.totalCafeOrdersCompleted,
    wrongCleared,
    pendingWrongCount,
    starCoins: starlightState.starCoins,
    passScoreThreshold,
  };
}

function evaluateUnlockRequirement(
  owned: boolean,
  req: StarlightUnlockRequirement,
  metrics: StarlightLearningMetrics
): StarlightUnlockCheck {
  const starCoinsCost = Math.max(0, Math.floor(req.starCoinsCost ?? 0));
  if (owned) {
    return {
      owned: true,
      canUnlock: true,
      missingReasons: [],
      progressPct: 100,
      starCoinsCost,
      hasEnoughCoins: true,
      meetsLearningMilestones: true,
      milestoneItems: [],
    };
  }

  const milestoneItems: StarlightMilestoneProgress[] = [];
  const missingReasons: string[] = [];

  if (req.minWordsMastered && req.minWordsMastered > 0) {
    const met = metrics.wordsMastered >= req.minWordsMastered;
    milestoneItems.push({
      key: 'words',
      label: `掌握单词 ${Math.min(metrics.wordsMastered, req.minWordsMastered)}/${req.minWordsMastered} 词`,
      current: metrics.wordsMastered,
      target: req.minWordsMastered,
      met,
    });
    if (!met) {
      missingReasons.push(
        `掌握核心单词达 ${req.minWordsMastered} 词（当前 ${metrics.wordsMastered} 词）`
      );
    }
  }

  if (req.minPhasesPassed && req.minPhasesPassed > 0) {
    const met = metrics.phasesPassed >= req.minPhasesPassed;
    milestoneItems.push({
      key: 'phases',
      label: `${metrics.passScoreThreshold}分战考通关 ${Math.min(metrics.phasesPassed, req.minPhasesPassed)}/${req.minPhasesPassed} 阶段`,
      current: metrics.phasesPassed,
      target: req.minPhasesPassed,
      met,
    });
    if (!met) {
      missingReasons.push(
        `通过 ${req.minPhasesPassed} 个「${metrics.passScoreThreshold} 分战考晋级阶段」（当前 ${metrics.phasesPassed} 阶段）`
      );
    }
  }

  if (req.minCafeOrders && req.minCafeOrders > 0) {
    const met = metrics.cafeOrdersCompleted >= req.minCafeOrders;
    milestoneItems.push({
      key: 'cafe',
      label: `茶饮英语点单 ${Math.min(metrics.cafeOrdersCompleted, req.minCafeOrders)}/${req.minCafeOrders} 单`,
      current: metrics.cafeOrdersCompleted,
      target: req.minCafeOrders,
      met,
    });
    if (!met) {
      missingReasons.push(
        `完成国际茶饮点单 ${req.minCafeOrders} 次（当前 ${metrics.cafeOrdersCompleted} 次）`
      );
    }
  }

  if (req.minWrongCleared && req.minWrongCleared > 0) {
    const met = metrics.wrongCleared >= req.minWrongCleared;
    milestoneItems.push({
      key: 'wrong',
      label: `清零错题 ${Math.min(metrics.wrongCleared, req.minWrongCleared)}/${req.minWrongCleared} 题`,
      current: metrics.wrongCleared,
      target: req.minWrongCleared,
      met,
    });
    if (!met) {
      missingReasons.push(
        `累计清零错题 ${req.minWrongCleared} 道（当前 ${metrics.wrongCleared} 道）`
      );
    }
  }

  const meetsLearningMilestones = milestoneItems.every((m) => m.met);
  const hasEnoughCoins = metrics.starCoins >= starCoinsCost;

  if (starCoinsCost > 0) {
    milestoneItems.push({
      key: 'coins',
      label: `${STARLIGHT_BRAND.currencyName} ${Math.min(metrics.starCoins, starCoinsCost)}/${starCoinsCost}`,
      current: metrics.starCoins,
      target: starCoinsCost,
      met: hasEnoughCoins,
    });
    if (!hasEnoughCoins) {
      missingReasons.push(
        `需要 ${starCoinsCost.toLocaleString()} ${STARLIGHT_BRAND.currencyName}（当前 ${metrics.starCoins.toLocaleString()}）`
      );
    }
  }

  const progressPct =
    milestoneItems.length === 0
      ? 100
      : Math.round(
          (milestoneItems.reduce(
            (sum, m) => sum + (m.target > 0 ? Math.min(1, m.current / m.target) : 1),
            0
          ) /
            milestoneItems.length) *
            100
        );

  return {
    owned: false,
    canUnlock: meetsLearningMilestones && hasEnoughCoins,
    missingReasons,
    progressPct,
    starCoinsCost,
    hasEnoughCoins,
    meetsLearningMilestones,
    milestoneItems,
  };
}

export function evaluateStarlightOutfitUnlock(
  outfitOrId: string | StarlightOutfitSpec,
  starlightState: StarlightAtelierState,
  playerState: PlayerState,
  tournamentState: TournamentProgressState
): StarlightUnlockCheck {
  const spec = typeof outfitOrId === 'string' ? getStarlightOutfit(outfitOrId) : outfitOrId;
  const owned = Boolean(spec.isStarter) || starlightState.ownedOutfitIds.includes(spec.id);
  const metrics = getStarlightLearningMetrics(starlightState, playerState, tournamentState);
  return evaluateUnlockRequirement(owned, spec.unlockReq, metrics);
}

export function evaluateStarlightGoodsUnlock(
  goodsOrId: string | StarlightGoodsSpec,
  starlightState: StarlightAtelierState,
  playerState: PlayerState,
  tournamentState: TournamentProgressState
): StarlightUnlockCheck {
  const spec = typeof goodsOrId === 'string' ? getStarlightGoods(goodsOrId) : goodsOrId;
  if (!spec) {
    return {
      owned: false,
      canUnlock: false,
      missingReasons: ['未找到该星穹谷子条目'],
      progressPct: 0,
      starCoinsCost: 0,
      hasEnoughCoins: false,
      meetsLearningMilestones: false,
      milestoneItems: [],
    };
  }
  const owned = Boolean(spec.isStarter) || starlightState.ownedGoodsIds.includes(spec.id);
  const metrics = getStarlightLearningMetrics(starlightState, playerState, tournamentState);
  return evaluateUnlockRequirement(owned, spec.unlockReq, metrics);
}

export function evaluateStarlightPetUnlock(
  petOrId: string | StarlightPetSpec,
  starlightState: StarlightAtelierState,
  playerState: PlayerState,
  tournamentState: TournamentProgressState
): StarlightUnlockCheck {
  const spec = typeof petOrId === 'string' ? getStarlightPet(petOrId) : petOrId;
  const owned = Boolean(spec.isStarter) || starlightState.ownedPetIds.includes(spec.id);
  const metrics = getStarlightLearningMetrics(starlightState, playerState, tournamentState);
  return evaluateUnlockRequirement(owned, spec.unlockReq, metrics);
}

export function evaluateStarlightTeaUnlock(
  teaOrId: string | StarlightTeaSpec,
  starlightState: StarlightAtelierState,
  playerState: PlayerState
): StarlightTeaUnlockCheck {
  const spec = typeof teaOrId === 'string' ? getStarlightTea(teaOrId) : teaOrId;
  const currentWords = Object.values(playerState.vocabMastery || {}).filter(
    (m) => m.level >= 1 || m.spellingHits > 0 || m.recognitionHits >= 2
  ).length;
  const unlocked =
    spec.unlockWordsRequired <= 0 ||
    starlightState.unlockedTeaIds.includes(spec.id) ||
    currentWords >= spec.unlockWordsRequired;

  return {
    unlocked,
    currentWords,
    requiredWords: spec.unlockWordsRequired,
    missingReason: unlocked
      ? undefined
      : `掌握 ${spec.unlockWordsRequired} 个单词即可解锁「${spec.name}」配方（当前 ${currentWords} 词）`,
  };
}

// ============================================================================
// DAILY LEARNING LOOP STATUS (TIED TO REAL PLAYER & 90-PT TOURNAMENT STATE)
// ============================================================================

export function getStarlightDailyLoopStatus(
  starlightState: StarlightAtelierState,
  playerState: PlayerState,
  tournamentState: TournamentProgressState
): StarlightDailyLoopStatus {
  const todayKey = getTodayKey();
  const normalized = normalizeDailyRollover(starlightState, todayKey);
  const pendingWrongCount = getPendingWrongWords(playerState, tournamentState).length;
  const passBar = tournamentState?.examConfig?.passScoreThreshold ?? 90;

  const items: StarlightDailyLoopItem[] = [
    {
      id: 'cafe_order',
      label: '国际茶饮英语点单',
      subtitle: '听力 · 词汇 · 考试核心句型',
      current: normalized.dailyCafeOrdersCompleted,
      target: 2,
      done: normalized.dailyCafeOrdersCompleted >= 2,
    },
    {
      id: 'pet_postcard',
      label: '萌宠名校旅行明信片',
      subtitle: '英文阅读 · 语境完形 · 语法运用',
      current: normalized.dailyPostcardsRead,
      target: 1,
      done: normalized.dailyPostcardsRead >= 1,
    },
    {
      id: 'nova_concert',
      label: `星音社 ${passBar} 分应援舞台`,
      subtitle: '对接战考阶段认证 · 解锁限定谷子',
      current: normalized.dailyConcertStagesCleared,
      target: 1,
      done: normalized.dailyConcertStagesCleared >= 1,
    },
    {
      id: 'wrong_zero',
      label: '错题温柔清零校准',
      subtitle: pendingWrongCount === 0 ? '当前零遗留错题，状态满分！' : `待校准错题 ${pendingWrongCount} 题`,
      current: pendingWrongCount === 0 ? 1 : 0,
      target: 1,
      done: pendingWrongCount === 0,
    },
  ];

  const completedCount = items.filter((item) => item.done).length;
  const totalCount = items.length;
  const allDone = completedCount === totalCount;

  let nextRecommendedAction: 'cafe_order' | 'pet_postcard' | 'nova_concert' = 'cafe_order';
  let nextRecommendedLabel = '去国际茶饮台接 1 笔英语点单';
  if (normalized.dailyCafeOrdersCompleted >= 2 && normalized.dailyPostcardsRead < 1) {
    nextRecommendedAction = 'pet_postcard';
    nextRecommendedLabel = '拆开萌宠寄来的名校双语明信片';
  } else if (
    normalized.dailyCafeOrdersCompleted >= 2 &&
    normalized.dailyPostcardsRead >= 1 &&
    normalized.dailyConcertStagesCleared < 1
  ) {
    nextRecommendedAction = 'nova_concert';
    nextRecommendedLabel = `登上「星音社」舞台冲击 ${passBar} 分认证`;
  } else if (allDone) {
    nextRecommendedAction = 'nova_concert';
    nextRecommendedLabel = '今日手账任务全满勤！可继续挑战下阶段战考';
  }

  const cheerSummary = allDone
    ? `今日星穹手账 ${completedCount}/${totalCount} 全满勤！累计星音应援值 ${normalized.novaCheerPoints}。`
    : `今日已完成 ${completedCount}/${totalCount} 项手账打卡，${nextRecommendedLabel}！`;

  return {
    dateKey: todayKey,
    items,
    completedCount,
    totalCount,
    allDone,
    dailyCafeOrdersCompleted: normalized.dailyCafeOrdersCompleted,
    dailyPostcardsRead: normalized.dailyPostcardsRead,
    dailyConcertStagesCleared: normalized.dailyConcertStagesCleared,
    pendingWrongCount,
    nextRecommendedAction,
    nextRecommendedLabel,
    cheerSummary,
  };
}

// ============================================================================
// IMMUTABLE STATE ACTIONS (AUTO-PERSISTED UNDER starlight_atelier_v1_<accountId>)
// ============================================================================

export function setStarlightEnvironment(
  accountId: string,
  state: StarlightAtelierState,
  patch: { cityId?: StarlightCityId; weatherId?: StarlightWeatherId }
): StarlightAtelierState {
  const nextCityId = patch.cityId ? getStarlightCity(patch.cityId).id : state.activeCityId;
  const nextWeatherId = patch.weatherId
    ? getStarlightWeather(patch.weatherId).id
    : patch.cityId
      ? getStarlightCity(nextCityId).defaultWeather
      : state.activeWeatherId;

  const next: StarlightAtelierState = {
    ...normalizeDailyRollover(state),
    activeCityId: nextCityId,
    activeWeatherId: nextWeatherId,
    updatedAt: new Date().toISOString(),
  };
  saveStarlightState(accountId, next);
  return next;
}

export function equipStarlightOutfit(
  accountId: string,
  state: StarlightAtelierState,
  outfitId: string
): StarlightAtelierState {
  const spec = getStarlightOutfit(outfitId);
  if (!state.ownedOutfitIds.includes(spec.id) && !spec.isStarter) {
    return state;
  }
  const base = normalizeDailyRollover(state);
  const next: StarlightAtelierState = {
    ...base,
    equippedOutfitId:
      spec.category === 'dress' || spec.category === 'daily' ? spec.id : base.equippedOutfitId,
    equippedHairstyleId: spec.category === 'hairstyle' ? spec.id : base.equippedHairstyleId,
    equippedAccessoryId: spec.category === 'accessory' ? spec.id : base.equippedAccessoryId,
    updatedAt: new Date().toISOString(),
  };
  saveStarlightState(accountId, next);
  return next;
}

export function unlockAndEquipStarlightOutfit(
  accountId: string,
  state: StarlightAtelierState,
  outfitId: string,
  playerState: PlayerState,
  tournamentState: TournamentProgressState
): { ok: boolean; state: StarlightAtelierState; message: string } {
  const spec = getStarlightOutfit(outfitId);
  const check = evaluateStarlightOutfitUnlock(spec, state, playerState, tournamentState);

  if (check.owned) {
    const equipped = equipStarlightOutfit(accountId, state, spec.id);
    return { ok: true, state: equipped, message: `已换上「${spec.name}」！` };
  }

  if (!check.canUnlock) {
    return {
      ok: false,
      state,
      message: `暂未达到解锁条件：${check.missingReasons.join('；')}`,
    };
  }

  const base = normalizeDailyRollover(state);
  const unlockedState: StarlightAtelierState = {
    ...base,
    starCoins: Math.max(0, base.starCoins - check.starCoinsCost),
    ownedOutfitIds: Array.from(new Set([...base.ownedOutfitIds, spec.id])),
    equippedOutfitId:
      spec.category === 'dress' || spec.category === 'daily' ? spec.id : base.equippedOutfitId,
    equippedHairstyleId: spec.category === 'hairstyle' ? spec.id : base.equippedHairstyleId,
    equippedAccessoryId: spec.category === 'accessory' ? spec.id : base.equippedAccessoryId,
    updatedAt: new Date().toISOString(),
  };
  saveStarlightState(accountId, unlockedState);
  return {
    ok: true,
    state: unlockedState,
    message: `解锁成功！已穿戴「${spec.name}」✨`,
  };
}

export function unlockAndEquipStarlightPet(
  accountId: string,
  state: StarlightAtelierState,
  petId: string,
  playerState: PlayerState,
  tournamentState: TournamentProgressState
): { ok: boolean; state: StarlightAtelierState; message: string } {
  const spec = getStarlightPet(petId);
  const check = evaluateStarlightPetUnlock(spec, state, playerState, tournamentState);

  if (check.owned) {
    const next: StarlightAtelierState = {
      ...normalizeDailyRollover(state),
      equippedPetId: spec.id,
      updatedAt: new Date().toISOString(),
    };
    saveStarlightState(accountId, next);
    return { ok: true, state: next, message: `「${spec.name}」已来到咖啡馆陪你学习！` };
  }

  if (!check.canUnlock) {
    return {
      ok: false,
      state,
      message: `暂未达到领养条件：${check.missingReasons.join('；')}`,
    };
  }

  const base = normalizeDailyRollover(state);
  const next: StarlightAtelierState = {
    ...base,
    starCoins: Math.max(0, base.starCoins - check.starCoinsCost),
    ownedPetIds: Array.from(new Set([...base.ownedPetIds, spec.id])),
    equippedPetId: spec.id,
    petHearts: { ...base.petHearts, [spec.id]: Math.max(1, base.petHearts[spec.id] ?? 0) },
    updatedAt: new Date().toISOString(),
  };
  saveStarlightState(accountId, next);
  return {
    ok: true,
    state: next,
    message: `欢迎新伙伴「${spec.name}」入驻星穹咖啡馆！`,
  };
}

export function unlockStarlightGoods(
  accountId: string,
  state: StarlightAtelierState,
  goodsId: string,
  playerState: PlayerState,
  tournamentState: TournamentProgressState
): { ok: boolean; state: StarlightAtelierState; message: string } {
  const spec = getStarlightGoods(goodsId);
  if (!spec) {
    return { ok: false, state, message: '未找到该款星穹谷子。' };
  }

  const check = evaluateStarlightGoodsUnlock(spec, state, playerState, tournamentState);
  if (check.owned) {
    return { ok: true, state, message: `你已拥有「${spec.name}」，可直接别在痛包展示窗上！` };
  }
  if (!check.canUnlock) {
    return {
      ok: false,
      state,
      message: `暂未达成收藏条件：${check.missingReasons.join('；')}`,
    };
  }

  const base = normalizeDailyRollover(state);
  const nextPinned =
    base.pinnedGoodsIds.length < MAX_ITABAG_SLOTS
      ? Array.from(new Set([...base.pinnedGoodsIds, spec.id]))
      : base.pinnedGoodsIds;

  const next: StarlightAtelierState = {
    ...base,
    starCoins: Math.max(0, base.starCoins - check.starCoinsCost),
    ownedGoodsIds: Array.from(new Set([...base.ownedGoodsIds, spec.id])),
    pinnedGoodsIds: nextPinned,
    updatedAt: new Date().toISOString(),
  };
  saveStarlightState(accountId, next);
  return {
    ok: true,
    state: next,
    message: `已收藏原创谷子「${spec.name}」✨`,
  };
}

export function togglePinStarlightGoods(
  accountId: string,
  state: StarlightAtelierState,
  goodsId: string
): { ok: boolean; pinned: boolean; state: StarlightAtelierState; message: string } {
  const spec = getStarlightGoods(goodsId);
  if (!spec) {
    return { ok: false, pinned: false, state, message: '未找到该款谷子。' };
  }
  if (!state.ownedGoodsIds.includes(spec.id) && !spec.isStarter) {
    return { ok: false, pinned: false, state, message: `请先完成学习目标解锁「${spec.name}」。` };
  }

  const base = normalizeDailyRollover(state);
  const isPinned = base.pinnedGoodsIds.includes(spec.id);

  if (isPinned) {
    const next: StarlightAtelierState = {
      ...base,
      pinnedGoodsIds: base.pinnedGoodsIds.filter((id) => id !== spec.id),
      updatedAt: new Date().toISOString(),
    };
    saveStarlightState(accountId, next);
    return { ok: true, pinned: false, state: next, message: `已从痛包取下「${spec.name}」。` };
  }

  if (base.pinnedGoodsIds.length >= MAX_ITABAG_SLOTS) {
    return {
      ok: false,
      pinned: false,
      state: base,
      message: `痛包透明展示窗最多别 ${MAX_ITABAG_SLOTS} 枚谷子，请先取下 1 枚再替换！`,
    };
  }

  const next: StarlightAtelierState = {
    ...base,
    pinnedGoodsIds: [...base.pinnedGoodsIds, spec.id],
    updatedAt: new Date().toISOString(),
  };
  saveStarlightState(accountId, next);
  return {
    ok: true,
    pinned: true,
    state: next,
    message: `已将「${spec.name}」别上痛包展示窗！`,
  };
}

export function syncUnlockedTeasByWords(
  accountId: string,
  state: StarlightAtelierState,
  playerState: PlayerState
): StarlightAtelierState {
  const wordsMastered = Object.values(playerState.vocabMastery || {}).filter(
    (m) => m.level >= 1 || m.spellingHits > 0 || m.recognitionHits >= 2
  ).length;
  const eligible = STARLIGHT_TEAS.filter(
    (t) => t.unlockWordsRequired <= wordsMastered && !state.unlockedTeaIds.includes(t.id)
  ).map((t) => t.id);

  if (eligible.length === 0) return state;

  const next: StarlightAtelierState = {
    ...normalizeDailyRollover(state),
    unlockedTeaIds: Array.from(new Set([...state.unlockedTeaIds, ...eligible])),
    updatedAt: new Date().toISOString(),
  };
  saveStarlightState(accountId, next);
  return next;
}

export function recordCafeOrderCompleted(
  accountId: string,
  state: StarlightAtelierState,
  teaId: string,
  bonusCoins = 0
): { state: StarlightAtelierState; coinsEarned: number; newlyUnlockedTeaIds: string[] } {
  const base = normalizeDailyRollover(state);
  const tea = getStarlightTea(teaId);
  const coinsEarned = Math.max(0, tea.starCoinsReward + Math.max(0, Math.floor(bonusCoins)));
  const alreadyHasTea = base.unlockedTeaIds.includes(tea.id);
  const newlyUnlockedTeaIds = alreadyHasTea ? [] : [tea.id];

  const next: StarlightAtelierState = {
    ...base,
    activeTeaId: tea.id,
    unlockedTeaIds: Array.from(new Set([...base.unlockedTeaIds, tea.id])),
    starCoins: base.starCoins + coinsEarned,
    totalCafeOrdersCompleted: base.totalCafeOrdersCompleted + 1,
    dailyCafeOrdersCompleted: base.dailyCafeOrdersCompleted + 1,
    updatedAt: new Date().toISOString(),
  };
  saveStarlightState(accountId, next);
  return { state: next, coinsEarned, newlyUnlockedTeaIds };
}

export function recordPetPostcardClaimed(
  accountId: string,
  state: StarlightAtelierState,
  petId: string,
  bonusCoins = 0
): { state: StarlightAtelierState; coinsEarned: number; isFirstClaim: boolean; postcardId: string } {
  const base = normalizeDailyRollover(state);
  const pet = getStarlightPet(petId);
  const isFirstClaim = !base.claimedPostcardIds.includes(pet.postcardId);
  const baseReward = isFirstClaim ? 260 : 120;
  const coinsEarned = baseReward + Math.max(0, Math.floor(bonusCoins));

  const next: StarlightAtelierState = {
    ...base,
    claimedPostcardIds: Array.from(new Set([...base.claimedPostcardIds, pet.postcardId])),
    petHearts: {
      ...base.petHearts,
      [pet.id]: (base.petHearts[pet.id] ?? 0) + (isFirstClaim ? 2 : 1),
    },
    starCoins: base.starCoins + coinsEarned,
    dailyPostcardsRead: base.dailyPostcardsRead + 1,
    updatedAt: new Date().toISOString(),
  };
  saveStarlightState(accountId, next);
  return { state: next, coinsEarned, isFirstClaim, postcardId: pet.postcardId };
}

export function recordNovaConcertResult(
  accountId: string,
  state: StarlightAtelierState,
  phaseNumber: number,
  scorePct: number,
  passThreshold = 90
): {
  state: StarlightAtelierState;
  passed: boolean;
  coinsEarned: number;
  cheerEarned: number;
  awardedGoodsId?: string;
} {
  const base = normalizeDailyRollover(state);
  const stage = getStarlightMusicStageByPhase(phaseNumber);
  const safeScore = Math.max(0, Math.min(100, Math.round(scorePct)));
  const passed = safeScore >= passThreshold;
  const firstClear = passed && !base.clearedMusicStageIds.includes(stage.id);

  const coinsEarned = passed
    ? firstClear
      ? stage.rewardStarCoins
      : Math.round(stage.rewardStarCoins * 0.25)
    : Math.max(60, Math.round(safeScore * 1.5));
  const cheerEarned = passed ? Math.round(safeScore * 2.5) : Math.round(safeScore * 0.8);

  let nextOwnedGoodsIds = base.ownedGoodsIds;
  let nextPinnedGoodsIds = base.pinnedGoodsIds;
  let awardedGoodsId: string | undefined;

  if (passed && VALID_GOODS_IDS.has(stage.rewardGoodsId)) {
    if (!base.ownedGoodsIds.includes(stage.rewardGoodsId)) {
      nextOwnedGoodsIds = [...base.ownedGoodsIds, stage.rewardGoodsId];
      awardedGoodsId = stage.rewardGoodsId;
      if (nextPinnedGoodsIds.length < MAX_ITABAG_SLOTS) {
        nextPinnedGoodsIds = [...nextPinnedGoodsIds, stage.rewardGoodsId];
      }
    }
  }

  const next: StarlightAtelierState = {
    ...base,
    starCoins: base.starCoins + coinsEarned,
    novaCheerPoints: base.novaCheerPoints + cheerEarned,
    clearedMusicStageIds: passed
      ? Array.from(new Set([...base.clearedMusicStageIds, stage.id]))
      : base.clearedMusicStageIds,
    ownedGoodsIds: nextOwnedGoodsIds,
    pinnedGoodsIds: nextPinnedGoodsIds,
    dailyConcertStagesCleared: passed
      ? base.dailyConcertStagesCleared + 1
      : base.dailyConcertStagesCleared,
    updatedAt: new Date().toISOString(),
  };
  saveStarlightState(accountId, next);
  return { state: next, passed, coinsEarned, cheerEarned, awardedGoodsId };
}
