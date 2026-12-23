// ============================================================================
// 《苍穹行动 · 战术词域》 HARDCORE SCARCITY HOLOGRAPHIC TACTICAL GACHA SYSTEM
// - 100% Free & Mission-Earned ONLY (0 paid gacha, 0 real-currency strings)
// - Tightened Scarcity Rates: R 76.5% / SR 18.0% / SSR 4.3% / UR 1.0% / EX 0.2%
// - Hard Pity Ladder: 10 SR+ / 30 SSR+ / 60 UR+ / 100 EX
// - Daily Key Cap: 3/day · Duplicate Shard Exchange: 150 → 1 Key
// - Mission Key Shards: 100 密匙碎片 → 1 把完整星穹密匙
// - WeChat MP Deterministic Forge: Tiered Cost (R:1 / SR:2 / SSR:3 / UR:5 / EX:8)
// ============================================================================

export type GachaRarity = 'R' | 'SR' | 'SSR' | 'UR' | 'EX';

export type GachaCardCategory = 'operator' | 'weapon' | 'vehicle' | 'relic';

export type GachaArtMotif =
  | 'holy_sword_dawn'
  | 'crimson_blade_flare'
  | 'apex_titan_mech'
  | 'gauss_railgun'
  | 'skyhawk_bow'
  | 'crimson_commander'
  | 'crimson_heart_relic'
  | 'apex_main_tank'
  | 'thunder_gunship'
  | 'knight_rifle'
  | 'quantum_cube'
  | 'starwolf_crest'
  | 'sonic_smg'
  | 'dragon_shotgun'
  | 'glacier_sniper'
  | 'ghost_sniper'
  | 'exo_juggernaut'
  | 'polar_icebreaker'
  | 'falcon_rifle'
  | 'storm_handcannon'
  | 'shield_vanguard'
  | 'recon_swarm'
  | 'azure_dam_fortress'
  | 'starport_beacon';

export interface GachaRarityMeta {
  id: GachaRarity;
  label: string;
  shortTag: string;
  order: number;
  dropRatePct: number;
  borderGradient: string;
  glowColor: string;
  badgeBg: string;
  textColor: string;
  shardValue: number;
  duplicateCoins: number;
}

export interface GachaCardSpec {
  id: string;
  serialNo: string;
  name: string;
  englishTitle: string;
  englishMotto: string;
  category: GachaCardCategory;
  rarity: GachaRarity;
  artMotif: GachaArtMotif;
  primaryHex: string;
  secondaryHex: string;
  glowHex: string;
  powerRating: number;
  flavorLine: string;
  statAtk: number;
  statDef: number;
  statTech: number;
}

export type TacticalGachaCard = GachaCardSpec;

export interface TacticalGachaState {
  accountId: string;
  keys: number;
  /** Mission-earned key fragments; 100 keyShards craft into 1 full Starlight Key */
  keyShards: number;
  totalKeysEarned: number;
  ownedCardCounts: Record<string, number>;
  totalDraws: number;
  pitySrCounter: number;
  pitySsrCounter: number;
  pityUrCounter: number;
  pityExCounter: number;
  /** Duplicate-card stardust shards; 150 starShards exchange for 1 full Starlight Key */
  starShards: number;
  featuredCardId: string | null;
  recentPullIds: string[];
  lastKeySource: string;
  dailyMissionKeysEarned: number;
  dailyKeyShardsEarned: number;
  lastKeyDate: string;
}

export interface GachaPullEntry {
  card: GachaCardSpec;
  isNew: boolean;
  newCount: number;
  shardsGained: number;
  bonusCoinsGained: number;
  triggeredPity?: 'SR+' | 'SSR+' | 'UR+' | 'EX';
}

export interface GachaDrawOutcome {
  ok: boolean;
  reason?: string;
  pulls: GachaPullEntry[];
  highestRarity: GachaRarity;
  totalShardsGained: number;
  totalBonusCoins: number;
  nextState: TacticalGachaState;
}

export interface DeterministicForgeOutcome {
  card: TacticalGachaCard;
  isNew: boolean;
  shardsGained: number;
  keysSpent: number;
  nextState: TacticalGachaState;
  remainingUnowned: number;
}

export interface GachaKeyGrantResult {
  granted: number;
  capped: boolean;
  nextState: TacticalGachaState;
}

export interface GachaKeyShardGrantResult {
  grantedShards: number;
  capped: boolean;
  nextState: TacticalGachaState;
}

export interface GachaKeyShardCraftResult {
  ok: boolean;
  reason?: string;
  nextState: TacticalGachaState;
}

export interface GachaShardExchangeResult {
  ok: boolean;
  reason?: string;
  nextState: TacticalGachaState;
}

export interface GachaCollectionStats {
  totalCards: number;
  ownedUniqueCount: number;
  completionPct: number;
  totalOwnedCopies: number;
  byRarity: Record<GachaRarity, { owned: number; total: number }>;
  pullsToSrPity: number;
  pullsToSsrPity: number;
  pullsToUrPity: number;
  pullsToExPity: number;
  featuredCard: GachaCardSpec | null;
}

export interface GachaKeySourceHint {
  id: string;
  label: string;
  rewardText: string;
  icon: string;
}

export const GACHA_STORAGE_PREFIX = 'apex_tactical_gacha_v1_';
export const GACHA_SR_PITY_THRESHOLD = 10;
export const GACHA_SSR_PITY_THRESHOLD = 30;
export const GACHA_UR_PITY_THRESHOLD = 60;
export const GACHA_EX_PITY_THRESHOLD = 100;
export const GACHA_SHARDS_PER_KEY = 150;
export const GACHA_KEY_SHARDS_PER_KEY = 100;
export const GACHA_FULL_COLLECTION_SHARDS = 30;
export const DAILY_GACHA_KEY_CAP = 3;
export const GACHA_DAILY_KEY_CAP = DAILY_GACHA_KEY_CAP;
export const GACHA_DAILY_KEY_SHARDS_CAP = 180;
export const GACHA_MAX_HELD_KEYS = 99;

export const DETERMINISTIC_FORGE_COSTS: Record<GachaRarity, number> = {
  R: 1,
  SR: 2,
  SSR: 3,
  UR: 5,
  EX: 8,
};

export function getDeterministicForgeKeyCost(rarity: GachaRarity): number {
  return DETERMINISTIC_FORGE_COSTS[rarity] ?? 1;
}

export const GACHA_RARITY_ORDER: GachaRarity[] = ['EX', 'UR', 'SSR', 'SR', 'R'];

