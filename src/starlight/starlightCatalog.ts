/**
 * STARLIGHT ATELIER (《星穹手账 · 梦想咖啡与时尚学院》) — 100% Original, IP-Compliant Girls' Universe Catalog
 * Zero third-party game/anime/celebrity/tea-brand/song trademarks.
 * All cosmetics, pets, tea recipes, Ita-Bag collectibles, and concert stages are unlocked
 * strictly through genuine K1–K12 English learning milestones & 90-point Exam Tournament phases.
 */

export const STARLIGHT_BRAND = {
  titleZh: '星穹手账 · 梦想咖啡与时尚学院',
  shortTitleZh: '星穹手账',
  titleEn: 'STARLIGHT ATELIER',
  bandNameZh: '星音社',
  bandNameEn: 'NOVA ECHO',
  currencyName: '星尘币',
} as const;

export type StarlightCityId =
  | 'london_bookshop'
  | 'paris_patisserie'
  | 'oxford_autumn'
  | 'kyoto_sakura'
  | 'aurora_glasshouse';

export type StarlightWeatherId =
  | 'warm_sun'
  | 'sakura_rain'
  | 'golden_sunset'
  | 'aurora_night'
  | 'gentle_snow';

export type StarlightRarityTier = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type StarlightRarityId =
  | 'cotton'
  | 'ribbon'
  | 'pearl'
  | 'velvet'
  | 'moonlight'
  | 'celestial'
  | 'starlight_couture';

export interface StarlightRarityMeta {
  tier: StarlightRarityTier;
  id: StarlightRarityId;
  label: string;
  shortLabel: string;
  color: string;
  glowColor: string;
  bg: string;
}

export const STARLIGHT_RARITY_META: Record<StarlightRarityTier, StarlightRarityMeta> = {
  1: {
    tier: 1,
    id: 'cotton',
    label: 'T1 · 绵柔常服',
    shortLabel: 'T1 绵柔',
    color: '#cbd5e1',
    glowColor: 'rgba(203, 213, 225, 0.25)',
    bg: 'rgba(203, 213, 225, 0.12)',
  },
  2: {
    tier: 2,
    id: 'ribbon',
    label: 'T2 · 丝带初绽',
    shortLabel: 'T2 丝带',
    color: '#6ee7b7',
    glowColor: 'rgba(110, 231, 183, 0.28)',
    bg: 'rgba(110, 231, 183, 0.14)',
  },
  3: {
    tier: 3,
    id: 'pearl',
    label: 'T3 · 珍珠典雅',
    shortLabel: 'T3 珍珠',
    color: '#7dd3fc',
    glowColor: 'rgba(125, 211, 252, 0.32)',
    bg: 'rgba(125, 211, 252, 0.15)',
  },
  4: {
    tier: 4,
    id: 'velvet',
    label: 'T4 · 丝绒华章',
    shortLabel: 'T4 丝绒',
    color: '#c4b5fd',
    glowColor: 'rgba(196, 181, 253, 0.35)',
    bg: 'rgba(196, 181, 253, 0.16)',
  },
  5: {
    tier: 5,
    id: 'moonlight',
    label: 'T5 · 月光高定',
    shortLabel: 'T5 月光',
    color: '#fcd34d',
    glowColor: 'rgba(252, 211, 77, 0.38)',
    bg: 'rgba(252, 211, 77, 0.17)',
  },
  6: {
    tier: 6,
    id: 'celestial',
    label: 'T6 · 绯星臻藏',
    shortLabel: 'T6 绯星',
    color: '#fda4af',
    glowColor: 'rgba(253, 164, 175, 0.42)',
    bg: 'rgba(253, 164, 175, 0.18)',
  },
  7: {
    tier: 7,
    id: 'starlight_couture',
    label: 'T7 · 星穹圣光典藏',
    shortLabel: 'T7 圣光典藏',
    color: '#fef08a',
    glowColor: 'rgba(254, 240, 138, 0.52)',
    bg: 'linear-gradient(135deg, rgba(254, 240, 138, 0.22), rgba(244, 114, 182, 0.2))',
  },
};

export interface StarlightUnlockRequirement {
  minWordsMastered?: number;
  minPhasesPassed?: number;
  minCafeOrders?: number;
  minWrongCleared?: number;
  starCoinsCost?: number;
}

// ==================== 1. Five World-City Dream Cafés ====================

export interface StarlightCitySpec {
  id: StarlightCityId;
  name: string;
  enName: string;
  subtitle: string;
  icon: string;
  landmarkTag: string;
  defaultWeather: StarlightWeatherId;
  skyTopHex: string;
  skyHorizonHex: string;
  wallHex: string;
  woodHex: string;
  accentHex: string;
  greetingEn: string;
  greetingZh: string;
  description: string;
}

export const STARLIGHT_CITIES: StarlightCitySpec[] = [
  {
    id: 'london_bookshop',
    name: '伦敦雨雾书店',
    enName: 'London Rainy Bookshop Café',
    subtitle: '红茶香气与英伦钟楼窗景',
    icon: '🕰️',
    landmarkTag: '钟楼拱窗 · 复古书架',
    defaultWeather: 'warm_sun',
    skyTopHex: '#1f2b44',
    skyHorizonHex: '#4f6282',
    wallHex: '#2b2433',
    woodHex: '#6b4736',
    accentHex: '#f5c26b',
    greetingEn: 'Welcome to our cozy London bookshop café! Shall we read and brew some tea?',
    greetingZh: '欢迎来到伦敦雨雾书店咖啡馆！今天也边品红茶边读英语吧。',
    description: '温暖胡桃木书架与高耸拱形玻璃窗，窗外微雾映出钟楼剪影，最适合开启英伦阅读与听力之旅。',
  },
  {
    id: 'paris_patisserie',
    name: '巴黎塞纳甜品屋',
    enName: 'Paris Seine Patisserie',
    subtitle: '奶油铁塔剪影与酥香甜点台',
    icon: '🥐',
    landmarkTag: '塞纳拱廊 · 镂空铁塔窗景',
    defaultWeather: 'golden_sunset',
    skyTopHex: '#2c223e',
    skyHorizonHex: '#9d6b7c',
    wallHex: '#33283d',
    woodHex: '#8d6452',
    accentHex: '#fda4af',
    greetingEn: 'Bonjour! Fresh pastries and sweet vocabulary are ready on the counter.',
    greetingZh: '你好呀！柜台刚出炉了松软甜品与今日新词汇，快来点单吧。',
    description: '奶杏石拱窗与暖玫瑰雕花吧台，眺望塞纳河畔晚霞与镂空铁塔轮廓，满室黄油与莓果香气。',
  },
  {
    id: 'oxford_autumn',
    name: '牛津秋日学院',
    enName: 'Oxford Autumn Courtyard Café',
    subtitle: '蜂蜜色石拱廊与落叶书香',
    icon: '🍂',
    landmarkTag: '学院尖顶 · 枫叶石阶',
    defaultWeather: 'golden_sunset',
    skyTopHex: '#262338',
    skyHorizonHex: '#8c6244',
    wallHex: '#2f2936',
    woodHex: '#7c5338',
    accentHex: '#fbbf24',
    greetingEn: 'Autumn leaves are dancing outside Oxford Library—ready to earn your 90-point crest?',
    greetingZh: '牛津书阁窗外的秋叶正轻舞——今天也一起向 90 分学霸徽章迈进吧！',
    description: '温润蜂蜜色砂岩拱门配学院风长灯，枫叶飘落石阶，是考前稳步冲刺与名校明信片的灵感据点。',
  },
  {
    id: 'kyoto_sakura',
    name: '京都樱花茶馆',
    enName: 'Kyoto Sakura Tea Veranda',
    subtitle: '原木檐廊与漫天樱吹雪',
    icon: '🌸',
    landmarkTag: '原木茶廊 · 樱花垂枝',
    defaultWeather: 'sakura_rain',
    skyTopHex: '#252642',
    skyHorizonHex: '#8a6b88',
    wallHex: '#2d2638',
    woodHex: '#7f5a44',
    accentHex: '#f9a8d4',
    greetingEn: 'Soft sakura petals are floating by the tea veranda. Let’s brew a calm study rhythm!',
    greetingZh: '柔和的樱花瓣正掠过原木茶廊，泡一杯轻乳茶，进入温柔专注模式吧！',
    description: '清雅原木飞檐、暖纸灯笼与垂枝樱树，微风拂过花瓣漫天飞舞，让日常单词与语法打卡格外治愈。',
  },
  {
    id: 'aurora_glasshouse',
    name: '极光玻璃花房',
    enName: 'Aurora Glass Conservatory',
    subtitle: '北欧穹顶温室与星河极光',
    icon: '🌌',
    landmarkTag: '星穹玻璃顶 · 极光松林',
    defaultWeather: 'aurora_night',
    skyTopHex: '#101a33',
    skyHorizonHex: '#1f4959',
    wallHex: '#1b263d',
    woodHex: '#5a4d5f',
    accentHex: '#7dd3fc',
    greetingEn: 'Look up! The northern lights glow brightest whenever you master a new English goal.',
    greetingZh: '快抬头看！每当你攻克一个新的英语目标，极光玻璃穹顶就会更璀璨一分。',
    description: '弧形星穹玻璃花房掩映于松雪之间，青绿与丁香色极光缓缓流动，也是「星音社」巅峰音乐会主会场。',
  },
];

