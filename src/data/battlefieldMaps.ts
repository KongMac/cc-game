// ============================================================================
// 《苍穹行动 · 战术词域》 ORIGINAL BATTLEFIELD MAPS, DYNAMIC WEATHER,
// 3D VEHICLES & ENV PREFS (v24 PUBG-Style Expansion + 90+ Mastery Unlocks)
// Shared data contract consumed by environmentBuilder3D.ts, tacticalVehicles3D.ts,
// PhotorealPBR.ts, 3D combat arenas, GemVaultModal, and Lobby selectors.
// ============================================================================

export type DeltaMapId =
  | 'zero_dam'
  | 'layali_grove'
  | 'space_city'
  | 'brakkesh'
  | 'arctic_outpost'
  | 'erangel_island'
  | 'sanhok_jungle'
  | 'vikendi_glacier';

export type DeltaWeatherId =
  | 'clear_day'
  | 'golden_dusk'
  | 'storm_rain'
  | 'sandstorm'
  | 'blizzard_night'
  | 'dense_fog'
  | 'aurora_night'
  | 'emp_eclipse';

export type DeltaVehicleId =
  | 'none'
  | 'uaz_jeep'
  | 'armored_buggy'
  | 'snowmobile'
  | 'main_tank'
  | 'stealth_gunship';

export type WorldUnlockCertKey =
  | 'reading_90'
  | 'listening_90'
  | 'writing_90'
  | 'math_90'
  | 'physics_90'
  | 'chinese_90'
  | 'history_90';

export interface WorldAssetUnlockRule {
  requiredCerts: WorldUnlockCertKey[];
  gemCost: number;
  unlockHint: string;
}

export interface DeltaMapSpec {
  id: DeltaMapId;
  name: string;
  subtitle: string;
  code: string;
  icon: string;
  badgeColor: string;
  description: string;
  defaultWeather: DeltaWeatherId;
  groundPrimaryHex: string;
  groundSecondaryHex: string;
  accentHex: string;
  structurePrimaryHex: string;
  structureSecondaryHex: string;
  landmarkType:
    | 'dam'
    | 'villa'
    | 'launchpad'
    | 'citadel'
    | 'outpost'
    | 'island'
    | 'jungle'
    | 'glacier';
  recommendedStage?: number;
  unlockRule: WorldAssetUnlockRule;
}

export interface DeltaWeatherSpec {
  id: DeltaWeatherId;
  name: string;
  icon: string;
  description: string;
  skyTopHex: string;
  skyHorizonHex: string;
  fogHex: string;
  fogDensity: number;
  sunColorHex: string;
  sunIntensity: number;
  sunPosition: [number, number, number];
  ambientColorHex: string;
  ambientIntensity: number;
  hemiSkyHex: string;
  hemiGroundHex: string;
  hemiIntensity: number;
  groundRoughness: number;
  particleType: 'none' | 'dust' | 'rain' | 'sand' | 'snow' | 'fog' | 'aurora' | 'emp';
  particleColorHex: string;
  particleCountDesktop: number;
  particleCountMobile: number;
  lightningEnabled?: boolean;
  unlockRule: WorldAssetUnlockRule;
}

export interface DeltaVehicleSpec {
  id: DeltaVehicleId;
  name: string;
  subtitle: string;
  code: string;
  icon: string;
  badgeColor: string;
  description: string;
  accentHex: string;
  unlockRule: WorldAssetUnlockRule;
}

export interface BattlefieldEnvPrefs {
  mapId: DeltaMapId;
  weatherId: DeltaWeatherId;
  vehicleId?: DeltaVehicleId;
}

export const ENV_STORAGE_PREFIX = 'delta_lexicon_env_v1_';

