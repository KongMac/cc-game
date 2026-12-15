import { CLOZE_PASSAGES } from './cloze';
import { GRAMMAR_QUESTIONS } from './grammar';
import { HAIDIAN_LISTENING_MISSIONS, PASSAGE_GRAMMAR_MISSIONS } from './haidianExam';
import { READING_PASSAGES } from './reading';
import { SECTOR_MAP } from './sectors';
import { VOCAB_LIST } from './vocab';
import type {
  PlayerState,
  SectorId,
  SkillDimension,
  StageIndex,
  VocabWord,
  WeaponSkinId,
} from '../types/game';
import type { DialogueTurn } from '../utils/sound';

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
    unlockTrack: '第1~2关 · 核心词突击',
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
    unlockTrack: '第3关 · 语法防线破译',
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
    unlockTrack: '第4关 · 无线电听读情报',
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
    trialDesc: '5 项终极综合+盲拼加密校验（≥4项通过）',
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
    effectTag: '+45 生命 · +40 护甲',
    colorHex: 0x2dd48a,
    cssColor: '#2dd48a',
    tagClass: 'tag-emerald',
    rewardCoins: 260,
  },
  ammo: {
    name: '穿甲弹药箱',
    lockLabel: '破解弹药锁',
    effectTag: '+55% 穿甲过载 18s · +25 护甲',
    colorHex: 0x38bdf8,
    cssColor: '#38bdf8',
    tagClass: 'tag-cyan',
    rewardCoins: 340,
  },
  gear: {
    name: '军械补给箱',
    lockLabel: '破解密文锁',
    effectTag: '装备芯片 · +450 哈夫币',
    colorHex: 0xa855f7,
    cssColor: '#c084fc',
    tagClass: 'tag-purple',
    rewardCoins: 450,
  },
  shield_breaker: {
    name: '破盾核心箱',
    lockLabel: '破解干扰锁',
    effectTag: '炸毁 Boss 1层护盾 · 暴露弱点 8s',
    colorHex: 0xf59e0b,
    cssColor: '#fbbf24',
    tagClass: 'tag-amber',
    rewardCoins: 560,
  },
  mythic_vault: {
    name: '绝密大红箱',
    lockLabel: '破解主库保险',
    effectTag: '大红珍宝 · 满甲满血 · 强力破盾',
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
  enemyCount: number;
  eliteCount: number;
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
      knowledgeFocus: `专攻：前半核心词库 (${half} 词高频识别与辨义)`,
      crateCount: 8,
      enemyCount: 5,
      eliteCount: 1,
      bossName: `${sec.unitLabel} · 先遣队长`,
      bossHp: 850,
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
      shortTitle: '2·突击',
      title: '第 2 关 · 纵深突击',
      knowledgeFocus: `专攻：后半核心词库 (${Math.max(1, unitWords.length - half)} 词) + 实战拼写`,
      crateCount: 8,
      enemyCount: 6,
      eliteCount: 2,
      bossName: `${sec.unitLabel} · 重装突击官`,
      bossHp: 1150,
      bossShieldLayers: 2,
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
      title: '第 3 关 · 核心语法防线',
      knowledgeFocus: `专攻单一语法：${sec.grammarTopic}`,
      crateCount: 9,
      enemyCount: 6,
      eliteCount: 2,
      bossName: `${sec.unitLabel} · 电磁机甲官`,
      bossHp: 1550,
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
      knowledgeFocus: `专攻：本单元无线电听力 + 语境填空 + 情报阅读`,
      crateCount: 9,
      enemyCount: 7,
      eliteCount: 2,
      bossName: `${sec.unitLabel} · 黑鹰通讯官`,
      bossHp: 1950,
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
      knowledgeFocus: `综合大考：词 + 拼 + 语法 + 听 + 读全维破盾决战！`,
      crateCount: 10,
      enemyCount: 7,
      eliteCount: 3,
      bossName: `${sec.unitLabel} · 终极霸主机甲`,
      bossHp: 2800,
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

function pickDistractorWords(target: VocabWord, pool: VocabWord[], count = 3): VocabWord[] {
  const primary = shuffle(
    pool.filter((w) => w.id !== target.id && w.word.toLowerCase() !== target.word.toLowerCase())
  ).slice(0, count);
  if (primary.length >= count) return primary;
  const fallback = shuffle(
    VOCAB_LIST.filter(
      (w) =>
        w.id !== target.id &&
        !primary.some((p) => p.id === w.id) &&
        w.word.toLowerCase() !== target.word.toLowerCase()
    )
  ).slice(0, count - primary.length);
  return [...primary, ...fallback];
}

function makeVocabAudioTask(word: VocabWord, pool: VocabWord[], idx: number): UnifiedTacticalTask {
  const opts = shuffle([word, ...pickDistractorWords(word, pool, 3)]);
  return {
    id: `t-va-${word.id}-${idx}`,
    kind: 'vocab_audio',
    dimension: 'vocab',
    vocabId: word.id,
    codename: '声纹密钥校验',
    prompt: word.word,
    ipa: word.ipa,
    audioText: word.word,
    options: opts.map((o) => o.zh),
    answerIndex: opts.findIndex((o) => o.id === word.id),
    explanation: `${word.word} ${word.ipa} (${word.pos} ${word.zh}) · ${word.tip}`,
    silentBeforeAnswer: false,
  };
}

function makeVocabSilentTask(word: VocabWord, pool: VocabWord[], idx: number): UnifiedTacticalTask {
  const opts = shuffle([word, ...pickDistractorWords(word, pool, 3)]);
  return {
    id: `t-vs-${word.id}-${idx}`,
    kind: 'vocab_silent',
    dimension: 'vocab',
    vocabId: word.id,
    codename: '静默密文校准',
    prompt: word.zh,
    subPrompt: word.pos,
    audioText: word.word, // Spoken ONLY after answering!
    options: opts.map((o) => o.word),
    answerIndex: opts.findIndex((o) => o.id === word.id),
    explanation: `${word.word} ${word.ipa}（${word.zh}）· ${word.tip}`,
    silentBeforeAnswer: true,
  };
}

function makeSpellTask(word: VocabWord, idx: number): UnifiedTacticalTask {
  return {
    id: `t-sp-${word.id}-${idx}`,
    kind: 'spell',
    dimension: 'vocab',
    vocabId: word.id,
    codename: '主库密码输入',
    prompt: word.zh,
    subPrompt: word.pos,
    audioText: word.word,
    ipa: word.ipa,
    spellTarget: word.word,
    hint: word.tip,
    explanation: `完整密钥：${word.word} ${word.ipa}（${word.zh}）`,
    silentBeforeAnswer: true,
  };
}

function getGrammarTasksForSector(sector: SectorId): UnifiedTacticalTask[] {
  const tasks: UnifiedTacticalTask[] = [];
  const unitGrammar = GRAMMAR_QUESTIONS.filter((q) => q.sector === sector);
  const gPool = unitGrammar.length >= 4 ? unitGrammar : GRAMMAR_QUESTIONS;

  gPool.forEach((g, idx) => {
    tasks.push({
      id: `t-gr-${g.id}-${idx}`,
      kind: 'grammar',
      dimension: 'grammar',
      codename: `逻辑锁 · ${g.tag}`,
      prompt: g.prompt,
      options: g.options,
      answerIndex: g.answerIndex,
      hint: g.formula,
      explanation: `${g.formula} — ${g.explanation}`,
      silentBeforeAnswer: true,
    });
  });

  // Also convert Passage Grammar blanks for this sector into focused tactical tasks!
  const pgMission = PASSAGE_GRAMMAR_MISSIONS.find((m) => m.sector === sector);
  if (pgMission) {
    const sentences = pgMission.template.split(/(?<=[.!?])\s+/);
    pgMission.blanks.forEach((bl, idx) => {
      const marker = `{{${bl.index}}}`;
      const matchSent = sentences.find((s) => s.includes(marker)) || pgMission.template.slice(0, 180);
      const displaySent = matchSent.replace(marker, bl.baseWord ? `________ (${bl.baseWord})` : '________');
      tasks.push({
        id: `t-pg-${pgMission.id}-${bl.index}-${idx}`,
        kind: 'spell',
        dimension: 'grammar',
        codename: '指令形态校准',
        prompt: displaySent,
        subPrompt: bl.baseWord ? `填入 ${bl.baseWord} 的正确形态` : '填入 1 个功能词 (a/the/in/to/and/if...)',
        spellTarget: bl.displayAnswer,
        acceptedAnswers: bl.acceptedAnswers,
        hint: bl.formula,
        explanation: `正确答案：${bl.displayAnswer} · ${bl.formula}`,
        silentBeforeAnswer: true,
      });
    });
  }

  return tasks;
}

function getListeningAndReadingTasksForSector(sector: SectorId): UnifiedTacticalTask[] {
  const tasks: UnifiedTacticalTask[] = [];

  // 1. Authentic Haidian Listening Choice Questions
  const lm = HAIDIAN_LISTENING_MISSIONS.find((m) => m.sector === sector) || HAIDIAN_LISTENING_MISSIONS[0];
  if (lm) {
    lm.choiceQuestions.forEach((q, idx) => {
      tasks.push({
        id: `t-ls-${lm.id}-${q.id}-${idx}`,
        kind: 'listening',
        dimension: 'listening',
        codename: '无线电截获解码',
        prompt: q.prompt,
        subPrompt: lm.sceneTitle,
        dialogueTurns: lm.dialogue,
        options: [...q.options],
        answerIndex: q.answerIndex,
        hint: q.tip,
        explanation: q.tip,
        silentBeforeAnswer: false,
      });
    });
  }

  // 2. Contextual Cloze Blanks (short focused 2-sentence context excerpt!)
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
      tasks.push({
        id: `t-cl-${cp.id}-${bl.index}-${idx}`,
        kind: 'cloze',
        dimension: 'cloze',
        codename: '截获密文补全',
        prompt: '根据上下文线索选择最匹配的词项：',
        passageExcerpt: excerpt,
        options: bl.options,
        answerIndex: bl.answerIndex,
        hint: `关键线索：${bl.clueText}`,
        explanation: bl.explanation,
        silentBeforeAnswer: true,
      });
    });
  }

  // 3. Micro-Reading Comprehension (focused evidence window!)
  const rp = READING_PASSAGES.find((r) => r.sector === sector) || READING_PASSAGES[0];
  if (rp) {
    rp.questions.forEach((q, idx) => {
      const evIdx = Math.max(0, Math.min(rp.sentences.length - 1, q.evidenceSentenceIndex));
      const start = Math.max(0, evIdx - 1);
      const end = Math.min(rp.sentences.length, evIdx + 2);
      const excerpt = rp.sentences.slice(start, end).join(' ');
      tasks.push({
        id: `t-rd-${rp.id}-${q.id}-${idx}`,
        kind: 'reading',
        dimension: 'reading',
        codename: '战地情报研判',
        prompt: q.prompt,
        passageExcerpt: excerpt,
        options: q.options,
        answerIndex: q.answerIndex,
        explanation: q.explanation,
        silentBeforeAnswer: true,
      });
    });
  }

  return tasks;
}

