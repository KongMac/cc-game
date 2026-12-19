import { getPlayerProgressionStats } from './gameCatalog';
import { GRAMMAR_QUESTIONS } from './grammar';
import { SECTOR_MAP } from './sectors';
import { VOCAB_LIST } from './vocab';
import type {
  GrammarQuestion,
  PlayerState,
  SectorId,
  StageIndex,
  VocabWord,
  WeaponSkinId,
  WrongBounty,
} from '../types/game';

export type TacticalGadgetId =
  | 'frag_grenade'
  | 'smoke_grenade'
  | 'recon_arrow'
  | 'combat_stim'
  | 'emp_c4';

export interface TacticalGadgetSpec {
  id: TacticalGadgetId;
  name: string;
  codename: string;
  tagline: string;
  effectDesc: string;
  hotkey: string;
  color: string;
  maxCarry: number;
  restockPerStudy: number;
  cooldownSec: number;
  usableModes: ('roam' | 'range' | 'siege' | 'tower' | 'extraction')[];
  unlockRequirementLabel: string;
  minMasteredWords: number;
  minStudyCycles: number;
}

export type StudyStepKind = 'review' | 'preview_next' | 'summary';

export interface EcosystemStudyQuestion {
  id: string;
  step: StudyStepKind;
  stepLabel: string;
  sector: SectorId;
  dimension: 'vocab' | 'grammar';
  vocabId?: string;
  prompt: string;
  subPrompt?: string;
  ipa?: string;
  audioText?: string;
  silentBeforeAnswer: boolean;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export interface ParentRewardDrop {
  id: string;
  title: string;
  description: string;
  rewardKind: 'skin' | 'gadget_pack' | 'custom_perk';
  skinId?: WeaponSkinId;
  customSkinHex?: string;
  gadgetPack?: Partial<Record<TacticalGadgetId, number>>;
  coinsBonus?: number;
  /** Optional parent-defined paid/allowance incentive — strictly OPTIONAL, never forced! */
  isOptionalPaid: boolean;
  optionalPriceNote?: string;
  conditionKind: 'words_mastered' | 'stages_cleared' | 'study_cycles' | 'accuracy_pct';
  conditionTarget: number;
  conditionLabel: string;
  createdAt: number;
  claimedAt?: number;
  enabled: boolean;
}

export interface TacticalEcosystemSave {
  unlockedGadgets: TacticalGadgetId[];
  gadgetStock: Record<TacticalGadgetId, number>;
  studyCyclesCompleted: number;
  previewedSectors: SectorId[];
  sortiesSinceLastStudy: number;
  parentDrops: ParentRewardDrop[];
}

export interface CombatFuelStatus {
  level: 'full' | 'warning' | 'refuel_needed';
  sortiesUsed: number;
  maxFreeSorties: number;
  studyRatioPct: number;
  bannerText: string;
}

export interface StageWarMachineTheme {
  stage: StageIndex;
  title: string;
  badge: string;
  summary: string;
  accentColor: string;
  hasAircraft: boolean;
  hasTank: boolean;
  aircraftCount: number;
  aircraftVariant?: 'gunship' | 'jet_drone' | 'mixed';
  tankCount: number;
  recommendedGadgets: TacticalGadgetId[];
}

const ALL_MODES: ('roam' | 'range' | 'siege' | 'tower' | 'extraction')[] = [
  'roam',
  'range',
  'siege',
  'tower',
  'extraction',
];

const VALID_GADGET_IDS: TacticalGadgetId[] = [
  'frag_grenade',
  'smoke_grenade',
  'recon_arrow',
  'combat_stim',
  'emp_c4',
];

const VALID_SECTORS: SectorId[] = ['G7', 'U1', 'U2', 'U3', 'U4', 'U5', 'U6', 'U7', 'U8'];
const VALID_SKINS: WeaponSkinId[] = ['default', 'silver', 'purple', 'gold', 'red'];
const VALID_REWARD_KINDS: ParentRewardDrop['rewardKind'][] = ['skin', 'gadget_pack', 'custom_perk'];
const VALID_CONDITION_KINDS: ParentRewardDrop['conditionKind'][] = [
  'words_mastered',
  'stages_cleared',
  'study_cycles',
  'accuracy_pct',
];

const ECO_STORAGE_PREFIX = 'delta_lexicon_eco_v1_';
const MAX_FREE_SORTIES = 3;

export const TACTICAL_GADGETS: TacticalGadgetSpec[] = [
  {
    id: 'frag_grenade',
    name: '破片手榴弹',
    codename: 'T67-FRAG',
    tagline: '高爆范围清场 · 破防震荡',
    effectDesc: '投掷高爆破片手雷，瞬间重创半径 9m 内的步兵与掩体后敌人，并造成短暂硬直。',
    hotkey: 'G',
    color: '#f97316',
    maxCarry: 4,
    restockPerStudy: 2,
    cooldownSec: 8,
    usableModes: [...ALL_MODES],
    unlockRequirementLabel: '初始配发 · 完成三步学习补给 +2',
    minMasteredWords: 0,
    minStudyCycles: 0,
  },
  {
    id: 'smoke_grenade',
    name: '战术烟雾弹',
    codename: 'T18-SMOKE',
    tagline: '战术快展烟幕 · 掩护开箱撤离',
    effectDesc: '展开 10 秒立体战术烟幕，大幅降低步兵、武装直升机与坦克的锁敌命中率，安全开箱撤离。',
    hotkey: 'Q',
    color: '#94a3b8',
    maxCarry: 4,
    restockPerStudy: 2,
    cooldownSec: 12,
    usableModes: [...ALL_MODES],
    unlockRequirementLabel: '掌握 6 词 + 完成 1 次三步学习解锁',
    minMasteredWords: 6,
    minStudyCycles: 1,
  },
  {
    id: 'recon_arrow',
    name: '侦察扫描箭',
    codename: 'FALCON-RECON',
    tagline: '猎鹰声呐透视 · 标点弱点暴击',
    effectDesc: '发射脉冲侦察箭，全图暴露敌人、补给箱及坦克/战机弱点核心，12 秒内弱点暴击伤害 +35%！',
    hotkey: 'E',
    color: '#38bdf8',
    maxCarry: 4,
    restockPerStudy: 2,
    cooldownSec: 14,
    usableModes: [...ALL_MODES],
    unlockRequirementLabel: '掌握 10 词 + 完成 1 次三步学习解锁',
    minMasteredWords: 10,
    minStudyCycles: 1,
  },
  {
    id: 'combat_stim',
    name: '激素医疗针',
    codename: 'STIM-MED',
    tagline: '瞬回生命护甲 · 疾跑射速过载',
    effectDesc: '紧急注射战地肾上腺素，立刻回复 +45 生命与 +35 护甲，并在 10 秒内提升机动与射击手感。',
    hotkey: 'X',
    color: '#2dd48a',
    maxCarry: 3,
    restockPerStudy: 2,
    cooldownSec: 15,
    usableModes: [...ALL_MODES],
    unlockRequirementLabel: '掌握 16 词 + 完成 2 次三步学习解锁',
    minMasteredWords: 16,
    minStudyCycles: 2,
  },
  {
    id: 'emp_c4',
    name: '电磁破甲C4',
    codename: 'EMP-C4',
    tagline: '载具克星 · 瞬破坦克/战机/BOSS护盾',
    effectDesc: '引爆高压电磁破甲炸药：直接震碎 BOSS / 主战坦克 / 武装直升机护盾，并瘫痪机械单位 6 秒！',
    hotkey: 'C',
    color: '#facc15',
    maxCarry: 3,
    restockPerStudy: 2,
    cooldownSec: 18,
    usableModes: [...ALL_MODES],
    unlockRequirementLabel: '掌握 24 词 + 完成 3 次三步学习解锁',
    minMasteredWords: 24,
    minStudyCycles: 3,
  },
];

export function getGadgetSpec(id: TacticalGadgetId): TacticalGadgetSpec {
  return TACTICAL_GADGETS.find((g) => g.id === id) || TACTICAL_GADGETS[0];
}

export const STAGE_WAR_MACHINE_THEMES: Record<StageIndex, StageWarMachineTheme> = {
  1: {
    stage: 1,
    title: '侦察渗透据点',
    badge: '步兵哨站 · 渗透侦察',
    summary: '轻装敌方步兵据守外围哨站，适合熟悉射击与开箱节奏，灵活试用破片手榴弹与侦察扫描箭。',
    accentColor: '#38bdf8',
    hasAircraft: false,
    hasTank: false,
    aircraftCount: 0,
    tankCount: 0,
    recommendedGadgets: ['frag_grenade', 'recon_arrow'],
  },
  2: {
    stage: 2,
    title: '重装装甲巡逻',
    badge: '重装精英 · 交叉压制',
    summary: '重装精英巡逻队与掩体火力网升级！善用战术烟雾弹遮蔽敌方火力，搭配激素医疗针稳步推进。',
    accentColor: '#2dd48a',
    hasAircraft: false,
    hasTank: false,
    aircraftCount: 0,
    tankCount: 0,
    recommendedGadgets: ['smoke_grenade', 'frag_grenade', 'combat_stim'],
  },
  3: {
    stage: 3,
    title: '武装直升机空袭',
    badge: '空中威胁 · 武直盘旋',
    summary: '敌军武装直升机升空盘旋压制！用侦察扫描箭锁定机身弱点，或投掷烟雾弹规避空袭火力。',
    accentColor: '#c084fc',
    hasAircraft: true,
    hasTank: false,
    aircraftCount: 1,
    aircraftVariant: 'gunship',
    tankCount: 0,
    recommendedGadgets: ['recon_arrow', 'smoke_grenade', 'emp_c4'],
  },
  4: {
    stage: 4,
    title: '主战坦克装甲连',
    badge: '钢铁洪流 · 主战坦克',
    summary: '主战坦克驶入战区，主炮随动追踪！绕侧打击发光弱点核心，或使用电磁破甲C4瞬破护盾瘫痪炮塔！',
    accentColor: '#facc15',
    hasAircraft: false,
    hasTank: true,
    aircraftCount: 0,
    tankCount: 1,
    recommendedGadgets: ['emp_c4', 'smoke_grenade', 'combat_stim'],
  },
  5: {
    stage: 5,
    title: '陆空协同总决战（坦克+战机编队）',
    badge: '终极决战 · 陆空联合编队',
    summary: '主战坦克 + 隐身战机编队 + 武装直升机立体总攻！集齐电磁C4、扫描箭与医疗针夺取绝密大红撤离！',
    accentColor: '#f43f5e',
    hasAircraft: true,
    hasTank: true,
    aircraftCount: 2,
    aircraftVariant: 'mixed',
    tankCount: 1,
    recommendedGadgets: ['emp_c4', 'recon_arrow', 'combat_stim', 'smoke_grenade'],
  },
};

export const PRESET_PARENT_DROPS: ParentRewardDrop[] = [
  {
    id: 'preset-free-tactical-pack',
    title: '苍穹战术道具入门空投',
    description: '完成 1 次「复习+预习下单元+总结」三步学习闭环，立刻免费领取手榴弹、烟雾弹与扫描箭补给！',
    rewardKind: 'gadget_pack',
    gadgetPack: {
      frag_grenade: 2,
      smoke_grenade: 2,
      recon_arrow: 2,
    },
    coinsBonus: 2500,
    isOptionalPaid: false,
    conditionKind: 'study_cycles',
    conditionTarget: 1,
    conditionLabel: '完成 1 次三步战备学习闭环',
    createdAt: 1735689600000,
    enabled: true,
  },
  {
    id: 'preset-free-silver-skin',
    title: '极地精钢 · 家长嘉奖皮肤空投',
    description: '扎实掌握 20 个新课标核心单词，即可免费领取精良级「极地精钢·银」武器皮肤与电磁破甲C4！',
    rewardKind: 'skin',
    skinId: 'silver',
    gadgetPack: {
      emp_c4: 1,
      combat_stim: 1,
    },
    coinsBonus: 3600,
    isOptionalPaid: false,
    conditionKind: 'words_mastered',
    conditionTarget: 20,
    conditionLabel: '累计掌握 20 个核心单词',
    createdAt: 1735689660000,
    enabled: true,
  },
  {
    id: 'preset-free-purple-stage-drop',
    title: '暗影电磁 · 战区突破奖励箱',
    description: '顺利通关 3 个战区关卡，免费空投史诗级「暗影电磁·紫」涂装与 2 枚电磁破甲C4，正面迎战武直与坦克！',
    rewardKind: 'skin',
    skinId: 'purple',
    gadgetPack: {
      emp_c4: 2,
      recon_arrow: 2,
    },
    coinsBonus: 6000,
    isOptionalPaid: false,
    conditionKind: 'stages_cleared',
    conditionTarget: 3,
    conditionLabel: '累计通关 3 个战区关卡',
    createdAt: 1735689720000,
    enabled: true,
  },
  {
    id: 'preset-opt-gold-skin-fund',
    title: '皇家暗金传说皮肤 + 周末零花钱激励',
    description: '完成 5 次三步学习闭环（坚持复习+预习+总结），解锁皇家暗金涂装，并达成家长自愿设定的周末奖励。',
    rewardKind: 'skin',
    skinId: 'gold',
    customSkinHex: '#facc15',
    gadgetPack: {
      frag_grenade: 2,
      combat_stim: 2,
      emp_c4: 2,
    },
    coinsBonus: 10000,
    isOptionalPaid: true,
    optionalPriceNote: '可选家长激励：10元零花钱或周末皮肤心愿基金（由家长自愿设定，不强制付费）',
    conditionKind: 'study_cycles',
    conditionTarget: 5,
    conditionLabel: '完成 5 次三步战备学习闭环',
    createdAt: 1735689780000,
    enabled: true,
  },
  {
    id: 'preset-opt-accuracy-wish',
    title: '神枪学霸 · 85% 正确率心愿奖励券',
    description: '综合答题正确率稳定保持在 85% 以上，解锁「龙焰绝密·红」涂装与家长自定现实心愿奖励！',
    rewardKind: 'custom_perk',
    skinId: 'red',
    customSkinHex: '#fb7185',
    gadgetPack: {
      frag_grenade: 2,
      smoke_grenade: 2,
      recon_arrow: 2,
      combat_stim: 2,
      emp_c4: 2,
    },
    coinsBonus: 15000,
    isOptionalPaid: true,
    optionalPriceNote: '可选家长奖励：20元零花钱 / 图书玩具心愿单 / 线下大餐（纯自愿激励，不强制付费）',
    conditionKind: 'accuracy_pct',
    conditionTarget: 85,
    conditionLabel: '综合答题正确率达到 85%',
    createdAt: 1735689840000,
    enabled: true,
  },
];

function cloneParentDrop(drop: ParentRewardDrop): ParentRewardDrop {
  return {
    ...drop,
    gadgetPack: drop.gadgetPack ? { ...drop.gadgetPack } : undefined,
  };
}

/**
 * Default ecosystem save for a fresh account:
 * - Starts with M67 Frag Grenade unlocked (stock ×2) so the child experiences Delta gadgets immediately.
 * - Pre-loads 2 strictly FREE learning-unlock milestone drops (optional paid incentives are NEVER auto-enabled).
 */
export const DEFAULT_ECOSYSTEM_SAVE: TacticalEcosystemSave = {
  unlockedGadgets: ['frag_grenade'],
  gadgetStock: {
    frag_grenade: 2,
    smoke_grenade: 0,
    recon_arrow: 0,
    combat_stim: 0,
    emp_c4: 0,
  },
  studyCyclesCompleted: 0,
  previewedSectors: [],
  sortiesSinceLastStudy: 0,
  parentDrops: PRESET_PARENT_DROPS.slice(0, 2).map(cloneParentDrop),
};

function createFreshDefaultSave(): TacticalEcosystemSave {
  return {
    unlockedGadgets: [...DEFAULT_ECOSYSTEM_SAVE.unlockedGadgets],
    gadgetStock: { ...DEFAULT_ECOSYSTEM_SAVE.gadgetStock },
    studyCyclesCompleted: DEFAULT_ECOSYSTEM_SAVE.studyCyclesCompleted,
    previewedSectors: [...DEFAULT_ECOSYSTEM_SAVE.previewedSectors],
    sortiesSinceLastStudy: DEFAULT_ECOSYSTEM_SAVE.sortiesSinceLastStudy,
    parentDrops: DEFAULT_ECOSYSTEM_SAVE.parentDrops.map(cloneParentDrop),
  };
}

function isValidGadgetId(val: unknown): val is TacticalGadgetId {
  return typeof val === 'string' && (VALID_GADGET_IDS as string[]).includes(val);
}

function isValidSectorId(val: unknown): val is SectorId {
  return typeof val === 'string' && (VALID_SECTORS as string[]).includes(val);
}

function isValidSkinId(val: unknown): val is WeaponSkinId {
  return typeof val === 'string' && (VALID_SKINS as string[]).includes(val);
}

function sanitizeParentDrop(raw: unknown): ParentRewardDrop | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== 'string' || !obj.id.trim()) return null;
  if (typeof obj.title !== 'string' || !obj.title.trim()) return null;

  const rewardKind =
    typeof obj.rewardKind === 'string' &&
    (VALID_REWARD_KINDS as string[]).includes(obj.rewardKind)
      ? (obj.rewardKind as ParentRewardDrop['rewardKind'])
      : 'gadget_pack';

  const conditionKind =
    typeof obj.conditionKind === 'string' &&
    (VALID_CONDITION_KINDS as string[]).includes(obj.conditionKind)
      ? (obj.conditionKind as ParentRewardDrop['conditionKind'])
      : 'study_cycles';

  const rawTarget = Number(obj.conditionTarget);
  const conditionTarget = Number.isFinite(rawTarget) && rawTarget > 0 ? Math.round(rawTarget) : 1;

  let gadgetPack: Partial<Record<TacticalGadgetId, number>> | undefined;
  if (obj.gadgetPack && typeof obj.gadgetPack === 'object') {
    const cleanPack: Partial<Record<TacticalGadgetId, number>> = {};
    for (const [k, v] of Object.entries(obj.gadgetPack as Record<string, unknown>)) {
      const qty = Number(v);
      if (isValidGadgetId(k) && Number.isFinite(qty) && qty > 0) {
        cleanPack[k] = Math.min(20, Math.floor(qty));
      }
    }
    if (Object.keys(cleanPack).length > 0) {
      gadgetPack = cleanPack;
    }
  }

  const rawCoins = Number(obj.coinsBonus);
  const coinsBonus =
    Number.isFinite(rawCoins) && rawCoins > 0 ? Math.min(200000, Math.floor(rawCoins)) : undefined;

  const createdAtRaw = Number(obj.createdAt);
  const claimedAtRaw = obj.claimedAt === undefined ? undefined : Number(obj.claimedAt);

  return {
    id: obj.id.trim(),
    title: obj.title.trim(),
    description: typeof obj.description === 'string' ? obj.description : '',
    rewardKind,
    skinId: isValidSkinId(obj.skinId) ? obj.skinId : undefined,
    customSkinHex: typeof obj.customSkinHex === 'string' ? obj.customSkinHex : undefined,
    gadgetPack,
    coinsBonus,
    isOptionalPaid: Boolean(obj.isOptionalPaid),
    optionalPriceNote:
      typeof obj.optionalPriceNote === 'string' && obj.optionalPriceNote.trim()
        ? obj.optionalPriceNote.trim()
        : undefined,
    conditionKind,
    conditionTarget,
    conditionLabel:
      typeof obj.conditionLabel === 'string' && obj.conditionLabel.trim()
        ? obj.conditionLabel.trim()
        : `目标达成 ${conditionTarget}`,
    createdAt: Number.isFinite(createdAtRaw) && createdAtRaw > 0 ? createdAtRaw : Date.now(),
    claimedAt:
      claimedAtRaw !== undefined && Number.isFinite(claimedAtRaw) && claimedAtRaw > 0
        ? claimedAtRaw
        : undefined,
    enabled: obj.enabled === undefined ? true : Boolean(obj.enabled),
  };
}

