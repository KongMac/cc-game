import { getPlayerProgressionStats } from './gameCatalog';
import type { TacticalEcosystemSave } from './tacticalEcosystem';
import type { PlayerState, WeaponSkinId } from '../types/game';

// ============================================================================
// 7-TIER ORIGINAL 《苍穹行动 · 战术词域》 COSMETIC RARITY SYSTEM
// ============================================================================

export type CosmeticRarity =
  | 'standard'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary'
  | 'mythic'
  | 'collection';

export interface CosmeticRarityMeta {
  id: CosmeticRarity;
  label: string;
  shortLabel: string;
  enLabel: string;
  color: string;
  bg: string;
  border: string;
  glow: string;
  order: number;
}

export const RARITY_META: Record<CosmeticRarity, CosmeticRarityMeta> = {
  standard: {
    id: 'standard',
    label: '制式 · 灰',
    shortLabel: '制式',
    enLabel: 'STANDARD',
    color: '#94a3b8',
    bg: 'rgba(148, 163, 184, 0.16)',
    border: 'rgba(148, 163, 184, 0.36)',
    glow: 'none',
    order: 0,
  },
  uncommon: {
    id: 'uncommon',
    label: '优品 · 绿',
    shortLabel: '优品',
    enLabel: 'UNCOMMON',
    color: '#34d399',
    bg: 'rgba(52, 211, 153, 0.16)',
    border: 'rgba(52, 211, 153, 0.42)',
    glow: '0 0 10px rgba(52, 211, 153, 0.28)',
    order: 1,
  },
  rare: {
    id: 'rare',
    label: '精良 · 银蓝',
    shortLabel: '精良',
    enLabel: 'RARE',
    color: '#38bdf8',
    bg: 'rgba(56, 189, 248, 0.18)',
    border: 'rgba(56, 189, 248, 0.46)',
    glow: '0 0 12px rgba(56, 189, 248, 0.32)',
    order: 2,
  },
  epic: {
    id: 'epic',
    label: '史诗 · 紫',
    shortLabel: '史诗',
    enLabel: 'EPIC',
    color: '#c084fc',
    bg: 'rgba(192, 132, 252, 0.2)',
    border: 'rgba(192, 132, 252, 0.5)',
    glow: '0 0 14px rgba(192, 132, 252, 0.36)',
    order: 3,
  },
  legendary: {
    id: 'legendary',
    label: '传说 · 金',
    shortLabel: '传说',
    enLabel: 'LEGENDARY',
    color: '#facc15',
    bg: 'rgba(250, 204, 21, 0.22)',
    border: 'rgba(250, 204, 21, 0.54)',
    glow: '0 0 16px rgba(250, 204, 21, 0.4)',
    order: 4,
  },
  mythic: {
    id: 'mythic',
    label: '极品大红 · 红',
    shortLabel: '极品大红',
    enLabel: 'MYTHIC',
    color: '#fb7185',
    bg: 'rgba(244, 63, 94, 0.24)',
    border: 'rgba(251, 113, 133, 0.58)',
    glow: '0 0 18px rgba(244, 63, 94, 0.46)',
    order: 5,
  },
  collection: {
    id: 'collection',
    label: '苍穹典藏 · 圣金',
    shortLabel: '苍穹典藏',
    enLabel: 'APEX COLLECTION',
    color: '#fef08a',
    bg: 'linear-gradient(135deg, rgba(250,204,21,0.28), rgba(244,63,94,0.22), rgba(56,189,248,0.24))',
    border: 'rgba(254, 240, 138, 0.78)',
    glow: '0 0 22px rgba(250, 204, 21, 0.55)',
    order: 6,
  },
};

// ============================================================================
// UNLOCK MILESTONE CONTRACT (SHARED BY SKINS, CHARMS & SPRAYS)
// ============================================================================

export interface CosmeticUnlockRule {
  minMasteredWords?: number;
  minStagesCleared?: number;
  minBossDefeated?: number;
  minStudyCycles?: number;
  allowParentAirdrop?: boolean;
  label: string;
}

// ============================================================================
// WEAPON SKINS (LEGACY 5 + PRISM EPIC + CYBER GOLD + 圣光剑影 典藏外观!)
// ============================================================================

export type DeltaSkinId =
  | WeaponSkinId
  | 'prism_epic'
  | 'cyber_gold'
  | 'excalibur_angel'
  | 'excalibur_demon';

