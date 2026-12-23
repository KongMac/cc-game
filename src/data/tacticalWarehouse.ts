// ============================================================================
// TACTICAL WAREHOUSE ENGINE (GADGETS · UPGRADABLE SKILLS · SCARCITY CHESTS)
// - Per-account persistence (`apex_warehouse_v1_<accountId>`)
// - 6 Gadgets (max 3 equipped) · 6 Upgradable Lv.1–5 Skills (max 3 equipped)
//   · 4 Scarcity Chest Tiers (bronze / silver / gold / crimson_mythic)
// - Tightened scarcity drop economy feeding mission Key Shards (`密匙碎片`)
//   and rare full Starlight Keys (`星穹密匙`) into `tacticalGachaCards.ts`.
// - WeChat MP learning mode uses 100% deterministic chest reward manifests.
// - Zero system emojis · Zero child exam jargon · Zero third-party IP.
// ============================================================================

import { isWeChatMpLearningMode } from '../utils/mpCompliance';
import { grantGachaKeys, grantMissionKeyShards } from './tacticalGachaCards';

export type WarehouseRarity = 'common' | 'rare' | 'epic' | 'legendary';

export type WarehouseChestTier =
  | 'bronze_supply'
  | 'silver_elite'
  | 'gold_vault'
  | 'crimson_mythic';

export interface WarehouseGadgetSpec {
  id: string;
  name: string;
  mpName: string;
  rarity: WarehouseRarity;
  description: string;
  mpDescription: string;
  cooldownSec: number;
  maxStack: number;
  obtainHint: string;
}

export interface WarehouseSkillSpec {
  id: string;
  name: string;
  mpName: string;
  rarity: WarehouseRarity;
  maxLevel: number;
  unlockedByDefault?: boolean;
  description: string;
  mpDescription: string;
  unlockMilestoneLabel: string;
  levelBonusSummary: [string, string, string, string, string];
  costMultiplier: number;
}

export interface WarehouseChestSpec {
  tier: WarehouseChestTier;
  name: string;
  mpName: string;
  rarity: WarehouseRarity;
  accentHex: string;
  obtainRule: string;
  mpObtainRule: string;
  contentsSummary: string;
  mpContentsSummary: string;
}

export interface WarehouseSkillProgress {
  unlocked: boolean;
  level: number; // 1..5
}

export interface WarehouseState {
  accountId: string;
  gadgets: Record<string, number>;
  equippedGadgetIds: string[];
  skills: Record<string, WarehouseSkillProgress>;
  equippedSkillIds: string[];
  skillCores: number;
  chests: Record<WarehouseChestTier, number>;
  totalChestsOpened: number;
  updatedAt: number;
}

export interface WarehouseGrantPayload {
  gadgets?: Partial<Record<string, number>>;
  chests?: Partial<Record<WarehouseChestTier, number>>;
  skillCores?: number;
  unlockSkillIds?: string[];
}

export interface WarehouseChestOpenResult {
  ok: boolean;
  reason?: string;
  tier: WarehouseChestTier;
  deterministic: boolean;
  coinsGained: number;
  gadgetsGained: Array<{ id: string; name: string; count: number }>;
  skillCoresGained: number;
  keyShardsGained: number;
  fullKeysGained: number;
  unlockedSkillId: string | null;
  rareBonusLabel: string | null;
  nextState: WarehouseState;
}

export interface WarehouseActionResult {
  ok: boolean;
  reason?: string;
  nextState: WarehouseState;
}

export interface WarehouseSkillUpgradeCost {
  cores: number;
  coins: number;
}

export interface WarehouseSkillUpgradeResult {
  ok: boolean;
  reason?: string;
  coinsSpent: number;
  coresSpent: number;
  newLevel: number;
  nextState: WarehouseState;
}

export interface WarehouseScarcityGuideItem {
  id: string;
  tierLabel: string;
  title: string;
  requirement: string;
  rewardSummary: string;
  accentHex: string;
}

export const WAREHOUSE_STORAGE_PREFIX = 'apex_warehouse_v1_';
export const WAREHOUSE_MAX_EQUIPPED_GADGETS = 3;
export const WAREHOUSE_MAX_EQUIPPED_SKILLS = 3;

export const WAREHOUSE_CHEST_ORDER: WarehouseChestTier[] = [
  'bronze_supply',
  'silver_elite',
  'gold_vault',
  'crimson_mythic',
];