// ==================== 2. Five Healing Weathers ====================

export interface StarlightWeatherSpec {
  id: StarlightWeatherId;
  name: string;
  enName: string;
  icon: string;
  description: string;
  skyTopHex: string;
  skyHorizonHex: string;
  fogHex: string;
  sunColorHex: string;
  sunIntensity: number;
  ambientHex: string;
  ambientIntensity: number;
  particleType: 'motes' | 'petals' | 'sunset_glow' | 'aurora' | 'snow';
  particleHex: string;
  particleCountMobile: number;
  particleCountDesktop: number;
}

export const STARLIGHT_WEATHERS: StarlightWeatherSpec[] = [
  {
    id: 'warm_sun',
    name: '暖阳微光',
    enName: 'Warm Sunbeams',
    icon: '☀️',
    description: '柔和晨光穿过玻璃拱窗，金色微尘在空气中轻盈漂浮。',
    skyTopHex: '#273556',
    skyHorizonHex: '#7a7794',
    fogHex: '#353552',
    sunColorHex: '#fff3d6',
    sunIntensity: 1.35,
    ambientHex: '#d8cce8',
    ambientIntensity: 0.78,
    particleType: 'motes',
    particleHex: '#fef08a',
    particleCountMobile: 110,
    particleCountDesktop: 220,
  },
  {
    id: 'sakura_rain',
    name: '樱花细雨',
    enName: 'Sakura Blossom Breeze',
    icon: '🌸',
    description: '浅粉花瓣随清风轻旋飘落，治愈放松的慢节奏学习氛围。',
    skyTopHex: '#282546',
    skyHorizonHex: '#8d6e8c',
    fogHex: '#3a304d',
    sunColorHex: '#ffe4ec',
    sunIntensity: 1.15,
    ambientHex: '#f5d0e6',
    ambientIntensity: 0.82,
    particleType: 'petals',
    particleHex: '#fbcfe8',
    particleCountMobile: 150,
    particleCountDesktop: 300,
  },
  {
    id: 'golden_sunset',
    name: '橘子汽水黄昏',
    enName: 'Golden Peach Sunset',
    icon: '🌇',
    description: '蜜桃橘与淡紫暮色交织，洒满整个书店与甜品吧台。',
    skyTopHex: '#2b2042',
    skyHorizonHex: '#b8766c',
    fogHex: '#432e47',
    sunColorHex: '#ffd1a3',
    sunIntensity: 1.4,
    ambientHex: '#f4c7b8',
    ambientIntensity: 0.76,
    particleType: 'sunset_glow',
    particleHex: '#fdba74',
    particleCountMobile: 120,
    particleCountDesktop: 240,
  },
  {
    id: 'aurora_night',
    name: '星河极光夜',
    enName: 'Starlight Aurora Night',
    icon: '✨',
    description: '静谧星夜下青碧与淡紫极光流转，专注冲刺更有仪式感。',
    skyTopHex: '#101830',
    skyHorizonHex: '#214860',
    fogHex: '#17233b',
    sunColorHex: '#a5f3fc',
    sunIntensity: 1.05,
    ambientHex: '#93c5fd',
    ambientIntensity: 0.74,
    particleType: 'aurora',
    particleHex: '#6ee7b7',
    particleCountMobile: 140,
    particleCountDesktop: 280,
  },
  {
    id: 'gentle_snow',
    name: '初雪棉绒',
    enName: 'Cozy First Snow',
    icon: '❄️',
    description: '窗外细雪纷纷、室内暖灯摇曳，捧一杯热饮静心刷题。',
    skyTopHex: '#1b2844',
    skyHorizonHex: '#5c7296',
    fogHex: '#273552',
    sunColorHex: '#e0f2fe',
    sunIntensity: 1.12,
    ambientHex: '#cbd5e1',
    ambientIntensity: 0.84,
    particleType: 'snow',
    particleHex: '#f8fafc',
    particleCountMobile: 165,
    particleCountDesktop: 340,
  },
];

// ==================== 3. 24 Original Outfits across 7 Rarity Tiers ====================

export type StarlightOutfitCategory = 'dress' | 'daily' | 'hairstyle' | 'accessory';

export interface StarlightOutfitCategoryMeta {
  id: StarlightOutfitCategory;
  label: string;
  icon: string;
}

export const STARLIGHT_OUTFIT_CATEGORIES: StarlightOutfitCategoryMeta[] = [
  { id: 'dress', label: '星光礼裙', icon: '👗' },
  { id: 'daily', label: '学院私服', icon: '🧥' },
  { id: 'hairstyle', label: '精致发型', icon: '🎀' },
  { id: 'accessory', label: '星光配饰', icon: '👑' },
];

export interface StarlightOutfitSpec {
  id: string;
  name: string;
  enName: string;
  category: StarlightOutfitCategory;
  tier: StarlightRarityTier;
  accentHex: string;
  secondaryHex: string;
  dualGlowHex?: [string, string];
  isTier7Signature?: boolean;
  isStarter?: boolean;
  icon: string;
  description: string;
  unlockReq: StarlightUnlockRequirement;
}