export type DeltaSkinSpecialFx = 'none' | 'prism_shimmer' | 'excalibur_angel' | 'excalibur_demon';

export interface DeltaSkinSpec {
  kind: 'skin';
  id: DeltaSkinId;
  /** Maps onto legacy WeaponSkinId when syncing with existing save slots. */
  legacySkinId: WeaponSkinId;
  name: string;
  subtitle: string;
  rarity: CosmeticRarity;
  seasonTag: string;
  color: string;
  bg: string;
  bodyHex: number;
  receiverHex: number;
  accentHex: number;
  emissiveHex: number;
  tracerHex: number;
  damageBonusPct: number;
  armorBonus: number;
  specialFx: DeltaSkinSpecialFx;
  unlockRule: CosmeticUnlockRule;
}

export const DELTA_SKINS: DeltaSkinSpec[] = [
  {
    kind: 'skin',
    id: 'default',
    legacySkinId: 'default',
    name: '制式暗钢',
    subtitle: '苍穹特勤署原厂磷化军工涂装',
    rarity: 'standard',
    seasonTag: '原厂制式',
    color: '#94a3b8',
    bg: 'rgba(148,163,184,0.16)',
    bodyHex: 0x3b4654,
    receiverHex: 0x242c36,
    accentHex: 0x94a3b8,
    emissiveHex: 0x2dd48a,
    tracerHex: 0xfbbf24,
    damageBonusPct: 0,
    armorBonus: 0,
    specialFx: 'none',
    unlockRule: { label: '初始已解锁' },
  },
  {
    kind: 'skin',
    id: 'silver',
    legacySkinId: 'silver',
    name: '极地精钢 · 银',
    subtitle: '翠岭溪谷高寒镀铬精钢涂装',
    rarity: 'rare',
    seasonTag: '战区精良',
    color: '#38bdf8',
    bg: 'rgba(56,189,248,0.18)',
    bodyHex: 0xd8e2ee,
    receiverHex: 0x9fb0c4,
    accentHex: 0xf8fafc,
    emissiveHex: 0x38bdf8,
    tracerHex: 0xe0f2fe,
    damageBonusPct: 12,
    armorBonus: 15,
    specialFx: 'none',
    unlockRule: {
      minMasteredWords: 12,
      minStagesCleared: 1,
      allowParentAirdrop: true,
      label: '掌握 ≥12 词 · 通关 ≥1 关（或家长空投）',
    },
  },
  {
    kind: 'skin',
    id: 'purple',
    legacySkinId: 'purple',
    name: '暗影电磁 · 紫',
    subtitle: '苍穹量子实验室暗紫镀膜',
    rarity: 'epic',
    seasonTag: '战区史诗',
    color: '#c084fc',
    bg: 'rgba(168,85,247,0.22)',
    bodyHex: 0x3b2259,
    receiverHex: 0x25143b,
    accentHex: 0xc084fc,
    emissiveHex: 0xa855f7,
    tracerHex: 0xd8b4fe,
    damageBonusPct: 24,
    armorBonus: 25,
    specialFx: 'none',
    unlockRule: {
      minMasteredWords: 28,
      minStagesCleared: 3,
      allowParentAirdrop: true,
      label: '掌握 ≥28 词 · 通关 ≥3 关（或家长空投）',
    },
  },
  {
    kind: 'skin',
    id: 'prism_epic',
    legacySkinId: 'purple',
    name: '极光棱镜 · 幻彩',
    subtitle: '苍穹人气系列 · 赛博青紫折射镀层',
    rarity: 'epic',
    seasonTag: '棱镜系列',
    color: '#a855f7',
    bg: 'rgba(139,92,246,0.24)',
    bodyHex: 0x2c3b72,
    receiverHex: 0x191d38,
    accentHex: 0x22d3ee,
    emissiveHex: 0xc084fc,
    tracerHex: 0x67e8f9,
    damageBonusPct: 28,
    armorBonus: 28,
    specialFx: 'prism_shimmer',
    unlockRule: {
      minMasteredWords: 36,
      minStagesCleared: 3,
      minStudyCycles: 2,
      allowParentAirdrop: true,
      label: '掌握 ≥36 词 · 通关 ≥3 关 · 完成 2 轮三步补给',
    },
  },
  {
    kind: 'skin',
    id: 'gold',
    legacySkinId: 'gold',
    name: '皇家暗金 · 金',
    subtitle: '赤沙古殿鎏金浮雕枪身',
    rarity: 'legendary',
    seasonTag: '战区传说',
    color: '#facc15',
    bg: 'rgba(250,204,21,0.22)',
    bodyHex: 0xd4a017,
    receiverHex: 0x262118,
    accentHex: 0xfde047,
    emissiveHex: 0xf59e0b,
    tracerHex: 0xfde047,
    damageBonusPct: 36,
    armorBonus: 35,
    specialFx: 'none',
    unlockRule: {
      minMasteredWords: 55,
      minStagesCleared: 4,
      minBossDefeated: 2,
      allowParentAirdrop: true,
      label: '掌握 ≥55 词 · 通关 ≥4 关 · 击破 BOSS ≥2 次',
    },
  },
  {
    kind: 'skin',
    id: 'cyber_gold',
    legacySkinId: 'gold',
    name: '沧澜鎏金 · 赛博',
    subtitle: '黑曜碳纤与高能鎏金光路导轨',
    rarity: 'legendary',
    seasonTag: '苍穹典藏',
    color: '#fbbf24',
    bg: 'rgba(245,158,11,0.24)',
    bodyHex: 0x1e2430,
    receiverHex: 0x141922,
    accentHex: 0xfbbf24,
    emissiveHex: 0x38bdf8,
    tracerHex: 0xfde047,
    damageBonusPct: 40,
    armorBonus: 40,
    specialFx: 'prism_shimmer',
    unlockRule: {
      minMasteredWords: 68,
      minStagesCleared: 5,
      minBossDefeated: 2,
      minStudyCycles: 3,
      allowParentAirdrop: true,
      label: '掌握 ≥68 词 · 通关 ≥5 关 · 完成 3 轮三步补给',
    },
  },
  {
    kind: 'skin',
    id: 'red',
    legacySkinId: 'red',
    name: '龙焰绝密 · 红',
    subtitle: '星港基地绝密大红熔岩烤漆',
    rarity: 'mythic',
    seasonTag: '极品大红',
    color: '#fb7185',
    bg: 'rgba(244,63,94,0.24)',
    bodyHex: 0x991b1b,
    receiverHex: 0x241015,
    accentHex: 0xf43f5e,
    emissiveHex: 0xff2e55,
    tracerHex: 0xfb7185,
    damageBonusPct: 50,
    armorBonus: 50,
    specialFx: 'none',
    unlockRule: {
      minMasteredWords: 85,
      minStagesCleared: 6,
      minBossDefeated: 3,
      allowParentAirdrop: true,
      label: '掌握 ≥85 词 · 通关 ≥6 关 · 击破 BOSS ≥3 次',
    },
  },
  {
    kind: 'skin',
    id: 'excalibur_angel',
    legacySkinId: 'gold',
    name: '圣光剑影 · 辉光圣刃',
    subtitle: '「星辉」赛季量子词砖典藏 · 骑士浮雕圣金 + 3D 能量剑脊 + 圣羽花瓣特效',
    rarity: 'collection',
    seasonTag: '星辉赛季 · 苍穹典藏',
    color: '#fef08a',
    bg: 'linear-gradient(135deg, rgba(254,240,138,0.28), rgba(56,189,248,0.22))',
    bodyHex: 0xf3ead6,
    receiverHex: 0xd6a536,
    accentHex: 0xfef08a,
    emissiveHex: 0x7dd3fc,
    tracerHex: 0xfef08a,
    damageBonusPct: 58,
    armorBonus: 55,
    specialFx: 'excalibur_angel',
    unlockRule: {
      minMasteredWords: 100,
      minStagesCleared: 8,
      minBossDefeated: 4,
      minStudyCycles: 4,
      allowParentAirdrop: true,
      label: '掌握 ≥100 词 · 击破 BOSS ≥4 次 · 完成 4 轮三步补给（或家长空投）',
    },
  },
  {
    kind: 'skin',
    id: 'excalibur_demon',
    legacySkinId: 'red',
    name: '圣光剑影 · 绯红魔刃',
    subtitle: '「星辉」赛季量子词砖暗黑典藏 · 黑曜熔金剑脊 + 炽焰玫瑰花瓣特效',
    rarity: 'collection',
    seasonTag: '星辉赛季 · 苍穹典藏',
    color: '#fb7185',
    bg: 'linear-gradient(135deg, rgba(244,63,94,0.3), rgba(245,158,11,0.24))',
    bodyHex: 0x1b1420,
    receiverHex: 0x45121d,
    accentHex: 0xf59e0b,
    emissiveHex: 0xf43f5e,
    tracerHex: 0xfb7185,
    damageBonusPct: 60,
    armorBonus: 58,
    specialFx: 'excalibur_demon',
    unlockRule: {
      minMasteredWords: 120,
      minStagesCleared: 10,
      minBossDefeated: 5,
      minStudyCycles: 5,
      allowParentAirdrop: true,
      label: '掌握 ≥120 词 · 击破 BOSS ≥5 次 · 完成 5 轮三步补给（或家长空投）',
    },
  },
];

