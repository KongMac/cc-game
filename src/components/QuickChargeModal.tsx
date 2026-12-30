import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Crosshair,
  Headphones,
  RotateCcw,
  Shield,
  Sparkles,
  Volume2,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { CLOZE_PASSAGES } from '../data/cloze';
import {
  SIGNAL_CATCHER_DRILLS,
  getRecommendedSpeedForGradeBand,
  type SignalCatcherDrill,
} from '../data/listeningSignalCatcher';
import {
  LOADOUT_SLOT_META,
  chargeLoadoutSlot,
  recordDailySkillActivity,
  type ChargeLoadoutResult,
  type LoadoutSlotId,
} from '../data/tacticalLoadoutEngine';
import { GUIDED_SENTENCE_FRAMES_BY_SECTOR, WRITING_MISSIONS } from '../data/writing';
import {
  resolveModuleIdForUnit,
  synthesizeParametricGrammarQuestion,
  synthesizeSentenceBuildTask,
  synthesizeSentenceSurgeryTask,
  type GradeBand,
  type ParametricGrammarItem,
  type ParametricSentenceBuildItem,
  type ParametricSentenceSurgeryItem,
  type SentenceChunkOption,
} from '../engine/parametricGrammarEngine';
import type { ClozePassage, SectorId } from '../types/game';
import { recordDynamicMutationServed, shuffleOptionsBalanced } from '../utils/antiMemorizeEngine';
import {
  buildReasoningProbe,
  evaluateAnswerAuthenticity,
  recordTrueMasteryEvidence,
  type DeepMasteryModality,
  type ReasoningProbeSpec,
} from '../utils/deepMasteryEngine';
import { isWeChatMpLearningMode } from '../utils/mpCompliance';
import { SFX, playListeningTrack, speakEnglish, stopSpeech } from '../utils/sound';

export interface QuickChargeModalProps {
  accountId: string;
  slotId: LoadoutSlotId;
  unitId: SectorId;
  gradeBand: GradeBand;
  speechRate: number;
  onClose: () => void;
  onChargeComplete: (slotId: LoadoutSlotId, launchSandboxAfter: boolean) => void;
}

type QuickChargeItem =
  | {
      kind: 'sentence_build';
      id: string;
      badge: string;
      task: ParametricSentenceBuildItem;
      isIsomorphicTwin?: boolean;
    }
  | {
      kind: 'sentence_surgery';
      id: string;
      badge: string;
      task: ParametricSentenceSurgeryItem;
      isIsomorphicTwin?: boolean;
    }
  | {
      kind: 'choice';
      id: string;
      badge: string;
      prompt: string;
      subPrompt?: string;
      options: [string, string, string, string];
      answerIndex: number;
      explanation: string;
      speakAfterText?: string;
      conceptKey?: string;
      conceptLabel?: string;
      ruleHint?: string;
      isIsomorphicTwin?: boolean;
    }
  | {
      kind: 'signal_catcher';
      id: string;
      badge: string;
      drill: SignalCatcherDrill;
      options: [string, string, string, string];
      answerIndex: number;
      isIsomorphicTwin?: boolean;
    };

interface ChinglishPair {
  zhIntent: string;
  chinglish: string;
  idiomatic: string;
  distractors: [string, string];
  tip: string;
}

const CHINGLISH_UPGRADE_BANK: readonly ChinglishPair[] = [
  {
    zhIntent: '虽然路途很远，但我们依然坚持走到了终点。',
    chinglish: 'Although the road was far, but we kept walking.',
    idiomatic: 'Although the road was far, we kept walking to the end.',
    distractors: [
      'Because the road was far, so we kept walking to the end.',
      'Although the road was far, and we keep walking yesterday.',
    ],
    tip: '英文中 although 与 but 绝对不能同时出现在同一句里。',
  },
  {
    zhIntent: '我非常喜欢和团队一起在周末徒步。',
    chinglish: 'I very like hiking with my team on weekends.',
    idiomatic: 'I like hiking with my team on weekends very much.',
    distractors: [
      'I very much like to hiking with my team on weekends.',
      'I am very like hiking with my team on weekends.',
    ],
    tip: '副词 very 不能直接修饰动词 like，地道表达把 very much 放在句尾。',
  },
  {
    zhIntent: '每天早读花了我二十分钟时间。',
    chinglish: 'Morning reading spent me twenty minutes every day.',
    idiomatic: 'It took me twenty minutes to read aloud every morning.',
    distractors: [
      'It spent me twenty minutes reading aloud every morning.',
      'I took twenty minutes to reading aloud every morning.',
    ],
    tip: '物/It 作主语用 It takes sb. + time + to do；人作主语才用 sb. spends + time + doing。',
  },
  {
    zhIntent: '昨天晚上十点我们终于安全到达了营地。',
    chinglish: 'We finally arrived the camp safely at 10 p.m.',
    idiomatic: 'We finally arrived at the camp safely at 10 p.m.',
    distractors: [
      'We finally reached to the camp safely at 10 p.m.',
      'We finally got the camp safely at 10 p.m.',
    ],
    tip: 'arrive 是不及物动词，到达小地点用 arrive at，大地点用 arrive in；reach 直接加地点不加 to。',
  },
  {
    zhIntent: '下周校园里将会有一场科技展示活动。',
    chinglish: 'There will have a science show on campus next week.',
    idiomatic: 'There will be a science show on campus next week.',
    distractors: [
      'There is going to have a science show on campus next week.',
      'There has a science show on campus next week.',
    ],
    tip: 'There be 句型的将来时必须是 there will be 或 there is going to be，严禁出现 there have。',
  },
  {
    zhIntent: '坚持复盘让我取得了更大的进步。',
    chinglish: 'Keep reviewing made me to get bigger progress.',
    idiomatic: 'Keeping reviewing helped me make greater progress.',
    distractors: [
      'Keep reviewing let me making great progresses.',
      'To keep review made me got great progress.',
    ],
    tip: 'progress 是不可数名词，搭配动词 make（make progress），且 make/let 后接动词原形不加 to。',
  },
];

function fillOtherClozeBlanks(
  text: string,
  passage: ClozePassage,
  targetBlankIdx: number
): string {
  let out = text;
  for (const other of passage.blanks) {
    if (other.index === targetBlankIdx) continue;
    const answer = other.options[other.answerIndex] ?? '';
    out = out.replace(new RegExp(`\\{\\{${other.index}\\}\\}`, 'g'), answer);
  }
  return out.replace(new RegExp(`\\{\\{${targetBlankIdx}\\}\\}`, 'g'), '____');
}