export const STARLIGHT_OUTFITS: StarlightOutfitSpec[] = [
  // ---------- 学院私服 (6) ----------
  {
    id: 'outfit-cream-cardigan',
    name: '奶芙针织学院服',
    enName: 'Cream Knit Academy Set',
    category: 'daily',
    tier: 1,
    accentHex: '#f5d0a9',
    secondaryHex: '#4b5563',
    isStarter: true,
    icon: '🧶',
    description: '软糯燕麦色针织开衫配百褶格裙，新生入驻手账馆默认赠礼。',
    unlockReq: {},
  },
  {
    id: 'outfit-matcha-jk',
    name: '抹茶格纹学院裙',
    enName: 'Matcha Plaid Campus Skirt',
    category: 'daily',
    tier: 1,
    accentHex: '#6ee7b7',
    secondaryHex: '#f8fafc',
    icon: '🍵',
    description: '清爽抹茶绿领结配格纹短裙，清新明快的日常校园穿搭。',
    unlockReq: { minWordsMastered: 8, starCoinsCost: 400 },
  },
  {
    id: 'outfit-london-trench',
    name: '雾都奶咖风衣',
    enName: 'London Oat Trench Coat',
    category: 'daily',
    tier: 2,
    accentHex: '#d6a77a',
    secondaryHex: '#fef3c7',
    icon: '🧥',
    description: '英伦双排扣奶咖中长风衣，在雨雾书店街角自带电影滤镜。',
    unlockReq: { minWordsMastered: 15, minCafeOrders: 2, starCoinsCost: 900 },
  },
  {
    id: 'outfit-paris-beret-set',
    name: '塞纳法式茶歇裙',
    enName: 'Seine Tea-Break Dress',
    category: 'daily',
    tier: 3,
    accentHex: '#fda4af',
    secondaryHex: '#fff1f2',
    icon: '🌷',
    description: '蜜桃粉碎花泡泡袖配珍珠腰扣，轻盈法式甜品店午后风格。',
    unlockReq: { minWordsMastered: 25, minCafeOrders: 4, starCoinsCost: 1600 },
  },
  {
    id: 'outfit-oxford-blazer',
    name: '牛津秋叶呢绒制服',
    enName: 'Oxford Autumn Wool Blazer',
    category: 'daily',
    tier: 4,
    accentHex: '#fbbf24',
    secondaryHex: '#312e81',
    icon: '🍁',
    description: '深蓝金徽呢绒西装外套配琥珀领带，名校优等生荣誉穿搭。',
    unlockReq: { minWordsMastered: 40, minPhasesPassed: 1, starCoinsCost: 2600 },
  },
  {
    id: 'outfit-kyoto-haori',
    name: '樱吹雪刺绣羽织套装',
    enName: 'Sakura Embroidered Haori',
    category: 'daily',
    tier: 5,
    accentHex: '#f9a8d4',
    secondaryHex: '#fdf4ff',
    icon: '🌸',
    description: '淡樱暗纹刺绣短羽织配丝绸流苏腰带，漫步京都茶馆的温柔华服。',
    unlockReq: { minWordsMastered: 60, minPhasesPassed: 2, starCoinsCost: 4200 },
  },

  // ---------- 星光礼裙 (7) ----------
  {
    id: 'outfit-peach-chiffon',
    name: '白桃乌龙雪纺长裙',
    enName: 'White Peach Chiffon Dress',
    category: 'dress',
    tier: 2,
    accentHex: '#fbcfe8',
    secondaryHex: '#fef3c7',
    icon: '🍑',
    description: '渐变蜜桃色多层轻纱裙摆，转身时自带微甜果茶光晕。',
    unlockReq: { minWordsMastered: 18, minCafeOrders: 3, starCoinsCost: 1200 },
  },
  {
    id: 'outfit-mint-waltz',
    name: '薄荷气泡华尔兹裙',
    enName: 'Mint Fizz Waltz Dress',
    category: 'dress',
    tier: 3,
    accentHex: '#5eead4',
    secondaryHex: '#ecfeff',
    icon: '🫧',
    description: '海盐薄荷缎面礼裙点缀细碎星光褶皱，清新灵动如夏夜气泡。',
    unlockReq: { minWordsMastered: 30, minPhasesPassed: 1, starCoinsCost: 2200 },
  },
  {
    id: 'outfit-lavender-sonata',
    name: '薰衣草月光奏鸣裙',
    enName: 'Lavender Moonlight Sonata',
    category: 'dress',
    tier: 4,
    accentHex: '#c4b5fd',
    secondaryHex: '#ede9fe',
    icon: '🎻',
    description: '星雾丁香紫丝绒长裙配银丝音符刺绣，专为「星音社」舞台打造。',
    unlockReq: { minWordsMastered: 45, minPhasesPassed: 2, starCoinsCost: 3400 },
  },
  {
    id: 'outfit-amber-symphony',
    name: '琥珀落日交响礼裙',
    enName: 'Amber Sunset Symphony Gown',
    category: 'dress',
    tier: 5,
    accentHex: '#fcd34d',
    secondaryHex: '#fdba74',
    icon: '🌅',
    description: '流金落日丝绸大裙摆搭配渐变绸缎披风，见证半程单元全优荣耀。',
    unlockReq: { minWordsMastered: 65, minPhasesPassed: 3, starCoinsCost: 5200 },
  },
  {
    id: 'outfit-aurora-swan',
    name: '极光天鹅绒晚礼裙',
    enName: 'Aurora Velvet Gala Gown',
    category: 'dress',
    tier: 6,
    accentHex: '#7dd3fc',
    secondaryHex: '#c4b5fd',
    icon: '🦢',
    description: '冰蓝与极光紫交织的天鹅绒拖尾礼裙，星点暗纹随舞步折射流光。',
    unlockReq: { minWordsMastered: 90, minPhasesPassed: 4, minWrongCleared: 10, starCoinsCost: 7800 },
  },
  {
    id: 'outfit-starlight-dawn',
    name: '星穹圣光礼裙 · 晨曦星羽',
    enName: 'Starlight Couture: Dawn Plume',
    category: 'dress',
    tier: 7,
    accentHex: '#fef08a',
    secondaryHex: '#7dd3fc',
    dualGlowHex: ['#fef08a', '#7dd3fc'],
    isTier7Signature: true,
    icon: '🌟',
    description: '【T7 圣光典藏】象牙金羽与冰蓝星轨交织的高定礼裙，环绕流动星羽特效——唯有通过全部 5 阶 90 分战考认证方可加冕！',
    unlockReq: { minWordsMastered: 120, minPhasesPassed: 5, minCafeOrders: 8, starCoinsCost: 12000 },
  },
  {
    id: 'outfit-starlight-rose',
    name: '星穹圣光礼裙 · 绯夜玫瑰',
    enName: 'Starlight Couture: Crimson Rose',
    category: 'dress',
    tier: 7,
    accentHex: '#fda4af',
    secondaryHex: '#f59e0b',
    dualGlowHex: ['#fda4af', '#f59e0b'],
    isTier7Signature: true,
    icon: '🌹',
    description: '【T7 圣光典藏】绯红丝绒玫瑰与鎏金星环双态流光礼裙，环绕悬浮玫瑰花瓣粒子——献给全册清错与巅峰登顶的学霸！',
    unlockReq: { minWordsMastered: 150, minPhasesPassed: 5, minWrongCleared: 20, starCoinsCost: 15000 },
  },

  // ---------- 精致发型 (5) ----------
  {
    id: 'hair-chestnut-bob',
    name: '焦糖栗子微卷短发',
    enName: 'Caramel Chestnut Bob',
    category: 'hairstyle',
    tier: 1,
    accentHex: '#a16207',
    secondaryHex: '#fef3c7',
    isStarter: true,
    icon: '✂️',
    description: '蓬松轻盈的微卷内扣短发，灵动元气，初始默认可用。',
    unlockReq: {},
  },
  {
    id: 'hair-ribbon-braid',
    name: '丝带双麻花编发',
    enName: 'Ribbon Twin Braids',
    category: 'hairstyle',
    tier: 2,
    accentHex: '#f9a8d4',
    secondaryHex: '#fce7f3',
    icon: '🎀',
    description: '融入浅粉丝带的双麻花编发，书店与甜品屋打卡百搭造型。',
    unlockReq: { minWordsMastered: 12, starCoinsCost: 600 },
  },
  {
    id: 'hair-paris-waves',
    name: '塞纳法式慵懒卷发',
    enName: 'Seine Soft Waves',
    category: 'hairstyle',
    tier: 3,
    accentHex: '#fcd34d',
    secondaryHex: '#fef9c3',
    icon: '✨',
    description: '蜂蜜金棕大波浪长发，微风拂过散发温柔浪漫氛围。',
    unlockReq: { minWordsMastered: 28, minCafeOrders: 3, starCoinsCost: 1500 },
  },
  {
    id: 'hair-sakura-bun',
    name: '樱花流苏半扎盘发',
    enName: 'Sakura Tassel Half-Updo',
    category: 'hairstyle',
    tier: 4,
    accentHex: '#fbcfe8',
    secondaryHex: '#fda4af',
    icon: '🌺',
    description: '温婉半扎花苞配樱色珠串流苏，古韵与现代感巧妙平衡。',
    unlockReq: { minWordsMastered: 50, minPhasesPassed: 2, starCoinsCost: 3000 },
  },
  {
    id: 'hair-celestial-silver',
    name: '星河银月长瀑发',
    enName: 'Celestial Silver Cascade',
    category: 'hairstyle',
    tier: 6,
    accentHex: '#bae6fd',
    secondaryHex: '#e0e7ff',
    icon: '🌙',
    description: '泛着月华银蓝光泽的梦幻长发，与 T6/T7 圣光礼裙绝配！',
    unlockReq: { minWordsMastered: 95, minPhasesPassed: 4, starCoinsCost: 6800 },
  },

  // ---------- 星光配饰 (6) ----------
  {
    id: 'acc-pearl-clip',
    name: '奶白珍珠发夹',
    enName: 'Cream Pearl Hairpin',
    category: 'accessory',
    tier: 1,
    accentHex: '#f8fafc',
    secondaryHex: '#fde68a',
    isStarter: true,
    icon: '🫧',
    description: '温润小珍珠侧边发夹，简约精致，初始默认赠礼。',
    unlockReq: {},
  },
  {
    id: 'acc-cloud-beret',
    name: '云朵羊毛贝雷帽',
    enName: 'Cloud Wool Beret',
    category: 'accessory',
    tier: 2,
    accentHex: '#fde68a',
    secondaryHex: '#fffbeb',
    icon: '👒',
    description: '软糯奶油羊毛贝雷帽点缀金色星芒别针，文艺感满分。',
    unlockReq: { minWordsMastered: 14, starCoinsCost: 700 },
  },
  {
    id: 'acc-vintage-glasses',
    name: '牛津金丝学院镜',
    enName: 'Oxford Gold-Rim Glasses',
    category: 'accessory',
    tier: 3,
    accentHex: '#f59e0b',
    secondaryHex: '#fef3c7',
    icon: '👓',
    description: '细框复古金丝平光镜，自带学霸沉稳书卷气质。',
    unlockReq: { minWordsMastered: 24, minWrongCleared: 3, starCoinsCost: 1300 },
  },
  {
    id: 'acc-crystal-choker',
    name: '晴空碎钻星光颈链',
    enName: 'Sky Crystal Star Choker',
    category: 'accessory',
    tier: 4,
    accentHex: '#7dd3fc',
    secondaryHex: '#e0f2fe',
    icon: '💎',
    description: '丝绒缎带镶嵌清透星芒晶石，舞台聚光灯下璀璨夺目。',
    unlockReq: { minWordsMastered: 42, minPhasesPassed: 1, starCoinsCost: 2400 },
  },
  {
    id: 'acc-velvet-wings',
    name: '羽光轻纱蝶翼披肩',
    enName: 'Gossamer Butterfly Capelet',
    category: 'accessory',
    tier: 5,
    accentHex: '#e9d5ff',
    secondaryHex: '#fbcfe8',
    icon: '🦋',
    description: '半透明珠光轻纱蝶翼披肩，举手投足自带童话星尘光芒。',
    unlockReq: { minWordsMastered: 70, minPhasesPassed: 3, starCoinsCost: 4800 },
  },
  {
    id: 'acc-starlight-tiara',
    name: '星穹辉光星冠',
    enName: 'Starlight Halo Tiara',
    category: 'accessory',
    tier: 7,
    accentHex: '#fef08a',
    secondaryHex: '#c4b5fd',
    dualGlowHex: ['#fef08a', '#c4b5fd'],
    isTier7Signature: true,
    icon: '👑',
    description: '【T7 圣光典藏】缀满星轨辉光的纤细星冠，象征全学期 90 分战考通关与自律成长！',
    unlockReq: { minWordsMastered: 130, minPhasesPassed: 5, minWrongCleared: 15, starCoinsCost: 11000 },
  },
];

