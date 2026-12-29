/**
 * v23 Apple Pro / Precision-Engineering 12-Gem Frosted-Glass & Brushed-Titanium Reward Engine
 * (`src/data/gemRewardEngine.ts`)
 *
 * STRICT ANTI-VOCAB-BIAS + SEALED SECRET-ARCHIVE ARCHITECTURE:
 *   - Pure vocabulary drills earn Star Coins & Ammo ONLY — NEVER Gems!
 *   - Base 5 Gems drop EXCLUSIVELY from non-vocabulary mastery activities:
 *       1. Grammar Workshop (`grammar`)       -> Emerald Syntax Prism (`emerald`)
 *       2. Listening Studio (`listening`)     -> Sapphire Sonar Octahedron (`sapphire`)
 *       3. Reading / Cloze (`reading`)        -> Amber Optic Interlock (`amber`)
 *       4. Guided Writing (`writing`)         -> Coral Telegraph Prism (`coral`)
 *       5. 6-Act Unit Assault (`unit_exam`)   -> Tianshu Core Icosahedron (`core`) + Full Prism Jackpot!
 *   - 7 Initially HIDDEN/SEALED Secret Gems (`prism_violet`..`prism_aurora`) decrypt ONLY as the
 *     student clears Unit 6-Act Total Assault Missions (`1, 2, 3, 4, 5, 6, 8` sectors or `3` 95+ Ace clears!).
 *   - 11-Item Equipment Exchange turns earned non-vocab & secret gems into top-tier 3D gear!
 *
 * Persisted per-account under `apex_gem_vault_v22_<accountId>` (backward-compatible with v22c saves).
 * Strict Invariants:
 *   - `'test'` demo seeds `U1, U2` cleared (`2/7` secret decrypted, `5/7` sealed, `16` gems total)
 *   - `'cc'`, `'aaa'`, and all fresh accounts start strictly at `0` gems & `0/7` secret unlocked
 *   - Zero system emojis, zero child-facing banned exam words, zero third-party IP
 */

import type { SectorId } from '../types/game';

export type BaseGemTypeId = 'emerald' | 'sapphire' | 'amber' | 'coral' | 'core';

export type SecretGemTypeId =
  | 'prism_violet'
  | 'prism_gold'
  | 'prism_obsidian'
  | 'prism_rose'
  | 'prism_jade'
  | 'prism_platinum'
  | 'prism_aurora';

export type GemTypeId = BaseGemTypeId | SecretGemTypeId;

export type NonVocabGemSource =
  | 'grammar'
  | 'listening'
  | 'reading'
  | 'writing'
  | 'unit_exam'
  | 'math'
  | 'physics'
  | 'chinese'
  | 'history';

export type GemExchangeEffectType =
  | 'gacha_keys'
  | 'weapon_upgrade'
  | 'tactical_gadgets'
  | 'delta_skin'
  | 'weapon_charm'
  | 'unlock_weapon'
  | 'mythic_excalibur'
  | 'secret_rifle'
  | 'solar_upgrade'
  | 'obsidian_bundle'
  | 'aurora_mythic_set';

export interface GemSpec {
  id: GemTypeId;
  name: string;
  mpName: string;
  enSubtitle: string;
  accentHex: string;
  image: string;
  source: NonVocabGemSource;
  sourceLabel: string;
  mpSourceLabel: string;
  sourceRoute: 'grammar' | 'listening' | 'reading' | 'writing' | 'unit_exam';
  description: string;
  tier: 'base' | 'secret';
  requiredUnitClears: number;
  requiredAceUnits?: number;
  rarityLabel: string;
  unlockHint: string;
  mpUnlockHint: string;
}

export interface GemBalance {
  emerald: number;
  sapphire: number;
  amber: number;
  coral: number;
  core: number;
  prism_violet: number;
  prism_gold: number;
  prism_obsidian: number;
  prism_rose: number;
  prism_jade: number;
  prism_platinum: number;
  prism_aurora: number;
}

export interface GemExchangeItemSpec {
  id: string;
  name: string;
  mpName: string;
  subtitle: string;
  mpSubtitle: string;
  effectType: GemExchangeEffectType;
  cost: Partial<GemBalance>;
  accentHex: string;
  badge: string;
  repeatable: boolean;
}

export interface GemVaultData {
  balances: GemBalance;
  totalEarned: number;
  totalRedeemedCount: number;
  redeemedItemIds: string[];
  clearedUnitSectors: SectorId[];
  aceUnitSectors: SectorId[];
  unlockedSecretGemIds: GemTypeId[];
  recentLog: Array<{ at: number; type: 'earn' | 'redeem' | 'synth'; label: string }>;
}

export interface NextLockedSecretGemInfo {
  spec: GemSpec;
  currentClears: number;
  neededClears: number;
}

export const GEM_STORAGE_PREFIX = 'apex_gem_vault_v22_';

export const GEM_MATRIX_IMAGE = './assets/gems/gem_prism_matrix.webp';

export const BASE_GEM_ORDER = [
  'emerald',
  'sapphire',
  'amber',
  'coral',
  'core',
] as const;

export const SECRET_GEM_ORDER = [
  'prism_violet',
  'prism_gold',
  'prism_obsidian',
  'prism_rose',
  'prism_jade',
  'prism_platinum',
  'prism_aurora',
] as const;

export const GEM_ORDER: readonly GemTypeId[] = [
  ...BASE_GEM_ORDER,
  ...SECRET_GEM_ORDER,
] as const;

export const CORE_SYNTH_COST: Readonly<Partial<GemBalance>> = {
  emerald: 2,
  sapphire: 2,
  amber: 2,
  coral: 2,
} as const;

const VALID_SECTORS = new Set<string>(['G7', 'U1', 'U2', 'U3', 'U4', 'U5', 'U6', 'U7', 'U8']);
const SECRET_GEM_SET = new Set<string>(SECRET_GEM_ORDER);

