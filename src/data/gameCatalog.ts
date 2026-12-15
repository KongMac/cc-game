import type { BaseBuildingDef, GearDef, LootItem, LootRarity, MaterialType } from '../types/game';

export const RARITY_META: Record<
  LootRarity,
  { label: string; color: string; bg: string; multiplier: number }
> = {
  common: { label: '白 · 普通件', color: '#cbd5e1', bg: 'rgba(203,213,225,0.12)', multiplier: 1 },
  uncommon: { label: '绿 · 实用件', color: '#34d399', bg: 'rgba(52,211,153,0.14)', multiplier: 1.4 },
  rare: { label: '蓝 · 精良件', color: '#38bdf8', bg: 'rgba(56,189,248,0.15)', multiplier: 2.0 },
  epic: { label: '橙 · 史诗件', color: '#fb923c', bg: 'rgba(251,146,60,0.16)', multiplier: 3.0 },
  legendary: { label: '金 · 传说件', color: '#facc15', bg: 'rgba(250,204,21,0.18)', multiplier: 4.5 },
  mythic: { label: '红 · 大红绝密', color: '#f43f5e', bg: 'rgba(244,63,94,0.20)', multiplier: 7.5 },
};

export const MATERIAL_META: Record<
  MaterialType,
  { name: string; color: string; short: string; emoji: string }
> = {
  stone: { name: '黑曜原石', color: '#94a3b8', short: '原石', emoji: '🪨' },
  iron: { name: '精炼铁锭', color: '#e2e8f0', short: '铁锭', emoji: '🔩' },
  redstone: { name: '红石能量', color: '#ef4444', short: '红石', emoji: '🔴' },
  lapis: { name: '附魔青金石', color: '#38bdf8', short: '青金石', emoji: '🔷' },
  diamond: { name: '高纯钻石', color: '#22d3ee', short: '钻石', emoji: '💎' },
  netherite: { name: '下界合金', color: '#f59e0b', short: '合金', emoji: '🛡️' },
};

/** Honor of Kings Inspired Rank Ladder */
export interface RankTier {
  name: string;
  enName: string;
  color: string;
  starsRequired: number;
  badgeCode: string;
}

export const RANK_LADDER: RankTier[] = [
  { name: '倔强青铜', enName: 'BRONZE', color: '#cd7f32', starsRequired: 3, badgeCode: 'I' },
  { name: '秩序白银', enName: 'SILVER', color: '#cbd5e1', starsRequired: 3, badgeCode: 'II' },
  { name: '荣耀黄金', enName: 'GOLD', color: '#eab308', starsRequired: 4, badgeCode: 'III' },
  { name: '尊贵铂金', enName: 'PLATINUM', color: '#38bdf8', starsRequired: 4, badgeCode: 'IV' },
  { name: '永恒钻石', enName: 'DIAMOND', color: '#2dd4bf', starsRequired: 5, badgeCode: 'V' },
  { name: '至尊星耀', enName: 'MASTER', color: '#fb923c', starsRequired: 5, badgeCode: 'VI' },
  { name: '最强王者', enName: 'GRANDMASTER', color: '#f43f5e', starsRequired: 99, badgeCode: 'VII' },
];