export const WAREHOUSE_GADGETS: WarehouseGadgetSpec[] = [
  {
    id: 'wh_frag_pulse',
    name: '破片手雷 · 脉冲波',
    mpName: '星能脉冲波',
    rarity: 'common',
    description: '高爆破片与冲击波联动，瞬间削减成群拦截目标护盾。',
    mpDescription: '释放高频蓝晶星能冲击波，一次净化多个词阵节点。',
    cooldownSec: 10,
    maxStack: 12,
    obtainHint: '常规补给箱 / 靶场闯关掉落',
  },
  {
    id: 'wh_smoke_veil',
    name: '战术烟雾弹 · 星雾盾',
    mpName: '星雾护盾发生器',
    rarity: 'common',
    description: '展开立体星雾屏障，稳步护航开箱与高危撤离节奏。',
    mpDescription: '展开柔和星雾屏障，提升容错并保护连击护盾值。',
    cooldownSec: 12,
    maxStack: 12,
    obtainHint: '常规补给箱 / 三步补给掉落',
  },
  {
    id: 'wh_recon_drone',
    name: '侦察无人机 · 声呐波',
    mpName: '声呐侦测波',
    rarity: 'rare',
    description: '高空声呐扫描全场，提前标亮弱点与核心语境线索。',
    mpDescription: '释放声呐共振波，高亮锁定句子关键线索与词义提示。',
    cooldownSec: 14,
    maxStack: 10,
    obtainHint: '银色精锐箱 / 听力特训达标',
  },
  {
    id: 'wh_med_stim',
    name: '战地医疗针 · 充能针',
    mpName: '护盾能量充能针',
    rarity: 'rare',
    description: '紧急恢复护盾与行动耐力，稳住高难度连战心流。',
    mpDescription: '快速补充星盾能量值，保障长轮次专注学习节奏。',
    cooldownSec: 15,
    maxStack: 10,
    obtainHint: '银色精锐箱 / 连续 3 日行动',
  },
  {
    id: 'wh_emp_core',
    name: 'EMP 电磁脉冲核',
    mpName: '高频净扰脉冲核',
    rarity: 'epic',
    description: '瞬破精英首领双层装甲护盾，压制重装载具干扰。',
    mpDescription: '一次性解除高阶干扰锁，为冲刺突破开辟安全通道。',
    cooldownSec: 18,
    maxStack: 8,
    obtainHint: '金色秘境箱 / 100 分整单元战役达标',
  },
  {
    id: 'wh_star_crystal',
    name: '高能星晶核',
    mpName: '高能星晶增幅核',
    rarity: 'legendary',
    description: '极稀缺星穹能量核心，激活单局全维战功与星盾币双倍增幅。',
    mpDescription: '稀缺星穹增幅晶核，显著提升整轮词汇与句法战功加成。',
    cooldownSec: 22,
    maxStack: 5,
    obtainHint: '金色秘境箱极低概率 / 赤金典藏箱必出',
  },
];

export const WAREHOUSE_SKILLS: WarehouseSkillSpec[] = [
  {
    id: 'sk_bullet_time',
    name: '子弹时间 · 缓时力场',
    mpName: '星能缓时力场',
    rarity: 'common',
    maxLevel: 5,
    unlockedByDefault: true,
    description: '短暂减缓限时冲刺节拍，争取黄金审题与锁定窗口。',
    mpDescription: '短暂放缓词阵流转节奏，从容看清句意与核心词形。',
    unlockMilestoneLabel: '新兵入列初始激活',
    levelBonusSummary: [
      'Lv.1 缓时窗口 +2.0 秒',
      'Lv.2 缓时窗口 +2.8 秒',
      'Lv.3 缓时窗口 +3.6 秒',
      'Lv.4 缓时窗口 +4.5 秒',
      'Lv.5 满级缓时 +5.5 秒 · 冷却 -15%',
    ],
    costMultiplier: 1.0,
  },
  {
    id: 'sk_weakpoint_scan',
    name: '弱点洞察 · 语境透视',
    mpName: '核心线索洞察',
    rarity: 'rare',
    maxLevel: 5,
    description: '高亮揭示关键词与逻辑转折点，精准锁定唯一正解。',
    mpDescription: '高亮提示句子时态信号词与逻辑转折线索，提升辨析准度。',
    unlockMilestoneLabel: '开启银色精锐箱或累计通关 6 阶语法构装解锁',
    levelBonusSummary: [
      'Lv.1 每局透视线索 +1 次',
      'Lv.2 每局透视线索 +2 次',
      'Lv.3 每局透视 +2 次 · 词性高亮',
      'Lv.4 每局透视 +3 次 · 公式速览',
      'Lv.5 满级全景洞察 +4 次',
    ],
    costMultiplier: 1.15,
  },
  {
    id: 'sk_rapid_charge',
    name: '极速充能 · 连击回能',
    mpName: '星能极速充能',
    rarity: 'rare',
    maxLevel: 5,
    description: '连续精准命中加速战备能量恢复，并提升行动赏金收益。',
    mpDescription: '连对 3 题自动回复护盾能量，并提升每轮成长星盾币收益。',
    unlockMilestoneLabel: '开启银色精锐箱或连续 3 日完成今日行动解锁',
    levelBonusSummary: [
      'Lv.1 连击赏金 +6%',
      'Lv.2 连击赏金 +10%',
      'Lv.3 连击赏金 +14% · 能量回充',
      'Lv.4 连击赏金 +18% · 双倍连击条',
      'Lv.5 满级极速超频 · 赏金 +24%',
    ],
    costMultiplier: 1.15,
  },
  {
    id: 'sk_shield_overload',
    name: '护盾过载 · 容错壁垒',
    mpName: '星盾过载壁垒',
    rarity: 'epic',
    maxLevel: 5,
    description: '为连胜记录套上过载护盾，首次失误免断连击并稳住节奏。',
    mpDescription: '单轮提供护盾缓冲，首次失误保留连胜势头并平静看解析。',
    unlockMilestoneLabel: '开启金色秘境箱或 100 分整单元战役达标解锁',
    levelBonusSummary: [
      'Lv.1 护盾上限 +15',
      'Lv.2 护盾上限 +25 · 首次免断连',
      'Lv.3 护盾上限 +35 · 冷却 -10%',
      'Lv.4 护盾上限 +45 · 两次缓冲',
      'Lv.5 满级星钛壁垒 +60',
    ],
    costMultiplier: 1.35,
  },
  {
    id: 'sk_emp_sweep',
    name: 'EMP 排雷 · 净扰清除',
    mpName: '高频净扰清障',
    rarity: 'epic',
    maxLevel: 5,
    description: '自动清除 1 个高干扰错误选项，大幅降低陷阱误判率。',
    mpDescription: '释放净扰频率排除 1 个典型干扰项，聚焦真伪对比。',
    unlockMilestoneLabel: '开启金色秘境箱或清零 15 项暗影悬赏解锁',
    levelBonusSummary: [
      'Lv.1 每局排除干扰项 1 次',
      'Lv.2 每局排除干扰项 2 次',
      'Lv.3 每局排除 2 次 · 标记陷阱',
      'Lv.4 每局排除 3 次 · 冷却缩短',
      'Lv.5 满级净扰领域 · 排除 4 次',
    ],
    costMultiplier: 1.35,
  },
  {
    id: 'sk_orbital_strike',
    name: '天基打击 · 星穹光束',
    mpName: '星穹轨道聚焦光束',
    rarity: 'legendary',
    maxLevel: 5,
    description: '终极统帅技能！满连击召唤星穹轨道光束瞬间瓦解首领护盾。',
    mpDescription: '满级星穹荣耀技能！连对充能释放聚焦光束，全维战功暴涨。',
    unlockMilestoneLabel: '开启赤金典藏箱或达成 20/20 全阶语法构装全通解锁',
    levelBonusSummary: [
      'Lv.1 破盾增幅 +25% · 战功 +10%',
      'Lv.2 破盾增幅 +35% · 战功 +14%',
      'Lv.3 破盾增幅 +45% · 战功 +18%',
      'Lv.4 破盾增幅 +55% · 战功 +22%',
      'Lv.5 满级星穹天枢 · 全维 +30%',
    ],
    costMultiplier: 1.6,
  },
];