export const GEM_SPECS: Record<GemTypeId, GemSpec> = {
  // ==================== 5 BASE NON-VOCABULARY GEMS ====================
  emerald: {
    id: 'emerald',
    name: '翠棱语法晶',
    mpName: '翠棱句法晶',
    enSubtitle: 'EMERALD SYNTAX PRISM',
    accentHex: '#10B981',
    image: './assets/gems/gem_emerald_grammar.webp',
    source: 'grammar',
    sourceLabel: '语法构装工坊 · 拼句与修复',
    mpSourceLabel: '句法构装工坊 · 拼句与修复',
    sourceRoute: 'grammar',
    description: '由语法工坊与句法重构专属产出，磨砂翡翠棱体封存严密句型逻辑。',
    tier: 'base',
    requiredUnitClears: 0,
    rarityLabel: '精工棱晶',
    unlockHint: '完成语法构装、拼句或修复训练即刻获取',
    mpUnlockHint: '完成句法构装、拼句或修复训练即刻获取',
  },
  sapphire: {
    id: 'sapphire',
    name: '沧蓝声呐晶',
    mpName: '沧蓝频谱晶',
    enSubtitle: 'SAPPHIRE SONAR OCTAHEDRON',
    accentHex: '#38BDF8',
    image: './assets/gems/gem_sapphire_listening.webp',
    source: 'listening',
    sourceLabel: '声呐四步精听 · 信号词抓听',
    mpSourceLabel: '声呐四步精听 · 信号词抓听',
    sourceRoute: 'listening',
    description: '由真人神经语音精听与信号词抓捕产出，钛环声波折射精准听辨力。',
    tier: 'base',
    requiredUnitClears: 0,
    rarityLabel: '精工棱晶',
    unlockHint: '完成声呐精听或信号词抓听训练即刻获取',
    mpUnlockHint: '完成声呐精听或信号词抓听训练即刻获取',
  },
  amber: {
    id: 'amber',
    name: '琥珀阅读棱',
    mpName: '琥珀密文棱',
    enSubtitle: 'AMBER OPTIC INTERLOCK',
    accentHex: '#F59E0B',
    image: './assets/gems/gem_amber_reading.webp',
    source: 'reading',
    sourceLabel: '密文完形 · 双篇情报研判',
    mpSourceLabel: '语篇密文 · 双篇信息研判',
    sourceRoute: 'reading',
    description: '由完形密文与深度阅读理解产出，双棱咬合映射上下文推理准度。',
    tier: 'base',
    requiredUnitClears: 0,
    rarityLabel: '精工棱晶',
    unlockHint: '完成完形密文或双篇情报研判即刻获取',
    mpUnlockHint: '完成语篇密文或双篇信息研判即刻获取',
  },
  coral: {
    id: 'coral',
    name: '绯红电报晶',
    mpName: '绯红构篇晶',
    enSubtitle: 'CORAL TELEGRAPH PRISM',
    accentHex: '#FB7185',
    image: './assets/gems/gem_coral_writing.webp',
    source: 'writing',
    sourceLabel: '五句成文 · 战地电报表达',
    mpSourceLabel: '五句成文 · 星际电报表达',
    sourceRoute: 'writing',
    description: '由五句引导成文与地道表达产出，珊瑚三棱与黄铜微调刻度凝聚输出实力。',
    tier: 'base',
    requiredUnitClears: 0,
    rarityLabel: '精工棱晶',
    unlockHint: '完成五句成文或战地电报训练即刻获取',
    mpUnlockHint: '完成五句成文或星际电报训练即刻获取',
  },
  core: {
    id: 'core',
    name: '天枢核心冰晶',
    mpName: '天枢星核冰晶',
    enSubtitle: 'TIANSHU CORE ICOSAHEDRON',
    accentHex: '#67E8F9',
    image: './assets/gems/gem_core_icosahedron.webp',
    source: 'unit_exam',
    sourceLabel: '六幕单元总攻通关 · 四晶共鸣合成',
    mpSourceLabel: '六幕单元全通 · 四晶共鸣合成',
    sourceRoute: 'unit_exam',
    description: '最高阶二十面体冰蓝星核，仅通过六幕单元总攻达标或四色棱晶共鸣合成。',
    tier: 'base',
    requiredUnitClears: 0,
    rarityLabel: '核心结晶',
    unlockHint: '达标通关六幕单元总攻或消耗四色棱晶各 2 枚合成',
    mpUnlockHint: '达标通关六幕单元行动或消耗四色棱晶各 2 枚合成',
  },

  // ==================== 7 HIDDEN / SEALED SECRET GEMS (UNIT ASSAULT ONLY) ====================
  prism_violet: {
    id: 'prism_violet',
    name: '星渊紫晶棱',
    mpName: '星渊紫棱晶',
    enSubtitle: 'NEBULA VIOLET TITANIUM PRISM',
    accentHex: '#A855F7',
    image: './assets/gems/gem_prism_violet.webp',
    source: 'unit_exam',
    sourceLabel: '首战收复 · 六幕单元总攻密档',
    mpSourceLabel: '首战收复 · 六幕单元行动密档',
    sourceRoute: 'unit_exam',
    description: '封存于首座战区总攻金库的紫曜磨砂棱晶，记录首次全六幕胜利坐标。',
    tier: 'secret',
    requiredUnitClears: 1,
    rarityLabel: '绝密',
    unlockHint: '完成任意 1 个战区「六幕总攻行动」达标解密',
    mpUnlockHint: '完成任意 1 个星区「六幕完整行动」达标解密',
  },
  prism_gold: {
    id: 'prism_gold',
    name: '日冕曜金体',
    mpName: '日冕曜金晶',
    enSubtitle: 'SOLAR CROWN TITANIUM OCTAHEDRON',
    accentHex: '#EAB308',
    image: './assets/gems/gem_prism_gold.webp',
    source: 'unit_exam',
    sourceLabel: '双区收复 · 六幕单元总攻密档',
    mpSourceLabel: '双区收复 · 六幕单元行动密档',
    sourceRoute: 'unit_exam',
    description: '双战区收复后方能启封的日冕曜金八面体，内置拉丝钛金光圈环。',
    tier: 'secret',
    requiredUnitClears: 2,
    rarityLabel: '绝密',
    unlockHint: '累计收复 2 个战区「六幕总攻行动」解密',
    mpUnlockHint: '累计收复 2 个星区「六幕完整行动」解密',
  },
  prism_obsidian: {
    id: 'prism_obsidian',
    name: '玄曜黑钛核',
    mpName: '玄曜黑钛晶',
    enSubtitle: 'OBSIDIAN CARBON CORE MATRIX',
    accentHex: '#94A3B8',
    image: './assets/gems/gem_prism_obsidian.webp',
    source: 'unit_exam',
    sourceLabel: '三区收复 · 六幕单元总攻密档',
    mpSourceLabel: '三区收复 · 六幕单元行动密档',
    sourceRoute: 'unit_exam',
    description: '航天级哑光玄黑玻璃与精密钛骨融合，仅授予三区总攻突破者。',
    tier: 'secret',
    requiredUnitClears: 3,
    rarityLabel: '稀世',
    unlockHint: '累计收复 3 个战区「六幕总攻行动」解密',
    mpUnlockHint: '累计收复 3 个星区「六幕完整行动」解密',
  },
  prism_rose: {
    id: 'prism_rose',
    name: '蔷薇晶镜簇',
    mpName: '蔷薇微光簇',
    enSubtitle: 'ROSE QUARTZ OPTICAL CLUSTER',
    accentHex: '#F472B6',
    image: './assets/gems/gem_prism_rose.webp',
    source: 'unit_exam',
    sourceLabel: '半程收复 · 六幕单元总攻密档',
    mpSourceLabel: '半程收复 · 六幕单元行动密档',
    sourceRoute: 'unit_exam',
    description: '半程四大战区全线达标方能解密的玫瑰石英光簇，铭刻稳健积累。',
    tier: 'secret',
    requiredUnitClears: 4,
    rarityLabel: '稀世',
    unlockHint: '累计收复 4 个战区「六幕总攻行动」解密',
    mpUnlockHint: '累计收复 4 个星区「六幕完整行动」解密',
  },
  prism_jade: {
    id: 'prism_jade',
    name: '苍翠玉髓塔',
    mpName: '苍翠星髓塔',
    enSubtitle: 'IMPERIAL JADE PRECISION SPIRE',
    accentHex: '#14B8A6',
    image: './assets/gems/gem_prism_jade.webp',
    source: 'unit_exam',
    sourceLabel: '五区收复 · 六幕单元总攻密档',
    mpSourceLabel: '五区收复 · 六幕单元行动密档',
    sourceRoute: 'unit_exam',
    description: '五座战区收复后现身的苍翠玉髓阶梯尖塔，见证听读写全面均衡。',
    tier: 'secret',
    requiredUnitClears: 5,
    rarityLabel: '传说',
    unlockHint: '累计收复 5 个战区「六幕总攻行动」解密',
    mpUnlockHint: '累计收复 5 个星区「六幕完整行动」解密',
  },
  prism_platinum: {
    id: 'prism_platinum',
    name: '铂穹镜面锥',
    mpName: '铂穹折射锥',
    enSubtitle: 'PLATINUM DOME SPECULAR CONE',
    accentHex: '#E2E8F0',
    image: './assets/gems/gem_prism_platinum.webp',
    source: 'unit_exam',
    sourceLabel: '六区收复 · 六幕单元总攻密档',
    mpSourceLabel: '六区收复 · 六幕单元行动密档',
    sourceRoute: 'unit_exam',
    description: '六大战区收复解锁的镜面铂金折射锥，象征全册冲刺前的王牌锋芒。',
    tier: 'secret',
    requiredUnitClears: 6,
    rarityLabel: '传说',
    unlockHint: '累计收复 6 个战区「六幕总攻行动」解密',
    mpUnlockHint: '累计收复 6 个星区「六幕完整行动」解密',
  },
  prism_aurora: {
    id: 'prism_aurora',
    name: '极光终焉棱',
    mpName: '极光终焉晶',
    enSubtitle: 'AURORA APEX CHROMATIC PRISM',
    accentHex: '#38BDF8',
    image: './assets/gems/gem_prism_aurora.webp',
    source: 'unit_exam',
    sourceLabel: '全图收复 / 三冠王牌 · 终极密档',
    mpSourceLabel: '全区收复 / 三冠王牌 · 终极密档',
    sourceRoute: 'unit_exam',
    description: '折射全光谱极光的终极多面棱体，仅授予收复全部 8 个战区或三夺 95+ 王牌的指挥官。',
    tier: 'secret',
    requiredUnitClears: 8,
    requiredAceUnits: 3,
    rarityLabel: '神话',
    unlockHint: '收复 8 个战区总攻（或累计 3 次 95+ 分王牌收复）解密',
    mpUnlockHint: '收复 8 个星区行动（或累计 3 次 95+ 分王牌收复）解密',
  },
};

