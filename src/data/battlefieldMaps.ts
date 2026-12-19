// ============================================================================
// 《苍穹行动 · 战术词域》 ORIGINAL BATTLEFIELD MAPS, DYNAMIC WEATHER & ENV PREFS
// Shared data contract consumed by environmentBuilder3D.ts, enemyModels3D.ts,
// 3D combat arenas, and Lobby map/weather selectors.
// ============================================================================

export type DeltaMapId =
  | 'zero_dam'
  | 'layali_grove'
  | 'space_city'
  | 'brakkesh'
  | 'arctic_outpost';

export type DeltaWeatherId =
  | 'clear_day'
  | 'golden_dusk'
  | 'storm_rain'
  | 'sandstorm'
  | 'blizzard_night';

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
  landmarkType: 'dam' | 'villa' | 'launchpad' | 'citadel' | 'outpost';
  recommendedStage?: number;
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
  particleType: 'none' | 'dust' | 'rain' | 'sand' | 'snow';
  particleColorHex: string;
  particleCountDesktop: number;
  particleCountMobile: number;
  lightningEnabled?: boolean;
}

export interface BattlefieldEnvPrefs {
  mapId: DeltaMapId;
  weatherId: DeltaWeatherId;
}

export const ENV_STORAGE_PREFIX = 'delta_lexicon_env_v1_';

export const DELTA_MAPS: DeltaMapSpec[] = [
  {
    id: 'zero_dam',
    name: '沧澜水坝',
    subtitle: '混凝土泄洪枢纽 · 货柜防线',
    code: 'CL-01',
    icon: '🏗️',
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
  },
  {
    id: 'layali_grove',
    name: '翠岭溪谷',
    subtitle: '山坡庄园拱廊 · 雷达高地',
    code: 'CL-02',
    icon: '🌲',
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
  },
  {
    id: 'space_city',
    name: '星港基地',
    subtitle: '发射塔架停机坪 · 科幻塔台',
    code: 'XG-03',
    icon: '🚀',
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
  },
  {
    id: 'brakkesh',
    name: '赤沙古城',
    subtitle: '烈日砂岩城塞 · 沙袋市集',
    code: 'CS-04',
    icon: '🏜️',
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
  },
  {
    id: 'arctic_outpost',
    name: '极光科研站',
    subtitle: '冰原科考基地 · 热能燃料塔',
    code: 'JG-05',
    icon: '❄️',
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
  },
];

export const DELTA_WEATHERS: DeltaWeatherSpec[] = [
  {
    id: 'clear_day',
    name: '晴空微光',
    icon: '☀️',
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
  },
  {
    id: 'golden_dusk',
    name: '黄昏余晖',
    icon: '🌅',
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
  },
  {
    id: 'storm_rain',
    name: '暴雨雷电',
    icon: '⛈️',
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
    groundRoughness: 0.25,
    particleType: 'rain',
    particleColorHex: '#bae6fd',
    particleCountDesktop: 480,
    particleCountMobile: 210,
    lightningEnabled: true,
  },
  {
    id: 'sandstorm',
    name: '沙尘风暴',
    icon: '🌪️',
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
  },
  {
    id: 'blizzard_night',
    name: '极夜风雪',
    icon: '🌨️',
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
  },
];

export const DEFAULT_BATTLEFIELD_ENV_PREFS: BattlefieldEnvPrefs = {
  mapId: 'zero_dam',
  weatherId: 'clear_day',
};

const VALID_MAP_IDS = new Set<string>(DELTA_MAPS.map((m) => m.id));
const VALID_WEATHER_IDS = new Set<string>(DELTA_WEATHERS.map((w) => w.id));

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

export function getBattlefieldEnvStorageKey(accountId: string): string {
  const safeId = (accountId || 'default').trim() || 'default';
  return `${ENV_STORAGE_PREFIX}${safeId}`;
}

export function loadBattlefieldEnvPrefs(accountId: string): {
  mapId: DeltaMapId;
  weatherId: DeltaWeatherId;
} {
  try {
    const raw = localStorage.getItem(getBattlefieldEnvStorageKey(accountId));
    if (!raw) return { ...DEFAULT_BATTLEFIELD_ENV_PREFS };
    const parsed = JSON.parse(raw) as Partial<BattlefieldEnvPrefs> | null;
    if (!parsed || typeof parsed !== 'object') {
      return { ...DEFAULT_BATTLEFIELD_ENV_PREFS };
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
    return { mapId, weatherId };
  } catch {
    return { ...DEFAULT_BATTLEFIELD_ENV_PREFS };
  }
}

export function saveBattlefieldEnvPrefs(
  accountId: string,
  prefs: { mapId: DeltaMapId; weatherId: DeltaWeatherId }
): void {
  try {
    const mapSpec = getDeltaMapSpec(prefs.mapId);
    const weatherSpec = getDeltaWeatherSpec(prefs.weatherId);
    localStorage.setItem(
      getBattlefieldEnvStorageKey(accountId),
      JSON.stringify({
        mapId: mapSpec.id,
        weatherId: weatherSpec.id,
      })
    );
  } catch {
    // Ignore restricted/quota storage errors gracefully
  }
}