export function getDeltaSkinSpec(skinId: string | undefined): DeltaSkinSpec {
  return DELTA_SKINS.find((s) => s.id === skinId) || DELTA_SKINS[0];
}

// ============================================================================
// WEAPON CHARMS (挂件 — PHYSICALLY MOUNTED ON 3D WEAPON SIDE RAIL!)
// ============================================================================

export type WeaponCharmId =
  | 'none'
  | 'scholar_star'
  | 'blackhawk_medal'
  | 'mandel_brick'
  | 'africa_heart'
  | 'wolf_totem'
  | 'sword_crest';

export interface WeaponCharmSpec {
  kind: 'charm';
  id: WeaponCharmId;
  name: string;
  subtitle: string;
  rarity: CosmeticRarity;
  icon: string;
  primaryHex: number;
  accentHex: number;
  emissiveHex: number;
  unlockRule: CosmeticUnlockRule;
}

export const WEAPON_CHARMS: WeaponCharmSpec[] = [
  {
    kind: 'charm',
    id: 'none',
    name: '无挂件',
    subtitle: '轻量化原厂导轨，零额外挂饰',
    rarity: 'standard',
    icon: '➖',
    primaryHex: 0x64748b,
    accentHex: 0x94a3b8,
    emissiveHex: 0x000000,
    unlockRule: { label: '初始已解锁' },
  },
  {
    kind: 'charm',
    id: 'scholar_star',
    name: '精良挂饰 · 星域星徽',
    subtitle: '蔚蓝星芒精英纪念徽章，闪耀星域战备荣誉',
    rarity: 'rare',
    icon: '⭐',
    primaryHex: 0x38bdf8,
    accentHex: 0xfde047,
    emissiveHex: 0x0284c7,
    unlockRule: {
      minMasteredWords: 12,
      minStudyCycles: 1,
      allowParentAirdrop: true,
      label: '掌握 ≥12 词 · 完成 1 轮三步补给',
    },
  },
  {
    kind: 'charm',
    id: 'blackhawk_medal',
    name: '史诗挂饰 · 苍鹰勋章',
    subtitle: '苍鹰突击行动专属双翼暗紫战术徽章',
    rarity: 'epic',
    icon: '🦅',
    primaryHex: 0x4c1d95,
    accentHex: 0xc084fc,
    emissiveHex: 0x9333ea,
    unlockRule: {
      minMasteredWords: 25,
      minStagesCleared: 2,
      allowParentAirdrop: true,
      label: '掌握 ≥25 词 · 通关 ≥2 关',
    },
  },
  {
    kind: 'charm',
    id: 'mandel_brick',
    name: '传说挂饰 · 量子微砖',
    subtitle: '高纯量子能量微缩词砖，检视时流光旋转',
    rarity: 'legendary',
    icon: '🟨',
    primaryHex: 0xeab308,
    accentHex: 0x38bdf8,
    emissiveHex: 0xf59e0b,
    unlockRule: {
      minMasteredWords: 45,
      minStagesCleared: 3,
      minStudyCycles: 2,
      allowParentAirdrop: true,
      label: '掌握 ≥45 词 · 通关 ≥3 关 · 完成 2 轮三步补给',
    },
  },
  {
    kind: 'charm',
    id: 'africa_heart',
    name: '极品挂饰 · 赤星之心',
    subtitle: '绝密红钻微雕挂饰，象征苍穹突围巅峰大红撤离',
    rarity: 'mythic',
    icon: '💎',
    primaryHex: 0xe11d48,
    accentHex: 0xfde047,
    emissiveHex: 0xff2e55,
    unlockRule: {
      minMasteredWords: 70,
      minBossDefeated: 3,
      minStudyCycles: 3,
      allowParentAirdrop: true,
      label: '掌握 ≥70 词 · 击破 BOSS ≥3 次 · 完成 3 轮三步补给',
    },
  },
  {
    kind: 'charm',
    id: 'wolf_totem',
    name: '典藏挂饰 · 星狼徽章',
    subtitle: '苍穹星狼典藏图腾，金瞳孤狼护佑枪膛',
    rarity: 'collection',
    icon: '🐺',
    primaryHex: 0x1e293b,
    accentHex: 0xfacc15,
    emissiveHex: 0x22d3ee,
    unlockRule: {
      minMasteredWords: 90,
      minBossDefeated: 4,
      minStudyCycles: 4,
      allowParentAirdrop: true,
      label: '掌握 ≥90 词 · 击破 BOSS ≥4 次 · 完成 4 轮三步补给（或家长空投）',
    },
  },
  {
    kind: 'charm',
    id: 'sword_crest',
    name: '典藏挂饰 · 圣刃微章',
    subtitle: '圣光剑影微缩翼剑圣徽，与典藏涂装共鸣闪耀',
    rarity: 'collection',
    icon: '⚔️',
    primaryHex: 0xf5c84c,
    accentHex: 0xfef08a,
    emissiveHex: 0x38bdf8,
    unlockRule: {
      minMasteredWords: 110,
      minBossDefeated: 5,
      minStudyCycles: 5,
      allowParentAirdrop: true,
      label: '掌握 ≥110 词 · 击破 BOSS ≥5 次 · 完成 5 轮三步补给（或家长空投）',
    },
  },
];