export const GEM_EXCHANGE_CATALOG: readonly GemExchangeItemSpec[] = [
  {
    id: 'gem_ex_keys',
    name: '星穹密匙 ×2 精工补给',
    mpName: '星穹密匙 ×2 典藏补给',
    subtitle: '立即入账 2 枚完整星穹密匙，开启高阶典藏图鉴',
    mpSubtitle: '立即入账 2 枚完整星穹密匙，定向铸造典藏图鉴',
    effectType: 'gacha_keys',
    cost: { emerald: 2, sapphire: 1 },
    accentHex: '#E2B86B',
    badge: '高阶补给',
    repeatable: true,
  },
  {
    id: 'gem_ex_upgrade',
    name: '主战装备 +1 阶钛金精铸',
    mpName: '星能解码器 +1 阶超频',
    subtitle: '立刻强化当前装备等级 +1，大幅提升实战压制火力',
    mpSubtitle: '立刻提升当前星能解码器等级 +1，强化解析增幅',
    effectType: 'weapon_upgrade',
    cost: { emerald: 2, amber: 2 },
    accentHex: '#10B981',
    badge: '火力强化',
    repeatable: true,
  },
  {
    id: 'gem_ex_gadgets',
    name: '全套战术道具 ×2 + 30 燃料',
    mpName: '全套星能模组 ×2 + 30 能源',
    subtitle: '一次性补齐 EMP、侦察与护盾道具库存并加满行动燃料',
    mpSubtitle: '一次性补齐脉冲、声呐与护盾模组并补充星域能源',
    effectType: 'tactical_gadgets',
    cost: { sapphire: 2, coral: 1 },
    accentHex: '#38BDF8',
    badge: '战术满编',
    repeatable: true,
  },
  {
    id: 'gem_ex_titanium_skin',
    name: '拉丝钛金典藏涂装',
    mpName: '星域钛金流光外观',
    subtitle: '解锁并装配高阶 3D 武器金属典藏涂装，枪身质感跃升',
    mpSubtitle: '解锁并装配高阶 3D 钛金流光外观，视觉质感跃升',
    effectType: 'delta_skin',
    cost: { emerald: 3, sapphire: 3, amber: 2 },
    accentHex: '#94A3B8',
    badge: '精工涂装',
    repeatable: true,
  },
  {
    id: 'gem_ex_compass_charm',
    name: '3D 精密黄铜星盘挂件',
    mpName: '3D 星轨微光挂饰',
    subtitle: '解锁并佩戴高阶 3D 精密战术挂饰，随动作物理摆动',
    mpSubtitle: '解锁并佩戴高阶 3D 星轨几何挂饰，随姿态优雅流转',
    effectType: 'weapon_charm',
    cost: { sapphire: 2, amber: 2, coral: 2 },
    accentHex: '#F59E0B',
    badge: '3D 挂件',
    repeatable: true,
  },
  {
    id: 'gem_ex_weapon_unlock',
    name: '解锁下一把高阶主战枪械',
    mpName: '解锁下一款高阶星能解码器',
    subtitle: '提前解封军械库下一把未解锁主武器并立即装配出战',
    mpSubtitle: '提前解封星域图谱下一款高阶解码器并立即装配',
    effectType: 'unlock_weapon',
    cost: { emerald: 3, sapphire: 2, amber: 2, coral: 2, core: 1 },
    accentHex: '#67E8F9',
    badge: '重装解锁',
    repeatable: true,
  },
  {
    id: 'gem_ex_excalibur',
    name: '至臻星穹圣刃 · 传说典藏',
    mpName: '至臻星穹光轮 · 终极典藏',
    subtitle: '以双天枢核心与四维棱晶铸就殿堂级传说典藏外观',
    mpSubtitle: '以双天枢核心与四维棱晶铸就殿堂级星域终极典藏',
    effectType: 'mythic_excalibur',
    cost: { emerald: 4, sapphire: 4, amber: 4, coral: 4, core: 2 },
    accentHex: '#F0CF8E',
    badge: '终极殿堂',
    repeatable: false,
  },
  // ==================== 4 SECRET-GEM MYTHIC EXCHANGE ITEMS ====================
  {
    id: 'gem_ex_secret_rifle',
    name: '星渊紫晶 · 绝密武装直解',
    mpName: '星渊紫晶 · 绝密解码器直解',
    subtitle: '凭绝密紫晶直解高阶主战枪械并附赠 +1 阶精铸强化',
    mpSubtitle: '凭绝密紫晶直解高阶星能解码器并附赠 +1 阶超频增幅',
    effectType: 'secret_rifle',
    cost: { prism_violet: 2, emerald: 2 },
    accentHex: '#A855F7',
    badge: '绝密武装',
    repeatable: true,
  },
  {
    id: 'gem_ex_solar_upgrade',
    name: '日冕曜金 · 双阶超频精铸',
    mpName: '日冕曜金 · 双阶星能超频',
    subtitle: '以曜金与紫晶驱动连升 +2 阶主战装备火力，横扫沙箱 BOSS',
    mpSubtitle: '以曜金与紫晶驱动连升 +2 阶星能解码器解析倍率',
    effectType: 'solar_upgrade',
    cost: { prism_gold: 1, prism_violet: 1, amber: 2 },
    accentHex: '#EAB308',
    badge: '曜金超频',
    repeatable: true,
  },
  {
    id: 'gem_ex_obsidian_bundle',
    name: '玄曜黑钛 · 指挥官重装补给包',
    mpName: '玄曜黑钛 · 指挥官星域礼匣',
    subtitle: '含星穹密匙 ×4 + 全套战术道具 ×4 + 60 行动燃料',
    mpSubtitle: '含星穹密匙 ×4 + 全套星能模组 ×4 + 60 星域能源',
    effectType: 'obsidian_bundle',
    cost: { prism_obsidian: 1, prism_rose: 1, core: 1 },
    accentHex: '#94A3B8',
    badge: '黑钛重装',
    repeatable: true,
  },
  {
    id: 'gem_ex_aurora_mythic',
    name: '极光穹顶 · 神话全套终极典藏',
    mpName: '极光穹顶 · 星域神话典藏套',
    subtitle: '汇聚苍翠、铂穹与极光三大秘晶，一键解锁传说涂装 + 挂件 + 密匙 ×6',
    mpSubtitle: '汇聚苍翠、铂穹与极光三大秘晶，一键解锁终极外观 + 挂饰 + 密匙 ×6',
    effectType: 'aurora_mythic_set',
    cost: { prism_jade: 1, prism_platinum: 1, prism_aurora: 1, core: 2 },
    accentHex: '#38BDF8',
    badge: '极光神话',
    repeatable: false,
  },
] as const;