export const WAREHOUSE_CHESTS: WarehouseChestSpec[] = [
  {
    tier: 'bronze_supply',
    name: '常规补给箱',
    mpName: '基础物资箱',
    rarity: 'common',
    accentHex: '#94a3b8',
    obtainRule: '完成靶场/沙盒闯关、单阶语法达标或三步补给',
    mpObtainRule: '完成星能词阵训练或单阶语法达标即可领取',
    contentsSummary: '基础道具 1–2 件 · 180–320 星盾币 · 6–12 密匙碎片',
    mpContentsSummary: '确定领取：星能脉冲波×1 · 星雾护盾×1 · 240 币 · 10 密匙碎片',
  },
  {
    tier: 'silver_elite',
    name: '银色精锐箱',
    mpName: '精锐补给箱',
    rarity: 'rare',
    accentHex: '#38bdf8',
    obtainRule: '整段语法全通、听力/口语综合验收达标或连续 3 日行动',
    mpObtainRule: '完成整段语法全通或听说综合达标即可领取',
    contentsSummary: '精锐道具 1–2 件 · 1–2 技能核心 · 15–25 密匙碎片 · 极低概率(5%)稀有进阶',
    mpContentsSummary: '确定领取：声呐侦测波×1 · 充能针×1 · 2 技能核心 · 20 密匙碎片',
  },
  {
    tier: 'gold_vault',
    name: '金色秘境箱',
    mpName: '金色荣誉补给箱',
    rarity: 'epic',
    accentHex: '#e2b86b',
    obtainRule: '100 分整单元完整战役 ≥90 分达标或今日 6 项行动全满',
    mpObtainRule: '完成 100 分整单元战役达标或今日 6 项行动全达领取',
    contentsSummary: '高级道具 2 件 · 3–4 技能核心 · 35–55 密匙碎片 · 稀缺概率(8%)直出整把密匙',
    mpContentsSummary: '确定领取：净扰脉冲核×1 · 星晶增幅核×1 · 3 技能核心 · 45 密匙碎片',
  },
  {
    tier: 'crimson_mythic',
    name: '赤金典藏箱',
    mpName: '星穹典藏荣誉箱',
    rarity: 'legendary',
    accentHex: '#fb7185',
    obtainRule: '达成 20/20 全阶语法构装全通 或 100 分整单元战役 ≥95 分 S+ 评级',
    mpObtainRule: '达成 20/20 全阶语法构装全通或 95+ 荣誉评级领取',
    contentsSummary: '高能星晶核×2 · 6 技能核心 · 3,200 币 · 必出 1 把完整星穹密匙 + 传说技能',
    mpContentsSummary: '确定领取：星晶增幅核×2 · 6 技能核心 · 3,200 币 · 1 把完整密匙 + 传说技能',
  },
];