// ==================== 4. Eight Adorable Original Pets + Bilingual Travel Postcards ====================

export type StarlightPetEarStyle = 'cat' | 'bunny' | 'dog' | 'owl' | 'fox' | 'unicorn';

export interface StarlightPetSpec {
  id: string;
  name: string;
  enName: string;
  speciesLabel: string;
  icon: string;
  earStyle: StarlightPetEarStyle;
  bodyHex: string;
  accentHex: string;
  blushHex: string;
  personalityTag: string;
  isStarter?: boolean;
  unlockReq: StarlightUnlockRequirement;
  postcardId: string;
  postcardDestination: string;
  postcardTitle: string;
  postcardEn: string;
  postcardZh: string;
  postcardVocabHighlight: string[];
}

export const STARLIGHT_PETS: StarlightPetSpec[] = [
  {
    id: 'pet-ragdoll',
    name: '布偶猫 · 奶糖',
    enName: 'Meringue the Ragdoll',
    speciesLabel: '蓝瞳布偶猫',
    icon: '🐱',
    earStyle: 'cat',
    bodyHex: '#f8f5f0',
    accentHex: '#93c5fd',
    blushHex: '#fda4af',
    personalityTag: '温柔黏人 · 书店常客',
    isStarter: true,
    unlockReq: {},
    postcardId: 'pc-oxford-ragdoll',
    postcardDestination: '牛津拉德克利夫书阁 (Oxford)',
    postcardTitle: '牛津秋日书阁来信',
    postcardEn:
      'Dear Partner, I curled up on a warm wooden bench outside the round library in Oxford today. Golden leaves floated past the stone arches while students discussed their favorite English novels. Keep up your daily reading habit—every word opens a new window to the world!',
    postcardZh:
      '亲爱的搭子：今天我蜷在牛津圆形图书馆外的暖木长椅上晒太阳。金色落叶掠过石拱门，大学生们正讨论最爱的英文小说。坚持每日阅读，每一个单词都在为你推开新世界的窗！',
    postcardVocabHighlight: ['library', 'discussed', 'favorite', 'habit'],
  },
  {
    id: 'pet-lop-bunny',
    name: '垂耳兔 · 糯米',
    enName: 'Mochi the Lop Bunny',
    speciesLabel: '奶油垂耳兔',
    icon: '🐰',
    earStyle: 'bunny',
    bodyHex: '#fff1f2',
    accentHex: '#f9a8d4',
    blushHex: '#fb7185',
    personalityTag: '软萌元气 · 甜品试吃官',
    unlockReq: { minWordsMastered: 10, starCoinsCost: 500 },
    postcardId: 'pc-cambridge-bunny',
    postcardDestination: '剑桥康河晨雾长桥 (Cambridge)',
    postcardTitle: '康河柔波与木船明信片',
    postcardEn:
      'Hello from Cambridge! This morning I watched wooden boats glide gently under the historic bridge while swans swam nearby. A friendly student shared a warm scone with me after finishing her vocabulary list. Remember to review tricky words calmly—you are doing wonderfully!',
    postcardZh:
      '来自剑桥的问候！今早我看着木船轻柔滑过古桥，天鹅在身旁悠游。一位友善的学姐背完单词表后分了我半块热司康。遇到难词别着急，温柔复盘的你超级棒！',
    postcardVocabHighlight: ['gently', 'historic', 'friendly', 'review'],
  },
  {
    id: 'pet-corgi',
    name: '柯基 · 布丁',
    enName: 'Pudding the Corgi',
    speciesLabel: '蜜糖短腿柯基',
    icon: '🐶',
    earStyle: 'dog',
    bodyHex: '#fbbf24',
    accentHex: '#fffbeb',
    blushHex: '#fb923c',
    personalityTag: '乐天奔跑 · 错题清道夫',
    unlockReq: { minWordsMastered: 18, minCafeOrders: 2, starCoinsCost: 1000 },
    postcardId: 'pc-london-corgi',
    postcardDestination: '伦敦泰晤士河畔旧书市 (London)',
    postcardTitle: '泰晤士河畔雨后晴空',
    postcardEn:
      'Woof from London! Right after a brief morning shower, a bright rainbow stretched over the river near the weekend book market. I sniffed out a colorful notebook full of useful travel phrases. Practice one short sentence aloud today and feel your confidence grow!',
    postcardZh:
      '伦敦汪汪来信！清晨阵雨刚停，周末旧书市旁的河面上空挂起了彩虹。我嗅到一本装满实用旅行句子的彩绘手账。今天大声读一句地道英语句子，自信立刻拉满！',
    postcardVocabHighlight: ['brief', 'stretched', 'useful', 'confidence'],
  },
  {
    id: 'pet-shiba',
    name: '柴犬 · 柚子',
    enName: 'Yuzu the Shiba',
    speciesLabel: '赤柴小队长',
    icon: '🐕',
    earStyle: 'dog',
    bodyHex: '#f59e0b',
    accentHex: '#fef3c7',
    blushHex: '#f43f5e',
    personalityTag: '自律稳重 · 打卡守护者',
    unlockReq: { minWordsMastered: 28, minCafeOrders: 4, starCoinsCost: 1600 },
    postcardId: 'pc-kyoto-shiba',
    postcardDestination: '京都哲学之道樱花小径 (Kyoto)',
    postcardTitle: '樱花溪畔的专注小记',
    postcardEn:
      'Greetings from Kyoto! Along the peaceful canal lined with blooming cherry trees, I met travelers greeting each other politely in English. Small daily steps build remarkable skills over time, just like one petal after another creates a whole spring sky.',
    postcardZh:
      '来自京都的问候！在开满樱花的静谧溪畔小径上，各国旅人们正礼貌地用英语互相问候。每天一小步日积月累也能绽放惊人实力，就像每一片花瓣汇成整片春天。',
    postcardVocabHighlight: ['peaceful', 'politely', 'remarkable', 'creates'],
  },
  {
    id: 'pet-calico',
    name: '三花猫 · 团子',
    enName: 'Dango the Calico',
    speciesLabel: '焦糖三花猫',
    icon: '🐈',
    earStyle: 'cat',
    bodyHex: '#fef9c3',
    accentHex: '#fb923c',
    blushHex: '#fda4af',
    personalityTag: '好奇艺术 · 谷子收藏家',
    unlockReq: { minWordsMastered: 40, minPhasesPassed: 1, starCoinsCost: 2400 },
    postcardId: 'pc-paris-calico',
    postcardDestination: '巴黎左岸艺术画廊与甜品巷 (Paris)',
    postcardTitle: '塞纳左岸手账速写',
    postcardEn:
      'Coucou from Paris! Artists sat beside the river sketching golden sunsets while cheerful music drifted from a nearby café. I collected a shiny postcard stamp just for our atelier journal. Keep turning your mistakes into stepping stones!',
    postcardZh:
      '巴黎左岸来信！画师们在河畔速写金色晚霞，不远处的咖啡馆飘来轻快旋律。我特地为我们的手账本收集了一枚闪亮邮戳。继续把每一次小偏差都变成踮脚石吧！',
    postcardVocabHighlight: ['sketching', 'cheerful', 'collected', 'stepping'],
  },
  {
    id: 'pet-snowy-owl',
    name: '雪鸮 · 星羽',
    enName: 'Plume the Snowy Owl',
    speciesLabel: '银羽小雪鸮',
    icon: '🦉',
    earStyle: 'owl',
    bodyHex: '#f1f5f9',
    accentHex: '#7dd3fc',
    blushHex: '#93c5fd',
    personalityTag: '睿智博学 · 听力领航员',
    unlockReq: { minWordsMastered: 55, minPhasesPassed: 2, starCoinsCost: 3600 },
    postcardId: 'pc-edinburgh-owl',
    postcardDestination: '爱丁堡星空石桥与古堡书院 (Edinburgh)',
    postcardTitle: '星夜古堡听力手记',
    postcardEn:
      'Hoo-hoo from Edinburgh! High above the lantern-lit stone streets, the night air is crisp and clear. When you listen closely to English dialogues, catch the key verbs and transitions first—just like an owl spotting sparks in the twilight.',
    postcardZh:
      '爱丁堡星夜来信！提灯映照的石板街上空空气清澈透亮。做英语听力时先抓核心动词与转折词，就像雪鸮在暮色中一眼锁定微光一样精准！',
    postcardVocabHighlight: ['clear', 'dialogues', 'transitions', 'twilight'],
  },
  {
    id: 'pet-amber-fox',
    name: '小狐狸 · 琥珀',
    enName: 'Amber the Little Fox',
    speciesLabel: '星森小赤狐',
    icon: '🦊',
    earStyle: 'fox',
    bodyHex: '#fb923c',
    accentHex: '#fde68a',
    blushHex: '#fda4af',
    personalityTag: '机敏灵巧 · 阅读推理师',
    unlockReq: { minWordsMastered: 75, minPhasesPassed: 3, starCoinsCost: 5200 },
    postcardId: 'pc-nordic-fox',
    postcardDestination: '北欧松林极光木屋图书馆 (Lapland)',
    postcardTitle: '极光松林的阅读秘笈',
    postcardEn:
      'Warm paws from the northern pine forest! Ribbons of emerald aurora danced over our glass roof tonight. Reading long English passages feels effortless when you trace the writer’s main idea paragraph by paragraph. I’m cheering for your next 90-point breakthrough!',
    postcardZh:
      '北欧松林的暖爪问候！今晚翠绿极光丝带在玻璃屋顶起舞。读长篇英语短文时逐段梳理作者主线，一切都会迎刃而解。我为你下一次 90 分突破全力打气！',
    postcardVocabHighlight: ['effortless', 'passages', 'paragraph', 'breakthrough'],
  },
  {
    id: 'pet-stardust-pony',
    name: '独角小马 · 星尘',
    enName: 'Stardust the Unicorn Pony',
    speciesLabel: '星云独角小马',
    icon: '🦄',
    earStyle: 'unicorn',
    bodyHex: '#ede9fe',
    accentHex: '#fef08a',
    blushHex: '#f9a8d4',
    personalityTag: '璀璨守护 · 巅峰应援灵兽',
    unlockReq: { minWordsMastered: 100, minPhasesPassed: 4, minWrongCleared: 12, starCoinsCost: 8000 },
    postcardId: 'pc-observatory-pony',
    postcardDestination: '星穹天文台云端花房 (Starlight Observatory)',
    postcardTitle: '云端星轨的巅峰贺信',
    postcardEn:
      'Sparkles from the Starlight Observatory! From up above the pastel clouds, every essay you wrote and every word you mastered shines like a real constellation. Stay curious, stay kind, and let your voice echo brightly across every stage ahead!',
    postcardZh:
      '星穹天文台星尘贺信！从粉彩云海之上俯瞰，你写下的每篇英文表达、攻克的每个单词都已连成真正闪耀的星座。保持好奇与热爱，让你的声音在未来每个舞台明亮回响！',
    postcardVocabHighlight: ['constellation', 'curious', 'brightly', 'stage'],
  },
];