function extractClozeSentenceWindow(passage: ClozePassage, blankIdx: number): string {
  const token = `{{${blankIdx}}}`;
  const sentences = passage.template
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const hitIdx = sentences.findIndex((s) => s.includes(token));
  if (hitIdx < 0) {
    return fillOtherClozeBlanks(passage.template, passage, blankIdx);
  }

  const targetBlank = passage.blanks.find((b) => b.index === blankIdx);
  const clueLower = (targetBlank?.clueText || '').trim().toLowerCase();
  const hitFilled = fillOtherClozeBlanks(sentences[hitIdx], passage, blankIdx);
  const isShort = hitFilled.length < 85;
  const startsWithContextAnchor =
    /^[“"'‘]?(?:____|However|It|He|She|They|This|That|These|Those|At first|Then|So|Although|But|Therefore|Finally|Second|Third|Next|After|Yes|No|Sure|Without)\b/i.test(
      hitFilled.trim()
    );
  const clueMissingFromHit =
    Boolean(clueLower) && !hitFilled.toLowerCase().includes(clueLower);

  let startIdx = hitIdx;
  let endIdx = hitIdx;

  if (hitIdx > 0) {
    const prevFilled = fillOtherClozeBlanks(sentences[hitIdx - 1], passage, blankIdx);
    const clueInPrev = clueMissingFromHit && prevFilled.toLowerCase().includes(clueLower);
    if (isShort || startsWithContextAnchor || clueInPrev) {
      startIdx = hitIdx - 1;
      if (startIdx > 0 && sentences[startIdx].length < 24) {
        startIdx -= 1;
      }
    }
  }

  if (hitIdx + 1 < sentences.length) {
    const nextFilled = fillOtherClozeBlanks(sentences[hitIdx + 1], passage, blankIdx);
    const clueInNext = clueMissingFromHit && nextFilled.toLowerCase().includes(clueLower);
    if ((startIdx === hitIdx && isShort) || clueInNext) {
      endIdx = hitIdx + 1;
    }
  }

  return fillOtherClozeBlanks(
    sentences.slice(startIdx, endIdx + 1).join(' '),
    passage,
    blankIdx
  );
}

function renderInlineBlankText(text: string) {
  return text.split(/(_{3,})/g).map((segment, segIdx) =>
    /^_{3,}$/.test(segment) ? (
      <span
        key={segIdx}
        className="range-blank-slot"
        style={{
          display: 'inline-block',
          padding: '1px 10px',
          margin: '0 3px',
          borderRadius: 4,
          borderBottom: '2px solid #E2A93B',
          background: 'rgba(226, 169, 59, 0.16)',
          color: '#FDE68A',
          fontFamily: 'var(--font-mono)',
          fontWeight: 800,
          letterSpacing: '0.06em',
          verticalAlign: 'baseline',
        }}
      >
        ____
      </span>
    ) : (
      <span key={segIdx}>{segment}</span>
    )
  );
}

function buildQuickChargeItems(
  accountId: string,
  slotId: LoadoutSlotId,
  unitId: SectorId,
  gradeBand: GradeBand
): QuickChargeItem[] {
  const seedBase = Date.now() & 0xffffff;
  const moduleId = resolveModuleIdForUnit(unitId);

  if (slotId === 'barrel_grammar') {
    const buildTask = synthesizeSentenceBuildTask(moduleId, {
      gradeBand,
      seed: seedBase + 11,
    });
    const surgeryTask = synthesizeSentenceSurgeryTask(moduleId, {
      gradeBand,
      seed: seedBase + 29,
    });
    const flipQ: ParametricGrammarItem = synthesizeParametricGrammarQuestion(moduleId, {
      preferFormat: 'polarity_flip',
      seed: seedBase + 47,
    });
    const flipBalanced = shuffleOptionsBalanced(
      flipQ.options,
      flipQ.answerIndex,
      `qc-gram:${flipQ.ruleId}`
    );
    recordDynamicMutationServed(accountId, 3);
    return [
      {
        kind: 'sentence_build',
        id: buildTask.id,
        badge: '词块拼句 · 避开陷阱块',
        task: buildTask,
      },
      {
        kind: 'sentence_surgery',
        id: surgeryTask.id,
        badge: '病句微创 · 定位并修复',
        task: surgeryTask,
      },
      {
        kind: 'choice',
        id: flipQ.id,
        badge: '句式转换 · 极性实操',
        prompt: flipQ.prompt,
        subPrompt: `核心规则：${flipQ.ruleLabel}`,
        options: flipBalanced.options,
        answerIndex: flipBalanced.answerIndex,
        explanation: flipQ.explanation,
      },
    ];
  }

  if (slotId === 'radar_listening') {
    const unitNorm = unitId.toLowerCase();
    const bandMatches = SIGNAL_CATCHER_DRILLS.filter((d) => d.gradeBand === gradeBand);
    const pool = bandMatches.length >= 3 ? bandMatches : SIGNAL_CATCHER_DRILLS;
    const unitFirst = pool.filter((d) => d.unitId.toLowerCase() === unitNorm);
    const others = pool.filter((d) => d.unitId.toLowerCase() !== unitNorm);
    const rotatedOthers =
      others.length > 0
        ? [...others.slice(seedBase % others.length), ...others.slice(0, seedBase % others.length)]
        : [];
    const selected = [...unitFirst, ...rotatedOthers].slice(0, 3);
    recordDynamicMutationServed(accountId, selected.length);
    return selected.map((drill, idx) => {
      const balanced = shuffleOptionsBalanced(
        drill.signalChoices,
        drill.correctIndex,
        `qc-sig:${drill.id}:${idx}`
      );
      return {
        kind: 'signal_catcher',
        id: `${drill.id}-${idx}`,
        badge: `声呐抓听 · ${drill.accent === 'UK' ? '英音' : '美音'} · ${drill.trapLabel}`,
        drill,
        options: balanced.options,
        answerIndex: balanced.answerIndex,
      };
    });
  }

  if (slotId === 'optic_reading') {
    const primaryPassage =
      CLOZE_PASSAGES.find((p) => p.sector === unitId) || CLOZE_PASSAGES[0];
    const fallbackPassage =
      CLOZE_PASSAGES.find((p) => p.sector !== primaryPassage.sector) || CLOZE_PASSAGES[0];
    const allEntries = [
      ...primaryPassage.blanks.map((b) => ({ passage: primaryPassage, blank: b })),
      ...fallbackPassage.blanks.map((b) => ({ passage: fallbackPassage, blank: b })),
    ];
    const offset = primaryPassage.blanks.length > 3 ? seedBase % primaryPassage.blanks.length : 0;
    const picked = [];
    for (let i = 0; i < 3 && i < allEntries.length; i += 1) {
      picked.push(allEntries[(offset + i) % primaryPassage.blanks.length] || allEntries[i]);
    }
    recordDynamicMutationServed(accountId, picked.length);
    return picked.map(({ passage, blank }, idx) => {
      const balanced = shuffleOptionsBalanced(
        blank.options,
        blank.answerIndex,
        `qc-cloze:${passage.id}:${blank.index}`
      );
      return {
        kind: 'choice',
        id: `qc-cloze-${passage.id}-${blank.index}-${idx}`,
        badge: `密文语境判读 · ${passage.title}`,
        prompt: extractClozeSentenceWindow(passage, blank.index),
        subPrompt: `线索定位：留意上下文逻辑与搭配（提示词：${blank.clueText}）`,
        options: balanced.options,
        answerIndex: balanced.answerIndex,
        explanation: blank.explanation,
      };
    });
  }

  // core_writing: 2 Chinglish-vs-Idiomatic upgrades + 1 Guided Sentence Branch selection (zero typing!)
  const items: QuickChargeItem[] = [];
  const startIdx = seedBase % CHINGLISH_UPGRADE_BANK.length;
  for (let i = 0; i < 2; i += 1) {
    const pair = CHINGLISH_UPGRADE_BANK[(startIdx + i) % CHINGLISH_UPGRADE_BANK.length];
    const rawOpts: [string, string, string, string] = [
      pair.idiomatic,
      pair.chinglish,
      pair.distractors[0],
      pair.distractors[1],
    ];
    const balanced = shuffleOptionsBalanced(rawOpts, 0, `qc-wr-ch:${startIdx + i}`);
    items.push({
      kind: 'choice',
      id: `qc-wr-chinglish-${startIdx + i}`,
      badge: '地道升格 · 告别中式英语',
      prompt: `选出最地道的英文表达：「${pair.zhIntent}」`,
      subPrompt: '排查中式直译与动词搭配误区，锁定满分标准句',
      options: balanced.options,
      answerIndex: balanced.answerIndex,
      explanation: `${pair.tip} 标准句：${pair.idiomatic}`,
      speakAfterText: pair.idiomatic,
    });
  }

  const sectorFrames =
    GUIDED_SENTENCE_FRAMES_BY_SECTOR[unitId] || GUIDED_SENTENCE_FRAMES_BY_SECTOR.U1 || [];
  const mission = WRITING_MISSIONS.find((m) => m.sector === unitId) || WRITING_MISSIONS[0];
  const upgradePool = mission?.intlUpgrades || [];

  if (upgradePool.length >= 1) {
    const up = upgradePool[seedBase % upgradePool.length];
    const otherFrame = sectorFrames[0];
    const altGood = otherFrame?.branches[0]?.en || 'I think this plan is very good for me.';
    const rawOpts: [string, string, string, string] = [
      up.upgraded,
      up.basic,
      `Very ${up.basic.toLowerCase()}`,
      altGood === up.upgraded ? 'It is very very good and nice.' : altGood,
    ];
    const balanced = shuffleOptionsBalanced(rawOpts, 0, `qc-wr-up:${unitId}`);
    items.push({
      kind: 'choice',
      id: `qc-wr-upgrade-${unitId}`,
      badge: '电报金句 · 高阶表达选配',
      prompt: `想表达「${up.zh}」，哪一句最具高阶书面表现力？`,
      subPrompt: `对比基础版「${up.basic}」，选出自然地道的高分进阶表达`,
      options: balanced.options,
      answerIndex: balanced.answerIndex,
      explanation: `高阶升格句：${up.upgraded}（替代平淡的基础表达：${up.basic}）`,
      speakAfterText: up.upgraded,
    });
  } else {
    const thirdPair = CHINGLISH_UPGRADE_BANK[(startIdx + 2) % CHINGLISH_UPGRADE_BANK.length];
    const rawOpts: [string, string, string, string] = [
      thirdPair.idiomatic,
      thirdPair.chinglish,
      thirdPair.distractors[0],
      thirdPair.distractors[1],
    ];
    const balanced = shuffleOptionsBalanced(rawOpts, 0, `qc-wr-ch:${startIdx + 2}`);
    items.push({
      kind: 'choice',
      id: `qc-wr-chinglish-${startIdx + 2}`,
      badge: '电报升格 · 精准句型选配',
      prompt: `选出最地道的英文表达：「${thirdPair.zhIntent}」`,
      subPrompt: '排查常见语法误区，锁定地道英文表达',
      options: balanced.options,
      answerIndex: balanced.answerIndex,
      explanation: `${thirdPair.tip} 标准句：${thirdPair.idiomatic}`,
      speakAfterText: thirdPair.idiomatic,
    });
  }

  recordDynamicMutationServed(accountId, items.length);
  return items;
}