export const WAREHOUSE_SCARCITY_GUIDE: WarehouseScarcityGuideItem[] = [
  {
    id: 'guide-daily',
    tierLabel: '日常积累',
    title: '常规闯关与三步补给 → 密匙碎片 + 常规补给箱',
    requirement: '每局稳健完成即可积累 10–25 枚密匙碎片，攒满 100 碎片在仓库合成 1 把完整密匙。',
    rewardSummary: '100 密匙碎片 = 1 把星穹密匙 · 每日整匙获取上限 3 把',
    accentHex: '#38bdf8',
  },
  {
    id: 'guide-stage',
    tierLabel: '阶段突破',
    title: '整段语法全通 / 听说验收达标 → 银色精锐箱 + 技能核心',
    requirement: '扎实啃下七上/七下/八上语法整段或通过限时听力/口语验收测。',
    rewardSummary: '稳定产出技能升级核心、精锐道具与 15–25 密匙碎片',
    accentHex: '#c084fc',
  },
  {
    id: 'guide-unit100',
    tierLabel: '硬核达标',
    title: '100 分整单元完整战役 ≥90 分 → 金色秘境箱 + 整把密匙',
    requirement: '在 45 分钟硬限时内打通 6 阶段 41 题完整战役并稳定达到 90 分高标准。',
    rewardSummary: '高阶 EMP 核心 + 3–4 技能核 + 大量密匙碎片与稀缺整匙机会',
    accentHex: '#e2b86b',
  },
  {
    id: 'guide-mythic',
    tierLabel: '巅峰荣誉',
    title: '20/20 语法全通 / 95+ S+ 评级 → 赤金典藏箱 & EX 典藏',
    requirement: '唯有坚持把八上及之前全部 20 阶语法清零或打出 95+ 满配战绩方可开启。',
    rewardSummary: '必出高能星晶核 + 1 把完整密匙 + 解锁传说技能「天基打击 · 星穹光束」',
    accentHex: '#fb7185',
  },
];

const GADGET_BY_ID = new Map(WAREHOUSE_GADGETS.map((g) => [g.id, g]));
const SKILL_BY_ID = new Map(WAREHOUSE_SKILLS.map((s) => [s.id, s]));

function sanitizeAccountId(accountId: string): string {
  return (accountId || 'default').trim().toLowerCase() || 'default';
}

function warehouseStorageKey(accountId: string): string {
  return `${WAREHOUSE_STORAGE_PREFIX}${sanitizeAccountId(accountId)}`;
}

export function createInitialWarehouseState(accountId: string): WarehouseState {
  const safeId = sanitizeAccountId(accountId);
  const now = Date.now();

  if (safeId === 'test') {
    return {
      accountId: safeId,
      gadgets: {
        wh_frag_pulse: 4,
        wh_smoke_veil: 3,
        wh_recon_drone: 3,
        wh_med_stim: 2,
        wh_emp_core: 1,
        wh_star_crystal: 0,
      },
      equippedGadgetIds: ['wh_frag_pulse', 'wh_recon_drone', 'wh_med_stim'],
      skills: {
        sk_bullet_time: { unlocked: true, level: 2 },
        sk_weakpoint_scan: { unlocked: true, level: 1 },
        sk_rapid_charge: { unlocked: true, level: 1 },
        sk_shield_overload: { unlocked: false, level: 1 },
        sk_emp_sweep: { unlocked: false, level: 1 },
        sk_orbital_strike: { unlocked: false, level: 1 },
      },
      equippedSkillIds: ['sk_bullet_time', 'sk_weakpoint_scan', 'sk_rapid_charge'],
      skillCores: 4,
      chests: {
        bronze_supply: 2,
        silver_elite: 1,
        gold_vault: 1,
        crimson_mythic: 0,
      },
      totalChestsOpened: 0,
      updatedAt: now,
    };
  }

  // Strict fresh-account invariant (`aaa` & all new accounts):
  // Only 1 basic Lv.1 skill + 2 basic gadgets + 0 chests!
  return {
    accountId: safeId,
    gadgets: {
      wh_frag_pulse: 1,
      wh_smoke_veil: 1,
      wh_recon_drone: 0,
      wh_med_stim: 0,
      wh_emp_core: 0,
      wh_star_crystal: 0,
    },
    equippedGadgetIds: ['wh_frag_pulse', 'wh_smoke_veil'],
    skills: {
      sk_bullet_time: { unlocked: true, level: 1 },
      sk_weakpoint_scan: { unlocked: false, level: 1 },
      sk_rapid_charge: { unlocked: false, level: 1 },
      sk_shield_overload: { unlocked: false, level: 1 },
      sk_emp_sweep: { unlocked: false, level: 1 },
      sk_orbital_strike: { unlocked: false, level: 1 },
    },
    equippedSkillIds: ['sk_bullet_time'],
    skillCores: 0,
    chests: {
      bronze_supply: 0,
      silver_elite: 0,
      gold_vault: 0,
      crimson_mythic: 0,
    },
    totalChestsOpened: 0,
    updatedAt: now,
  };
}