/**
 * Generates strictly topic-focused crate tasks for a specific Campaign Stage (1-5).
 * Stages 1-4 stay tightly focused on ONE knowledge topic; Stage 5 Boss mixes ALL unit skills!
 */
export function buildStageCrateTasks(
  sector: SectorId,
  stage: StageIndex,
  customWords?: VocabWord[]
): UnifiedTacticalTask[] {
  const unitWords = VOCAB_LIST.filter((w) => w.sector === sector);
  const pool = unitWords.length >= 6 ? unitWords : VOCAB_LIST;
  const half = Math.ceil(pool.length / 2);
  const groupA = customWords && customWords.length > 0 ? customWords : pool.slice(0, half);
  const groupB = customWords && customWords.length > 0 ? customWords : pool.slice(half);

  if (stage === 1) {
    // Stage 1: Focused Core Words Group A (8 crates: alternating audio & silent, 1 final vault spell)
    const picked = shuffle(groupA.length >= 8 ? groupA : pool).slice(0, 8);
    return picked.map((w, i) => {
      if (i === 7) return makeSpellTask(w, i);
      return i % 2 === 0 ? makeVocabAudioTask(w, pool, i) : makeVocabSilentTask(w, pool, i);
    });
  }

  if (stage === 2) {
    // Stage 2: Focused Core Words Group B + Active Spelling (8 crates: 3 spelling vaults + 5 recognition)
    const picked = shuffle(groupB.length >= 8 ? groupB : pool).slice(0, 8);
    return picked.map((w, i) => {
      if (i === 2 || i === 5 || i === 7) return makeSpellTask(w, i);
      return i % 2 === 0 ? makeVocabSilentTask(w, pool, i) : makeVocabAudioTask(w, pool, i);
    });
  }

  if (stage === 3) {
    // Stage 3: Strictly focused on THIS unit's core Grammar Rule (9 crates!)
    const gTasks = shuffle(getGrammarTasksForSector(sector));
    const out: UnifiedTacticalTask[] = [];
    for (let i = 0; i < 9; i++) {
      out.push(gTasks[i % gTasks.length]);
    }
    return out;
  }

  if (stage === 4) {
    // Stage 4: Strictly focused on THIS unit's Listening + Context Cloze + Micro-Reading (9 crates!)
    const lrTasks = shuffle(getListeningAndReadingTasksForSector(sector));
    const out: UnifiedTacticalTask[] = [];
    for (let i = 0; i < 9; i++) {
      out.push(lrTasks[i % lrTasks.length]);
    }
    return out;
  }

  // Stage 5: SECTOR BOSS FINALE — Comprehensive Unit Mastery across 10 crates!
  const pickedWords = shuffle(pool).slice(0, 4);
  const gTasks = shuffle(getGrammarTasksForSector(sector)).slice(0, 3);
  const lrTasks = shuffle(getListeningAndReadingTasksForSector(sector)).slice(0, 3);
  const bossMix: UnifiedTacticalTask[] = [
    makeVocabAudioTask(pickedWords[0], pool, 0),
    makeVocabSilentTask(pickedWords[1], pool, 1),
    ...gTasks.slice(0, 2),
    ...lrTasks.slice(0, 2),
    makeSpellTask(pickedWords[2], 6),
    gTasks[2] || makeVocabSilentTask(pickedWords[3], pool, 7),
    lrTasks[2] || makeVocabAudioTask(pickedWords[3], pool, 8),
    makeSpellTask(pickedWords[3], 9),
  ];
  return bossMix.slice(0, 10);
}

