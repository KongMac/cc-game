import { CLOZE_PASSAGES } from './cloze';
import { GRAMMAR_QUESTIONS } from './grammar';
import {
  HAIDIAN_LISTENING_MISSIONS,
  PASSAGE_GRAMMAR_MISSIONS,
  type ListeningNoteBlank,
  type PassageGrammarBlank,
} from './haidianExam';
import {
  DEFAULT_CURRICULUM_SETTINGS,
  getActiveGrammarForCurriculum,
  getActiveVocabForCurriculum,
  type CurriculumSettings,
} from './k12Curriculum';
import {
  filterSignalCatcherDrills,
  SIGNAL_CATCHER_DRILLS,
  SIGNAL_CATCHER_TRAP_META,
  type SignalCatcherDrill,
} from './listeningSignalCatcher';
import { READING_PASSAGES } from './reading';
import { SECTOR_MAP } from './sectors';
import { VOCAB_LIST } from './vocab';
import {
  resolveGradeBand,
  resolveModuleIdForUnit,
  synthesizeIsomorphicGrammarTwin,
  synthesizeParametricGrammarBatch,
  synthesizeParametricGrammarQuestion,
  synthesizeSentenceBuildTask,
  synthesizeSentenceSurgeryTask,
  type GradeBand,
  type GrammarFormatMode,
  type ParametricGrammarItem,
  type ParametricSentenceBuildItem,
  type ParametricSentenceSurgeryItem,
} from '../engine/parametricGrammarEngine';
import type {
  PlayerState,
  SectorId,
  SkillDimension,
  StageIndex,
  VocabModality,
  VocabWord,
  WeaponSkinId,
} from '../types/game';
import {
  buildIsomorphicVocabRetest,
  buildTransferVocabQuestion,
  pickSmartVocabDistractors,
  recordDynamicMutationServed,
  shuffleOptionsBalanced,
} from '../utils/antiMemorizeEngine';
import type { DialogueTurn } from '../utils/sound';
import { getActiveAccountId } from '../utils/storage';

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

export type CrateSupplyType = 'medkit' | 'ammo' | 'gear' | 'shield_breaker' | 'mythic_vault';

export const CRATE_SUPPLY_META: Record<
  CrateSupplyType,
  {
    name: string;
    lockLabel: string;
    effectTag: string;
    colorHex: number;
    cssColor: string;
    tagClass: string;
    rewardCoins: number;
  }
> = {
  medkit: {
    name: '急救医疗箱',
    lockLabel: '破解供氧锁',
    effectTag: '+50 生命 · +50 护甲 · +10 弹药',
    colorHex: 0x2dd48a,
    cssColor: '#2dd48a',
    tagClass: 'tag-emerald',
    rewardCoins: 260,
  },
  ammo: {
    name: '穿甲弹药箱',
    lockLabel: '破解弹药锁',
    effectTag: '+28 弹药 · +55% 穿甲过载 18s · +25 护甲',
    colorHex: 0x38bdf8,
    cssColor: '#38bdf8',
    tagClass: 'tag-cyan',
    rewardCoins: 340,
  },
  gear: {
    name: '军械补给箱',
    lockLabel: '破解密文锁',
    effectTag: '+18 弹药 · 本局火力 +15% · +25 护甲',
    colorHex: 0xa855f7,
    cssColor: '#c084fc',
    tagClass: 'tag-purple',
    rewardCoins: 450,
  },
  shield_breaker: {
    name: '破盾核心箱',
    lockLabel: '破解干扰锁',
    effectTag: '炸毁 Boss 1层护盾 · 虚弱 8s · +16 弹药',
    colorHex: 0xf59e0b,
    cssColor: '#fbbf24',
    tagClass: 'tag-amber',
    rewardCoins: 560,
  },
  mythic_vault: {
    name: '绝密大红箱',
    lockLabel: '破解主库保险',
    effectTag: '满血满甲满弹 · 火力 +15% · 强力破盾',
    colorHex: 0xf43f5e,
    cssColor: '#fb7185',
    tagClass: 'tag-crimson',
    rewardCoins: 980,
  },
};

export type TaskKind =
  | 'vocab_audio'
  | 'vocab_silent'
  | 'spell'
  | 'grammar'
  | 'cloze'
  | 'reading'
  | 'listening';

export type CrateInteractiveType =
  | 'choice'
  | 'sentence_build'
  | 'sentence_surgery'
  | 'signal_catcher';

export interface UnifiedTacticalTask {
  id: string;
  kind: TaskKind;
  dimension: SkillDimension;
  vocabId?: string;
  /** Pure tactical lock label — NEVER reveals textbook terms like "看中文选英文" */
  codename: string;
  prompt: string;
  subPrompt?: string;
  passageExcerpt?: string;
  audioText?: string;
  dialogueTurns?: DialogueTurn[];
  ipa?: string;
  options?: string[];
  answerIndex?: number;
  spellTarget?: string;
  acceptedAnswers?: string[];
  hint?: string;
  explanation: string;
  /** Strict anti-spoiler rule: zh->en and spell are strictly silent before answering! */
  silentBeforeAnswer: boolean;
  /** v18 Anti-Memorize & Cross-Modal Transfer Metadata */
  modality?: VocabModality;
  blindAudio?: boolean;
  moduleId?: string;
  ruleId?: string;
  lexicalKey?: string;
  formatMode?: GrammarFormatMode;
  fingerprint?: string;
  isIsomorphicRetest?: boolean;
  /** v21 All-Subject Zero-Typing Interactive Crate Fields (100% optional & backward-compatible) */
  crateInteractiveType?: CrateInteractiveType;
  sentenceBuild?: ParametricSentenceBuildItem;
  sentenceSurgery?: ParametricSentenceSurgeryItem;
  signalDrillId?: string;
  signalDrill?: SignalCatcherDrill;
}

export interface CampaignStageDef {
  key: string; // e.g. "U1-S1"
  sector: SectorId;
  stage: StageIndex;
  shortTitle: string;
  title: string;
  /** Focused single knowledge scope (only S5 Boss combines all unit skills!) */
  knowledgeFocus: string;
  crateCount: number;
  /** Minimum supply crates required alongside Boss defeat before extraction unlocks */
  minCratesToExtract: number;
  enemyCount: number;
  eliteCount: number;
  /** Mid-stage flanker reinforcement wave spawned once Boss shield breaks or halfway through crates */
  reinforcementCount: number;
  /** Incoming enemy damage multiplier across Stages 1-5 */
  enemyDamageScale: number;
  bossName: string;
  bossHp: number;
  bossShieldLayers: number;
  rewardSkinId: WeaponSkinId;
  rewardWeaponLevel: number;
  rewardTitle: string;
  reviewPrevStage: StageIndex | null;
}

export function getStageKey(sector: SectorId, stage: StageIndex): string {
  return `${sector}-S${stage}`;
}

