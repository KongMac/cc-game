import type { DeltaMapId, DeltaVehicleId, DeltaWeatherId } from './battlefieldMaps';
import type { UnitMissionSectionKey } from './unitFullMissionEngine';
import type { SectorId } from '../types/game';

export type BattleRoyalePresetId =
  | 'desert'
  | 'snow'
  | 'arctic'
  | 'island'
  | 'jungle'
  | 'dam'
  | 'space';

export interface BattleRoyalePresetSpec {
  id: BattleRoyalePresetId;
  name: string;
  modeBadge: string;
  mapId: DeltaMapId;
  weatherId: DeltaWeatherId;
  vehicleId: DeltaVehicleId;
  accentHex: string;
  summary: string;
  wallHex: number;
  roofHex: number;
  trimHex: number;
}

export const BATTLE_ROYALE_PRESETS: BattleRoyalePresetSpec[] = [
  {
    id: 'desert',
    name: '沙漠吃鸡 · 赤沙古城',
    modeBadge: 'DESERT',
    mapId: 'brakkesh',
    weatherId: 'sandstorm',
    vehicleId: 'armored_buggy',
    accentHex: '#f59e0b',
    summary: '黄沙漫卷 + 沙漠高速突击车 + 6 栋砂岩堡垒房区搜打撤',
    wallHex: 0xb99a74,
    roofHex: 0x7a6248,
    trimHex: 0xf59e0b,
  },
  {
    id: 'snow',
    name: '雪地吃鸡 · 极寒冰原',
    modeBadge: 'SNOW',
    mapId: 'vikendi_glacier',
    weatherId: 'blizzard_night',
    vehicleId: 'snowmobile',
    accentHex: '#38bdf8',
    summary: '极夜暴雪 + 极地雪地摩托 + 6 栋冰原防寒哨房搜打撤',
    wallHex: 0x8ea3b8,
    roofHex: 0xdbeafe,
    trimHex: 0x38bdf8,
  },
  {
    id: 'island',
    name: '海岛吃鸡 · 艾伦湾',
    modeBadge: 'ISLAND',
    mapId: 'erangel_island',
    weatherId: 'storm_rain',
    vehicleId: 'uaz_jeep',
    accentHex: '#22c55e',
    summary: '雷暴雨战区 + 经典战术越野吉普 + 6 栋海岛据点房区搜打撤',
    wallHex: 0x7c867e,
    roofHex: 0x4b554e,
    trimHex: 0x22c55e,
  },
  {
    id: 'jungle',
    name: '雨林吃鸡 · 萨诺营',
    modeBadge: 'JUNGLE',
    mapId: 'sanhok_jungle',
    weatherId: 'dense_fog',
    vehicleId: 'uaz_jeep',
    accentHex: '#10b981',
    summary: '热带浓雾丛林 + 越野车穿梭 + 6 栋雨林木石哨所搜打撤',
    wallHex: 0x677562,
    roofHex: 0x3d4f3d,
    trimHex: 0x10b981,
  },
  {
    id: 'arctic',
    name: '极光雪原 · 科研哨站',
    modeBadge: 'AURORA',
    mapId: 'arctic_outpost',
    weatherId: 'aurora_night',
    vehicleId: 'snowmobile',
    accentHex: '#2dd4bf',
    summary: '极光夜空 + 极地雪地摩托 + 6 栋科研穹顶站搜打撤',
    wallHex: 0x7e96a8,
    roofHex: 0xcfe8f7,
    trimHex: 0x2dd4bf,
  },
  {
    id: 'dam',
    name: '水坝突袭 · 沧澜枢纽',
    modeBadge: 'DAM',
    mapId: 'zero_dam',
    weatherId: 'clear_day',
    vehicleId: 'uaz_jeep',
    accentHex: '#14b8a6',
    summary: '晴空强光 + 战术越野车 + 6 栋混凝土厂房搜打撤',
    wallHex: 0x6f7b87,
    roofHex: 0x45505c,
    trimHex: 0x14b8a6,
  },
  {
    id: 'space',
    name: '科幻吃鸡 · 星港基地',
    modeBadge: 'SPACE',
    mapId: 'space_city',
    weatherId: 'emp_eclipse',
    vehicleId: 'main_tank',
    accentHex: '#06b6d4',
    summary: '电磁日蚀 + 重装主战坦克驾驶 + 6 栋钛合金机库搜打撤',
    wallHex: 0x475569,
    roofHex: 0x1e293b,
    trimHex: 0x06b6d4,
  },
];