export const DELTA_MAPS: DeltaMapSpec[] = [
  {
    id: 'zero_dam',
    name: '沧澜水坝',
    subtitle: '混凝土泄洪枢纽 · 货柜防线',
    code: 'CL-01',
    icon: 'CL-01',
    badgeColor: '#14b8a6',
    description:
      '标志性水电枢纽战区：巨型混凝土斜坡泄洪大坝、青碧蓄水库区、堆叠集装箱群与黄黑警戒工业防线交错。',
    defaultWeather: 'clear_day',
    groundPrimaryHex: '#3d4652',
    groundSecondaryHex: '#2c343e',
    accentHex: '#f59e0b',
    structurePrimaryHex: '#64707d',
    structureSecondaryHex: '#14b8a6',
    landmarkType: 'dam',
    recommendedStage: 1,
    unlockRule: {
      requiredCerts: [],
      gemCost: 0,
      unlockHint: '初始解锁',
    },
  },
  {
    id: 'layali_grove',
    name: '翠岭溪谷',
    subtitle: '山坡庄园拱廊 · 雷达高地',
    code: 'CL-02',
    icon: 'CL-02',
    badgeColor: '#f59e0b',
    description:
      '丘陵海岸庄园战区：地中海红瓦石拱别墅、层叠柏树林、鹅卵石战术广场与山脊雷达中继站视野层次分明。',
    defaultWeather: 'golden_dusk',
    groundPrimaryHex: '#6d6558',
    groundSecondaryHex: '#4d5744',
    accentHex: '#d97706',
    structurePrimaryHex: '#b89b7a',
    structureSecondaryHex: '#8c4a32',
    landmarkType: 'villa',
    recommendedStage: 2,
    unlockRule: {
      requiredCerts: ['reading_90'],
      gemCost: 2,
      unlockHint: '英语阅读 90+ 认证 · 2 颗宝石',
    },
  },
  {
    id: 'space_city',
    name: '星港基地',
    subtitle: '发射塔架停机坪 · 科幻塔台',
    code: 'XG-03',
    icon: 'XG-03',
    badgeColor: '#38bdf8',
    description:
      '高科技星港发射中心：高耸红白火箭发射桁架、流光青蓝滑行跑道、弧形玻璃控制塔台与模块化科技掩体。',
    defaultWeather: 'clear_day',
    groundPrimaryHex: '#3a4350',
    groundSecondaryHex: '#232b36',
    accentHex: '#38bdf8',
    structurePrimaryHex: '#cbd5e1',
    structureSecondaryHex: '#e11d48',
    landmarkType: 'launchpad',
    recommendedStage: 3,
    unlockRule: {
      requiredCerts: ['math_90'],
      gemCost: 3,
      unlockHint: '数学 90+ 认证 · 3 颗宝石',
    },
  },
  {
    id: 'brakkesh',
    name: '赤沙古城',
    subtitle: '烈日砂岩城塞 · 沙袋市集',
    code: 'CS-04',
    icon: 'CS-04',
    badgeColor: '#fb923c',
    description:
      '烈日灼烤的北非风貌古城：厚重砂岩城塞拱门、阶梯古堡巷道、沙漠市集货运掩体与前沿沙袋火力工事。',
    defaultWeather: 'sandstorm',
    groundPrimaryHex: '#9f7e56',
    groundSecondaryHex: '#7a5e3e',
    accentHex: '#ea580c',
    structurePrimaryHex: '#c4a278',
    structureSecondaryHex: '#8f6b47',
    landmarkType: 'citadel',
    recommendedStage: 4,
    unlockRule: {
      requiredCerts: ['history_90'],
      gemCost: 3,
      unlockHint: '历史 90+ 认证 · 3 颗宝石',
    },
  },
  {
    id: 'arctic_outpost',
    name: '极光科研站',
    subtitle: '冰原科考基地 · 热能燃料塔',
    code: 'JG-05',
    icon: 'JG-05',
    badgeColor: '#7dd3fc',
    description:
      '极夜雪原钢构前哨：冷冽冰川山脊、防风圆顶科考站、亮橙热能储罐与泛蓝跑道引导信标纵横雪地。',
    defaultWeather: 'blizzard_night',
    groundPrimaryHex: '#bccce0',
    groundSecondaryHex: '#6d8299',
    accentHex: '#f97316',
    structurePrimaryHex: '#475569',
    structureSecondaryHex: '#38bdf8',
    landmarkType: 'outpost',
    recommendedStage: 5,
    unlockRule: {
      requiredCerts: ['physics_90'],
      gemCost: 4,
      unlockHint: '物理 90+ 认证 · 4 颗宝石',
    },
  },
  {
    id: 'erangel_island',
    name: '绝地海岛·艾伦湾',
    subtitle: '跨海钢桁大桥 · 红白灯塔湾',
    code: 'EG-06',
    icon: 'EG-06',
    badgeColor: '#22c55e',
    description:
      '经典海岛战术港湾：跨海钢铁桁架公路桥、旋转光束红白海防灯塔、苍翠海岸松林与粼粼海面交织。',
    defaultWeather: 'clear_day',
    groundPrimaryHex: '#4e5b49',
    groundSecondaryHex: '#3a4638',
    accentHex: '#f97316',
    structurePrimaryHex: '#7b8794',
    structureSecondaryHex: '#b91c1c',
    landmarkType: 'island',
    recommendedStage: 6,
    unlockRule: {
      requiredCerts: ['listening_90'],
      gemCost: 4,
      unlockHint: '英语听力 90+ 认证 · 4 颗宝石',
    },
  },
  {
    id: 'sanhok_jungle',
    name: '秘境雨林·萨诺营',
    subtitle: '青苔古庙遗迹 · 迷雾雨林河',
    code: 'SN-07',
    icon: 'SN-07',
    badgeColor: '#10b981',
    description:
      '湿润热带雨林秘境：苔藓覆盖的阶梯古石庙遗迹、层叠阔叶林冠、反光湿润岩地与薄雾缭绕的丛林河道。',
    defaultWeather: 'dense_fog',
    groundPrimaryHex: '#394a3a',
    groundSecondaryHex: '#253328',
    accentHex: '#10b981',
    structurePrimaryHex: '#636d5d',
    structureSecondaryHex: '#2f5d3f',
    landmarkType: 'jungle',
    recommendedStage: 7,
    unlockRule: {
      requiredCerts: ['chinese_90'],
      gemCost: 4,
      unlockHint: '语文 90+ 认证 · 4 颗宝石',
    },
  },
  {
    id: 'vikendi_glacier',
    name: '极寒冰原·维寒港',
    subtitle: '晶簇冰峰镜湖 · 高山瞭望塔',
    code: 'VK-08',
    icon: 'VK-08',
    badgeColor: '#60a5fa',
    description:
      '北境寒潮冰原港口：多面体晶簇冰川山峰、镜面封冻冰湖、木石混合高山瞭望塔与凛冽雪岭防线。',
    defaultWeather: 'aurora_night',
    groundPrimaryHex: '#c6d8ec',
    groundSecondaryHex: '#7691ad',
    accentHex: '#38bdf8',
    structurePrimaryHex: '#52657a',
    structureSecondaryHex: '#93c5fd',
    landmarkType: 'glacier',
    recommendedStage: 8,
    unlockRule: {
      requiredCerts: ['history_90', 'writing_90'],
      gemCost: 5,
      unlockHint: '历史 + 英语写作 90+ 认证 · 5 颗宝石',
    },
  },
];