export function getUnitStages(sector: SectorId): CampaignStageDef[] {
  const sec = SECTOR_MAP[sector];
  const unitWords = VOCAB_LIST.filter((w) => w.sector === sector);
  const half = Math.ceil(unitWords.length / 2);

  return [
    {
      key: getStageKey(sector, 1),
      sector,
      stage: 1,
      shortTitle: '1·先遣',
      title: '第 1 关 · 先遣侦察',
      knowledgeFocus: `主攻：前哨词弹阵列 (${half} 组声纹与密文识别)`,
      crateCount: 8,
      minCratesToExtract: 4,
      enemyCount: 6,
      eliteCount: 2,
      reinforcementCount: 2,
      enemyDamageScale: 1.0,
      bossName: `${sec.unitLabel} · 先遣队长`,
      bossHp: 1400,
      bossShieldLayers: 2,
      rewardSkinId: 'silver',
      rewardWeaponLevel: 2,
      rewardTitle: '银色 · 极地精钢皮肤 / 武器 Lv.2',
      reviewPrevStage: null,
    },
    {
      key: getStageKey(sector, 2),
      sector,
      stage: 2,
      shortTitle: '2·纵深',
      title: '第 2 关 · 纵深推进',
      knowledgeFocus: `主攻：纵深词弹阵列 (${Math.max(1, unitWords.length - half)} 组) + 密钥甄别`,
      crateCount: 8,
      minCratesToExtract: 5,
      enemyCount: 7,
      eliteCount: 2,
      reinforcementCount: 2,
      enemyDamageScale: 1.12,
      bossName: `${sec.unitLabel} · 重装攻坚官`,
      bossHp: 1900,
      bossShieldLayers: 3,
      rewardSkinId: 'silver',
      rewardWeaponLevel: 3,
      rewardTitle: '武器进阶 Lv.3 + 银色精钢认证',
      reviewPrevStage: 1,
    },
    {
      key: getStageKey(sector, 3),
      sector,
      stage: 3,
      shortTitle: '3·防线',
      title: '第 3 关 · 战术构装防线',
      knowledgeFocus: `主攻核心构装：${sec.grammarTopic}`,
      crateCount: 9,
      minCratesToExtract: 6,
      enemyCount: 8,
      eliteCount: 3,
      reinforcementCount: 3,
      enemyDamageScale: 1.24,
      bossName: `${sec.unitLabel} · 电磁机甲官`,
      bossHp: 2500,
      bossShieldLayers: 3,
      rewardSkinId: 'purple',
      rewardWeaponLevel: 3,
      rewardTitle: '紫色 · 暗影电磁史诗皮肤',
      reviewPrevStage: 2,
    },
    {
      key: getStageKey(sector, 4),
      sector,
      stage: 4,
      shortTitle: '4·情报',
      title: '第 4 关 · 无线电情报拦截',
      knowledgeFocus: `主攻：本战区声呐侦听 + 密文补全 + 情报解译`,
      crateCount: 9,
      minCratesToExtract: 6,
      enemyCount: 8,
      eliteCount: 3,
      reinforcementCount: 3,
      enemyDamageScale: 1.36,
      bossName: `${sec.unitLabel} · 苍鹰通讯官`,
      bossHp: 3100,
      bossShieldLayers: 3,
      rewardSkinId: 'gold',
      rewardWeaponLevel: 4,
      rewardTitle: '金色 · 皇家暗金传说皮肤 / 武器 Lv.4',
      reviewPrevStage: 3,
    },
    {
      key: getStageKey(sector, 5),
      sector,
      stage: 5,
      shortTitle: '5·BOSS',
      title: '第 5 关 · 战区总 BOSS 决战',
      knowledgeFocus: `终极决战：词弹 + 密钥甄别 + 构装 + 声呐 + 情报全维破盾！`,
      crateCount: 10,
      minCratesToExtract: 7,
      enemyCount: 9,
      eliteCount: 4,
      reinforcementCount: 4,
      enemyDamageScale: 1.5,
      bossName: `${sec.unitLabel} · 终极霸主机甲`,
      bossHp: 4200,
      bossShieldLayers: 4,
      rewardSkinId: 'red',
      rewardWeaponLevel: 5,
      rewardTitle: '红色 · 龙焰绝密大红皮肤 / 武器 Lv.5',
      reviewPrevStage: 4,
    },
  ];
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const SPELLING_VARIANT_GROUPS: string[][] = [
  ['color', 'colour'],
  ['favorite', 'favourite'],
  ['neighbor', 'neighbour'],
  ['humor', 'humour'],
  ['honor', 'honour'],
  ['flavor', 'flavour'],
  ['behavior', 'behaviour'],
  ['meter', 'metre'],
  ['center', 'centre'],
  ['theater', 'theatre'],
  ['kilometer', 'kilometre'],
  ['centimeter', 'centimetre'],
  ['practice', 'practise'],
  ['license', 'licence'],
  ['program', 'programme'],
  ['dialog', 'dialogue'],
  ['catalog', 'catalogue'],
  ['yogurt', 'yoghurt'],
  ['traveling', 'travelling'],
  ['traveled', 'travelled'],
  ['traveler', 'traveller'],
  ['canceling', 'cancelling'],
  ['canceled', 'cancelled'],
  ['gray', 'grey'],
  ['organize', 'organise'],
  ['realize', 'realise'],
  ['recognize', 'recognise'],
  ['apologize', 'apologise'],
  ['math', 'maths'],
  ['mom', 'mum'],
  ['check', 'cheque'],
  ['tire', 'tyre'],
];

const SPELLING_VARIANT_MAP: Map<string, Set<string>> = (() => {
  const map = new Map<string, Set<string>>();
  for (const group of SPELLING_VARIANT_GROUPS) {
    const set = new Set(group);
    for (const w of group) {
      map.set(w, set);
    }
  }
  return map;
})();

const VOWEL_SWAPS: Record<string, string[]> = {
  a: ['e', 'o', 'u'],
  e: ['a', 'i', 'o'],
  i: ['e', 'a', 'o'],
  o: ['u', 'a', 'e'],
  u: ['o', 'a', 'e'],
};

const DOUBLABLE_CONSONANTS = new Set('bcdfglmnprstz'.split(''));
const VOWEL_SET = new Set(['a', 'e', 'i', 'o', 'u']);

function applyWordCasing(mutatedLower: string, original: string): string {
  if (!mutatedLower) return mutatedLower;
  if (original === original.toUpperCase() && original !== original.toLowerCase()) {
    return mutatedLower.toUpperCase();
  }
  if (original[0] === original[0].toUpperCase() && original[0] !== original[0].toLowerCase()) {
    return mutatedLower[0].toUpperCase() + mutatedLower.slice(1);
  }
  return mutatedLower;
}

function isCleanSpellingCandidate(candidateLower: string, originalLower: string): boolean {
  if (!candidateLower || candidateLower === originalLower) return false;
  if (/(.)\1\1/.test(candidateLower)) return false;
  const equiv = SPELLING_VARIANT_MAP.get(originalLower);
  if (equiv?.has(candidateLower)) return false;
  return true;
}

function generateNearMissSubwords(subLower: string): {
  suffix: string[];
  doubleDrop: string[];
  transpose: string[];
  vowel: string[];
} {
  const suffix: string[] = [];
  const doubleDrop: string[] = [];
  const transpose: string[] = [];
  const vowel: string[] = [];
  const n = subLower.length;

  const pushIfValid = (bucket: string[], cand: string) => {
    if (isCleanSpellingCandidate(cand, subLower) && !bucket.includes(cand)) {
      bucket.push(cand);
    }
  };

  // 1. Common suffix & letter-cluster confusions
  const suffixRules: [string, string[], number][] = [
    ['tion', ['sion', 'tian', 'toin'], 5],
    ['sion', ['tion', 'cion', 'soin'], 5],
    ['able', ['ible', 'abel'], 5],
    ['ible', ['able', 'ibel'], 5],
    ['ance', ['ence'], 5],
    ['ence', ['ance'], 5],
    ['ment', ['mant', 'mint'], 5],
    ['ness', ['nes', 'nass'], 5],
    ['ful', ['full', 'fel'], 4],
    ['ous', ['eus', 'us'], 4],
    ['ant', ['ent'], 4],
    ['ent', ['ant'], 4],
    ['ian', ['ion', 'ean'], 4],
    ['er', ['or', 'ar'], 4],
    ['or', ['er', 'ar'], 4],
    ['ar', ['er', 'or'], 4],
    ['al', ['el', 'le'], 4],
    ['el', ['al', 'le'], 4],
    ['le', ['el', 'al'], 4],
    ['lly', ['ly', 'ley'], 4],
    ['ly', ['y', 'ley', 'lly'], 4],
    ['ck', ['k', 'c'], 3],
    ['ce', ['se'], 4],
    ['se', ['ce'], 4],
    ['ey', ['y', 'ay'], 4],
  ];
  for (const [end, replacements, minLen] of suffixRules) {
    if (n >= minLen && subLower.endsWith(end)) {
      const stem = subLower.slice(0, n - end.length);
      for (const rep of replacements) {
        pushIfValid(suffix, stem + rep);
      }
    }
  }
  if (n >= 3 && subLower.endsWith('y') && !VOWEL_SET.has(subLower[n - 2])) {
    const stem = subLower.slice(0, n - 1);
    pushIfValid(suffix, stem + 'ey');
    pushIfValid(suffix, stem + 'i');
  }
  if (n >= 4 && subLower.endsWith('k') && !subLower.endsWith('ck') && VOWEL_SET.has(subLower[n - 2]) && (n < 3 || !VOWEL_SET.has(subLower[n - 3]))) {
    pushIfValid(suffix, subLower.slice(0, n - 1) + 'ck');
  }

  const clusterRules: [string, string[]][] = [
    ['ie', ['ei']],
    ['ei', ['ie']],
    ['ea', ['ee', 'ae']],
    ['ee', ['ea', 'e']],
    ['ou', ['ow', 'uo']],
    ['ow', ['ou', 'aw']],
    ['ph', ['f']],
    ['ck', ['k', 'c']],
    ['gh', ['g', 'hg']],
  ];
  for (const [pat, replacements] of clusterRules) {
    const idx = subLower.indexOf(pat);
    if (idx >= 0 && (idx > 0 || pat === 'ph')) {
      for (const rep of replacements) {
        pushIfValid(suffix, subLower.slice(0, idx) + rep + subLower.slice(idx + pat.length));
      }
    }
  }

  // 2. Dropping a double consonant or doubling an internal single consonant
  if (n >= 4) {
    for (let i = 0; i < n - 1; i++) {
      const c = subLower[i];
      if (c === subLower[i + 1] && !VOWEL_SET.has(c)) {
        pushIfValid(doubleDrop, subLower.slice(0, i) + subLower.slice(i + 1));
      }
    }
    // Prefer doubling a single consonant flanked by vowels (e.g. palace -> pallace, habit -> habbit)
    for (let i = 1; i <= n - 2; i++) {
      const c = subLower[i];
      if (
        DOUBLABLE_CONSONANTS.has(c) &&
        VOWEL_SET.has(subLower[i - 1]) &&
        VOWEL_SET.has(subLower[i + 1]) &&
        subLower[i - 1] !== c &&
        subLower[i + 1] !== c
      ) {
        pushIfValid(doubleDrop, subLower.slice(0, i) + c + subLower.slice(i));
      }
    }
    if (doubleDrop.length === 0) {
      for (let i = 1; i <= n - 2; i++) {
        const c = subLower[i];
        if (
          DOUBLABLE_CONSONANTS.has(c) &&
          VOWEL_SET.has(subLower[i - 1]) &&
          subLower[i - 1] !== c &&
          subLower[i + 1] !== c
        ) {
          pushIfValid(doubleDrop, subLower.slice(0, i) + c + subLower.slice(i));
        }
      }
    }
  }

  // 3. Transposing 2 adjacent middle letters (prioritize swaps involving a vowel)
  if (n >= 4) {
    const vowelInvolved: string[] = [];
    const consonantOnly: string[] = [];
    for (let i = 1; i <= n - 3; i++) {
      if (subLower[i] === subLower[i + 1]) continue;
      const swapped = subLower.slice(0, i) + subLower[i + 1] + subLower[i] + subLower.slice(i + 2);
      if (VOWEL_SET.has(subLower[i]) || VOWEL_SET.has(subLower[i + 1])) {
        vowelInvolved.push(swapped);
      } else {
        consonantOnly.push(swapped);
      }
    }
    // Also allow swapping the last two letters when one is a vowel (e.g. quiet -> quite, angle -> angel)
    if (
      subLower[n - 2] !== subLower[n - 1] &&
      (VOWEL_SET.has(subLower[n - 2]) || VOWEL_SET.has(subLower[n - 1]))
    ) {
      vowelInvolved.push(subLower.slice(0, n - 2) + subLower[n - 1] + subLower[n - 2]);
    }
    for (const cand of [...vowelInvolved, ...consonantOnly]) {
      pushIfValid(transpose, cand);
    }
  } else if (n === 2 && subLower[0] !== subLower[1]) {
    pushIfValid(transpose, subLower[1] + subLower[0]);
  }

  // 4. Swapping a vowel (a/e/i/o/u), prioritizing internal vowels first
  const hasTripleVowel = /[aeiou]{3}/.test(subLower);
  const tryVowelAt = (i: number) => {
    const ch = subLower[i];
    const swaps = VOWEL_SWAPS[ch];
    if (!swaps) return;
    for (const rep of swaps) {
      const cand = subLower.slice(0, i) + rep + subLower.slice(i + 1);
      if (/(aa|ii|uu)/.test(cand)) continue;
      if (!hasTripleVowel && /[aeiou]{3}/.test(cand)) continue;
      pushIfValid(vowel, cand);
    }
  };
  for (let i = 1; i <= n - 2; i++) {
    tryVowelAt(i);
  }
  if (vowel.length < 3 && n >= 2) {
    tryVowelAt(n - 1);
    if (vowel.length < 3) tryVowelAt(0);
  }

  return { suffix, doubleDrop, transpose, vowel };
}

/**
 * Generates 4 distinct English spelling choices (the exact word + 3 smart near-miss distractors).
 * Preserves spaces/hyphens cleanly for multi-word phrases and falls back to visually similar
 * vocabulary words when a very short word yields fewer than 3 unique near-miss mutations.
 */
export function buildSpellingChoiceOptions(
  word: string,
  pool?: VocabWord[]
): { options: string[]; answerIndex: number } {
  const exact = word;
  const exactLower = exact.trim().toLowerCase();
  const seen = new Set<string>([exactLower]);
  const wholeEquiv = SPELLING_VARIANT_MAP.get(exactLower);
  if (wholeEquiv) {
    for (const eq of wholeEquiv) seen.add(eq);
  }

  const tokens = exact.split(/([\s-]+)/);
  let targetTokenIdx = -1;
  let bestLen = 0;
  for (let i = 0; i < tokens.length; i++) {
    if (/^[a-zA-Z]+$/.test(tokens[i]) && tokens[i].length >= bestLen) {
      bestLen = tokens[i].length;
      targetTokenIdx = i;
    }
  }

  const distractors: string[] = [];
  const addDistractor = (cand: string): boolean => {
    const key = cand.trim().toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    distractors.push(cand);
    return true;
  };

  if (targetTokenIdx >= 0) {
    const targetSub = tokens[targetTokenIdx];
    const subLower = targetSub.toLowerCase();
    const buckets = generateNearMissSubwords(subLower);
    const rebuild = (mutLower: string) =>
      tokens
        .map((tok, idx) => (idx === targetTokenIdx ? applyWordCasing(mutLower, tok) : tok))
        .join('');

    const orderedBuckets = [
      shuffle(buckets.suffix),
      shuffle(buckets.doubleDrop),
      shuffle(buckets.transpose),
      shuffle(buckets.vowel),
    ];

    // Round-robin across mutation strategies for diverse, exam-authentic near-miss distractors
    let progressed = true;
    while (distractors.length < 3 && progressed) {
      progressed = false;
      for (const bucket of orderedBuckets) {
        if (distractors.length >= 3) break;
        while (bucket.length > 0) {
          const mut = bucket.shift()!;
          if (addDistractor(rebuild(mut))) {
            progressed = true;
            break;
          }
        }
      }
    }
  }

  // Fallback for very short or edge-case words: pick visually similar words from pool || VOCAB_LIST
  if (distractors.length < 3) {
    const searchPools: VocabWord[][] = pool && pool.length > 0 ? [pool, VOCAB_LIST] : [VOCAB_LIST];
    const targetChars = new Set(exactLower.replace(/[^a-z]/g, '').split(''));
    const targetHasSep = /[\s-]/.test(exact);

    for (const srcPool of searchPools) {
      if (distractors.length >= 3) break;
      const scored = srcPool
        .filter((w) => !seen.has(w.word.trim().toLowerCase()))
        .map((w) => {
          const candLower = w.word.trim().toLowerCase();
          let score = 0;
          if (candLower[0] === exactLower[0]) score += 12;
          const lenDiff = Math.abs(candLower.length - exactLower.length);
          if (lenDiff === 0) score += 8;
          else if (lenDiff === 1) score += 5;
          else if (lenDiff === 2) score += 2;
          if (candLower[candLower.length - 1] === exactLower[exactLower.length - 1]) score += 4;
          if (/[\s-]/.test(w.word) === targetHasSep) score += 4;
          let overlap = 0;
          for (const ch of new Set(candLower.replace(/[^a-z]/g, '').split(''))) {
            if (targetChars.has(ch)) overlap++;
          }
          score += Math.min(4, overlap);
          return { word: w.word, score };
        })
        .sort((a, b) => b.score - a.score);

      const topSlice = shuffle(scored.slice(0, Math.min(10, scored.length)));
      for (const item of [...topSlice, ...scored.slice(10)]) {
        if (distractors.length >= 3) break;
        addDistractor(item.word);
      }
    }
  }

  const sh = shuffleOptionsBalanced([exact, ...distractors.slice(0, 3)], 0, `spell:${exactLower}`);
  return { options: sh.options, answerIndex: sh.answerIndex };
}

const PASSAGE_GRAMMAR_TRAP_SETS: Record<string, string[]> = {
  'go::went': ['go', 'went', 'goes', 'going'],
  'wonder::wonderful': ['wonder', 'wonderful', 'wonderfully', 'wondering'],
  'look::looked': ['look', 'looks', 'looked', 'looking'],
  '::an': ['a', 'an', 'the', 'one'],
  'something::anything': ['something', 'anything', 'nothing', 'everything'],
  '::for': ['for', 'to', 'with', 'at'],
  'large::largest': ['large', 'larger', 'largest', 'most large'],
  'fast::faster': ['fast', 'faster', 'fastest', 'more fast'],
  '::as': ['as', 'so', 'than', 'like'],
  'help::helping': ['help', 'helps', 'helped', 'helping'],
  'little::less': ['little', 'less', 'least', 'fewer'],
  'good::best': ['good', 'better', 'best', 'well'],
  'be::be': ['be', 'have', 'is', 'are'],
  'few::fewer': ['few', 'fewer', 'fewest', 'less'],
  'i::myself': ['I', 'me', 'my', 'myself'],
  'stick::stick': ['stick', 'will stick', 'stuck', 'sticking'],
  '::if': ['If', 'Unless', 'Because', 'Although'],
  'see::seeing': ['see', 'saw', 'to see', 'seeing'],
};

const FUNCTION_WORD_GROUPS: string[][] = [
  ['a', 'an', 'the', 'one'],
  ['in', 'on', 'at', 'for', 'to', 'with', 'by', 'from', 'of', 'about'],
  ['if', 'unless', 'because', 'although', 'but', 'and', 'so', 'while', 'when', 'until'],
  ['as', 'so', 'than', 'like'],
  ['something', 'anything', 'nothing', 'everything'],
  ['someone', 'anyone', 'no one', 'everyone'],
  ['some', 'any', 'no', 'every'],
  ['I', 'me', 'my', 'myself'],
  ['he', 'him', 'his', 'himself'],
  ['she', 'her', 'hers', 'herself'],
  ['we', 'us', 'our', 'ourselves'],
  ['they', 'them', 'their', 'themselves'],
  ['it', 'its', 'itself', 'that'],
  ['many', 'much', 'more', 'most'],
  ['few', 'fewer', 'fewest', 'less'],
  ['little', 'less', 'least', 'fewer'],
  ['be', 'have', 'is', 'are', 'was', 'were', 'been'],
  ['do', 'does', 'did', 'done'],
  ['will', 'would', 'can', 'could', 'should', 'must'],
];

function matchBlankCapitalization(candidate: string, reference: string): string {
  if (!candidate) return candidate;
  if (candidate === 'I') return 'I';
  const refIsCap = reference.length > 0 && reference[0] === reference[0].toUpperCase() && reference[0] !== reference[0].toLowerCase();
  if (refIsCap) {
    return candidate[0].toUpperCase() + candidate.slice(1);
  }
  return candidate[0].toLowerCase() + candidate.slice(1);
}

function buildMorphologicalDistractors(baseWord: string, displayAnswer: string): string[] {
  const b = baseWord.trim();
  const bLow = b.toLowerCase();
  const ansLow = displayAnswer.trim().toLowerCase();
  const endsConsY = /[^aeiou]y$/.test(bLow);
  const endsSilentE = bLow.endsWith('e') && !bLow.endsWith('ee') && bLow.length >= 3;
  const endsSibilant = /(s|sh|ch|x|z|o)$/.test(bLow);

  const plural3rd = endsConsY ? bLow.slice(0, -1) + 'ies' : endsSibilant ? bLow + 'es' : bLow + 's';
  const pastReg = endsConsY ? bLow.slice(0, -1) + 'ied' : endsSilentE ? bLow + 'd' : bLow + 'ed';
  const ingForm = endsSilentE ? bLow.slice(0, -1) + 'ing' : bLow + 'ing';
  const compForm = endsConsY ? bLow.slice(0, -1) + 'ier' : endsSilentE ? bLow + 'r' : bLow + 'er';
  const supForm = endsConsY ? bLow.slice(0, -1) + 'iest' : endsSilentE ? bLow + 'st' : bLow + 'est';
  const advForm = endsConsY ? bLow.slice(0, -1) + 'ily' : bLow + 'ly';
  const adjFul = bLow + 'ful';

  if (ansLow.endsWith('est') || ansLow.endsWith('er') || ansLow.startsWith('more ') || ansLow.startsWith('most ')) {
    return [bLow, compForm, supForm, `more ${bLow}`, `most ${bLow}`, advForm];
  }
  if (ansLow.endsWith('ful') || ansLow.endsWith('ly')) {
    return [bLow, adjFul, advForm, `${bLow}fully`, ingForm, pastReg];
  }
  return [bLow, plural3rd, pastReg, ingForm, `to ${bLow}`, `will ${bLow}`];
}

/**
 * Generates exam-authentic 4-option multiple-choice sets for Passage Grammar blanks,
 * using hand-tuned Beijing Haidian Grade 8 trap sets for all 18 existing blanks plus
 * a clean morphological / function-word fallback for future blanks.
 */
export function buildGrammarBlankChoiceOptions(
  bl: PassageGrammarBlank
): { options: string[]; answerIndex: number } {
  const answer = bl.displayAnswer;
  const answerLower = answer.trim().toLowerCase();
  const baseLower = (bl.baseWord || '').trim().toLowerCase();
  const acceptedSet = new Set<string>([
    answerLower,
    ...(bl.acceptedAnswers || []).map((a) => a.trim().toLowerCase()),
  ]);

  const distractors: string[] = [];
  const seen = new Set<string>([answerLower]);
  const addDistractor = (cand: string) => {
    const clean = cand.trim();
    const key = clean.toLowerCase();
    if (!clean || acceptedSet.has(key) || seen.has(key)) return;
    seen.add(key);
    distractors.push(clean);
  };

  // 1. Hand-tuned Haidian trap set lookup
  const exactTrap =
    PASSAGE_GRAMMAR_TRAP_SETS[`${baseLower}::${answerLower}`] ||
    (!baseLower ? PASSAGE_GRAMMAR_TRAP_SETS[`::${answerLower}`] : undefined);
  if (exactTrap) {
    const presetAnswer = exactTrap.find((opt) => opt.toLowerCase() === answerLower);
    const sameCase = presetAnswer === answer;
    for (const opt of exactTrap) {
      if (distractors.length >= 3) break;
      addDistractor(sameCase ? opt : matchBlankCapitalization(opt, answer));
    }
  }

  // 2. General morphological / function-word fallback
  if (distractors.length < 3) {
    for (const group of FUNCTION_WORD_GROUPS) {
      if (
        group.some((w) => w.toLowerCase() === answerLower) ||
        (baseLower && group.some((w) => w.toLowerCase() === baseLower))
      ) {
        for (const item of group) {
          if (distractors.length >= 3) break;
          addDistractor(matchBlankCapitalization(item, answer));
        }
      }
    }
  }

  if (distractors.length < 3 && bl.baseWord) {
    const morphs = buildMorphologicalDistractors(bl.baseWord, answer);
    for (const m of morphs) {
      if (distractors.length >= 3) break;
      addDistractor(matchBlankCapitalization(m, answer));
    }
  }

  if (distractors.length < 3) {
    for (const fallback of ['the', 'to', 'in', 'for', 'with', 'and']) {
      if (distractors.length >= 3) break;
      addDistractor(matchBlankCapitalization(fallback, answer));
    }
  }

  const sh = shuffleOptionsBalanced([answer, ...distractors.slice(0, 3)], 0, `pg:${baseLower}:${answerLower}`);
  return { options: sh.options, answerIndex: sh.answerIndex };
}

const LISTENING_NOTE_DISTRACTORS_BY_ID: Record<string, string[]> = {
  // G7: School Library Notice
  'lst-g7-n1': ['Monday', 'Thursday', 'Saturday'],
  'lst-g7-n2': ['first', 'second', 'fourth'],
  'lst-g7-n3': ['three', 'four', 'seven'],
  'lst-g7-n4': ['quite', 'clean', 'safe'],

  // U1: Summer Camp Packing Guide
  'lst-u1-n1': ['six', 'eight', 'nine'],
  'lst-u1-n2': ['sweater', 'scarf', 'coat'],
  'lst-u1-n3': ['river', 'stream', 'pond'],
  'lst-u1-n4': ['camera', 'diary', 'album'],

  // U2: Community Clean-Up Day
  'lst-u2-n1': ['north', 'east', 'west'],
  'lst-u2-n2': ['trees', 'vegetables', 'herbs'],
  'lst-u2-n3': ['plastic', 'glass', 'metal'],
  'lst-u2-n4': ['blue', 'yellow', 'white'],

  // U3: School Friendship Club Speech
  'lst-u3-n1': ['quieter', 'funnier', 'calmer'],
  'lst-u3-n2': ['excited', 'tired', 'bored'],
  'lst-u3-n3': ['quietly', 'politely', 'calmly'],
  'lst-u3-n4': ['smarter', 'braver', 'closer'],

  // U4: Bamboo Forest Eco-Guide
  'lst-u4-n1': ['centimeter', 'foot', 'kilometer'],
  'lst-u4-n2': ['bears', 'turtles', 'monkeys'],
  'lst-u4-n3': ['tall', 'warm', 'bright'],
  'lst-u4-n4': ['safe', 'cool', 'dry'],

  // U5: Healthy Breakfast Steps
  'lst-u5-n1': ['three', 'ten', 'fifteen'],
  'lst-u5-n2': ['white', 'soft', 'sweet'],
  'lst-u5-n3': ['butter', 'honey', 'cream'],
  'lst-u5-n4': ['tea', 'water', 'juice'],

  // U6: Smart Goal-Setting Tips
  'lst-u6-n1': ['February', 'April', 'May'],
  'lst-u6-n2': ['big', 'short', 'long'],
  'lst-u6-n3': ['bed', 'door', 'mirror'],
  'lst-u6-n4': ['Remind', 'Challenge', 'Test'],

  // U7: Future Home Robot Intro
  'lst-u7-n1': ['solar', 'wind', 'electric'],
  'lst-u7-n2': ['ten', 'eleven', 'twenty'],
  'lst-u7-n3': ['traffic', 'health', 'science'],
  'lst-u7-n4': ['vitamins', 'walks', 'rest'],

  // U8: Good Communication Guide
  'lst-u8-n1': ['book', 'pen', 'tablet'],
  'lst-u8-n2': ['nod', 'glance', 'heart'],
  'lst-u8-n3': ['quietly', 'calmly', 'politely'],
  'lst-u8-n4': ['calm', 'brave', 'friendly'],
};

const NOTE_SEMANTIC_GROUPS: string[][] = [
  ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'],
  ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'fifteen', 'twenty'],
  ['north', 'south', 'east', 'west'],
  ['red', 'blue', 'green', 'yellow', 'white', 'black', 'brown', 'orange'],
  ['carefully', 'quietly', 'patiently', 'calmly', 'politely', 'quickly', 'slowly', 'easily'],
  ['braver', 'stronger', 'faster', 'quieter', 'smarter', 'taller', 'calmer', 'closer'],
  ['quiet', 'clean', 'safe', 'fresh', 'strong', 'small', 'warm', 'honest', 'nervous', 'calm'],
];