const SOURCE_TO_GEM: Record<Exclude<NonVocabGemSource, 'unit_exam'>, GemTypeId> = {
  grammar: 'emerald',
  listening: 'sapphire',
  reading: 'amber',
  writing: 'coral',
  math: 'emerald',
  physics: 'sapphire',
  chinese: 'coral',
  history: 'amber',
};

export type SubjectGemSource = 'math' | 'physics' | 'chinese' | 'history';

const SUBJECT_GEM_REWARD_MAP: Record<
  SubjectGemSource,
  { aceGem: GemTypeId; baseGem: BaseGemTypeId; label: string }
> = {
  math: { aceGem: 'prism_jade', baseGem: 'emerald', label: '数学闯关' },
  physics: { aceGem: 'prism_violet', baseGem: 'sapphire', label: '物理闯关' },
  chinese: { aceGem: 'coral', baseGem: 'amber', label: '语文闯关' },
  history: { aceGem: 'prism_gold', baseGem: 'amber', label: '历史闯关' },
};

const MAX_RECENT_LOG = 32;

function sanitizeAccountId(accountId: string): string {
  return (accountId || 'default').trim().toLowerCase() || 'default';
}

function storageKeyFor(accountId: string): string {
  return `${GEM_STORAGE_PREFIX}${sanitizeAccountId(accountId)}`;
}

function emptyBalance(): GemBalance {
  return {
    emerald: 0,
    sapphire: 0,
    amber: 0,
    coral: 0,
    core: 0,
    prism_violet: 0,
    prism_gold: 0,
    prism_obsidian: 0,
    prism_rose: 0,
    prism_jade: 0,
    prism_platinum: 0,
    prism_aurora: 0,
  };
}

function sanitizeBalance(raw: Partial<GemBalance> | null | undefined): GemBalance {
  return {
    emerald: Math.max(0, Math.floor(Number(raw?.emerald) || 0)),
    sapphire: Math.max(0, Math.floor(Number(raw?.sapphire) || 0)),
    amber: Math.max(0, Math.floor(Number(raw?.amber) || 0)),
    coral: Math.max(0, Math.floor(Number(raw?.coral) || 0)),
    core: Math.max(0, Math.floor(Number(raw?.core) || 0)),
    prism_violet: Math.max(0, Math.floor(Number(raw?.prism_violet) || 0)),
    prism_gold: Math.max(0, Math.floor(Number(raw?.prism_gold) || 0)),
    prism_obsidian: Math.max(0, Math.floor(Number(raw?.prism_obsidian) || 0)),
    prism_rose: Math.max(0, Math.floor(Number(raw?.prism_rose) || 0)),
    prism_jade: Math.max(0, Math.floor(Number(raw?.prism_jade) || 0)),
    prism_platinum: Math.max(0, Math.floor(Number(raw?.prism_platinum) || 0)),
    prism_aurora: Math.max(0, Math.floor(Number(raw?.prism_aurora) || 0)),
  };
}