export const DELTA_WEATHERS: DeltaWeatherSpec[] = [
  {
    id: 'clear_day',
    name: '晴空微光',
    icon: 'W-01',
    description: '通透战术晴空与清晰日光投影，远距瞄准与词义判读视野最佳。',
    skyTopHex: '#1e3a5f',
    skyHorizonHex: '#7cb5d9',
    fogHex: '#6c9ec4',
    fogDensity: 0.0055,
    sunColorHex: '#fff5e0',
    sunIntensity: 2.15,
    sunPosition: [28, 42, 22],
    ambientColorHex: '#a8c4df',
    ambientIntensity: 0.62,
    hemiSkyHex: '#8ecae6',
    hemiGroundHex: '#374151',
    hemiIntensity: 0.72,
    groundRoughness: 0.78,
    particleType: 'dust',
    particleColorHex: '#f8fafc',
    particleCountDesktop: 120,
    particleCountMobile: 56,
    lightningEnabled: false,
    unlockRule: {
      requiredCerts: [],
      gemCost: 0,
      unlockHint: '初始解锁',
    },
  },
  {
    id: 'golden_dusk',
    name: '黄昏余晖',
    icon: 'W-02',
    description: '斜阳低角度暖金余晖勾勒掩体轮廓，暮色层次厚重富有电影质感。',
    skyTopHex: '#1b2342',
    skyHorizonHex: '#e88b4f',
    fogHex: '#8a5a44',
    fogDensity: 0.0072,
    sunColorHex: '#ffb067',
    sunIntensity: 2.3,
    sunPosition: [-36, 17, 26],
    ambientColorHex: '#946b68',
    ambientIntensity: 0.56,
    hemiSkyHex: '#f59e6c',
    hemiGroundHex: '#2e2736',
    hemiIntensity: 0.68,
    groundRoughness: 0.72,
    particleType: 'dust',
    particleColorHex: '#fde68a',
    particleCountDesktop: 160,
    particleCountMobile: 72,
    lightningEnabled: false,
    unlockRule: {
      requiredCerts: ['reading_90'],
      gemCost: 1,
      unlockHint: '英语阅读 90+ 认证 · 1 颗宝石',
    },
  },
  {
    id: 'storm_rain',
    name: '暴雨雷电',
    icon: 'W-03',
    description: '斜飞暴雨与湿润反光地面交织，远空偶现冷蓝雷光脉冲极具临场张力。',
    skyTopHex: '#0c1420',
    skyHorizonHex: '#2f4156',
    fogHex: '#223142',
    fogDensity: 0.0115,
    sunColorHex: '#a5c8f0',
    sunIntensity: 1.35,
    sunPosition: [18, 36, -16],
    ambientColorHex: '#5a7391',
    ambientIntensity: 0.58,
    hemiSkyHex: '#647f9e',
    hemiGroundHex: '#17202c',
    hemiIntensity: 0.62,
    groundRoughness: 0.22,
    particleType: 'rain',
    particleColorHex: '#bae6fd',
    particleCountDesktop: 480,
    particleCountMobile: 210,
    lightningEnabled: true,
    unlockRule: {
      requiredCerts: ['listening_90'],
      gemCost: 2,
      unlockHint: '英语听力 90+ 认证 · 2 颗宝石',
    },
  },
  {
    id: 'sandstorm',
    name: '沙尘风暴',
    icon: 'W-04',
    description: '漫卷金褐沙尘与烈日暖雾笼罩战区，考验中近距精准突围与听声辨位。',
    skyTopHex: '#4f3822',
    skyHorizonHex: '#c99352',
    fogHex: '#a87843',
    fogDensity: 0.0135,
    sunColorHex: '#ffd18c',
    sunIntensity: 1.85,
    sunPosition: [30, 26, 18],
    ambientColorHex: '#b38959',
    ambientIntensity: 0.68,
    hemiSkyHex: '#d9a462',
    hemiGroundHex: '#5c4328',
    hemiIntensity: 0.7,
    groundRoughness: 0.9,
    particleType: 'sand',
    particleColorHex: '#e7c288',
    particleCountDesktop: 440,
    particleCountMobile: 190,
    lightningEnabled: false,
    unlockRule: {
      requiredCerts: ['history_90'],
      gemCost: 2,
      unlockHint: '历史 90+ 认证 · 2 颗宝石',
    },
  },
  {
    id: 'blizzard_night',
    name: '极夜风雪',
    icon: 'W-05',
    description: '深蓝极光夜幕下细雪纷飞，冷冽月光与基地暖灯形成高对比度雪原战场。',
    skyTopHex: '#060d1c',
    skyHorizonHex: '#1a3652',
    fogHex: '#15293e',
    fogDensity: 0.0105,
    sunColorHex: '#93d5ff',
    sunIntensity: 1.45,
    sunPosition: [-22, 34, -24],
    ambientColorHex: '#5c82a8',
    ambientIntensity: 0.62,
    hemiSkyHex: '#4ea8de',
    hemiGroundHex: '#1b2b3d',
    hemiIntensity: 0.75,
    groundRoughness: 0.42,
    particleType: 'snow',
    particleColorHex: '#e0f2fe',
    particleCountDesktop: 420,
    particleCountMobile: 185,
    lightningEnabled: false,
    unlockRule: {
      requiredCerts: ['physics_90'],
      gemCost: 3,
      unlockHint: '物理 90+ 认证 · 3 颗宝石',
    },
  },
  {
    id: 'dense_fog',
    name: '绝地浓雾',
    icon: 'W-06',
    description: '流动低空浓雾弥漫全境，战术跑道橙红信标穿透雾幕指引火力方向。',
    skyTopHex: '#4b5a66',
    skyHorizonHex: '#9aa8b2',
    fogHex: '#8d9ba6',
    fogDensity: 0.0165,
    sunColorHex: '#dce7ef',
    sunIntensity: 1.28,
    sunPosition: [14, 30, 24],
    ambientColorHex: '#92a3b0',
    ambientIntensity: 0.72,
    hemiSkyHex: '#b3c1cc',
    hemiGroundHex: '#3f4952',
    hemiIntensity: 0.74,
    groundRoughness: 0.48,
    particleType: 'fog',
    particleColorHex: '#dbe6ee',
    particleCountDesktop: 140,
    particleCountMobile: 64,
    lightningEnabled: false,
    unlockRule: {
      requiredCerts: ['chinese_90'],
      gemCost: 3,
      unlockHint: '语文 90+ 认证 · 3 颗宝石',
    },
  },
  {
    id: 'aurora_night',
    name: '极光磁暴夜',
    icon: 'W-07',
    description: '苍穹绽放流动翡翠与紫罗兰北极光幕，星夜冰辉照亮远山与停机坪。',
    skyTopHex: '#040a16',
    skyHorizonHex: '#122c3c',
    fogHex: '#0f2333',
    fogDensity: 0.0085,
    sunColorHex: '#7ef3d4',
    sunIntensity: 1.48,
    sunPosition: [-18, 36, -28],
    ambientColorHex: '#4d8a8e',
    ambientIntensity: 0.64,
    hemiSkyHex: '#4ade80',
    hemiGroundHex: '#142030',
    hemiIntensity: 0.72,
    groundRoughness: 0.36,
    particleType: 'aurora',
    particleColorHex: '#6ee7b7',
    particleCountDesktop: 180,
    particleCountMobile: 80,
    lightningEnabled: false,
    unlockRule: {
      requiredCerts: ['physics_90', 'math_90'],
      gemCost: 4,
      unlockHint: '物理 + 数学 90+ 认证 · 4 颗宝石',
    },
  },
  {
    id: 'emp_eclipse',
    name: '电磁日蚀',
    icon: 'W-08',
    description: '日蚀日冕高悬墨蓝天际，地平线不时掠过青蓝电磁脉冲波纹，临场压迫感拉满。',
    skyTopHex: '#070a14',
    skyHorizonHex: '#1d2b44',
    fogHex: '#131d30',
    fogDensity: 0.0096,
    sunColorHex: '#f59e0b',
    sunIntensity: 1.42,
    sunPosition: [0, 28, -36],
    ambientColorHex: '#4a6085',
    ambientIntensity: 0.56,
    hemiSkyHex: '#38bdf8',
    hemiGroundHex: '#121826',
    hemiIntensity: 0.64,
    groundRoughness: 0.32,
    particleType: 'emp',
    particleColorHex: '#38bdf8',
    particleCountDesktop: 200,
    particleCountMobile: 88,
    lightningEnabled: false,
    unlockRule: {
      requiredCerts: ['physics_90', 'writing_90'],
      gemCost: 5,
      unlockHint: '物理 + 英语写作 90+ 认证 · 5 颗宝石',
    },
  },
];