/**
 * Generates 4 domain-matched multiple-choice options for Haidian listening monologue noteBlanks,
 * ensuring realistic same-category distractors with zero overlap against blank.acceptedAnswers.
 */
export function buildNoteBlankChoiceOptions(
  blank: ListeningNoteBlank
): { options: string[]; answerIndex: number } {
  const answer = blank.displayAnswer;
  const answerLower = answer.trim().toLowerCase();
  const acceptedSet = new Set<string>([
    answerLower,
    ...(blank.acceptedAnswers || []).map((a) => a.trim().toLowerCase()),
  ]);

  const distractors: string[] = [];
  const seen = new Set<string>([answerLower]);
  const addDistractor = (cand: string) => {
    const clean = cand.trim();
    const key = clean.toLowerCase();
    if (!clean || acceptedSet.has(key) || seen.has(key)) return;
    seen.add(key);
    distractors.push(clean);
  };

  // 1. Curated per-blank domain distractors (all 36 G7 + U1-U8 listening note blanks)
  const curated = LISTENING_NOTE_DISTRACTORS_BY_ID[blank.id];
  if (curated) {
    for (const item of curated) {
      if (distractors.length >= 3) break;
      addDistractor(item);
    }
  }

  // 2. Semantic category fallback for any future listening note blanks
  if (distractors.length < 3) {
    if (/^\d+$/.test(answerLower)) {
      const baseNum = parseInt(answerLower, 10);
      for (const delta of [-2, -1, 1, 2, 3, 5]) {
        if (distractors.length >= 3) break;
        const n = baseNum + delta;
        if (n > 0) addDistractor(String(n));
      }
    }

    for (const group of NOTE_SEMANTIC_GROUPS) {
      if (group.some((w) => w.toLowerCase() === answerLower)) {
        for (const item of shuffle(group)) {
          if (distractors.length >= 3) break;
          addDistractor(matchBlankCapitalization(item, answer));
        }
      }
    }
  }

  // 3. Structural fallback from VOCAB_LIST (same casing, single word, similar length/suffix)
  if (distractors.length < 3) {
    const isPlural = answerLower.endsWith('s') && !answerLower.endsWith('ss') && answerLower.length > 3;
    const isAdv = answerLower.endsWith('ly');
    const candidates = shuffle(
      VOCAB_LIST.filter(
        (w) =>
          !/[\s-]/.test(w.word) &&
          !acceptedSet.has(w.word.toLowerCase()) &&
          !seen.has(w.word.toLowerCase()) &&
          Math.abs(w.word.length - answerLower.length) <= 3 &&
          (!isAdv || w.word.toLowerCase().endsWith('ly')) &&
          (!isPlural || w.word.toLowerCase().endsWith('s'))
      )
    );
    for (const item of candidates) {
      if (distractors.length >= 3) break;
      addDistractor(matchBlankCapitalization(item.word, answer));
    }
    if (distractors.length < 3) {
      for (const item of shuffle(VOCAB_LIST)) {
        if (distractors.length >= 3) break;
        if (!/[\s-]/.test(item.word)) {
          addDistractor(matchBlankCapitalization(item.word, answer));
        }
      }
    }
  }

  const sh = shuffleOptionsBalanced([answer, ...distractors.slice(0, 3)], 0, `note:${blank.id}`);
  return { options: sh.options, answerIndex: sh.answerIndex };
}