export function getWeaponCharmSpec(charmId: string | undefined): WeaponCharmSpec {
  return WEAPON_CHARMS.find((c) => c.id === charmId) || WEAPON_CHARMS[0];
}

// ============================================================================
// WEAPON SPRAYS / COATINGS (喷涂 — PROCEDURAL CanvasTexture RECEIVER OVERLAY!)
// ============================================================================

export type WeaponSprayId =
  | 'none'
  | 'dam_camo'
  | 'asara_sand'
  | 'prism_cyber'
  | 'blacktide_bolt'
  | 'glimmer_feather'
  | 'excalibur_petal';

export interface WeaponSpraySpec {
  kind: 'spray';
  id: WeaponSprayId;
  name: string;
  subtitle: string;
  rarity: CosmeticRarity;
  swatchGradient: string;
  unlockRule: CosmeticUnlockRule;
}

export const WEAPON_SPRAYS: WeaponSpraySpec[] = [
  {
    kind: 'spray',
    id: 'none',
    name: '原厂无喷涂',
    subtitle: '保留枪械本身金属纹理与原生皮肤光影',
    rarity: 'standard',
    swatchGradient: 'linear-gradient(135deg, #334155, #1e293b)',
    unlockRule: { label: '初始已解锁' },
  },
  {
    kind: 'spray',
    id: 'dam_camo',
    name: '沧澜水坝迷彩',
    subtitle: '沧澜水坝水泥与林地碎块几何迷彩喷涂',
    rarity: 'uncommon',
    swatchGradient: 'linear-gradient(135deg, #3f5743, #4a5568, #27323c)',
    unlockRule: {
      minMasteredWords: 8,
      allowParentAirdrop: true,
      label: '掌握 ≥8 词即可解锁',
    },
  },
  {
    kind: 'spray',
    id: 'asara_sand',
    name: '铁幕荒漠数码',
    subtitle: '铁幕荒漠战区像素级数码沙丘伪装涂装',
    rarity: 'rare',
    swatchGradient: 'linear-gradient(135deg, #c2a273, #8c6d46, #4b3d2c)',
    unlockRule: {
      minMasteredWords: 18,
      minStagesCleared: 1,
      allowParentAirdrop: true,
      label: '掌握 ≥18 词 · 通关 ≥1 关',
    },
  },
  {
    kind: 'spray',
    id: 'prism_cyber',
    name: '棱镜赛博条纹',
    subtitle: '赛博青紫斜切棱镜光带与微电路喷绘',
    rarity: 'epic',
    swatchGradient: 'linear-gradient(135deg, #22d3ee, #7c3aed, #ec4899)',
    unlockRule: {
      minMasteredWords: 35,
      minStudyCycles: 2,
      allowParentAirdrop: true,
      label: '掌握 ≥35 词 · 完成 2 轮三步补给',
    },
  },
  {
    kind: 'spray',
    id: 'blacktide_bolt',
    name: '黑潮雷霆闪电',
    subtitle: '暗潮碳黑基底叠加金青高压雷霆电弧纹',
    rarity: 'legendary',
    swatchGradient: 'linear-gradient(135deg, #0f172a, #38bdf8, #facc15)',
    unlockRule: {
      minMasteredWords: 55,
      minBossDefeated: 2,
      minStudyCycles: 3,
      allowParentAirdrop: true,
      label: '掌握 ≥55 词 · 击破 BOSS ≥2 次 · 完成 3 轮三步补给',
    },
  },
  {
    kind: 'spray',
    id: 'glimmer_feather',
    name: '星辉圣羽金纹',
    subtitle: '星辉赛季专属鎏金圣羽浮雕暗纹',
    rarity: 'mythic',
    swatchGradient: 'linear-gradient(135deg, #e2e8f0, #f59e0b, #38bdf8)',
    unlockRule: {
      minMasteredWords: 80,
      minBossDefeated: 4,
      minStudyCycles: 4,
      allowParentAirdrop: true,
      label: '掌握 ≥80 词 · 击破 BOSS ≥4 次 · 完成 4 轮三步补给',
    },
  },
  {
    kind: 'spray',
    id: 'excalibur_petal',
    name: '圣光剑影 · 花瓣圣印',
    subtitle: '骑士纹章与绯金玫瑰花瓣圣印，典藏级流光涂装',
    rarity: 'collection',
    swatchGradient: 'linear-gradient(135deg, #fef08a, #fb7185, #38bdf8)',
    unlockRule: {
      minMasteredWords: 100,
      minBossDefeated: 5,
      minStudyCycles: 5,
      allowParentAirdrop: true,
      label: '掌握 ≥100 词 · 击破 BOSS ≥5 次 · 完成 5 轮三步补给（或家长空投）',
    },
  },
];