function buildQuickChargeIsomorphicTwin(
  accountId: string,
  slotId: LoadoutSlotId,
  unitId: SectorId,
  gradeBand: GradeBand,
  nonce: number
): QuickChargeItem {
  const seed = ((Date.now() & 0xffffff) + nonce * 131) >>> 0;
  const moduleId = resolveModuleIdForUnit(unitId);

  if (slotId === 'barrel_grammar') {
    const q = synthesizeParametricGrammarQuestion(moduleId, {
      preferFormat: nonce % 2 === 0 ? 'mini_dialogue' : 'error_spot',
      seed,
    });
    const balanced = shuffleOptionsBalanced(q.options, q.answerIndex, `qc-twin-g:${q.ruleId}:${nonce}`);
    recordDynamicMutationServed(accountId, 1);
    return {
      kind: 'choice',
      id: `qc-twin-${q.id}-${nonce}`,
      badge: '换壳实证题 · 同考点新情景验证',
      prompt: q.prompt,
      subPrompt: `换壳检验：${q.ruleLabel}`,
      options: balanced.options,
      answerIndex: balanced.answerIndex,
      explanation: q.explanation,
      conceptKey: `grammar:${q.ruleId}`,
      conceptLabel: q.ruleLabel,
      ruleHint: `${q.ruleLabel} ${q.explanation}`,
      isIsomorphicTwin: true,
    };
  }

  if (slotId === 'radar_listening') {
    const pool = SIGNAL_CATCHER_DRILLS.filter((d) => d.gradeBand === gradeBand);
    const effective = pool.length > 0 ? pool : SIGNAL_CATCHER_DRILLS;
    const drill = effective[seed % effective.length];
    const balanced = shuffleOptionsBalanced(
      drill.signalChoices,
      drill.correctIndex,
      `qc-twin-sig:${drill.id}:${nonce}`
    );
    recordDynamicMutationServed(accountId, 1);
    return {
      kind: 'signal_catcher',
      id: `qc-twin-sig-${drill.id}-${nonce}`,
      badge: `换壳实证抓听 · ${drill.trapLabel}`,
      drill,
      options: balanced.options,
      answerIndex: balanced.answerIndex,
      isIsomorphicTwin: true,
    };
  }

  if (slotId === 'optic_reading') {
    const passage =
      CLOZE_PASSAGES.find((p) => p.sector !== unitId) || CLOZE_PASSAGES[0];
    const blank = passage.blanks[seed % passage.blanks.length];
    const balanced = shuffleOptionsBalanced(
      blank.options,
      blank.answerIndex,
      `qc-twin-cl:${passage.id}:${blank.index}:${nonce}`
    );
    recordDynamicMutationServed(accountId, 1);
    return {
      kind: 'choice',
      id: `qc-twin-cl-${passage.id}-${blank.index}-${nonce}`,
      badge: '换壳实证题 · 语境迁移判读',
      prompt: extractClozeSentenceWindow(passage, blank.index),
      subPrompt: `线索定位：${blank.clueText}`,
      options: balanced.options,
      answerIndex: balanced.answerIndex,
      explanation: blank.explanation,
      conceptKey: `reading:${passage.id}:${blank.index}`,
      conceptLabel: `${passage.title} 语境推演`,
      ruleHint: blank.explanation,
      isIsomorphicTwin: true,
    };
  }

  const pair = CHINGLISH_UPGRADE_BANK[seed % CHINGLISH_UPGRADE_BANK.length];
  const balanced = shuffleOptionsBalanced(
    [pair.idiomatic, pair.chinglish, pair.distractors[0], pair.distractors[1]],
    0,
    `qc-twin-wr:${nonce}`
  );
  recordDynamicMutationServed(accountId, 1);
  return {
    kind: 'choice',
    id: `qc-twin-wr-${seed}-${nonce}`,
    badge: '换壳实证题 · 地道句式再验',
    prompt: `选出最地道的英文表达：「${pair.zhIntent}」`,
    subPrompt: '换壳迁移验证：排除中式直译干扰项',
    options: balanced.options,
    answerIndex: balanced.answerIndex,
    explanation: `${pair.tip} 标准句：${pair.idiomatic}`,
    speakAfterText: pair.idiomatic,
    conceptKey: `writing:chinglish:${seed % CHINGLISH_UPGRADE_BANK.length}`,
    conceptLabel: '地道表达升格',
    ruleHint: pair.tip,
    isIsomorphicTwin: true,
  };
}

