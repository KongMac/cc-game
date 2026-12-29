/**
 * v22c Apple Pro / Precision-Engineering Frosted-Glass & Brushed-Titanium Gem Reward Engine
 * (`src/data/gemRewardEngine.ts`)
 *
 * STRICT ANTI-VOCAB-BIAS ARCHITECTURE:
 *   - Pure vocabulary drills earn Star Coins & Ammo ONLY — NEVER Gems!
 *   - Gems drop EXCLUSIVELY from non-vocabulary mastery activities:
 *       1. Grammar Workshop (`grammar`)       -> Emerald Syntax Prism (`emerald`)
 *       2. Listening Studio (`listening`)     -> Sapphire Sonar Octahedron (`sapphire`)
 *       3. Reading / Cloze (`reading`)        -> Amber Optic Interlock (`amber`)
 *       4. Guided Writing (`writing`)         -> Coral Telegraph Prism (`coral`)
 *       5. 6-Act Unit Assault (`unit_exam`)   -> Tianshu Core Icosahedron (`core`) + Full Prism Jackpot!
 *   - 4-Prism Resonance (`2` each of emerald/sapphire/amber/coral) also synthesizes `+1` Tianshu Core!
 *   - Gems redeem directly for flagship 3D gear, weapon upgrades, skins, charms, and keys.
 *
 * Persisted per-account under `apex_gem_vault_v22_<accountId>` (synced via `accountVault.ts`).
 * Strict Invariants:
 *   - `'test'` demo seeds `{ emerald: 4, sapphire: 3, amber: 3, coral: 2, core: 1 }` (`totalEarned: 13`)
 *   - `'cc'`, `'aaa'`, and all fresh accounts start strictly at all zeros (`0`)
 *   - Zero system emojis, zero child-facing banned exam words, zero third-party IP
 */

export type GemTypeId = 'emerald' | 'sapphire' | 'amber' | 'coral' | 'core';

export type NonVocabGemSource = 'grammar' | 'listening' | 'reading' | 'writing' | 'unit_exam';

export type GemExchangeEffectType =
  | 'gacha_keys'
  | 'weapon_upgrade'
  | 'tactical_gadgets'
  | 'delta_skin'
  | 'weapon_charm'
  | 'unlock_weapon'
  | 'mythic_excalibur';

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
}

export interface GemBalance {
  emerald: number;
  sapphire: number;
  amber: number;
  coral: number;
  core: number;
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
  recentLog: Array<{ at: number; type: 'earn' | 'redeem' | 'synth'; label: string }>;
}

export const GEM_STORAGE_PREFIX = 'apex_gem_vault_v22_';

export const GEM_MATRIX_IMAGE = './assets/gems/gem_prism_matrix.webp';

export const GEM_ORDER: readonly GemTypeId[] = [
  'emerald',
  'sapphire',
  'amber',
  'coral',
  'core',
] as const;

export const CORE_SYNTH_COST: Readonly<Partial<GemBalance>> = {
  emerald: 2,
  sapphire: 2,
  amber: 2,
  coral: 2,
} as const;

export const GEM_SPECS: Record<GemTypeId, GemSpec> = {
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
] as const;

const SOURCE_TO_GEM: Record<Exclude<NonVocabGemSource, 'unit_exam'>, GemTypeId> = {
  grammar: 'emerald',
  listening: 'sapphire',
  reading: 'amber',
  writing: 'coral',
};

const MAX_RECENT_LOG = 24;

function sanitizeAccountId(accountId: string): string {
  return (accountId || 'default').trim().toLowerCase() || 'default';
}

function storageKeyFor(accountId: string): string {
  return `${GEM_STORAGE_PREFIX}${sanitizeAccountId(accountId)}`;
}

function emptyBalance(): GemBalance {
  return { emerald: 0, sapphire: 0, amber: 0, coral: 0, core: 0 };
}

function sanitizeBalance(raw: Partial<GemBalance> | null | undefined): GemBalance {
  return {
    emerald: Math.max(0, Math.floor(Number(raw?.emerald) || 0)),
    sapphire: Math.max(0, Math.floor(Number(raw?.sapphire) || 0)),
    amber: Math.max(0, Math.floor(Number(raw?.amber) || 0)),
    coral: Math.max(0, Math.floor(Number(raw?.coral) || 0)),
    core: Math.max(0, Math.floor(Number(raw?.core) || 0)),
  };
}

