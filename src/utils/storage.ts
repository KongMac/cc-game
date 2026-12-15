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
  VocabWord,
  WrongBounty,
} from '../types/game';

const STORAGE_KEY = 'delta_lexicon_save_v1';

export function getTodayKey(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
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

export function createInitialPlayerState(): PlayerState {
  const today = getTodayKey();
  const sectorProgress = Object.fromEntries(
    SECTORS.map((s) => [s.id, { raidsCleared: 0, bestScore: 0, writingCleared: false }])
  ) as PlayerState['sectorProgress'];

  return {
    callsign: 'ALPHA-08',
    rankIndex: 0,
    rankStars: 1,
    xp: 0,
    havocCoins: 6800,
    materials: {
      stone: 14,
      iron: 8,
      redstone: 5,
      lapis: 4,
      diamond: 1,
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
    mythicStash: {},
    vocabMastery: {},
    sectorProgress,
    wrongBounties: [],
    dimensionStats: {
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

export function loadPlayerState(): PlayerState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialPlayerState();
    const parsed = JSON.parse(raw) as Partial<PlayerState>;
    const base = createInitialPlayerState();
    return {
      ...base,
      ...parsed,
      materials: { ...base.materials, ...(parsed.materials || {}) },
      equippedGear: { ...base.equippedGear, ...(parsed.equippedGear || {}) },
      sectorProgress: { ...base.sectorProgress, ...(parsed.sectorProgress || {}) },
      dimensionStats: { ...base.dimensionStats, ...(parsed.dimensionStats || {}) },
      aiSettings: { ...base.aiSettings, ...(parsed.aiSettings || {}) },
    };
  } catch {
    return createInitialPlayerState();
  }
}

export function savePlayerState(state: PlayerState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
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

/** Compute current Sprint Day (1..30) */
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

/** Update SRS mastery record separating Recognition vs Spelling Production */
export function updateVocabMastery(
  state: PlayerState,
  wordId: string,
  mode: 'recognition' | 'spelling',
  correct: boolean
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
  const next = { ...prev, lastPracticedAt: now };

  if (mode === 'recognition') {
    if (correct) next.recognitionHits += 1;
    else next.recognitionMisses += 1;
  } else {
    if (correct) next.spellingHits += 1;
    else next.spellingMisses += 1;
  }

  // True mastery requires spelling! Recognition alone caps at level 2.
  if (correct) {
    if (mode === 'recognition') {
      next.level = Math.min(2, Math.max(next.level, prev.level + 1));
    } else {
      next.level = Math.min(5, prev.level + 1);
    }
  } else {
    next.level = Math.max(0, prev.level - 1);
  }

  // Spaced repetition intervals (in hours): 0.25h, 4h, 12h, 36h, 72h, 168h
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

/** Pick prioritized words for SRS drills (overdue / unspelled / weak first!) */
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
      priority += 30; // Unseen
    } else {
      if (rec.spellingHits === 0) priority += 40; // Never truly spelled!
      if (rec.spellingMisses + rec.recognitionMisses > rec.spellingHits + rec.recognitionHits) {
        priority += 50; // Weak word
      }
      if (rec.nextReviewAt <= now) priority += 35; // SRS due
      priority -= rec.level * 12;
    }
    return { w, priority };
  });

  scored.sort((a, b) => b.priority - a.priority);
  return scored.slice(0, count).map((x) => x.w);
}

/** Roll Delta Force rarity loot influenced by combo, luck, and boss tier */
export function rollExtractionLoot(
  combo: number,
  lootLuck: number,
  isBoss = false,
  overdrive = false
): LootItem {
  const roll = Math.random() * 100 + combo * 4.5 + lootLuck * 0.65 + (isBoss ? 28 : 0) + (overdrive ? 22 : 0);

  let targetRarity: LootRarity = 'common';
  if (roll >= 122) targetRarity = 'mythic';
  else if (roll >= 98) targetRarity = 'legendary';
  else if (roll >= 76) targetRarity = 'epic';
  else if (roll >= 52) targetRarity = 'rare';
  else if (roll >= 28) targetRarity = 'uncommon';

  const candidates = LOOT_POOL.filter((item) => item.rarity === targetRarity);
  return candidates[Math.floor(Math.random() * candidates.length)] || LOOT_POOL[0];
}

/** Roll Minecraft building materials dropped on successful extraction */
export function rollExtractedMaterials(scorePct: number, isBossCleared: boolean): Partial<Record<MaterialType, number>> {
  const reward: Partial<Record<MaterialType, number>> = {
    stone: 3 + Math.floor(Math.random() * 4),
    iron: 2 + Math.floor(Math.random() * 3),
    redstone: scorePct >= 60 ? 1 + Math.floor(Math.random() * 3) : 1,
    lapis: scorePct >= 70 ? 1 + Math.floor(Math.random() * 2) : 0,
    diamond: scorePct >= 80 || isBossCleared ? 1 + (scorePct >= 95 ? 1 : 0) : 0,
    netherite: isBossCleared && scorePct >= 85 ? 1 : 0,
  };
  return reward;
}

/** Award Rank Stars and auto-promote along Honor of Kings ladder */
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

/** Record a wrong question into Bounty Revenge Board (deduplicated by prompt) */
export function recordWrongBounty(state: PlayerState, bounty: Omit<WrongBounty, 'id' | 'createdAt' | 'defeated'>): PlayerState {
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

/** Record dimension accuracy telemetry */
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

/** Estimate current 100-point Beijing Grade 8 Final Exam score from real telemetry */
export function estimateExamScore(state: PlayerState): {
  projected: number;
  dims: Record<SkillDimension, number>;
  spelledCount: number;
  recognizedCount: number;
} {
  const spelledCount = Object.values(state.vocabMastery).filter((m) => m.spellingHits > 0).length;
  const recognizedCount = Object.values(state.vocabMastery).filter(
    (m) => m.recognitionHits > 0 || m.spellingHits > 0
  ).length;

  const calcDim = (dim: SkillDimension, fallback: number) => {
    const s = state.dimensionStats[dim];
    if (s.total === 0) return fallback;
    // Blend prior 50 baseline with observed accuracy as samples grow
    const weight = Math.min(1, s.total / 12);
    const acc = (s.correct / s.total) * 100;
    return Math.round(fallback * (1 - weight) + acc * weight);
  };

  const dims: Record<SkillDimension, number> = {
    vocab: Math.min(100, calcDim('vocab', 52) + Math.min(10, Math.floor(spelledCount / 15))),
    grammar: calcDim('grammar', 48),
    cloze: calcDim('cloze', 46),
    reading: calcDim('reading', 50),
    writing:
      state.savedEssays.length > 0
        ? Math.round(
            (state.savedEssays.reduce((acc, e) => acc + e.score, 0) / state.savedEssays.length / 15) *
              100
          )
        : 48,
  };

  // Beijing Grade 8 100-point exam weighting: Vocab/Listening 20%, Grammar 15%, Cloze 15%, Reading 35%, Writing 15%
  const projected = Math.round(
    dims.vocab * 0.2 + dims.grammar * 0.15 + dims.cloze * 0.15 + dims.reading * 0.35 + dims.writing * 0.15
  );

  return { projected, dims, spelledCount, recognizedCount };
}

/** Generate printable Markdown study report for Parent Commander */
export function generateParentReportMarkdown(state: PlayerState): string {
  const today = getTodayKey();
  const est = estimateExamScore(state);
  const rank = RANK_LADDER[state.rankIndex];
  const activeBounties = state.wrongBounties.filter((b) => !b.defeated);
  const totalMinutes = Math.round(
    Object.values(state.dailyLogs).reduce((acc, l) => acc + l.activeSeconds, 0) / 60
  );

  const weakWords = VOCAB_LIST.filter((w) => {
    const rec = state.vocabMastery[w.id];
    return rec && (rec.spellingMisses > 0 || (rec.recognitionHits > 0 && rec.spellingHits === 0));
  }).slice(0, 25);

  const lines: string[] = [
    `# 《三角洲：词境突围》学习战报与早背晚默纸条 (${today})`,
    '',
    `- **特战代号**：${state.callsign} | **当前段位**：${rank.name} (${state.rankStars}★)`,
    `- **累计真实专注时长**：${totalMinutes} 分钟`,
    `- **预估百分制期末成绩**：**${est.projected} / 100**（词汇 ${est.dims.vocab}% · 语法 ${est.dims.grammar}% · 完形 ${est.dims.cloze}% · 阅读 ${est.dims.reading}% · 写作 ${est.dims.writing}%）`,
    `- **单词真掌握度**：已认读 ${est.recognizedCount} 词 / **已实拼过关 ${est.spelledCount} 词**（目标：2025新版八上+初一核心 ${VOCAB_LIST.length} 词）`,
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
      ? '- 暂无薄弱拼写词，可进入「词汇军械库」继续开启拼写锻造！'
      : weakWords
          .map((w, i) => `${i + 1}. **${w.word}** ${w.ipa} (${w.pos}) ${w.zh} — *${w.tip}*`)
          .join('\n'),
    '',
    '## 三、近期实战作文记录',
    state.savedEssays.length === 0
      ? '- 尚未提交实战作文，建议完成本单元「写作工坊」。'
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