function isDefaultPepGrade8Fall(curriculum?: CurriculumSettings): boolean {
  if (!curriculum) return true;
  return (
    curriculum.edition === 'pep' &&
    curriculum.currentGrade === 8 &&
    curriculum.currentSemester === 1
  );
}

function resolveCurriculumPools(curriculum?: CurriculumSettings) {
  const cfg = curriculum ?? DEFAULT_CURRICULUM_SETTINGS;
  const isDefaultG8Pep = isDefaultPepGrade8Fall(cfg);
  const vocabAll = isDefaultG8Pep ? VOCAB_LIST : getActiveVocabForCurriculum(cfg);
  const grammarAll = isDefaultG8Pep ? GRAMMAR_QUESTIONS : getActiveGrammarForCurriculum(cfg);
  return { cfg, vocabAll, grammarAll, isDefaultG8Pep };
}

function makeTransferVocabTask(
  word: VocabWord,
  pool: VocabWord[],
  idx: number,
  modality: VocabModality,
  fallbackPool: VocabWord[] = VOCAB_LIST,
  opts?: { avoidAnswerIndex?: number; isIsomorphicRetest?: boolean }
): UnifiedTacticalTask {
  const accountId = getActiveAccountId() || 'default';
  const q = buildTransferVocabQuestion(word, pool, {
    modality,
    fallbackPool,
    avoidAnswerIndex: opts?.avoidAnswerIndex,
    accountId,
  });
  const isAudioKind = modality === 'en2zh' || modality === 'audio_only';
  return {
    id: `t-vt-${modality}-${word.id}-${idx}-${q.fingerprint.slice(0, 6)}`,
    kind: isAudioKind ? 'vocab_audio' : 'vocab_silent',
    dimension: 'vocab',
    vocabId: word.id,
    codename: `${q.modalityLabel} · 密文核验`,
    prompt: q.blindAudio ? '声纹盲听破译 · 点击播放锁定正确词义' : q.prompt,
    subPrompt: q.subPrompt,
    passageExcerpt: q.passageExcerpt,
    ipa: q.blindAudio ? undefined : q.ipa,
    audioText: q.audioText,
    options: [...q.options],
    answerIndex: q.answerIndex,
    hint: q.tacticalTip,
    explanation: q.explanation,
    silentBeforeAnswer: q.silentBeforeAnswer,
    modality: q.modality,
    blindAudio: q.blindAudio,
    fingerprint: q.fingerprint,
    isIsomorphicRetest: opts?.isIsomorphicRetest,
  };
}

function makeParametricGrammarTask(
  item: ParametricGrammarItem,
  idx: number,
  isIsomorphicRetest = false
): UnifiedTacticalTask {
  const sh = shuffleOptionsBalanced(item.options, item.answerIndex, `camp-pg:${item.ruleId}:${idx}`);
  return {
    id: `t-pgx-${item.id}-${idx}`,
    kind: 'grammar',
    dimension: 'grammar',
    codename: `构装破阵 · ${item.ruleLabel}`,
    prompt: item.prompt,
    subPrompt: isIsomorphicRetest ? `同考点异构复测 · ${item.ruleLabel}` : item.ruleLabel,
    options: sh.options,
    answerIndex: sh.answerIndex,
    hint: item.tacticalTip,
    explanation: `${item.tacticalTip} — ${item.explanation}`,
    silentBeforeAnswer: true,
    moduleId: item.moduleId,
    ruleId: item.ruleId,
    lexicalKey: item.lexicalKey,
    formatMode: item.formatMode,
    fingerprint: item.fingerprint,
    isIsomorphicRetest,
  };
}