function sanitizeSectors(raw: unknown): SectorId[] {
  if (!Array.isArray(raw)) return [];
  const out: SectorId[] = [];
  const seen = new Set<string>();
  for (const s of raw) {
    if (typeof s !== 'string') continue;
    const up = s.trim().toUpperCase();
    if (VALID_SECTORS.has(up) && !seen.has(up)) {
      seen.add(up);
      out.push(up as SectorId);
    }
  }
  return out;
}

function sanitizeSecretIds(raw: unknown): GemTypeId[] {
  if (!Array.isArray(raw)) return [];
  const out: GemTypeId[] = [];
  const seen = new Set<string>();
  for (const id of raw) {
    if (typeof id === 'string' && SECRET_GEM_SET.has(id) && !seen.has(id)) {
      seen.add(id);
      out.push(id as GemTypeId);
    }
  }
  return out;
}

function computeEligibleSecretIds(
  clearedUnitSectors: readonly SectorId[],
  aceUnitSectors: readonly SectorId[],
  existingUnlocked: readonly GemTypeId[]
): { allUnlocked: GemTypeId[]; newlyDecrypted: GemSpec[] } {
  const prevSet = new Set<GemTypeId>(existingUnlocked);
  const nextSet = new Set<GemTypeId>(existingUnlocked);
  const newlyDecrypted: GemSpec[] = [];
  const clearCount = clearedUnitSectors.length;
  const aceCount = aceUnitSectors.length;

  for (const id of SECRET_GEM_ORDER) {
    const spec = GEM_SPECS[id];
    const meetsClears = clearCount >= spec.requiredUnitClears;
    const meetsAce =
      typeof spec.requiredAceUnits === 'number' && aceCount >= spec.requiredAceUnits;
    if (meetsClears || meetsAce) {
      if (!prevSet.has(id)) {
        newlyDecrypted.push(spec);
      }
      nextSet.add(id);
    }
  }

  const allUnlocked = SECRET_GEM_ORDER.filter((id) => nextSet.has(id));
  return { allUnlocked, newlyDecrypted };
}

function createInitialGemVault(accountId: string): GemVaultData {
  const safeId = sanitizeAccountId(accountId);
  // Strict isolation: 'test' seeds 2/7 secret gems decrypted + 5/7 visibly SEALED (total 16 gems)
  if (safeId === 'test') {
    const now = Date.now();
    return {
      balances: {
        emerald: 4,
        sapphire: 3,
        amber: 3,
        coral: 2,
        core: 1,
        prism_violet: 2,
        prism_gold: 1,
        prism_obsidian: 0,
        prism_rose: 0,
        prism_jade: 0,
        prism_platinum: 0,
        prism_aurora: 0,
      },
      totalEarned: 16,
      totalRedeemedCount: 0,
      redeemedItemIds: [],
      clearedUnitSectors: ['U1', 'U2'],
      aceUnitSectors: ['U1'],
      unlockedSecretGemIds: ['prism_violet', 'prism_gold'],
      recentLog: [
        { at: now - 1_800_000, type: 'earn', label: '解密绝密宝石 · 日冕曜金体 (+1)' },
        { at: now - 3_600_000, type: 'earn', label: '六幕单元总攻通关 · +1 天枢核心冰晶' },
        { at: now - 7_200_000, type: 'earn', label: '语法构装工坊 · +2 翠棱语法晶' },
      ],
    };
  }
  // 'cc', 'aaa', and all fresh accounts start strictly at 0 gems & 0/7 secret unlocked!
  return {
    balances: emptyBalance(),
    totalEarned: 0,
    totalRedeemedCount: 0,
    redeemedItemIds: [],
    clearedUnitSectors: [],
    aceUnitSectors: [],
    unlockedSecretGemIds: [],
    recentLog: [],
  };
}

export function loadGemVault(accountId: string): GemVaultData {
  const safeId = sanitizeAccountId(accountId);
  const fallback = createInitialGemVault(safeId);
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(storageKeyFor(safeId));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<GemVaultData> | null;
    if (!parsed || typeof parsed !== 'object') return fallback;

    const balances = sanitizeBalance(parsed.balances);
    const redeemedItemIds = Array.isArray(parsed.redeemedItemIds)
      ? Array.from(
          new Set(
            parsed.redeemedItemIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
          )
        )
      : [];

    const clearedUnitSectors = sanitizeSectors(parsed.clearedUnitSectors);
    const aceUnitSectors = sanitizeSectors(parsed.aceUnitSectors);
    const parsedSecrets = sanitizeSecretIds(parsed.unlockedSecretGemIds);
    const { allUnlocked } = computeEligibleSecretIds(
      clearedUnitSectors,
      aceUnitSectors,
      parsedSecrets
    );

    const recentLog = Array.isArray(parsed.recentLog)
      ? parsed.recentLog
          .filter(
            (entry): entry is GemVaultData['recentLog'][number] =>
              Boolean(entry) &&
              typeof entry.at === 'number' &&
              (entry.type === 'earn' || entry.type === 'redeem' || entry.type === 'synth') &&
              typeof entry.label === 'string'
          )
          .slice(0, MAX_RECENT_LOG)
      : [];

    return {
      balances,
      totalEarned: Math.max(0, Math.floor(Number(parsed.totalEarned) || 0)),
      totalRedeemedCount: Math.max(0, Math.floor(Number(parsed.totalRedeemedCount) || 0)),
      redeemedItemIds,
      clearedUnitSectors,
      aceUnitSectors,
      unlockedSecretGemIds: allUnlocked,
      recentLog,
    };
  } catch {
    return fallback;
  }
}