/** Delta Force Inspired Extraction Loot Pool (White → Red "大红") */
export const LOOT_POOL: LootItem[] = [
  { id: 'lt-c1', name: '磨损词卡芯片', enName: 'Worn Flashcard', rarity: 'common', value: 1200, icon: '💾', lore: '从哨站搜出的基础词汇存储片。' },
  { id: 'lt-c2', name: '干电池模块', enName: 'Tactical Battery', rarity: 'common', value: 1500, icon: '🔋', lore: '给语音发声装置供电的军用电池。' },
  { id: 'lt-u1', name: '战术笔记U盘', enName: 'Intel USB Drive', rarity: 'uncommon', value: 3200, icon: '🔌', lore: '收录了初一不规则动词变形表的加密U盘。' },
  { id: 'lt-u2', name: '加密语法插板', enName: 'Grammar Plate', rarity: 'uncommon', value: 3800, icon: '📟', lore: '内置时态判定算法的战术电路板。' },
  { id: 'lt-r1', name: '激光测距词典镜', enName: 'Lexicon Scope', rarity: 'rare', value: 7500, icon: '🔭', lore: '可瞬间锁定完形填空转折线索的光学瞄具。' },
  { id: 'lt-r2', name: '军用卫星电台', enName: 'Satcom Relay', rarity: 'rare', value: 8800, icon: '📡', lore: '用于破译长难句阅读理解的加密通信仪。' },
  { id: 'lt-e1', name: '黄金语法核心', enName: 'Amber Syntax Core', rarity: 'epic', value: 18000, icon: '⚙️', lore: '高价值军工级主控芯片，含全套八上语法矩阵。' },
  { id: 'lt-e2', name: '特级防弹安全盒', enName: 'Titanium Case', rarity: 'epic', value: 21000, icon: '💼', lore: '顶级特工随身携带的机密情报手提箱。' },
  { id: 'lt-l1', name: '曼德尔词境方砖', enName: 'Mandel Lexicon Brick', rarity: 'legendary', value: 48000, icon: '🟨', lore: '三角洲绝密实验室产物！内藏 500 个期末高频词的量子矩阵。', isMythicCollectible: true },
  { id: 'lt-l2', name: '皇家金箔写作徽章', enName: 'Band-15 Gold Seal', rarity: 'legendary', value: 56000, icon: '🏅', lore: '象征考场满分英语作文的稀有纯金勋章。', isMythicCollectible: true },
  { id: 'lt-m1', name: '非洲之心·红晶词核', enName: 'Heart of Lexicon', rarity: 'mythic', value: 128000, icon: '💎', lore: '【大红绝密】极其稀有的红钻情报核心！只有连击破译或通关写作Boss才可能现身。', isMythicCollectible: true },
  { id: 'lt-m2', name: '国际名校绝密通行芯', enName: 'Global Academy Key', rarity: 'mythic', value: 168000, icon: '🔥', lore: '【大红绝密】北京国际高中冲刺终极战利品，收藏价值无价！', isMythicCollectible: true },
  { id: 'lt-m3', name: '下界红石方舟核心', enName: 'Netherite Ark Core', rarity: 'mythic', value: 198000, icon: '🟥', lore: '【大红绝密】融合三角洲黑科技与方块世界最高工艺的传世奇物。', isMythicCollectible: true },
];

/** Minecraft-Inspired Voxel Tactical Base Buildings */
export const BASE_BUILDINGS: BaseBuildingDef[] = [
  {
    id: 'watchtower',
    name: '战术指挥哨塔',
    enName: 'Command Watchtower',
    description: '高耸的黑曜石瞭望塔，实时监控考前倒计时与物资爆率。',
    buffLabel: '每级 +8% 撤离哈夫币收益',
    icon: '🗼',
    color: '#e5a93c',
    maxLevel: 5,
    baseCost: { stone: 6, iron: 3 },
    coinCost: 4000,
  },
  {
    id: 'enchant_table',
    name: '附魔词典台',
    enName: 'Lexicon Enchant Table',
    description: '由青金石驱动的附魔台，大幅提升高稀有度“大红”掉落概率。',
    buffLabel: '每级 +10% 稀有/大红爆率',
    icon: '📖',
    color: '#38bdf8',
    maxLevel: 5,
    baseCost: { stone: 4, lapis: 4, diamond: 1 },
    coinCost: 6500,
  },
  {
    id: 'redstone_lab',
    name: '红石语法工坊',
    enName: 'Redstone Syntax Lab',
    description: '自动化红石逻辑电路，每局行动提供额外的「语义透视雷达」充能。',
    buffLabel: '每2级 +1 局内雷达扫描次数',
    icon: '⚡',
    color: '#ef4444',
    maxLevel: 4,
    baseCost: { iron: 4, redstone: 5 },
    coinCost: 5500,
  },
  {
    id: 'armor_forge',
    name: '合金护甲熔炉',
    enName: 'Alloy Armor Forge',
    description: '锻造高防弹插板，提高特战干员局内生命上限，抗错容错更稳。',
    buffLabel: '每级 +15 局内最大生命值',
    icon: '🛡️',
    color: '#2dd48a',
    maxLevel: 5,
    baseCost: { stone: 5, iron: 6 },
    coinCost: 5000,
  },
  {
    id: 'helipad',
    name: '钻石撤离停机坪',
    enName: 'Extraction Helipad',
    description: '升级直升机安全箱扩容舱，即便撤离受挫也能保住更多顶级大红！',
    buffLabel: '建造即 +1 安全箱保护格（满级+2）',
    icon: '🚁',
    color: '#22d3ee',
    maxLevel: 3,
    baseCost: { iron: 8, diamond: 3, netherite: 1 },
    coinCost: 12000,
  },
  {
    id: 'monument',
    name: '王者荣耀纪念碑',
    enName: 'Rank Glory Monument',
    description: '镌刻当前排位段位与 30 天逆袭战绩的基地地标建筑。',
    buffLabel: '每级 +12% 排位经验获取',
    icon: '🏆',
    color: '#facc15',
    maxLevel: 5,
    baseCost: { stone: 8, diamond: 2, netherite: 1 },
    coinCost: 9000,
  },
];