function makeSpellTask(word: VocabWord, idx: number, pool?: VocabWord[]): UnifiedTacticalTask {
  const { options, answerIndex } = buildSpellingChoiceOptions(word.word, pool);
  return {
    id: `t-sp-${word.id}-${idx}`,
    kind: 'vocab_silent',
    dimension: 'vocab',
    vocabId: word.id,
    codename: '密钥甄别锁',
    prompt: word.zh,
    subPrompt: `${word.pos} · 选出唯一正确密钥`,
    options,
    answerIndex,
    audioText: word.word,
    ipa: word.ipa,
    hint: word.tip,
    explanation: `标准密钥：${word.word} ${word.ipa}（${word.zh}）`,
    silentBeforeAnswer: true,
    modality: 'zh2en',
    fingerprint: `spell-choice:${word.id}:${answerIndex}`,
  };
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getGrammarTasksForSector(
  sector: SectorId,
  curriculum?: CurriculumSettings,
  desiredCount = 9
): UnifiedTacticalTask[] {
  const accountId = getActiveAccountId() || 'default';
  const { grammarAll, isDefaultG8Pep } = resolveCurriculumPools(curriculum);
  const tasks: UnifiedTacticalTask[] = [];

  if (isDefaultG8Pep) {
    // Primary source: dynamic parametric grammar synthesis (62 blueprints × 4 formats — ZERO static repeats!)
    const moduleId = resolveModuleIdForUnit(sector);
    const paramNeed = Math.max(6, desiredCount - 2);
    const seenFps = new Set<string>();
    const seenLex = new Set<string>();
    const paramBatch = synthesizeParametricGrammarBatch(moduleId, paramNeed);
    recordDynamicMutationServed(accountId, paramBatch.length);
    paramBatch.forEach((item, idx) => {
      seenFps.add(item.fingerprint);
      seenLex.add(item.lexicalKey);
      tasks.push(makeParametricGrammarTask(item, idx));
    });

    // Complement with up to 3 balanced-shuffled Passage Grammar blanks for authentic contextual breadth
    const pgMission = PASSAGE_GRAMMAR_MISSIONS.find((m) => m.sector === sector);
    if (pgMission) {
      const sentences = pgMission.template.split(/(?<=[.!?])\s+/);
      shuffle(pgMission.blanks)
        .slice(0, 3)
        .forEach((bl, idx) => {
          const marker = `{{${bl.index}}}`;
          const matchSent = sentences.find((s) => s.includes(marker)) || pgMission.template.slice(0, 180);
          let displaySent = matchSent;
          for (const other of pgMission.blanks) {
            if (other.index === bl.index) continue;
            const otherPattern = other.baseWord
              ? new RegExp(`\\{\\{${other.index}\\}\\}(?:\\s*\\(${escapeRegExp(other.baseWord)}\\))?`, 'g')
              : new RegExp(`\\{\\{${other.index}\\}\\}`, 'g');
            displaySent = displaySent.replace(otherPattern, other.displayAnswer);
          }
          const targetPattern = bl.baseWord
            ? new RegExp(`\\{\\{${bl.index}\\}\\}(?:\\s*\\(${escapeRegExp(bl.baseWord)}\\))?`, 'g')
            : new RegExp(`\\{\\{${bl.index}\\}\\}`, 'g');
          displaySent = displaySent.replace(
            targetPattern,
            bl.baseWord ? `________ (${bl.baseWord})` : '________'
          );
          const { options, answerIndex } = buildGrammarBlankChoiceOptions(bl);
          tasks.push({
            id: `t-pg-${pgMission.id}-${bl.index}-${idx}`,
            kind: 'grammar',
            dimension: 'grammar',
            codename: '语篇构装选配',
            prompt: displaySent,
            subPrompt: bl.baseWord ? `选出 (${bl.baseWord}) 的正确形态` : '选出最匹配的功能词',
            options,
            answerIndex,
            hint: bl.formula,
            explanation: `正确答案：${bl.displayAnswer} · ${bl.formula}`,
            silentBeforeAnswer: true,
            moduleId,
            fingerprint: `pg:${pgMission.id}:${bl.index}:${answerIndex}`,
          });
        });
    }

    // Guarantee >= desiredCount unique items without ever modulo-wrapping!
    while (tasks.length < desiredCount) {
      const extra = synthesizeParametricGrammarQuestion(moduleId, {
        excludeFingerprints: seenFps,
        excludeLexicalKeys: seenLex,
      });
      seenFps.add(extra.fingerprint);
      seenLex.add(extra.lexicalKey);
      recordDynamicMutationServed(accountId, 1);
      tasks.push(makeParametricGrammarTask(extra, tasks.length));
    }
    return shuffle(tasks);
  }

  // Non-default K12 curricula: balanced-shuffled curriculum grammar + parametric fill so zero modulo wrap!
  const unitGrammar = grammarAll.filter((q) => q.sector === sector);
  const gPool = shuffle(unitGrammar.length >= 4 ? unitGrammar : grammarAll);
  gPool.forEach((g, idx) => {
    const sh = shuffleOptionsBalanced(g.options, g.answerIndex, `k12-g:${g.id}`);
    tasks.push({
      id: `t-gr-${g.id}-${idx}`,
      kind: 'grammar',
      dimension: 'grammar',
      codename: `逻辑锁 · ${g.tag}`,
      prompt: g.prompt,
      options: sh.options,
      answerIndex: sh.answerIndex,
      hint: g.formula,
      explanation: `${g.formula} — ${g.explanation}`,
      silentBeforeAnswer: true,
      moduleId: resolveModuleIdForUnit(sector),
      fingerprint: `k12g:${g.id}:${sh.answerIndex}`,
    });
  });

  if (tasks.length < desiredCount) {
    const extraBatch = synthesizeParametricGrammarBatch(
      resolveModuleIdForUnit(sector),
      desiredCount - tasks.length
    );
    recordDynamicMutationServed(accountId, extraBatch.length);
    extraBatch.forEach((item, idx) => tasks.push(makeParametricGrammarTask(item, tasks.length + idx)));
  }

  return shuffle(tasks);
}

function getListeningAndReadingTasksForSector(
  sector: SectorId,
  curriculum?: CurriculumSettings
): UnifiedTacticalTask[] {
  const { vocabAll, grammarAll, isDefaultG8Pep } = resolveCurriculumPools(curriculum);
  const tasks: UnifiedTacticalTask[] = [];

  if (!isDefaultG8Pep) {
    // Grade-calibrated K12 contextual cloze + blind audio listening + balanced reading
    const sectorWords = vocabAll.filter((w) => w.sector === sector);
    const orderedWords = shuffle([
      ...sectorWords,
      ...vocabAll.filter((w) => w.sector !== sector),
    ]);

    orderedWords.slice(0, 4).forEach((w, idx) => {
      tasks.push(makeTransferVocabTask(w, vocabAll, idx, 'context_cloze', vocabAll));
    });

    orderedWords.slice(4, 7).forEach((w, idx) => {
      const blind = makeTransferVocabTask(w, vocabAll, idx, 'audio_only', vocabAll);
      tasks.push({ ...blind, dimension: 'listening', codename: '无线电声纹截获' });
    });

    shuffle(grammarAll)
      .slice(0, 3)
      .forEach((g, idx) => {
        const sh = shuffleOptionsBalanced(g.options, g.answerIndex, `k12-rd:${g.id}`);
        tasks.push({
          id: `t-k12rd-${g.id}-${idx}`,
          kind: 'reading',
          dimension: 'reading',
          codename: `语篇逻辑研判 · ${g.tag}`,
          prompt: g.prompt,
          options: sh.options,
          answerIndex: sh.answerIndex,
          hint: g.formula,
          explanation: `${g.formula} — ${g.explanation}`,
          silentBeforeAnswer: true,
          fingerprint: `k12rd:${g.id}:${sh.answerIndex}`,
        });
      });

    return tasks;
  }

  // 1. Authentic Haidian Listening Choice Questions (balanced shuffled!)
  const lm = HAIDIAN_LISTENING_MISSIONS.find((m) => m.sector === sector) || HAIDIAN_LISTENING_MISSIONS[0];
  if (lm) {
    lm.choiceQuestions.forEach((q, idx) => {
      const sh = shuffleOptionsBalanced(q.options, q.answerIndex, `ls:${lm.id}:${q.id}`);
      tasks.push({
        id: `t-ls-${lm.id}-${q.id}-${idx}`,
        kind: 'listening',
        dimension: 'listening',
        codename: '无线电截获解码',
        prompt: q.prompt,
        subPrompt: lm.sceneTitle,
        dialogueTurns: lm.dialogue,
        options: sh.options,
        answerIndex: sh.answerIndex,
        hint: q.tip,
        explanation: q.tip,
        silentBeforeAnswer: false,
        fingerprint: `ls:${lm.id}:${q.id}:${sh.answerIndex}`,
      });
    });
  }

  // 2. Contextual Cloze Blanks (balanced shuffled!)
  const cp = CLOZE_PASSAGES.find((c) => c.sector === sector) || CLOZE_PASSAGES[0];
  if (cp) {
    const rawParts = cp.template.split(/(?<=[.!?])\s+/);
    cp.blanks.forEach((bl, idx) => {
      const marker = `{{${bl.index}}}`;
      const sIdx = rawParts.findIndex((s) => s.includes(marker));
      const snippetArr =
        sIdx >= 0 ? rawParts.slice(Math.max(0, sIdx - 1), Math.min(rawParts.length, sIdx + 2)) : rawParts.slice(0, 2);
      const excerpt = snippetArr
        .join(' ')
        .replace(marker, '【 ____ 】')
        .replace(/\{\{\d+\}\}/g, '___');
      const sh = shuffleOptionsBalanced(bl.options, bl.answerIndex, `cl:${cp.id}:${bl.index}`);
      tasks.push({
        id: `t-cl-${cp.id}-${bl.index}-${idx}`,
        kind: 'cloze',
        dimension: 'cloze',
        codename: '截获密文补全',
        prompt: '根据上下文线索选择最匹配的词项：',
        passageExcerpt: excerpt,
        options: sh.options,
        answerIndex: sh.answerIndex,
        hint: `关键线索：${bl.clueText}`,
        explanation: bl.explanation,
        silentBeforeAnswer: true,
        fingerprint: `cl:${cp.id}:${bl.index}:${sh.answerIndex}`,
      });
    });
  }

  // 3. Micro-Reading Comprehension (balanced shuffled!)
  const rp = READING_PASSAGES.find((r) => r.sector === sector) || READING_PASSAGES[0];
  if (rp) {
    rp.questions.forEach((q, idx) => {
      const evIdx = Math.max(0, Math.min(rp.sentences.length - 1, q.evidenceSentenceIndex));
      const start = Math.max(0, evIdx - 1);
      const end = Math.min(rp.sentences.length, evIdx + 2);
      const excerpt = rp.sentences.slice(start, end).join(' ');
      const sh = shuffleOptionsBalanced(q.options, q.answerIndex, `rd:${rp.id}:${q.id}`);
      tasks.push({
        id: `t-rd-${rp.id}-${q.id}-${idx}`,
        kind: 'reading',
        dimension: 'reading',
        codename: '战地情报研判',
        prompt: q.prompt,
        passageExcerpt: excerpt,
        options: sh.options,
        answerIndex: sh.answerIndex,
        explanation: q.explanation,
        silentBeforeAnswer: true,
        fingerprint: `rd:${rp.id}:${q.id}:${sh.answerIndex}`,
      });
    });
  }

  return tasks;
}

/**
 * Builds a zero-typing Tap-to-Build grammar crate task for Gold Shield-Breaker crates.
 * Also populates safe fallback 4-choice options so legacy choice-only dialogs remain resilient.
 */
function makeSentenceBuildCrateTask(
  sector: SectorId,
  idx: number,
  gradeBand: GradeBand,
  seenFingerprints: Set<string>
): UnifiedTacticalTask {
  const accountId = getActiveAccountId() || 'default';
  const moduleId = resolveModuleIdForUnit(sector);
  const item = synthesizeSentenceBuildTask(moduleId, {
    excludeFingerprints: seenFingerprints,
    gradeBand,
  });
  seenFingerprints.add(item.fingerprint);
  recordDynamicMutationServed(accountId, 1);

  // Fallback choice options if rendered outside the interactive Tap-to-Build crate UI
  const trapVariant = item.correctChunks
    .map((c, i) => (i === Math.min(1, item.correctChunks.length - 1) ? item.trapChunk : c))
    .join(' ');
  const swappedVariant =
    item.correctChunks.length >= 2
      ? [item.correctChunks[1], item.correctChunks[0], ...item.correctChunks.slice(2)].join(' ')
      : `${item.trapChunk} ${item.targetSentence}`;
  const rawChoices = [
    item.targetSentence,
    trapVariant !== item.targetSentence ? trapVariant : `${item.trapChunk} ...`,
    swappedVariant !== item.targetSentence ? swappedVariant : `${item.targetSentence} ${item.trapChunk}`,
    `${item.correctChunks[0] || ''} ${item.trapChunk}`.trim(),
  ];
  const sh = shuffleOptionsBalanced(rawChoices, 0, `sb-crate:${item.ruleId}:${idx}`);

  return {
    id: `t-sb-${item.id}-${idx}`,
    kind: 'grammar',
    dimension: 'grammar',
    codename: `破盾组句 · ${item.ruleLabel}`,
    prompt: item.zhCue,
    subPrompt: `点选词块拼出完整地道英文（避开 1 个陷阱块） · ${item.ruleLabel}`,
    audioText: item.targetSentence,
    options: sh.options,
    answerIndex: sh.answerIndex,
    hint: item.trapReason,
    explanation: `${item.targetSentence} — ${item.explanation}`,
    silentBeforeAnswer: true,
    moduleId: item.moduleId,
    ruleId: item.ruleId,
    fingerprint: item.fingerprint,
    crateInteractiveType: 'sentence_build',
    sentenceBuild: item,
  };
}

/**
 * Builds a zero-typing 2-Step Sentence Surgery crate task for Gold Shield-Breaker crates
 * (Step 1: tap buggy token -> Step 2: pick 1 of 3 surgical fixes).
 */
function makeSentenceSurgeryCrateTask(
  sector: SectorId,
  idx: number,
  gradeBand: GradeBand,
  seenFingerprints: Set<string>
): UnifiedTacticalTask {
  const accountId = getActiveAccountId() || 'default';
  const moduleId = resolveModuleIdForUnit(sector);
  const item = synthesizeSentenceSurgeryTask(moduleId, {
    excludeFingerprints: seenFingerprints,
    gradeBand,
  });
  seenFingerprints.add(item.fingerprint);
  recordDynamicMutationServed(accountId, 1);

  return {
    id: `t-ss-${item.id}-${idx}`,
    kind: 'grammar',
    dimension: 'grammar',
    codename: `破盾排雷 · ${item.ruleLabel}`,
    prompt: item.tokens.map((t) => t.text).join(' '),
    subPrompt: `第1步点出错词 → 第2步选正确修复（${item.zhCue}）`,
    audioText: item.fixedSentence,
    options: [...item.fixChoices],
    answerIndex: item.correctFixIndex,
    hint: item.zhCue,
    explanation: `${item.fixedSentence} — ${item.explanation}`,
    silentBeforeAnswer: true,
    moduleId: item.moduleId,
    ruleId: item.ruleId,
    fingerprint: item.fingerprint,
    crateInteractiveType: 'sentence_surgery',
    sentenceSurgery: item,
  };
}

/**
 * Builds a real Studio Neural MP3 Listening Signal-Word Catcher crate task for Blue Ammo crates,
 * matching the student's active grade band (primary / junior / senior) and avoiding repeats!
 */
function makeSignalCatcherCrateTask(
  sector: SectorId,
  idx: number,
  gradeBand: GradeBand,
  usedSignalIds: Set<string>
): UnifiedTacticalTask {
  const bandDrills = filterSignalCatcherDrills({ gradeBand });
  const pool = bandDrills.length > 0 ? bandDrills : SIGNAL_CATCHER_DRILLS;

  // Prefer drills matching the current unit that haven't been used yet in this raid
  const unused = pool.filter((d) => !usedSignalIds.has(d.id));
  const unitPreferred = unused.filter((d) => d.unitId.toUpperCase() === sector.toUpperCase());
  const candidates =
    unitPreferred.length > 0 ? unitPreferred : unused.length > 0 ? unused : pool;
  const baseDrill = shuffle(candidates)[0] || SIGNAL_CATCHER_DRILLS[0];
  usedSignalIds.add(baseDrill.id);

  // Balanced-shuffle the 4 signal choices so option position never stays static
  const sh = shuffleOptionsBalanced(
    baseDrill.signalChoices,
    baseDrill.correctIndex,
    `sc-crate:${baseDrill.id}:${idx}`
  );
  const shuffledDrill: SignalCatcherDrill = {
    ...baseDrill,
    signalChoices: sh.options,
    correctIndex: sh.answerIndex,
  };

  const dialogueTurns: DialogueTurn[] = baseDrill.dialogueTurns.map((t) => ({
    speaker: t.speaker === 'F' ? 'F' : 'M',
    text: t.text,
  }));
  const accentLabel = baseDrill.accent === 'UK' ? '英音原声' : '美音原声';
  const tipZh = SIGNAL_CATCHER_TRAP_META[baseDrill.trapType]?.tipZh || baseDrill.trapExplainZh;

  return {
    id: `t-sc-${baseDrill.id}-${idx}`,
    kind: 'listening',
    dimension: 'listening',
    codename: `声呐截获 · ${baseDrill.trapLabel}`,
    prompt: baseDrill.blankSentenceEn,
    subPrompt: `${baseDrill.title}（${accentLabel}）`,
    passageExcerpt: baseDrill.blankSentenceZh,
    dialogueTurns,
    options: sh.options,
    answerIndex: sh.answerIndex,
    hint: tipZh,
    explanation: baseDrill.trapExplainZh,
    silentBeforeAnswer: false,
    fingerprint: `sc:${baseDrill.id}:${sh.answerIndex}`,
    crateInteractiveType: 'signal_catcher',
    signalDrillId: baseDrill.id,
    signalDrill: shuffledDrill,
  };
}

/**
 * Builds a high-value Red Airdrop / Mythic Vault micro-cloze or contextual sentence transfer task
 * for 2x loot & key shard drops!
 */
function makeRedAirdropMicroClozeTask(
  sector: SectorId,
  pool: VocabWord[],
  vocabAll: VocabWord[],
  idx: number,
  curriculum: CurriculumSettings | undefined,
  usedClozeKeys: Set<string>
): UnifiedTacticalTask {
  const { isDefaultG8Pep } = resolveCurriculumPools(curriculum);
  if (isDefaultG8Pep) {
    const cp = CLOZE_PASSAGES.find((c) => c.sector === sector) || CLOZE_PASSAGES[0];
    if (cp && cp.blanks.length > 0) {
      const rawParts = cp.template.split(/(?<=[.!?])\s+/);
      const freshBlanks = shuffle(cp.blanks).filter((b) => !usedClozeKeys.has(`${cp.id}:${b.index}`));
      const bl = freshBlanks[0] || shuffle(cp.blanks)[0];
      if (bl) {
        usedClozeKeys.add(`${cp.id}:${bl.index}`);
        const marker = `{{${bl.index}}}`;
        const sIdx = rawParts.findIndex((s) => s.includes(marker));
        const snippetArr =
          sIdx >= 0
            ? rawParts.slice(Math.max(0, sIdx - 1), Math.min(rawParts.length, sIdx + 2))
            : rawParts.slice(0, 2);
        const excerpt = snippetArr
          .join(' ')
          .replace(marker, '【 ____ 】')
          .replace(/\{\{\d+\}\}/g, '___');
        const sh = shuffleOptionsBalanced(bl.options, bl.answerIndex, `airdrop-cl:${cp.id}:${bl.index}`);
        return {
          id: `t-airdrop-cl-${cp.id}-${bl.index}-${idx}`,
          kind: 'cloze',
          dimension: 'cloze',
          codename: '绝密空投 · 语境破译 (2×战利品)',
          prompt: '破解绝密空投语境空缺，锁定双倍战利品与密钥碎片：',
          passageExcerpt: excerpt,
          options: sh.options,
          answerIndex: sh.answerIndex,
          hint: `关键线索：${bl.clueText}`,
          explanation: bl.explanation,
          silentBeforeAnswer: true,
          fingerprint: `airdrop-cl:${cp.id}:${bl.index}:${sh.answerIndex}`,
          crateInteractiveType: 'choice',
        };
      }
    }
  }

  // Fallback for non-default K12 curricula: rich contextual sentence transfer cloze
  const targetWord = shuffle(pool)[0] || vocabAll[0] || VOCAB_LIST[0];
  const base = makeTransferVocabTask(targetWord, pool, idx, 'context_cloze', vocabAll);
  return {
    ...base,
    kind: 'cloze',
    dimension: 'cloze',
    codename: '绝密空投 · 语境破译 (2×战利品)',
    crateInteractiveType: 'choice',
  };
}

/**
 * Public on-demand factory for Wave 2 Sandbox / Trial UI to synthesize a single interactive
 * zero-typing crate challenge (`sentence_build`, `sentence_surgery`, or `signal_catcher`).
 */
export function buildInteractiveCrateTask(
  sector: SectorId,
  interactiveType: 'sentence_build' | 'sentence_surgery' | 'signal_catcher',
  curriculum?: CurriculumSettings,
  excludeFingerprints?: Iterable<string>
): UnifiedTacticalTask {
  const gradeBand = resolveGradeBand(curriculum?.currentGrade ?? 8);
  const seenFps = new Set<string>(excludeFingerprints || []);
  if (interactiveType === 'sentence_build') {
    return makeSentenceBuildCrateTask(sector, 0, gradeBand, seenFps);
  }
  if (interactiveType === 'sentence_surgery') {
    return makeSentenceSurgeryCrateTask(sector, 0, gradeBand, seenFps);
  }
  return makeSignalCatcherCrateTask(sector, 0, gradeBand, seenFps);
}

/**
 * Generates strictly supply-aligned, all-5-skill Sandbox crate tasks for Campaign Stages 1–5!
 * v21: Every normal Sandbox raid naturally drills Vocab + Grammar Tap-to-Build / 2-Step Surgery
 * (Gold Shield-Breaker crates) + Studio Neural MP3 Signal-Word Catcher (Blue Ammo crates) +
 * Micro-Cloze / Sentence Transfer (Red Airdrop crates) with ZERO typing on mobile!
 */
export function buildStageCrateTasks(
  sector: SectorId,
  stage: StageIndex,
  customWords?: VocabWord[],
  curriculum?: CurriculumSettings
): UnifiedTacticalTask[] {
  const { vocabAll } = resolveCurriculumPools(curriculum);
  const unitWords = vocabAll.filter((w) => w.sector === sector);
  const pool = unitWords.length >= 6 ? unitWords : vocabAll;
  const half = Math.ceil(pool.length / 2);
  const hasCustomWords = Boolean(customWords && customWords.length > 0);
  const groupA = hasCustomWords ? customWords! : pool.slice(0, half);
  const groupB = hasCustomWords ? customWords! : pool.slice(half);
  const gradeBand = resolveGradeBand(curriculum?.currentGrade ?? 8);

  const seenFingerprints = new Set<string>();
  const usedSignalIds = new Set<string>();
  const usedClozeKeys = new Set<string>();

  // Helper that alternates Gold Shield-Breaker crates between Tap-to-Build and 2-Step Surgery
  let shieldCursor = 0;
  const nextShieldBreakerTask = (idx: number): UnifiedTacticalTask => {
    const useBuild = shieldCursor % 2 === 0;
    shieldCursor += 1;
    return useBuild
      ? makeSentenceBuildCrateTask(sector, idx, gradeBand, seenFingerprints)
      : makeSentenceSurgeryCrateTask(sector, idx, gradeBand, seenFingerprints);
  };

  // Preserve strict custom-word-picker drills when student explicitly selected specific words on Stage 1-2
  if (hasCustomWords && (stage === 1 || stage === 2)) {
    const customModalities: VocabModality[] =
      stage === 1
        ? ['en2zh', 'zh2en', 'audio_only', 'context_cloze', 'morph_form', 'usage_judge', 'audio_only']
        : ['zh2en', 'audio_only', 'context_cloze', 'morph_form', 'usage_judge'];
    const picked = shuffle(groupA.length >= 8 ? groupA : pool).slice(0, 8);
    return picked.map((w, i) => {
      if (i === 7 || (stage === 2 && (i === 2 || i === 5))) {
        return { ...makeSpellTask(w, i, pool), crateInteractiveType: 'choice' };
      }
      return {
        ...makeTransferVocabTask(w, pool, i, customModalities[i % customModalities.length], vocabAll),
        crateInteractiveType: 'choice',
      };
    });
  }

  if (stage === 1) {
    // Stage 1 (8 crates): ['ammo', 'medkit', 'shield_breaker', 'gear', 'ammo', 'shield_breaker', 'medkit', 'mythic_vault']
    // Drills ALL 5 SKILLS: Vocab (4 crates across 6 modalities), Blue Signal-Catcher MP3 (1), Gold Build+Surgery (2), Red Micro-Cloze (1)!
    const supplyTypes = assignCrateSupplyTypes(8, 1);
    const vocabModalities: VocabModality[] = ['en2zh', 'zh2en', 'audio_only', 'morph_form', 'usage_judge'];
    const picked = shuffle(groupA.length >= 8 ? groupA : pool).slice(0, 8);
    let ammoSeen = 0;
    let vocabCursor = 0;

    return supplyTypes.map((supply, i) => {
      const w = picked[i % picked.length] || pool[0];
      if (supply === 'ammo') {
        ammoSeen += 1;
        if (ammoSeen >= 2) {
          return makeSignalCatcherCrateTask(sector, i, gradeBand, usedSignalIds);
        }
        return {
          ...makeTransferVocabTask(w, pool, i, vocabModalities[vocabCursor++ % vocabModalities.length], vocabAll),
          crateInteractiveType: 'choice',
        };
      }
      if (supply === 'shield_breaker') {
        return nextShieldBreakerTask(i);
      }
      if (supply === 'mythic_vault') {
        return makeRedAirdropMicroClozeTask(sector, pool, vocabAll, i, curriculum, usedClozeKeys);
      }
      return {
        ...makeTransferVocabTask(w, pool, i, vocabModalities[vocabCursor++ % vocabModalities.length], vocabAll),
        crateInteractiveType: 'choice',
      };
    });
  }

  if (stage === 2) {
    // Stage 2 (8 crates): ['ammo', 'medkit', 'shield_breaker', 'gear', 'shield_breaker', 'medkit', 'shield_breaker', 'mythic_vault']
    // Productive Vocab + Spelling Choice (3), Blue Signal-Catcher MP3 (1), Gold Build/Surgery (3), Red Micro-Cloze (1)!
    const supplyTypes = assignCrateSupplyTypes(8, 2);
    const stage2Modalities: VocabModality[] = ['zh2en', 'audio_only', 'usage_judge'];
    const picked = shuffle(groupB.length >= 8 ? groupB : pool).slice(0, 8);
    let vocabCursor = 0;

    return supplyTypes.map((supply, i) => {
      const w = picked[i % picked.length] || pool[0];
      if (supply === 'ammo') {
        return makeSignalCatcherCrateTask(sector, i, gradeBand, usedSignalIds);
      }
      if (supply === 'shield_breaker') {
        return nextShieldBreakerTask(i);
      }
      if (supply === 'mythic_vault') {
        return makeRedAirdropMicroClozeTask(sector, pool, vocabAll, i, curriculum, usedClozeKeys);
      }
      if (supply === 'gear') {
        return { ...makeSpellTask(w, i, pool), crateInteractiveType: 'choice' };
      }
      return {
        ...makeTransferVocabTask(w, pool, i, stage2Modalities[vocabCursor++ % stage2Modalities.length], vocabAll),
        crateInteractiveType: 'choice',
      };
    });
  }

  if (stage === 3) {
    // Stage 3 (9 crates — Grammar Focus):
    // 4 unique parametric/passage grammar choices + 3 Gold Build/Surgery + 1 Blue Signal-Catcher MP3 + 1 Red Micro-Cloze (ALL 9/9 UNIQUE!)
    const supplyTypes = assignCrateSupplyTypes(9, 3);
    const gTasks = getGrammarTasksForSector(sector, curriculum, 6);
    let gCursor = 0;
    let ammoSeen = 0;

    return supplyTypes.map((supply, i) => {
      if (supply === 'shield_breaker') {
        return nextShieldBreakerTask(i);
      }
      if (supply === 'ammo') {
        ammoSeen += 1;
        if (ammoSeen >= 2) {
          return makeSignalCatcherCrateTask(sector, i, gradeBand, usedSignalIds);
        }
      }
      if (supply === 'mythic_vault') {
        return makeRedAirdropMicroClozeTask(sector, pool, vocabAll, i, curriculum, usedClozeKeys);
      }
      const nextG = gTasks[gCursor++] || getGrammarTasksForSector(sector, curriculum, 1)[0];
      return { ...nextG, crateInteractiveType: 'choice' };
    });
  }

  if (stage === 4) {
    // Stage 4 (9 crates — Listening + Cloze + Reading Focus):
    // 2 Blue Studio Neural MP3 Signal-Catchers + 3 Gold Build/Surgery + 3 Reading/Listening/Cloze + 1 Red Micro-Cloze!
    const supplyTypes = assignCrateSupplyTypes(9, 4);
    const lrTasks = shuffle(getListeningAndReadingTasksForSector(sector, curriculum));
    const readingFirst = [
      ...lrTasks.filter((t) => t.kind === 'reading'),
      ...lrTasks.filter((t) => t.kind !== 'reading'),
    ];
    let lrCursor = 0;
    const padWords = shuffle(pool);
    let padCursor = 0;

    return supplyTypes.map((supply, i) => {
      if (supply === 'ammo') {
        return makeSignalCatcherCrateTask(sector, i, gradeBand, usedSignalIds);
      }
      if (supply === 'shield_breaker') {
        return nextShieldBreakerTask(i);
      }
      if (supply === 'mythic_vault') {
        return makeRedAirdropMicroClozeTask(sector, pool, vocabAll, i, curriculum, usedClozeKeys);
      }
      const nextLr = readingFirst[lrCursor++];
      if (nextLr) {
        return { ...nextLr, crateInteractiveType: 'choice' };
      }
      const w = padWords[padCursor++ % padWords.length] || pool[0];
      return {
        ...makeTransferVocabTask(w, pool, i, 'context_cloze', vocabAll),
        crateInteractiveType: 'choice',
      };
    });
  }

  // Stage 5 (10 crates — SECTOR BOSS FINALE):
  // ['ammo', 'medkit', 'shield_breaker', 'gear', 'shield_breaker', 'medkit', 'ammo', 'shield_breaker', 'shield_breaker', 'mythic_vault']
  // Full 5-Skill Boss Gauntlet: Vocab (2) + Blue Signal-Catcher MP3 (1) + Gold Build/Surgery (4) + Parametric Grammar (1) + Micro-Reading (1) + Red Micro-Cloze (1)!
  const supplyTypes = assignCrateSupplyTypes(10, 5);
  const pickedWords = shuffle(pool).slice(0, 4);
  const gTasks = getGrammarTasksForSector(sector, curriculum, 2);
  const lrTasks = shuffle(getListeningAndReadingTasksForSector(sector, curriculum));
  const readingTask = lrTasks.find((t) => t.kind === 'reading') || lrTasks[0];
  let ammoSeen = 0;
  let medkitSeen = 0;

  return supplyTypes.map((supply, i) => {
    if (supply === 'ammo') {
      ammoSeen += 1;
      if (ammoSeen === 1) {
        return {
          ...makeTransferVocabTask(pickedWords[0] || pool[0], pool, i, 'audio_only', vocabAll),
          crateInteractiveType: 'choice',
        };
      }
      return makeSignalCatcherCrateTask(sector, i, gradeBand, usedSignalIds);
    }
    if (supply === 'shield_breaker') {
      return nextShieldBreakerTask(i);
    }
    if (supply === 'mythic_vault') {
      return makeRedAirdropMicroClozeTask(sector, pool, vocabAll, i, curriculum, usedClozeKeys);
    }
    if (supply === 'gear') {
      return { ...(gTasks[0] || getGrammarTasksForSector(sector, curriculum, 1)[0]), crateInteractiveType: 'choice' };
    }
    medkitSeen += 1;
    if (medkitSeen === 1) {
      return {
        ...makeTransferVocabTask(pickedWords[1] || pool[0], pool, i, 'morph_form', vocabAll),
        crateInteractiveType: 'choice',
      };
    }
    return readingTask
      ? { ...readingTask, crateInteractiveType: 'choice' }
      : { ...makeSpellTask(pickedWords[2] || pool[0], i, pool), crateInteractiveType: 'choice' };
  });
}

/** Build 3-question Mandatory Pre-Stage Review drawn directly from the PREVIOUS stage's topic! */
export function buildPreStageReviewTasks(
  sector: SectorId,
  prevStage: StageIndex,
  curriculum?: CurriculumSettings
): UnifiedTacticalTask[] {
  const prevPool = buildStageCrateTasks(sector, prevStage, undefined, curriculum);
  return shuffle(prevPool).slice(0, 3);
}

/**
 * Synthesizes a brand-new isomorphic variant for a missed task so Rematch NEVER replays
 * a missed stem or option position verbatim!
 */
function mutateMissedTaskForRematch(
  missed: UnifiedTacticalTask,
  sector: SectorId,
  pool: VocabWord[],
  vocabAll: VocabWord[],
  idx: number,
  seenFingerprints: Set<string>,
  curriculum?: CurriculumSettings
): UnifiedTacticalTask {
  const accountId = getActiveAccountId() || 'default';
  const gradeBand = resolveGradeBand(curriculum?.currentGrade ?? 8);

  // 0. Missed interactive Sentence Build / Surgery / Signal Catcher -> fresh unseen variant
  if (missed.crateInteractiveType === 'sentence_build') {
    return {
      ...makeSentenceSurgeryCrateTask(sector, idx, gradeBand, seenFingerprints),
      isIsomorphicRetest: true,
    };
  }
  if (missed.crateInteractiveType === 'sentence_surgery') {
    return {
      ...makeSentenceBuildCrateTask(sector, idx, gradeBand, seenFingerprints),
      isIsomorphicRetest: true,
    };
  }
  if (missed.crateInteractiveType === 'signal_catcher') {
    const usedIds = new Set<string>(missed.signalDrillId ? [missed.signalDrillId] : []);
    return {
      ...makeSignalCatcherCrateTask(sector, idx, gradeBand, usedIds),
      isIsomorphicRetest: true,
    };
  }

  // 1. Vocab task -> synthesize cross-modal isomorphic retest
  if (missed.vocabId) {
    const word =
      pool.find((w) => w.id === missed.vocabId) ||
      vocabAll.find((w) => w.id === missed.vocabId) ||
      VOCAB_LIST.find((w) => w.id === missed.vocabId);
    if (word) {
      const retest = buildIsomorphicVocabRetest(
        word,
        pool,
        missed.modality || (missed.kind === 'vocab_audio' ? 'en2zh' : 'zh2en'),
        {
          missedAnswerIndex: missed.answerIndex,
          fallbackPool: vocabAll,
          accountId,
        }
      );
      seenFingerprints.add(retest.fingerprint);
      recordDynamicMutationServed(accountId, 1);
      const isAudioKind = retest.modality === 'en2zh' || retest.modality === 'audio_only';
      return {
        id: `rematch-v-${idx}-${word.id}-${retest.fingerprint.slice(0, 6)}`,
        kind: isAudioKind ? 'vocab_audio' : 'vocab_silent',
        dimension: 'vocab',
        vocabId: word.id,
        codename: `异构复测 · ${retest.modalityLabel}`,
        prompt: retest.blindAudio ? '声纹盲听复测 · 点击播放锁定正确词义' : retest.prompt,
        subPrompt: retest.subPrompt,
        passageExcerpt: retest.passageExcerpt,
        ipa: retest.blindAudio ? undefined : retest.ipa,
        audioText: retest.audioText,
        options: [...retest.options],
        answerIndex: retest.answerIndex,
        hint: retest.tacticalTip,
        explanation: retest.explanation,
        silentBeforeAnswer: retest.silentBeforeAnswer,
        modality: retest.modality,
        blindAudio: retest.blindAudio,
        fingerprint: retest.fingerprint,
        isIsomorphicRetest: true,
        crateInteractiveType: 'choice',
      };
    }
  }

  // 2. Grammar task -> synthesize fresh isomorphic twin on the exact same rule!
  if (missed.kind === 'grammar' || missed.dimension === 'grammar') {
    const twin = synthesizeIsomorphicGrammarTwin(
      {
        moduleId: missed.moduleId || resolveModuleIdForUnit(sector),
        ruleId: missed.ruleId,
        lexicalKey: missed.lexicalKey,
        formatMode: missed.formatMode,
        answerIndex: missed.answerIndex,
      },
      seenFingerprints
    );
    seenFingerprints.add(twin.fingerprint);
    recordDynamicMutationServed(accountId, 1);
    return makeParametricGrammarTask(twin, idx, true);
  }

  // 3. Listening / Cloze / Reading -> balanced reshuffle strictly avoiding the prior answer slot
  if (missed.options && missed.options.length >= 2 && typeof missed.answerIndex === 'number') {
    const sh = shuffleOptionsBalanced(missed.options, missed.answerIndex, `rematch:${missed.id}:${idx}`, {
      avoidAnswerIndex: missed.answerIndex,
    });
    recordDynamicMutationServed(accountId, 1);
    return {
      ...missed,
      id: `rematch-${idx}-${missed.id}`,
      options: sh.options,
      answerIndex: sh.answerIndex,
      isIsomorphicRetest: true,
    };
  }

  return { ...missed, id: `rematch-${idx}-${missed.id}`, isIsomorphicRetest: true };
}

/** Build 3-question Mandatory Rematch Gate using fresh isomorphic variants (ZERO verbatim replay!). */
export function buildRematchTasks(
  sector: SectorId,
  stage: StageIndex,
  priorTasks?: UnifiedTacticalTask[],
  missedIds?: string[],
  curriculum?: CurriculumSettings
): UnifiedTacticalTask[] {
  const { vocabAll } = resolveCurriculumPools(curriculum);
  const unitWords = vocabAll.filter((w) => w.sector === sector);
  const pool = unitWords.length >= 6 ? unitWords : vocabAll;

  const missedSet = new Set(missedIds || []);
  const missedOnes = (priorTasks || []).filter((t) => missedSet.has(t.id));
  const seenFingerprints = new Set<string>(
    (priorTasks || []).map((t) => t.fingerprint).filter((x): x is string => Boolean(x))
  );

  const mutatedMissed = shuffle(missedOnes).map((m, idx) =>
    mutateMissedTaskForRematch(m, sector, pool, vocabAll, idx, seenFingerprints, curriculum)
  );
  const freshPool = shuffle(buildStageCrateTasks(sector, stage, undefined, curriculum));
  const combined: UnifiedTacticalTask[] = [];
  const seenPrompts = new Set<string>();

  for (const t of [...mutatedMissed, ...freshPool]) {
    if (combined.length >= 3) break;
    const key = t.fingerprint || `${t.kind}:${t.prompt}`;
    if (seenPrompts.has(key)) continue;
    seenPrompts.add(key);
    combined.push({ ...t, id: `rematch-${combined.length}-${t.id}`, isIsomorphicRetest: true });
  }
  return combined.slice(0, 3);
}

/** Build 3-question Mandatory Rematch Gate for Range / Siege / Tower replays across productive transfer modalities! */
export function buildRangeRematchTasks(
  sector: SectorId,
  practicedWords?: VocabWord[],
  curriculum?: CurriculumSettings
): UnifiedTacticalTask[] {
  const { vocabAll } = resolveCurriculumPools(curriculum);
  const unitWords = vocabAll.filter((w) => w.sector === sector);
  const pool = unitWords.length >= 6 ? unitWords : vocabAll;
  const src = practicedWords && practicedWords.length >= 3 ? shuffle(practicedWords) : shuffle(pool);
  const w0 = src[0] || pool[0];
  const w1 = src[1] || pool[1] || w0;
  const w2 = src[2] || pool[2] || w0;
  return [
    makeTransferVocabTask(w0, pool, 301, 'audio_only', vocabAll, { isIsomorphicRetest: true }),
    makeTransferVocabTask(w1, pool, 302, 'context_cloze', vocabAll, { isIsomorphicRetest: true }),
    makeTransferVocabTask(w2, pool, 303, 'morph_form', vocabAll, { isIsomorphicRetest: true }),
  ];
}

/**
 * Build Escalating-Difficulty Skill Trial required to CLAIM a specific Skin / Equipment Upgrade!
 * Higher rarity = more questions + harder transfer / parametric task types!
 */
export function buildRewardClaimTrial(
  sector: SectorId,
  skinId: WeaponSkinId,
  curriculum?: CurriculumSettings
): UnifiedTacticalTask[] {
  const { vocabAll } = resolveCurriculumPools(curriculum);
  const unitWords = vocabAll.filter((w) => w.sector === sector);
  const pool = unitWords.length >= 6 ? unitWords : vocabAll;
  const words = shuffle(pool);
  const w0 = words[0] || VOCAB_LIST[0];
  const w1 = words[1] || w0;
  const w2 = words[2] || w1;
  const w3 = words[3] || w2;

  if (skinId === 'silver') {
    // Silver: 2 productive cross-modal vocab checks (blind audio + context cloze)
    return [
      makeTransferVocabTask(w0, pool, 101, 'audio_only', vocabAll),
      makeTransferVocabTask(w1, pool, 102, 'context_cloze', vocabAll),
    ];
  }
  if (skinId === 'purple') {
    // Purple: 3 fresh parametric grammar checks
    return getGrammarTasksForSector(sector, curriculum, 3).slice(0, 3);
  }
  if (skinId === 'gold') {
    // Gold: 4 balanced-shuffled listening + cloze + reading checks
    const lr = shuffle(getListeningAndReadingTasksForSector(sector, curriculum));
    return lr.slice(0, 4);
  }
  // Red (Mythic 大红): 5 hard comprehensive checks including spelling + parametric grammar + listening + reading + morph!
  const g = getGrammarTasksForSector(sector, curriculum, 2)[0];
  const lr = shuffle(getListeningAndReadingTasksForSector(sector, curriculum));
  return [
    makeSpellTask(w0, 201, pool),
    g,
    lr[0] || makeTransferVocabTask(w1, pool, 202, 'morph_form', vocabAll),
    lr[1] || makeTransferVocabTask(w2, pool, 203, 'audio_only', vocabAll),
    makeSpellTask(w3, 204, pool),
  ].filter(Boolean);
}

// Keep helper exported/reachable for smart distractor usage across callers
export function pickSmartSectorDistractors(
  target: VocabWord,
  pool: VocabWord[],
  count = 3,
  fallbackPool: VocabWord[] = VOCAB_LIST
): VocabWord[] {
  return pickSmartVocabDistractors(target, pool, count, { fallbackPool });
}

/** Assigns tactical supply types to the 8-10 crates so players always have Medkits, Ammo, Gear & enough Boss Shield Breakers! */
export function assignCrateSupplyTypes(count: number, stage: StageIndex): CrateSupplyType[] {
  const basePattern: CrateSupplyType[] =
    stage === 5
      ? [
          'ammo',
          'medkit',
          'shield_breaker',
          'gear',
          'shield_breaker',
          'medkit',
          'ammo',
          'shield_breaker',
          'shield_breaker',
          'mythic_vault',
        ]
      : stage === 3 || stage === 4
        ? [
            'ammo',
            'medkit',
            'shield_breaker',
            'gear',
            'ammo',
            'shield_breaker',
            'medkit',
            'shield_breaker',
            'mythic_vault',
          ]
        : stage === 2
          ? [
              'ammo',
              'medkit',
              'shield_breaker',
              'gear',
              'shield_breaker',
              'medkit',
              'shield_breaker',
              'mythic_vault',
            ]
          : [
              'ammo',
              'medkit',
              'shield_breaker',
              'gear',
              'ammo',
              'shield_breaker',
              'medkit',
              'mythic_vault',
            ];
  return Array.from({ length: count }, (_, i) => basePattern[i % basePattern.length]);
}