function getEcoStorageKey(accountId: string): string {
  const safeAccount = (accountId || 'default').trim() || 'default';
  return `${ECO_STORAGE_PREFIX}${safeAccount}`;
}

export function loadEcosystemSave(accountId: string): TacticalEcosystemSave {
  const fallback = createFreshDefaultSave();
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(getEcoStorageKey(accountId));
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return fallback;
    const obj = parsed as Record<string, unknown>;

    const unlockedSet = new Set<TacticalGadgetId>(['frag_grenade']);
    if (Array.isArray(obj.unlockedGadgets)) {
      for (const item of obj.unlockedGadgets) {
        if (isValidGadgetId(item)) unlockedSet.add(item);
      }
    }

    const gadgetStock: Record<TacticalGadgetId, number> = { ...fallback.gadgetStock };
    if (obj.gadgetStock && typeof obj.gadgetStock === 'object') {
      const rawStock = obj.gadgetStock as Record<string, unknown>;
      for (const id of VALID_GADGET_IDS) {
        const val = Number(rawStock[id]);
        if (Number.isFinite(val) && val >= 0) {
          gadgetStock[id] = Math.min(99, Math.floor(val));
        }
      }
    }

    const rawCycles = Number(obj.studyCyclesCompleted);
    const studyCyclesCompleted =
      Number.isFinite(rawCycles) && rawCycles >= 0 ? Math.floor(rawCycles) : 0;

    const previewSet = new Set<SectorId>();
    if (Array.isArray(obj.previewedSectors)) {
      for (const sec of obj.previewedSectors) {
        if (isValidSectorId(sec)) previewSet.add(sec);
      }
    }

    const rawSorties = Number(obj.sortiesSinceLastStudy);
    const sortiesSinceLastStudy =
      Number.isFinite(rawSorties) && rawSorties >= 0 ? Math.floor(rawSorties) : 0;

    const parentDrops = Array.isArray(obj.parentDrops)
      ? obj.parentDrops
          .map(sanitizeParentDrop)
          .filter((d): d is ParentRewardDrop => d !== null)
      : fallback.parentDrops;

    return {
      unlockedGadgets: Array.from(unlockedSet),
      gadgetStock,
      studyCyclesCompleted,
      previewedSectors: Array.from(previewSet),
      sortiesSinceLastStudy,
      parentDrops,
    };
  } catch {
    return fallback;
  }
}