export function getWeaponSpraySpec(sprayId: string | undefined): WeaponSpraySpec {
  return WEAPON_SPRAYS.find((s) => s.id === sprayId) || WEAPON_SPRAYS[0];
}

// ============================================================================
// ORIGINAL 《苍穹行动 · 战术词域》 5-MODE MISSION ALIGNMENT
// ============================================================================

export type DeltaMissionModeKey = 'roam' | 'siege' | 'tower' | 'extraction' | 'range';

export interface DeltaMissionModeSpec {
  key: DeltaMissionModeKey;
  label: string;
  shortLabel: string;
  enCode: string;
  subtitle: string;
  badge: string;
  accentColor: string;
}

export const DELTA_MISSION_MODES: Record<DeltaMissionModeKey, DeltaMissionModeSpec> = {
  roam: {
    key: 'roam',
    label: '苍穹突围',
    shortLabel: '苍穹突围',
    enCode: 'APEX OPS',
    subtitle: '3D 自由搜索补给箱 · 坦克与武装直升机多阶段决战撤离',
    badge: '主战搜打撤',
    accentColor: '#f59e0b',
  },
  siege: {
    key: 'siege',
    label: '全域空防',
    shortLabel: '全域空防',
    enCode: 'SKYLINE WARFARE',
    subtitle: '陆空战机无人机协同围城 · 高节奏声呐词弹狙击',
    badge: '陆空协同',
    accentColor: '#38bdf8',
  },
  tower: {
    key: 'tower',
    label: '苍鹰突击',
    shortLabel: '苍鹰突击',
    enCode: 'SKY HAWK',
    subtitle: '装甲重塔防线推进 · 积攒能量召唤天基轨道终极炮',
    badge: '攻坚推塔',
    accentColor: '#fb7185',
  },
  extraction: {
    key: 'extraction',
    label: '星库摸金',
    shortLabel: '星库摸金',
    enCode: 'VAULT RAID',
    subtitle: '破译激光绝密金库 · 夺取赤星晶核与量子词砖出大红',
    badge: '绝密大红',
    accentColor: '#facc15',
  },
  range: {
    key: 'range',
    label: '特勤靶场',
    shortLabel: '特勤靶场',
    enCode: 'TACTICAL RANGE',
    subtitle: '360° 改枪外观检视 · 挂件喷涂试射与精准词境校准',
    badge: '改枪校准',
    accentColor: '#2dd48a',
  },
};