export const GACHA_RARITY_META: Record<GachaRarity, GachaRarityMeta> = {
  R: {
    id: 'R',
    label: '精良 · 苍穹蓝',
    shortTag: 'R 精良',
    order: 1,
    dropRatePct: 76.5,
    borderGradient: 'linear-gradient(135deg, #38bdf8 0%, #0284c7 52%, #7dd3fc 100%)',
    glowColor: 'rgba(56, 189, 248, 0.42)',
    badgeBg: 'rgba(14, 116, 144, 0.36)',
    textColor: '#7dd3fc',
    shardValue: 8,
    duplicateCoins: 80,
  },
  SR: {
    id: 'SR',
    label: '史诗 · 棱镜紫',
    shortTag: 'SR 史诗',
    order: 2,
    dropRatePct: 18.0,
    borderGradient: 'linear-gradient(135deg, #c084fc 0%, #7c3aed 50%, #38bdf8 100%)',
    glowColor: 'rgba(168, 85, 247, 0.5)',
    badgeBg: 'rgba(109, 40, 217, 0.38)',
    textColor: '#d8b4fe',
    shardValue: 18,
    duplicateCoins: 180,
  },
  SSR: {
    id: 'SSR',
    label: '传说 · 耀星鎏金',
    shortTag: 'SSR 传说',
    order: 3,
    dropRatePct: 4.3,
    borderGradient: 'linear-gradient(135deg, #fef08a 0%, #f59e0b 48%, #fde047 100%)',
    glowColor: 'rgba(250, 204, 21, 0.58)',
    badgeBg: 'rgba(180, 83, 9, 0.42)',
    textColor: '#fef08a',
    shardValue: 35,
    duplicateCoins: 420,
  },
  UR: {
    id: 'UR',
    label: '绝密 · 绯红曜焰',
    shortTag: 'UR 绝密',
    order: 4,
    dropRatePct: 1.0,
    borderGradient: 'linear-gradient(135deg, #fb7185 0%, #e11d48 45%, #f59e0b 100%)',
    glowColor: 'rgba(244, 63, 94, 0.65)',
    badgeBg: 'rgba(159, 18, 57, 0.48)',
    textColor: '#fda4af',
    shardValue: 60,
    duplicateCoins: 900,
  },
  EX: {
    id: 'EX',
    label: '星穹典藏 · 全息幻彩',
    shortTag: 'EX 典藏',
    order: 5,
    dropRatePct: 0.2,
    borderGradient:
      'linear-gradient(135deg, #fef08a 0%, #fb7185 28%, #c084fc 56%, #38bdf8 80%, #5eead4 100%)',
    glowColor: 'rgba(254, 240, 138, 0.78)',
    badgeBg:
      'linear-gradient(135deg, rgba(250, 204, 21, 0.35), rgba(244, 63, 94, 0.34), rgba(56, 189, 248, 0.36))',
    textColor: '#fef9c3',
    shardValue: 90,
    duplicateCoins: 1800,
  },
};

export const GACHA_CATEGORY_META: Record<
  GachaCardCategory,
  { id: GachaCardCategory; label: string; icon: string }
> = {
  operator: { id: 'operator', label: '王牌干员', icon: 'OP' },
  weapon: { id: 'weapon', label: '星域军械', icon: 'WP' },
  vehicle: { id: 'vehicle', label: '重装战机', icon: 'VH' },
  relic: { id: 'relic', label: '绝密藏品', icon: 'RL' },
};

export const GACHA_KEY_SOURCES: GachaKeySourceHint[] = [
  { id: 'mission_clear', label: '常规闯关 / 三步补给', rewardText: '+10~25 密匙碎片', icon: 'M1' },
  { id: 'grammar_band', label: '整段语法全通 / 悬赏清零', rewardText: '+1 完整密匙', icon: 'M2' },
  { id: 'unit_100_pass', label: '100 分整单元战役达标', rewardText: '+2 密匙 + 金箱', icon: 'M3' },
  { id: 'daily_full', label: '今日 6 项行动全达（日限 3 匙）', rewardText: '+1 密匙 + 精锐箱', icon: 'M4' },
];

// ============================================================================
// 24 ORIGINAL COLLECTIBLE HOLOGRAPHIC CARDS (3 EX · 4 UR · 5 SSR · 6 SR · 6 R)
// ============================================================================