export function saveGemVault(accountId: string, data: GemVaultData): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const clearedUnitSectors = sanitizeSectors(data.clearedUnitSectors);
    const aceUnitSectors = sanitizeSectors(data.aceUnitSectors);
    const { allUnlocked } = computeEligibleSecretIds(
      clearedUnitSectors,
      aceUnitSectors,
      sanitizeSecretIds(data.unlockedSecretGemIds)
    );
    const clean: GemVaultData = {
      balances: sanitizeBalance(data.balances),
      totalEarned: Math.max(0, Math.floor(data.totalEarned || 0)),
      totalRedeemedCount: Math.max(0, Math.floor(data.totalRedeemedCount || 0)),
      redeemedItemIds: Array.from(new Set(data.redeemedItemIds || [])),
      clearedUnitSectors,
      aceUnitSectors,
      unlockedSecretGemIds: allUnlocked,
      recentLog: (data.recentLog || []).slice(0, MAX_RECENT_LOG),
    };
    window.localStorage.setItem(storageKeyFor(accountId), JSON.stringify(clean));
  } catch {
    // Ignore storage quota or private-mode restrictions cleanly
  }
}

export function isGemUnlocked(gemId: GemTypeId, vault: GemVaultData): boolean {
  const spec = GEM_SPECS[gemId];
  if (!spec) return false;
  if (spec.tier === 'base') return true;
  if (vault.unlockedSecretGemIds.includes(gemId)) return true;
  if (vault.clearedUnitSectors.length >= spec.requiredUnitClears) return true;
  if (
    typeof spec.requiredAceUnits === 'number' &&
    vault.aceUnitSectors.length >= spec.requiredAceUnits
  ) {
    return true;
  }
  return false;
}

export function syncGemUnlocksFromUnitClears(
  accountId: string,
  clearedSectors: SectorId[],
  aceSectors: SectorId[] = []
): { vault: GemVaultData; newlyDecrypted: GemSpec[] } {
  const prev = loadGemVault(accountId);
  const mergedCleared = sanitizeSectors([...prev.clearedUnitSectors, ...clearedSectors]);
  const mergedAce = sanitizeSectors([...prev.aceUnitSectors, ...aceSectors]);
  const { allUnlocked, newlyDecrypted } = computeEligibleSecretIds(
    mergedCleared,
    mergedAce,
    prev.unlockedSecretGemIds
  );

  const changed =
    newlyDecrypted.length > 0 ||
    mergedCleared.length !== prev.clearedUnitSectors.length ||
    mergedAce.length !== prev.aceUnitSectors.length;

  if (!changed) {
    return { vault: prev, newlyDecrypted: [] };
  }

  const now = Date.now();
  const decryptLogs = newlyDecrypted.map((spec) => ({
    at: now,
    type: 'earn' as const,
    label: `密档解密 · ${spec.name}`,
  }));

  const nextVault: GemVaultData = {
    ...prev,
    clearedUnitSectors: mergedCleared,
    aceUnitSectors: mergedAce,
    unlockedSecretGemIds: allUnlocked,
    recentLog: [...decryptLogs, ...prev.recentLog].slice(0, MAX_RECENT_LOG),
  };
  saveGemVault(accountId, nextVault);
  return { vault: nextVault, newlyDecrypted };
}

export function getNextLockedSecretGem(accountId: string): NextLockedSecretGemInfo | null {
  const vault = loadGemVault(accountId);
  const currentClears = vault.clearedUnitSectors.length;
  for (const id of SECRET_GEM_ORDER) {
    if (!isGemUnlocked(id, vault)) {
      const spec = GEM_SPECS[id];
      return {
        spec,
        currentClears,
        neededClears: spec.requiredUnitClears,
      };
    }
  }
  return null;
}

export function canAffordGemCost(balances: GemBalance, cost: Partial<GemBalance>): boolean {
  for (const id of GEM_ORDER) {
    const need = Math.max(0, Math.floor(Number(cost[id]) || 0));
    if (need > (balances[id] || 0)) {
      return false;
    }
  }
  return true;
}

export function getGemSummary(accountId: string): {
  balances: GemBalance;
  totalCount: number;
  totalEarned: number;
  totalRedeemedCount: number;
  redeemedItemIds: string[];
  canSynthesizeCore: boolean;
  recentLog: GemVaultData['recentLog'];
  unlockedSecretGemIds: GemTypeId[];
  unlockedSecretCount: number;
  totalSecretCount: number;
  clearedUnitCount: number;
  nextLockedSecret: NextLockedSecretGemInfo | null;
} {
  const vault = loadGemVault(accountId);
  const b = vault.balances;
  const totalCount = GEM_ORDER.reduce((sum, id) => sum + (b[id] || 0), 0);
  const unlockedSecretGemIds = SECRET_GEM_ORDER.filter((id) => isGemUnlocked(id, vault));
  const currentClears = vault.clearedUnitSectors.length;
  let nextLockedSecret: NextLockedSecretGemInfo | null = null;
  for (const id of SECRET_GEM_ORDER) {
    if (!isGemUnlocked(id, vault)) {
      const spec = GEM_SPECS[id];
      nextLockedSecret = {
        spec,
        currentClears,
        neededClears: spec.requiredUnitClears,
      };
      break;
    }
  }

  return {
    balances: { ...b },
    totalCount,
    totalEarned: vault.totalEarned,
    totalRedeemedCount: vault.totalRedeemedCount,
    redeemedItemIds: [...vault.redeemedItemIds],
    canSynthesizeCore: canAffordGemCost(b, CORE_SYNTH_COST),
    recentLog: [...vault.recentLog],
    unlockedSecretGemIds,
    unlockedSecretCount: unlockedSecretGemIds.length,
    totalSecretCount: SECRET_GEM_ORDER.length,
    clearedUnitCount: currentClears,
    nextLockedSecret,
  };
}

/**
 * Awards frosted-glass & titanium gems STRICTLY from non-vocabulary learning sources.
 * Pure vocabulary actions are excluded at the TypeScript type boundary (`NonVocabGemSource`).
 * Passing a Unit 6-Act Total Assault (`source === 'unit_exam'` & `isUnitPassJackpot`) also
 * decrypts eligible hidden Secret Gems and awards `+1` of each newly decrypted secret gem!
 */