export function loadWarehouseState(accountId: string): WarehouseState {
  const safeId = sanitizeAccountId(accountId);
  const fallback = createInitialWarehouseState(safeId);
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(warehouseStorageKey(safeId));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<WarehouseState> | null;
    if (!parsed || typeof parsed !== 'object') return fallback;

    const gadgets: Record<string, number> = { ...fallback.gadgets };
    if (parsed.gadgets && typeof parsed.gadgets === 'object') {
      for (const spec of WAREHOUSE_GADGETS) {
        const val = parsed.gadgets[spec.id];
        if (typeof val === 'number' && Number.isFinite(val)) {
          gadgets[spec.id] = Math.max(0, Math.min(spec.maxStack, Math.floor(val)));
        }
      }
    }

    const skills: Record<string, WarehouseSkillProgress> = { ...fallback.skills };
    if (parsed.skills && typeof parsed.skills === 'object') {
      for (const spec of WAREHOUSE_SKILLS) {
        const rec = parsed.skills[spec.id];
        if (rec && typeof rec === 'object') {
          skills[spec.id] = {
            unlocked: Boolean(spec.unlockedByDefault || rec.unlocked),
            level:
              typeof rec.level === 'number' && Number.isFinite(rec.level)
                ? Math.max(1, Math.min(spec.maxLevel, Math.floor(rec.level)))
                : 1,
          };
        }
      }
    }

    const chests: Record<WarehouseChestTier, number> = { ...fallback.chests };
    if (parsed.chests && typeof parsed.chests === 'object') {
      for (const tier of WAREHOUSE_CHEST_ORDER) {
        const val = parsed.chests[tier];
        if (typeof val === 'number' && Number.isFinite(val)) {
          chests[tier] = Math.max(0, Math.min(99, Math.floor(val)));
        }
      }
    }

    const equippedGadgetIds = Array.isArray(parsed.equippedGadgetIds)
      ? Array.from(
          new Set(
            parsed.equippedGadgetIds.filter(
              (id): id is string =>
                typeof id === 'string' && GADGET_BY_ID.has(id) && (gadgets[id] || 0) > 0
            )
          )
        ).slice(0, WAREHOUSE_MAX_EQUIPPED_GADGETS)
      : fallback.equippedGadgetIds;

    const equippedSkillIds = Array.isArray(parsed.equippedSkillIds)
      ? Array.from(
          new Set(
            parsed.equippedSkillIds.filter(
              (id): id is string =>
                typeof id === 'string' && SKILL_BY_ID.has(id) && Boolean(skills[id]?.unlocked)
            )
          )
        ).slice(0, WAREHOUSE_MAX_EQUIPPED_SKILLS)
      : fallback.equippedSkillIds;

    return {
      accountId: safeId,
      gadgets,
      equippedGadgetIds,
      skills,
      equippedSkillIds,
      skillCores:
        typeof parsed.skillCores === 'number' && Number.isFinite(parsed.skillCores)
          ? Math.max(0, Math.floor(parsed.skillCores))
          : fallback.skillCores,
      chests,
      totalChestsOpened:
        typeof parsed.totalChestsOpened === 'number' && Number.isFinite(parsed.totalChestsOpened)
          ? Math.max(0, Math.floor(parsed.totalChestsOpened))
          : 0,
      updatedAt:
        typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)
          ? parsed.updatedAt
          : Date.now(),
    };
  } catch {
    return fallback;
  }
}

export function saveWarehouseState(accountId: string, state: WarehouseState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(warehouseStorageKey(accountId), JSON.stringify(state));
  } catch {
    // Ignore storage quota or private mode restrictions cleanly
  }
}

export function grantWarehouseItems(
  accountId: string,
  payload: WarehouseGrantPayload
): WarehouseState {
  const prev = loadWarehouseState(accountId);
  const gadgets = { ...prev.gadgets };
  const chests = { ...prev.chests };
  const skills: Record<string, WarehouseSkillProgress> = {};
  for (const [k, v] of Object.entries(prev.skills)) {
    skills[k] = { ...v };
  }

  if (payload.gadgets) {
    for (const [id, delta] of Object.entries(payload.gadgets)) {
      const spec = GADGET_BY_ID.get(id);
      if (!spec || typeof delta !== 'number' || !Number.isFinite(delta) || delta <= 0) continue;
      gadgets[id] = Math.min(spec.maxStack, (gadgets[id] || 0) + Math.floor(delta));
    }
  }

  if (payload.chests) {
    for (const [tier, delta] of Object.entries(payload.chests)) {
      if (
        !WAREHOUSE_CHEST_ORDER.includes(tier as WarehouseChestTier) ||
        typeof delta !== 'number' ||
        !Number.isFinite(delta) ||
        delta <= 0
      ) {
        continue;
      }
      const key = tier as WarehouseChestTier;
      chests[key] = Math.min(99, (chests[key] || 0) + Math.floor(delta));
    }
  }

  if (Array.isArray(payload.unlockSkillIds)) {
    for (const skillId of payload.unlockSkillIds) {
      if (SKILL_BY_ID.has(skillId)) {
        const cur = skills[skillId] || { unlocked: false, level: 1 };
        skills[skillId] = { unlocked: true, level: Math.max(1, cur.level) };
      }
    }
  }

  const skillCoresDelta =
    typeof payload.skillCores === 'number' && Number.isFinite(payload.skillCores) && payload.skillCores > 0
      ? Math.floor(payload.skillCores)
      : 0;

  const nextState: WarehouseState = {
    ...prev,
    gadgets,
    chests,
    skills,
    skillCores: prev.skillCores + skillCoresDelta,
    updatedAt: Date.now(),
  };

  saveWarehouseState(accountId, nextState);
  return nextState;
}

function randomInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function findNextLockedSkill(
  skills: Record<string, WarehouseSkillProgress>,
  preferredIds: string[]
): WarehouseSkillSpec | null {
  for (const id of preferredIds) {
    const spec = SKILL_BY_ID.get(id);
    if (spec && !skills[id]?.unlocked) {
      return spec;
    }
  }
  return null;
}

/**
 * Opens 1 chest of `tier`, respecting strict scarcity probabilities on Web
 * and 100% deterministic item manifests in WeChat MP learning mode.
 * Automatically credits mission Key Shards & full Keys into `tacticalGachaCards.ts`.
 */
export function openWarehouseChest(
  accountId: string,
  tier: WarehouseChestTier,
  options?: { deterministicOnly?: boolean }
): WarehouseChestOpenResult {
  const prev = loadWarehouseState(accountId);
  const deterministic = Boolean(options?.deterministicOnly || isWeChatMpLearningMode());

  if ((prev.chests[tier] || 0) < 1) {
    return {
      ok: false,
      reason: '当前暂无该等级待开启宝箱，完成对应闯关挑战即可赢取！',
      tier,
      deterministic,
      coinsGained: 0,
      gadgetsGained: [],
      skillCoresGained: 0,
      keyShardsGained: 0,
      fullKeysGained: 0,
      unlockedSkillId: null,
      rareBonusLabel: null,
      nextState: prev,
    };
  }

  const gadgets = { ...prev.gadgets };
  const chests = { ...prev.chests, [tier]: Math.max(0, (prev.chests[tier] || 0) - 1) };
  const skills: Record<string, WarehouseSkillProgress> = {};
  for (const [k, v] of Object.entries(prev.skills)) {
    skills[k] = { ...v };
  }

  const gadgetsGained: Array<{ id: string; name: string; count: number }> = [];
  const addGadget = (id: string, count: number) => {
    const spec = GADGET_BY_ID.get(id);
    if (!spec || count <= 0) return;
    gadgets[id] = Math.min(spec.maxStack, (gadgets[id] || 0) + count);
    const existing = gadgetsGained.find((g) => g.id === id);
    if (existing) {
      existing.count += count;
    } else {
      gadgetsGained.push({
        id,
        name: deterministic ? spec.mpName : spec.name,
        count,
      });
    }
  };

  let coinsGained = 0;
  let skillCoresGained = 0;
  let keyShardsGained = 0;
  let fullKeysGained = 0;
  let unlockedSkillId: string | null = null;
  let rareBonusLabel: string | null = null;

  if (tier === 'bronze_supply') {
    if (deterministic) {
      coinsGained = 240;
      keyShardsGained = 10;
      addGadget('wh_frag_pulse', 1);
      addGadget('wh_smoke_veil', 1);
    } else {
      coinsGained = randomInt(180, 320);
      keyShardsGained = randomInt(6, 12);
      const count = Math.random() < 0.45 ? 2 : 1;
      for (let i = 0; i < count; i += 1) {
        addGadget(Math.random() < 0.55 ? 'wh_frag_pulse' : 'wh_smoke_veil', 1);
      }
    }
  } else if (tier === 'silver_elite') {
    if (deterministic) {
      coinsGained = 680;
      skillCoresGained = 2;
      keyShardsGained = 20;
      addGadget('wh_recon_drone', 1);
      addGadget('wh_med_stim', 1);
      const lockedRare = findNextLockedSkill(skills, ['sk_weakpoint_scan', 'sk_rapid_charge']);
      if (lockedRare) {
        skills[lockedRare.id] = { unlocked: true, level: 1 };
        unlockedSkillId = lockedRare.id;
        rareBonusLabel = `激活专属技能：${lockedRare.mpName}`;
      }
    } else {
      coinsGained = randomInt(550, 850);
      skillCoresGained = randomInt(1, 2);
      keyShardsGained = randomInt(15, 25);
      addGadget(Math.random() < 0.5 ? 'wh_recon_drone' : 'wh_med_stim', 1);
      if (Math.random() < 0.5) {
        addGadget(Math.random() < 0.5 ? 'wh_frag_pulse' : 'wh_smoke_veil', 1);
      }
      // Strict 5% rare bonus roll
      if (Math.random() < 0.05) {
        const lockedRare = findNextLockedSkill(skills, ['sk_weakpoint_scan', 'sk_rapid_charge']);
        if (lockedRare) {
          skills[lockedRare.id] = { unlocked: true, level: 1 };
          unlockedSkillId = lockedRare.id;
          rareBonusLabel = `稀有触发(5%) · 激活技能「${lockedRare.name}」`;
        } else {
          addGadget('wh_star_crystal', 1);
          rareBonusLabel = '稀有触发(5%) · 额外掉落高能星晶核 ×1';
        }
      }
    }
  } else if (tier === 'gold_vault') {
    if (deterministic) {
      coinsGained = 1680;
      skillCoresGained = 3;
      keyShardsGained = 45;
      addGadget('wh_emp_core', 1);
      addGadget('wh_star_crystal', 1);
      const lockedEpic = findNextLockedSkill(skills, ['sk_shield_overload', 'sk_emp_sweep']);
      if (lockedEpic) {
        skills[lockedEpic.id] = { unlocked: true, level: 1 };
        unlockedSkillId = lockedEpic.id;
        rareBonusLabel = `激活高阶技能：${lockedEpic.mpName}`;
      }
    } else {
      coinsGained = randomInt(1400, 2100);
      skillCoresGained = randomInt(3, 4);
      keyShardsGained = randomInt(35, 55);
      addGadget('wh_emp_core', 1);
      addGadget(Math.random() < 0.5 ? 'wh_recon_drone' : 'wh_med_stim', 1);
      // Strict 8% direct full Starlight Key roll
      if (Math.random() < 0.08) {
        fullKeysGained = 1;
        rareBonusLabel = '稀缺触发(8%) · 直出完整星穹密匙 ×1';
      } else {
        const lockedEpic = findNextLockedSkill(skills, ['sk_shield_overload', 'sk_emp_sweep']);
        if (lockedEpic) {
          skills[lockedEpic.id] = { unlocked: true, level: 1 };
          unlockedSkillId = lockedEpic.id;
          rareBonusLabel = `解锁高阶技能「${lockedEpic.name}」`;
        }
      }
    }
  } else {
    // crimson_mythic: highest hard-earned chest (20/20 grammar or 95%+ S+ unit mission)
    coinsGained = 3200;
    skillCoresGained = 6;
    fullKeysGained = 1;
    addGadget('wh_star_crystal', 2);
    const lockedLegend = findNextLockedSkill(skills, [
      'sk_orbital_strike',
      'sk_shield_overload',
      'sk_emp_sweep',
    ]);
    if (lockedLegend) {
      skills[lockedLegend.id] = { unlocked: true, level: 1 };
      unlockedSkillId = lockedLegend.id;
      rareBonusLabel = `典藏激活 · ${deterministic ? lockedLegend.mpName : lockedLegend.name}`;
    } else {
      skillCoresGained += 4;
      rareBonusLabel = '全技能已激活 · 额外转化 +4 技能核心';
    }
  }

  // Credit mission Key Shards & full Keys straight into gacha storage
  const chestLabel =
    WAREHOUSE_CHESTS.find((c) => c.tier === tier)?.[deterministic ? 'mpName' : 'name'] || '战备宝箱';
  if (keyShardsGained > 0) {
    grantMissionKeyShards(accountId, keyShardsGained, `开启${chestLabel}`);
  }
  if (fullKeysGained > 0) {
    grantGachaKeys(accountId, fullKeysGained, `开启${chestLabel}`);
  }

  const nextState: WarehouseState = {
    ...prev,
    gadgets,
    skills,
    chests,
    skillCores: prev.skillCores + skillCoresGained,
    totalChestsOpened: prev.totalChestsOpened + 1,
    updatedAt: Date.now(),
  };

  saveWarehouseState(accountId, nextState);

  return {
    ok: true,
    tier,
    deterministic,
    coinsGained,
    gadgetsGained,
    skillCoresGained,
    keyShardsGained,
    fullKeysGained,
    unlockedSkillId,
    rareBonusLabel,
    nextState,
  };
}