export const TACTICAL_GACHA_CARDS: GachaCardSpec[] = [
  // -------------------- EX · 星穹典藏 全息幻彩 (3) --------------------
  {
    id: 'ex-holy-dawn',
    serialNo: '001',
    name: '圣光剑影 · 辉光圣刃',
    englishTitle: 'SOLARIS DAWN BLADE',
    englishMotto: 'Light cuts through every shadow.',
    category: 'weapon',
    rarity: 'EX',
    artMotif: 'holy_sword_dawn',
    primaryHex: '#fef08a',
    secondaryHex: '#38bdf8',
    glowHex: '#fde047',
    powerRating: 999,
    flavorLine: '星辉赛季典藏圣金羽翼光刃，全息剑脊与星芒花瓣共鸣绽放。',
    statAtk: 99,
    statDef: 92,
    statTech: 98,
  },
  {
    id: 'ex-crimson-blade',
    serialNo: '002',
    name: '圣光剑影 · 绯红魔刃',
    englishTitle: 'CRIMSON ROSE BLADE',
    englishMotto: 'Forge victory in blazing resolve.',
    category: 'weapon',
    rarity: 'EX',
    artMotif: 'crimson_blade_flare',
    primaryHex: '#fb7185',
    secondaryHex: '#f59e0b',
    glowHex: '#f43f5e',
    powerRating: 999,
    flavorLine: '黑曜熔金剑脊与炽焰玫瑰流光交织，三连破盾瞬燃星域。',
    statAtk: 100,
    statDef: 90,
    statTech: 97,
  },
  {
    id: 'ex-apex-titan',
    serialNo: '003',
    name: '苍穹统帅 · 星穹天枢机甲',
    englishTitle: 'APEX SOVEREIGN MECH',
    englishMotto: 'Command the horizon, protect the team.',
    category: 'operator',
    rarity: 'EX',
    artMotif: 'apex_titan_mech',
    primaryHex: '#67e8f9',
    secondaryHex: '#c084fc',
    glowHex: '#38bdf8',
    powerRating: 995,
    flavorLine: '苍穹统帅专属星钛外骨骼，双翼光子推进器主宰陆空战局。',
    statAtk: 96,
    statDef: 99,
    statTech: 99,
  },

  // -------------------- UR · 绝密绯红 (4) --------------------
  {
    id: 'ur-gauss-rail',
    serialNo: '004',
    name: 'GAUSS-X 苍穹磁轨炮',
    englishTitle: 'GAUSS-X ORBITAL RAIL',
    englishMotto: 'Precision travels at hyper-velocity.',
    category: 'weapon',
    rarity: 'UR',
    artMotif: 'gauss_railgun',
    primaryHex: '#f43f5e',
    secondaryHex: '#22d3ee',
    glowHex: '#fb7185',
    powerRating: 960,
    flavorLine: '12MJ 超导等离子双轨加速器，一发贯穿重型装甲护盾。',
    statAtk: 98,
    statDef: 82,
    statTech: 96,
  },
  {
    id: 'ur-skyhawk-bow',
    serialNo: '005',
    name: '复合战术弓 · 苍鹰',
    englishTitle: 'SKYHAWK CARBON BOW',
    englishMotto: 'Silent flight, unerring aim.',
    category: 'weapon',
    rarity: 'UR',
    artMotif: 'skyhawk_bow',
    primaryHex: '#2dd48a',
    secondaryHex: '#fb7185',
    glowHex: '#34d399',
    powerRating: 948,
    flavorLine: '碳纤维滑轮复合弓搭配声呐追踪箭簇，静音锁敌破甲无声。',
    statAtk: 94,
    statDef: 84,
    statTech: 95,
  },
  {
    id: 'ur-crimson-commander',
    serialNo: '006',
    name: '红隼 · 战术总指挥',
    englishTitle: 'KESTREL COMMANDER',
    englishMotto: 'Stay calm when the storm arrives.',
    category: 'operator',
    rarity: 'UR',
    artMotif: 'crimson_commander',
    primaryHex: '#e11d48',
    secondaryHex: '#fbbf24',
    glowHex: '#f43f5e',
    powerRating: 955,
    flavorLine: '全息目镜统御星港与赤沙防线，战场态势尽在毫秒掌控。',
    statAtk: 93,
    statDef: 92,
    statTech: 94,
  },
  {
    id: 'ur-crimson-core',
    serialNo: '007',
    name: '赤星之心 · 绝密遗物',
    englishTitle: 'CRIMSON STAR CORE',
    englishMotto: 'Rare brilliance rewards true persistence.',
    category: 'relic',
    rarity: 'UR',
    artMotif: 'crimson_heart_relic',
    primaryHex: '#ff2e55',
    secondaryHex: '#fde047',
    glowHex: '#fb7185',
    powerRating: 950,
    flavorLine: '星库绝密级多面红晶核心，唯有王牌破译者能将其安全带出。',
    statAtk: 88,
    statDef: 94,
    statTech: 97,
  },

  // -------------------- SSR · 传说鎏金 (5) --------------------
  {
    id: 'ssr-apex-tank',
    serialNo: '008',
    name: '苍穹-99 主战坦克',
    englishTitle: 'APEX-99 BATTLE TANK',
    englishMotto: 'Unstoppable steel forged in discipline.',
    category: 'vehicle',
    rarity: 'SSR',
    artMotif: 'apex_main_tank',
    primaryHex: '#f59e0b',
    secondaryHex: '#cbd5e1',
    glowHex: '#facc15',
    powerRating: 915,
    flavorLine: '复合反应装甲配电磁稳像主炮，钢铁洪流横扫赤沙防线。',
    statAtk: 95,
    statDef: 96,
    statTech: 86,
  },
  {
    id: 'ssr-thunder-heli',
    serialNo: '009',
    name: '雷隼重型武装直升机',
    englishTitle: 'THUNDERHAWK GUNSHIP',
    englishMotto: 'Rule the skies with sharp vision.',
    category: 'vehicle',
    rarity: 'SSR',
    artMotif: 'thunder_gunship',
    primaryHex: '#fbbf24',
    secondaryHex: '#38bdf8',
    glowHex: '#f59e0b',
    powerRating: 910,
    flavorLine: '双旋翼隐身重型武直，高空红外锁距协同空降火力支援。',
    statAtk: 92,
    statDef: 85,
    statTech: 92,
  },
  {
    id: 'ssr-k437-knight',
    serialNo: '010',
    name: 'K-437 圣光骑士步枪',
    englishTitle: 'K-437 KNIGHT CREST',
    englishMotto: 'Steady rhythm breaks every barrier.',
    category: 'weapon',
    rarity: 'SSR',
    artMotif: 'knight_rifle',
    primaryHex: '#facc15',
    secondaryHex: '#38bdf8',
    glowHex: '#fde047',
    powerRating: 905,
    flavorLine: '骑士护手枪口与圣金能量导轨，三连精准命中激发剑气光弧。',
    statAtk: 91,
    statDef: 84,
    statTech: 90,
  },
  {
    id: 'ssr-quantum-cube',
    serialNo: '011',
    name: '量子词境方砖',
    englishTitle: 'QUANTUM LEXICON CUBE',
    englishMotto: 'Every cipher unlocks a new world.',
    category: 'relic',
    rarity: 'SSR',
    artMotif: 'quantum_cube',
    primaryHex: '#eab308',
    secondaryHex: '#22d3ee',
    glowHex: '#facc15',
    powerRating: 898,
    flavorLine: '苍穹量子实验室封存的高密词阵立方，旋转时折射全息金芒。',
    statAtk: 84,
    statDef: 89,
    statTech: 96,
  },
  {
    id: 'ssr-starwolf-crest',
    serialNo: '012',
    name: '星狼战功徽章',
    englishTitle: 'STARWOLF VALOR CREST',
    englishMotto: 'Courage leads the pack forward.',
    category: 'relic',
    rarity: 'SSR',
    artMotif: 'starwolf_crest',
    primaryHex: '#f59e0b',
    secondaryHex: '#22d3ee',
    glowHex: '#fbbf24',
    powerRating: 895,
    flavorLine: '金瞳孤狼战功图腾，铭刻百次精准撤离与团队守护荣光。',
    statAtk: 87,
    statDef: 90,
    statTech: 91,
  },

  // -------------------- SR · 史诗紫 (6) --------------------
  {
    id: 'sr-v45-sonic',
    serialNo: '013',
    name: 'V-45 声波脉冲冲锋枪',
    englishTitle: 'V-45 SONIC PULSE',
    englishMotto: 'Catch the wave, strike in sync.',
    category: 'weapon',
    rarity: 'SR',
    artMotif: 'sonic_smg',
    primaryHex: '#a855f7',
    secondaryHex: '#22d3ee',
    glowHex: '#c084fc',
    powerRating: 845,
    flavorLine: '垂直缓冲机身配动态声波均衡条，声呐命中瞬间超频连射。',
    statAtk: 85,
    statDef: 76,
    statTech: 88,
  },
  {
    id: 'sr-sg870-dragon',
    serialNo: '014',
    name: 'SG-870 龙息词阵霰弹枪',
    englishTitle: 'SG-870 DRAGON BREATH',
    englishMotto: 'Close quarters demand fearless focus.',
    category: 'weapon',
    rarity: 'SR',
    artMotif: 'dragon_shotgun',
    primaryHex: '#c084fc',
    secondaryHex: '#f97316',
    glowHex: '#a855f7',
    powerRating: 850,
    flavorLine: '穿孔散热护罩与琥珀龙息弹壳，近距五发扇面瞬间清场。',
    statAtk: 89,
    statDef: 79,
    statTech: 82,
  },
  {
    id: 'sr-aw98-glacier',
    serialNo: '015',
    name: 'AW-98 冰川重狙',
    englishTitle: 'AW-98 GLACIER SNIPER',
    englishMotto: 'One breath, one mark, zero doubt.',
    category: 'weapon',
    rarity: 'SR',
    artMotif: 'glacier_sniper',
    primaryHex: '#818cf8',
    secondaryHex: '#38bdf8',
    glowHex: '#a855f7',
    powerRating: 860,
    flavorLine: '极光科考站特调冷钢长管重狙，高倍光学镜精准锁距破甲。',
    statAtk: 92,
    statDef: 74,
    statTech: 86,
  },
  {
    id: 'sr-ghost-sniper',
    serialNo: '016',
    name: '幽灵狙击官 · 零号',
    englishTitle: 'PHANTOM MARKSMAN ZERO',
    englishMotto: 'Patience turns distance into advantage.',
    category: 'operator',
    rarity: 'SR',
    artMotif: 'ghost_sniper',
    primaryHex: '#a855f7',
    secondaryHex: '#34d399',
    glowHex: '#c084fc',
    powerRating: 855,
    flavorLine: '翠岭高地隐匿侦察王牌，光学披风与激光测距完美融合。',
    statAtk: 88,
    statDef: 78,
    statTech: 89,
  },
  {
    id: 'sr-juggernaut',
    serialNo: '017',
    name: '星穹重装机甲卫',
    englishTitle: 'ASTRAL EXO-JUGGERNAUT',
    englishMotto: 'Stand firm like an unbreakable wall.',
    category: 'operator',
    rarity: 'SR',
    artMotif: 'exo_juggernaut',
    primaryHex: '#9333ea',
    secondaryHex: '#f59e0b',
    glowHex: '#c084fc',
    powerRating: 858,
    flavorLine: '双肩能量护盾发生器加持，为推进小队构筑移动钢铁壁垒。',
    statAtk: 83,
    statDef: 94,
    statTech: 81,
  },
  {
    id: 'sr-polar-icebreaker',
    serialNo: '018',
    name: '极光破冰装甲车',
    englishTitle: 'AURORA ICEBREAKER APC',
    englishMotto: 'No blizzard can halt our convoy.',
    category: 'vehicle',
    rarity: 'SR',
    artMotif: 'polar_icebreaker',
    primaryHex: '#a855f7',
    secondaryHex: '#7dd3fc',
    glowHex: '#c084fc',
    powerRating: 842,
    flavorLine: '全地形履带与热能破冰前铲，穿梭极夜雪原安全护送补给。',
    statAtk: 81,
    statDef: 91,
    statTech: 84,
  },

  // -------------------- R · 精良蓝 (6) --------------------
  {
    id: 'r-k416-falcon',
    serialNo: '019',
    name: 'K-416 猎隼步枪',
    englishTitle: 'K-416 FALCON CARBINE',
    englishMotto: 'Reliable craft wins every mission.',
    category: 'weapon',
    rarity: 'R',
    artMotif: 'falcon_rifle',
    primaryHex: '#38bdf8',
    secondaryHex: '#2dd48a',
    glowHex: '#38bdf8',
    powerRating: 785,
    flavorLine: '苍穹特勤署主力三连发步枪，自带战术激光，手感均衡利落。',
    statAtk: 80,
    statDef: 74,
    statTech: 79,
  },
  {
    id: 'r-de50-storm',
    serialNo: '020',
    name: 'DE-50 沙暴手炮',
    englishTitle: 'DE-50 SANDSTORM MAGNUM',
    englishMotto: 'Compact frame, thunderous impact.',
    category: 'weapon',
    rarity: 'R',
    artMotif: 'storm_handcannon',
    primaryHex: '#38bdf8',
    secondaryHex: '#f59e0b',
    glowHex: '#7dd3fc',
    powerRating: 780,
    flavorLine: '镀铬重口径战术副武，近距破甲清脆震撼，关键时刻逆转战局。',
    statAtk: 84,
    statDef: 70,
    statTech: 76,
  },
  {
    id: 'r-shield-vanguard',
    serialNo: '021',
    name: '重装防爆盾卫',
    englishTitle: 'AEGIS SHIELD VANGUARD',
    englishMotto: 'Defend first, advance together.',
    category: 'operator',
    rarity: 'R',
    artMotif: 'shield_vanguard',
    primaryHex: '#0ea5e9',
    secondaryHex: '#94a3b8',
    glowHex: '#38bdf8',
    powerRating: 775,
    flavorLine: '手持芳纶复合观测防爆盾，掩护队友稳步切入补给点。',
    statAtk: 72,
    statDef: 88,
    statTech: 75,
  },
  {
    id: 'r-recon-swarm',
    serialNo: '022',
    name: '侦察蜂群无人机',
    englishTitle: 'FALCON RECON SWARM',
    englishMotto: 'Eyes above reveal every path.',
    category: 'vehicle',
    rarity: 'R',
    artMotif: 'recon_swarm',
    primaryHex: '#22d3ee',
    secondaryHex: '#60a5fa',
    glowHex: '#38bdf8',
    powerRating: 770,
    flavorLine: '低噪四旋翼声呐蜂群，高空扫描标点掩体与补给箱坐标。',
    statAtk: 73,
    statDef: 72,
    statTech: 88,
  },
  {
    id: 'r-azure-dam',
    serialNo: '023',
    name: '沧澜水坝要塞卡',
    englishTitle: 'AZURE DAM FORTRESS',
    englishMotto: 'Every legend begins at Sector One.',
    category: 'relic',
    rarity: 'R',
    artMotif: 'azure_dam_fortress',
    primaryHex: '#14b8a6',
    secondaryHex: '#38bdf8',
    glowHex: '#2dd4bf',
    powerRating: 765,
    flavorLine: 'CL-01 泄洪大坝实景纪念卡，记录新兵首次满载撤离的起点。',
    statAtk: 74,
    statDef: 81,
    statTech: 78,
  },
  {
    id: 'r-starport-beacon',
    serialNo: '024',
    name: '星港轨道信标卡',
    englishTitle: 'STARPORT ORBIT BEACON',
    englishMotto: 'Aim beyond the clouds.',
    category: 'relic',
    rarity: 'R',
    artMotif: 'starport_beacon',
    primaryHex: '#38bdf8',
    secondaryHex: '#818cf8',
    glowHex: '#60a5fa',
    powerRating: 768,
    flavorLine: 'XG-03 星港发射塔架全息信标卡，指引高空空投精准着陆。',
    statAtk: 75,
    statDef: 77,
    statTech: 83,
  },
];

