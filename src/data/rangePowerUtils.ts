/**
 * Zero-dependency weapon skin & range calibration power utilities.
 * Extracted from `campaignSystem.ts` so `App.tsx` can compute HUD power tiers and skins
 * without pulling `haidianExam`, `listeningSignalCatcher`, `reading`, or `vocab` into `index.js`.
 */

import type { PlayerState, WeaponSkinId } from '../types/game';

export interface WeaponSkinSpec {
  id: WeaponSkinId;
  name: string;
  tierLabel: string;
  color: string;
  bg: string;
  bodyHex: number;
  receiverHex: number;
  accentHex: number;
  emissiveHex: number;
  tracerHex: number;
  damageBonusPct: number;
  armorBonus: number;
  unlockTrack: string;
  trialCount: number;
  trialPassMin: number;
  trialDesc: string;
}

export const WEAPON_SKINS: WeaponSkinSpec[] = [
  {
    id: 'default',
    name: '制式暗钢',
    tierLabel: '制式',
    color: '#94a3b8',
    bg: 'rgba(148,163,184,0.16)',
    bodyHex: 0x3b4654,
    receiverHex: 0x242c36,
    accentHex: 0x94a3b8,
    emissiveHex: 0x2dd48a,
    tracerHex: 0xfbbf24,
    damageBonusPct: 0,
    armorBonus: 0,
    unlockTrack: '初始制式涂装',
    trialCount: 0,
    trialPassMin: 0,
    trialDesc: '初始已解锁',
  },
  {
    id: 'silver',
    name: '极地精钢 · 银',
    tierLabel: '银色 · 精良',
    color: '#e2e8f0',
    bg: 'rgba(226,232,240,0.2)',
    bodyHex: 0xd8e2ee,
    receiverHex: 0x9fb0c4,
    accentHex: 0xf8fafc,
    emissiveHex: 0x38bdf8,
    tracerHex: 0xe0f2fe,
    damageBonusPct: 12,
    armorBonus: 15,
    unlockTrack: '第1~2关 · 前哨词弹破译',
    trialCount: 2,
    trialPassMin: 2,
    trialDesc: '2 项核心密文校验全通',
  },
  {
    id: 'purple',
    name: '暗影电磁 · 紫',
    tierLabel: '紫色 · 史诗',
    color: '#c084fc',
    bg: 'rgba(168,85,247,0.22)',
    bodyHex: 0x3b2259,
    receiverHex: 0x25143b,
    accentHex: 0xc084fc,
    emissiveHex: 0xa855f7,
    tracerHex: 0xd8b4fe,
    damageBonusPct: 24,
    armorBonus: 25,
    unlockTrack: '第3关 · 战术构装防线',
    trialCount: 3,
    trialPassMin: 3,
    trialDesc: '3 项加密逻辑校验全通',
  },
  {
    id: 'gold',
    name: '皇家暗金 · 金',
    tierLabel: '金色 · 传说',
    color: '#facc15',
    bg: 'rgba(250,204,21,0.22)',
    bodyHex: 0xd4a017,
    receiverHex: 0x262118,
    accentHex: 0xfde047,
    emissiveHex: 0xf59e0b,
    tracerHex: 0xfde047,
    damageBonusPct: 36,
    armorBonus: 35,
    unlockTrack: '第4关 · 声呐侦听与情报破译',
    trialCount: 4,
    trialPassMin: 3,
    trialDesc: '4 项电台/情报综合校验（≥3项通过）',
  },
  {
    id: 'red',
    name: '龙焰绝密 · 红',
    tierLabel: '红色 · 大红绝密',
    color: '#fb7185',
    bg: 'rgba(244,63,94,0.24)',
    bodyHex: 0x991b1b,
    receiverHex: 0x241015,
    accentHex: 0xf43f5e,
    emissiveHex: 0xff2e55,
    tracerHex: 0xfb7185,
    damageBonusPct: 50,
    armorBonus: 50,
    unlockTrack: '第5关 · 战区总BOSS击杀',
    trialCount: 5,
    trialPassMin: 4,
    trialDesc: '5 项终极综合+密钥甄别校验（≥4项通过）',
  },
];

export function getSkinSpec(skinId: WeaponSkinId | undefined): WeaponSkinSpec {
  return WEAPON_SKINS.find((s) => s.id === skinId) || WEAPON_SKINS[0];
}

export interface RangePowerTier {
  level: number;
  label: string;
  damageBonusPct: number;
  armorBonus: number;
  nextScore: number | null;
}

/** Range Learning directly powers up battlefield weapon damage & armor! */
export function computeRangePowerTier(rangeBestScore: number): RangePowerTier {
  if (rangeBestScore >= 8000) {
    return { level: 4, label: '校准 MAX', damageBonusPct: 45, armorBonus: 45, nextScore: null };
  }
  if (rangeBestScore >= 5000) {
    return { level: 3, label: '校准 Lv.3', damageBonusPct: 32, armorBonus: 30, nextScore: 8000 };
  }
  if (rangeBestScore >= 2500) {
    return { level: 2, label: '校准 Lv.2', damageBonusPct: 20, armorBonus: 20, nextScore: 5000 };
  }
  if (rangeBestScore >= 1000) {
    return { level: 1, label: '校准 Lv.1', damageBonusPct: 10, armorBonus: 10, nextScore: 2500 };
  }
  return { level: 0, label: '校准 Lv.0', damageBonusPct: 0, armorBonus: 0, nextScore: 1000 };
}

export function computeTotalCombatPower(state: PlayerState) {
  const skin = getSkinSpec(state.equippedSkin);
  const rangeTier = computeRangePowerTier(state.rangeBestScore || 0);
  const wpLv = Math.max(1, state.weaponLevels?.[state.equippedGear.weapon] || 1);
  const weaponLvDmgPct = (wpLv - 1) * 10;
  const weaponLvArmor = (wpLv - 1) * 10;
  return {
    weaponLevel: wpLv,
    skin,
    rangeTier,
    totalDamageBonusPct: skin.damageBonusPct + rangeTier.damageBonusPct + weaponLvDmgPct,
    totalArmorBonus: skin.armorBonus + rangeTier.armorBonus + weaponLvArmor,
  };
}