// ============================================================================
// PERSISTENT COSMETICS SAVE & LEARNING-MILESTONE UNLOCK EVALUATOR
// ============================================================================

export interface CosmeticsSaveData {
  unlockedSkins: DeltaSkinId[];
  equippedSkin: DeltaSkinId;
  unlockedCharms: WeaponCharmId[];
  equippedCharm: WeaponCharmId;
  unlockedSprays: WeaponSprayId[];
  equippedSpray: WeaponSprayId;
  /** Cosmetic IDs explicitly granted by Parent Reward Airdrops (bypasses learning gate). */
  parentGrantedIds: string[];
}

export const DEFAULT_COSMETICS_SAVE: CosmeticsSaveData = {
  unlockedSkins: ['default'],
  equippedSkin: 'default',
  unlockedCharms: ['none'],
  equippedCharm: 'none',
  unlockedSprays: ['none'],
  equippedSpray: 'none',
  parentGrantedIds: [],
};

const VALID_SKIN_IDS = new Set<string>(DELTA_SKINS.map((s) => s.id));
const VALID_CHARM_IDS = new Set<string>(WEAPON_CHARMS.map((c) => c.id));
const VALID_SPRAY_IDS = new Set<string>(WEAPON_SPRAYS.map((s) => s.id));

function cosmeticsStorageKey(accountId: string): string {
  const safeId = (accountId || 'default').trim().toLowerCase() || 'default';
  return `delta_lexicon_cosmetics_v1_${safeId}`;
}