const CARD_BY_ID: Map<string, GachaCardSpec> = new Map(
  TACTICAL_GACHA_CARDS.map((card) => [card.id, card])
);

const CARDS_BY_RARITY: Record<GachaRarity, GachaCardSpec[]> = {
  R: TACTICAL_GACHA_CARDS.filter((c) => c.rarity === 'R'),
  SR: TACTICAL_GACHA_CARDS.filter((c) => c.rarity === 'SR'),
  SSR: TACTICAL_GACHA_CARDS.filter((c) => c.rarity === 'SSR'),
  UR: TACTICAL_GACHA_CARDS.filter((c) => c.rarity === 'UR'),
  EX: TACTICAL_GACHA_CARDS.filter((c) => c.rarity === 'EX'),
};

export function getGachaCardById(cardId: string | null | undefined): GachaCardSpec | null {
  if (!cardId) return null;
  return CARD_BY_ID.get(cardId) || null;
}

function getTodayDateKey(nowMs?: number): string {
  const now = typeof nowMs === 'number' && Number.isFinite(nowMs) ? new Date(nowMs) : new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function sanitizeAccountId(accountId: string): string {
  return (accountId || 'default').trim().toLowerCase() || 'default';
}

function gachaStorageKey(accountId: string): string {
  return `${GACHA_STORAGE_PREFIX}${sanitizeAccountId(accountId)}`;
}

export function createInitialGachaState(accountId: string): TacticalGachaState {
  const safeId = sanitizeAccountId(accountId);
  // Strict scarcity invariant:
  // - `aaa` & all new accounts start strictly at 0 keys + 0 keyShards
  // - `guest_mp` starts with 1 key (enough for 1 R-tier deterministic forge preview)
  // - `test` demo account starts with 2 keys + 60 keyShards
  const initialKeys = safeId === 'test' ? 2 : safeId === 'guest_mp' ? 1 : 0;
  const initialKeyShards = safeId === 'test' ? 60 : 0;
  const initialSource =
    safeId === 'test'
      ? '体验账号初始示范密匙'
      : safeId === 'guest_mp'
        ? '游客试练初始铸造密匙'
        : '';
  return {
    accountId: safeId,
    keys: initialKeys,
    keyShards: initialKeyShards,
    totalKeysEarned: initialKeys,
    ownedCardCounts: {},
    totalDraws: 0,
    pitySrCounter: 0,
    pitySsrCounter: 0,
    pityUrCounter: 0,
    pityExCounter: 0,
    starShards: 0,
    featuredCardId: null,
    recentPullIds: [],
    lastKeySource: initialSource,
    dailyMissionKeysEarned: 0,
    dailyKeyShardsEarned: 0,
    lastKeyDate: getTodayDateKey(),
  };
}

export function loadGachaState(accountId: string): TacticalGachaState {
  const safeId = sanitizeAccountId(accountId);
  const fallback = createInitialGachaState(safeId);
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(gachaStorageKey(safeId));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<TacticalGachaState> | null;
    if (!parsed || typeof parsed !== 'object') return fallback;

    const ownedCardCounts: Record<string, number> = {};
    if (parsed.ownedCardCounts && typeof parsed.ownedCardCounts === 'object') {
      for (const [cardId, count] of Object.entries(parsed.ownedCardCounts)) {
        if (CARD_BY_ID.has(cardId) && typeof count === 'number' && Number.isFinite(count) && count > 0) {
          ownedCardCounts[cardId] = Math.floor(count);
        }
      }
    }

    const today = getTodayDateKey();
    const lastKeyDate =
      typeof parsed.lastKeyDate === 'string' && parsed.lastKeyDate ? parsed.lastKeyDate : today;
    const sameDay = lastKeyDate === today;
    const dailyMissionKeysEarned =
      sameDay && typeof parsed.dailyMissionKeysEarned === 'number'
        ? Math.max(0, Math.min(GACHA_DAILY_KEY_CAP, Math.floor(parsed.dailyMissionKeysEarned)))
        : 0;
    const dailyKeyShardsEarned =
      sameDay && typeof parsed.dailyKeyShardsEarned === 'number'
        ? Math.max(0, Math.min(GACHA_DAILY_KEY_SHARDS_CAP, Math.floor(parsed.dailyKeyShardsEarned)))
        : 0;

    const featuredCardId =
      typeof parsed.featuredCardId === 'string' && ownedCardCounts[parsed.featuredCardId] > 0
        ? parsed.featuredCardId
        : null;

    const recentPullIds = Array.isArray(parsed.recentPullIds)
      ? parsed.recentPullIds
          .filter((id): id is string => typeof id === 'string' && CARD_BY_ID.has(id))
          .slice(0, 10)
      : [];

    return {
      accountId: safeId,
      keys:
        typeof parsed.keys === 'number' && Number.isFinite(parsed.keys)
          ? Math.max(0, Math.min(GACHA_MAX_HELD_KEYS, Math.floor(parsed.keys)))
          : fallback.keys,
      keyShards:
        typeof parsed.keyShards === 'number' && Number.isFinite(parsed.keyShards)
          ? Math.max(0, Math.floor(parsed.keyShards))
          : fallback.keyShards,
      totalKeysEarned:
        typeof parsed.totalKeysEarned === 'number' && Number.isFinite(parsed.totalKeysEarned)
          ? Math.max(0, Math.floor(parsed.totalKeysEarned))
          : fallback.totalKeysEarned,
      ownedCardCounts,
      totalDraws:
        typeof parsed.totalDraws === 'number' && Number.isFinite(parsed.totalDraws)
          ? Math.max(0, Math.floor(parsed.totalDraws))
          : 0,
      pitySrCounter:
        typeof parsed.pitySrCounter === 'number' && Number.isFinite(parsed.pitySrCounter)
          ? Math.max(0, Math.min(GACHA_SR_PITY_THRESHOLD - 1, Math.floor(parsed.pitySrCounter)))
          : 0,
      pitySsrCounter:
        typeof parsed.pitySsrCounter === 'number' && Number.isFinite(parsed.pitySsrCounter)
          ? Math.max(0, Math.min(GACHA_SSR_PITY_THRESHOLD - 1, Math.floor(parsed.pitySsrCounter)))
          : 0,
      pityUrCounter:
        typeof parsed.pityUrCounter === 'number' && Number.isFinite(parsed.pityUrCounter)
          ? Math.max(0, Math.min(GACHA_UR_PITY_THRESHOLD - 1, Math.floor(parsed.pityUrCounter)))
          : 0,
      pityExCounter:
        typeof parsed.pityExCounter === 'number' && Number.isFinite(parsed.pityExCounter)
          ? Math.max(0, Math.min(GACHA_EX_PITY_THRESHOLD - 1, Math.floor(parsed.pityExCounter)))
          : 0,
      starShards:
        typeof parsed.starShards === 'number' && Number.isFinite(parsed.starShards)
          ? Math.max(0, Math.floor(parsed.starShards))
          : 0,
      featuredCardId,
      recentPullIds,
      lastKeySource: typeof parsed.lastKeySource === 'string' ? parsed.lastKeySource : '',
      dailyMissionKeysEarned,
      dailyKeyShardsEarned,
      lastKeyDate: today,
    };
  } catch {
    return fallback;
  }
}