export function toggleEquipGadget(accountId: string, gadgetId: string): WarehouseActionResult {
  const prev = loadWarehouseState(accountId);
  if (!GADGET_BY_ID.has(gadgetId)) {
    return { ok: false, reason: '未找到对应道具。', nextState: prev };
  }

  const isEquipped = prev.equippedGadgetIds.includes(gadgetId);
  if (isEquipped) {
    const nextState: WarehouseState = {
      ...prev,
      equippedGadgetIds: prev.equippedGadgetIds.filter((id) => id !== gadgetId),
      updatedAt: Date.now(),
    };
    saveWarehouseState(accountId, nextState);
    return { ok: true, nextState };
  }

  if ((prev.gadgets[gadgetId] || 0) < 1) {
    return { ok: false, reason: '该道具库存为 0，开启补给箱即可获得。', nextState: prev };
  }

  if (prev.equippedGadgetIds.length >= WAREHOUSE_MAX_EQUIPPED_GADGETS) {
    return {
      ok: false,
      reason: `最多同时装配 ${WAREHOUSE_MAX_EQUIPPED_GADGETS} 个出战道具，请先卸下 1 个槽位。`,
      nextState: prev,
    };
  }

  const nextState: WarehouseState = {
    ...prev,
    equippedGadgetIds: [...prev.equippedGadgetIds, gadgetId],
    updatedAt: Date.now(),
  };
  saveWarehouseState(accountId, nextState);
  return { ok: true, nextState };
}