export function getBattleRoyalePreset(id?: string): BattleRoyalePresetSpec {
  const found = BATTLE_ROYALE_PRESETS.find((p) => p.id === id);
  return found || BATTLE_ROYALE_PRESETS[0];
}

export function getDefaultBattleRoyalePresetForSector(sectorId: SectorId): BattleRoyalePresetSpec {
  const num = Number.parseInt(String(sectorId).replace(/\D/g, ''), 10);
  if (!Number.isFinite(num) || num <= 0) return BATTLE_ROYALE_PRESETS[0];
  return BATTLE_ROYALE_PRESETS[(num - 1) % BATTLE_ROYALE_PRESETS.length];
}

export interface BattleRoyaleHouseSpec {
  index: number;
  sectionKey: UnitMissionSectionKey;
  code: string;
  name: string;
  shortName: string;
  phaseLabel: string;
  points: number;
  lootTitle: string;
  lootBonusText: string;
  x: number;
  z: number;
  doorSide: 'east' | 'west';
  accentHex: string;
}

export const BATTLE_ROYALE_HOUSES: BattleRoyaleHouseSpec[] = [
  {
    index: 0,
    sectionKey: 'listening',
    code: 'B1',
    name: '1号房 · 声呐监听站',
    shortName: '声呐监听站',
    phaseLabel: '阶段一 · 声呐截听',
    points: 18,
    lootTitle: '三级防弹头盔 + 声呐定位包',
    lootBonusText: '护甲 +35 · 弹药全满',
    x: -15.5,
    z: 11.5,
    doorSide: 'east',
    accentHex: '#38bdf8',
  },
  {
    index: 1,
    sectionKey: 'grammar',
    code: 'B2',
    name: '2号房 · 军械构装库',
    shortName: '军械构装库',
    phaseLabel: '阶段二 · 语法破阵',
    points: 20,
    lootTitle: '高穿透穿甲弹匣 + 枪口制退器',
    lootBonusText: '火力 +25% · 护甲 +25',
    x: 15.5,
    z: 11.5,
    doorSide: 'west',
    accentHex: '#f59e0b',
  },
  {
    index: 2,
    sectionKey: 'cloze',
    code: 'B3',
    name: '3号房 · 密文档案馆',
    shortName: '密文档案馆',
    phaseLabel: '阶段三 · 密文补全',
    points: 16,
    lootTitle: '三级重型防弹衣 + 战地医疗箱',
    lootBonusText: '生命回满 · 护甲 +45',
    x: -16.5,
    z: -1.5,
    doorSide: 'east',
    accentHex: '#10b981',
  },
  {
    index: 3,
    sectionKey: 'reading',
    code: 'B4',
    name: '4号房 · 指挥情报楼',
    shortName: '指挥情报楼',
    phaseLabel: '阶段四 · 情报研判双篇',
    points: 24,
    lootTitle: '卫星全域雷达 + 高爆穿甲套件',
    lootBonusText: '脉冲透视敌军 · 火力 +25%',
    x: 16.5,
    z: -1.5,
    doorSide: 'west',
    accentHex: '#fbbf24',
  },
  {
    index: 4,
    sectionKey: 'syntax',
    code: 'B5',
    name: '5号房 · 工程维修站',
    shortName: '工程维修站',
    phaseLabel: '阶段五 · 语篇构装',
    points: 12,
    lootTitle: '载具纳米装甲 + 肾上腺素针',
    lootBonusText: '满血满甲 · 移速提升',
    x: -14.0,
    z: -14.5,
    doorSide: 'east',
    accentHex: '#2dd4bf',
  },
  {
    index: 5,
    sectionKey: 'writing',
    code: 'B6',
    name: '6号房 · 电报撤离塔',
    shortName: '电报撤离塔',
    phaseLabel: '阶段六 · 战地电报',
    points: 10,
    lootTitle: '撤离信标密钥 + 空运通行码',
    lootBonusText: '解锁北坪直升机大吉大利撤离',
    x: 12.5,
    z: -15.5,
    doorSide: 'west',
    accentHex: '#f97316',
  },
];

export interface BattleRoyaleSectionProgress {
  sectionIdx: number;
  answered: number;
  total: number;
  cleared: boolean;
}

export interface BattleRoyaleCombatStats {
  kills: number;
  housesCleared: number;
  headshots: number;
  vehicleDrivenSec: number;
  npcTalkedCount: number;
  mapName: string;
  weatherName: string;
  vehicleName: string;
}