export function saveEcosystemSave(accountId: string, data: TacticalEcosystemSave): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(getEcoStorageKey(accountId), JSON.stringify(data));
  } catch {
    // Ignore storage quota or private-mode restrictions safely
  }
}

const NEXT_SECTOR_MAP: Record<SectorId, SectorId> = {
  G7: 'U1',
  U1: 'U2',
  U2: 'U3',
  U3: 'U4',
  U4: 'U5',
  U5: 'U6',
  U6: 'U7',
  U7: 'U8',
  U8: 'U1',
};

export function getNextSector(sector: SectorId): SectorId {
  return NEXT_SECTOR_MAP[sector] ?? 'U1';
}

function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeChoice(text: string): string {
  return text.trim().toLowerCase();
}

function buildFourChoiceOptions(
  correct: string,
  candidateDistractors: readonly string[],
  fallbackDistractors: readonly string[]
): { options: string[]; answerIndex: number } {
  const cleanCorrect = correct.trim();
  const seen = new Set<string>([normalizeChoice(cleanCorrect)]);
  const distractors: string[] = [];

  const collect = (source: readonly string[]) => {
    for (const raw of shuffle(source)) {
      if (distractors.length >= 3) break;
      const trimmed = raw.trim();
      if (!trimmed) continue;
      const norm = normalizeChoice(trimmed);
      if (seen.has(norm)) continue;
      seen.add(norm);
      distractors.push(trimmed);
    }
  };

  collect(candidateDistractors);
  if (distractors.length < 3) {
    collect(fallbackDistractors);
  }
  const emergencyFallbacks = ['option A', 'option B', 'option C', 'option D'];
  if (distractors.length < 3) {
    collect(emergencyFallbacks);
  }

  const options = shuffle([cleanCorrect, ...distractors.slice(0, 3)]);
  const answerIndex = Math.max(0, options.indexOf(cleanCorrect));
  return { options, answerIndex };
}