export function saveGachaState(accountId: string, state: TacticalGachaState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(gachaStorageKey(accountId), JSON.stringify(state));
  } catch {
    // Ignore storage quota or private mode restrictions cleanly
  }
}

/**
 * Grants mission-earned full Starlight Keys (`星穹密匙`) with strict daily cap (3/day).
 */
export function grantGachaKeys(
  accountId: string,
  amount: number,
  sourceLabel: string
): GachaKeyGrantResult {
  const prev = loadGachaState(accountId);
  const today = getTodayDateKey();
  const dailyEarnedToday = prev.lastKeyDate === today ? prev.dailyMissionKeysEarned : 0;
  const dailyShardsToday = prev.lastKeyDate === today ? prev.dailyKeyShardsEarned : 0;
  const requested = Math.max(0, Math.min(GACHA_DAILY_KEY_CAP, Math.floor(amount || 0)));
  const remainingDailyRoom = Math.max(0, GACHA_DAILY_KEY_CAP - dailyEarnedToday);
  const remainingHoldRoom = Math.max(0, GACHA_MAX_HELD_KEYS - prev.keys);
  const granted = Math.min(requested, remainingDailyRoom, remainingHoldRoom);

  const nextState: TacticalGachaState = {
    ...prev,
    keys: prev.keys + granted,
    totalKeysEarned: prev.totalKeysEarned + granted,
    dailyMissionKeysEarned: dailyEarnedToday + granted,
    dailyKeyShardsEarned: dailyShardsToday,
    lastKeyDate: today,
    lastKeySource: granted > 0 ? sourceLabel.trim() || '闯关行动奖励' : prev.lastKeySource,
  };

  saveGachaState(accountId, nextState);
  return {
    granted,
    capped: granted < requested,
    nextState,
  };
}