interface ActiveReasoningProbeState {
  probe: ReasoningProbeSpec;
  conceptKey: string;
  conceptLabel: string;
  modality: DeepMasteryModality;
  responseMs: number;
  flaggedFastGuess: boolean;
  reasonText?: string;
  isIsomorphicTwin?: boolean;
  chosenIdx: number | null;
  passed: boolean | null;
  twinAppended?: boolean;
}

export function QuickChargeModal({
  accountId,
  slotId,
  unitId,
  gradeBand,
  speechRate,
  onClose,
  onChargeComplete,
}: QuickChargeModalProps) {
  const mpLearning = isWeChatMpLearningMode();
  const meta = LOADOUT_SLOT_META[slotId];
  const slotDisplayName = mpLearning ? meta.mpName : meta.name;

  const [items, setItems] = useState<QuickChargeItem[]>(() =>
    buildQuickChargeItems(accountId, slotId, unitId, gradeBand)
  );
  const [stepIdx, setStepIdx] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [twinsAddedCount, setTwinsAddedCount] = useState(0);
  const [feedback, setFeedback] = useState<null | {
    ok: boolean;
    message: string;
    detail: string;
    chosenIdx?: number;
  }>(null);
  const [activeProbe, setActiveProbe] = useState<ActiveReasoningProbeState | null>(null);

  // Per-question response timing ref (stamped in effect for React Compiler purity)
  const questionStartedAtRef = useRef<number>(0);

  // Sentence Build interactive tray state
  const [pickedChunks, setPickedChunks] = useState<SentenceChunkOption[]>([]);

  // Sentence Surgery 2-step state (Step 1: tap bug token -> Step 2: pick fix chip)
  const [surgeryBugFound, setSurgeryBugFound] = useState(false);
  const [surgeryWrongTokenIdx, setSurgeryWrongTokenIdx] = useState<number | null>(null);

  // Audio playback state for Signal Catcher
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  // Completion state
  const [chargeResult, setChargeResult] = useState<ChargeLoadoutResult | null>(null);

  const currentItem = items[stepIdx];
  const effectiveAudioRate = Math.max(
    0.75,
    Math.min(1.18, speechRate || getRecommendedSpeedForGradeBand(gradeBand))
  );

  useEffect(() => {
    questionStartedAtRef.current =
      typeof performance !== 'undefined' ? performance.now() : Date.now();
  }, [stepIdx]);

  const getElapsedMs = () => {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const start = questionStartedAtRef.current || now;
    return Math.max(120, Math.round(now - start));
  };

  const resetQuestionTimer = () => {
    questionStartedAtRef.current =
      typeof performance !== 'undefined' ? performance.now() : Date.now();
  };

  const playSignalDrillAudio = useCallback(
    (drill: SignalCatcherDrill) => {
      SFX.examChime();
      setIsPlayingAudio(true);
      playListeningTrack(drill.id, drill.dialogueTurns, {
        rate: effectiveAudioRate,
        onEnd: () => setIsPlayingAudio(false),
      });
    },
    [effectiveAudioRate]
  );

  // Auto-play neural MP3 when entering a signal_catcher step
  useEffect(() => {
    if (chargeResult || !currentItem || currentItem.kind !== 'signal_catcher') return;
    const timer = window.setTimeout(() => {
      playSignalDrillAudio(currentItem.drill);
    }, 220);
    return () => {
      window.clearTimeout(timer);
      stopSpeech();
      setIsPlayingAudio(false);
    };
  }, [stepIdx, currentItem, chargeResult, playSignalDrillAudio]);

  useEffect(() => {
    return () => {
      stopSpeech();
    };
  }, []);

  const finishCharge = useCallback(
    (finalCorrect: number) => {
      stopSpeech();
      const xpGain = 35 + finalCorrect * 5;
      const res = chargeLoadoutSlot(accountId, slotId, xpGain);
      recordDailySkillActivity(accountId, meta.dimension, items.length);
      setChargeResult(res);
      SFX.attachmentInstall();
    },
    [accountId, slotId, meta.dimension, items.length]
  );

  const advanceStep = useCallback(() => {
    stopSpeech();
    setIsPlayingAudio(false);
    const nextIdx = stepIdx + 1;
    if (nextIdx >= items.length) {
      finishCharge(correctCount);
      return;
    }
    setStepIdx(nextIdx);
    setFeedback(null);
    setActiveProbe(null);
    setPickedChunks([]);
    setSurgeryBugFound(false);
    setSurgeryWrongTokenIdx(null);
    resetQuestionTimer();
  }, [stepIdx, items.length, finishCharge, correctCount]);

  const evaluateAndMaybeProbe = (params: {
    conceptKey: string;
    conceptLabel: string;
    promptLength: number;
    chosenIndex: number;
    isCorrect: boolean;
    modality: DeepMasteryModality;
    correctAnswer: string;
    ruleHint: string;
    category: 'grammar' | 'vocab' | 'reading' | 'listening';
    isIsomorphicTwin?: boolean;
  }) => {
    const responseMs = getElapsedMs();
    const verdict = evaluateAnswerAuthenticity({
      accountId,
      conceptKey: params.conceptKey,
      conceptLabel: params.conceptLabel,
      promptLength: params.promptLength,
      responseMs,
      chosenIndex: params.chosenIndex,
      isCorrect: params.isCorrect,
      modality: params.modality,
    });

    const isKeyGrammarOrReadingStep =
      (slotId === 'barrel_grammar' || slotId === 'optic_reading') &&
      stepIdx === 2 &&
      !params.isIsomorphicTwin;

    if (params.isCorrect && (verdict.requireReasoningProbe || isKeyGrammarOrReadingStep)) {
      const probe = buildReasoningProbe({
        conceptKey: params.conceptKey,
        conceptLabel: params.conceptLabel,
        ruleHint: params.ruleHint,
        correctAnswer: params.correctAnswer,
        category: params.category,
        seed: (Date.now() & 0xffff) + stepIdx * 31,
      });
      setActiveProbe({
        probe,
        conceptKey: params.conceptKey,
        conceptLabel: params.conceptLabel,
        modality: params.modality,
        responseMs,
        flaggedFastGuess: verdict.flag === 'fast_guess',
        reasonText: verdict.reasonText,
        isIsomorphicTwin: params.isIsomorphicTwin,
        chosenIdx: null,
        passed: null,
      });
      return;
    }

    recordTrueMasteryEvidence(accountId, {
      conceptKey: params.conceptKey,
      conceptLabel: params.conceptLabel,
      modality: params.isIsomorphicTwin ? 'isomorphic_twin' : params.modality,
      isCorrect: params.isCorrect,
      responseMs,
      isIsomorphicTwin: params.isIsomorphicTwin,
      fastGuessFlag: verdict.flag === 'fast_guess',
    });
  };

  const handleSelectProbeOption = (optIdx: number) => {
    if (!activeProbe || activeProbe.chosenIdx !== null) return;
    const passed = optIdx === activeProbe.probe.correctIndex;

    recordTrueMasteryEvidence(accountId, {
      conceptKey: activeProbe.conceptKey,
      conceptLabel: activeProbe.conceptLabel,
      modality: activeProbe.isIsomorphicTwin ? 'isomorphic_twin' : activeProbe.modality,
      isCorrect: true,
      responseMs: activeProbe.responseMs,
      reasoningPassed: passed,
      isIsomorphicTwin: activeProbe.isIsomorphicTwin,
      fastGuessFlag: !passed || activeProbe.flaggedFastGuess,
    });

    let twinAppended = false;
    if (passed) {
      SFX.hit(5);
    } else {
      SFX.ricochet();
      if (twinsAddedCount < 2) {
        const nextTwinNonce = twinsAddedCount + 1;
        const twinItem = buildQuickChargeIsomorphicTwin(
          accountId,
          slotId,
          unitId,
          gradeBand,
          nextTwinNonce
        );
        setItems((prev) => [...prev, twinItem]);
        setTwinsAddedCount(nextTwinNonce);
        twinAppended = true;
      }
    }

    setActiveProbe((prev) =>
      prev
        ? {
            ...prev,
            chosenIdx: optIdx,
            passed,
            twinAppended,
          }
        : null
    );
  };

  const handleChoiceSelect = (idx: number) => {
    if (!currentItem || feedback) return;
    if (currentItem.kind !== 'choice' && currentItem.kind !== 'signal_catcher') return;
    stopSpeech();
    setIsPlayingAudio(false);
    const ok = idx === currentItem.answerIndex;
    if (ok) {
      SFX.hit(stepIdx + 2);
      setCorrectCount((c) => c + 1);
    } else {
      SFX.ricochet();
    }

    if (currentItem.kind === 'signal_catcher') {
      const tipText = currentItem.drill.connectedSpeechTips
        .slice(0, 2)
        .map((t) => `${t.phrase}（${t.noteZh}）`)
        .join(' · ');
      setFeedback({
        ok,
        chosenIdx: idx,
        message: ok
          ? `信号锁定正确：${currentItem.options[currentItem.answerIndex]}`
          : `干扰项误导！正确信号词：${currentItem.options[currentItem.answerIndex]}`,
        detail: `${currentItem.drill.trapExplainZh}${tipText ? ` ｜ 连读弱读：${tipText}` : ''}`,
      });
      evaluateAndMaybeProbe({
        conceptKey: `listening:${currentItem.drill.id}`,
        conceptLabel: currentItem.drill.trapLabel,
        promptLength: currentItem.drill.blankSentenceEn.length,
        chosenIndex: idx,
        isCorrect: ok,
        modality: 'audio_only',
        correctAnswer: currentItem.options[currentItem.answerIndex],
        ruleHint: `${currentItem.drill.trapLabel} ${currentItem.drill.trapExplainZh}`,
        category: 'listening',
        isIsomorphicTwin: currentItem.isIsomorphicTwin,
      });
    } else {
      if (currentItem.speakAfterText) {
        speakEnglish(currentItem.speakAfterText, effectiveAudioRate);
      }
      setFeedback({
        ok,
        chosenIdx: idx,
        message: ok
          ? '充能校验通过！'
          : `正确答案：${currentItem.options[currentItem.answerIndex]}`,
        detail: currentItem.explanation,
      });
      const cat: 'grammar' | 'reading' =
        slotId === 'optic_reading' ? 'reading' : 'grammar';
      const mod: DeepMasteryModality =
        slotId === 'optic_reading'
          ? 'reading_choice'
          : slotId === 'core_writing'
            ? 'writing_output'
            : 'grammar_choice';
      evaluateAndMaybeProbe({
        conceptKey: currentItem.conceptKey || `${slotId}:${currentItem.id}`,
        conceptLabel: currentItem.conceptLabel || currentItem.badge,
        promptLength: currentItem.prompt.length,
        chosenIndex: idx,
        isCorrect: ok,
        modality: mod,
        correctAnswer: currentItem.options[currentItem.answerIndex],
        ruleHint: currentItem.ruleHint || currentItem.explanation,
        category: cat,
        isIsomorphicTwin: currentItem.isIsomorphicTwin,
      });
    }
  };

  const handleToggleBuildChunk = (chunk: SentenceChunkOption) => {
    if (feedback) return;
    SFX.click();
    setPickedChunks((prev) => {
      if (prev.some((c) => c.id === chunk.id)) {
        return prev.filter((c) => c.id !== chunk.id);
      }
      return [...prev, chunk];
    });
  };

  const handleSubmitSentenceBuild = () => {
    if (!currentItem || currentItem.kind !== 'sentence_build' || feedback) return;
    const { task } = currentItem;
    const usedTrap = pickedChunks.some((c) => c.isTrap);
    const assembled = pickedChunks.map((c) => c.text.trim());
    const exactMatch =
      !usedTrap &&
      assembled.length === task.correctChunks.length &&
      assembled.every((t, i) => t.toLowerCase() === task.correctChunks[i].trim().toLowerCase());

    if (exactMatch) {
      SFX.hit(stepIdx + 3);
      setCorrectCount((c) => c + 1);
      speakEnglish(task.targetSentence, effectiveAudioRate);
      setFeedback({
        ok: true,
        message: `拼句完美通关：${task.targetSentence}`,
        detail: task.explanation,
      });
    } else {
      SFX.ricochet();
      speakEnglish(task.targetSentence, effectiveAudioRate);
      setFeedback({
        ok: false,
        message: usedTrap
          ? `误选了陷阱词块「${task.trapChunk}」：${task.trapReason}`
          : `正确语序：${task.targetSentence}`,
        detail: `${task.explanation}（意群断句：${task.chunkedSlashSentence}）`,
      });
    }

    evaluateAndMaybeProbe({
      conceptKey: `grammar:${task.ruleId}`,
      conceptLabel: task.ruleLabel,
      promptLength: task.zhCue.length + task.targetSentence.length,
      chosenIndex: exactMatch ? 0 : 1,
      isCorrect: exactMatch,
      modality: 'tap_build',
      correctAnswer: task.targetSentence,
      ruleHint: `${task.ruleLabel} ${task.explanation}`,
      category: 'grammar',
      isIsomorphicTwin: currentItem.isIsomorphicTwin,
    });
  };

  const handleTapSurgeryToken = (tokenIdx: number) => {
    if (!currentItem || currentItem.kind !== 'sentence_surgery' || feedback || surgeryBugFound) return;
    const { task } = currentItem;
    if (tokenIdx === task.bugIndex) {
      SFX.scanner();
      setSurgeryBugFound(true);
      setSurgeryWrongTokenIdx(null);
    } else {
      SFX.ricochet();
      setSurgeryWrongTokenIdx(tokenIdx);
    }
  };

  const handlePickSurgeryFix = (fixIdx: number) => {
    if (!currentItem || currentItem.kind !== 'sentence_surgery' || feedback) return;
    const { task } = currentItem;
    const ok = fixIdx === task.correctFixIndex;
    if (ok) {
      SFX.hit(stepIdx + 3);
      setCorrectCount((c) => c + 1);
    } else {
      SFX.ricochet();
    }
    speakEnglish(task.fixedSentence, effectiveAudioRate);
    setFeedback({
      ok,
      chosenIdx: fixIdx,
      message: ok
        ? `病句微创修复成功：${task.fixedSentence}`
        : `应修复为「${task.fixChoices[task.correctFixIndex]}」→ ${task.fixedSentence}`,
      detail: task.explanation,
    });

    evaluateAndMaybeProbe({
      conceptKey: `grammar:${task.ruleId}`,
      conceptLabel: task.ruleLabel,
      promptLength: task.fixedSentence.length,
      chosenIndex: fixIdx,
      isCorrect: ok,
      modality: 'sentence_surgery',
      correctAnswer: task.fixChoices[task.correctFixIndex],
      ruleHint: `${task.ruleLabel} ${task.explanation}`,
      category: 'grammar',
      isIsomorphicTwin: currentItem.isIsomorphicTwin,
    });
  };

  return (
    <div
      className="ops-prep-backdrop"
      onClick={() => {
        stopSpeech();
        onClose();
      }}
    >
      <div
        id="quick-charge-modal"
        className="wpicker-modal quick-charge-modal"
        style={{
          maxWidth: 640,
          background: '#111620',
          border: '1px solid rgba(226, 184, 107, 0.28)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="wpicker-header">
          <div>
            <strong
              style={{
                fontSize: 15.5,
                color: '#f8fafc',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
              }}
            >
              <Wrench size={15} style={{ color: meta.accentHex }} />
              <span>
                90 秒快速充能 · {slotDisplayName}（{meta.skillLabel}）
              </span>
            </strong>
            <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
              {chargeResult
                ? `${slotDisplayName} Lv.${chargeResult.newLevel} 已激活 · 实时挂载至 3D 主武器`
                : `第 ${stepIdx + 1} / ${items.length} 题 · 零打字点选充能 · 完成后直接装配上枪`}
            </div>
          </div>
          <button
            id="btn-close-quick-charge"
            type="button"
            className="hud-icon-btn"
            onClick={() => {
              stopSpeech();
              onClose();
            }}
            aria-label="关闭快速充能弹窗"
          >
            <X size={16} />
          </button>
        </div>

        {/* Progress Track */}
        <div style={{ padding: '0 16px' }}>
          <div className="progress-track" style={{ height: 4, background: 'rgba(255,255,255,0.08)' }}>
            <div
              className="progress-fill"
              style={{
                width: `${chargeResult ? 100 : ((stepIdx + (feedback ? 1 : 0)) / items.length) * 100}%`,
                background: meta.accentHex,
              }}
            />
          </div>
        </div>

        <div
          style={{
            padding: '14px 16px 18px',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            overflowY: 'auto',
            maxHeight: '72vh',
          }}
        >
          {/* ==================== COMPLETION & 3D ATTACHMENT MOUNT SCREEN ==================== */}
          {chargeResult ? (
            <div
              id="quick-charge-complete-card"
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                padding: '16px 14px',
                borderRadius: 10,
                background: '#161c28',
                border: '1px solid rgba(226, 184, 107, 0.42)',
                textAlign: 'center',
              }}
            >
              <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                <CheckCircle2 size={20} style={{ color: '#E2B86B' }} />
                <strong style={{ fontSize: 18, color: '#E2B86B' }}>
                  {mpLearning ? '星能模组已装配就绪' : '配件已装配上枪'}
                </strong>
              </div>

              <div style={{ fontSize: 14, color: '#f8fafc', fontWeight: 700 }}>
                {slotDisplayName} · Lv.{chargeResult.prevLevel} →{' '}
                <span style={{ color: '#E2B86B' }}>Lv.{chargeResult.newLevel}</span>
                {chargeResult.leveledUp && (
                  <span
                    className="tag"
                    style={{
                      marginLeft: 8,
                      background: 'rgba(226,184,107,0.18)',
                      color: '#E2B86B',
                    }}
                  >
                    阶位晋升
                  </span>
                )}
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'center',
                  gap: 8,
                  flexWrap: 'wrap',
                  fontSize: 12,
                }}
              >
                <span className="tag tag-emerald">
                  充能经验 +{chargeResult.xpAdded} XP
                </span>
                {chargeResult.priorityBoostApplied && (
                  <span
                    className="tag"
                    style={{ background: 'rgba(226,184,107,0.18)', color: '#E2B86B' }}
                  >
                    家长指令 1.5× 双倍加成生效
                  </span>
                )}
                <span className="tag tag-cyan">
                  今日全维协同 {chargeResult.synergy.synergyMultiplier.toFixed(1)}×
                </span>
              </div>

              <div
                className="panel-inset"
                style={{
                  padding: '10px 12px',
                  background: '#111620',
                  borderColor: 'rgba(255,255,255,0.1)',
                  fontSize: 13,
                  color: '#cbd5e1',
                }}
              >
                <Shield size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5, color: meta.accentHex }} />
                当前实战增益：<strong style={{ color: '#f8fafc' }}>{chargeResult.slot.bonusSummary}</strong>
              </div>

              <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap', marginTop: 4 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onChargeComplete(slotId, false)}
                >
                  返回大厅继续备战
                </button>
                <button
                  id="btn-quick-charge-deploy"
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => onChargeComplete(slotId, true)}
                >
                  <Crosshair size={14} />
                  <span>{mpLearning ? '携新模组立刻出发' : '携新配件立刻空降战场'}</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>
          ) : currentItem ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <span
                  className="tag"
                  style={{
                    color: meta.accentHex,
                    background: 'rgba(255, 255, 255, 0.06)',
                    border: `1px solid ${meta.accentHex}55`,
                    whiteSpace: 'normal',
                    lineHeight: 1.35,
                  }}
                >
                  {currentItem.badge}
                </span>
                <span style={{ fontSize: 11.5, color: '#94a3b8', fontFamily: 'var(--font-mono)' }}>
                  ACCURACY {correctCount}/{stepIdx + (feedback ? 1 : 0)}
                </span>
              </div>

              {/* ---------- 1. ZERO-TYPING TAP-TO-BUILD SENTENCE ---------- */}
              {currentItem.kind === 'sentence_build' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="panel-inset" style={{ padding: '12px 14px', background: '#161c28' }}>
                    <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>
                      中文目标句意（轻点下方词块拼出正确英文，避开 1 个陷阱词块）
                    </div>
                    <div style={{ fontSize: 15.5, fontWeight: 800, color: '#f8fafc' }}>
                      {currentItem.task.zhCue}
                    </div>
                  </div>

                  {/* Assembled Sentence Tray */}
                  <div
                    style={{
                      minHeight: 54,
                      padding: '10px 12px',
                      borderRadius: 8,
                      background: '#0d1117',
                      border: '1px dashed rgba(226, 184, 107, 0.38)',
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 6,
                      alignItems: 'center',
                    }}
                  >
                    {pickedChunks.length === 0 ? (
                      <span style={{ fontSize: 12.5, color: '#64748b' }}>
                        按语序轻点下方词块加入构句槽...
                      </span>
                    ) : (
                      pickedChunks.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          disabled={Boolean(feedback)}
                          className="btn btn-sm"
                          style={{
                            background: 'rgba(226, 184, 107, 0.16)',
                            borderColor: '#E2B86B',
                            color: '#f8fafc',
                            fontFamily: 'var(--font-mono)',
                          }}
                          onClick={() => handleToggleBuildChunk(c)}
                        >
                          {c.text}
                        </button>
                      ))
                    )}
                  </div>

                  {/* Chunk Pool */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                    {currentItem.task.shuffledPool.map((chunk) => {
                      const used = pickedChunks.some((p) => p.id === chunk.id);
                      return (
                        <button
                          key={chunk.id}
                          type="button"
                          disabled={Boolean(feedback) || used}
                          className="btn btn-secondary btn-sm"
                          style={{
                            opacity: used ? 0.36 : 1,
                            fontFamily: 'var(--font-mono)',
                            fontWeight: 700,
                          }}
                          onClick={() => handleToggleBuildChunk(chunk)}
                        >
                          {chunk.text}
                        </button>
                      );
                    })}
                  </div>

                  {!feedback && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={pickedChunks.length === 0}
                        onClick={() => setPickedChunks([])}
                      >
                        <RotateCcw size={13} /> 清空重排
                      </button>
                      <button
                        id="btn-qc-submit-build"
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={pickedChunks.length < currentItem.task.correctChunks.length}
                        onClick={handleSubmitSentenceBuild}
                      >
                        <Zap size={13} /> 确认拼句 ({pickedChunks.length}/{currentItem.task.correctChunks.length})
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* ---------- 2. 2-STEP SENTENCE SURGERY ---------- */}
              {currentItem.kind === 'sentence_surgery' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="panel-inset" style={{ padding: '12px 14px', background: '#161c28' }}>
                    <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>
                      {surgeryBugFound
                        ? '第 2 步：已锁定病灶词！选择下方正确替换项完成微创修复'
                        : '第 1 步：轻点句中存在语法错误的那一个词'}
                    </div>
                    <div style={{ fontSize: 13, color: '#cbd5e1', marginBottom: 8 }}>
                      句意参考：{currentItem.task.zhCue}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {currentItem.task.tokens.map((tok) => {
                        const isBugRevealed = (surgeryBugFound || Boolean(feedback)) && tok.isBug;
                        const isWrongTap = surgeryWrongTokenIdx === tok.index;
                        return (
                          <button
                            key={tok.index}
                            type="button"
                            disabled={surgeryBugFound || Boolean(feedback)}
                            className="btn btn-sm"
                            style={{
                              fontFamily: 'var(--font-mono)',
                              fontWeight: 700,
                              background: isBugRevealed
                                ? 'rgba(226, 184, 107, 0.22)'
                                : isWrongTap
                                  ? 'rgba(244, 63, 94, 0.22)'
                                  : '#111620',
                              borderColor: isBugRevealed
                                ? '#E2B86B'
                                : isWrongTap
                                  ? '#fb7185'
                                  : 'rgba(255,255,255,0.14)',
                              color: isBugRevealed ? '#E2B86B' : '#f8fafc',
                            }}
                            onClick={() => handleTapSurgeryToken(tok.index)}
                          >
                            {tok.text}
                          </button>
                        );
                      })}
                    </div>
                    {surgeryWrongTokenIdx !== null && !surgeryBugFound && (
                      <div style={{ fontSize: 11.5, color: '#fb7185', marginTop: 6 }}>
                        这个词没有语法问题，再仔细检查时态、主谓或搭配词。
                      </div>
                    )}
                  </div>

                  {surgeryBugFound && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
                      {currentItem.task.fixChoices.map((choice, idx) => {
                        const isRight = Boolean(feedback && idx === currentItem.task.correctFixIndex);
                        const isWrong = Boolean(
                          feedback && !feedback.ok && feedback.chosenIdx === idx
                        );
                        return (
                          <button
                            key={`${currentItem.id}-fix-${idx}`}
                            type="button"
                            disabled={Boolean(feedback)}
                            className={`btn btn-sm ${isRight ? 'btn-emerald' : 'btn-secondary'}`}
                            style={{
                              minHeight: 42,
                              fontFamily: 'var(--font-mono)',
                              fontWeight: 800,
                              borderColor: isWrong ? '#fb7185' : undefined,
                            }}
                            onClick={() => handlePickSurgeryFix(idx)}
                          >
                            {choice}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ---------- 3. STUDIO NEURAL MP3 SIGNAL CATCHER ---------- */}
              {currentItem.kind === 'signal_catcher' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="panel-inset" style={{ padding: '12px 14px', background: '#161c28' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                      <strong style={{ fontSize: 13.5, color: '#f8fafc' }}>
                        {currentItem.drill.title}
                      </strong>
                      <button
                        id="btn-qc-replay-audio"
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => playSignalDrillAudio(currentItem.drill)}
                      >
                        {isPlayingAudio ? <Volume2 size={13} /> : <Headphones size={13} />}
                        <span>{isPlayingAudio ? '原声播报中...' : '重听原声录音'}</span>
                      </button>
                    </div>
                    <div
                      className="signal-blank-sentence"
                      style={{
                        fontSize: 15.5,
                        fontWeight: 700,
                        color: '#f8fafc',
                        fontFamily: 'var(--font-mono)',
                        lineHeight: 1.55,
                        whiteSpace: 'normal',
                        overflow: 'visible',
                        textOverflow: 'clip',
                        overflowWrap: 'break-word',
                      }}
                    >
                      {renderInlineBlankText(currentItem.drill.blankSentenceEn)}
                    </div>
                    <div
                      style={{
                        fontSize: 12.5,
                        color: '#CBD5E1',
                        lineHeight: 1.5,
                        marginTop: 6,
                        whiteSpace: 'normal',
                        overflow: 'visible',
                        textOverflow: 'clip',
                      }}
                    >
                      {currentItem.drill.blankSentenceZh}
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
                    {currentItem.options.map((opt, idx) => {
                      const isRight = Boolean(feedback && idx === currentItem.answerIndex);
                      const isWrong = Boolean(feedback && !feedback.ok && feedback.chosenIdx === idx);
                      return (
                        <button
                          key={`${currentItem.id}-opt-${idx}`}
                          id={`btn-qc-opt-${idx}`}
                          type="button"
                          disabled={Boolean(feedback)}
                          className={`btn btn-sm ${isRight ? 'btn-emerald' : 'btn-secondary'}`}
                          style={{
                            minHeight: 44,
                            justifyContent: 'flex-start',
                            fontFamily: 'var(--font-mono)',
                            fontWeight: 800,
                            borderColor: isWrong ? '#fb7185' : undefined,
                          }}
                          onClick={() => handleChoiceSelect(idx)}
                        >
                          <span style={{ opacity: 0.65, marginRight: 6 }}>
                            {String.fromCharCode(65 + idx)}.
                          </span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ---------- 4. BALANCED 4-CHOICE (GRAMMAR FLIP / CLOZE / WRITING UPGRADE) ---------- */}
              {currentItem.kind === 'choice' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="panel-inset" style={{ padding: '13px 15px', background: '#161c28' }}>
                    <div
                      style={{
                        fontSize: 15.5,
                        fontWeight: 700,
                        color: '#f8fafc',
                        lineHeight: 1.58,
                        whiteSpace: 'normal',
                        overflow: 'visible',
                        textOverflow: 'clip',
                        overflowWrap: 'break-word',
                      }}
                    >
                      {renderInlineBlankText(currentItem.prompt)}
                    </div>
                    {currentItem.subPrompt && (
                      <div
                        style={{
                          fontSize: 12.5,
                          color: '#CBD5E1',
                          lineHeight: 1.5,
                          marginTop: 7,
                          whiteSpace: 'normal',
                          overflow: 'visible',
                          textOverflow: 'clip',
                        }}
                      >
                        {currentItem.subPrompt}
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                    {currentItem.options.map((opt, idx) => {
                      const isRight = Boolean(feedback && idx === currentItem.answerIndex);
                      const isWrong = Boolean(feedback && !feedback.ok && feedback.chosenIdx === idx);
                      return (
                        <button
                          key={`${currentItem.id}-ch-${idx}`}
                          id={`btn-qc-opt-${idx}`}
                          type="button"
                          disabled={Boolean(feedback)}
                          className={`btn btn-sm ${isRight ? 'btn-emerald' : 'btn-secondary'}`}
                          style={{
                            minHeight: 42,
                            justifyContent: 'flex-start',
                            textAlign: 'left',
                            whiteSpace: 'normal',
                            lineHeight: 1.4,
                            padding: '8px 12px',
                            borderColor: isWrong ? '#fb7185' : undefined,
                          }}
                          onClick={() => handleChoiceSelect(idx)}
                        >
                          <span style={{ fontFamily: 'var(--font-mono)', opacity: 0.72, marginRight: 8 }}>
                            {String.fromCharCode(65 + idx)}.
                          </span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Feedback, Inline 1-Tap Reasoning Probe & Next Button */}
              {feedback && (
                <div
                  className="panel-inset"
                  style={{
                    padding: '10px 12px',
                    background: feedback.ok ? 'rgba(52, 211, 153, 0.12)' : 'rgba(244, 63, 94, 0.12)',
                    borderColor: feedback.ok ? 'rgba(52, 211, 153, 0.45)' : 'rgba(244, 63, 94, 0.45)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ fontSize: 13.5, fontWeight: 800, color: feedback.ok ? '#6ee7b7' : '#fda4af' }}>
                    <Sparkles size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
                    {feedback.message}
                  </div>
                  <div style={{ fontSize: 12, color: '#cbd5e1', lineHeight: 1.45 }}>
                    {feedback.detail}
                  </div>

                  {/* v23 1-Tap「真懂原理速证 · 为什么选它？」Inline Probe */}
                  {activeProbe && (
                    <div
                      id="reasoning-probe-card"
                      style={{
                        padding: '10px 12px',
                        borderRadius: 10,
                        background: '#0F1522',
                        border:
                          activeProbe.passed === true
                            ? '1px solid rgba(226, 184, 107, 0.58)'
                            : activeProbe.passed === false
                              ? '1px solid rgba(244, 63, 94, 0.48)'
                              : '1px solid rgba(103, 232, 249, 0.36)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          flexWrap: 'wrap',
                        }}
                      >
                        <strong style={{ fontSize: 12.5, color: '#7DD3FC', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <Shield size={13} />
                          <span>
                            {activeProbe.flaggedFastGuess
                              ? '闪电秒选核验 · 为什么选它？'
                              : '真懂原理速证 · 为什么选它？'}
                          </span>
                        </strong>
                        {activeProbe.passed === true && (
                          <span
                            id="reasoning-probe-verified"
                            className="tag"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              background: 'rgba(226, 184, 107, 0.18)',
                              color: '#E2B86B',
                              border: '1px solid rgba(226, 184, 107, 0.48)',
                              fontWeight: 800,
                            }}
                          >
                            <CheckCircle2 size={11} />
                            <span>真懂认证 Lv.3</span>
                          </span>
                        )}
                      </div>

                      <div style={{ fontSize: 12.5, color: '#F8FAFC', fontWeight: 700 }}>
                        {activeProbe.probe.questionPrompt}
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {activeProbe.probe.options.map((optText, pIdx) => {
                          const answered = activeProbe.chosenIdx !== null;
                          const isCorrectOpt = answered && pIdx === activeProbe.probe.correctIndex;
                          const isWrongPicked =
                            answered &&
                            activeProbe.chosenIdx === pIdx &&
                            pIdx !== activeProbe.probe.correctIndex;
                          return (
                            <button
                              key={`${activeProbe.probe.id}-${pIdx}`}
                              id={`btn-probe-opt-${pIdx}`}
                              type="button"
                              disabled={answered}
                              className={`btn btn-sm ${
                                isCorrectOpt ? 'btn-emerald' : 'btn-secondary'
                              }`}
                              style={{
                                justifyContent: 'flex-start',
                                textAlign: 'left',
                                whiteSpace: 'normal',
                                lineHeight: 1.38,
                                padding: '7px 10px',
                                borderColor: isWrongPicked ? '#FB7185' : undefined,
                              }}
                              onClick={() => handleSelectProbeOption(pIdx)}
                            >
                              <span style={{ fontFamily: 'var(--font-mono)', opacity: 0.72, marginRight: 6 }}>
                                {pIdx + 1}.
                              </span>
                              <span>{optText}</span>
                            </button>
                          );
                        })}
                      </div>

                      {activeProbe.passed === false && (
                        <div style={{ fontSize: 11.5, color: '#FDE68A', lineHeight: 1.45 }}>
                          原理提示：{activeProbe.probe.explanation}
                          {activeProbe.twinAppended
                            ? '（疑似凭印象速选，已自动追加 1 道「换壳实证题」确认真掌握）'
                            : ''}
                        </div>
                      )}
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      id="btn-qc-next"
                      type="button"
                      disabled={Boolean(activeProbe && activeProbe.chosenIdx === null)}
                      className="btn btn-primary btn-sm"
                      onClick={advanceStep}
                    >
                      <span>
                        {activeProbe && activeProbe.chosenIdx === null
                          ? '请先完成上方 1 秒原理速证'
                          : stepIdx + 1 >= items.length
                            ? '完成充能并装配配件'
                            : '下一题'}
                      </span>
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