function rankVocabForReview(words: readonly VocabWord[], state: PlayerState): VocabWord[] {
  const mastery = state.vocabMastery || {};
  const now = Date.now();
  return [...words].sort((a, b) => {
    const ma = mastery[a.id];
    const mb = mastery[b.id];
    const scoreOf = (m: PlayerState['vocabMastery'][string] | undefined) => {
      if (!m) return 10; // unseen yet in this sector
      const misses = (m.recognitionMisses || 0) + (m.spellingMisses || 0) * 1.5;
      const dueBonus = m.nextReviewAt && m.nextReviewAt <= now ? 6 : 0;
      const levelPenalty = (m.level || 0) * 2.5;
      return misses * 4 + dueBonus - levelPenalty;
    };
    return scoreOf(mb) - scoreOf(ma);
  });
}

function rankVocabForPreview(words: readonly VocabWord[], state: PlayerState): VocabWord[] {
  const mastery = state.vocabMastery || {};
  const unseen: VocabWord[] = [];
  const lowLevel: VocabWord[] = [];
  const rest: VocabWord[] = [];

  for (const w of words) {
    const m = mastery[w.id];
    if (!m || ((m.recognitionHits || 0) === 0 && (m.spellingHits || 0) === 0)) {
      unseen.push(w);
    } else if ((m.level || 0) <= 2) {
      lowLevel.push(w);
    } else {
      rest.push(w);
    }
  }

  // Prioritize high-frequency core textbook words first (front of each unit list) with light shuffle in small batches
  return [...shuffle(unseen.slice(0, 14)), ...unseen.slice(14), ...shuffle(lowLevel), ...shuffle(rest)];
}