/**
 * Grants mission-earned Key Shards (`密匙碎片`, typically 10–25 per regular mission).
 * Accumulate 100 shards to craft 1 full Starlight Key via `craftKeyFromKeyShards`.
 */
export function grantMissionKeyShards(
  accountId: string,
  shards: number,
  reason: string
): GachaKeyShardGrantResult {
  const prev = loadGachaState(accountId);
  const today = getTodayDateKey();
  const dailyKeysToday = prev.lastKeyDate === today ? prev.dailyMissionKeysEarned : 0;
  const dailyShardsToday = prev.lastKeyDate === today ? prev.dailyKeyShardsEarned : 0;
  const requested = Math.max(0, Math.min(100, Math.floor(shards || 0)));
  const remainingDailyRoom = Math.max(0, GACHA_DAILY_KEY_SHARDS_CAP - dailyShardsToday);
  const grantedShards = Math.min(requested, remainingDailyRoom);

  const nextState: TacticalGachaState = {
    ...prev,
    keyShards: prev.keyShards + grantedShards,
    dailyMissionKeysEarned: dailyKeysToday,
    dailyKeyShardsEarned: dailyShardsToday + grantedShards,
    lastKeyDate: today,
    lastKeySource: grantedShards > 0 ? reason.trim() || '闯关密匙碎片' : prev.lastKeySource,
  };

  saveGachaState(accountId, nextState);
  return {
    grantedShards,
    capped: grantedShards < requested,
    nextState,
  };
}

/**
 * Crafts 100 accumulated Key Shards (`密匙碎片`) into 1 complete Starlight Key.
 */
export function craftKeyFromKeyShards(accountId: string): GachaKeyShardCraftResult {
  const prev = loadGachaState(accountId);
  if (prev.keyShards < GACHA_KEY_SHARDS_PER_KEY) {
    return {
      ok: false,
      reason: `密匙碎片不足（需要 ${GACHA_KEY_SHARDS_PER_KEY} 碎片，当前 ${prev.keyShards}）`,
      nextState: prev,
    };
  }
  if (prev.keys >= GACHA_MAX_HELD_KEYS) {
    return {
      ok: false,
      reason: '当前密匙持有量已达上限，请先使用后再合成。',
      nextState: prev,
    };
  }

  const nextState: TacticalGachaState = {
    ...prev,
    keyShards: prev.keyShards - GACHA_KEY_SHARDS_PER_KEY,
    keys: prev.keys + 1,
    totalKeysEarned: prev.totalKeysEarned + 1,
    lastKeySource: '100 密匙碎片合成',
  };

  saveGachaState(accountId, nextState);
  return { ok: true, nextState };
}

function rollWeightedRarity(weights: Array<[GachaRarity, number]>): GachaRarity {
  const total = weights.reduce((sum, [, w]) => sum + w, 0);
  let r = Math.random() * total;
  for (const [rarity, w] of weights) {
    r -= w;
    if (r <= 0) return rarity;
  }
  return weights[weights.length - 1][0];
}

function pickCardInRarity(
  rarity: GachaRarity,
  ownedCounts: Record<string, number>,
  pulledIdsThisBatch: Set<string>
): GachaCardSpec {
  const pool = CARDS_BY_RARITY[rarity];
  if (pool.length === 1) return pool[0];

  const weighted = pool.map((card) => {
    const owned = (ownedCounts[card.id] || 0) > 0;
    const inBatch = pulledIdsThisBatch.has(card.id);
    const weight = !owned ? 1.85 : inBatch ? 0.7 : 1.0;
    return { card, weight };
  });
  const totalW = weighted.reduce((sum, item) => sum + item.weight, 0);
  let roll = Math.random() * totalW;
  for (const item of weighted) {
    roll -= item.weight;
    if (roll <= 0) return item.card;
  }
  return pool[0];
}

