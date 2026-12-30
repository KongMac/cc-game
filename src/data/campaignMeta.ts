import { SECTOR_MAP } from './sectors';
import { VOCAB_LIST } from './vocab';
import type { SignalCatcherDrill } from './listeningSignalCatcher';
import type {
  GrammarFormatMode,
  ParametricSentenceBuildItem,
  ParametricSentenceSurgeryItem,
} from '../engine/parametricGrammarEngine';
import type {
  SectorId,
  SkillDimension,
  StageIndex,
  VocabModality,
  VocabWord,
  WeaponSkinId,
} from '../types/game';
import { shuffleOptionsBalanced } from '../utils/antiMemorizeEngine';
import type { DialogueTurn } from '../utils/sound';

/**
 * Lightweight campaign stage metadata & spelling-option generator separated from
 * `campaignSystem.ts` so the Lobby 3D Range bundle NEVER pulls `exam-banks` (486 KB)
 * or `parametricGrammarEngine` (193 KB) until a player launches a sortie/trial.
 */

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

function shuffleLocal<T>(arr: T[]): T[] {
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
  if (
    n >= 4 &&
    subLower.endsWith('k') &&
    !subLower.endsWith('ck') &&
    VOWEL_SET.has(subLower[n - 2]) &&
    (n < 3 || !VOWEL_SET.has(subLower[n - 3]))
  ) {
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

  // 3. Transposing 2 adjacent middle letters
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
      shuffleLocal(buckets.suffix),
      shuffleLocal(buckets.doubleDrop),
      shuffleLocal(buckets.transpose),
      shuffleLocal(buckets.vowel),
    ];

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

      const topSlice = shuffleLocal(scored.slice(0, Math.min(10, scored.length)));
      for (const item of [...topSlice, ...scored.slice(10)]) {
        if (distractors.length >= 3) break;
        addDistractor(item.word);
      }
    }
  }

  const sh = shuffleOptionsBalanced([exact, ...distractors.slice(0, 3)], 0, `spell:${exactLower}`);
  return { options: sh.options, answerIndex: sh.answerIndex };
}