/** Build 3-question Mandatory Pre-Stage Review drawn directly from the PREVIOUS stage's topic! */
export function buildPreStageReviewTasks(sector: SectorId, prevStage: StageIndex): UnifiedTacticalTask[] {
  const prevPool = buildStageCrateTasks(sector, prevStage);
  // Pick 3 crisp non-duplicate tasks from the previous stage (avoid long passage duplicates)
  return shuffle(prevPool).slice(0, 3);
}

/**
 * Build Escalating-Difficulty Skill Trial required to CLAIM a specific Skin / Equipment Upgrade!
 * Higher rarity = more questions + harder task types!
 */
export function buildRewardClaimTrial(sector: SectorId, skinId: WeaponSkinId): UnifiedTacticalTask[] {
  const unitWords = VOCAB_LIST.filter((w) => w.sector === sector);
  const pool = unitWords.length >= 6 ? unitWords : VOCAB_LIST;
  const words = shuffle(pool);

  if (skinId === 'silver') {
    // Silver: 2 focused vocab checks (1 silent zh->en + 1 audio en->zh)
    return [makeVocabSilentTask(words[0], pool, 101), makeVocabAudioTask(words[1], pool, 102)];
  }
  if (skinId === 'purple') {
    // Purple: 3 unit grammar checks
    return shuffle(getGrammarTasksForSector(sector).filter((t) => t.kind === 'grammar')).slice(0, 3);
  }
  if (skinId === 'gold') {
    // Gold: 4 unit listening + cloze + reading checks
    const lr = shuffle(getListeningAndReadingTasksForSector(sector));
    return lr.slice(0, 4);
  }
  // Red (Mythic 大红): 5 hard comprehensive checks including 2 blind spellings + grammar + listening + reading!
  const g = shuffle(getGrammarTasksForSector(sector))[0];
  const lr = shuffle(getListeningAndReadingTasksForSector(sector));
  return [
    makeSpellTask(words[0], 201),
    g,
    lr[0] || makeVocabSilentTask(words[1], pool, 202),
    lr[1] || makeVocabAudioTask(words[2], pool, 203),
    makeSpellTask(words[3] || words[1], 204),
  ].filter(Boolean);
}

/** Assigns tactical supply types to the 8-10 crates so players always have Medkits, Ammo, Gear & Boss Shield Breakers! */
export function assignCrateSupplyTypes(count: number, stage: StageIndex): CrateSupplyType[] {
  const basePattern: CrateSupplyType[] =
    stage === 5
      ? [
          'medkit',
          'ammo',
          'shield_breaker',
          'gear',
          'medkit',
          'shield_breaker',
          'ammo',
          'shield_breaker',
          'medkit',
          'mythic_vault',
        ]
      : [
          'medkit',
          'ammo',
          'gear',
          'shield_breaker',
          'medkit',
          'ammo',
          'shield_breaker',
          'mythic_vault',
          'gear',
          'medkit',
        ];
  return Array.from({ length: count }, (_, i) => basePattern[i % basePattern.length]);
}