function makeEnToZhQuestion(
  word: VocabWord,
  step: StudyStepKind,
  stepLabel: string,
  idSuffix: string,
  sectorPool: readonly VocabWord[],
  subTag: string
): EcosystemStudyQuestion {
  const { options, answerIndex } = buildFourChoiceOptions(
    word.zh,
    sectorPool.filter((w) => w.id !== word.id).map((w) => w.zh),
    VOCAB_LIST.filter((w) => w.id !== word.id).map((w) => w.zh)
  );

  return {
    id: `eco-${step}-${idSuffix}-${word.id}`,
    step,
    stepLabel,
    sector: word.sector,
    dimension: 'vocab',
    vocabId: word.id,
    prompt: word.word,
    subPrompt: `${subTag} · ${word.pos} · 选出最准确的中文释义`,
    ipa: word.ipa,
    audioText: word.word,
    silentBeforeAnswer: false,
    options,
    answerIndex,
    explanation: `${word.word} ${word.ipa}（${word.pos} ${word.zh}）｜例句：${word.example}（${word.exampleZh}）｜记忆提示：${word.tip}`,
  };
}

function makeZhToEnQuestion(
  word: VocabWord,
  step: StudyStepKind,
  stepLabel: string,
  idSuffix: string,
  sectorPool: readonly VocabWord[],
  subTag: string,
  useContextBlank = false
): EcosystemStudyQuestion {
  const samePosSector = sectorPool.filter((w) => w.id !== word.id && w.pos === word.pos);
  const otherSector = sectorPool.filter((w) => w.id !== word.id);
  const { options, answerIndex } = buildFourChoiceOptions(
    word.word,
    [...samePosSector.map((w) => w.word), ...otherSector.map((w) => w.word)],
    VOCAB_LIST.filter((w) => w.id !== word.id).map((w) => w.word)
  );

  const wordRegex = new RegExp(`\\b${escapeRegExp(word.word)}\\b`, 'i');
  const hasCleanBlank =
    word.exampleBlank.includes('___') && !wordRegex.test(word.exampleBlank);

  const prompt = useContextBlank && hasCleanBlank ? word.exampleBlank : word.zh;
  const subPrompt =
    useContextBlank && hasCleanBlank
      ? `${subTag} · 根据语境与释义「${word.zh}」（${word.pos}）补全单词`
      : hasCleanBlank
        ? `${subTag} · ${word.pos} · 语境提示：${word.exampleBlank}`
        : `${subTag} · ${word.pos} · 选出对应的英文单词`;

  return {
    id: `eco-${step}-${idSuffix}-${word.id}`,
    step,
    stepLabel,
    sector: word.sector,
    dimension: 'vocab',
    vocabId: word.id,
    prompt,
    subPrompt,
    audioText: word.word,
    silentBeforeAnswer: true,
    options,
    answerIndex,
    explanation: `${word.word} ${word.ipa}（${word.pos} ${word.zh}）｜完整例句：${word.example}｜考点：${word.tip}`,
  };
}