export function awardNonVocabGem(
  accountId: string,
  source: NonVocabGemSource,
  opts?: {
    count?: number;
    isUnitPassJackpot?: boolean;
    sectorId?: SectorId;
    scorePct?: number;
    trueMasteryBonus?: boolean;
  }
): {
  awarded: Partial<GemBalance>;
  totalAdded: number;
  primarySpec: GemSpec;
  vault: GemVaultData;
  newlyDecrypted: GemSpec[];
} {
  const prev = loadGemVault(accountId);
  const nextBalances: GemBalance = { ...prev.balances };
  const awarded: Partial<GemBalance> = {};
  let nextCleared = [...prev.clearedUnitSectors];
  let nextAce = [...prev.aceUnitSectors];
  let nextUnlockedSecrets = [...prev.unlockedSecretGemIds];
  let newlyDecrypted: GemSpec[] = [];
  let primarySpec: GemSpec;
  let logLabel: string;

  if (source === 'unit_exam' && opts?.isUnitPassJackpot) {
    if (opts.sectorId && VALID_SECTORS.has(opts.sectorId)) {
      nextCleared = sanitizeSectors([...nextCleared, opts.sectorId]);
      if ((opts.scorePct ?? 0) >= 95) {
        nextAce = sanitizeSectors([...nextAce, opts.sectorId]);
      }
    }
    const sync = computeEligibleSecretIds(nextCleared, nextAce, nextUnlockedSecrets);
    nextUnlockedSecrets = sync.allUnlocked;
    newlyDecrypted = sync.newlyDecrypted;

    awarded.core = 1 + (opts.trueMasteryBonus ? 1 : 0);
    awarded.emerald = 2;
    awarded.sapphire = 2;
    awarded.amber = 2;
    awarded.coral = 2;
    nextBalances.core += awarded.core;
    nextBalances.emerald += 2;
    nextBalances.sapphire += 2;
    nextBalances.amber += 2;
    nextBalances.coral += 2;

    if (newlyDecrypted.length > 0) {
      for (const sec of newlyDecrypted) {
        awarded[sec.id] = (awarded[sec.id] || 0) + 1;
        nextBalances[sec.id] += 1;
      }
      primarySpec = newlyDecrypted[newlyDecrypted.length - 1];
      logLabel = `六幕单元总攻达标 · 解密「${primarySpec.name}」+ 天枢冰晶与四色棱晶`;
    } else {
      // Repeat clear bonus: +1 of the highest unlocked secret gem if at least 1 is decrypted
      if (nextUnlockedSecrets.length > 0) {
        const highestSecret = nextUnlockedSecrets[nextUnlockedSecrets.length - 1];
        awarded[highestSecret] = (awarded[highestSecret] || 0) + 1;
        nextBalances[highestSecret] += 1;
      }
      primarySpec = GEM_SPECS.core;
      logLabel = '六幕单元总攻达标 · +1 天枢核心冰晶 + 四色棱晶各 2 枚';
    }
  } else {
    const safeCount =
      Math.max(1, Math.min(20, Math.floor(opts?.count ?? 1))) + (opts?.trueMasteryBonus ? 1 : 0);
    const gemId: GemTypeId = source === 'unit_exam' ? 'core' : SOURCE_TO_GEM[source];
    awarded[gemId] = safeCount;
    nextBalances[gemId] += safeCount;
    primarySpec = GEM_SPECS[gemId];
    logLabel = `${primarySpec.sourceLabel} · +${safeCount} ${primarySpec.name}`;
  }

  const totalAdded = GEM_ORDER.reduce((sum, id) => sum + (awarded[id] || 0), 0);

  const nextVault: GemVaultData = {
    balances: nextBalances,
    totalEarned: prev.totalEarned + totalAdded,
    totalRedeemedCount: prev.totalRedeemedCount,
    redeemedItemIds: [...prev.redeemedItemIds],
    clearedUnitSectors: nextCleared,
    aceUnitSectors: nextAce,
    unlockedSecretGemIds: nextUnlockedSecrets,
    recentLog: [
      { at: Date.now(), type: 'earn' as const, label: logLabel },
      ...prev.recentLog,
    ].slice(0, MAX_RECENT_LOG),
  };

  saveGemVault(accountId, nextVault);
  return { awarded, totalAdded, primarySpec, vault: nextVault, newlyDecrypted };
}

/**
 * Redeems a top-tier equipment item from `GEM_EXCHANGE_CATALOG` by deducting exact gem cost.
 */
export function redeemGemItem(
  accountId: string,
  itemId: string
): { ok: boolean; reason?: string; item?: GemExchangeItemSpec; vault: GemVaultData } {
  const prev = loadGemVault(accountId);
  const item = GEM_EXCHANGE_CATALOG.find((x) => x.id === itemId);
  if (!item) {
    return { ok: false, reason: '未找到对应的装备兑换条目', vault: prev };
  }
  if (!item.repeatable && prev.redeemedItemIds.includes(item.id)) {
    return { ok: false, reason: '该传说典藏装备已收入囊中，无需重复兑换', item, vault: prev };
  }
  if (!canAffordGemCost(prev.balances, item.cost)) {
    return { ok: false, reason: '所需钛金宝石不足，完成语法/听力/阅读/写作或六幕总攻即可获取', item, vault: prev };
  }

  const nextBalances: GemBalance = { ...prev.balances };
  for (const id of GEM_ORDER) {
    const need = Math.max(0, Math.floor(Number(item.cost[id]) || 0));
    nextBalances[id] = Math.max(0, nextBalances[id] - need);
  }

  const nextRedeemedIds = prev.redeemedItemIds.includes(item.id)
    ? [...prev.redeemedItemIds]
    : [...prev.redeemedItemIds, item.id];

  const nextVault: GemVaultData = {
    balances: nextBalances,
    totalEarned: prev.totalEarned,
    totalRedeemedCount: prev.totalRedeemedCount + 1,
    redeemedItemIds: nextRedeemedIds,
    clearedUnitSectors: [...prev.clearedUnitSectors],
    aceUnitSectors: [...prev.aceUnitSectors],
    unlockedSecretGemIds: [...prev.unlockedSecretGemIds],
    recentLog: [
      { at: Date.now(), type: 'redeem' as const, label: `兑换装备 · ${item.name}` },
      ...prev.recentLog,
    ].slice(0, MAX_RECENT_LOG),
  };

  saveGemVault(accountId, nextVault);
  return { ok: true, item, vault: nextVault };
}

/**
 * Synthesizes +1 Tianshu Core Icosahedron (`core`) from 2 each of the 4 non-vocab prisms
 * (`emerald: 2, sapphire: 2, amber: 2, coral: 2`).
 */