/** 3x3 Crafting Table Loadout Gear */
export const GEAR_CATALOG: GearDef[] = [
  {
    id: 'wp-basic',
    slot: 'weapon',
    name: '制式碳钢词典枪',
    rarity: 'common',
    description: '新兵标配战术步枪，稳健开启词境突围。',
    hpBonus: 0,
    scannerBonus: 0,
    lootLuckBonus: 0,
    coinBonusPct: 0,
    safeBoxBonus: 0,
    recipe: {},
    coinCost: 0,
  },
  {
    id: 'wp-iron',
    slot: 'weapon',
    name: '精铁狙击词镜 M4',
    rarity: 'rare',
    description: '搭载高频词汇激光瞄具，连击掉落品质显著提升。',
    hpBonus: 0,
    scannerBonus: 1,
    lootLuckBonus: 12,
    coinBonusPct: 10,
    safeBoxBonus: 0,
    recipe: { iron: 8, redstone: 4 },
    coinCost: 8000,
  },
  {
    id: 'wp-diamond',
    slot: 'weapon',
    name: '附魔钻石破译狙 AWM',
    rarity: 'legendary',
    description: '融合青金石附魔与钻石枪管，极大提升金/红绝密件掉率！',
    hpBonus: 10,
    scannerBonus: 2,
    lootLuckBonus: 28,
    coinBonusPct: 25,
    safeBoxBonus: 0,
    recipe: { diamond: 6, lapis: 8, netherite: 2 },
    coinCost: 26000,
  },
  {
    id: 'ar-basic',
    slot: 'armor',
    name: '轻型凯夫拉战术背心',
    rarity: 'common',
    description: '基础防护插板，提供标准 100 点生命值。',
    hpBonus: 0,
    scannerBonus: 0,
    lootLuckBonus: 0,
    coinBonusPct: 0,
    safeBoxBonus: 0,
    recipe: {},
    coinCost: 0,
  },
  {
    id: 'ar-iron',
    slot: 'armor',
    name: '重型精铁防弹护甲',
    rarity: 'rare',
    description: '厚实合金插板，答错时大幅提高容错率。',
    hpBonus: 30,
    scannerBonus: 0,
    lootLuckBonus: 5,
    coinBonusPct: 5,
    safeBoxBonus: 0,
    recipe: { stone: 10, iron: 10 },
    coinCost: 9000,
  },
  {
    id: 'ar-netherite',
    slot: 'armor',
    name: '下界合金泰坦重甲',
    rarity: 'mythic',
    description: '终极防爆重甲！+60 最大生命值并额外扩充安全箱。',
    hpBonus: 60,
    scannerBonus: 1,
    lootLuckBonus: 15,
    coinBonusPct: 15,
    safeBoxBonus: 1,
    recipe: { diamond: 5, netherite: 4, iron: 12 },
    coinCost: 35000,
  },
  {
    id: 'gd-basic',
    slot: 'gadget',
    name: '单格标准安全箱',
    rarity: 'common',
    description: '可无损保护 1 件最高价值战利品。',
    hpBonus: 0,
    scannerBonus: 0,
    lootLuckBonus: 0,
    coinBonusPct: 0,
    safeBoxBonus: 0,
    recipe: {},
    coinCost: 0,
  },
  {
    id: 'gd-radar',
    slot: 'gadget',
    name: '红石全息语义雷达',
    rarity: 'epic',
    description: '每局 +2 次「语义透视雷达」，完形/阅读秒锁线索句！',
    hpBonus: 0,
    scannerBonus: 2,
    lootLuckBonus: 10,
    coinBonusPct: 10,
    safeBoxBonus: 1,
    recipe: { redstone: 10, lapis: 6, diamond: 3 },
    coinCost: 18000,
  },
];

export const COMBO_TITLES: Record<number, { en: string; zh: string; color: string }> = {
  1: { en: 'FIRST BLOOD', zh: '一血破冰', color: '#38bdf8' },
  2: { en: 'DOUBLE KILL', zh: '双杀连击', color: '#2dd48a' },
  3: { en: 'TRIPLE KILL', zh: '三连决胜', color: '#eab308' },
  4: { en: 'QUADRA KILL', zh: '四连超凡', color: '#fb923c' },
  5: { en: 'PENTAKILL', zh: '五连绝世', color: '#f43f5e' },
  7: { en: 'LEGENDARY', zh: '天下无双 · 超神', color: '#facc15' },
};