export const DELTA_VEHICLES: DeltaVehicleSpec[] = [
  {
    id: 'none',
    name: '步战轻装',
    subtitle: '无停机坪载具 · 轻装巡弋',
    code: 'VH-00',
    icon: 'VH-00',
    badgeColor: '#94a3b8',
    description: '保持停机坪开阔视野，以单兵战术姿态直接进入训练场。',
    accentHex: '#94a3b8',
    unlockRule: {
      requiredCerts: [],
      gemCost: 0,
      unlockHint: '初始解锁',
    },
  },
  {
    id: 'uaz_jeep',
    name: '绝地越野吉普 UAZ',
    subtitle: '全地形四驱 · 战术防滚架',
    code: 'VH-01',
    icon: 'VH-01',
    badgeColor: '#65a30d',
    description: '军绿磨砂涂装经典越野吉普，配高离地越野胎、防撞保险杠、备胎与暖光战术大灯。',
    accentHex: '#84cc16',
    unlockRule: {
      requiredCerts: ['history_90'],
      gemCost: 3,
      unlockHint: '历史 90+ 认证 · 3 颗宝石',
    },
  },
  {
    id: 'armored_buggy',
    name: '沙漠装甲突击车',
    subtitle: '钢管防滚笼 · 顶置探照灯',
    code: 'VH-02',
    icon: 'VH-02',
    badgeColor: '#f59e0b',
    description: '沙黄轻量化高速突击蹦蹦车，外露高强度防滚管笼、独立避震悬架与后置涡轮散热栅。',
    accentHex: '#f59e0b',
    unlockRule: {
      requiredCerts: ['math_90'],
      gemCost: 4,
      unlockHint: '数学 90+ 认证 · 4 颗宝石',
    },
  },
  {
    id: 'snowmobile',
    name: '极地雪地战车',
    subtitle: '双前滑雪橇 · 极寒履带驱动',
    code: 'VH-03',
    icon: 'VH-03',
    badgeColor: '#38bdf8',
    description: '极寒雪原专用高机动雪地摩托，流线型冰蓝整流罩、双前导向滑橇与后置重型雪地履带。',
    accentHex: '#38bdf8',
    unlockRule: {
      requiredCerts: ['chinese_90'],
      gemCost: 4,
      unlockHint: '语文 90+ 认证 · 4 颗宝石',
    },
  },
  {
    id: 'main_tank',
    name: '重装主战坦克',
    subtitle: '复合反应装甲 · 120mm 主炮',
    code: 'VH-04',
    icon: 'VH-04',
    badgeColor: '#f97316',
    description: '楔形复合装甲重型主战坦克，搭载爆炸反应装甲块、独立稳定炮塔与双侧重型钢履带。',
    accentHex: '#f97316',
    unlockRule: {
      requiredCerts: ['math_90', 'writing_90'],
      gemCost: 6,
      unlockHint: '数学 + 英语写作 90+ 认证 · 6 颗宝石',
    },
  },
  {
    id: 'stealth_gunship',
    name: '隐身武装直升机',
    subtitle: '棱面隐身机身 · 共轴静音旋翼',
    code: 'VH-05',
    icon: 'VH-05',
    badgeColor: '#a855f7',
    description: '低可探测多面体武装直升机，停泊于战术停机坪保持怠速旋翼待命，随时支援空中突袭。',
    accentHex: '#38bdf8',
    unlockRule: {
      requiredCerts: ['physics_90', 'listening_90'],
      gemCost: 7,
      unlockHint: '物理 + 英语听力 90+ 认证 · 7 颗宝石',
    },
  },
];