function makeGrammarStudyQuestion(
  gq: GrammarQuestion,
  step: StudyStepKind,
  stepLabel: string,
  idSuffix: string,
  subTag: string
): EcosystemStudyQuestion {
  const correct = gq.options[gq.answerIndex] ?? gq.options[0] ?? '';
  const otherOptions = gq.options.filter((_, idx) => idx !== gq.answerIndex);
  const { options, answerIndex } = buildFourChoiceOptions(correct, otherOptions, [
    'is',
    'are',
    'was',
    'were',
  ]);

  return {
    id: `eco-${step}-${idSuffix}-${gq.id}`,
    step,
    stepLabel,
    sector: gq.sector,
    dimension: 'grammar',
    prompt: gq.prompt,
    subPrompt: `${subTag} · 语法考点：${gq.tag}`,
    silentBeforeAnswer: true,
    options,
    answerIndex,
    explanation: `公式口诀：${gq.formula}｜解析：${gq.explanation}`,
  };
}

function tryBuildBountyReviewQuestion(
  bounties: readonly WrongBounty[],
  currentSector: SectorId,
  usedWordIds: Set<string>,
  usedGrammarIds: Set<string>
): EcosystemStudyQuestion | null {
  const active = bounties.filter((b) => b && !b.defeated);
  if (active.length === 0) return null;

  const prioritized = [
    ...active.filter((b) => b.sector === currentSector),
    ...active.filter((b) => b.sector !== currentSector),
  ];

  for (const bounty of prioritized) {
    if (bounty.sourceType === 'grammar') {
      const matchedGrammar = GRAMMAR_QUESTIONS.find((g) => g.prompt === bounty.prompt);
      if (matchedGrammar) {
        usedGrammarIds.add(matchedGrammar.id);
        return makeGrammarStudyQuestion(
          matchedGrammar,
          'review',
          '① 复习旧知',
          'bounty-gr',
          '错题悬赏复盘'
        );
      }
    }

    if (bounty.sourceType === 'vocab' || bounty.sourceType === 'listening') {
      const ansNorm = normalizeChoice(bounty.correctAnswer || '');
      const matchedWord = VOCAB_LIST.find(
        (w) =>
          normalizeChoice(w.word) === ansNorm ||
          normalizeChoice(w.zh) === ansNorm ||
          (bounty.prompt && bounty.prompt.includes(w.word))
      );
      if (matchedWord) {
        usedWordIds.add(matchedWord.id);
        const secPool = VOCAB_LIST.filter((w) => w.sector === matchedWord.sector);
        return makeZhToEnQuestion(
          matchedWord,
          'review',
          '① 复习旧知',
          'bounty-voc',
          secPool,
          '错题悬赏清障',
          false
        );
      }
    }

    if (Array.isArray(bounty.options) && bounty.options.length >= 4 && bounty.correctAnswer) {
      const correct = bounty.correctAnswer.trim();
      const others = bounty.options.filter(
        (o) => normalizeChoice(o) !== normalizeChoice(correct)
      );
      if (others.length >= 3) {
        const { options, answerIndex } = buildFourChoiceOptions(correct, others, []);
        return {
          id: `eco-review-bounty-${bounty.id}`,
          step: 'review',
          stepLabel: '① 复习旧知',
          sector: bounty.sector,
          dimension: bounty.sourceType === 'grammar' ? 'grammar' : 'vocab',
          prompt: bounty.prompt,
          subPrompt: '错题悬赏复盘 · 消灭历史失分点',
          silentBeforeAnswer: true,
          options,
          answerIndex,
          explanation: bounty.ruleOrTip
            ? `正确答案：${correct}｜复盘要点：${bounty.ruleOrTip}`
            : `正确答案：${correct}，请重点记住本题结构与词义！`,
        };
      }
    }
  }

  return null;
}