export function synthesizeCoreGem(accountId: string): {
  ok: boolean;
  reason?: string;
  vault: GemVaultData;
} {
  const prev = loadGemVault(accountId);
  if (!canAffordGemCost(prev.balances, CORE_SYNTH_COST)) {
    return {
      ok: false,
      reason: '需要翠棱、沧蓝、琥珀、绯红四色宝石各 2 枚方可共鸣合成天枢核心冰晶',
      vault: prev,
    };
  }

  const nextBalances: GemBalance = {
    ...prev.balances,
    emerald: prev.balances.emerald - 2,
    sapphire: prev.balances.sapphire - 2,
    amber: prev.balances.amber - 2,
    coral: prev.balances.coral - 2,
    core: prev.balances.core + 1,
  };

  const nextVault: GemVaultData = {
    balances: nextBalances,
    totalEarned: prev.totalEarned + 1,
    totalRedeemedCount: prev.totalRedeemedCount,
    redeemedItemIds: [...prev.redeemedItemIds],
    clearedUnitSectors: [...prev.clearedUnitSectors],
    aceUnitSectors: [...prev.aceUnitSectors],
    unlockedSecretGemIds: [...prev.unlockedSecretGemIds],
    recentLog: [
      { at: Date.now(), type: 'synth' as const, label: '四晶共鸣合成 · +1 天枢核心冰晶' },
      ...prev.recentLog,
    ].slice(0, MAX_RECENT_LOG),
  };

  saveGemVault(accountId, nextVault);
  return { ok: true, vault: nextVault };
}

/**
 * Awards gems for 4-subject mastery challenges (Math / Physics / Chinese / History).
 * - Score >= 90 awards +1 signature ace gem (`prism_jade` / `prism_violet` / `coral` / `prism_gold`)
 *   PLUS +2 base gems (`emerald` / `sapphire` / `amber`).
 * - Score 60-89 awards +1 base gem.
 */
export function awardSubjectGem(
  accountId: string,
  source: SubjectGemSource,
  score: number
): {
  awarded: Partial<GemBalance>;
  totalAdded: number;
  primarySpec: GemSpec;
  vault: GemVaultData;
} {
  const prev = loadGemVault(accountId);
  const cfg = SUBJECT_GEM_REWARD_MAP[source];
  const safeScore = Math.max(0, Math.min(100, Math.round(score)));
  const nextBalances: GemBalance = { ...prev.balances };
  const awarded: Partial<GemBalance> = {};

  if (safeScore >= 90) {
    awarded[cfg.aceGem] = (awarded[cfg.aceGem] || 0) + 1;
    awarded[cfg.baseGem] = (awarded[cfg.baseGem] || 0) + 2;
    nextBalances[cfg.aceGem] += 1;
    nextBalances[cfg.baseGem] += 2;
  } else if (safeScore >= 60) {
    awarded[cfg.baseGem] = (awarded[cfg.baseGem] || 0) + 1;
    nextBalances[cfg.baseGem] += 1;
  }

  const totalAdded = GEM_ORDER.reduce((sum, id) => sum + (awarded[id] || 0), 0);
  const primaryGemId: GemTypeId = safeScore >= 90 ? cfg.aceGem : cfg.baseGem;
  const primarySpec = GEM_SPECS[primaryGemId];

  if (totalAdded === 0) {
    return { awarded, totalAdded: 0, primarySpec, vault: prev };
  }

  const label =
    safeScore >= 90
      ? `${cfg.label} 90+ 认证 · +1 ${GEM_SPECS[cfg.aceGem].name} +2 ${GEM_SPECS[cfg.baseGem].name}`
      : `${cfg.label}达标 · +1 ${GEM_SPECS[cfg.baseGem].name}`;

  const nextVault: GemVaultData = {
    balances: nextBalances,
    totalEarned: prev.totalEarned + totalAdded,
    totalRedeemedCount: prev.totalRedeemedCount,
    redeemedItemIds: [...prev.redeemedItemIds],
    clearedUnitSectors: [...prev.clearedUnitSectors],
    aceUnitSectors: [...prev.aceUnitSectors],
    unlockedSecretGemIds: [...prev.unlockedSecretGemIds],
    recentLog: [{ at: Date.now(), type: 'earn' as const, label }, ...prev.recentLog].slice(
      0,
      MAX_RECENT_LOG
    ),
  };

  saveGemVault(accountId, nextVault);
  return { awarded, totalAdded, primarySpec, vault: nextVault };
}

/**
 * Spends gems as unified currency to unlock 3D Battlefield Maps, Dynamic Weathers,
 * or 3D Tactical Vehicles once their 90+ mastery prerequisite is met.
 * Supports either a flat total gem count (number) or a typed `Partial<GemBalance>` cost.
 */
export function spendGemsForWorldAsset(
  accountId: string,
  gemCost: number | Partial<GemBalance>,
  assetLabel?: string
): {
  ok: boolean;
  reason?: string;
  vault: GemVaultData;
} {
  const prev = loadGemVault(accountId);
  const nextBalances: GemBalance = { ...prev.balances };

  if (typeof gemCost === 'number') {
    const need = Math.max(0, Math.floor(gemCost));
    if (need === 0) {
      return { ok: true, vault: prev };
    }
    const totalAvailable = GEM_ORDER.reduce((sum, id) => sum + (prev.balances[id] || 0), 0);
    if (totalAvailable < need) {
      return {
        ok: false,
        reason: `宝石总数不足（需要 ${need} 枚，当前拥有 ${totalAvailable} 枚）`,
        vault: prev,
      };
    }
    let remaining = need;
    for (const id of GEM_ORDER) {
      if (remaining <= 0) break;
      const have = nextBalances[id] || 0;
      if (have > 0) {
        const take = Math.min(have, remaining);
        nextBalances[id] = have - take;
        remaining -= take;
      }
    }
  } else {
    if (!canAffordGemCost(prev.balances, gemCost)) {
      return {
        ok: false,
        reason: '所需宝石不足，完成五科 90+ 闯关或六幕总攻即可获取',
        vault: prev,
      };
    }
    for (const id of GEM_ORDER) {
      const need = Math.max(0, Math.floor(Number(gemCost[id]) || 0));
      nextBalances[id] = Math.max(0, nextBalances[id] - need);
    }
  }

  const nextVault: GemVaultData = {
    balances: nextBalances,
    totalEarned: prev.totalEarned,
    totalRedeemedCount: prev.totalRedeemedCount + 1,
    redeemedItemIds: [...prev.redeemedItemIds],
    clearedUnitSectors: [...prev.clearedUnitSectors],
    aceUnitSectors: [...prev.aceUnitSectors],
    unlockedSecretGemIds: [...prev.unlockedSecretGemIds],
    recentLog: [
      {
        at: Date.now(),
        type: 'redeem' as const,
        label: assetLabel ? `解锁战区资产 · ${assetLabel}` : '兑换战区地图 / 天气 / 载具',
      },
      ...prev.recentLog,
    ].slice(0, MAX_RECENT_LOG),
  };

  saveGemVault(accountId, nextVault);
  return { ok: true, vault: nextVault };
}