// ==================== 5. Sixteen Original Milk-Tea & Dessert Recipes ====================

export type StarlightTeaCategory = 'milk_tea' | 'fruit_tea' | 'coffee_latte' | 'dessert_set';

export interface StarlightTeaSpec {
  id: string;
  name: string;
  enName: string;
  category: StarlightTeaCategory;
  icon: string;
  cupHex: string;
  layerHex: string;
  orderCueEn: string;
  orderCueZh: string;
  englishKeyPhrases: string[];
  unlockWordsRequired: number;
  starCoinsReward: number;
}

export const STARLIGHT_TEAS: StarlightTeaSpec[] = [
  {
    id: 'tea-cloud-peach',
    name: '云朵白桃乌龙',
    enName: 'Cloud White Peach Oolong',
    category: 'milk_tea',
    icon: '🍑',
    cupHex: '#fbcfe8',
    layerHex: '#fef3c7',
    orderCueEn: 'May I have a Cloud White Peach Oolong, half sugar and less ice, please?',
    orderCueZh: '请问可以来一杯云朵白桃乌龙，半糖少冰吗？',
    englishKeyPhrases: ['half sugar', 'less ice', 'white peach oolong'],
    unlockWordsRequired: 0,
    starCoinsReward: 180,
  },
  {
    id: 'tea-starlight-coconut',
    name: '星海椰香拿铁',
    enName: 'Starlight Coconut Latte',
    category: 'coffee_latte',
    icon: '🥥',
    cupHex: '#bae6fd',
    layerHex: '#f8fafc',
    orderCueEn: 'I would like an iced Starlight Coconut Latte with oat milk, please.',
    orderCueZh: '我想要一杯加燕麦奶的冰星海椰香拿铁，谢谢。',
    englishKeyPhrases: ['would like', 'oat milk', 'coconut latte'],
    unlockWordsRequired: 0,
    starCoinsReward: 180,
  },
  {
    id: 'tea-green-grape',
    name: '青提冰萃气泡',
    enName: 'Crisp Green Grape Fizz',
    category: 'fruit_tea',
    icon: '🍇',
    cupHex: '#bef264',
    layerHex: '#ecfccb',
    orderCueEn: 'Could I get a Green Grape Fizz with extra fruit jelly and no ice?',
    orderCueZh: '可以给我一杯去冰、多加果冻的青提冰萃气泡吗？',
    englishKeyPhrases: ['extra jelly', 'no ice', 'sparkling fizz'],
    unlockWordsRequired: 0,
    starCoinsReward: 190,
  },
  {
    id: 'tea-strawberry-mochi',
    name: '草莓厚乳麻薯',
    enName: 'Strawberry Milk Mochi',
    category: 'milk_tea',
    icon: '🍓',
    cupHex: '#fda4af',
    layerHex: '#fff1f2',
    orderCueEn: 'One medium Strawberry Milk Mochi with light sweetness, to go please!',
    orderCueZh: '一杯中杯微糖的草莓厚乳麻薯，麻烦打包带走！',
    englishKeyPhrases: ['medium size', 'light sweetness', 'to go'],
    unlockWordsRequired: 8,
    starCoinsReward: 210,
  },
  {
    id: 'tea-brulee-milk',
    name: '焦糖烤布蕾奶茶',
    enName: 'Crème Brûlée Milk Tea',
    category: 'milk_tea',
    icon: '🍮',
    cupHex: '#fcd34d',
    layerHex: '#fef3c7',
    orderCueEn: 'Can I order a warm Crème Brûlée Milk Tea with crispy caramel foam?',
    orderCueZh: '我可以点一杯温热的、带脆焦糖奶盖的烤布蕾奶茶吗？',
    englishKeyPhrases: ['warm drink', 'caramel foam', 'for here'],
    unlockWordsRequired: 12,
    starCoinsReward: 220,
  },
  {
    id: 'tea-jasmine-snow',
    name: '茉莉雪顶奶白',
    enName: 'Jasmine Snow-Cap Tea',
    category: 'milk_tea',
    icon: '🌼',
    cupHex: '#d9f99d',
    layerHex: '#ffffff',
    orderCueEn: 'A Jasmine Snow-Cap Tea with fresh milk and 30% sugar, please.',
    orderCueZh: '请给我一杯鲜奶打底、三分糖的茉莉雪顶奶白。',
    englishKeyPhrases: ['fresh milk', '30% sugar', 'jasmine tea'],
    unlockWordsRequired: 16,
    starCoinsReward: 230,
  },
  {
    id: 'tea-taro-boba',
    name: '芋泥啵啵厚乳',
    enName: 'Velvet Taro Boba Milk',
    category: 'milk_tea',
    icon: '🧋',
    cupHex: '#d8b4fe',
    layerHex: '#f5f3ff',
    orderCueEn: 'I’d love a Velvet Taro Boba Milk—extra taro paste and warm pearls!',
    orderCueZh: '我想来一杯多加芋泥、配温热珍珠的芋泥啵啵厚乳！',
    englishKeyPhrases: ['taro paste', 'warm pearls', 'velvet texture'],
    unlockWordsRequired: 22,
    starCoinsReward: 240,
  },
  {
    id: 'tea-matcha-cloud',
    name: '山岚抹茶云顶',
    enName: 'Misty Matcha Cloud Latte',
    category: 'coffee_latte',
    icon: '🍵',
    cupHex: '#86efac',
    layerHex: '#f0fdf4',
    orderCueEn: 'Could you make a Misty Matcha Cloud Latte with less cream and half sugar?',
    orderCueZh: '能帮我做一杯少奶盖、半糖的山岚抹茶云顶吗？',
    englishKeyPhrases: ['less cream', 'matcha latte', 'half sugar'],
    unlockWordsRequired: 28,
    starCoinsReward: 260,
  },
  {
    id: 'tea-mango-pomelo',
    name: '杨枝甘露冰沙杯',
    enName: 'Mango Pomelo Chiller',
    category: 'fruit_tea',
    icon: '🥭',
    cupHex: '#fde047',
    layerHex: '#fef9c3',
    orderCueEn: 'One Mango Pomelo Chiller with fresh mango cubes, please—for here!',
    orderCueZh: '来一杯配新鲜芒果丁的杨枝甘露冰沙杯，堂食！',
    englishKeyPhrases: ['fresh mango', 'for here', 'chilled drink'],
    unlockWordsRequired: 34,
    starCoinsReward: 270,
  },
  {
    id: 'tea-rose-lychee',
    name: '玫瑰荔枝苏打',
    enName: 'Rose Lychee Sparkling Tea',
    category: 'fruit_tea',
    icon: '🌹',
    cupHex: '#f9a8d4',
    layerHex: '#fff1f2',
    orderCueEn: 'May I try the seasonal Rose Lychee Sparkling Tea with crystal boba?',
    orderCueZh: '我可以尝尝当季限定的玫瑰荔枝苏打加寒天晶球吗？',
    englishKeyPhrases: ['seasonal special', 'crystal boba', 'sparkling'],
    unlockWordsRequired: 40,
    starCoinsReward: 290,
  },
  {
    id: 'tea-chestnut-cocoa',
    name: '栗子燕麦热可可',
    enName: 'Chestnut Oat Hot Cocoa',
    category: 'coffee_latte',
    icon: '🌰',
    cupHex: '#d6a77a',
    layerHex: '#fef3c7',
    orderCueEn: 'It’s chilly outside—may I have a Chestnut Oat Hot Cocoa with mini marshmallows?',
    orderCueZh: '外面有点凉——能来一杯加迷你棉花糖的栗子燕麦热可可吗？',
    englishKeyPhrases: ['hot cocoa', 'marshmallows', 'chilly weather'],
    unlockWordsRequired: 46,
    starCoinsReward: 310,
  },
  {
    id: 'tea-blueberry-yogurt',
    name: '蓝莓星云酸奶杯',
    enName: 'Blueberry Nebula Yogurt',
    category: 'fruit_tea',
    icon: '🫐',
    cupHex: '#93c5fd',
    layerHex: '#eff6ff',
    orderCueEn: 'I’d like a Blueberry Nebula Yogurt cup topped with crunchy granola.',
    orderCueZh: '我想要一杯撒上香脆燕麦粒的蓝莓星云酸奶杯。',
    englishKeyPhrases: ['topped with', 'crunchy granola', 'yogurt cup'],
    unlockWordsRequired: 54,
    starCoinsReward: 330,
  },
  {
    id: 'tea-osmanthus-latte',
    name: '金桂龙井轻乳茶',
    enName: 'Golden Osmanthus Milk Tea',
    category: 'milk_tea',
    icon: '🌾',
    cupHex: '#fbbf24',
    layerHex: '#fffbeb',
    orderCueEn: 'Could I have a Golden Osmanthus Milk Tea, unsweetened, with extra aroma?',
    orderCueZh: '请给我一杯不加糖、茶香浓郁的金桂龙井轻乳茶。',
    englishKeyPhrases: ['unsweetened', 'floral aroma', 'light milk tea'],
    unlockWordsRequired: 62,
    starCoinsReward: 350,
  },
  {
    id: 'tea-earl-grey-scone',
    name: '伯爵红茶司康下午茶',
    enName: 'Earl Grey & Warm Scone Set',
    category: 'dessert_set',
    icon: '🫖',
    cupHex: '#fdba74',
    layerHex: '#fff7ed',
    orderCueEn: 'We’d love the afternoon Earl Grey tea set with strawberry jam and clotted cream!',
    orderCueZh: '我们想要一套配草莓果酱和凝脂奶油的伯爵红茶司康下午茶！',
    englishKeyPhrases: ['afternoon tea', 'strawberry jam', 'warm scone'],
    unlockWordsRequired: 72,
    starCoinsReward: 380,
  },
  {
    id: 'tea-sakura-souffle',
    name: '樱花云朵舒芙蕾配茶',
    enName: 'Sakura Soufflé Tea Set',
    category: 'dessert_set',
    icon: '🥞',
    cupHex: '#fbcfe8',
    layerHex: '#fdf2f8',
    orderCueEn: 'One fluffy Sakura Soufflé paired with warm jasmine tea—worth the ten-minute wait!',
    orderCueZh: '一份松软樱花云朵舒芙蕾配热茉莉茶——等待十分钟也超值！',
    englishKeyPhrases: ['paired with', 'fluffy dessert', 'worth the wait'],
    unlockWordsRequired: 84,
    starCoinsReward: 420,
  },
  {
    id: 'tea-aurora-parfait',
    name: '极光星轨芭菲特调',
    enName: 'Aurora Starlight Parfait',
    category: 'dessert_set',
    icon: '🍨',
    cupHex: '#a5f3fc',
    layerHex: '#ede9fe',
    orderCueEn: 'I’m celebrating my 90-point exam pass—may I order the signature Aurora Starlight Parfait?',
    orderCueZh: '我在庆祝考过 90 分——请给我来一份招牌极光星轨芭菲特调！',
    englishKeyPhrases: ['celebrating', 'signature dessert', 'exam pass'],
    unlockWordsRequired: 100,
    starCoinsReward: 480,
  },
];

