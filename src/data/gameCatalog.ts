import type {
  BaseBuildingDef,
  GearDef,
  LootItem,
  LootRarity,
  MaterialType,
  PlayerState,
  WeaponSkinId,
} from '../types/game';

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
  redstone: { name: '赤能晶体', color: '#ef4444', short: '赤能', emoji: '🔴' },
  lapis: { name: '星蓝晶石', color: '#38bdf8', short: '星晶', emoji: '🔷' },
  diamond: { name: '高纯钻石', color: '#22d3ee', short: '钻石', emoji: '💎' },
  netherite: { name: '星钛合金', color: '#f59e0b', short: '星钛', emoji: '🛡️' },
};

/** Original Apex Lexicon Rank Ladder */
export interface RankTier {
  name: string;
  enName: string;
  color: string;
  starsRequired: number;
  badgeCode: string;
}

export const RANK_LADDER: RankTier[] = [
  { name: '苍穹青铜', enName: 'BRONZE', color: '#cd7f32', starsRequired: 3, badgeCode: 'I' },
  { name: '锋锐白银', enName: 'SILVER', color: '#cbd5e1', starsRequired: 3, badgeCode: 'II' },
  { name: '耀星黄金', enName: 'GOLD', color: '#eab308', starsRequired: 4, badgeCode: 'III' },
  { name: '苍穹铂金', enName: 'PLATINUM', color: '#38bdf8', starsRequired: 4, badgeCode: 'IV' },
  { name: '恒星钻石', enName: 'DIAMOND', color: '#2dd4bf', starsRequired: 5, badgeCode: 'V' },
  { name: '天穹星耀', enName: 'MASTER', color: '#fb923c', starsRequired: 5, badgeCode: 'VI' },
  { name: '苍穹统帅', enName: 'COMMANDER', color: '#f43f5e', starsRequired: 99, badgeCode: 'VII' },
];

/** Original Apex Lexicon Extraction Loot Pool (White → Red "绝密大红") */
export const LOOT_POOL: LootItem[] = [
  { id: 'lt-c1', name: '磨损词卡芯片', enName: 'Worn Flashcard', rarity: 'common', value: 1200, icon: '💾', lore: '从哨站搜出的基础词汇存储片。' },
  { id: 'lt-c2', name: '干电池模块', enName: 'Tactical Battery', rarity: 'common', value: 1500, icon: '🔋', lore: '给语音发声装置供电的军用电池。' },
  { id: 'lt-u1', name: '战术笔记U盘', enName: 'Intel USB Drive', rarity: 'uncommon', value: 3200, icon: '🔌', lore: '收录前哨核心不规则动词暗号的加密U盘。' },
  { id: 'lt-u2', name: '加密构装插板', enName: 'Syntax Plate', rarity: 'uncommon', value: 3800, icon: '📟', lore: '内置时态判定算法的战术电路板。' },
  { id: 'lt-r1', name: '激光测距词典镜', enName: 'Lexicon Scope', rarity: 'rare', value: 7500, icon: '🔭', lore: '可瞬间锁定密文补全转折线索的光学瞄具。' },
  { id: 'lt-r2', name: '军用卫星电台', enName: 'Satcom Relay', rarity: 'rare', value: 8800, icon: '📡', lore: '用于破译长难句情报解译的加密通信仪。' },
  { id: 'lt-e1', name: '黄金构装核心', enName: 'Amber Syntax Core', rarity: 'epic', value: 18000, icon: '⚙️', lore: '高价值军工级主控芯片，含全套星域构装矩阵。' },
  { id: 'lt-e2', name: '特级防弹安全盒', enName: 'Titanium Case', rarity: 'epic', value: 21000, icon: '💼', lore: '顶级特工随身携带的机密情报手提箱。' },
  { id: 'lt-l1', name: '量子词境方砖', enName: 'Quantum Lexicon Brick', rarity: 'legendary', value: 48000, icon: '🟨', lore: '苍穹绝密实验室产物！内藏 500 组高能词弹的量子矩阵。', isMythicCollectible: true },
  { id: 'lt-l2', name: '皇家金箔电报徽章', enName: 'Band-15 Gold Seal', rarity: 'legendary', value: 56000, icon: '🏅', lore: '象征战地电报 S 级满评的稀有纯金勋章。', isMythicCollectible: true },
  { id: 'lt-m1', name: '赤星之心 · 红晶词核', enName: 'Heart of Lexicon', rarity: 'mythic', value: 128000, icon: '💎', lore: '【大红绝密】极其稀有的红钻情报核心！只有连击破译或击败战区领主才可能现身。', isMythicCollectible: true },
  { id: 'lt-m2', name: '苍穹星域绝密通行芯', enName: 'Global Academy Key', rarity: 'mythic', value: 168000, icon: '🔥', lore: '【大红绝密】苍穹星域巅峰冲榜终极战利品，收藏价值无价！', isMythicCollectible: true },
  { id: 'lt-m3', name: '星钛赤能方舟核心', enName: 'Star-Titan Ark Core', rarity: 'mythic', value: 198000, icon: '🟥', lore: '【大红绝密】融合苍穹前沿科技与体素建筑工艺的传世奇物。', isMythicCollectible: true },
];