/**
 * Builds a tight 6-question 3-step Delta Study Mission:
 * - Step 1 (2× review): Current sector weak words / active wrongBounties (1× zh->en or bounty silent + 1× en->zh audio)
 * - Step 2 (2× preview_next): Next unit core words (1× en->zh audio intro + 1× zh->en silent recall)
 * - Step 3 (2× summary): Integrated wrap-up (1× unit grammar silent + 1× contextual sentence-blank vocab silent)
 */
export function buildThreeStepStudyMission(
  currentSector: SectorId,
  state: PlayerState,
  targetGadgetId?: TacticalGadgetId
): EcosystemStudyQuestion[] {
  const nextSector = getNextSector(currentSector);
  const currentSecInfo = SECTOR_MAP[currentSector];
  const nextSecInfo = SECTOR_MAP[nextSector];
  const gadgetSpec = targetGadgetId ? getGadgetSpec(targetGadgetId) : undefined;

  const currentWords = VOCAB_LIST.filter((w) => w.sector === currentSector);
  const nextWords = VOCAB_LIST.filter((w) => w.sector === nextSector);

  const safeCurrentWords = currentWords.length > 0 ? currentWords : VOCAB_LIST.slice(0, 16);
  const safeNextWords = nextWords.length > 0 ? nextWords : VOCAB_LIST.slice(16, 32);

  const usedWordIds = new Set<string>();
  const usedGrammarIds = new Set<string>();

  const pickUnused = (ranked: readonly VocabWord[], fallback: readonly VocabWord[]): VocabWord => {
    for (const w of ranked) {
      if (!usedWordIds.has(w.id)) {
        usedWordIds.add(w.id);
        return w;
      }
    }
    for (const w of fallback) {
      if (!usedWordIds.has(w.id)) {
        usedWordIds.add(w.id);
        return w;
      }
    }
    const lastResort = VOCAB_LIST.find((w) => !usedWordIds.has(w.id)) || VOCAB_LIST[0];
    usedWordIds.add(lastResort.id);
    return lastResort;
  };

  const rankedReviewWords = rankVocabForReview(safeCurrentWords, state);
  const rankedPreviewWords = rankVocabForPreview(safeNextWords, state);

  // ==================== STEP 1: ① 复习旧知 (2 questions) ====================
  const reviewTag = `复习 ${currentSector} · ${currentSecInfo?.unitLabel || currentSector}`;
  const reviewQ1 =
    tryBuildBountyReviewQuestion(
      state.wrongBounties || [],
      currentSector,
      usedWordIds,
      usedGrammarIds
    ) ||
    makeZhToEnQuestion(
      pickUnused(rankedReviewWords, safeCurrentWords),
      'review',
      '① 复习旧知',
      '1',
      safeCurrentWords,
      reviewTag,
      false
    );

  const reviewWord2 = pickUnused(rankedReviewWords, safeCurrentWords);
  const reviewQ2 = makeEnToZhQuestion(
    reviewWord2,
    'review',
    '① 复习旧知',
    '2',
    safeCurrentWords,
    reviewTag
  );

  // ==================== STEP 2: ② 预习下一单元 (2 questions) ====================
  const previewTag = `预习 ${nextSector} · ${nextSecInfo?.unitLabel || nextSector}`;
  const previewWord1 = pickUnused(rankedPreviewWords, safeNextWords);
  const previewQ1 = makeEnToZhQuestion(
    previewWord1,
    'preview_next',
    '② 预习下一单元',
    '1',
    safeNextWords,
    previewTag
  );

  const previewWord2 = pickUnused(rankedPreviewWords, safeNextWords);
  const previewQ2 = makeZhToEnQuestion(
    previewWord2,
    'preview_next',
    '② 预习下一单元',
    '2',
    safeNextWords,
    previewTag,
    false
  );

  // ==================== STEP 3: ③ 总结复盘 (2 questions: grammar + contextual vocab) ====================
  const currentGrammarPool = GRAMMAR_QUESTIONS.filter(
    (g) => g.sector === currentSector && !usedGrammarIds.has(g.id)
  );
  const nextGrammarPool = GRAMMAR_QUESTIONS.filter(
    (g) => g.sector === nextSector && !usedGrammarIds.has(g.id)
  );
  const grammarCandidates =
    currentGrammarPool.length > 0
      ? currentGrammarPool
      : nextGrammarPool.length > 0
        ? nextGrammarPool
        : GRAMMAR_QUESTIONS;
  const chosenGrammar = shuffle(grammarCandidates)[0];
  usedGrammarIds.add(chosenGrammar.id);

  const summaryQ1 = makeGrammarStudyQuestion(
    chosenGrammar,
    'summary',
    '③ 总结复盘',
    '1',
    `单元核心语法复盘（${chosenGrammar.sector}）`
  );

  const summaryWordPool = [...rankedReviewWords, ...rankedPreviewWords];
  const summaryWord = pickUnused(summaryWordPool, [...safeCurrentWords, ...safeNextWords]);
  const summaryPoolForDistractors =
    summaryWord.sector === nextSector ? safeNextWords : safeCurrentWords;
  const summarySubTag = gadgetSpec
    ? `终局总结 · 补给「${gadgetSpec.name}」`
    : `终局总结 · ${summaryWord.sector} 语境实战`;

  const summaryQ2 = makeZhToEnQuestion(
    summaryWord,
    'summary',
    '③ 总结复盘',
    '2',
    summaryPoolForDistractors,
    summarySubTag,
    true
  );

  return [reviewQ1, reviewQ2, previewQ1, previewQ2, summaryQ1, summaryQ2];
}