// ==================== 6. Eighteen Original "谷子" Collectibles for Ita-Bag (痛包展示柜) ====================

export type StarlightGoodsKind = 'badge' | 'standee' | 'holo_card' | 'charm';

export interface StarlightGoodsKindMeta {
  id: StarlightGoodsKind;
  label: string;
  icon: string;
}

export const STARLIGHT_GOODS_KINDS: StarlightGoodsKindMeta[] = [
  { id: 'badge', label: '马口铁吧唧', icon: '🔵' },
  { id: 'standee', label: '亚克力立牌', icon: '🪟' },
  { id: 'holo_card', label: '镭射透卡', icon: '🃏' },
  { id: 'charm', label: '星光挂件', icon: '🎐' },
];

export interface StarlightGoodsSpec {
  id: string;
  name: string;
  enName: string;
  kind: StarlightGoodsKind;
  tier: StarlightRarityTier;
  icon: string;
  accentHex: string;
  secondaryHex: string;
  tagline: string;
  isStarter?: boolean;
  unlockReq: StarlightUnlockRequirement;
}

export const STARLIGHT_GOODS: StarlightGoodsSpec[] = [
  // ---------- 马口铁吧唧 (5) ----------
  {
    id: 'goods-badge-meringue',
    name: '奶糖猫闪粉吧唧',
    enName: 'Meringue Glitter Badge',
    kind: 'badge',
    tier: 1,
    icon: '🐱',
    accentHex: '#93c5fd',
    secondaryHex: '#f8fafc',
    tagline: '蓝瞳布偶猫初遇纪念细闪吧唧，新人手账入驻即赠！',
    isStarter: true,
    unlockReq: {},
  },
  {
    id: 'goods-badge-boba',
    name: '半糖少冰奶茶吧唧',
    enName: 'Half-Sugar Tea Pin',
    kind: 'badge',
    tier: 2,
    icon: '🧋',
    accentHex: '#fbcfe8',
    secondaryHex: '#fef3c7',
    tagline: '甜品台点单达人专属，滴胶立体浮雕奶茶杯徽章。',
    unlockReq: { minCafeOrders: 2, starCoinsCost: 300 },
  },
  {
    id: 'goods-badge-london',
    name: '雾都钟楼双闪吧唧',
    enName: 'London Clocktower Holo Pin',
    kind: 'badge',
    tier: 3,
    icon: '🕰️',
    accentHex: '#f5c26b',
    secondaryHex: '#60a5fa',
    tagline: '「星音社」第一幕 90 分认证通关纪念徽章。',
    unlockReq: { minPhasesPassed: 1, minWordsMastered: 12, starCoinsCost: 600 },
  },
  {
    id: 'goods-badge-nova-guitar',
    name: '星音社电吉他徽章',
    enName: 'NOVA ECHO Guitar Badge',
    kind: 'badge',
    tier: 5,
    icon: '🎸',
    accentHex: '#c4b5fd',
    secondaryHex: '#f472b6',
    tagline: '原创虚拟乐团「星音社」星光吉他金属烤漆吧唧。',
    unlockReq: { minPhasesPassed: 3, minWordsMastered: 45, starCoinsCost: 1500 },
  },
  {
    id: 'goods-badge-dawn-crest',
    name: '晨曦圣羽典藏大吧唧',
    enName: 'Dawn Plume Grand Badge',
    kind: 'badge',
    tier: 7,
    icon: '🌟',
    accentHex: '#fef08a',
    secondaryHex: '#7dd3fc',
    tagline: '75mm 双层星碎烫金典藏吧唧，痛包 C 位镇馆之宝！',
    unlockReq: { minPhasesPassed: 5, minWordsMastered: 110, starCoinsCost: 4200 },
  },

  // ---------- 亚克力立牌 (5) ----------
  {
    id: 'goods-standee-bookshop',
    name: '雨雾书店双层立牌',
    enName: 'Bookshop Window Standee',
    kind: 'standee',
    tier: 2,
    icon: '📚',
    accentHex: '#fbbf24',
    secondaryHex: '#93c5fd',
    tagline: '可插片组合的英伦拱窗双层高透亚克力立牌。',
    unlockReq: { minWordsMastered: 14, starCoinsCost: 500 },
  },
  {
    id: 'goods-standee-mochi',
    name: '垂耳兔甜品师立牌',
    enName: 'Mochi Pastry Standee',
    kind: 'standee',
    tier: 3,
    icon: '🐰',
    accentHex: '#f9a8d4',
    secondaryHex: '#fff1f2',
    tagline: '糯米垂耳兔端着草莓麻薯的可爱摇摇乐立牌。',
    unlockReq: { minCafeOrders: 4, minWordsMastered: 24, starCoinsCost: 900 },
  },
  {
    id: 'goods-standee-paris',
    name: '塞纳晚霞钢琴立牌',
    enName: 'Seine Sunset Piano Standee',
    kind: 'standee',
    tier: 4,
    icon: '🎹',
    accentHex: '#fda4af',
    secondaryHex: '#fdba74',
    tagline: '「星音社」第二幕原声夜 90 分认证限定柯式立牌。',
    unlockReq: { minPhasesPassed: 2, minWordsMastered: 32, starCoinsCost: 1300 },
  },
  {
    id: 'goods-standee-oxford',
    name: '牛津金秋长廊立牌',
    enName: 'Oxford Cloister Standee',
    kind: 'standee',
    tier: 5,
    icon: '🏛️',
    accentHex: '#fcd34d',
    secondaryHex: '#a78bfa',
    tagline: '流沙金箔背景板，轻晃可见秋叶与星尘缓缓飘落。',
    unlockReq: { minPhasesPassed: 4, minWordsMastered: 70, starCoinsCost: 2400 },
  },
  {
    id: 'goods-standee-aurora',
    name: '极光穹顶主唱流沙立牌',
    enName: 'Aurora Finale Quicksand Standee',
    kind: 'standee',
    tier: 6,
    icon: '🎤',
    accentHex: '#6ee7b7',
    secondaryHex: '#c4b5fd',
    tagline: '双色极光流沙亚克力纪念立牌，见证全册词汇突破！',
    unlockReq: { minPhasesPassed: 5, minWordsMastered: 95, starCoinsCost: 3400 },
  },

  // ---------- 镭射透卡 (4) ----------
  {
    id: 'goods-card-welcome',
    name: '星穹手账入馆透卡',
    enName: 'Atelier Welcome Holo Card',
    kind: 'holo_card',
    tier: 1,
    icon: '🪪',
    accentHex: '#7dd3fc',
    secondaryHex: '#e0f2fe',
    tagline: '透明星光边框取景透卡，随时随地拍出治愈日常，初始即赠！',
    isStarter: true,
    unlockReq: {},
  },
  {
    id: 'goods-card-sakura',
    name: '京都樱吹雪镭射拍立得',
    enName: 'Kyoto Sakura Holo Polaroid',
    kind: 'holo_card',
    tier: 3,
    icon: '🌸',
    accentHex: '#fbcfe8',
    secondaryHex: '#f472b6',
    tagline: '碎玻璃全息覆膜，阳光下折射粉金樱花光斑。',
    unlockReq: { minWordsMastered: 30, minWrongCleared: 4, starCoinsCost: 850 },
  },
  {
    id: 'goods-card-concert',
    name: '星音社全息应援票根',
    enName: 'NOVA ECHO VIP Holo Ticket',
    kind: 'holo_card',
    tier: 5,
    icon: '🎟️',
    accentHex: '#fde047',
    secondaryHex: '#c084fc',
    tagline: '烫银编号演出票根透卡，专为 90 分应援赛优等生签发。',
    unlockReq: { minPhasesPassed: 3, minWordsMastered: 55, starCoinsCost: 1800 },
  },
  {
    id: 'goods-card-rose-night',
    name: '绯夜玫瑰烫金典藏透卡',
    enName: 'Crimson Rose Gilded Card',
    kind: 'holo_card',
    tier: 7,
    icon: '🌹',
    accentHex: '#fda4af',
    secondaryHex: '#f59e0b',
    tagline: '【T7 典藏谷子】双面烫金浮雕玫瑰透卡，错题清零 + 巅峰通关限定。',
    unlockReq: { minPhasesPassed: 5, minWrongCleared: 18, minWordsMastered: 130, starCoinsCost: 4800 },
  },

  // ---------- 星光挂件 (4) ----------
  {
    id: 'goods-charm-ribbon',
    name: '丝带星芒小铃铛',
    enName: 'Starlight Ribbon Bell',
    kind: 'charm',
    tier: 1,
    icon: '🔔',
    accentHex: '#fcd34d',
    secondaryHex: '#fef9c3',
    tagline: '挂在痛包拉链上的轻响小星铃，清脆解压。',
    isStarter: true,
    unlockReq: {},
  },
  {
    id: 'goods-charm-corgi',
    name: '布丁柯基毛绒挂链',
    enName: 'Pudding Plush Keychain',
    kind: 'charm',
    tier: 2,
    icon: '🐾',
    accentHex: '#fbbf24',
    secondaryHex: '#ffedd5',
    tagline: '圆滚滚小柯基毛绒豆豆挂件，背词累了捏一捏超解压。',
    unlockReq: { minWordsMastered: 16, minWrongCleared: 2, starCoinsCost: 550 },
  },
  {
    id: 'goods-charm-owl-wing',
    name: '雪鸮星羽捕梦网挂饰',
    enName: 'Snowy Owl Dream Charm',
    kind: 'charm',
    tier: 4,
    icon: '🪶',
    accentHex: '#7dd3fc',
    secondaryHex: '#c4b5fd',
    tagline: '冰蓝羽毛金属镂空挂坠，象征听力与阅读双优守护。',
    unlockReq: { minPhasesPassed: 2, minWordsMastered: 42, starCoinsCost: 1400 },
  },
  {
    id: 'goods-charm-unicorn',
    name: '星尘独角兽水晶球挂件',
    enName: 'Stardust Crystal Orb Charm',
    kind: 'charm',
    tier: 6,
    icon: '🔮',
    accentHex: '#e9d5ff',
    secondaryHex: '#fef08a',
    tagline: '微型玻璃星尘球，内藏闪耀极光微粒与独角星芒。',
    unlockReq: { minPhasesPassed: 4, minWordsMastered: 85, starCoinsCost: 3000 },
  },
];