/**
 * Performs a 1× or 5× tactical supply card drop using mission-earned Starlight Keys.
 * Enforces tightened scarcity rates (76.5/18/4.3/1.0/0.2) and 4-tier hard pity
 * (10 SR+ · 30 SSR+ · 60 UR+ · 100 EX), plus duplicate stardust shard protection.
 */
export function performGachaDraw(accountId: string, count: 1 | 5): GachaDrawOutcome {
  const prev = loadGachaState(accountId);
  if (prev.keys < count) {
    return {
      ok: false,
      reason: `星穹密匙不足（当前 ${prev.keys}/${count} 枚），完成闯关行动积累密匙碎片或通关高阶任务赢取完整密匙！`,
      pulls: [],
      highestRarity: 'R',
      totalShardsGained: 0,
      totalBonusCoins: 0,
      nextState: prev,
    };
  }

  let keys = prev.keys - count;
  let pitySrCounter = prev.pitySrCounter;
  let pitySsrCounter = prev.pitySsrCounter;
  let pityUrCounter = prev.pityUrCounter;
  let pityExCounter = prev.pityExCounter;
  let starShards = prev.starShards;
  let totalDraws = prev.totalDraws;
  let featuredCardId = prev.featuredCardId;
  const ownedCardCounts: Record<string, number> = { ...prev.ownedCardCounts };
  const pulls: GachaPullEntry[] = [];
  const pulledIdsThisBatch = new Set<string>();
  let totalShardsGained = 0;
  let totalBonusCoins = 0;
  let highestRarity: GachaRarity = 'R';

  for (let i = 0; i < count; i += 1) {
    pitySrCounter += 1;
    pitySsrCounter += 1;
    pityUrCounter += 1;
    pityExCounter += 1;
    totalDraws += 1;

    let rarity: GachaRarity;
    let triggeredPity: 'SR+' | 'SSR+' | 'UR+' | 'EX' | undefined;

    if (pityExCounter >= GACHA_EX_PITY_THRESHOLD) {
      rarity = 'EX';
      triggeredPity = 'EX';
    } else if (pityUrCounter >= GACHA_UR_PITY_THRESHOLD) {
      rarity = rollWeightedRarity([
        ['UR', 84],
        ['EX', 16],
      ]);
      triggeredPity = 'UR+';
    } else if (pitySsrCounter >= GACHA_SSR_PITY_THRESHOLD) {
      rarity = rollWeightedRarity([
        ['SSR', 80],
        ['UR', 16],
        ['EX', 4],
      ]);
      triggeredPity = 'SSR+';
    } else if (pitySrCounter >= GACHA_SR_PITY_THRESHOLD) {
      rarity = rollWeightedRarity([
        ['SR', 82],
        ['SSR', 14],
        ['UR', 3.2],
        ['EX', 0.8],
      ]);
      triggeredPity = 'SR+';
    } else {
      rarity = rollWeightedRarity([
        ['R', GACHA_RARITY_META.R.dropRatePct],
        ['SR', GACHA_RARITY_META.SR.dropRatePct],
        ['SSR', GACHA_RARITY_META.SSR.dropRatePct],
        ['UR', GACHA_RARITY_META.UR.dropRatePct],
        ['EX', GACHA_RARITY_META.EX.dropRatePct],
      ]);
    }

    const rarityOrder = GACHA_RARITY_META[rarity].order;
    if (rarityOrder >= GACHA_RARITY_META.SR.order) pitySrCounter = 0;
    if (rarityOrder >= GACHA_RARITY_META.SSR.order) pitySsrCounter = 0;
    if (rarityOrder >= GACHA_RARITY_META.UR.order) pityUrCounter = 0;
    if (rarityOrder >= GACHA_RARITY_META.EX.order) pityExCounter = 0;
    if (rarityOrder > GACHA_RARITY_META[highestRarity].order) {
      highestRarity = rarity;
    }

    const card = pickCardInRarity(rarity, ownedCardCounts, pulledIdsThisBatch);
    pulledIdsThisBatch.add(card.id);

    const prevCount = ownedCardCounts[card.id] || 0;
    const isNew = prevCount === 0;
    const newCount = prevCount + 1;
    ownedCardCounts[card.id] = newCount;

    const meta = GACHA_RARITY_META[card.rarity];
    const shardsGained = isNew ? 0 : meta.shardValue;
    const bonusCoinsGained = isNew ? 0 : meta.duplicateCoins;
    starShards += shardsGained;
    totalShardsGained += shardsGained;
    totalBonusCoins += bonusCoinsGained;

    if (!featuredCardId) {
      featuredCardId = card.id;
    }

    pulls.push({
      card,
      isNew,
      newCount,
      shardsGained,
      bonusCoinsGained,
      triggeredPity,
    });
  }

  totalBonusCoins = Math.min(totalBonusCoins, count === 5 ? 2400 : 1800);
  keys = Math.max(0, keys);

  const recentPullIds = [
    ...pulls.map((p) => p.card.id).reverse(),
    ...prev.recentPullIds,
  ].slice(0, 10);

  const nextState: TacticalGachaState = {
    ...prev,
    keys,
    ownedCardCounts,
    totalDraws,
    pitySrCounter,
    pitySsrCounter,
    pityUrCounter,
    pityExCounter,
    starShards,
    featuredCardId,
    recentPullIds,
  };

  saveGachaState(accountId, nextState);

  return {
    ok: true,
    pulls,
    highestRarity,
    totalShardsGained,
    totalBonusCoins,
    nextState,
  };
}

/**
 * Duplicate protection: converts 150 Stardust Shards into +1 full Starlight Key.
 */
export function exchangeShardsForKey(accountId: string): GachaShardExchangeResult {
  const prev = loadGachaState(accountId);
  if (prev.starShards < GACHA_SHARDS_PER_KEY) {
    return {
      ok: false,
      reason: `星尘碎片不足（需要 ${GACHA_SHARDS_PER_KEY} 碎片，当前 ${prev.starShards}）`,
      nextState: prev,
    };
  }
  if (prev.keys >= GACHA_MAX_HELD_KEYS) {
    return {
      ok: false,
      reason: '当前密匙持有量已达上限，请先使用后再兑换。',
      nextState: prev,
    };
  }

  const nextState: TacticalGachaState = {
    ...prev,
    starShards: prev.starShards - GACHA_SHARDS_PER_KEY,
    keys: prev.keys + 1,
    totalKeysEarned: prev.totalKeysEarned + 1,
    lastKeySource: '150 星尘碎片兑换',
  };

  saveGachaState(accountId, nextState);
  return { ok: true, nextState };
}

