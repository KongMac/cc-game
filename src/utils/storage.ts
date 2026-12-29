import { BASE_BUILDINGS, GEAR_CATALOG, LOOT_POOL, RANK_LADDER } from '../data/gameCatalog';
import { SECTORS } from '../data/sectors';
import { VOCAB_LIST } from '../data/vocab';
import type {
  DailyStudyLog,
  LootItem,
  LootRarity,
  MaterialType,
  PlayerState,
  SectorId,
  SkillDimension,
  VocabModality,
  VocabWord,
  WrongBounty,
} from '../types/game';
import {
  classifyVocabTransferMastery,
  getListeningAnalyticsSummary,
  getTransferMasterySummary,
} from './antiMemorizeEngine';

const STORAGE_PREFIX = 'delta_lexicon_save_v1_';
const SESSION_KEY = 'delta_lexicon_active_account_v1';

export interface PresetAccount {
  username: string;
  passcode: string;
  displayName: string;
  roleDesc: string;
  isDemo: boolean;
}

export const PRESET_ACCOUNTS: PresetAccount[] = [
  {
    username: 'test',
    passcode: '123456',
    displayName: 'TEST-DEMO（家长/测试演示号）',
    roleDesc: '预置第 5 天进度 · 耀星黄金 2★ · 含大红藏品、黑名单追缉与家长学情报表',
    isDemo: true,
  },
  {
    username: 'cc',
    passcode: '888888',
    displayName: 'ALPHA-08（开荒体验号）',
    roleDesc: '干净的第 1 天开荒存档 · 沧澜水坝起航，数据与测试号完全隔离',
    isDemo: false,
  },
];