export function computeCombatFuelStatus(
  eco: TacticalEcosystemSave,
  state: PlayerState
): CombatFuelStatus {
  const sortiesUsed = Math.max(0, Math.floor(eco.sortiesSinceLastStudy || 0));
  const totalAnswered = Object.values(state.dimensionStats || {}).reduce(
    (sum, stat) => sum + Math.max(0, stat?.total || 0),
    0
  );
  const studyEffort = Math.max(0, Math.floor(eco.studyCyclesCompleted || 0)) * 6 + totalAnswered;
  const combatEffort = Math.max(sortiesUsed, (state.missionHistory || []).length) * 6;

  const studyRatioPct =
    studyEffort === 0 && combatEffort === 0
      ? 100
      : Math.max(0, Math.min(100, Math.round((studyEffort / (studyEffort + combatEffort)) * 100)));

  if (sortiesUsed >= MAX_FREE_SORTIES) {
    return {
      level: 'refuel_needed',
      sortiesUsed,
      maxFreeSorties: MAX_FREE_SORTIES,
      studyRatioPct,
      bannerText: `空投补给就绪 · 完成 6 道战前情报（约 90 秒），立即回满战备燃料并补给战术道具（+2 手雷/扫描箭）！`,
    };
  }

  if (sortiesUsed === MAX_FREE_SORTIES - 1) {
    return {
      level: 'warning',
      sortiesUsed,
      maxFreeSorties: MAX_FREE_SORTIES,
      studyRatioPct,
      bannerText: `空投补给窗口开启（已出击 ${sortiesUsed}/${MAX_FREE_SORTIES} 场）· 完成 6 道战前情报（约 90 秒），满载战术道具与满格燃料出击！`,
    };
  }

  return {
    level: 'full',
    sortiesUsed,
    maxFreeSorties: MAX_FREE_SORTIES,
    studyRatioPct,
    bannerText:
      sortiesUsed === 0
        ? `战备燃料满格（0/${MAX_FREE_SORTIES}）· 随时可空降作战；破解 6 道战前情报（约 90 秒）还可解锁/补给战术道具。`
        : `战备燃料充足（已出击 ${sortiesUsed}/${MAX_FREE_SORTIES} 场）· 学战节奏良好，随时可领 6 题战前补给扩充战术道具。`,
  };
}

export function evaluateParentDropProgress(
  drop: ParentRewardDrop,
  eco: TacticalEcosystemSave,
  state: PlayerState
): { current: number; target: number; unlocked: boolean; pct: number } {
  const target = Math.max(1, Math.round(drop.conditionTarget || 1));
  const stats = getPlayerProgressionStats(state);
  let current = 0;

  switch (drop.conditionKind) {
    case 'words_mastered':
      current = stats.wordsMastered;
      break;
    case 'stages_cleared':
      current = stats.totalStagesCleared;
      break;
    case 'study_cycles':
      current = Math.max(0, Math.floor(eco.studyCyclesCompleted || 0));
      break;
    case 'accuracy_pct': {
      const dims = Object.values(state.dimensionStats || {});
      const total = dims.reduce((sum, d) => sum + Math.max(0, d?.total || 0), 0);
      const correct = dims.reduce((sum, d) => sum + Math.max(0, d?.correct || 0), 0);
      // Require at least 6 answered questions before reaching full percentage so 1 lucky answer cannot spoof 100%
      current = total > 0 ? Math.round((correct / Math.max(6, total)) * 100) : 0;
      break;
    }
  }

  const unlocked = current >= target;
  const pct = Math.max(0, Math.min(100, Math.round((current / target) * 100)));

  return {
    current,
    target,
    unlocked,
    pct,
  };
}