export function loadCosmeticsSave(accountId: string): CosmeticsSaveData {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_COSMETICS_SAVE };
    }
    const raw = window.localStorage.getItem(cosmeticsStorageKey(accountId));
    if (!raw) return { ...DEFAULT_COSMETICS_SAVE };
    const parsed = JSON.parse(raw) as Partial<CosmeticsSaveData> | null;
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_COSMETICS_SAVE };

    const unlockedSkins = Array.from(
      new Set<DeltaSkinId>([
        'default',
        ...(Array.isArray(parsed.unlockedSkins)
          ? (parsed.unlockedSkins.filter((id) => typeof id === 'string' && VALID_SKIN_IDS.has(id)) as DeltaSkinId[])
          : []),
      ])
    );
    const unlockedCharms = Array.from(
      new Set<WeaponCharmId>([
        'none',
        ...(Array.isArray(parsed.unlockedCharms)
          ? (parsed.unlockedCharms.filter((id) => typeof id === 'string' && VALID_CHARM_IDS.has(id)) as WeaponCharmId[])
          : []),
      ])
    );
    const unlockedSprays = Array.from(
      new Set<WeaponSprayId>([
        'none',
        ...(Array.isArray(parsed.unlockedSprays)
          ? (parsed.unlockedSprays.filter((id) => typeof id === 'string' && VALID_SPRAY_IDS.has(id)) as WeaponSprayId[])
          : []),
      ])
    );

    const equippedSkin: DeltaSkinId =
      typeof parsed.equippedSkin === 'string' && VALID_SKIN_IDS.has(parsed.equippedSkin)
        ? (parsed.equippedSkin as DeltaSkinId)
        : 'default';
    const equippedCharm: WeaponCharmId =
      typeof parsed.equippedCharm === 'string' && VALID_CHARM_IDS.has(parsed.equippedCharm)
        ? (parsed.equippedCharm as WeaponCharmId)
        : 'none';
    const equippedSpray: WeaponSprayId =
      typeof parsed.equippedSpray === 'string' && VALID_SPRAY_IDS.has(parsed.equippedSpray)
        ? (parsed.equippedSpray as WeaponSprayId)
        : 'none';

    const parentGrantedIds = Array.isArray(parsed.parentGrantedIds)
      ? parsed.parentGrantedIds.filter((id): id is string => typeof id === 'string')
      : [];

    return {
      unlockedSkins,
      equippedSkin,
      unlockedCharms,
      equippedCharm,
      unlockedSprays,
      equippedSpray,
      parentGrantedIds,
    };
  } catch {
    return { ...DEFAULT_COSMETICS_SAVE };
  }
}

export function saveCosmeticsSave(accountId: string, data: CosmeticsSaveData): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(cosmeticsStorageKey(accountId), JSON.stringify(data));
  } catch {
    // Ignore storage quota / private mode failures cleanly
  }
}

export type CosmeticCatalogItem = DeltaSkinSpec | WeaponCharmSpec | WeaponSpraySpec;

export interface CosmeticUnlockCheck {
  label: string;
  current: number;
  target: number;
  met: boolean;
}