export const DEFAULT_BATTLEFIELD_ENV_PREFS: BattlefieldEnvPrefs = {
  mapId: 'zero_dam',
  weatherId: 'clear_day',
  vehicleId: 'none',
};

const VALID_MAP_IDS = new Set<string>(DELTA_MAPS.map((m) => m.id));
const VALID_WEATHER_IDS = new Set<string>(DELTA_WEATHERS.map((w) => w.id));
const VALID_VEHICLE_IDS = new Set<string>(DELTA_VEHICLES.map((v) => v.id));

export function getDeltaMapSpec(id?: string): DeltaMapSpec {
  if (id) {
    const found = DELTA_MAPS.find((m) => m.id === id);
    if (found) return found;
  }
  return DELTA_MAPS[0];
}

export function getDeltaWeatherSpec(id?: string): DeltaWeatherSpec {
  if (id) {
    const found = DELTA_WEATHERS.find((w) => w.id === id);
    if (found) return found;
  }
  return DELTA_WEATHERS[0];
}

export function getDeltaVehicleSpec(id?: string): DeltaVehicleSpec {
  if (id) {
    const found = DELTA_VEHICLES.find((v) => v.id === id);
    if (found) return found;
  }
  return DELTA_VEHICLES[0];
}

export function getBattlefieldEnvStorageKey(accountId: string): string {
  const safeId = (accountId || 'default').trim() || 'default';
  return `${ENV_STORAGE_PREFIX}${safeId}`;
}