export function toggleEquipSkill(accountId: string, skillId: string): WarehouseActionResult {
  const prev = loadWarehouseState(accountId);
  if (!SKILL_BY_ID.has(skillId)) {
    return { ok: false, reason: '未找到对应技能。', nextState: prev };
  }

  const isEquipped = prev.equippedSkillIds.includes(skillId);
  if (isEquipped) {
    const nextState: WarehouseState = {
      ...prev,
      equippedSkillIds: prev.equippedSkillIds.filter((id) => id !== skillId),
      updatedAt: Date.now(),
    };
    saveWarehouseState(accountId, nextState);
    return { ok: true, nextState };
  }

  if (!prev.skills[skillId]?.unlocked) {
    return { ok: false, reason: '该技能尚未解锁，达成对应里程碑或开启高阶宝箱即可激活。', nextState: prev };
  }

  if (prev.equippedSkillIds.length >= WAREHOUSE_MAX_EQUIPPED_SKILLS) {
    return {
      ok: false,
      reason: `最多同时装配 ${WAREHOUSE_MAX_EQUIPPED_SKILLS} 个出战技能，请先卸下 1 个槽位。`,
      nextState: prev,
    };
  }

  const nextState: WarehouseState = {
    ...prev,
    equippedSkillIds: [...prev.equippedSkillIds, skillId],
    updatedAt: Date.now(),
  };
  saveWarehouseState(accountId, nextState);
  return { ok: true, nextState };
}

const BASE_UPGRADE_CORES = [2, 4, 8, 15];
const BASE_UPGRADE_COINS = [1500, 3600, 7200, 14000];

export function getSkillUpgradeCost(
  skillId: string,
  currentLevel: number
): WarehouseSkillUpgradeCost | null {
  const spec = SKILL_BY_ID.get(skillId);
  if (!spec || currentLevel >= spec.maxLevel) return null;
  const idx = Math.max(0, Math.min(BASE_UPGRADE_CORES.length - 1, currentLevel - 1));
  const mul = spec.costMultiplier || 1;
  return {
    cores: Math.ceil(BASE_UPGRADE_CORES[idx] * mul),
    coins: Math.round((BASE_UPGRADE_COINS[idx] * mul) / 100) * 100,
  };
}

export function upgradeWarehouseSkill(
  accountId: string,
  skillId: string,
  currentCoins: number
): WarehouseSkillUpgradeResult {
  const prev = loadWarehouseState(accountId);
  const spec = SKILL_BY_ID.get(skillId);
  const rec = prev.skills[skillId];

  if (!spec || !rec?.unlocked) {
    return {
      ok: false,
      reason: '该技能尚未解锁，无法升级。',
      coinsSpent: 0,
      coresSpent: 0,
      newLevel: rec?.level || 1,
      nextState: prev,
    };
  }

  if (rec.level >= spec.maxLevel) {
    return {
      ok: false,
      reason: '该技能已达满级 Lv.5！',
      coinsSpent: 0,
      coresSpent: 0,
      newLevel: rec.level,
      nextState: prev,
    };
  }

  const cost = getSkillUpgradeCost(skillId, rec.level);
  if (!cost) {
    return {
      ok: false,
      reason: '已达最高等级。',
      coinsSpent: 0,
      coresSpent: 0,
      newLevel: rec.level,
      nextState: prev,
    };
  }

  if (prev.skillCores < cost.cores) {
    return {
      ok: false,
      reason: `技能核心不足（需要 ${cost.cores} 枚，当前 ${prev.skillCores} 枚）。`,
      coinsSpent: 0,
      coresSpent: 0,
      newLevel: rec.level,
      nextState: prev,
    };
  }

  if (currentCoins < cost.coins) {
    return {
      ok: false,
      reason: `星盾币不足（需要 ${cost.coins.toLocaleString()}，当前 ${currentCoins.toLocaleString()}）。`,
      coinsSpent: 0,
      coresSpent: 0,
      newLevel: rec.level,
      nextState: prev,
    };
  }

  const newLevel = rec.level + 1;
  const nextState: WarehouseState = {
    ...prev,
    skillCores: prev.skillCores - cost.cores,
    skills: {
      ...prev.skills,
      [skillId]: { unlocked: true, level: newLevel },
    },
    updatedAt: Date.now(),
  };
  saveWarehouseState(accountId, nextState);

  return {
    ok: true,
    coinsSpent: cost.coins,
    coresSpent: cost.cores,
    newLevel,
    nextState,
  };
}

/**
 * Returns total unopened chests across all 4 tiers (for TopHud / Lobby red-dot badge).
 */
export function getWarehousePendingCount(stateOrAccountId: WarehouseState | string): number {
  const state =
    typeof stateOrAccountId === 'string'
      ? loadWarehouseState(stateOrAccountId)
      : stateOrAccountId;
  return WAREHOUSE_CHEST_ORDER.reduce((sum, tier) => sum + Math.max(0, state.chests?.[tier] || 0), 0);
}