// ==================== 7. Five Original 「星音社 · NOVA ECHO」 Concert Chapters (Mapped 1:1 to Tournament Phases) ====================

export interface StarlightMusicStageSpec {
  id: string;
  linkedPhaseId: string;
  phaseNumber: 1 | 2 | 3 | 4 | 5;
  title: string;
  enTitle: string;
  venueCityId: StarlightCityId;
  venueWeatherId: StarlightWeatherId;
  requiredScore: number;
  icon: string;
  accentHex: string;
  lyricEn: string;
  lyricZh: string;
  cheerChantEn: string;
  rewardGoodsId: string;
  rewardStarCoins: number;
  examAlignmentLabel: string;
}

export const STARLIGHT_MUSIC_STAGES: StarlightMusicStageSpec[] = [
  {
    id: 'nova-stage-1',
    linkedPhaseId: 'phase-1',
    phaseNumber: 1,
    title: '第一幕 · 伦敦书店晨光排练场',
    enTitle: 'Act I: Morning Acoustic Rehearsal',
    venueCityId: 'london_bookshop',
    venueWeatherId: 'warm_sun',
    requiredScore: 90,
    icon: '🎵',
    accentHex: '#f5c26b',
    lyricEn: 'Open every page with a steady beat—every new word makes the melody sweet!',
    lyricZh: '踩着稳健节拍翻开每一页——每个新单词都让旋律更动听！',
    cheerChantEn: 'Step by step, shine with NOVA ECHO!',
    rewardGoodsId: 'goods-badge-london',
    rewardStarCoins: 1800,
    examAlignmentLabel: '等价第一阶段战考：单元过关摸底测（90分通关）',
  },
  {
    id: 'nova-stage-2',
    linkedPhaseId: 'phase-2',
    phaseNumber: 2,
    title: '第二幕 · 巴黎塞纳河畔原声夜',
    enTitle: 'Act II: Seine Sunset Unplugged',
    venueCityId: 'paris_patisserie',
    venueWeatherId: 'golden_sunset',
    requiredScore: 90,
    icon: '🎹',
    accentHex: '#fda4af',
    lyricEn: 'Connect the clauses like strings in tune, glowing soft beneath the twilight moon.',
    lyricZh: '像调准琴弦一样连起句型语法，在暮色月光下轻柔闪耀。',
    cheerChantEn: 'Clear grammar, clear voice—light up the stage!',
    rewardGoodsId: 'goods-standee-paris',
    rewardStarCoins: 2800,
    examAlignmentLabel: '等价第二阶段战考：语法句型专项 + 双单元过关（90分通关）',
  },
  {
    id: 'nova-stage-3',
    linkedPhaseId: 'phase-3',
    phaseNumber: 3,
    title: '第三幕 · 京都樱花雨电台录制',
    enTitle: 'Act III: Sakura Rain Live Radio',
    venueCityId: 'kyoto_sakura',
    venueWeatherId: 'sakura_rain',
    requiredScore: 90,
    icon: '🎧',
    accentHex: '#c4b5fd',
    lyricEn: 'Listen to the rhythm in the falling rain—catch every clue and sing it back again!',
    lyricZh: '倾听花雨里的清亮节奏——抓住每条听力线索自信回应！',
    cheerChantEn: 'Sharp ears, warm heart—echo across the sky!',
    rewardGoodsId: 'goods-card-concert',
    rewardStarCoins: 4000,
    examAlignmentLabel: '等价第三阶段战考：听力完形专项 + 半程大考（90分通关）',
  },
  {
    id: 'nova-stage-4',
    linkedPhaseId: 'phase-4',
    phaseNumber: 4,
    title: '第四幕 · 牛津学院星光合唱礼堂',
    enTitle: 'Act IV: Oxford Hall Symphony Night',
    venueCityId: 'oxford_autumn',
    venueWeatherId: 'gentle_snow',
    requiredScore: 90,
    icon: '🎻',
    accentHex: '#7dd3fc',
    lyricEn: 'Read between the lines where true stories hide; turn each calm focus into golden pride.',
    lyricZh: '读懂字里行间藏着的真意；把每一次沉心专注化作闪耀骄傲。',
    cheerChantEn: 'Focus and grace—reach for 90 and beyond!',
    rewardGoodsId: 'goods-standee-oxford',
    rewardStarCoins: 5800,
    examAlignmentLabel: '等价第四阶段战考：本地区近3年真题全真模考（90分通关）',
  },
  {
    id: 'nova-stage-5',
    linkedPhaseId: 'phase-5',
    phaseNumber: 5,
    title: '第五幕 · 极光穹顶「星音社」巅峰盛典',
    enTitle: 'Act V: NOVA ECHO Aurora Finale',
    venueCityId: 'aurora_glasshouse',
    venueWeatherId: 'aurora_night',
    requiredScore: 90,
    icon: '🌟',
    accentHex: '#fef08a',
    lyricEn: 'Underneath the aurora our voices rise—we wrote our own constellations across the skies!',
    lyricZh: '极光穹顶下我们的歌声扬起——用坚持写下属于自己的漫天星轨！',
    cheerChantEn: 'NOVA ECHO Finale—We made it to the stars!',
    rewardGoodsId: 'goods-badge-dawn-crest',
    rewardStarCoins: 8800,
    examAlignmentLabel: '等价第五阶段战考：全册单元清关 + 期末巅峰决赛（90分加冕）',
  },
];