/** Voxel Tactical Base Buildings */
export const BASE_BUILDINGS: BaseBuildingDef[] = [
  {
    id: 'watchtower',
    name: '战术指挥哨塔',
    enName: 'Command Watchtower',
    description: '高耸的黑曜石瞭望塔，实时监控赛季倒计时与物资爆率。',
    buffLabel: '每级 +8% 撤离星盾币收益',
    icon: '🗼',
    color: '#e5a93c',
    maxLevel: 5,
    baseCost: { stone: 6, iron: 3 },
    coinCost: 4000,
  },
  {
    id: 'enchant_table',
    name: '星纹词典台',
    enName: 'Lexicon Rune Table',
    description: '由星蓝晶石驱动的星纹词典台，大幅提升高稀有度“绝密大红”掉落概率。',
    buffLabel: '每级 +10% 稀有/大红爆率',
    icon: '📖',
    color: '#38bdf8',
    maxLevel: 5,
    baseCost: { stone: 4, lapis: 4, diamond: 1 },
    coinCost: 6500,
  },
  {
    id: 'redstone_lab',
    name: '赤能构装工坊',
    enName: 'Crimson Syntax Lab',
    description: '自动化赤能晶体逻辑电路，每局行动提供额外的「语义透视雷达」充能。',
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
    name: '苍穹荣誉纪念碑',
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

export interface GearUnlockRequirement {
  prevWeaponId?: string;
  minWordsMastered?: number;
  minStagesCleared?: number;
  minBossDefeated?: number;
  minRankIndex?: number;
}

export interface GearRequirementCheck {
  key: string;
  label: string;
  detail: string;
  met: boolean;
}

export interface GearUnlockEvaluation {
  owned: boolean;
  canUnlock: boolean;
  coinsMet: boolean;
  materialsMet: boolean;
  milestonesMet: boolean;
  checks: GearRequirementCheck[];
  missingChecks: GearRequirementCheck[];
  summaryText: string;
}

export interface SkinUnlockGateEvaluation {
  owned: boolean;
  canAttempt: boolean;
  requiredStage: number;
  highestStageCleared: number;
  reason: string;
}

export type WeaponCategory =
  | '突击步枪'
  | '冲锋枪'
  | '霰弹枪'
  | '轻机枪'
  | '精准射手'
  | '狙击步枪'
  | '手枪副武'
  | '实验特战';

export interface WeaponCategoryMeta {
  id: WeaponCategory;
  label: string;
  icon: string;
}

export const WEAPON_CATEGORIES: WeaponCategoryMeta[] = [
  { id: '突击步枪', label: '突击步枪', icon: '🔫' },
  { id: '冲锋枪', label: '冲锋枪', icon: '⚡' },
  { id: '霰弹枪', label: '霰弹枪', icon: '💥' },
  { id: '轻机枪', label: '轻机枪', icon: '🔥' },
  { id: '精准射手', label: '精准射手', icon: '🎯' },
  { id: '狙击步枪', label: '狙击步枪', icon: '🔭' },
  { id: '手枪副武', label: '手枪副武', icon: '🛡️' },
  { id: '实验特战', label: '实验特战', icon: '🏹' },
];

export type WeaponSoundProfile =
  | 'rifle'
  | 'smg'
  | 'heavy'
  | 'sniper'
  | 'railgun'
  | 'excalibur'
  | 'sonic'
  | 'dragon'
  | 'lmg'
  | 'pistol'
  | 'bow';

export type WeaponModelVariant =
  | 'm4a1'
  | 'mp5'
  | 'vector_pulse'
  | 'hk416'
  | 'm870_dragon'
  | 'scarh'
  | 'k437_blade'
  | 'awm'
  | 'railgun'
  | 'ak_pattern'
  | 'bullpup'
  | 'lmg_belt'
  | 'pistol_heavy'
  | 'tactical_bow';

/** 3x3 Crafting Table & 3D Gunsmith Loadout Weapons (32 Original Apex Lexicon Learning-Synergized Arms across 8 Categories) */
export interface TacticalWeaponSpec {
  id: string;
  code: string;
  name: string;
  caliber: string;
  archetype: 'm4a1' | 'mp5' | 'hk416' | 'scarh' | 'awm' | 'railgun';
  modelVariant?: WeaponModelVariant;
  category: WeaponCategory;
  innovationTag: string;
  passiveTitle: string;
  passiveDesc: string;
  pelletCount?: number;
  ammoCapacity?: number;
  soundProfile?: WeaponSoundProfile;
  rarity: LootRarity;
  coinCost: number;
  coinBonusPct: number;
  recipe: Partial<Record<MaterialType, number>>;
  unlockReq?: GearUnlockRequirement;
  fireMode: string;
  bodyColor: string;
  accentColor: string;
  /** Pre-parsed numeric hex matching accentColor for zero-allocation 3D shader/material tinting */
  accentHex?: number;
  tracerColor: string;
  muzzleColor: string;
  recoilKick: number;
  burstCount: number;
  description: string;
}

export type WeaponDef = TacticalWeaponSpec;

export type WeaponFireSfxProfile =
  | 'm4a1'
  | 'mp5'
  | 'hk416'
  | 'scarh'
  | 'awm'
  | 'railgun'
  | 'vector_pulse'
  | 'm870_dragon'
  | 'k437_blade'
  | 'excalibur'
  | 'lmg_belt'
  | 'pistol'
  | 'deagle'
  | 'tactical_bow'
  | 'ak_pattern';

/**
 * Resolves each weapon to its most distinct `SFX.weaponFire(...)` acoustic signature
 * instead of collapsing rifles/SMGs/pistols into generic fallback labels.
 */
export function resolveWeaponFireProfile(
  wp?: Partial<Pick<TacticalWeaponSpec, 'id' | 'archetype' | 'modelVariant' | 'soundProfile' | 'category'>> | null
): WeaponFireSfxProfile {
  if (!wp) return 'm4a1';
  const id = (wp.id || '').toLowerCase();
  const variant = wp.modelVariant;
  const sp = wp.soundProfile;
  const arch = wp.archetype;

  // 1. Experimental / signature acoustics (most distinct first)
  if (id === 'wp-railgun' || sp === 'railgun' || variant === 'railgun' || arch === 'railgun') {
    return 'railgun';
  }
  if (id === 'spc-bow' || sp === 'bow' || variant === 'tactical_bow') {
    return 'tactical_bow';
  }
  if (id === 'k437_blade' || sp === 'excalibur' || variant === 'k437_blade') {
    return 'excalibur';
  }
  if (sp === 'dragon' || variant === 'm870_dragon' || wp.category === '霰弹枪') {
    return 'm870_dragon';
  }
  if (sp === 'lmg' || variant === 'lmg_belt' || wp.category === '轻机枪') {
    return 'lmg_belt';
  }

  // 2. Pistols: split heavy .50 AE Deagle (0.82x booming) vs 9mm tactical sidearm (1.0x crisp)
  if (id === 'pst-deagle') return 'deagle';
  if (sp === 'pistol' || variant === 'pistol_heavy' || wp.category === '手枪副武') {
    return arch === 'scarh' ? 'deagle' : 'pistol';
  }

  // 3. Sniper & Precision Marksman (distinct marksman crack vs suppressed VSS)
  if (id === 'dmr-vss' || id === 'ar-asval') return 'mp5';
  if (sp === 'sniper' || variant === 'awm' || arch === 'awm' || id === 'dmr-sr25') {
    return 'awm';
  }

  // 4. SMGs: split high-RPM pulse/Vector (1.12x) vs suppressed classic MP5/UZI (0.98x)
  if (sp === 'sonic' || variant === 'vector_pulse' || id === 'smg-p90' || id === 'smg-mp7') {
    return 'vector_pulse';
  }
  if (sp === 'smg' || variant === 'mp5' || arch === 'mp5' || wp.category === '冲锋枪') {
    return 'mp5';
  }

  // 5. Heavy 7.62 battle rifles vs crisp HK416/bullpup vs standard 5.56 M4 carbine
  if (variant === 'ak_pattern' || id === 'ar-akm' || id === 'dmr-sks') return 'ak_pattern';
  if (sp === 'heavy' || variant === 'scarh' || arch === 'scarh') return 'scarh';
  if (variant === 'hk416' || variant === 'bullpup' || arch === 'hk416') return 'hk416';
  return 'm4a1';
}

export function getWeaponAcousticTag(
  wp?: Partial<Pick<TacticalWeaponSpec, 'id' | 'archetype' | 'modelVariant' | 'soundProfile' | 'category'>> | null
): string {
  const p = resolveWeaponFireProfile(wp);
  switch (p) {
    case 'railgun':
      return '电磁磁轨脉冲';
    case 'tactical_bow':
      return '静音碳纤弓弦';
    case 'm870_dragon':
      return '12G 霰弹重轰';
    case 'lmg_belt':
      return '重型弹链连发';
    case 'awm':
      return '.338 栓狙重鸣';
    case 'deagle':
      return '.50 重型手炮';
    case 'pistol':
      return '9mm 战术短点';
    case 'vector_pulse':
      return '高射速脉冲冲锋';
    case 'mp5':
      return '消音低噪连射';
    case 'ak_pattern':
      return '7.62 钢壳重击';
    case 'scarh':
      return '7.62 战斗步枪';
    case 'hk416':
      return '特战高频点射';
    case 'excalibur':
      return '刃影精密射控';
    default:
      return '5.56 标准卡宾';
  }
}

export const TACTICAL_WEAPONS: TacticalWeaponSpec[] = [
  // ==================== 1. 突击步枪 (9) ====================
  {
    id: 'wp-basic',
    code: 'M4T-TAC',
    name: 'M4-T 战术突击步枪',
    caliber: '5.56×45mm Standard',
    archetype: 'm4a1',
    modelVariant: 'm4a1',
    category: '突击步枪',
    innovationTag: '稳定校准',
    passiveTitle: '稳态准星',
    passiveDesc: '首题答对即刻收紧准星扩散，稳定可控，是新兵开荒与日常打卡的可靠标配。',
    ammoCapacity: 30,
    soundProfile: 'rifle',
    rarity: 'common',
    coinCost: 0,
    coinBonusPct: 0,
    recipe: {},
    fireMode: '半自动精准点射',
    bodyColor: '#252d38',
    accentColor: '#e5a93c',
    accentHex: 0xe5a93c,
    tracerColor: '#fbbf24',
    muzzleColor: '#fde68a',
    recoilKick: 1.0,
    burstCount: 1,
    description: '制式全息红点突击步枪，稳定可靠，新兵开荒直接配发。',
  },
  {
    id: 'ar-car15',
    code: 'C15-OPS',
    name: 'C-15 战术卡宾步枪',
    caliber: '5.56×45mm Carbine',
    archetype: 'm4a1',
    modelVariant: 'm4a1',
    category: '突击步枪',
    innovationTag: '轻装快瞄',
    passiveTitle: '速启机动',
    passiveDesc: '短管轻量化卡宾枪身，开镜切换迅速，词汇速刷阶段连答 2 题缩短换弹冷却，赏金 +6%。',
    ammoCapacity: 30,
    soundProfile: 'rifle',
    rarity: 'common',
    coinCost: 8500,
    coinBonusPct: 6,
    recipe: { stone: 6, iron: 4 },
    unlockReq: {
      minWordsMastered: 8,
      minStagesCleared: 1,
    },
    fireMode: '机动点射卡宾',
    bodyColor: '#334155',
    accentColor: '#94a3b8',
    accentHex: 0x94a3b8,
    tracerColor: '#cbd5e1',
    muzzleColor: '#e2e8f0',
    recoilKick: 0.92,
    burstCount: 1,
    description: '苍穹经典轻装卡宾，开镜敏捷、后坐柔和，适合前期快节奏词汇突围，赏金 +6%！',
  },
  {
    id: 'ar-akm',
    code: 'AK47X-762',
    name: 'AK-47X 突击步枪',
    caliber: '7.62×39mm Steel',
    archetype: 'scarh',
    modelVariant: 'ak_pattern',
    category: '突击步枪',
    innovationTag: '铁血重击',
    passiveTitle: '钢芯穿甲',
    passiveDesc: '经典钢制机匣配弧形大弹匣，7.62 中口径单发压制力强劲，战术构装首答命中触发破甲加成，赏金 +11%。',
    ammoCapacity: 30,
    soundProfile: 'heavy',
    rarity: 'uncommon',
    coinCost: 16500,
    coinBonusPct: 11,
    recipe: { stone: 8, iron: 8 },
    unlockReq: {
      prevWeaponId: 'wp-basic',
      minWordsMastered: 18,
      minStagesCleared: 2,
    },
    fireMode: '7.62 重击点射',
    bodyColor: '#4a2e1f',
    accentColor: '#d97706',
    accentHex: 0xd97706,
    tracerColor: '#f59e0b',
    muzzleColor: '#fde68a',
    recoilKick: 1.38,
    burstCount: 1,
    description: '苍穹突围人气铁血 7.62 步枪，单发威力厚重、破甲扎实，赏金 +11%！',
  },
  {
    id: 'ar-qbz95',
    code: 'QB95-TAC',
    name: 'QB-95 无托步枪',
    caliber: '5.8×42mm Precision',
    archetype: 'hk416',
    modelVariant: 'bullpup',
    category: '突击步枪',
    innovationTag: '无托稳控',
    passiveTitle: '精准归零',
    passiveDesc: '紧凑无托重心后置，中距离点射弹道极稳；情报解译细节定位命中后强化弱点暴击判定，赏金 +14%。',
    ammoCapacity: 30,
    soundProfile: 'rifle',
    rarity: 'rare',
    coinCost: 24000,
    coinBonusPct: 14,
    recipe: { iron: 10, redstone: 6 },
    unlockReq: {
      prevWeaponId: 'ar-akm',
      minWordsMastered: 26,
      minStagesCleared: 3,
      minRankIndex: 1,
    },
    fireMode: '无托稳态三连点射',
    bodyColor: '#1e2b24',
    accentColor: '#10b981',
    accentHex: 0x10b981,
    tracerColor: '#34d399',
    muzzleColor: '#a7f3d0',
    recoilKick: 0.96,
    burstCount: 2,
    description: '制式 5.8mm 无托主力步枪，重心紧凑极易控枪，情报定位连胜输出拉满，赏金 +14%！',
  },
  {
    id: 'wp-iron',
    code: 'K416-GHOST',
    name: 'K-416 幽灵特战步枪',
    caliber: '5.56mm AP',
    archetype: 'hk416',
    modelVariant: 'hk416',
    category: '突击步枪',
    innovationTag: '三连破甲',
    passiveTitle: '幽灵三连',
    passiveDesc: '高频三连穿甲点射配战术激光，连击答对时提升稀有情报与补给爆率，赏金 +15%。',
    ammoCapacity: 32,
    soundProfile: 'rifle',
    rarity: 'rare',
    coinCost: 28000,
    coinBonusPct: 15,
    recipe: { iron: 12, redstone: 8 },
    unlockReq: {
      prevWeaponId: 'wp-mp5',
      minWordsMastered: 30,
      minStagesCleared: 3,
      minRankIndex: 1,
    },
    fireMode: '高频三连发穿甲点射',
    bodyColor: '#2c3543',
    accentColor: '#2dd48a',
    accentHex: 0x2dd48a,
    tracerColor: '#34d399',
    muzzleColor: '#a7f3d0',
    recoilKick: 1.15,
    burstCount: 3,
    description: '苍穹精锐干员主力步枪，自带战术激光与三连曳光弹，赏金 +15%！',
  },
  {
    id: 'ar-aug',
    code: 'AU77-OPT',
    name: 'AU-77 光学突击步枪',
    caliber: '5.56×45mm Optical',
    archetype: 'hk416',
    modelVariant: 'bullpup',
    category: '突击步枪',
    innovationTag: '一体光学',
    passiveTitle: '鹰眼锁距',
    passiveDesc: '自带高透一体光学瞄具与无托架构，密文补全上下文线索命中后远程点射几乎零下坠，赏金 +17%。',
    ammoCapacity: 30,
    soundProfile: 'rifle',
    rarity: 'rare',
    coinCost: 36000,
    coinBonusPct: 17,
    recipe: { iron: 14, redstone: 8, lapis: 4 },
    unlockReq: {
      prevWeaponId: 'ar-qbz95',
      minWordsMastered: 42,
      minStagesCleared: 4,
      minBossDefeated: 1,
      minRankIndex: 1,
    },
    fireMode: '光学精瞄中远点射',
    bodyColor: '#36422c',
    accentColor: '#84cc16',
    accentHex: 0x84cc16,
    tracerColor: '#bef264',
    muzzleColor: '#ecfccb',
    recoilKick: 0.94,
    burstCount: 2,
    description: '经典无托光学步枪，自带稳定中距瞄镜，密文线索连破稳居架枪位，赏金 +17%！',
  },
  {
    id: 'wp-scar',
    code: 'SCH-FDE',
    name: 'SC-H 沙漠重型战斗步枪',
    caliber: '7.62×51mm Heavy',
    archetype: 'scarh',
    modelVariant: 'scarh',
    category: '突击步枪',
    innovationTag: '重弹压制',
    passiveTitle: '重口径威慑',
    passiveDesc: '7.62 大口径重弹高单发破甲，战术构装/密文一次命中触发强冲击压制，赏金 +22%。',
    ammoCapacity: 24,
    soundProfile: 'heavy',
    rarity: 'epic',
    coinCost: 55000,
    coinBonusPct: 22,
    recipe: { iron: 18, redstone: 14, diamond: 4 },
    unlockReq: {
      prevWeaponId: 'wp-iron',
      minWordsMastered: 60,
      minStagesCleared: 6,
      minBossDefeated: 3,
      minRankIndex: 2,
    },
    fireMode: '重型大口径破甲弹',
    bodyColor: '#6f5c3e',
    accentColor: '#f59e0b',
    accentHex: 0xf59e0b,
    tracerColor: '#fb923c',
    muzzleColor: '#fed7aa',
    recoilKick: 1.5,
    burstCount: 1,
    description: '经典沙漠涂装 7.62 重步枪，震撼重音枪响与强后坐力，赏金 +22%！',
  },
  {
    id: 'ar-asval',
    code: 'AS9-SUB',
    name: 'AS-9 微声突击步枪',
    caliber: '9×39mm Subsonic AP',
    archetype: 'hk416',
    modelVariant: 'ak_pattern',
    category: '突击步枪',
    innovationTag: '微声穿甲',
    passiveTitle: '暗影渗入',
    passiveDesc: '一体亚音速消音管发射 9×39 穿甲重弹，高射速极低枪声，声呐侦听全中时激活暗影破甲暴击，赏金 +24%。',
    ammoCapacity: 25,
    soundProfile: 'smg',
    rarity: 'epic',
    coinCost: 64000,
    coinBonusPct: 24,
    recipe: { iron: 16, redstone: 14, lapis: 8, diamond: 5 },
    unlockReq: {
      prevWeaponId: 'wp-scar',
      minWordsMastered: 72,
      minStagesCleared: 7,
      minBossDefeated: 3,
      minRankIndex: 2,
    },
    fireMode: '亚音速微声高速连发',
    bodyColor: '#1c2633',
    accentColor: '#06b6d4',
    accentHex: 0x06b6d4,
    tracerColor: '#22d3ee',
    muzzleColor: '#cffafe',
    recoilKick: 1.05,
    burstCount: 3,
    description: '特种一体消音 9×39 穿甲步枪，近中距无声撕裂重甲，赏金 +24%！',
  },
  {
    id: 'k437_blade',
    code: 'K437-BLADE',
    name: 'K-437 · 圣光剑影步枪',
    caliber: '.300 Crest Match',
    archetype: 'hk416',
    modelVariant: 'k437_blade',
    category: '突击步枪',
    innovationTag: '剑意斩击',
    passiveTitle: '剑意连斩',
    passiveDesc: '苍穹典藏 K-437 骑士护手枪口与全息圣刃导轨；连答 3 题激活剑气光弧与花瓣斩杀，额外 +20% 破盾伤害！',
    ammoCapacity: 32,
    soundProfile: 'excalibur',
    rarity: 'epic',
    coinCost: 76000,
    coinBonusPct: 26,
    recipe: { redstone: 16, diamond: 7, netherite: 1 },
    unlockReq: {
      prevWeaponId: 'wp-scar',
      minWordsMastered: 85,
      minStagesCleared: 8,
      minBossDefeated: 4,
      minRankIndex: 3,
    },
    fireMode: '圣刃光弧精准点射',
    bodyColor: '#262b38',
    accentColor: '#facc15',
    accentHex: 0xfacc15,
    tracerColor: '#fef08a',
    muzzleColor: '#fde68a',
    recoilKick: 1.25,
    burstCount: 2,
    description: '苍穹典藏级 K-437 平台，骑士护手枪口+圣刃光轨，连答 3 题触发剑气破盾 +20%，赏金 +26%！',
  },

  // ==================== 2. 冲锋枪 (5) ====================
  {
    id: 'smg-uzi',
    code: 'UZ9-TAC',
    name: 'UZ-9 微型冲锋枪',
    caliber: '9×19mm Tactical',
    archetype: 'mp5',
    modelVariant: 'mp5',
    category: '冲锋枪',
    innovationTag: '极速贴脸',
    passiveTitle: '疾风速拼',
    passiveDesc: '超轻开放式枪机冲锋枪，机动灵活；高频 5 词速刷连对时射速层层叠加，赏金 +7%。',
    ammoCapacity: 35,
    soundProfile: 'smg',
    rarity: 'common',
    coinCost: 9500,
    coinBonusPct: 7,
    recipe: { stone: 5, iron: 5 },
    unlockReq: {
      minWordsMastered: 10,
      minStagesCleared: 1,
    },
    fireMode: '超高机动连射',
    bodyColor: '#2b313a',
    accentColor: '#60a5fa',
    accentHex: 0x60a5fa,
    tracerColor: '#93c5fd',
    muzzleColor: '#dbeafe',
    recoilKick: 0.78,
    burstCount: 2,
    description: '经典紧凑微型冲锋枪，轻量易上手，近距刷词突围节奏拉满，赏金 +7%！',
  },
  {
    id: 'wp-mp5',
    code: 'MP5S-OPS',
    name: 'MP-5S 暗夜消音冲锋枪',
    caliber: '9×19mm Subsonic',
    archetype: 'mp5',
    modelVariant: 'mp5',
    category: '冲锋枪',
    innovationTag: '消音连点',
    passiveTitle: '静音突袭',
    passiveDesc: '一体消音极速双连点射，快节奏辨词连击时有效压制近距巡逻兵，赏金 +10%。',
    ammoCapacity: 32,
    soundProfile: 'smg',
    rarity: 'uncommon',
    coinCost: 12000,
    coinBonusPct: 10,
    recipe: { iron: 6 },
    unlockReq: {
      minWordsMastered: 12,
      minStagesCleared: 1,
    },
    fireMode: '极速双连消音点射',
    bodyColor: '#1b2430',
    accentColor: '#38bdf8',
    accentHex: 0x38bdf8,
    tracerColor: '#38bdf8',
    muzzleColor: '#bae6fd',
    recoilKick: 0.72,
    burstCount: 2,
    description: '一体式消音枪管，极速双连点射，通关赏金 +10%！',
  },
  {
    id: 'vector_pulse',
    code: 'V45-SONIC',
    name: 'V-45 · 声波脉冲冲锋枪',
    caliber: '.45 Acoustic Pulse',
    archetype: 'mp5',
    modelVariant: 'vector_pulse',
    category: '冲锋枪',
    innovationTag: '声波共鸣',
    passiveTitle: '声波共振',
    passiveDesc: '下置垂直缓冲机身与发光声波均衡条随声纹律动；声呐侦听答对后射速与精准度瞬间飙升！',
    ammoCapacity: 40,
    soundProfile: 'sonic',
    rarity: 'uncommon',
    coinCost: 20000,
    coinBonusPct: 12,
    recipe: { iron: 9, redstone: 4 },
    unlockReq: {
      prevWeaponId: 'wp-mp5',
      minWordsMastered: 20,
      minStagesCleared: 2,
    },
    fireMode: '高射速声波脉冲连发',
    bodyColor: '#182433',
    accentColor: '#22d3ee',
    accentHex: 0x22d3ee,
    tracerColor: '#38bdf8',
    muzzleColor: '#a5f3fc',
    recoilKick: 0.62,
    burstCount: 3,
    description: '下置垂直缓冲结构配侧面发光声波条，声呐侦听命中激活声波超频，赏金 +12%！',
  },
  {
    id: 'smg-mp7',
    code: 'MP7X-PDW',
    name: 'MP-7X 穿甲冲锋枪',
    caliber: '4.6×30mm AP',
    archetype: 'mp5',
    modelVariant: 'vector_pulse',
    category: '冲锋枪',
    innovationTag: '微口径破甲',
    passiveTitle: '高速穿盾',
    passiveDesc: '4.6mm 高初速小口径穿甲弹撕裂轻型护甲；暗影悬赏靶向清零连胜激活射速穿透增益，赏金 +16%。',
    ammoCapacity: 40,
    soundProfile: 'smg',
    rarity: 'rare',
    coinCost: 34000,
    coinBonusPct: 16,
    recipe: { iron: 13, redstone: 9, lapis: 3 },
    unlockReq: {
      prevWeaponId: 'vector_pulse',
      minWordsMastered: 38,
      minStagesCleared: 4,
      minBossDefeated: 1,
      minRankIndex: 1,
    },
    fireMode: '4.6mm 高速穿甲连射',
    bodyColor: '#262e3d',
    accentColor: '#0ea5e9',
    accentHex: 0x0ea5e9,
    tracerColor: '#7dd3fc',
    muzzleColor: '#e0f2fe',
    recoilKick: 0.68,
    burstCount: 3,
    description: '特战防卫 PDW 冲锋枪，4.6mm 穿甲弹高速倾泻，暗影悬赏清零战力倍增，赏金 +16%！',
  },
  {
    id: 'smg-p90',
    code: 'PDW90-TR',
    name: 'PDW-90 水平弹匣冲锋枪',
    caliber: '5.7×28mm AP',
    archetype: 'mp5',
    modelVariant: 'bullpup',
    category: '冲锋枪',
    innovationTag: '50发顶置匣',
    passiveTitle: '续航风暴',
    passiveDesc: '标志性透明顶置 50 发大容量弹匣 + 无托机身，持久火力压制不间断，词弹耐力连击越打越稳，赏金 +21%。',
    ammoCapacity: 50,
    soundProfile: 'sonic',
    rarity: 'epic',
    coinCost: 52000,
    coinBonusPct: 21,
    recipe: { iron: 16, redstone: 12, lapis: 6, diamond: 3 },
    unlockReq: {
      prevWeaponId: 'smg-mp7',
      minWordsMastered: 58,
      minStagesCleared: 6,
      minBossDefeated: 2,
      minRankIndex: 2,
    },
    fireMode: '50发高容无托泼水',
    bodyColor: '#1e2636',
    accentColor: '#14b8a6',
    accentHex: 0x14b8a6,
    tracerColor: '#2dd4bf',
    muzzleColor: '#99f6e4',
    recoilKick: 0.64,
    burstCount: 3,
    description: '苍穹主力 50 发水平弹匣 PDW-90，超大续航与低后坐兼得，赏金 +21%！',
  },

  // ==================== 3. 霰弹枪 (3) ====================
  {
    id: 'm870_dragon',
    code: 'SG870-DRAGON',
    name: 'SG-870 · 龙息词阵霰弹枪',
    caliber: '12-Gauge Dragon Breath',
    archetype: 'scarh',
    modelVariant: 'm870_dragon',
    category: '霰弹枪',
    innovationTag: '龙息破盾',
    passiveTitle: '龙息破阵',
    passiveDesc: '穿孔散热护罩与侧挂发光琥珀弹壳；近距扇面 5 发龙息弹丸+灼烧破盾，专克突脸重装与开箱突围！',
    pelletCount: 5,
    ammoCapacity: 18,
    soundProfile: 'dragon',
    rarity: 'rare',
    coinCost: 40000,
    coinBonusPct: 18,
    recipe: { iron: 15, redstone: 10, diamond: 2 },
    unlockReq: {
      prevWeaponId: 'wp-iron',
      minWordsMastered: 45,
      minStagesCleared: 4,
      minBossDefeated: 1,
      minRankIndex: 1,
    },
    fireMode: '近距 5 弹丸龙息扇面齐射',
    bodyColor: '#2a2220',
    accentColor: '#f97316',
    accentHex: 0xf97316,
    tracerColor: '#fb923c',
    muzzleColor: '#fde047',
    recoilKick: 1.75,
    burstCount: 1,
    description: '破门战术泵动霰弹枪，穿孔护热罩+5 发灼热龙息扇面破盾，近战突围利器，赏金 +18%！',
  },
  {
    id: 'sg-m1014',
    code: 'SG1014-BREACH',
    name: 'SG-1014 半自动破门霰弹枪',
    caliber: '12-Gauge Buckshot',
    archetype: 'scarh',
    modelVariant: 'm870_dragon',
    category: '霰弹枪',
    innovationTag: '连发破门',
    passiveTitle: '导气速清',
    passiveDesc: '双活塞导气半自动 5 弹丸扇面连射，快速清剿围城近战小队，词义快答连击回填护甲，赏金 +20%。',
    pelletCount: 5,
    ammoCapacity: 20,
    soundProfile: 'dragon',
    rarity: 'epic',
    coinCost: 50000,
    coinBonusPct: 20,
    recipe: { iron: 17, redstone: 12, diamond: 3 },
    unlockReq: {
      prevWeaponId: 'm870_dragon',
      minWordsMastered: 55,
      minStagesCleared: 5,
      minBossDefeated: 2,
      minRankIndex: 2,
    },
    fireMode: '半自动 5 弹丸连喷',
    bodyColor: '#2d333b',
    accentColor: '#fb7185',
    accentHex: 0xfb7185,
    tracerColor: '#fda4af',
    muzzleColor: '#fef08a',
    recoilKick: 1.65,
    burstCount: 1,
    description: '特战半自动战术霰弹枪，高速连喷清场稳健，护甲回复手感拉满，赏金 +20%！',
  },
  {
    id: 'sg-s12k',
    code: 'S12K-MAG',
    name: 'S-12K 弹匣连发霰弹枪',
    caliber: '12-Gauge Flechette',
    archetype: 'scarh',
    modelVariant: 'ak_pattern',
    category: '霰弹枪',
    innovationTag: '弹匣狂潮',
    passiveTitle: '箭形弹幕',
    passiveDesc: '重装机匣直插扩容弹匣发射 5 发箭形霰弹，换弹极速、近中距破盾如潮；全拼写过关触发爆裂弹幕，赏金 +24%。',
    pelletCount: 5,
    ammoCapacity: 24,
    soundProfile: 'dragon',
    rarity: 'epic',
    coinCost: 66000,
    coinBonusPct: 24,
    recipe: { iron: 20, redstone: 15, diamond: 5, netherite: 1 },
    unlockReq: {
      prevWeaponId: 'sg-m1014',
      minWordsMastered: 75,
      minStagesCleared: 7,
      minBossDefeated: 4,
      minRankIndex: 2,
    },
    fireMode: '弹匣快换 5 弹丸连射',
    bodyColor: '#2e1d22',
    accentColor: '#ef4444',
    accentHex: 0xef4444,
    tracerColor: '#f87171',
    muzzleColor: '#fde047',
    recoilKick: 1.72,
    burstCount: 1,
    description: '苍穹近战主力 S-12K，扩容弹匣极速换弹配 5 发箭形破盾弹幕，赏金 +24%！',
  },

  // ==================== 4. 轻机枪 (3) ====================
  {
    id: 'lmg-m249',
    code: 'M249-BELT',
    name: 'M-249 班用弹链机枪',
    caliber: '5.56×45mm Belt',
    archetype: 'scarh',
    modelVariant: 'lmg_belt',
    category: '轻机枪',
    innovationTag: '80发弹链',
    passiveTitle: '火力封锁',
    passiveDesc: '80 发重装弹箱连发压制，专克全域空防无人机潮与多路增援，今日 6 项行动连胜延长弹链续航，赏金 +18%。',
    ammoCapacity: 80,
    soundProfile: 'lmg',
    rarity: 'rare',
    coinCost: 42000,
    coinBonusPct: 18,
    recipe: { stone: 12, iron: 18, redstone: 10, diamond: 2 },
    unlockReq: {
      prevWeaponId: 'wp-iron',
      minWordsMastered: 48,
      minStagesCleared: 5,
      minBossDefeated: 2,
      minRankIndex: 1,
    },
    fireMode: '80发重装弹链连压',
    bodyColor: '#2a332b',
    accentColor: '#eab308',
    accentHex: 0xeab308,
    tracerColor: '#fde047',
    muzzleColor: '#fef9c3',
    recoilKick: 1.32,
    burstCount: 3,
    description: '80 发大弹箱班用支援机枪，持续弹链压制全场目标，赏金 +18%！',
  },
  {
    id: 'lmg-qjb201',
    code: 'MG201-LMG',
    name: 'MG-201 新锐弹鼓机枪',
    caliber: '5.8×42mm Drum',
    archetype: 'scarh',
    modelVariant: 'lmg_belt',
    category: '轻机枪',
    innovationTag: '轻量化弹鼓',
    passiveTitle: '稳态连压',
    passiveDesc: '苍穹新锐轻量化班用机枪，机动与持续火力兼得；长情报解译连对触发零抖动精准连压，赏金 +23%。',
    ammoCapacity: 70,
    soundProfile: 'lmg',
    rarity: 'epic',
    coinCost: 62000,
    coinBonusPct: 23,
    recipe: { iron: 20, redstone: 14, lapis: 6, diamond: 5 },
    unlockReq: {
      prevWeaponId: 'lmg-m249',
      minWordsMastered: 70,
      minStagesCleared: 7,
      minBossDefeated: 3,
      minRankIndex: 2,
    },
    fireMode: '70发轻量稳态连射',
    bodyColor: '#1e293b',
    accentColor: '#2dd4bf',
    accentHex: 0x2dd4bf,
    tracerColor: '#5eead4',
    muzzleColor: '#ccfbf1',
    recoilKick: 1.18,
    burstCount: 3,
    description: '新锐 5.8mm 轻量化弹鼓机枪，兼顾突击机动与重火力封锁，赏金 +23%！',
  },
  {
    id: 'lmg-pkm',
    code: 'PK762-LMG',
    name: 'PK-762 重装通用机枪',
    caliber: '7.62×54mmR Belt',
    archetype: 'scarh',
    modelVariant: 'lmg_belt',
    category: '轻机枪',
    innovationTag: '重机撕甲',
    passiveTitle: '钢铁洪流',
    passiveDesc: '7.62 全威力弹链轰鸣输出，对主战坦克护盾与重甲精英具备毁灭级持续压制，赏金 +28%！',
    ammoCapacity: 75,
    soundProfile: 'lmg',
    rarity: 'legendary',
    coinCost: 88000,
    coinBonusPct: 28,
    recipe: { iron: 24, redstone: 18, diamond: 8, netherite: 2 },
    unlockReq: {
      prevWeaponId: 'lmg-qjb201',
      minWordsMastered: 100,
      minStagesCleared: 9,
      minBossDefeated: 5,
      minRankIndex: 3,
    },
    fireMode: '75发全威力重机弹链',
    bodyColor: '#3b2f24',
    accentColor: '#f97316',
    accentHex: 0xf97316,
    tracerColor: '#fb923c',
    muzzleColor: '#ffedd5',
    recoilKick: 1.56,
    burstCount: 3,
    description: '重装 7.62×54R 通用机枪，75 发全威力弹链撕裂装甲洪流，赏金 +28%！',
  },

  // ==================== 5. 精准射手 (4) ====================
  {
    id: 'dmr-mini14',
    code: 'MN14-DMR',
    name: 'MN-14 射手步枪',
    caliber: '5.56×45mm Match',
    archetype: 'm4a1',
    modelVariant: 'm4a1',
    category: '精准射手',
    innovationTag: '轻快连点',
    passiveTitle: '快节奏点名',
    passiveDesc: '极高子弹初速与轻微后坐，中远距连续精准点射；战术构装全对提升暴击倍率，赏金 +11%。',
    ammoCapacity: 20,
    soundProfile: 'rifle',
    rarity: 'uncommon',
    coinCost: 18500,
    coinBonusPct: 11,
    recipe: { stone: 6, iron: 9, lapis: 3 },
    unlockReq: {
      prevWeaponId: 'wp-basic',
      minWordsMastered: 22,
      minStagesCleared: 2,
    },
    fireMode: '高初速半自动连点',
    bodyColor: '#3f3528',
    accentColor: '#a3e635',
    accentHex: 0xa3e635,
    tracerColor: '#bef264',
    muzzleColor: '#ecfccb',
    recoilKick: 0.98,
    burstCount: 1,
    description: '高初速轻型精准射手步枪，节奏流畅易控，战术构装连对伤害飙升，赏金 +11%！',
  },
  {
    id: 'dmr-sks',
    code: 'SK56-DMR',
    name: 'SK-56 战术射手步枪',
    caliber: '7.62×39mm Match',
    archetype: 'scarh',
    modelVariant: 'ak_pattern',
    category: '精准射手',
    innovationTag: '中距重狙击',
    passiveTitle: '精准穿心',
    passiveDesc: '现代化导轨改装 SK-56 射手步枪，7.62 单发扎实厚重；密文补全首答零失误增强弱点穿透，赏金 +16%。',
    ammoCapacity: 20,
    soundProfile: 'heavy',
    rarity: 'rare',
    coinCost: 32000,
    coinBonusPct: 16,
    recipe: { iron: 13, redstone: 8, lapis: 5 },
    unlockReq: {
      prevWeaponId: 'dmr-mini14',
      minWordsMastered: 36,
      minStagesCleared: 4,
      minBossDefeated: 1,
      minRankIndex: 1,
    },
    fireMode: '7.62 精准半自动',
    bodyColor: '#57412b',
    accentColor: '#ca8a04',
    accentHex: 0xca8a04,
    tracerColor: '#facc15',
    muzzleColor: '#fef08a',
    recoilKick: 1.36,
    burstCount: 1,
    description: '现代化改装 SK-56 射手步枪，中距离两发精准点杀，密文破译专属搭档，赏金 +16%！',
  },
  {
    id: 'dmr-vss',
    code: 'VS9-SILENT',
    name: 'VS-9 微声神射步枪',
    caliber: '9×39mm AP Match',
    archetype: 'scarh',
    modelVariant: 'ak_pattern',
    category: '精准射手',
    innovationTag: '无声狙杀',
    passiveTitle: '静默收割',
    passiveDesc: '一体消音器 + 光学镜发射重型穿甲亚音速弹，静默精准连射；声呐电台满分激活隐匿暴击，赏金 +22%。',
    ammoCapacity: 20,
    soundProfile: 'smg',
    rarity: 'epic',
    coinCost: 58000,
    coinBonusPct: 22,
    recipe: { iron: 16, redstone: 14, lapis: 8, diamond: 4 },
    unlockReq: {
      prevWeaponId: 'dmr-sks',
      minWordsMastered: 65,
      minStagesCleared: 6,
      minBossDefeated: 3,
      minRankIndex: 2,
    },
    fireMode: '一体消音精准连狙',
    bodyColor: '#1f2e2b',
    accentColor: '#0891b2',
    accentHex: 0x0891b2,
    tracerColor: '#22d3ee',
    muzzleColor: '#cffafe',
    recoilKick: 1.08,
    burstCount: 2,
    description: '特战经典 VS-9 消音狙击射手步枪，静音穿甲悄无声息瓦解防线，赏金 +22%！',
  },
  {
    id: 'dmr-sr25',
    code: 'SR762-DMR',
    name: 'SR-762 精准射手步枪',
    caliber: '7.62×51mm Match',
    archetype: 'scarh',
    modelVariant: 'scarh',
    category: '精准射手',
    innovationTag: '特种神射',
    passiveTitle: '双点必杀',
    passiveDesc: '苍穹顶级半自动精准射手步枪，两发精准连点即可瓦解精英护甲；战地电报高分赋予情报雷达增益，赏金 +27%！',
    ammoCapacity: 20,
    soundProfile: 'heavy',
    rarity: 'legendary',
    coinCost: 82000,
    coinBonusPct: 27,
    recipe: { redstone: 18, lapis: 10, diamond: 8, netherite: 1 },
    unlockReq: {
      prevWeaponId: 'dmr-vss',
      minWordsMastered: 92,
      minStagesCleared: 8,
      minBossDefeated: 5,
      minRankIndex: 3,
    },
    fireMode: '7.62 特种高精连狙',
    bodyColor: '#252c36',
    accentColor: '#fbbf24',
    accentHex: 0xfbbf24,
    tracerColor: '#fde047',
    muzzleColor: '#fef9c3',
    recoilKick: 1.54,
    burstCount: 1,
    description: '高精 7.62 射手步枪，精准两发连点撕裂高阶护甲，赏金 +27%！',
  },

  // ==================== 6. 狙击步枪 (3) ====================
  {
    id: 'snp-m700',
    code: 'SN700-TAC',
    name: 'SN-700 轻量战术栓狙',
    caliber: '7.62×51mm Match',
    archetype: 'awm',
    modelVariant: 'awm',
    category: '狙击步枪',
    innovationTag: '轻装快镜',
    passiveTitle: '瞬镜狙击',
    passiveDesc: '开镜迅捷、机动轻盈的战术栓动狙击步枪，精准辨词一枪入魂，适合练习中远距爆头节奏，赏金 +17%。',
    ammoCapacity: 16,
    soundProfile: 'sniper',
    rarity: 'rare',
    coinCost: 38000,
    coinBonusPct: 17,
    recipe: { iron: 14, lapis: 8, diamond: 2 },
    unlockReq: {
      prevWeaponId: 'dmr-mini14',
      minWordsMastered: 44,
      minStagesCleared: 4,
      minBossDefeated: 1,
      minRankIndex: 1,
    },
    fireMode: '轻量快镜栓动狙击',
    bodyColor: '#2a313c',
    accentColor: '#4ade80',
    accentHex: 0x4ade80,
    tracerColor: '#86efac',
    muzzleColor: '#dcfce7',
    recoilKick: 1.85,
    burstCount: 1,
    description: '高机动轻量战术栓狙，开镜干脆利落，远程弱点一发定乾坤，赏金 +17%！',
  },
  {
    id: 'snp-r93',
    code: 'RS93-BOLT',
    name: 'RS-93 直拉栓极速狙',
    caliber: '.300 Precision Mag',
    archetype: 'awm',
    modelVariant: 'awm',
    category: '狙击步枪',
    innovationTag: '直拉极速栓',
    passiveTitle: '连狙节奏',
    passiveDesc: '直拉式精密枪机显著缩短拉栓间隔，开镜不丢视野连续收割高危目标，赏金 +25%！',
    ammoCapacity: 14,
    soundProfile: 'sniper',
    rarity: 'epic',
    coinCost: 68000,
    coinBonusPct: 25,
    recipe: { redstone: 16, lapis: 10, diamond: 6, netherite: 1 },
    unlockReq: {
      prevWeaponId: 'snp-m700',
      minWordsMastered: 80,
      minStagesCleared: 7,
      minBossDefeated: 4,
      minRankIndex: 2,
    },
    fireMode: '直拉栓极速连狙',
    bodyColor: '#1e293b',
    accentColor: '#38bdf8',
    accentHex: 0x38bdf8,
    tracerColor: '#7dd3fc',
    muzzleColor: '#e0f2fe',
    recoilKick: 1.92,
    burstCount: 1,
    description: '苍穹直拉栓极速狙击步枪，拉栓迅猛不断镜，连续暴击手感一流，赏金 +25%！',
  },
  {
    id: 'wp-diamond',
    code: 'AW98-MAGNUM',
    name: 'AW-98 冰川穿甲重狙',
    caliber: '.338 Precision Magnum',
    archetype: 'awm',
    modelVariant: 'awm',
    category: '狙击步枪',
    innovationTag: '一击穿甲',
    passiveTitle: '绝对专注',
    passiveDesc: '.338 重型栓动重狙，开镜弱点与坦克/战机核心暴击倍率拉满，精准破译触发雷霆一击，赏金 +30%。',
    ammoCapacity: 12,
    soundProfile: 'sniper',
    rarity: 'legendary',
    coinCost: 98000,
    coinBonusPct: 30,
    recipe: { redstone: 20, diamond: 10, netherite: 2 },
    unlockReq: {
      prevWeaponId: 'wp-scar',
      minWordsMastered: 110,
      minStagesCleared: 10,
      minBossDefeated: 6,
      minRankIndex: 3,
    },
    fireMode: '拴动重狙 · 一击穿甲',
    bodyColor: '#2d4739',
    accentColor: '#facc15',
    accentHex: 0xfacc15,
    tracerColor: '#fef08a',
    muzzleColor: '#ffffff',
    recoilKick: 2.1,
    burstCount: 1,
    description: '军绿长管重狙配高倍光学镜，惊雷重响 + 金属拉栓退壳，赏金 +30%！',
  },

  // ==================== 7. 手枪副武 (3) ====================
  {
    id: 'pst-g18',
    code: 'GL18-AUTO',
    name: 'GL-18 全自动战术手枪',
    caliber: '9×19mm Full-Auto',
    archetype: 'mp5',
    modelVariant: 'pistol_heavy',
    category: '手枪副武',
    innovationTag: '袖珍全自动',
    passiveTitle: '极速拔枪',
    passiveDesc: '超高射速全自动战术手枪，拔枪零延迟，适合碎片时间快速攻克 5 词突围小关，赏金 +6%。',
    ammoCapacity: 26,
    soundProfile: 'pistol',
    rarity: 'common',
    coinCost: 7800,
    coinBonusPct: 6,
    recipe: { stone: 5, iron: 4 },
    unlockReq: {
      minWordsMastered: 6,
      minStagesCleared: 1,
    },
    fireMode: '全自动高射速副武',
    bodyColor: '#222933',
    accentColor: '#94a3b8',
    accentHex: 0x94a3b8,
    tracerColor: '#cbd5e1',
    muzzleColor: '#f1f5f9',
    recoilKick: 0.74,
    burstCount: 3,
    description: '轻巧全自动战术副武，近距应急泼水迅捷无比，赏金 +6%！',
  },
  {
    id: 'pst-93r',
    code: 'BR93-BURST',
    name: 'BR-93 三连发战术手枪',
    caliber: '9×19mm Burst',
    archetype: 'mp5',
    modelVariant: 'pistol_heavy',
    category: '手枪副武',
    innovationTag: '三发点射',
    passiveTitle: '精准三连',
    passiveDesc: '自带折叠前握把与防跳制退器，三连发集火精准可控，音节校准连对触发精准回弹，赏金 +10%。',
    ammoCapacity: 24,
    soundProfile: 'pistol',
    rarity: 'uncommon',
    coinCost: 15000,
    coinBonusPct: 10,
    recipe: { iron: 8, redstone: 4 },
    unlockReq: {
      prevWeaponId: 'pst-g18',
      minWordsMastered: 16,
      minStagesCleared: 2,
    },
    fireMode: '精准三连发点射',
    bodyColor: '#2a2433',
    accentColor: '#fb7185',
    accentHex: 0xfb7185,
    tracerColor: '#fda4af',
    muzzleColor: '#ffe4e6',
    recoilKick: 0.86,
    burstCount: 3,
    description: '经典三连发战术手枪，集火稳健、音节校准如影随形，赏金 +10%！',
  },
  {
    id: 'pst-deagle',
    code: 'DE50-MAG',
    name: 'DE-50 沙暴重型手炮',
    caliber: '.50 Heavy Magnum',
    archetype: 'scarh',
    modelVariant: 'pistol_heavy',
    category: '手枪副武',
    innovationTag: '点五零手炮',
    passiveTitle: '一发入魂',
    passiveDesc: '.50 巨型口径镀铬手炮，震撼后坐与清脆套筒回响，单发破甲伤害堪比狙击，赏金 +20%！',
    ammoCapacity: 14,
    soundProfile: 'pistol',
    rarity: 'epic',
    coinCost: 48000,
    coinBonusPct: 20,
    recipe: { iron: 16, redstone: 12, diamond: 4 },
    unlockReq: {
      prevWeaponId: 'pst-93r',
      minWordsMastered: 52,
      minStagesCleared: 5,
      minBossDefeated: 2,
      minRankIndex: 2,
    },
    fireMode: '.50 重口径手炮单发',
    bodyColor: '#8b7355',
    accentColor: '#facc15',
    accentHex: 0xfacc15,
    tracerColor: '#fde047',
    muzzleColor: '#fef9c3',
    recoilKick: 1.82,
    burstCount: 1,
    description: '极具辨识度的 .50 沙暴重型手炮，金属套筒清脆轰鸣、一枪破甲，赏金 +20%！',
  },

  // ==================== 8. 实验特战 (2) ====================
  {
    id: 'spc-bow',
    code: 'SKYHAWK-BOW',
    name: '复合战术弓 · 苍鹰',
    caliber: 'Carbon Tact-Arrow',
    archetype: 'awm',
    modelVariant: 'tactical_bow',
    category: '实验特战',
    innovationTag: '碳弓破风',
    passiveTitle: '无声苍鹰',
    passiveDesc: '苍穹特战复合战术弓，满弦碳纤维破甲箭附带声呐追踪与零噪音绝杀，今日 6 项行动全达解锁苍鹰穿透加成，赏金 +29%！',
    ammoCapacity: 20,
    soundProfile: 'bow',
    rarity: 'legendary',
    coinCost: 92000,
    coinBonusPct: 29,
    recipe: { redstone: 18, lapis: 12, diamond: 9, netherite: 2 },
    unlockReq: {
      prevWeaponId: 'snp-r93',
      minWordsMastered: 105,
      minStagesCleared: 9,
      minBossDefeated: 5,
      minRankIndex: 3,
    },
    fireMode: '满弦静音碳箭穿甲',
    bodyColor: '#1c2d28',
    accentColor: '#2dd48a',
    accentHex: 0x2dd48a,
    tracerColor: '#34d399',
    muzzleColor: '#a7f3d0',
    recoilKick: 1.12,
    burstCount: 1,
    description: '特战碳纤维滑轮复合弓，绷弦破风箭矢静音贯穿护甲，赏金 +29%！',
  },
  {
    id: 'wp-railgun',
    code: 'GAUSSX-RAIL',
    name: 'GAUSS-X 苍穹磁轨炮',
    caliber: '12MJ Hyper-Plasma',
    archetype: 'railgun',
    modelVariant: 'railgun',
    category: '实验特战',
    innovationTag: '超导贯穿',
    passiveTitle: '超导充能',
    passiveDesc: '12MJ 等离子电磁贯穿光束，满额连击激活超导过载轰穿重甲，赏金 +45% 且安全箱 +1 格！',
    ammoCapacity: 20,
    soundProfile: 'railgun',
    rarity: 'mythic',
    coinCost: 168000,
    coinBonusPct: 45,
    recipe: { diamond: 18, netherite: 5 },
    unlockReq: {
      prevWeaponId: 'wp-diamond',
      minWordsMastered: 180,
      minStagesCleared: 15,
      minBossDefeated: 10,
      minRankIndex: 4,
    },
    fireMode: '超导等离子贯穿光束',
    bodyColor: '#181e29',
    accentColor: '#f43f5e',
    accentHex: 0xf43f5e,
    tracerColor: '#22d3ee',
    muzzleColor: '#67e8f9',
    recoilKick: 1.85,
    burstCount: 1,
    description: '终极前沿科技电磁轨道炮！高能充能电弧一炮轰穿重甲，赏金 +45%！',
  },
];

const WEAPON_BONUS_BY_ID: Record<
  string,
  { hpBonus: number; scannerBonus: number; lootLuckBonus: number; safeBoxBonus: number; shortDesc: string }
> = {
  // 突击步枪 (9)
  'wp-basic': { hpBonus: 0, scannerBonus: 0, lootLuckBonus: 0, safeBoxBonus: 0, shortDesc: '制式全息红点突击步枪，稳健开启词境突围。' },
  'ar-car15': { hpBonus: 0, scannerBonus: 0, lootLuckBonus: 4, safeBoxBonus: 0, shortDesc: '轻量化战术卡宾，开镜敏捷，赏金 +6%。' },
  'ar-akm': { hpBonus: 0, scannerBonus: 0, lootLuckBonus: 7, safeBoxBonus: 0, shortDesc: '经典 7.62 突击步枪，钢芯重击破甲，赏金 +11%。' },
  'ar-qbz95': { hpBonus: 0, scannerBonus: 1, lootLuckBonus: 10, safeBoxBonus: 0, shortDesc: '5.8mm 无托步枪，精准归零易控稳射，赏金 +14%。' },
  'wp-iron': { hpBonus: 0, scannerBonus: 1, lootLuckBonus: 12, safeBoxBonus: 0, shortDesc: 'K-416 三连发精锐步枪，赏金 +15%，连击掉落显著提升。' },
  'ar-aug': { hpBonus: 5, scannerBonus: 1, lootLuckBonus: 14, safeBoxBonus: 0, shortDesc: '一体光学无托步枪，中远距稳定锁定，赏金 +17%。' },
  'wp-scar': { hpBonus: 5, scannerBonus: 1, lootLuckBonus: 18, safeBoxBonus: 0, shortDesc: '7.62 大口径重型战斗步枪，震撼破甲枪感，赏金 +22%。' },
  'ar-asval': { hpBonus: 5, scannerBonus: 2, lootLuckBonus: 21, safeBoxBonus: 0, shortDesc: '9×39 一体消音穿甲突击步枪，暗影渗入暴击，赏金 +24%。' },
  k437_blade: { hpBonus: 10, scannerBonus: 2, lootLuckBonus: 24, safeBoxBonus: 0, shortDesc: 'K-437 圣光剑影步枪，连答 3 题剑气破盾 +20%，赏金 +26%！' },
  // 冲锋枪 (5)
  'smg-uzi': { hpBonus: 0, scannerBonus: 0, lootLuckBonus: 4, safeBoxBonus: 0, shortDesc: '超轻微型冲锋枪，疾风速拼贴脸压制，赏金 +7%。' },
  'wp-mp5': { hpBonus: 0, scannerBonus: 0, lootLuckBonus: 6, safeBoxBonus: 0, shortDesc: '一体式消音冲锋枪，双连点射，赏金 +10%。' },
  vector_pulse: { hpBonus: 0, scannerBonus: 1, lootLuckBonus: 9, safeBoxBonus: 0, shortDesc: '声波脉冲冲锋枪，「声波共振」侦听命中射速飙升，赏金 +12%。' },
  'smg-mp7': { hpBonus: 0, scannerBonus: 1, lootLuckBonus: 13, safeBoxBonus: 0, shortDesc: '4.6mm 穿甲冲锋枪，高速穿盾清悬赏，赏金 +16%。' },
  'smg-p90': { hpBonus: 5, scannerBonus: 1, lootLuckBonus: 18, safeBoxBonus: 0, shortDesc: '50 发水平弹匣无托冲锋枪，超高续航火力压制，赏金 +21%。' },
  // 霰弹枪 (3)
  m870_dragon: { hpBonus: 5, scannerBonus: 1, lootLuckBonus: 15, safeBoxBonus: 0, shortDesc: '龙息词阵霰弹枪，近距 5 发龙息扇面破盾，赏金 +18%。' },
  'sg-m1014': { hpBonus: 8, scannerBonus: 1, lootLuckBonus: 17, safeBoxBonus: 0, shortDesc: '半自动破门霰弹枪，5 弹丸连喷清场，赏金 +20%。' },
  'sg-s12k': { hpBonus: 10, scannerBonus: 1, lootLuckBonus: 21, safeBoxBonus: 0, shortDesc: '重装弹匣连发霰弹枪，极速换弹箭形弹幕破盾，赏金 +24%。' },
  // 轻机枪 (3)
  'lmg-m249': { hpBonus: 8, scannerBonus: 1, lootLuckBonus: 15, safeBoxBonus: 0, shortDesc: '80 发弹链班用机枪，全域空防持续火力封锁，赏金 +18%。' },
  'lmg-qjb201': { hpBonus: 10, scannerBonus: 1, lootLuckBonus: 20, safeBoxBonus: 0, shortDesc: '70 发轻量化弹鼓机枪，机动与连压兼备，赏金 +23%。' },
  'lmg-pkm': { hpBonus: 15, scannerBonus: 1, lootLuckBonus: 26, safeBoxBonus: 0, shortDesc: '75 发全威力重装机枪，钢铁洪流撕裂重甲，赏金 +28%！' },
  // 精准射手 (4)
  'dmr-mini14': { hpBonus: 0, scannerBonus: 1, lootLuckBonus: 8, safeBoxBonus: 0, shortDesc: '高初速轻型射手步枪，节奏流畅易控，赏金 +11%。' },
  'dmr-sks': { hpBonus: 0, scannerBonus: 1, lootLuckBonus: 13, safeBoxBonus: 0, shortDesc: '7.62 改装战术射手步枪，中距精准穿心，赏金 +16%。' },
  'dmr-vss': { hpBonus: 5, scannerBonus: 2, lootLuckBonus: 19, safeBoxBonus: 0, shortDesc: '9×39 微声神射步枪，静默穿甲暴击收割，赏金 +22%。' },
  'dmr-sr25': { hpBonus: 10, scannerBonus: 2, lootLuckBonus: 25, safeBoxBonus: 0, shortDesc: '7.62 特种精准射手步枪，双点破甲雷达增益，赏金 +27%！' },
  // 狙击步枪 (3)
  'snp-m700': { hpBonus: 0, scannerBonus: 1, lootLuckBonus: 14, safeBoxBonus: 0, shortDesc: '轻量战术栓动狙击，开镜迅捷一击入魂，赏金 +17%。' },
  'snp-r93': { hpBonus: 5, scannerBonus: 2, lootLuckBonus: 22, safeBoxBonus: 0, shortDesc: '直拉栓极速狙击步枪，连狙不丢视野，赏金 +25%！' },
  'wp-diamond': { hpBonus: 10, scannerBonus: 2, lootLuckBonus: 28, safeBoxBonus: 0, shortDesc: '.338 冰川穿甲重狙，惊雷枪响与拉栓手感，赏金 +30%！' },
  // 手枪副武 (3)
  'pst-g18': { hpBonus: 0, scannerBonus: 0, lootLuckBonus: 4, safeBoxBonus: 0, shortDesc: '全自动战术副武手枪，极速拔枪高频连射，赏金 +6%。' },
  'pst-93r': { hpBonus: 0, scannerBonus: 0, lootLuckBonus: 7, safeBoxBonus: 0, shortDesc: '三连发战术手枪，集火精准可控，赏金 +10%。' },
  'pst-deagle': { hpBonus: 5, scannerBonus: 1, lootLuckBonus: 17, safeBoxBonus: 0, shortDesc: '.50 沙暴重型手炮，一发入魂破甲，赏金 +20%！' },
  // 实验特战 (2)
  'spc-bow': { hpBonus: 12, scannerBonus: 2, lootLuckBonus: 27, safeBoxBonus: 0, shortDesc: '苍鹰碳纤维复合战术弓，静音破甲箭声呐追踪，赏金 +29%！' },
  'wp-railgun': { hpBonus: 20, scannerBonus: 2, lootLuckBonus: 36, safeBoxBonus: 1, shortDesc: 'GAUSS-X 苍穹磁轨炮！高能光束贯穿全场，赏金 +45% 且安全箱 +1 格！' },
};

export const GEAR_CATALOG: GearDef[] = [
  ...TACTICAL_WEAPONS.map((wp): GearDef => {
    const bonus = WEAPON_BONUS_BY_ID[wp.id] || {
      hpBonus: 0,
      scannerBonus: 0,
      lootLuckBonus: 0,
      safeBoxBonus: 0,
      shortDesc: wp.description,
    };
    return {
      id: wp.id,
      slot: 'weapon',
      name: wp.name,
      rarity: wp.rarity,
      description: bonus.shortDesc,
      hpBonus: bonus.hpBonus,
      scannerBonus: bonus.scannerBonus,
      lootLuckBonus: bonus.lootLuckBonus,
      coinBonusPct: wp.coinBonusPct,
      safeBoxBonus: bonus.safeBoxBonus,
      recipe: { ...wp.recipe },
      coinCost: wp.coinCost,
    };
  }),
  {
    id: 'ar-basic',
    slot: 'armor',
    name: '轻型芳纶复合战术背心',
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
    name: '星钛合金泰坦重甲',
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
    name: '赤能全息语义雷达',
    rarity: 'epic',
    description: '每局 +2 次「语义透视雷达」，密文/情报秒锁线索句！',
    hpBonus: 0,
    scannerBonus: 2,
    lootLuckBonus: 10,
    coinBonusPct: 10,
    safeBoxBonus: 1,
    recipe: { redstone: 10, lapis: 6, diamond: 3 },
    coinCost: 18000,
  },
];

export const GEAR_UNLOCK_REQUIREMENTS: Record<string, GearUnlockRequirement> = Object.fromEntries(
  TACTICAL_WEAPONS.filter((wp) => wp.unlockReq).map((wp) => [wp.id, wp.unlockReq!])
);

export function getPlayerProgressionStats(state: PlayerState) {
  const vocabValues = Object.values(state.vocabMastery || {});
  const wordsMastered = vocabValues.filter(
    (m) => (m?.recognitionHits || 0) > 0 || (m?.spellingHits || 0) > 0
  ).length;
  const wordsSpelled = vocabValues.filter((m) => (m?.spellingHits || 0) > 0).length;

  const stageEntries = Object.entries(state.campaignStages || {});
  const campaignStagesCleared = stageEntries.filter(([, rec]) => Boolean(rec?.cleared)).length;
  const bossDefeatedCount = stageEntries.filter(([, rec]) => Boolean(rec?.bossDefeated)).length;
  const raidSectorsCleared = Object.values(state.sectorProgress || {}).filter(
    (sec) => (sec?.raidsCleared || 0) > 0
  ).length;
  const totalStagesCleared = campaignStagesCleared + raidSectorsCleared;

  const highestStageCleared = stageEntries.reduce((maxSt, [key, rec]) => {
    if (!rec?.cleared) return maxSt;
    const match = /-S([1-5])$/.exec(key);
    return match ? Math.max(maxSt, Number(match[1])) : maxSt;
  }, 0);

  return {
    wordsMastered,
    wordsSpelled,
    campaignStagesCleared,
    raidSectorsCleared,
    totalStagesCleared,
    bossDefeatedCount,
    highestStageCleared,
  };
}

/**
 * Single source of truth for gear/weapon unlock validation across Gunsmith, VoxelBase Armory, and App.tsx.
 * Enforces sequential tier order, real learning milestones, materials, and Star-Shield coins.
 */
export function evaluateGearUnlock(state: PlayerState, gearId: string): GearUnlockEvaluation {
  const gear = GEAR_CATALOG.find((g) => g.id === gearId);
  if (!gear) {
    return {
      owned: false,
      canUnlock: false,
      coinsMet: false,
      materialsMet: false,
      milestonesMet: false,
      checks: [],
      missingChecks: [],
      summaryText: '未知装备',
    };
  }

  const req = GEAR_UNLOCK_REQUIREMENTS[gearId];
  const unlockedList = Array.isArray(state.unlockedGear) ? state.unlockedGear : [];
  const recipeEntries = (Object.entries(gear.recipe || {}) as [MaterialType, number][]).filter(
    ([, need]) => need > 0
  );
  const owned =
    unlockedList.includes(gearId) ||
    (gear.coinCost === 0 && !req && recipeEntries.length === 0);

  if (owned) {
    return {
      owned: true,
      canUnlock: false,
      coinsMet: true,
      materialsMet: true,
      milestonesMet: true,
      checks: [],
      missingChecks: [],
      summaryText: '已拥有',
    };
  }

  const stats = getPlayerProgressionStats(state);
  const checks: GearRequirementCheck[] = [];
  let milestonesMet = true;

  if (req?.prevWeaponId) {
    const prevWp = TACTICAL_WEAPONS.find((w) => w.id === req.prevWeaponId);
    const prevOwned = unlockedList.includes(req.prevWeaponId);
    const prevLabel = prevWp ? prevWp.name.split(' ')[0] : req.prevWeaponId;
    if (!prevOwned) milestonesMet = false;
    checks.push({
      key: `prev-${req.prevWeaponId}`,
      label: prevOwned ? `前置 ${prevLabel}` : `先解锁 ${prevLabel}`,
      detail: `先解锁前置主枪「${prevWp?.name || prevLabel}」`,
      met: prevOwned,
    });
  }

  if (req?.minWordsMastered) {
    const met = stats.wordsMastered >= req.minWordsMastered;
    if (!met) milestonesMet = false;
    checks.push({
      key: 'words',
      label: `词汇 ${stats.wordsMastered}/${req.minWordsMastered}`,
      detail: `掌握 ${req.minWordsMastered} 词（当前 ${stats.wordsMastered}/${req.minWordsMastered}）`,
      met,
    });
  }

  if (req?.minStagesCleared) {
    const met = stats.totalStagesCleared >= req.minStagesCleared;
    if (!met) milestonesMet = false;
    checks.push({
      key: 'stages',
      label: `通关 ${stats.totalStagesCleared}/${req.minStagesCleared}关`,
      detail: `通关 ${req.minStagesCleared} 个关卡/战区（当前 ${stats.totalStagesCleared}/${req.minStagesCleared}）`,
      met,
    });
  }

  if (req?.minBossDefeated) {
    const met = stats.bossDefeatedCount >= req.minBossDefeated;
    if (!met) milestonesMet = false;
    checks.push({
      key: 'boss',
      label: `BOSS ${stats.bossDefeatedCount}/${req.minBossDefeated}`,
      detail: `击败 ${req.minBossDefeated} 个战区 BOSS（当前 ${stats.bossDefeatedCount}/${req.minBossDefeated}）`,
      met,
    });
  }

  if (typeof req?.minRankIndex === 'number') {
    const rankTier = RANK_LADDER[req.minRankIndex] || RANK_LADDER[0];
    const met = (state.rankIndex || 0) >= req.minRankIndex;
    if (!met) milestonesMet = false;
    checks.push({
      key: 'rank',
      label: `段位 ${rankTier.name}`,
      detail: `排位达到「${rankTier.name}」`,
      met,
    });
  }

  let materialsMet = true;
  for (const [mat, need] of recipeEntries) {
    const have = state.materials?.[mat] || 0;
    const met = have >= need;
    if (!met) materialsMet = false;
    const meta = MATERIAL_META[mat];
    checks.push({
      key: `mat-${mat}`,
      label: `${meta.emoji}${meta.short} ${have}/${need}`,
      detail: `${meta.name} ${have}/${need}`,
      met,
    });
  }

  const haveCoins = state.havocCoins || 0;
  const coinsMet = haveCoins >= gear.coinCost;
  if (gear.coinCost > 0) {
    checks.push({
      key: 'coins',
      label: `币 ${haveCoins.toLocaleString()}/${gear.coinCost.toLocaleString()}`,
      detail: `星盾币 ${haveCoins.toLocaleString()}/${gear.coinCost.toLocaleString()}`,
      met: coinsMet,
    });
  }

  const missingChecks = checks.filter((c) => !c.met);
  const canUnlock = missingChecks.length === 0;
  const summaryText = canUnlock
    ? '条件已全部达成，可立即锻造解锁！'
    : `还差：${missingChecks.map((c) => c.detail).join(' · ')}`;

  return {
    owned: false,
    canUnlock,
    coinsMet,
    materialsMet,
    milestonesMet,
    checks,
    missingChecks,
    summaryText,
  };
}

const SKIN_REQUIRED_STAGE: Record<WeaponSkinId, number> = {
  default: 0,
  silver: 1,
  purple: 3,
  gold: 4,
  red: 5,
};

export function evaluateSkinUnlockGate(
  state: PlayerState,
  skinId: WeaponSkinId
): SkinUnlockGateEvaluation {
  const owned =
    skinId === 'default' ||
    (Array.isArray(state.unlockedSkins) && state.unlockedSkins.includes(skinId));
  const requiredStage = SKIN_REQUIRED_STAGE[skinId] ?? 1;
  const { highestStageCleared } = getPlayerProgressionStats(state);
  const canAttempt = owned || highestStageCleared >= requiredStage;
  const reason = owned
    ? '已拥有'
    : canAttempt
      ? '已满足关卡要求，可参与考核'
      : requiredStage === 5
        ? '需先通关第 5 关总 BOSS'
        : `需先通关任意单元第 ${requiredStage} 关`;

  return {
    owned,
    canAttempt,
    requiredStage,
    highestStageCleared,
    reason,
  };
}

/**
 * Prevents infinite respawning-enemy coin farming in 3D Roam Arena while preserving 100% of honest run rewards.
 */
export function computeSafeCampaignCoins(
  res: { cratesOpened: number; bossDefeated: boolean; coinsEarned: number; medevacFailed?: boolean },
  stage: number,
  weaponCoinBonusPct: number
): number {
  const raw = Math.max(0, Math.round(res.coinsEarned || 0));
  if (res.cratesOpened <= 0) {
    return Math.min(raw, 400);
  }
  const mul = 1 + Math.max(0, weaponCoinBonusPct) / 100;
  const cratePart = res.cratesOpened * 780;
  const combatPart = res.bossDefeated ? 3200 + stage * 350 : 950;
  const ceiling = Math.round((cratePart + combatPart) * mul * (res.medevacFailed ? 0.5 : 1));
  return Math.min(raw, ceiling);
}

export const COMBO_TITLES: Record<number, { en: string; zh: string; color: string }> = {
  1: { en: 'FIRST BLOOD', zh: '一血破冰', color: '#38bdf8' },
  2: { en: 'DOUBLE KILL', zh: '双杀连击', color: '#2dd48a' },
  3: { en: 'TRIPLE KILL', zh: '三连决胜', color: '#eab308' },
  4: { en: 'QUADRA KILL', zh: '四连超凡', color: '#fb923c' },
  5: { en: 'PENTAKILL', zh: '五连绝世', color: '#f43f5e' },
  7: { en: 'LEGENDARY', zh: '天下无双 · 超神', color: '#facc15' },
};