export interface CosmeticUnlockEvaluation {
  unlocked: boolean;
  alreadyOwned: boolean;
  unlockedByParentDrop: boolean;
  canUnlockNow: boolean;
  progressPct: number;
  checks: CosmeticUnlockCheck[];
  missingReasons: string[];
  requirementSummary: string;
}

/**
 * Evaluates whether a Delta skin, weapon charm, or spray is unlocked via:
 * 1) starter item (`default` / `none`),
 * 2) already owned in PlayerState or CosmeticsSaveData,
 * 3) claimed Parent Reward Airdrop (when allowed), or
 * 4) real English learning milestones (words mastered, stages cleared, Boss kills, 3-step study cycles).
 */
export function evaluateCosmeticUnlock(
  state: PlayerState,
  eco: TacticalEcosystemSave | null | undefined,
  item: CosmeticCatalogItem,
  save?: CosmeticsSaveData
): CosmeticUnlockEvaluation {
  const isStarter = item.id === 'default' || item.id === 'none';

  const ownedInSave = save
    ? item.kind === 'skin'
      ? save.unlockedSkins.includes(item.id)
      : item.kind === 'charm'
        ? save.unlockedCharms.includes(item.id)
        : save.unlockedSprays.includes(item.id)
    : false;

  const ownedInLegacyState =
    item.kind === 'skin' &&
    Array.isArray(state.unlockedSkins) &&
    (state.unlockedSkins as string[]).includes(item.id);

  const parentGrantedInSave = Boolean(save?.parentGrantedIds?.includes(item.id));
  const parentGrantedInDrops = Boolean(
    item.unlockRule.allowParentAirdrop &&
      eco?.parentDrops?.some((drop) => {
        if (!drop.claimedAt) return false;
        if (item.kind === 'skin' && drop.rewardKind === 'skin') {
          if (drop.skinId && drop.skinId === item.id) return true;
          if (
            (item.id === 'excalibur_angel' || item.id === 'excalibur_demon') &&
            (drop.title.includes('圣光剑影') || drop.title.includes('典藏'))
          ) {
            return true;
          }
        }
        return drop.title.includes(item.name);
      })
  );

  const unlockedByParentDrop = parentGrantedInSave || parentGrantedInDrops;
  const alreadyOwned = isStarter || ownedInSave || ownedInLegacyState || unlockedByParentDrop;

  const stats = getPlayerProgressionStats(state);
  const studyCycles = eco?.studyCyclesCompleted ?? 0;
  const rule = item.unlockRule;
  const checks: CosmeticUnlockCheck[] = [];

  if (rule.minMasteredWords && rule.minMasteredWords > 0) {
    checks.push({
      label: '掌握单词',
      current: stats.wordsMastered,
      target: rule.minMasteredWords,
      met: stats.wordsMastered >= rule.minMasteredWords,
    });
  }
  if (rule.minStagesCleared && rule.minStagesCleared > 0) {
    checks.push({
      label: '通关关卡',
      current: stats.totalStagesCleared,
      target: rule.minStagesCleared,
      met: stats.totalStagesCleared >= rule.minStagesCleared,
    });
  }
  if (rule.minBossDefeated && rule.minBossDefeated > 0) {
    checks.push({
      label: '击破 BOSS',
      current: stats.bossDefeatedCount,
      target: rule.minBossDefeated,
      met: stats.bossDefeatedCount >= rule.minBossDefeated,
    });
  }
  if (rule.minStudyCycles && rule.minStudyCycles > 0) {
    checks.push({
      label: '三步补给闭环',
      current: studyCycles,
      target: rule.minStudyCycles,
      met: studyCycles >= rule.minStudyCycles,
    });
  }

  const allChecksMet = checks.every((c) => c.met);
  const progressPct =
    alreadyOwned || checks.length === 0
      ? 100
      : Math.round(
          (checks.reduce((acc, c) => acc + Math.min(1, c.current / Math.max(1, c.target)), 0) /
            checks.length) *
            100
        );

  const missingReasons = alreadyOwned
    ? []
    : checks.filter((c) => !c.met).map((c) => `${c.label} ${c.current}/${c.target}`);

  return {
    unlocked: alreadyOwned || allChecksMet,
    alreadyOwned,
    unlockedByParentDrop,
    canUnlockNow: !alreadyOwned && allChecksMet,
    progressPct,
    checks,
    missingReasons,
    requirementSummary: rule.label,
  };
}