// ==================== 8. Safe Lookup Helpers ====================

export function getStarlightCity(id?: string): StarlightCitySpec {
  return STARLIGHT_CITIES.find((c) => c.id === id) ?? STARLIGHT_CITIES[0];
}

export function getStarlightWeather(id?: string): StarlightWeatherSpec {
  return STARLIGHT_WEATHERS.find((w) => w.id === id) ?? STARLIGHT_WEATHERS[0];
}

export function getStarlightOutfit(id?: string): StarlightOutfitSpec {
  return STARLIGHT_OUTFITS.find((o) => o.id === id) ?? STARLIGHT_OUTFITS[0];
}

export function getStarlightPet(id?: string): StarlightPetSpec {
  return STARLIGHT_PETS.find((p) => p.id === id) ?? STARLIGHT_PETS[0];
}

export function getStarlightTea(id?: string): StarlightTeaSpec {
  return STARLIGHT_TEAS.find((t) => t.id === id) ?? STARLIGHT_TEAS[0];
}

export function getStarlightGoods(id?: string): StarlightGoodsSpec | undefined {
  return STARLIGHT_GOODS.find((g) => g.id === id);
}

export function getStarlightMusicStageByPhase(phaseNumber: number): StarlightMusicStageSpec {
  return (
    STARLIGHT_MUSIC_STAGES.find((s) => s.phaseNumber === phaseNumber) ??
    STARLIGHT_MUSIC_STAGES[0]
  );
}