export function setFeaturedGachaCard(
  accountId: string,
  cardId: string | null
): TacticalGachaState {
  const prev = loadGachaState(accountId);
  const validFeatured =
    cardId && (prev.ownedCardCounts[cardId] || 0) > 0 && CARD_BY_ID.has(cardId)
      ? cardId
      : null;

  const nextState: TacticalGachaState = {
    ...prev,
    featuredCardId: validFeatured,
  };
  saveGachaState(accountId, nextState);
  return nextState;
}

export function getGachaCollectionStats(state: TacticalGachaState): GachaCollectionStats {
  const byRarity: Record<GachaRarity, { owned: number; total: number }> = {
    R: { owned: 0, total: CARDS_BY_RARITY.R.length },
    SR: { owned: 0, total: CARDS_BY_RARITY.SR.length },
    SSR: { owned: 0, total: CARDS_BY_RARITY.SSR.length },
    UR: { owned: 0, total: CARDS_BY_RARITY.UR.length },
    EX: { owned: 0, total: CARDS_BY_RARITY.EX.length },
  };

  let ownedUniqueCount = 0;
  let totalOwnedCopies = 0;

  for (const card of TACTICAL_GACHA_CARDS) {
    const count = state.ownedCardCounts[card.id] || 0;
    if (count > 0) {
      ownedUniqueCount += 1;
      totalOwnedCopies += count;
      byRarity[card.rarity].owned += 1;
    }
  }

  const totalCards = TACTICAL_GACHA_CARDS.length;
  const completionPct = totalCards > 0 ? Math.round((ownedUniqueCount / totalCards) * 100) : 0;

  return {
    totalCards,
    ownedUniqueCount,
    completionPct,
    totalOwnedCopies,
    byRarity,
    pullsToSrPity: Math.max(1, GACHA_SR_PITY_THRESHOLD - state.pitySrCounter),
    pullsToSsrPity: Math.max(1, GACHA_SSR_PITY_THRESHOLD - state.pitySsrCounter),
    pullsToUrPity: Math.max(1, GACHA_UR_PITY_THRESHOLD - (state.pityUrCounter || 0)),
    pullsToExPity: Math.max(1, GACHA_EX_PITY_THRESHOLD - (state.pityExCounter || 0)),
    featuredCard: getGachaCardById(state.featuredCardId),
  };
}

// ============================================================================
// WECHAT MINI-PROGRAM DETERMINISTIC COLLECTION FORGING (ZERO RANDOMNESS)
// - Tiered Scarcity Key Costs: R: 1 · SR: 2 · SSR: 3 · UR: 5 · EX: 8 Keys
// - Strictly unlocks chosen unowned card (`preferredCardId`) or next unowned
//   card along the ascending R → SR → SSR → UR → EX ladder.
// - When all 24 cards are already collected, awards +30 Stardust Shards (1 key).
// ============================================================================

const DETERMINISTIC_FORGE_ORDER: TacticalGachaCard[] = [...TACTICAL_GACHA_CARDS].sort(
  (a, b) =>
    GACHA_RARITY_META[a.rarity].order - GACHA_RARITY_META[b.rarity].order ||
    a.serialNo.localeCompare(b.serialNo)
);

export function getNextDeterministicForgeCard(
  state: TacticalGachaState,
  preferredCardId?: string
): TacticalGachaCard | null {
  const owned = state.ownedCardCounts || {};
  if (preferredCardId) {
    const preferred = CARD_BY_ID.get(preferredCardId);
    if (preferred && !(owned[preferred.id] > 0)) {
      return preferred;
    }
  }
  for (const card of DETERMINISTIC_FORGE_ORDER) {
    if (!(owned[card.id] > 0)) {
      return card;
    }
  }
  return null;
}

/**
 * 100% deterministic collection forge for WeChat Mini-Program learning mode.
 * Enforces tiered key costs (R:1 / SR:2 / SSR:3 / UR:5 / EX:8). Zero Math.random().
 * Returns `null` when `state.keys < requiredKeys`.
 */
export function forgeDeterministicCard(
  state: TacticalGachaState,
  preferredCardId?: string,
  nowMs?: number
): DeterministicForgeOutcome | null {
  if (!state) return null;

  const nextOwned: Record<string, number> = { ...(state.ownedCardCounts || {}) };
  const nextUnowned = getNextDeterministicForgeCard(state, preferredCardId);

  let forgedCard: TacticalGachaCard;
  let isNew: boolean;
  let shardsGained: number;
  let requiredKeys: number;

  if (nextUnowned) {
    forgedCard = nextUnowned;
    requiredKeys = getDeterministicForgeKeyCost(forgedCard.rarity);
    if (state.keys < requiredKeys) {
      return null;
    }
    isNew = true;
    shardsGained = 0;
    nextOwned[forgedCard.id] = (nextOwned[forgedCard.id] || 0) + 1;
  } else {
    requiredKeys = 1;
    if (state.keys < requiredKeys) {
      return null;
    }
    const preferredOwned = preferredCardId ? CARD_BY_ID.get(preferredCardId) : undefined;
    forgedCard = preferredOwned || TACTICAL_GACHA_CARDS[0];
    isNew = false;
    shardsGained = GACHA_FULL_COLLECTION_SHARDS;
    nextOwned[forgedCard.id] = (nextOwned[forgedCard.id] || 0) + 1;
  }

  let remainingUnowned = 0;
  for (const card of TACTICAL_GACHA_CARDS) {
    if (!(nextOwned[card.id] > 0)) {
      remainingUnowned += 1;
    }
  }

  const nextState: TacticalGachaState = {
    ...state,
    keys: Math.max(0, state.keys - requiredKeys),
    ownedCardCounts: nextOwned,
    totalDraws: state.totalDraws + 1,
    starShards: state.starShards + shardsGained,
    featuredCardId: state.featuredCardId || forgedCard.id,
    recentPullIds: [forgedCard.id, ...(state.recentPullIds || [])].slice(0, 10),
    lastKeyDate: getTodayDateKey(nowMs),
  };

  saveGachaState(nextState.accountId, nextState);

  return {
    card: forgedCard,
    isNew,
    shardsGained,
    keysSpent: requiredKeys,
    nextState,
    remainingUnowned,
  };
}