function createInitialGemVault(accountId: string): GemVaultData {
  const safeId = sanitizeAccountId(accountId);
  if (safeId === 'test') {
    const now = Date.now();
    return {
      balances: { emerald: 4, sapphire: 3, amber: 3, coral: 2, core: 1 },
      totalEarned: 13,
      totalRedeemedCount: 0,
      redeemedItemIds: [],
      recentLog: [
        { at: now - 3_600_000, type: 'earn', label: '六幕单元总攻通关 · +1 天枢核心冰晶' },
        { at: now - 7_200_000, type: 'earn', label: '语法构装工坊 · +2 翠棱语法晶' },
      ],
    };
  }
  return {
    balances: emptyBalance(),
    totalEarned: 0,
    totalRedeemedCount: 0,
    redeemedItemIds: [],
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
      recentLog,
    };
  } catch {
    return fallback;
  }
}

export function saveGemVault(accountId: string, data: GemVaultData): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const clean: GemVaultData = {
      balances: sanitizeBalance(data.balances),
      totalEarned: Math.max(0, Math.floor(data.totalEarned || 0)),
      totalRedeemedCount: Math.max(0, Math.floor(data.totalRedeemedCount || 0)),
      redeemedItemIds: Array.from(new Set(data.redeemedItemIds || [])),
      recentLog: (data.recentLog || []).slice(0, MAX_RECENT_LOG),
    };
    window.localStorage.setItem(storageKeyFor(accountId), JSON.stringify(clean));
  } catch {
    // Ignore storage quota or private-mode restrictions cleanly
  }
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
} {
  const vault = loadGemVault(accountId);
  const b = vault.balances;
  const totalCount = b.emerald + b.sapphire + b.amber + b.coral + b.core;
  return {
    balances: { ...b },
    totalCount,
    totalEarned: vault.totalEarned,
    totalRedeemedCount: vault.totalRedeemedCount,
    redeemedItemIds: [...vault.redeemedItemIds],
    canSynthesizeCore: canAffordGemCost(b, CORE_SYNTH_COST),
    recentLog: [...vault.recentLog],
  };
}

/**
 * Awards frosted-glass & titanium gems STRICTLY from non-vocabulary learning sources.
 * Pure vocabulary actions are excluded at the TypeScript type boundary (`NonVocabGemSource`).
 */
export function awardNonVocabGem(
  accountId: string,
  source: NonVocabGemSource,
  opts?: { count?: number; isUnitPassJackpot?: boolean }
): {
  awarded: Partial<GemBalance>;
  totalAdded: number;
  primarySpec: GemSpec;
  vault: GemVaultData;
} {
  const prev = loadGemVault(accountId);
  const nextBalances: GemBalance = { ...prev.balances };
  const awarded: Partial<GemBalance> = {};
  let primarySpec: GemSpec;
  let logLabel: string;

  if (source === 'unit_exam' && opts?.isUnitPassJackpot) {
    awarded.core = 1;
    awarded.emerald = 2;
    awarded.sapphire = 2;
    awarded.amber = 2;
    awarded.coral = 2;
    nextBalances.core += 1;
    nextBalances.emerald += 2;
    nextBalances.sapphire += 2;
    nextBalances.amber += 2;
    nextBalances.coral += 2;
    primarySpec = GEM_SPECS.core;
    logLabel = '六幕单元总攻达标 · +1 天枢核心冰晶 + 四色棱晶各 2 枚';
  } else {
    const safeCount = Math.max(1, Math.min(20, Math.floor(opts?.count ?? 1)));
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
    recentLog: [
      { at: Date.now(), type: 'earn' as const, label: logLabel },
      ...prev.recentLog,
    ].slice(0, MAX_RECENT_LOG),
  };

  saveGemVault(accountId, nextVault);
  return { awarded, totalAdded, primarySpec, vault: nextVault };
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
    return { ok: false, reason: '所需钛金宝石不足，完成语法/听力/阅读/写作任务即可获取', item, vault: prev };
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
    recentLog: [
      { at: Date.now(), type: 'synth' as const, label: '四晶共鸣合成 · +1 天枢核心冰晶' },
      ...prev.recentLog,
    ].slice(0, MAX_RECENT_LOG),
  };

  saveGemVault(accountId, nextVault);
  return { ok: true, vault: nextVault };
}