export function loadBattlefieldEnvPrefs(accountId: string): {
  mapId: DeltaMapId;
  weatherId: DeltaWeatherId;
  vehicleId: DeltaVehicleId;
} {
  try {
    const raw = localStorage.getItem(getBattlefieldEnvStorageKey(accountId));
    if (!raw) {
      return {
        mapId: DEFAULT_BATTLEFIELD_ENV_PREFS.mapId,
        weatherId: DEFAULT_BATTLEFIELD_ENV_PREFS.weatherId,
        vehicleId: DEFAULT_BATTLEFIELD_ENV_PREFS.vehicleId ?? 'none',
      };
    }
    const parsed = JSON.parse(raw) as Partial<BattlefieldEnvPrefs> | null;
    if (!parsed || typeof parsed !== 'object') {
      return {
        mapId: DEFAULT_BATTLEFIELD_ENV_PREFS.mapId,
        weatherId: DEFAULT_BATTLEFIELD_ENV_PREFS.weatherId,
        vehicleId: DEFAULT_BATTLEFIELD_ENV_PREFS.vehicleId ?? 'none',
      };
    }
    const mapId: DeltaMapId =
      typeof parsed.mapId === 'string' && VALID_MAP_IDS.has(parsed.mapId)
        ? (parsed.mapId as DeltaMapId)
        : DEFAULT_BATTLEFIELD_ENV_PREFS.mapId;
    const fallbackWeather = getDeltaMapSpec(mapId).defaultWeather;
    const weatherId: DeltaWeatherId =
      typeof parsed.weatherId === 'string' && VALID_WEATHER_IDS.has(parsed.weatherId)
        ? (parsed.weatherId as DeltaWeatherId)
        : fallbackWeather;
    const vehicleId: DeltaVehicleId =
      typeof parsed.vehicleId === 'string' && VALID_VEHICLE_IDS.has(parsed.vehicleId)
        ? (parsed.vehicleId as DeltaVehicleId)
        : 'none';
    return { mapId, weatherId, vehicleId };
  } catch {
    return {
      mapId: DEFAULT_BATTLEFIELD_ENV_PREFS.mapId,
      weatherId: DEFAULT_BATTLEFIELD_ENV_PREFS.weatherId,
      vehicleId: DEFAULT_BATTLEFIELD_ENV_PREFS.vehicleId ?? 'none',
    };
  }
}

export function saveBattlefieldEnvPrefs(
  accountId: string,
  prefs: { mapId: DeltaMapId; weatherId: DeltaWeatherId; vehicleId?: DeltaVehicleId }
): void {
  try {
    const mapSpec = getDeltaMapSpec(prefs.mapId);
    const weatherSpec = getDeltaWeatherSpec(prefs.weatherId);
    const vehicleSpec = getDeltaVehicleSpec(prefs.vehicleId);
    localStorage.setItem(
      getBattlefieldEnvStorageKey(accountId),
      JSON.stringify({
        mapId: mapSpec.id,
        weatherId: weatherSpec.id,
        vehicleId: vehicleSpec.id,
      })
    );
  } catch {
    // Ignore restricted/quota storage errors gracefully
  }
}