export function getActiveAccountId(): string | null {
  try {
    return sessionStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function setActiveAccountId(accountId: string | null) {
  try {
    if (accountId) sessionStorage.setItem(SESSION_KEY, accountId);
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

export function getDateKeyOffset(daysAgo = 0): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function getTodayKey(): string {
  return getDateKeyOffset(0);
}

export function isTodayWeekend(): boolean {
  const day = new Date().getDay();
  return day === 0 || day === 6;
}

export function createEmptyDailyLog(date = getTodayKey()): DailyStudyLog {
  return {
    date,
    activeSeconds: 0,
    raidsCompleted: 0,
    vocabPracticed: 0,
    grammarAnswered: 0,
    writingCompleted: 0,
    isWeekend: isTodayWeekend(),
    phasesDone: {
      vocab: false,
      grammar: false,
      intel: false,
      writing: false,
    },
  };
}

export function createInitialPlayerState(callsign = 'ALPHA-08'): PlayerState {
  const today = getTodayKey();
  const sectorProgress = Object.fromEntries(
    SECTORS.map((s) => [s.id, { raidsCleared: 0, bestScore: 0, writingCleared: false }])
  ) as PlayerState['sectorProgress'];

  return {
    callsign,
    rankIndex: 0,
    rankStars: 1,
    xp: 0,
    havocCoins: 600,
    materials: {
      stone: 6,
      iron: 3,
      redstone: 2,
      lapis: 1,
      diamond: 0,
      netherite: 0,
    },
    baseGrid: [
      { tileIndex: 9, buildingId: 'watchtower', level: 1 },
      { tileIndex: 14, buildingId: 'armor_forge', level: 1 },
    ],
    unlockedGear: ['wp-basic', 'ar-basic', 'gd-basic'],
    equippedGear: {
      weapon: 'wp-basic',
      armor: 'ar-basic',
      gadget: 'gd-basic',
    },
    unlockedSkins: ['default'],
    equippedSkin: 'default',
    weaponLevels: { 'wp-basic': 1 },
    campaignStages: {},
    rangeBestScore: 0,
    missionHistory: [],
    mythicStash: {},
    vocabMastery: {},
    sectorProgress,
    wrongBounties: [],
    dimensionStats: {
      listening: { correct: 0, total: 0 },
      vocab: { correct: 0, total: 0 },
      grammar: { correct: 0, total: 0 },
      cloze: { correct: 0, total: 0 },
      reading: { correct: 0, total: 0 },
      writing: { correct: 0, total: 0 },
    },
    dailyLogs: {
      [today]: createEmptyDailyLog(today),
    },
    sprintStartDate: today,
    examTargetDays: 30,
    weekdayGoalMinutes: 60,
    weekendGoalMinutes: 120,
    soundEnabled: true,
    speechRate: 0.92,
    parentPin: '0000',
    aiSettings: {
      enabled: false,
      baseUrl: 'https://api.deepseek.com/v1',
      apiKey: '',
      model: 'deepseek-chat',
    },
    savedEssays: [],
  };
}

/** Pre-populated realistic Day-5 showcase profile for `test` account */
export function createDemoTestState(): PlayerState {
  const base = createInitialPlayerState('TEST-DEMO');
  const now = Date.now();
  const d0 = getDateKeyOffset(0);
  const d1 = getDateKeyOffset(1);
  const d2 = getDateKeyOffset(2);
  const d3 = getDateKeyOffset(3);
  const d4 = getDateKeyOffset(4);

  // Seed 14 multi-day mastered + 12 cross-modal verified + 10 shallow exposed words for Parent Dashboard transfer telemetry!
  const vocabMastery: PlayerState['vocabMastery'] = {};
  VOCAB_LIST.slice(0, 14).forEach((w) => {
    vocabMastery[w.id] = {
      wordId: w.id,
      recognitionHits: 3,
      recognitionMisses: 0,
      spellingHits: 2,
      spellingMisses: 0,
      level: 4,
      nextReviewAt: now + 72 * 3600 * 1000,
      lastPracticedAt: now - 3600 * 1000,
      modalitiesPassed: ['en2zh', 'zh2en', 'context_cloze'],
      distinctDaysPassed: [d2, d0],
      lastModality: 'context_cloze',
      isomorphicRetestPassed: 1,
    };
  });
  VOCAB_LIST.slice(14, 26).forEach((w) => {
    vocabMastery[w.id] = {
      wordId: w.id,
      recognitionHits: 2,
      recognitionMisses: 0,
      spellingHits: 1,
      spellingMisses: 0,
      level: 3,
      nextReviewAt: now + 36 * 3600 * 1000,
      lastPracticedAt: now - 3600 * 1000,
      modalitiesPassed: ['en2zh', 'zh2en'],
      distinctDaysPassed: [d0],
      lastModality: 'zh2en',
      isomorphicRetestPassed: 0,
    };
  });
  VOCAB_LIST.slice(26, 36).forEach((w) => {
    vocabMastery[w.id] = {
      wordId: w.id,
      recognitionHits: 2,
      recognitionMisses: 1,
      spellingHits: 0,
      spellingMisses: 1,
      level: 1,
      nextReviewAt: now - 600 * 1000,
      lastPracticedAt: now - 7200 * 1000,
      modalitiesPassed: ['en2zh'],
      distinctDaysPassed: [d1],
      lastModality: 'en2zh',
      isomorphicRetestPassed: 0,
    };
  });

  return {
    ...base,
    callsign: 'TEST-DEMO',
    rankIndex: 2, // 耀星黄金
    rankStars: 2,
    xp: 1840,
    havocCoins: 28600,
    materials: {
      stone: 28,
      iron: 22,
      redstone: 14,
      lapis: 11,
      diamond: 5,
      netherite: 2,
    },
    baseGrid: [
      { tileIndex: 8, buildingId: 'watchtower', level: 2 },
      { tileIndex: 9, buildingId: 'enchant_table', level: 2 },
      { tileIndex: 14, buildingId: 'armor_forge', level: 2 },
      { tileIndex: 15, buildingId: 'redstone_lab', level: 2 },
    ],
    unlockedGear: ['wp-basic', 'wp-mp5', 'wp-iron', 'ar-basic', 'ar-iron', 'gd-basic'],
    equippedGear: {
      weapon: 'wp-iron',
      armor: 'ar-iron',
      gadget: 'gd-basic',
    },
    unlockedSkins: ['default', 'silver'],
    equippedSkin: 'silver',
    weaponLevels: { 'wp-basic': 2, 'wp-iron': 2 },
    campaignStages: {
      'U1-S1': {
        cleared: true,
        bestAccuracy: 92,
        bestScore: 3420,
        bossDefeated: true,
        rewardClaimed: true,
        updatedAt: now - 86400 * 1000,
      },
      'U1-S2': {
        cleared: true,
        bestAccuracy: 88,
        bestScore: 3890,
        bossDefeated: true,
        rewardClaimed: false,
        updatedAt: now - 3600 * 1000,
      },
    },
    rangeBestScore: 2850,
    missionHistory: [
      {
        id: 'mh-demo-1',
        date: d1,
        sector: 'U1',
        stage: 1,
        mode: '先遣侦察 · 第1关',
        score: 3420,
        accuracy: 92,
        kills: 9,
        bossCleared: true,
        coins: 2680,
      },
      {
        id: 'mh-demo-2',
        date: d0,
        sector: 'U1',
        stage: 2,
        mode: '纵深突击 · 第2关',
        score: 3890,
        accuracy: 88,
        kills: 11,
        bossCleared: true,
        coins: 3120,
      },
    ],
    mythicStash: {
      'lt-l1': 1, // 量子词境方砖
      'lt-l2': 1, // 皇家金箔写作徽章
      'lt-m1': 1, // 赤星之心·红晶词核
    },
    vocabMastery,
    sectorProgress: {
      ...base.sectorProgress,
      G7: { raidsCleared: 3, bestScore: 86, writingCleared: true },
      U1: { raidsCleared: 2, bestScore: 82, writingCleared: true },
      U2: { raidsCleared: 1, bestScore: 76, writingCleared: false },
    },
    wrongBounties: [
      {
        id: 'demo-bty-1',
        sourceType: 'grammar',
        sector: 'U1',
        prompt: 'Did you buy ___ for your grandparents during your holiday in Yunnan?',
        correctAnswer: 'anything special',
        userAnswer: 'special anything',
        ruleOrTip: '疑问/否定句用 any-；形容词修饰不定代词必须“后置”！',
        options: ['special something', 'something special', 'special anything', 'anything special'],
        createdAt: now - 3600 * 1000,
        defeated: false,
        rewardCoins: 650,
      },
      {
        id: 'demo-bty-2',
        sourceType: 'grammar',
        sector: 'U2',
        prompt: '— Could I borrow your scissors to make a paper-cut?\n— Sure, you ___. Here you are.',
        correctAnswer: 'can',
        userAnswer: 'could',
        ruleOrTip: 'Could I / Could you...? 表礼貌请求 → 回答必用 can / can’t，不用 could！',
        options: ['could', 'can', 'must', 'should'],
        createdAt: now - 7200 * 1000,
        defeated: false,
        rewardCoins: 650,
      },
      {
        id: 'demo-bty-3',
        sourceType: 'vocab',
        sector: 'U1',
        prompt: '武器箱密钥校准：舒适的；使人舒服的 (The hotel room is clean and ___.)',
        correctAnswer: 'comfortable',
        userAnswer: 'comfertable',
        ruleOrTip: '词根 comfort（舒适）+ able → comfortable，副词 comfortably。',
        createdAt: now - 10800 * 1000,
        defeated: false,
        rewardCoins: 750,
      },
    ],
    dimensionStats: {
      listening: { correct: 15, total: 20 },
      vocab: { correct: 31, total: 40 },
      grammar: { correct: 19, total: 26 },
      cloze: { correct: 12, total: 18 },
      reading: { correct: 9, total: 12 },
      writing: { correct: 2, total: 2 },
    },
    sprintStartDate: d4,
    dailyLogs: {
      [d4]: {
        date: d4,
        activeSeconds: 3680,
        raidsCompleted: 2,
        vocabPracticed: 18,
        grammarAnswered: 10,
        writingCompleted: 1,
        isWeekend: false,
        phasesDone: { vocab: true, grammar: true, intel: true, writing: true },
      },
      [d3]: {
        date: d3,
        activeSeconds: 3740,
        raidsCompleted: 2,
        vocabPracticed: 16,
        grammarAnswered: 9,
        writingCompleted: 1,
        isWeekend: false,
        phasesDone: { vocab: true, grammar: true, intel: true, writing: true },
      },
      [d2]: {
        date: d2,
        activeSeconds: 3520,
        raidsCompleted: 1,
        vocabPracticed: 14,
        grammarAnswered: 8,
        writingCompleted: 0,
        isWeekend: false,
        phasesDone: { vocab: true, grammar: true, intel: true, writing: false },
      },
      [d1]: {
        date: d1,
        activeSeconds: 4120,
        raidsCompleted: 2,
        vocabPracticed: 20,
        grammarAnswered: 12,
        writingCompleted: 1,
        isWeekend: true,
        phasesDone: { vocab: true, grammar: true, intel: true, writing: true },
      },
      [d0]: {
        date: d0,
        activeSeconds: 1460,
        raidsCompleted: 1,
        vocabPracticed: 8,
        grammarAnswered: 5,
        writingCompleted: 0,
        isWeekend: isTodayWeekend(),
        phasesDone: { vocab: true, grammar: true, intel: true, writing: false },
      },
    },
    savedEssays: [
      {
        id: 'demo-es-1',
        sector: 'U1',
        title: '一次难忘的假期 (My Unforgettable Holiday)',
        text: 'During the last summer vacation, my family went somewhere special—an ancient town in Yunnan. On the first morning, we climbed the mountain and the amazing landscape took my breath away. Besides, we tasted steamed chicken soup and bought a silk scarf for Grandma. In short, it was a fantastic journey that reminded me of peaceful nature.',
        score: 13,
        createdAt: now - 86400 * 1000,
      },
    ],
  };
}

export function loadPlayerState(accountId: string): PlayerState {
  const key = `${STORAGE_PREFIX}${accountId.toLowerCase()}`;
  const isDemo = accountId.toLowerCase() === 'test';
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      return isDemo ? createDemoTestState() : createInitialPlayerState(accountId.toUpperCase());
    }
    const parsed = JSON.parse(raw) as Partial<PlayerState>;
    const base = isDemo ? createDemoTestState() : createInitialPlayerState(accountId.toUpperCase());
    return {
      ...base,
      ...parsed,
      materials: { ...base.materials, ...(parsed.materials || {}) },
      unlockedGear:
        Array.isArray(parsed.unlockedGear) && parsed.unlockedGear.length > 0
          ? Array.from(new Set(['wp-basic', 'ar-basic', 'gd-basic', ...parsed.unlockedGear]))
          : base.unlockedGear,
      equippedGear: { ...base.equippedGear, ...(parsed.equippedGear || {}) },
      unlockedSkins:
        Array.isArray(parsed.unlockedSkins) && parsed.unlockedSkins.length > 0
          ? parsed.unlockedSkins
          : base.unlockedSkins,
      equippedSkin: parsed.equippedSkin || base.equippedSkin,
      weaponLevels: { ...base.weaponLevels, ...(parsed.weaponLevels || {}) },
      campaignStages: { ...base.campaignStages, ...(parsed.campaignStages || {}) },
      rangeBestScore: typeof parsed.rangeBestScore === 'number' ? parsed.rangeBestScore : base.rangeBestScore,
      missionHistory: Array.isArray(parsed.missionHistory) ? parsed.missionHistory : base.missionHistory,
      mythicStash: { ...base.mythicStash, ...(parsed.mythicStash || {}) },
      vocabMastery: { ...base.vocabMastery, ...(parsed.vocabMastery || {}) },
      sectorProgress: { ...base.sectorProgress, ...(parsed.sectorProgress || {}) },
      wrongBounties: Array.isArray(parsed.wrongBounties)
        ? parsed.wrongBounties.map((b) =>
            b && typeof b.rewardCoins === 'number'
              ? { ...b, rewardCoins: Math.min(Math.max(0, b.rewardCoins), 800) }
              : b
          )
        : base.wrongBounties,
      dimensionStats: { ...base.dimensionStats, ...(parsed.dimensionStats || {}) },
      dailyLogs: { ...base.dailyLogs, ...(parsed.dailyLogs || {}) },
      aiSettings: { ...base.aiSettings, ...(parsed.aiSettings || {}) },
      savedEssays: Array.isArray(parsed.savedEssays) ? parsed.savedEssays : base.savedEssays,
    };
  } catch {
    return isDemo ? createDemoTestState() : createInitialPlayerState(accountId.toUpperCase());
  }
}

export function savePlayerState(accountId: string, state: PlayerState) {
  try {
    const key = `${STORAGE_PREFIX}${accountId.toLowerCase()}`;
    localStorage.setItem(key, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

/** Calculate combined combat stats from Voxel Base buildings + Equipped Crafted Gear */
export function computeOperatorStats(state: PlayerState) {
  let maxHp = 100;
  let scannerCharges = 2;
  let lootLuck = 0;
  let coinBonusPct = 0;
  let safeBoxSlots = 1;
  let xpBonusPct = 0;

  for (const placed of state.baseGrid) {
    if (placed.buildingId === 'watchtower') coinBonusPct += placed.level * 8;
    if (placed.buildingId === 'enchant_table') lootLuck += placed.level * 10;
    if (placed.buildingId === 'redstone_lab') scannerCharges += Math.ceil(placed.level / 2);
    if (placed.buildingId === 'armor_forge') maxHp += placed.level * 15;
    if (placed.buildingId === 'helipad') safeBoxSlots += placed.level >= 3 ? 2 : 1;
    if (placed.buildingId === 'monument') xpBonusPct += placed.level * 12;
  }

  const equippedIds = Object.values(state.equippedGear);
  for (const gid of equippedIds) {
    const g = GEAR_CATALOG.find((item) => item.id === gid);
    if (!g) continue;
    maxHp += g.hpBonus;
    scannerCharges += g.scannerBonus;
    lootLuck += g.lootLuckBonus;
    coinBonusPct += g.coinBonusPct;
    safeBoxSlots += g.safeBoxBonus;
  }

  return { maxHp, scannerCharges, lootLuck, coinBonusPct, safeBoxSlots, xpBonusPct };
}

export function getSprintDay(state: PlayerState): number {
  const start = new Date(state.sprintStartDate + 'T00:00:00');
  const now = new Date(getTodayKey() + 'T00:00:00');
  const diffDays = Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(1, Math.min(30, diffDays + 1));
}

export function getDaysLeftToExam(state: PlayerState): number {
  const day = getSprintDay(state);
  return Math.max(0, state.examTargetDays - day + 1);
}

export function updateVocabMastery(
  state: PlayerState,
  wordId: string,
  mode: 'recognition' | 'spelling',
  correct: boolean,
  meta?: {
    modality?: VocabModality;
    isIsomorphicRetest?: boolean;
  }
): PlayerState {
  const prev = state.vocabMastery[wordId] || {
    wordId,
    recognitionHits: 0,
    recognitionMisses: 0,
    spellingHits: 0,
    spellingMisses: 0,
    level: 0,
    nextReviewAt: 0,
    lastPracticedAt: 0,
  };

  const now = Date.now();
  const today = getTodayKey();
  const resolvedModality: VocabModality =
    meta?.modality || (mode === 'spelling' ? 'zh2en' : 'en2zh');

  const existingModalities = new Set<VocabModality>(prev.modalitiesPassed || []);
  // Preserve legacy mastery evidence on pre-v18 saves before adding the new pass
  if (existingModalities.size === 0) {
    if (prev.recognitionHits > 0) existingModalities.add('en2zh');
    if (prev.spellingHits > 0) existingModalities.add('zh2en');
  }

  const existingDays = new Set<string>(prev.distinctDaysPassed || []);

  const next = {
    ...prev,
    lastPracticedAt: now,
    lastModality: resolvedModality,
    modalitiesPassed: Array.from(existingModalities),
    distinctDaysPassed: Array.from(existingDays),
    isomorphicRetestPassed: prev.isomorphicRetestPassed || 0,
  };

  if (mode === 'recognition') {
    if (correct) next.recognitionHits += 1;
    else next.recognitionMisses += 1;
  } else {
    if (correct) next.spellingHits += 1;
    else next.spellingMisses += 1;
  }

  if (correct) {
    existingModalities.add(resolvedModality);
    existingDays.add(today);
    next.modalitiesPassed = Array.from(existingModalities);
    next.distinctDaysPassed = Array.from(existingDays);
    if (meta?.isIsomorphicRetest) {
      next.isomorphicRetestPassed += 1;
    }

    // Anti-1-Hit Inflation Rule:
    // - Single modality / first exposure caps level at 1 (cannot claim true mastery on 1 lucky click!)
    // - >= 2 distinct modalities unlocks transfer-verified levels (up to 3, or 4 on spelling/isomorphic recovery)
    // - >= 3 distinct modalities OR >= 2 modalities across >= 2 separate days unlocks full mastery level 5
    const transferTier = classifyVocabTransferMastery(next);
    if (transferTier === 'mastered') {
      next.level = Math.min(5, Math.max(prev.level + 1, 4));
    } else if (transferTier === 'transfer_verified') {
      const cap = mode === 'spelling' || meta?.isIsomorphicRetest ? 4 : 3;
      next.level = Math.min(cap, Math.max(prev.level + 1, 2));
    } else {
      next.level = Math.min(1, Math.max(prev.level, 1));
    }
  } else {
    next.level = Math.max(0, prev.level - 1);
  }

  const intervalsHours = [0.25, 4, 12, 36, 72, 168];
  next.nextReviewAt = now + intervalsHours[next.level] * 3600 * 1000;

  return {
    ...state,
    vocabMastery: {
      ...state.vocabMastery,
      [wordId]: next,
    },
  };
}

export function pickSmartVocab(
  state: PlayerState,
  sector: SectorId | 'ALL',
  count: number
): VocabWord[] {
  const pool = sector === 'ALL' ? VOCAB_LIST : VOCAB_LIST.filter((w) => w.sector === sector);
  const now = Date.now();

  const scored = pool.map((w) => {
    const rec = state.vocabMastery[w.id];
    let priority = 50 + Math.random() * 15;
    if (!rec) {
      priority += 30;
    } else {
      const tier = classifyVocabTransferMastery(rec);
      if (tier === 'exposed') priority += 42;
      if (rec.spellingHits === 0) priority += 32;
      if (rec.spellingMisses + rec.recognitionMisses > rec.spellingHits + rec.recognitionHits) {
        priority += 50;
      }
      if (rec.nextReviewAt <= now) priority += 35;
      priority -= rec.level * 12;
    }
    return { w, priority };
  });

  scored.sort((a, b) => b.priority - a.priority);
  return scored.slice(0, count).map((x) => x.w);
}

export function rollExtractionLoot(
  combo: number,
  lootLuck: number,
  isBoss = false,
  overdrive = false
): LootItem {
  const roll =
    Math.random() * 100 + combo * 4.5 + lootLuck * 0.65 + (isBoss ? 28 : 0) + (overdrive ? 22 : 0);

  let targetRarity: LootRarity = 'common';
  if (roll >= 122) targetRarity = 'mythic';
  else if (roll >= 98) targetRarity = 'legendary';
  else if (roll >= 76) targetRarity = 'epic';
  else if (roll >= 52) targetRarity = 'rare';
  else if (roll >= 28) targetRarity = 'uncommon';

  const candidates = LOOT_POOL.filter((item) => item.rarity === targetRarity);
  return candidates[Math.floor(Math.random() * candidates.length)] || LOOT_POOL[0];
}

export function rollExtractedMaterials(
  scorePct: number,
  isBossCleared: boolean
): Partial<Record<MaterialType, number>> {
  return {
    stone: 3 + Math.floor(Math.random() * 4),
    iron: 2 + Math.floor(Math.random() * 3),
    redstone: scorePct >= 60 ? 1 + Math.floor(Math.random() * 3) : 1,
    lapis: scorePct >= 70 ? 1 + Math.floor(Math.random() * 2) : 0,
    diamond: scorePct >= 80 || isBossCleared ? 1 + (scorePct >= 95 ? 1 : 0) : 0,
    netherite: isBossCleared && scorePct >= 85 ? 1 : 0,
  };
}

export function addRankStars(state: PlayerState, starsDelta: number): PlayerState {
  let rankIndex = state.rankIndex;
  let rankStars = state.rankStars + starsDelta;

  while (rankIndex < RANK_LADDER.length - 1 && rankStars >= RANK_LADDER[rankIndex].starsRequired) {
    rankStars -= RANK_LADDER[rankIndex].starsRequired;
    rankIndex += 1;
  }
  if (rankStars < 0) rankStars = 0;

  return { ...state, rankIndex, rankStars };
}

export function recordWrongBounty(
  state: PlayerState,
  bounty: Omit<WrongBounty, 'id' | 'createdAt' | 'defeated'>
): PlayerState {
  const existing = state.wrongBounties.find(
    (b) => !b.defeated && b.prompt === bounty.prompt && b.correctAnswer === bounty.correctAnswer
  );
  if (existing) return state;

  const newEntry: WrongBounty = {
    ...bounty,
    id: `bty-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: Date.now(),
    defeated: false,
  };
  return {
    ...state,
    wrongBounties: [newEntry, ...state.wrongBounties].slice(0, 80),
  };
}

export function recordDimensionHit(
  state: PlayerState,
  dim: SkillDimension,
  correct: boolean
): PlayerState {
  const prev = state.dimensionStats[dim];
  return {
    ...state,
    dimensionStats: {
      ...state.dimensionStats,
      [dim]: {
        correct: prev.correct + (correct ? 1 : 0),
        total: prev.total + 1,
      },
    },
  };
}

export function computeVocabTransferBreakdown(state: PlayerState): {
  exposedCount: number;
  transferVerifiedCount: number;
  trueMasteredCount: number;
  totalPracticed: number;
} {
  let exposedCount = 0;
  let transferVerifiedCount = 0;
  let trueMasteredCount = 0;
  for (const rec of Object.values(state.vocabMastery || {})) {
    const tier = classifyVocabTransferMastery(rec);
    if (tier === 'exposed') exposedCount += 1;
    else if (tier === 'transfer_verified') transferVerifiedCount += 1;
    else if (tier === 'mastered') trueMasteredCount += 1;
  }
  return {
    exposedCount,
    transferVerifiedCount,
    trueMasteredCount,
    totalPracticed: exposedCount + transferVerifiedCount + trueMasteredCount,
  };
}

export function estimateExamScore(state: PlayerState): {
  projected: number;
  dims: Record<SkillDimension, number>;
  spelledCount: number;
  recognizedCount: number;
  exposedCount: number;
  transferVerifiedCount: number;
  trueMasteredCount: number;
} {
  const spelledCount = Object.values(state.vocabMastery).filter((m) => m.spellingHits > 0).length;
  const recognizedCount = Object.values(state.vocabMastery).filter(
    (m) => m.recognitionHits > 0 || m.spellingHits > 0
  ).length;
  const transfer = computeVocabTransferBreakdown(state);
  const verifiedVocabCount = transfer.transferVerifiedCount + transfer.trueMasteredCount;

  const calcDim = (dim: SkillDimension, fallback: number) => {
    const s = state.dimensionStats[dim] || { correct: 0, total: 0 };
    if (s.total === 0) return fallback;
    const weight = Math.min(1, s.total / 12);
    const acc = (s.correct / s.total) * 100;
    return Math.round(fallback * (1 - weight) + acc * weight);
  };

  const dims: Record<SkillDimension, number> = {
    listening: calcDim('listening', 50),
    vocab: Math.min(
      100,
      calcDim('vocab', 52) + Math.min(10, Math.floor(Math.max(spelledCount, verifiedVocabCount) / 15))
    ),
    grammar: calcDim('grammar', 48),
    cloze: calcDim('cloze', 46),
    reading: calcDim('reading', 50),
    writing:
      state.savedEssays.length > 0
        ? Math.round(
            (state.savedEssays.reduce((acc, e) => acc + e.score, 0) /
              state.savedEssays.length /
              15) *
              100
          )
        : 48,
  };

  // Authentic Beijing Haidian Grade 8 Final 100-pt weighting:
  // Listening 25% + Vocab/Grammar/Passage-Fill 20% + Cloze 12% + Reading(Match+ABCD+Task) 28% + Writing 15%
  const projected = Math.round(
    dims.listening * 0.25 +
      dims.vocab * 0.1 +
      dims.grammar * 0.1 +
      dims.cloze * 0.12 +
      dims.reading * 0.28 +
      dims.writing * 0.15
  );

  return {
    projected,
    dims,
    spelledCount,
    recognizedCount,
    exposedCount: transfer.exposedCount,
    transferVerifiedCount: transfer.transferVerifiedCount,
    trueMasteredCount: transfer.trueMasteredCount,
  };
}

export function generateParentReportMarkdown(state: PlayerState, accountId?: string): string {
  const today = getTodayKey();
  const est = estimateExamScore(state);
  const resolvedAcc = accountId || getActiveAccountId() || 'default';
  const transferSummary = getTransferMasterySummary(resolvedAcc, state.vocabMastery);
  const listeningSummary = getListeningAnalyticsSummary(resolvedAcc);
  const rank = RANK_LADDER[state.rankIndex];
  const activeBounties = state.wrongBounties.filter((b) => !b.defeated);
  const totalMinutes = Math.round(
    Object.values(state.dailyLogs).reduce((acc, l) => acc + l.activeSeconds, 0) / 60
  );

  const weakWords = VOCAB_LIST.filter((w) => {
    const rec = state.vocabMastery[w.id];
    return rec && (rec.spellingMisses > 0 || (rec.recognitionHits > 0 && rec.spellingHits === 0));
  }).slice(0, 25);

  const listeningLine =
    listeningSummary.totalAttempts > 0
      ? `- **听力精听热力图**：总命中率 **${listeningSummary.overallAccuracyPct}%**（首遍 **${listeningSummary.firstPlayAccuracyPct}%** vs 二遍 **${listeningSummary.secondPlayAccuracyPct}%**）｜1.15× 快读通关 **${listeningSummary.fastSpeedClearedCount}** 题｜信号词抓捕 **${listeningSummary.signalCatcherClearedCount}** 题${listeningSummary.weakestType ? `｜最薄弱题型：**${listeningSummary.weakestType.label} (${listeningSummary.weakestType.accuracyPct}%)**` : ''}`
      : `- **听力精听热力图**：尚未产生听力作答记录（建议今日开启声呐精听 4 步工坊）。`;

  const lines: string[] = [
    `# 《苍穹行动 · 战术词域》海淀初二期末学习战报 (${today})`,
    '',
    `- **特战代号**：${state.callsign} | **当前段位**：${rank.name} (${state.rankStars}★)`,
    `- **累计真实专注时长**：${totalMinutes} 分钟`,
    `- **海淀初二上期末预估分（满分100）**：**${est.projected} / 100**（听力理解 ${est.dims.listening}%[25分] · 词汇 ${est.dims.vocab}% · 语法/短文填空 ${est.dims.grammar}% · 完形 ${est.dims.cloze}% · 阅读/匹配/阅读表达 ${est.dims.reading}% · 写作 ${est.dims.writing}%）`,
    `- **单词真掌握度（防背题迁移漏斗）**：仅初见 ${est.exposedCount} 词 / 跨题型验证 ${est.transferVerifiedCount} 词 / **跨日真掌握 ${est.trueMasteredCount} 词**（实拼过关 ${est.spelledCount}/${VOCAB_LIST.length} 词）`,
    `- **语法识别 vs 产出实操**：四选一识别率 **${transferSummary.grammarRecognitionPct}%**（${transferSummary.grammarRecognitionAttempts} 次）｜拼句/病句手术实操率 **${transferSummary.grammarProductionPct}%**（${transferSummary.grammarProductionAttempts} 次）｜王牌句型本已收录 **${transferSummary.notebookSentenceCount}** 句`,
    listeningLine,
    '',
    '## 一、高危错题复盘清单（待家长抽查）',
    activeBounties.length === 0
      ? '- 当前错题悬赏榜已全部清零，状态极佳！'
      : activeBounties
          .slice(0, 20)
          .map(
            (b, i) =>
              `${i + 1}. **[${b.sector} · ${b.sourceType.toUpperCase()}]** ${b.prompt}\n   - 正确答案：**${b.correctAnswer}**（原错选：${b.userAnswer}）\n   - 提分口诀：${b.ruleOrTip}`
          )
          .join('\n'),
    '',
    '## 二、易错/只认不会拼高频单词默写纸条',
    weakWords.length === 0
      ? '- 暂无薄弱拼写词，可继续推进密钥拼写校准！'
      : weakWords
          .map((w, i) => `${i + 1}. **${w.word}** ${w.ipa} (${w.pos}) ${w.zh} — *${w.tip}*`)
          .join('\n'),
    '',
    '## 三、近期实战作文记录',
    state.savedEssays.length === 0
      ? '- 尚未提交实战作文。'
      : state.savedEssays
          .slice(0, 5)
          .map((e) => `- **${e.title}** (${e.sector})：预估 **${e.score}/15 分**`)
          .join('\n'),
  ];

  return lines.join('\n');
}

export function getBuildingUpgradeCost(buildingId: string, nextLevel: number) {
  const def = BASE_BUILDINGS.find((b) => b.id === buildingId);
  if (!def) return { materials: {} as Partial<Record<MaterialType, number>>, coins: 99999 };
  const mult = Math.pow(1.45, nextLevel - 1);
  const materials: Partial<Record<MaterialType, number>> = {};
  (Object.keys(def.baseCost) as MaterialType[]).forEach((k) => {
    const baseVal = def.baseCost[k] || 0;
    if (baseVal > 0) materials[k] = Math.ceil(baseVal * mult);
  });
  return {
    materials,
    coins: Math.round((def.coinCost * mult) / 100) * 100,
  };
}
