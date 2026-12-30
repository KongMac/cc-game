import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Mic, MicOff, Pause, Play, Repeat, RotateCcw, Volume2 } from 'lucide-react';
import { loadCurriculumSettings } from '../data/k12Curriculum';
import {
  SIGNAL_CATCHER_DRILLS,
  SIGNAL_CATCHER_TRAP_META,
  filterSignalCatcherDrills,
  getRecommendedSpeedForGradeBand,
  type ConnectedSpeechTip,
  type SignalCatcherDrill,
  type SignalCatcherGradeBand,
  type SignalCatcherTermScope,
  type SignalCatcherTrapType,
} from '../data/listeningSignalCatcher';
import {
  LISTENING_EXAM_PACKS,
  LISTENING_STAGE_META,
  LISTENING_TASK_TYPE_META,
  SPEAKING_EXAM_TASKS,
  SPEAKING_TASK_TYPE_META,
  getListeningComprehensivePool,
  getListeningSpeakingSummary,
  getPackListeningAnnotations,
  getSpeakingTasksByType,
  loadListeningSpeakingProgress,
  recordListeningPackResult,
  recordSpeakingTaskResult,
  toSpeakingChoiceQuestion,
  type ListeningComprehensiveItem,
  type ListeningExamPack,
  type ListeningExamQuestion,
  type ListeningStageBand,
  type SpeakingChoiceAdapterItem,
  type SpeakingExamTask,
  type SpeakingTaskType,
} from '../data/listeningSpeakingExamBank';
import { isSpeechRecognitionSupported } from '../data/sentenceSpeakingDeck';
import { resolveGradeBand } from '../engine/parametricGrammarEngine';
import type { SkillDimension, WrongBounty } from '../types/game';
import {
  loadSeenQuestionIds,
  loadSentenceNotebook,
  markQuestionsSeen,
  recordDynamicMutationServed,
  recordListeningAttempt,
  selectAntiMemorizeSession,
  shuffleOptionsBalanced,
  type MasteredSentenceEntry,
  type ShuffledChoiceQuestion,
} from '../utils/antiMemorizeEngine';
import { isWeChatMpLearningMode, sanitizeTacticalCopyForMp } from '../utils/mpCompliance';
import {
  SFX,
  playListeningTrack,
  speakDialogue,
  speakEnglish,
  stopListeningLoop,
  stopSpeech,
} from '../utils/sound';
import {
  IconBolt,
  IconBook,
  IconCheck,
  IconChevronRight,
  IconCrosshair,
  IconHeadphones,
  IconKey,
  IconLock,
  IconMusicWave,
  IconShield,
  IconStarlight,
  IconTrophy,
} from './UiIcons';

export interface ListeningSpeakingHubProps {
  accountId: string;
  speakingEnabled: boolean;
  passThresholdPct?: number;
  speechRate?: number;
  onRecordAnswer: (payload: {
    dimension: SkillDimension;
    correct: boolean;
    vocabId?: string;
    vocabMode?: 'recognition' | 'spelling';
    wrongBounty?: Omit<WrongBounty, 'id' | 'createdAt' | 'defeated'>;
    coinsBonus?: number;
  }) => void;
  onAwardKeys?: (amount: number, sourceLabel: string) => void;
  onNavigateParent?: () => void;
}

type HubTab = 'listen_train' | 'signal_catcher' | 'listen_test' | 'speak_train' | 'speak_test';
type StageFilter = 'all' | ListeningStageBand;
type SpeakTypeFilter = 'all' | SpeakingTaskType;

const SPEED_PRESETS: ReadonlyArray<{ value: 0.8 | 1.0 | 1.15; label: string }> = [
  { value: 0.8, label: '0.8× 拆听' },
  { value: 1.0, label: '1.0× 标准' },
  { value: 1.15, label: '1.15× 提速' },
];
const GRADE_BAND_META: Record<SignalCatcherGradeBand, { label: string; speedText: string }> = {
  primary: { label: '小学情景', speedText: '0.85×' },
  junior: { label: '初中进阶', speedText: '1.0×' },
  senior: { label: '高中强化', speedText: '1.05×' },
};
const TERM_SCOPE_META: Record<SignalCatcherTermScope, { label: string }> = {
  midterm: { label: '前半册 · 阶段一' },
  final: { label: '全册 · 综合段' },
};
const TRAP_TYPE_ORDER: SignalCatcherTrapType[] = [
  'teens_vs_tens',
  'time_conversion',
  'price_change',
  'day_month_trap',
  'twist_reversal',
  'speaker_place_infer',
];
const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;
const SPEAKING_TYPES_ORDER: SpeakingTaskType[] = [
  'read_aloud',
  'listen_answer',
  'retell',
  'interview',
];

const WH_HIGHLIGHT_REGEX =
  /\b(How much|How many|How long|How often|How soon|What time|What color|What kind of|Where|When|Why|Who|Which|What|How)\b/gi;

function renderPromptWithWhHighlight(promptText: string): React.ReactNode {
  const parts = promptText.split(WH_HIGHLIGHT_REGEX);
  if (parts.length <= 1) return promptText;
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <mark key={`wh-${idx}`} className="listen-wh-highlight">
        {part}
      </mark>
    ) : (
      <span key={`tx-${idx}`}>{part}</span>
    )
  );
}

function escapeRegExp(raw: string): string {
  return raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

interface TextPairReplacement {
  from: string;
  to: string;
}

function applyPairReplacements(text: string, pairs: TextPairReplacement[]): string {
  if (pairs.length === 0) return text;
  let out = text;
  // Two-pass placeholder replacement prevents A->B->C chaining collisions
  const tokens: Array<{ ph: string; to: string }> = [];
  pairs.forEach((p, idx) => {
    const ph = `__LSMUT_${idx}__`;
    const re = new RegExp(escapeRegExp(p.from), 'g');
    if (re.test(out)) {
      out = out.replace(re, ph);
      tokens.push({ ph, to: p.to });
    }
  });
  for (const t of tokens) {
    out = out.replace(new RegExp(escapeRegExp(t.ph), 'g'), t.to);
  }
  return out;
}

/**
 * Computes safe, mathematically coherent numeric/time/price TTS slot mutations
 * for repeated listening drills:
 * 1. Clock times (H:MM): shifts hour by +1 or -1 when all times sit safely inside 07:00..19:59
 *    (preserves minute offsets like "15 minutes later" & AM/PM invariance!).
 * 2. Room/Gate/Bus/Platform identifiers (e.g. Room 204 -> Room 206).
 * 3. Direct prices ($N / N yuan) when no multiplication/discount math is present in the script.
 */
function buildListeningSlotMutations(
  fullScriptEn: string,
  allOptionStrings: string[],
  seed: number
): TextPairReplacement[] {
  const pairs: TextPairReplacement[] = [];
  const shiftSign = seed % 2 === 0 ? 1 : -1;

  // 1. Safe clock-time hour shift (preserves all minute deltas!)
  const timeRe = /\b([1-9]|1\d|2[0-3]):([0-5]\d)\b/g;
  const matchedTimes = Array.from(
    new Set([
      ...(fullScriptEn.match(timeRe) || []),
      ...allOptionStrings.flatMap((o) => o.match(timeRe) || []),
    ])
  );
  if (matchedTimes.length > 0) {
    const parsed = matchedTimes.map((t) => {
      const [hStr, mStr] = t.split(':');
      return { raw: t, h: Number(hStr), m: mStr };
    });
    const safeToShift = parsed.every((p) => p.h + shiftSign >= 7 && p.h + shiftSign <= 20 && p.h !== 12 && p.h + shiftSign !== 12);
    if (safeToShift) {
      for (const p of parsed) {
        pairs.push({ from: p.raw, to: `${p.h + shiftSign}:${p.m}` });
      }
    }
  }

  // 2. Safe Room / Gate / Bus / Platform number shift (zero arithmetic coupling)
  const labelNumRe = /\b(Room|Gate|Bus|Platform|No\.)\s+(\d{1,3})\b/g;
  const seenLabels = new Set<string>();
  const delta = (seed % 3) + 1;
  let match: RegExpExecArray | null = labelNumRe.exec(fullScriptEn);
  while (match !== null) {
    const full = match[0];
    const prefix = match[1];
    const num = Number(match[2]);
    if (!seenLabels.has(full) && num >= 2 && num <= 900) {
      seenLabels.add(full);
      const nextNum = num + delta;
      pairs.push({ from: full, to: `${prefix} ${nextNum}` });
      // Also update standalone room/gate/bus number if present verbatim as an option
      if (allOptionStrings.some((o) => o.includes(full))) {
        // Already covered by `full`
      }
    }
    match = labelNumRe.exec(fullScriptEn);
  }

  // 3. Safe simple price shift ($N or N yuan) when no multiplier/discount arithmetic words exist
  const hasPriceMath = /\b(two|three|four|half|double|twice|discount|off|each|total|change|altogether|pair)\b/i.test(
    fullScriptEn
  );
  if (!hasPriceMath && pairs.length === 0) {
    const priceRe = /(\$\d{1,3}|\b\d{1,3}\s+yuan\b)/gi;
    const matchedPrices = Array.from(
      new Set([
        ...(fullScriptEn.match(priceRe) || []),
        ...allOptionStrings.flatMap((o) => o.match(priceRe) || []),
      ])
    );
    if (matchedPrices.length > 0) {
      const priceDelta = seed % 2 === 0 ? 2 : 3;
      for (const rawPrice of matchedPrices) {
        if (rawPrice.startsWith('$')) {
          const n = Number(rawPrice.slice(1));
          if (Number.isFinite(n) && n >= 4 && n <= 200) {
            pairs.push({ from: rawPrice, to: `$${n + priceDelta}` });
          }
        } else {
          const m = rawPrice.match(/^(\d{1,3})(\s+yuan)$/i);
          if (m) {
            const n = Number(m[1]);
            if (Number.isFinite(n) && n >= 4 && n <= 300) {
              pairs.push({ from: rawPrice, to: `${n + priceDelta}${m[2]}` });
            }
          }
        }
      }
    }
  }

  return pairs;
}

function mutateListeningPackForReplay(
  pack: ListeningExamPack,
  seed: number
): { pack: ListeningExamPack; mutated: boolean } {
  const fullScript = pack.dialogueTurns.map((t) => t.text).join(' ');
  const allOpts = pack.questions.flatMap((q) => q.options);
  const pairs = buildListeningSlotMutations(fullScript, allOpts, seed);
  if (pairs.length === 0) return { pack, mutated: false };

  // Verify every question keeps 4 strictly distinct options after mutation
  const nextQuestions: ListeningExamQuestion[] = pack.questions.map((q) => {
    const nextOpts = q.options.map((o) => applyPairReplacements(o, pairs)) as [
      string,
      string,
      string,
      string,
    ];
    return {
      ...q,
      prompt: applyPairReplacements(q.prompt, pairs),
      options: nextOpts,
      explanation: applyPairReplacements(q.explanation, pairs),
      ruleHint: applyPairReplacements(q.ruleHint, pairs),
    };
  });
  const allDistinct = nextQuestions.every((q) => new Set(q.options).size === 4);
  if (!allDistinct) return { pack, mutated: false };

  return {
    mutated: true,
    pack: {
      ...pack,
      dialogueTurns: pack.dialogueTurns.map((t) => ({
        ...t,
        text: applyPairReplacements(t.text, pairs),
      })),
      transcriptEn: pack.transcriptEn.map((line) => applyPairReplacements(line, pairs)),
      transcriptZh: pack.transcriptZh.map((line) => applyPairReplacements(line, pairs)),
      questions: nextQuestions as ListeningExamPack['questions'],
    },
  };
}

function mutateComprehensiveListeningItemForReplay(
  item: ShuffledChoiceQuestion<ListeningComprehensiveItem>,
  seed: number
): { item: ShuffledChoiceQuestion<ListeningComprehensiveItem>; mutated: boolean } {
  const fullScript = item.dialogueTurns.map((t) => t.text).join(' ');
  const pairs = buildListeningSlotMutations(fullScript, item.options, seed);
  if (pairs.length === 0) return { item, mutated: false };
  const nextOpts = item.options.map((o) => applyPairReplacements(o, pairs)) as [
    string,
    string,
    string,
    string,
  ];
  if (new Set(nextOpts).size !== 4) return { item, mutated: false };
  return {
    mutated: true,
    item: {
      ...item,
      dialogueTurns: item.dialogueTurns.map((t) => ({
        ...t,
        text: applyPairReplacements(t.text, pairs),
      })),
      transcriptEn: item.transcriptEn.map((line) => applyPairReplacements(line, pairs)),
      transcriptZh: item.transcriptZh.map((line) => applyPairReplacements(line, pairs)),
      prompt: applyPairReplacements(item.prompt, pairs),
      options: nextOpts,
      explanation: applyPairReplacements(item.explanation, pairs),
      ruleHint: applyPairReplacements(item.ruleHint, pairs),
    },
  };
}

function applyBalancedToShuffled<T extends ShuffledChoiceQuestion<ListeningExamQuestion | ListeningComprehensiveItem | SpeakingChoiceAdapterItem>>(
  q: T,
  conceptKey: string,
  seed: number
): T {
  const res = shuffleOptionsBalanced(q.options, q.answerIndex, conceptKey, { seed });
  return {
    ...q,
    options: res.options,
    answerIndex: res.answerIndex,
    originalOptionOrder: res.originalOptionOrder,
  };
}

interface BrowserSpeechRecognitionResultEvent {
  results: {
    length: number;
    [index: number]: {
      length: number;
      [altIndex: number]: { transcript?: string };
    };
  };
}

interface BrowserSpeechRecognitionErrorEvent {
  error?: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: BrowserSpeechRecognitionResultEvent) => void) | null;
  onerror: ((ev: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type BrowserSpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): BrowserSpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & {
    SpeechRecognition?: BrowserSpeechRecognitionCtor;
    webkitSpeechRecognition?: BrowserSpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function normalizeEnTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9'\s-]/g, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/^'+|'+$/g, ''))
    .filter(Boolean);
}

function evaluateSpokenTranscript(
  transcript: string,
  task: SpeakingExamTask
): {
  scorePct: number;
  matchedKeywords: string[];
  missedKeywords: string[];
} {
  const spokenRaw = transcript.toLowerCase();
  const spokenSet = new Set(normalizeEnTokens(transcript));
  const matchedKeywords: string[] = [];
  const missedKeywords: string[] = [];

  for (const kw of task.keywords) {
    const cleanKw = kw.toLowerCase().trim();
    if (!cleanKw) continue;
    const kwTokens = normalizeEnTokens(cleanKw);
    const directHit = spokenRaw.includes(cleanKw);
    const tokenHit =
      kwTokens.length > 0 && kwTokens.every((t) => spokenSet.has(t));
    if (directHit || tokenHit) {
      matchedKeywords.push(kw);
    } else {
      missedKeywords.push(kw);
    }
  }

  const kwRatio =
    task.keywords.length > 0 ? matchedKeywords.length / task.keywords.length : 0;

  // Also check overlap against modelAnswerEn content words
  const modelTokens = normalizeEnTokens(task.modelAnswerEn).filter((w) => w.length >= 3);
  const modelHits = modelTokens.filter((w) => spokenSet.has(w)).length;
  const modelRatio = modelTokens.length > 0 ? modelHits / modelTokens.length : kwRatio;

  const blended =
    task.taskType === 'read_aloud'
      ? kwRatio * 0.55 + modelRatio * 0.45
      : kwRatio * 0.78 + modelRatio * 0.22;

  const scorePct = Math.max(0, Math.min(100, Math.round(blended * 100)));
  return { scorePct, matchedKeywords, missedKeywords };
}

function formatTimer(sec: number): string {
  const clamped = Math.max(0, sec);
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function ListeningSpeakingHub({
  accountId,
  speakingEnabled,
  passThresholdPct = 80,
  speechRate = 0.9,
  onRecordAnswer,
  onAwardKeys,
  onNavigateParent,
}: ListeningSpeakingHubProps) {
  const mpLearning = isWeChatMpLearningMode();
  const safeCopy = useCallback(
    (raw: string) => (mpLearning ? sanitizeTacticalCopyForMp(raw) : raw),
    [mpLearning]
  );

  // K1-K12 Grade-Band auto calibration (Primary 0.85x / Junior 1.0x / Senior 1.05x)
  const studentGradeBand = useMemo<SignalCatcherGradeBand>(
    () => resolveGradeBand(loadCurriculumSettings(accountId).currentGrade),
    [accountId]
  );
  const recommendedRate = useMemo(
    () => getRecommendedSpeedForGradeBand(studentGradeBand),
    [studentGradeBand]
  );
  void speechRate;

  const [activeTab, setActiveTab] = useState<HubTab>('listen_train');
  const [rate, setRate] = useState<number>(() =>
    getRecommendedSpeedForGradeBand(
      resolveGradeBand(loadCurriculumSettings(accountId).currentGrade)
    )
  );
  const [blindMode, setBlindMode] = useState<boolean>(true);
  const [progressTick, setProgressTick] = useState(0);
  const [sessionNonce, setSessionNonce] = useState(1);

  // Audio playback & Neural MP3 + A-B loop status
  const [playingAudioKey, setPlayingAudioKey] = useState<string | null>(null);
  const [activeTurnIdx, setActiveTurnIdx] = useState<number>(-1);
  const [activeAudioMode, setActiveAudioMode] = useState<'neural_mp3' | 'speech_fallback' | null>(
    null
  );
  const [activeAudioAccent, setActiveAudioAccent] = useState<'US' | 'UK' | null>(null);
  const [loopingTurnKey, setLoopingTurnKey] = useState<string | null>(null);

  // 5-second Pre-Listening Preview Countdown
  const [preCountdownSec, setPreCountdownSec] = useState<number>(0);
  const [preCountdownTarget, setPreCountdownTarget] = useState<'pack' | 'comp' | null>(null);

  // Tab 1: Listening Training state
  const [stageFilter, setStageFilter] = useState<StageFilter>('all');
  const [termScopeFilter, setTermScopeFilter] = useState<'all' | SignalCatcherTermScope>('all');
  const [activePack, setActivePack] = useState<ListeningExamPack | null>(null);
  const [packMutated, setPackMutated] = useState<boolean>(false);
  const [packQuestions, setPackQuestions] = useState<
    ShuffledChoiceQuestion<ListeningExamQuestion>[]
  >([]);
  const [packQIdx, setPackQIdx] = useState(0);
  const [packPicked, setPackPicked] = useState<number | null>(null);
  const [packCorrectCount, setPackCorrectCount] = useState(0);
  const [packRevealScript, setPackRevealScript] = useState(false);
  const [packSummary, setPackSummary] = useState<{
    scorePct: number;
    passed: boolean;
    coins: number;
    keyAwarded: boolean;
  } | null>(null);

  // New Sub-Tab: Signal-Word Catcher (30 K1-K12 Drills)
  const [scGradeFilter, setScGradeFilter] = useState<'all' | SignalCatcherGradeBand>(() =>
    resolveGradeBand(loadCurriculumSettings(accountId).currentGrade)
  );
  const [scTermFilter, setScTermFilter] = useState<'all' | SignalCatcherTermScope>('all');
  const [scTrapFilter, setScTrapFilter] = useState<'all' | SignalCatcherTrapType>('all');
  const [scDrillId, setScDrillId] = useState<string | null>(null);
  const [scPicked, setScPicked] = useState<number | null>(null);
  const [scPlays, setScPlays] = useState<number>(0);
  const [scClearedIds, setScClearedIds] = useState<Record<string, boolean>>({});
  const [scChoiceSeed, setScChoiceSeed] = useState<number>(1);

  const LISTEN_TEST_LIMIT_SEC = 720; // 12:00 standard listening time limit
  const SPEAK_TEST_LIMIT_SEC = 420; // 07:00 standard speaking time limit
  const MAX_EXAM_AUDIO_PLAYS = 2;

  const [packAudioPlays, setPackAudioPlays] = useState(0);
  const [compAudioPlays, setCompAudioPlays] = useState<Record<string, number>>({});
  const [compMutatedMap, setCompMutatedMap] = useState<Record<string, boolean>>({});
  const [speakTestAudioPlays, setSpeakTestAudioPlays] = useState<Record<string, number>>({});
  const [reviewRate, setReviewRate] = useState<0.8 | 1.0 | 1.15>(1.0);

  // Tab 2: 10-Question Blind Listening Comprehensive Assessment (12:00 hard limit)
  const [compItems, setCompItems] = useState<
    ShuffledChoiceQuestion<ListeningComprehensiveItem>[]
  >([]);
  const [compIdx, setCompIdx] = useState(0);
  const [compAnswers, setCompAnswers] = useState<Record<string, number>>({});
  const [compSecondsLeft, setCompSecondsLeft] = useState(LISTEN_TEST_LIMIT_SEC);
  const [compRunning, setCompRunning] = useState(false);
  const [compResult, setCompResult] = useState<{
    scorePct: number;
    correctCount: number;
    total: number;
    passed: boolean;
    coins: number;
    keyAwarded: boolean;
    timedOut: boolean;
  } | null>(null);

  // Tab 3: Speaking 4-Stage Training
  const [speakTypeFilter, setSpeakTypeFilter] = useState<SpeakTypeFilter>('all');
  const [activeSpeakTask, setActiveSpeakTask] = useState<SpeakingExamTask | null>(null);
  const [speakInputMode, setSpeakInputMode] = useState<'mic' | 'silent'>(() =>
    isSpeechRecognitionSupported() ? 'mic' : 'silent'
  );
  const [isRecording, setIsRecording] = useState(false);
  const [micTranscript, setMicTranscript] = useState('');
  const [micError, setMicError] = useState('');
  const [micEval, setMicEval] = useState<{
    scorePct: number;
    matchedKeywords: string[];
    missedKeywords: string[];
    passed: boolean;
  } | null>(null);
  const [silentShuffled, setSilentShuffled] =
    useState<ShuffledChoiceQuestion<SpeakingChoiceAdapterItem> | null>(null);
  const [silentPicked, setSilentPicked] = useState<number | null>(null);
  const [speakDoneBanner, setSpeakDoneBanner] = useState<{
    scorePct: number;
    passed: boolean;
    keyAwarded: boolean;
  } | null>(null);

  // Tab 4: Speaking 4-Type Comprehensive Assessment (07:00 hard limit)
  const [speakTestTasks, setSpeakTestTasks] = useState<SpeakingExamTask[]>([]);
  const [speakTestIdx, setSpeakTestIdx] = useState(0);
  const [speakTestScores, setSpeakTestScores] = useState<
    Array<{ task: SpeakingExamTask; scorePct: number; usedLiveMic: boolean }>
  >([]);
  const [speakTestSilentQ, setSpeakTestSilentQ] =
    useState<ShuffledChoiceQuestion<SpeakingChoiceAdapterItem> | null>(null);
  const [speakTestSilentPicked, setSpeakTestSilentPicked] = useState<number | null>(null);
  const [speakTestStepScore, setSpeakTestStepScore] = useState<number | null>(null);
  const [speakTestSecondsLeft, setSpeakTestSecondsLeft] = useState(SPEAK_TEST_LIMIT_SEC);
  const [speakTestRunning, setSpeakTestRunning] = useState(false);
  const [speakTestFinal, setSpeakTestFinal] = useState<{
    avgPct: number;
    passed: boolean;
    coins: number;
    keyAwarded: boolean;
    timedOut: boolean;
  } | null>(null);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const listenWarnPingedRef = useRef(false);
  const speakWarnPingedRef = useRef(false);
  const micSupported = useMemo(() => isSpeechRecognitionSupported(), []);

  // v19 Golden Sentence Notebook Shadow-Reading Strip state
  const [activeNotebookIdx, setActiveNotebookIdx] = useState(0);
  const [nbMicRecording, setNbMicRecording] = useState(false);
  const [nbMicTranscript, setNbMicTranscript] = useState('');
  const [nbMicScorePct, setNbMicScorePct] = useState<number | null>(null);
  const [nbMicError, setNbMicError] = useState('');
  const [nbBeatStep, setNbBeatStep] = useState(-1);
  const [nbBeatCompletedIds, setNbBeatCompletedIds] = useState<Record<string, boolean>>({});

  const progress = useMemo(() => {
    void progressTick;
    return loadListeningSpeakingProgress(accountId);
  }, [accountId, progressTick]);

  const summary = useMemo(() => {
    void progressTick;
    return getListeningSpeakingSummary(accountId, passThresholdPct);
  }, [accountId, passThresholdPct, progressTick]);

  const notebookSentences: MasteredSentenceEntry[] = useMemo(() => {
    void progressTick;
    void activeTab;
    return loadSentenceNotebook(accountId);
  }, [accountId, activeTab, progressTick]);

  const activeNotebookEntry: MasteredSentenceEntry | null =
    notebookSentences[activeNotebookIdx] ?? notebookSentences[0] ?? null;

  const stopAllAudioAndMic = useCallback(() => {
    stopListeningLoop();
    stopSpeech();
    setPlayingAudioKey(null);
    setActiveTurnIdx(-1);
    setLoopingTurnKey(null);
    setPreCountdownSec(0);
    setPreCountdownTarget(null);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setIsRecording(false);
    setNbMicRecording(false);
  }, []);

  const startNotebookMicShadow = useCallback(
    (entry: MasteredSentenceEntry) => {
      stopAllAudioAndMic();
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        setNbMicError('当前浏览器暂不支持麦克风收音，可使用右侧「无麦意群节拍打卡」。');
        return;
      }
      setNbMicError('');
      setNbMicTranscript('');
      setNbMicScorePct(null);
      try {
        const rec = new Ctor();
        rec.lang = 'en-US';
        rec.continuous = false;
        rec.interimResults = false;
        rec.maxAlternatives = 1;
        let finalText = '';
        rec.onresult = (ev) => {
          const t = ev.results?.[0]?.[0]?.transcript || '';
          finalText = t.trim();
          setNbMicTranscript(finalText);
          const targetTokens = normalizeEnTokens(entry.en).filter((w) => w.length >= 2);
          const spokenSet = new Set(normalizeEnTokens(finalText));
          const hits = targetTokens.filter((w) => spokenSet.has(w)).length;
          const pct = targetTokens.length > 0 ? Math.round((hits / targetTokens.length) * 100) : 100;
          setNbMicScorePct(pct);
          if (pct >= 65) {
            SFX.hit(2);
            setNbBeatCompletedIds((prev) => ({ ...prev, [entry.id]: true }));
          } else {
            SFX.click();
          }
        };
        rec.onerror = (err) => {
          setNbMicRecording(false);
          setNbMicError(
            err.error === 'not-allowed'
              ? '麦克风权限未开启，可改用「无麦意群节拍打卡」。'
              : '未识别到清晰英语语音，请贴近麦克风再试一次。'
          );
        };
        rec.onend = () => {
          setNbMicRecording(false);
          recognitionRef.current = null;
        };
        recognitionRef.current = rec;
        setNbMicRecording(true);
        rec.start();
      } catch {
        setNbMicRecording(false);
        setNbMicError('语音识别启动失败，可改用「无麦意群节拍打卡」。');
      }
    },
    [stopAllAudioAndMic]
  );

  const handleAdvanceNotebookBeat = useCallback((entry: MasteredSentenceEntry) => {
    const rawSlash = (entry.chunkedSlash || entry.en).trim();
    const chunks = rawSlash
      .split('/')
      .map((s) => s.trim())
      .filter(Boolean);
    const total = Math.max(1, chunks.length);
    setNbBeatStep((prev) => {
      if (prev >= total - 1) {
        SFX.click();
        return 0;
      }
      const next = prev + 1;
      if (next >= total - 1) {
        SFX.hit(2);
        setNbBeatCompletedIds((m) => ({ ...m, [entry.id]: true }));
        return total - 1;
      }
      SFX.click();
      return next;
    });
  }, []);

  useEffect(() => {
    return () => {
      stopAllAudioAndMic();
    };
  }, [stopAllAudioAndMic]);

  // Countdown timer for Tab 2 Comprehensive Listening Assessment (10:00 hard limit)
  useEffect(() => {
    if (!compRunning || compResult) return;
    const id = window.setInterval(() => {
      setCompSecondsLeft((prev) => {
        const next = Math.max(0, prev - 1);
        if (next === 60 && !listenWarnPingedRef.current) {
          listenWarnPingedRef.current = true;
          SFX.ricochet();
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [compRunning, compResult]);

  // Countdown timer for Tab 4 Comprehensive Speaking Assessment (06:00 hard limit)
  useEffect(() => {
    if (!speakTestRunning || speakTestFinal) return;
    const id = window.setInterval(() => {
      setSpeakTestSecondsLeft((prev) => {
        const next = Math.max(0, prev - 1);
        if (next === 60 && !speakWarnPingedRef.current) {
          speakWarnPingedRef.current = true;
          SFX.ricochet();
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [speakTestFinal, speakTestRunning]);

  const playTurns = useCallback(
    (
      key: string,
      turns: ListeningExamPack['dialogueTurns'],
      overrideRate?: number
    ) => {
      stopAllAudioAndMic();
      setPlayingAudioKey(key);
      setActiveTurnIdx(0);
      setActiveAudioMode('speech_fallback');
      setActiveAudioAccent(null);
      speakDialogue(turns, {
        rate: overrideRate ?? rate,
        onTurnChange: (idx) => setActiveTurnIdx(idx),
        onFinish: () => {
          setPlayingAudioKey(null);
          setActiveTurnIdx(-1);
        },
      });
    },
    [rate, stopAllAudioAndMic]
  );

  const playStudioTrack = useCallback(
    (
      key: string,
      trackId: string,
      turns: Array<{ speaker: 'M' | 'F' | 'N'; text: string }>,
      opts?: {
        overrideRate?: number;
        isMutatedDynamic?: boolean;
        startTurnIndex?: number;
        stopAfterTurnIndex?: number;
        loopTurnIndex?: number;
        withExamChime?: boolean;
      }
    ) => {
      const targetLoopKey =
        opts?.loopTurnIndex !== undefined ? `${trackId}:${opts.loopTurnIndex}` : null;
      if (targetLoopKey && loopingTurnKey === targetLoopKey) {
        stopAllAudioAndMic();
        return;
      }
      stopAllAudioAndMic();
      if (opts?.withExamChime) {
        SFX.examChime();
      }
      setPlayingAudioKey(key);
      setActiveTurnIdx(opts?.loopTurnIndex ?? opts?.startTurnIndex ?? 0);
      setLoopingTurnKey(targetLoopKey);
      const res = playListeningTrack(trackId, turns, {
        rate: opts?.overrideRate ?? rate,
        isMutatedDynamic: Boolean(opts?.isMutatedDynamic),
        startTurnIndex: opts?.startTurnIndex,
        stopAfterTurnIndex: opts?.stopAfterTurnIndex,
        loopTurnIndex: opts?.loopTurnIndex,
        onTurnStart: (turnIdx) => setActiveTurnIdx(turnIdx),
        onEnd: () => {
          setPlayingAudioKey((cur) => (cur === key ? null : cur));
          setActiveTurnIdx(-1);
          setLoopingTurnKey(null);
        },
      });
      setActiveAudioMode(res.mode);
      setActiveAudioAccent(res.accent ?? null);
    },
    [loopingTurnKey, rate, stopAllAudioAndMic]
  );

  const playSingleEnglish = useCallback(
    (key: string, text: string, overrideRate?: number) => {
      stopAllAudioAndMic();
      setPlayingAudioKey(key);
      speakEnglish(text, overrideRate ?? rate);
      window.setTimeout(() => {
        setPlayingAudioKey((cur) => (cur === key ? null : cur));
      }, Math.min(7000, Math.max(1400, text.length * 65)));
    },
    [rate, stopAllAudioAndMic]
  );

  // ==================== TAB 1: LISTENING PACK TRAINING ====================
  const filteredPacks = useMemo(() => {
    return LISTENING_EXAM_PACKS.filter((p) => {
      if (stageFilter !== 'all' && p.stageBand !== stageFilter) return false;
      if (termScopeFilter !== 'all') {
        const ann = getPackListeningAnnotations(p.id);
        if (ann.examScope !== termScopeFilter) return false;
      }
      return true;
    });
  }, [stageFilter, termScopeFilter]);

  const startListeningPack = useCallback(
    (pack: ListeningExamPack, nonceBump = 0) => {
      stopAllAudioAndMic();
      const nextNonce = sessionNonce + nonceBump + 1;
      setSessionNonce(nextNonce);
      const isReplay =
        (progress.listeningPacks[pack.id]?.attempts ?? 0) > 0 ||
        loadSeenQuestionIds(accountId, `ls-pack-${pack.id}`).length > 0;
      const mutRes = isReplay
        ? mutateListeningPackForReplay(pack, nextNonce + (Date.now() % 97))
        : { pack, mutated: false };
      if (mutRes.mutated) {
        recordDynamicMutationServed(accountId, mutRes.pack.questions.length);
      }
      const shuffled = selectAntiMemorizeSession<ListeningExamQuestion>(
        accountId,
        `ls-pack-${pack.id}`,
        [...mutRes.pack.questions],
        mutRes.pack.questions.length,
        { allowSurfaceVariation: false, sessionNonce: nextNonce }
      ).map((q, idx) =>
        applyBalancedToShuffled(q, `ls-pack:${pack.id}:${q.id}`, nextNonce + idx * 17)
      );
      setActivePack(mutRes.pack);
      setPackMutated(mutRes.mutated);
      setPackQuestions(shuffled);
      setPackQIdx(0);
      setPackPicked(null);
      setPackCorrectCount(0);
      setPackAudioPlays(0);
      setPackRevealScript(false);
      setPackSummary(null);
      setPreCountdownSec(5);
      setPreCountdownTarget('pack');
      SFX.click();
    },
    [accountId, progress.listeningPacks, sessionNonce, stopAllAudioAndMic]
  );

  const currentPackQ = packQuestions[packQIdx] ?? null;

  const finishListeningPack = useCallback(
    (finalCorrect: number) => {
      if (!activePack) return;
      const total = Math.max(1, packQuestions.length);
      const scorePct = Math.round((finalCorrect / total) * 100);
      const passed = scorePct >= passThresholdPct;
      const prevBest = progress.listeningPacks[activePack.id]?.bestScorePct ?? 0;
      const newlyPassed = passed && prevBest < passThresholdPct;

      markQuestionsSeen(
        accountId,
        `ls-pack-${activePack.id}`,
        packQuestions.map((q) => q.id)
      );
      recordListeningPackResult(accountId, {
        packId: activePack.id,
        scorePct,
        blindMode,
      });
      setProgressTick((t) => t + 1);

      const coins = passed ? (blindMode ? 650 : 480) : 180;
      if (coins > 0) {
        onRecordAnswer({
          dimension: 'listening',
          correct: passed,
          coinsBonus: coins,
        });
      }
      let keyAwarded = false;
      if (newlyPassed && onAwardKeys) {
        onAwardKeys(1, `声呐听力达标 · ${activePack.title}`);
        keyAwarded = true;
      }
      if (passed) SFX.extractSuccess();
      setPackRevealScript(true);
      setPackSummary({ scorePct, passed, coins, keyAwarded });
    },
    [
      accountId,
      activePack,
      blindMode,
      onAwardKeys,
      onRecordAnswer,
      packQuestions,
      passThresholdPct,
      progress.listeningPacks,
    ]
  );

  const handleChoosePackOption = (optIdx: number) => {
    if (!currentPackQ || packPicked !== null || !activePack) return;
    setPreCountdownSec(0);
    setPreCountdownTarget(null);
    setPackPicked(optIdx);
    const ok = optIdx === currentPackQ.answerIndex;
    const nextCorrect = packCorrectCount + (ok ? 1 : 0);
    if (ok) {
      setPackCorrectCount(nextCorrect);
      SFX.hit(1);
    } else {
      SFX.ricochet();
    }
    recordListeningAttempt(accountId, {
      taskType: activePack.taskType,
      correct: ok,
      playsUsed: Math.max(1, packAudioPlays),
      playbackRate: blindMode ? 1.0 : rate,
    });
    onRecordAnswer({
      dimension: 'listening',
      correct: ok,
      coinsBonus: ok ? 60 : 0,
      wrongBounty: ok
        ? undefined
        : {
            sourceType: 'listening',
            sector: activePack.stageBand === 'g8a_5_8' ? 'U6' : 'U2',
            prompt: currentPackQ.prompt,
            correctAnswer: currentPackQ.options[currentPackQ.answerIndex],
            userAnswer: currentPackQ.options[optIdx],
            ruleOrTip: currentPackQ.explanation,
            options: [...currentPackQ.options],
            rewardCoins: 120,
          },
    });
  };

  const handleNextPackQuestion = () => {
    if (packQIdx + 1 >= packQuestions.length) {
      finishListeningPack(packCorrectCount);
    } else {
      SFX.click();
      setPackQIdx((i) => i + 1);
      setPackPicked(null);
    }
  };

  // ==================== NEW SUB-TAB: SIGNAL-WORD CATCHER (30 K1-K12 DRILLS) ====================
  const filteredScDrills = useMemo(() => {
    const matched = filterSignalCatcherDrills({
      gradeBand: scGradeFilter,
      examScope: scTermFilter,
      trapType: scTrapFilter,
    });
    return matched.length > 0 ? matched : SIGNAL_CATCHER_DRILLS;
  }, [scGradeFilter, scTermFilter, scTrapFilter]);

  const activeScDrill: SignalCatcherDrill = useMemo(() => {
    if (scDrillId) {
      const found = filteredScDrills.find((d) => d.id === scDrillId);
      if (found) return found;
    }
    return filteredScDrills[0] ?? SIGNAL_CATCHER_DRILLS[0];
  }, [filteredScDrills, scDrillId]);

  const scShuffled = useMemo(() => {
    return shuffleOptionsBalanced(
      activeScDrill.signalChoices,
      activeScDrill.correctIndex,
      `sc:${activeScDrill.id}`,
      { seed: scChoiceSeed + activeScDrill.id.charCodeAt(activeScDrill.id.length - 1) }
    );
  }, [activeScDrill, scChoiceSeed]);

  const handleSelectScDrill = useCallback(
    (drill: SignalCatcherDrill) => {
      stopAllAudioAndMic();
      SFX.click();
      setScDrillId(drill.id);
      setScPicked(null);
      setScPlays(0);
      setScChoiceSeed((s) => s + 1);
    },
    [stopAllAudioAndMic]
  );

  const handlePickScChoice = useCallback(
    (optIdx: number) => {
      if (scPicked !== null) return;
      setScPicked(optIdx);
      const ok = optIdx === scShuffled.answerIndex;
      if (ok) {
        SFX.hit(2);
        setScClearedIds((prev) => ({ ...prev, [activeScDrill.id]: true }));
      } else {
        SFX.ricochet();
      }
      recordListeningAttempt(accountId, {
        taskType: 'signal_catcher',
        correct: ok,
        playsUsed: Math.max(1, scPlays),
        playbackRate: rate,
        trapType: activeScDrill.trapType,
      });
      onRecordAnswer({
        dimension: 'listening',
        correct: ok,
        coinsBonus: ok ? 80 : 0,
      });
    },
    [accountId, activeScDrill, onRecordAnswer, rate, scPicked, scPlays, scShuffled.answerIndex]
  );

  const handleNextScDrill = useCallback(() => {
    const curPos = filteredScDrills.findIndex((d) => d.id === activeScDrill.id);
    const nextDrill = filteredScDrills[(curPos + 1) % filteredScDrills.length];
    if (nextDrill) {
      handleSelectScDrill(nextDrill);
    }
  }, [activeScDrill.id, filteredScDrills, handleSelectScDrill]);

  // ==================== TAB 2: 10-QUESTION COMPREHENSIVE BLIND TEST ====================
  const startComprehensiveListeningTest = useCallback(() => {
    stopAllAudioAndMic();
    const nextNonce = sessionNonce + 1;
    setSessionNonce(nextNonce);
    const seenCompIds = new Set(loadSeenQuestionIds(accountId, 'ls-comp-test'));
    const pool = getListeningComprehensivePool();
    let mutatedCount = 0;
    const nextMutMap: Record<string, boolean> = {};
    const selected = selectAntiMemorizeSession<ListeningComprehensiveItem>(
      accountId,
      'ls-comp-test',
      pool,
      10,
      { allowSurfaceVariation: false, sessionNonce: nextNonce }
    ).map((item, idx) => {
      const shouldMutate = seenCompIds.has(item.id) || progress.listeningComprehensiveBestPct > 0;
      const mutRes = shouldMutate
        ? mutateComprehensiveListeningItemForReplay(item, nextNonce + idx * 29)
        : { item, mutated: false };
      if (mutRes.mutated) {
        mutatedCount += 1;
        nextMutMap[item.id] = true;
      }
      return applyBalancedToShuffled(
        mutRes.item,
        `ls-comp:${item.id}`,
        nextNonce + idx * 31
      );
    });
    if (mutatedCount > 0) {
      recordDynamicMutationServed(accountId, mutatedCount);
    }
    listenWarnPingedRef.current = false;
    setCompMutatedMap(nextMutMap);
    setCompItems(selected);
    setCompIdx(0);
    setCompAnswers({});
    setCompAudioPlays({});
    setCompSecondsLeft(LISTEN_TEST_LIMIT_SEC);
    setCompRunning(true);
    setCompResult(null);
    setPreCountdownSec(5);
    setPreCountdownTarget('comp');
    SFX.click();
  }, [accountId, progress.listeningComprehensiveBestPct, sessionNonce, stopAllAudioAndMic]);

  // 5-second Pre-Listening Countdown Auto-Chime & Neural MP3 Launch
  const launchTargetAfterPreRead = useCallback(
    (target: 'pack' | 'comp') => {
      setPreCountdownSec(0);
      setPreCountdownTarget(null);
      if (target === 'pack' && activePack && !packSummary) {
        setPackAudioPlays((c) => c + 1);
        playStudioTrack(`pack-${activePack.id}`, activePack.id, activePack.dialogueTurns, {
          overrideRate: blindMode ? 1.0 : rate,
          isMutatedDynamic: packMutated,
          withExamChime: true,
        });
      } else if (target === 'comp' && !compResult) {
        const cur = compItems[compIdx];
        if (!cur) return;
        const used = compAudioPlays[cur.id] ?? 0;
        if (used >= MAX_EXAM_AUDIO_PLAYS) return;
        setCompAudioPlays((prev) => ({ ...prev, [cur.id]: (prev[cur.id] ?? 0) + 1 }));
        playStudioTrack(`comp-${cur.id}`, cur.id, cur.dialogueTurns, {
          overrideRate: 1.0,
          isMutatedDynamic: Boolean(compMutatedMap[cur.id]),
          withExamChime: true,
        });
      }
    },
    [
      activePack,
      blindMode,
      compAudioPlays,
      compIdx,
      compItems,
      compMutatedMap,
      compResult,
      packMutated,
      packSummary,
      playStudioTrack,
      rate,
    ]
  );

  useEffect(() => {
    if (!preCountdownTarget || preCountdownSec <= 0) return;
    const tid = window.setTimeout(() => {
      if (preCountdownSec <= 1) {
        launchTargetAfterPreRead(preCountdownTarget);
      } else {
        setPreCountdownSec((s) => Math.max(0, s - 1));
      }
    }, 1000);
    return () => window.clearTimeout(tid);
  }, [launchTargetAfterPreRead, preCountdownSec, preCountdownTarget]);

  const submitComprehensiveListeningTest = useCallback(
    (timedOut = false) => {
      if (compItems.length === 0) return;
      stopAllAudioAndMic();
      let correctCount = 0;
      for (const item of compItems) {
        const picked = compAnswers[item.id];
        const ok = picked === item.answerIndex;
        if (ok) correctCount += 1;
        recordListeningAttempt(accountId, {
          taskType: item.taskType,
          correct: ok,
          playsUsed: Math.max(1, compAudioPlays[item.id] ?? 1),
          playbackRate: 1.0,
        });
        onRecordAnswer({
          dimension: 'listening',
          correct: ok,
          coinsBonus: ok ? 70 : 0,
          wrongBounty: ok
            ? undefined
            : {
                sourceType: 'listening',
                sector: 'U4',
                prompt: item.prompt,
                correctAnswer: item.options[item.answerIndex],
                userAnswer:
                  typeof picked === 'number' ? item.options[picked] : '未作答',
                ruleOrTip: item.explanation,
                options: [...item.options],
                rewardCoins: 140,
              },
        });
      }
      const scorePct = Math.round((correctCount / compItems.length) * 100);
      const passed = scorePct >= passThresholdPct;
      const prevBest = progress.listeningComprehensiveBestPct;
      const newlyPassed = passed && prevBest < passThresholdPct;

      markQuestionsSeen(
        accountId,
        'ls-comp-test',
        compItems.map((it) => it.id)
      );
      recordListeningPackResult(accountId, {
        packId: 'comprehensive_test',
        scorePct,
        blindMode: true,
        isComprehensiveTest: true,
      });
      setProgressTick((t) => t + 1);

      const coins = passed ? 1500 : 400;
      onRecordAnswer({ dimension: 'listening', correct: passed, coinsBonus: coins });
      let keyAwarded = false;
      if (newlyPassed && onAwardKeys) {
        onAwardKeys(1, '声呐听力综合盲听验收达标');
        keyAwarded = true;
      }
      if (passed) SFX.extractSuccess();
      setCompRunning(false);
      setCompResult({
        scorePct,
        correctCount,
        total: compItems.length,
        passed,
        coins,
        keyAwarded,
        timedOut,
      });
    },
    [
      accountId,
      compAnswers,
      compAudioPlays,
      compItems,
      onAwardKeys,
      onRecordAnswer,
      passThresholdPct,
      progress.listeningComprehensiveBestPct,
      stopAllAudioAndMic,
    ]
  );

  // Auto-submit listening test strictly when timer hits 00:00
  useEffect(() => {
    if (!compRunning || compResult || compSecondsLeft !== 0 || compItems.length === 0) {
      return;
    }
    const tid = window.setTimeout(() => {
      submitComprehensiveListeningTest(true);
    }, 0);
    return () => window.clearTimeout(tid);
  }, [compItems.length, compResult, compRunning, compSecondsLeft, submitComprehensiveListeningTest]);

  // ==================== TAB 3: SPEAKING 4-STAGE TRAINING ====================
  const filteredSpeakTasks = useMemo(() => {
    if (speakTypeFilter === 'all') return SPEAKING_EXAM_TASKS;
    return getSpeakingTasksByType(speakTypeFilter);
  }, [speakTypeFilter]);

  const openSpeakTask = useCallback(
    (task: SpeakingExamTask) => {
      stopAllAudioAndMic();
      const nextNonce = sessionNonce + 1;
      setSessionNonce(nextNonce);
      const adapted = toSpeakingChoiceQuestion(task);
      const balanced = shuffleOptionsBalanced(
        adapted.options,
        adapted.answerIndex,
        `ls-speak:${task.id}`,
        { seed: nextNonce }
      );
      setSilentShuffled({
        ...adapted,
        options: balanced.options,
        answerIndex: balanced.answerIndex,
        originalOptionOrder: balanced.originalOptionOrder,
        variantSeed: nextNonce,
      });
      setActiveSpeakTask(task);
      setMicTranscript('');
      setMicError('');
      setMicEval(null);
      setSilentPicked(null);
      setSpeakDoneBanner(null);
      SFX.click();
    },
    [sessionNonce, stopAllAudioAndMic]
  );

  const settleSpeakingTask = useCallback(
    (task: SpeakingExamTask, scorePct: number, usedLiveMic: boolean) => {
      const passed = scorePct >= passThresholdPct;
      const prevBest = progress.speakingTasks[task.id]?.bestScorePct ?? 0;
      const newlyPassed = passed && prevBest < passThresholdPct;
      recordSpeakingTaskResult(accountId, {
        taskId: task.id,
        scorePct,
        usedLiveMic,
      });
      setProgressTick((t) => t + 1);
      onRecordAnswer({
        dimension: 'listening',
        correct: passed,
        coinsBonus: passed ? 360 : 100,
      });
      let keyAwarded = false;
      if (newlyPassed && onAwardKeys) {
        onAwardKeys(1, `声呐口语达标 · ${task.title}`);
        keyAwarded = true;
      }
      if (passed) SFX.extractSuccess();
      setSpeakDoneBanner({ scorePct, passed, keyAwarded });
    },
    [
      accountId,
      onAwardKeys,
      onRecordAnswer,
      passThresholdPct,
      progress.speakingTasks,
    ]
  );

  const startLiveMicCapture = useCallback(
    (
      task: SpeakingExamTask,
      onEvaluated: (res: {
        scorePct: number;
        matchedKeywords: string[];
        missedKeywords: string[];
        passed: boolean;
      }) => void
    ) => {
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        setMicError('当前环境不支持实时麦克风识别，已可直接切换「静默 4 选 1 情景应答」完成。');
        setSpeakInputMode('silent');
        return;
      }
      stopAllAudioAndMic();
      setMicError('');
      setMicTranscript('');
      try {
        const rec = new Ctor();
        rec.lang = 'en-US';
        rec.continuous = false;
        rec.interimResults = true;
        rec.maxAlternatives = 2;

        let latestTranscript = '';
        rec.onresult = (ev) => {
          const pieces: string[] = [];
          for (let i = 0; i < ev.results.length; i += 1) {
            const alt = ev.results[i]?.[0]?.transcript;
            if (alt) pieces.push(alt);
          }
          latestTranscript = pieces.join(' ').trim();
          setMicTranscript(latestTranscript);
        };
        rec.onerror = (ev) => {
          const code = ev.error || 'unknown';
          if (code === 'not-allowed' || code === 'service-not-allowed') {
            setMicError('未获得麦克风权限，可一键切换下方「静默 4 选 1 情景应答」。');
          } else if (code !== 'aborted') {
            setMicError('未捕捉到清晰英文语音，可重说一次或切换「静默 4 选 1 情景应答」。');
          }
          setIsRecording(false);
          recognitionRef.current = null;
        };
        rec.onend = () => {
          setIsRecording(false);
          recognitionRef.current = null;
          if (latestTranscript.trim().length > 0) {
            const scored = evaluateSpokenTranscript(latestTranscript, task);
            const passed = scored.scorePct >= passThresholdPct;
            onEvaluated({ ...scored, passed });
          }
        };

        recognitionRef.current = rec;
        setIsRecording(true);
        SFX.click();
        rec.start();
      } catch {
        setMicError('麦克风启动受限，已可一键切换「静默 4 选 1 情景应答」。');
        setSpeakInputMode('silent');
      }
    },
    [passThresholdPct, stopAllAudioAndMic]
  );

  // ==================== TAB 4: SPEAKING 4-TYPE COMPREHENSIVE ASSESSMENT ====================
  const startComprehensiveSpeakingTest = useCallback(() => {
    stopAllAudioAndMic();
    const nextNonce = sessionNonce + 1;
    setSessionNonce(nextNonce);
    const chosen: SpeakingExamTask[] = [];
    for (const st of SPEAKING_TYPES_ORDER) {
      const pool = getSpeakingTasksByType(st);
      const adapters = pool.map(toSpeakingChoiceQuestion);
      const picked = selectAntiMemorizeSession<SpeakingChoiceAdapterItem>(
        accountId,
        `ls-speak-comp-${st}`,
        adapters,
        1,
        { allowSurfaceVariation: false, sessionNonce: nextNonce }
      )[0];
      const matched = pool.find((t) => t.id === picked?.taskId) ?? pool[0];
      if (matched) chosen.push(matched);
    }
    speakWarnPingedRef.current = false;
    setSpeakTestTasks(chosen);
    setSpeakTestIdx(0);
    setSpeakTestScores([]);
    setSpeakTestStepScore(null);
    setSpeakTestSilentPicked(null);
    setSpeakTestAudioPlays({});
    setSpeakTestSecondsLeft(SPEAK_TEST_LIMIT_SEC);
    setSpeakTestRunning(true);
    setSpeakTestFinal(null);
    setMicTranscript('');
    setMicError('');
    setMicEval(null);
    if (chosen[0]) {
      const adapted0 = toSpeakingChoiceQuestion(chosen[0]);
      const bal0 = shuffleOptionsBalanced(
        adapted0.options,
        adapted0.answerIndex,
        `ls-speak-test:${chosen[0].id}`,
        { seed: nextNonce + 7 }
      );
      setSpeakTestSilentQ({
        ...adapted0,
        options: bal0.options,
        answerIndex: bal0.answerIndex,
        originalOptionOrder: bal0.originalOptionOrder,
        variantSeed: nextNonce + 7,
      });
    }
    SFX.click();
  }, [accountId, sessionNonce, stopAllAudioAndMic]);

  const currentSpeakTestTask = speakTestTasks[speakTestIdx] ?? null;

  const commitSpeakTestStep = useCallback(
    (scorePct: number, usedLiveMic: boolean) => {
      if (!currentSpeakTestTask) return;
      setSpeakTestStepScore(scorePct);
      setSpeakTestScores((prev) => [
        ...prev,
        { task: currentSpeakTestTask, scorePct, usedLiveMic },
      ]);
      markQuestionsSeen(accountId, `ls-speak-comp-${currentSpeakTestTask.taskType}`, [
        toSpeakingChoiceQuestion(currentSpeakTestTask).id,
      ]);
      recordSpeakingTaskResult(accountId, {
        taskId: currentSpeakTestTask.id,
        scorePct,
        usedLiveMic,
      });
    },
    [accountId, currentSpeakTestTask]
  );

  const finalizeSpeakingTest = useCallback(
    (timedOut = false) => {
      stopAllAudioAndMic();
      const totalSlots = Math.max(1, speakTestTasks.length);
      const sum = speakTestScores.reduce((acc, s) => acc + s.scorePct, 0);
      const avgPct = Math.round(sum / totalSlots);
      const passed = avgPct >= passThresholdPct;
      const prevBest = progress.speakingComprehensiveBestPct;
      const newlyPassed = passed && prevBest < passThresholdPct;

      recordSpeakingTaskResult(accountId, {
        taskId: 'comprehensive_test',
        scorePct: avgPct,
        usedLiveMic: speakTestScores.some((s) => s.usedLiveMic),
        isComprehensiveTest: true,
      });
      setProgressTick((t) => t + 1);

      const coins = passed ? 1400 : 380;
      onRecordAnswer({ dimension: 'listening', correct: passed, coinsBonus: coins });
      let keyAwarded = false;
      if (newlyPassed && onAwardKeys) {
        onAwardKeys(1, '声呐口语 4 阶综合验收达标');
        keyAwarded = true;
      }
      if (passed) SFX.extractSuccess();
      setSpeakTestRunning(false);
      setSpeakTestFinal({ avgPct, passed, coins, keyAwarded, timedOut });
    },
    [
      accountId,
      onAwardKeys,
      onRecordAnswer,
      passThresholdPct,
      progress.speakingComprehensiveBestPct,
      speakTestScores,
      speakTestTasks.length,
      stopAllAudioAndMic,
    ]
  );

  // Auto-submit speaking test strictly when timer hits 00:00
  useEffect(() => {
    if (
      !speakTestRunning ||
      speakTestFinal ||
      speakTestSecondsLeft !== 0 ||
      speakTestTasks.length === 0
    ) {
      return;
    }
    const tid = window.setTimeout(() => {
      finalizeSpeakingTest(true);
    }, 0);
    return () => window.clearTimeout(tid);
  }, [
    finalizeSpeakingTest,
    speakTestFinal,
    speakTestRunning,
    speakTestSecondsLeft,
    speakTestTasks.length,
  ]);

  const advanceSpeakTestStep = useCallback(() => {
    stopAllAudioAndMic();
    if (speakTestIdx + 1 >= speakTestTasks.length) {
      finalizeSpeakingTest(false);
    } else {
      const nextIdx = speakTestIdx + 1;
      const nextTask = speakTestTasks[nextIdx];
      setSpeakTestIdx(nextIdx);
      setSpeakTestStepScore(null);
      setSpeakTestSilentPicked(null);
      setMicTranscript('');
      setMicError('');
      setMicEval(null);
      if (nextTask) {
        const adaptedNext = toSpeakingChoiceQuestion(nextTask);
        const balNext = shuffleOptionsBalanced(
          adaptedNext.options,
          adaptedNext.answerIndex,
          `ls-speak-test:${nextTask.id}`,
          { seed: sessionNonce + nextIdx + 19 }
        );
        setSpeakTestSilentQ({
          ...adaptedNext,
          options: balNext.options,
          answerIndex: balNext.answerIndex,
          originalOptionOrder: balNext.originalOptionOrder,
          variantSeed: sessionNonce + nextIdx + 19,
        });
      }
      SFX.click();
    }
  }, [
    finalizeSpeakingTest,
    sessionNonce,
    speakTestIdx,
    speakTestTasks,
    stopAllAudioAndMic,
  ]);

  const renderStickyTimerBar = (
    secondsLeft: number,
    totalSec: number,
    label: string,
    rightAction?: React.ReactNode
  ) => {
    const ratio = totalSec > 0 ? Math.max(0, Math.min(1, secondsLeft / totalSec)) : 0;
    const isCritical = secondsLeft <= 60 || ratio <= 0.1;
    const isWarn = !isCritical && (secondsLeft <= Math.round(totalSec * 0.25) || secondsLeft <= 150);
    const remainMinCeil = Math.max(1, Math.ceil(secondsLeft / 60));
    const statusText = isCritical
      ? '最后 60 秒 · 到时自动锁定交卷'
      : isWarn
        ? `剩余不足 ${remainMinCeil} 分钟 · 请抓紧核对`
        : `${label} · 到时自动锁卷结算`;
    return (
      <div
        id="ls-test-timer-bar"
        className={`mission-timer-bar ${isCritical ? 'is-critical' : isWarn ? 'is-warn' : ''}`}
        role="timer"
        aria-live="polite"
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
            width: '100%',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
            <span className="mission-timer-digits" style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
              剩余 {formatTimer(secondsLeft)} / {formatTimer(totalSec)}
            </span>
            <span className="mission-timer-status" style={{ fontSize: 12, fontWeight: 700 }}>
              {statusText}
            </span>
          </div>
          {rightAction}
        </div>
        <div className="mission-timer-track">
          <div
            className="mission-timer-fill"
            style={{ width: `${Math.round(ratio * 100)}%` }}
          />
        </div>
      </div>
    );
  };

  const tabMeta: Array<{ id: HubTab; domId: string; label: string; shortLabel: string }> = [
    { id: 'listen_train', domId: 'ls-tab-listen-train', label: '听力 4 阶特训', shortLabel: '听力特训' },
    { id: 'signal_catcher', domId: 'tab-signal-catcher', label: '信号词抓听 (30题)', shortLabel: '信号抓听' },
    { id: 'listen_test', domId: 'ls-tab-listen-test', label: '听力综合盲测 (10题)', shortLabel: '听力盲测' },
    { id: 'speak_train', domId: 'ls-tab-speak-train', label: '口语 4 阶特训', shortLabel: '口语特训' },
    { id: 'speak_test', domId: 'ls-tab-speak-test', label: '口语综合验收 (4阶)', shortLabel: '口语验收' },
  ];

  const renderIntensiveTranscript = (cfg: {
    trackKey: string;
    trackId: string;
    turns: Array<{ speaker: 'M' | 'F' | 'N'; text: string }>;
    transcriptEn: string[];
    transcriptZh: string[];
    isMutated?: boolean;
    evidenceTurnIndices?: number[];
    distractorTurnIndices?: number[];
    connectedSpeechTips?: ConnectedSpeechTip[];
    activeRate: number;
  }) => {
    const evSet = new Set(cfg.evidenceTurnIndices ?? []);
    const distSet = new Set(cfg.distractorTurnIndices ?? []);
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 7,
          paddingTop: 8,
          borderTop: '1px solid rgba(255,255,255,0.07)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            flexWrap: 'wrap',
            fontSize: 11.5,
            color: '#9AA6B8',
          }}
        >
          <span>点击任意一句单句回听 · 点右侧「单句循环」反复磨耳朵</span>
          <span style={{ fontFamily: 'var(--font-mono)', color: '#E2B86B' }}>
            当前精听倍速 {cfg.activeRate}×
          </span>
        </div>

        {cfg.transcriptEn.map((line, i) => {
          const isPlayingThis =
            playingAudioKey === cfg.trackKey ||
            playingAudioKey === `${cfg.trackKey}-turn-${i}` ||
            playingAudioKey === `${cfg.trackKey}-loop-${i}`;
          const rowPlaying = isPlayingThis && activeTurnIdx === i;
          const isLoopingThis = loopingTurnKey === `${cfg.trackId}:${i}`;
          const isEvidence = evSet.has(i);
          const isDistractor = !isEvidence && distSet.has(i);
          const rowClasses = [
            'listen-turn-row',
            rowPlaying ? 'listen-turn-row--playing' : '',
            isEvidence ? 'listen-turn-row--evidence' : '',
            isDistractor ? 'listen-turn-row--distractor' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <div key={`${cfg.trackKey}-t-${i}`} className={rowClasses}>
              <button
                type="button"
                onClick={() =>
                  playStudioTrack(`${cfg.trackKey}-turn-${i}`, cfg.trackId, cfg.turns, {
                    overrideRate: cfg.activeRate,
                    isMutatedDynamic: cfg.isMutated,
                    startTurnIndex: i,
                    stopAfterTurnIndex: i,
                  })
                }
                style={{
                  flex: 1,
                  minWidth: 0,
                  background: 'transparent',
                  border: 'none',
                  padding: 0,
                  textAlign: 'left',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 3,
                }}
                title="点击单句精准回听"
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 13.5, color: '#F4F6FA', fontWeight: 500, lineHeight: 1.45 }}>
                    {line}
                  </span>
                  {isEvidence && (
                    <span className="listen-turn-badge is-evidence">答案依据</span>
                  )}
                  {isDistractor && (
                    <span className="listen-turn-badge is-distractor">干扰陷阱</span>
                  )}
                </div>
                {cfg.transcriptZh[i] && (
                  <div style={{ fontSize: 12, color: '#9AA6B8', lineHeight: 1.4 }}>
                    {cfg.transcriptZh[i]}
                  </div>
                )}
              </button>

              <button
                type="button"
                className={`btn-turn-loop ${isLoopingThis ? 'active' : ''}`}
                aria-pressed={isLoopingThis}
                onClick={() =>
                  playStudioTrack(`${cfg.trackKey}-loop-${i}`, cfg.trackId, cfg.turns, {
                    overrideRate: cfg.activeRate,
                    isMutatedDynamic: cfg.isMutated,
                    loopTurnIndex: i,
                  })
                }
                title={isLoopingThis ? '停止单句循环' : 'A-B 单句循环精听'}
              >
                <Repeat size={12} />
                <span>{isLoopingThis ? '循环中' : '单句循环'}</span>
              </button>
            </div>
          );
        })}

        {cfg.connectedSpeechTips && cfg.connectedSpeechTips.length > 0 && (
          <div className="listen-phonetics-strip" aria-label="连读弱读拆解">
            {cfg.connectedSpeechTips.map((tip, tidx) => (
              <div key={`${cfg.trackKey}-ph-${tidx}`} className="listen-phonetic-chip">
                <strong style={{ color: '#F0CF8E' }}>{tip.phrase}</strong>
                <span style={{ fontFamily: 'var(--font-mono)', color: '#7DD3FC' }}>
                  [{tip.soundsLike}]
                </span>
                <span style={{ color: '#CBD4E1' }}>{tip.noteZh}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderSpeakingDisabledGate = () => (
    <div
      id="ls-speaking-disabled-gate"
      className="panel"
      style={{
        padding: 20,
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        borderLeft: '3px solid #E2B86B',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <IconLock size={16} color="#E2B86B" />
        <strong style={{ fontSize: 15.5, color: '#F4F6FA' }}>
          口语跟读与对话训练当前由家长终端暂关
        </strong>
      </div>
      <p style={{ fontSize: 13, color: '#9AA6B8', margin: 0, lineHeight: 1.6 }}>
        为便于不同场景控制麦克风使用，家长可在「系统终端设置 → 口语跟读开关」中随时一键开启。开启后将立即解锁听后朗读、听后快答、要点转述与情景口语 4 阶全套训练与综合验收（并内置无麦静默 4 选 1 兜底）。
      </p>
      {onNavigateParent && (
        <div>
          <button
            id="btn-ls-goto-parent-speaking"
            type="button"
            className="btn btn-outline-gold btn-sm"
            onClick={() => {
              SFX.click();
              onNavigateParent();
            }}
          >
            <IconShield size={14} />
            <span>前往系统终端开启口语模块</span>
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div
      id="listening-speaking-hub"
      style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}
    >
      {/* TOP HERO SUMMARY CARD */}
      <div
        id="ls-hub-hero"
        className="panel"
        style={{
          padding: '16px 18px',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ minWidth: 0, flex: '1 1 260px' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                flexWrap: 'wrap',
                fontFamily: 'var(--font-mono)',
                fontSize: 11,
                letterSpacing: '0.08em',
                color: '#E2B86B',
                fontWeight: 700,
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <IconHeadphones size={13} color="#E2B86B" />
                <span>SONAR INTENSIVE LISTENING STUDIO</span>
              </span>
              <span className="listen-neural-badge">
                真人神经多角色语音 · US / UK
              </span>
            </div>
            <h2 style={{ fontSize: 19, color: '#F4F6FA', marginTop: 4 }}>
              声呐四步精听与口语工坊 · {GRADE_BAND_META[studentGradeBand].label}适配
            </h2>
            <p style={{ fontSize: 12.5, color: '#9AA6B8', margin: '4px 0 0', lineHeight: 1.5 }}>
              {safeCopy(
                '真实美/英多角色神经语音 + 5 秒审题预读 + 信号词零打字抓听 + 逐句点击与 A-B 单句循环精听，彻底打通听辨盲区。'
              )}
            </p>
          </div>

          <div
            style={{
              display: 'flex',
              gap: 8,
              flexWrap: 'wrap',
              alignItems: 'center',
            }}
          >
            <div
              className="panel-inset"
              style={{ padding: '8px 12px', minWidth: 118, textAlign: 'left' }}
            >
              <div style={{ fontSize: 11, color: '#9AA6B8' }}>听力场景达标</div>
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 18,
                  fontWeight: 800,
                  color: '#F4F6FA',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {summary.listeningPacksCompleted}/{summary.listeningPacksTotal}
              </div>
              <div style={{ fontSize: 10.5, color: summary.passedListeningComprehensive ? '#2DD48A' : '#E2B86B' }}>
                盲测最佳 {summary.listeningComprehensiveBestPct}%
              </div>
            </div>

            <div
              className="panel-inset"
              style={{ padding: '8px 12px', minWidth: 118, textAlign: 'left' }}
            >
              <div style={{ fontSize: 11, color: '#9AA6B8' }}>口语 4 阶达标</div>
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 18,
                  fontWeight: 800,
                  color: '#F4F6FA',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {summary.speakingTasksCompleted}/{summary.speakingTasksTotal}
              </div>
              <div style={{ fontSize: 10.5, color: summary.passedSpeakingComprehensive ? '#2DD48A' : '#E2B86B' }}>
                验收最佳 {summary.speakingComprehensiveBestPct}%
              </div>
            </div>
          </div>
        </div>

        {/* 3-Speed .listen-speed-group + Grade-Band Recommendation + Blind Mode Global Toolbar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
            paddingTop: 10,
            borderTop: '1px solid rgba(255, 255, 255, 0.08)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div className="listen-speed-group" role="group" aria-label="精听三档倍速">
              {SPEED_PRESETS.map((sp) => {
                const active = Math.abs(rate - sp.value) < 0.06;
                return (
                  <button
                    key={sp.value}
                    type="button"
                    className={`btn btn-sm ${active ? 'btn-outline-gold' : 'btn-secondary'}`}
                    style={{ minHeight: 34, padding: '4px 10px', fontSize: 11.5, fontFamily: 'var(--font-mono)' }}
                    onClick={() => {
                      SFX.click();
                      setRate(sp.value);
                    }}
                  >
                    {sp.label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              className="tag"
              style={{ fontSize: 11, cursor: 'pointer', fontFamily: 'var(--font-mono)' }}
              onClick={() => {
                SFX.click();
                setRate(recommendedRate);
              }}
              title="一键恢复当前学段推荐语速"
            >
              学段推荐：{GRADE_BAND_META[studentGradeBand].label} {GRADE_BAND_META[studentGradeBand].speedText}
            </button>
          </div>

          <button
            id="btn-ls-blind-toggle"
            type="button"
            className={`btn btn-sm ${blindMode ? 'btn-outline-gold' : 'btn-secondary'}`}
            style={{ minHeight: 36, padding: '5px 11px', fontSize: 12 }}
            onClick={() => {
              SFX.click();
              setBlindMode((v) => !v);
            }}
          >
            <IconShield size={13} />
            <span>盲听模式（隐藏文本）：{blindMode ? '已开启' : '已关闭'}</span>
          </button>
        </div>

        {/* 5-Mode Underline Tabs (Incl. #tab-signal-catcher!) */}
        <div className="v13-underline-tabs" role="tablist" aria-label="声呐听说模式切换">
          {tabMeta.map((t) => (
            <button
              key={t.id}
              id={t.domId}
              type="button"
              role="tab"
              aria-selected={activeTab === t.id}
              className={`v13-underline-tab ${activeTab === t.id ? 'active' : ''}`}
              onClick={() => {
                SFX.click();
                stopAllAudioAndMic();
                setActiveTab(t.id);
              }}
            >
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ==================== TAB 1: LISTENING 4-TYPE TRAINING ==================== */}
      {activeTab === 'listen_train' && (
        <>
          {!activePack ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {/* Stage Band + Term Scope Filter Strip */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="v13-sector-strip" role="tablist" aria-label="按阶段筛选听力场景">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={stageFilter === 'all'}
                    className={`v13-sector-chip ${stageFilter === 'all' ? 'active' : ''}`}
                    onClick={() => {
                      SFX.click();
                      setStageFilter('all');
                    }}
                  >
                    全部场景 ({LISTENING_EXAM_PACKS.length})
                  </button>
                  {(Object.keys(LISTENING_STAGE_META) as ListeningStageBand[]).map((band) => {
                    const meta = LISTENING_STAGE_META[band];
                    const cnt = LISTENING_EXAM_PACKS.filter((p) => p.stageBand === band).length;
                    return (
                      <button
                        key={band}
                        type="button"
                        role="tab"
                        aria-selected={stageFilter === band}
                        className={`v13-sector-chip ${stageFilter === band ? 'active' : ''}`}
                        onClick={() => {
                          SFX.click();
                          setStageFilter(band);
                        }}
                      >
                        {meta.label} ({cnt})
                      </button>
                    );
                  })}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 11.5, color: '#9AA6B8' }}>册次范围：</span>
                  {(['all', 'midterm', 'final'] as const).map((sc) => (
                    <button
                      key={`train-scope-${sc}`}
                      type="button"
                      className={`btn btn-sm ${termScopeFilter === sc ? 'btn-outline-gold' : 'btn-secondary'}`}
                      style={{ minHeight: 32, padding: '3px 10px', fontSize: 11.5 }}
                      onClick={() => {
                        SFX.click();
                        setTermScopeFilter(sc);
                      }}
                    >
                      {sc === 'all' ? '全部阶段' : TERM_SCOPE_META[sc].label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 4 Listening Task Type Completion Chips */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                  gap: 8,
                }}
              >
                {(Object.keys(LISTENING_TASK_TYPE_META) as Array<keyof typeof LISTENING_TASK_TYPE_META>).map(
                  (tt) => {
                    const meta = LISTENING_TASK_TYPE_META[tt];
                    const stat = summary.listeningByType[tt];
                    return (
                      <div key={tt} className="panel-inset" style={{ padding: '9px 11px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                          <strong style={{ fontSize: 12.5, color: '#F4F6FA' }}>{meta.label}</strong>
                          <span
                            style={{
                              fontFamily: 'var(--font-mono)',
                              fontSize: 11.5,
                              color: stat.completed >= stat.total ? '#2DD48A' : '#E2B86B',
                              fontWeight: 700,
                            }}
                          >
                            {stat.completed}/{stat.total}
                          </span>
                        </div>
                        <div style={{ fontSize: 11, color: '#9AA6B8', marginTop: 3 }}>
                          {meta.tip}
                        </div>
                      </div>
                    );
                  }
                )}
              </div>

              {/* Pack Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
                  gap: 10,
                }}
              >
                {filteredPacks.map((pack) => {
                  const rec = progress.listeningPacks[pack.id];
                  const cleared = (rec?.bestScorePct ?? 0) >= passThresholdPct;
                  const stageMeta = LISTENING_STAGE_META[pack.stageBand];
                  const typeMeta = LISTENING_TASK_TYPE_META[pack.taskType];
                  const ann = getPackListeningAnnotations(pack.id);
                  return (
                    <div
                      key={pack.id}
                      id={`ls-pack-${pack.id}`}
                      className="panel"
                      style={{
                        padding: '13px 14px',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: 10,
                        borderColor: cleared ? 'rgba(45, 212, 138, 0.32)' : undefined,
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span className="tag" style={{ fontSize: 10.5 }}>
                            {stageMeta.shortLabel} · {typeMeta.label}
                          </span>
                          <span
                            className={`listen-neural-badge ${ann.accent === 'UK' ? 'is-uk' : 'is-us'}`}
                            style={{ fontSize: 10.5 }}
                          >
                            {ann.accent === 'UK' ? '英音 UK' : '美音 US'}
                          </span>
                          {cleared ? (
                            <span className="tag tag-emerald" style={{ fontSize: 10.5 }}>
                              <IconCheck size={11} /> 最高 {rec.bestScorePct}%
                            </span>
                          ) : rec ? (
                            <span className="tag tag-amber" style={{ fontSize: 10.5 }}>
                              最佳 {rec.bestScorePct}%
                            </span>
                          ) : (
                            <span style={{ fontSize: 11, color: '#8295AE' }}>待首通</span>
                          )}
                        </div>
                        <strong style={{ fontSize: 15, color: '#F2F6FC' }}>
                          {safeCopy(pack.title)}
                        </strong>
                        <p style={{ fontSize: 12.2, color: '#A8B9CF', margin: 0, lineHeight: 1.48 }}>
                          {safeCopy(pack.subtitle)}
                        </p>
                      </div>

                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ width: '100%', justifyContent: 'space-between', minHeight: 40 }}
                        onClick={() => startListeningPack(pack)}
                      >
                        <span>{cleared ? '换序洗牌再练 (4题)' : '进入声呐精听 (4题)'}</span>
                        <IconChevronRight size={14} color="#E2B86B" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* ACTIVE PACK RUNNER */
            (() => {
              const packAnn = getPackListeningAnnotations(activePack.id);
              const curKeyword = currentPackQ
                ? packAnn.questionKeywords[currentPackQ.id] || '锁定关键疑问词'
                : '锁定关键疑问词';
              const packInReview = packPicked !== null || packSummary !== null;
              const packPlaysLeft = Math.max(0, MAX_EXAM_AUDIO_PLAYS - packAudioPlays);
              const limitActive = blindMode && !packInReview;
              const activeAccent = activeAudioAccent ?? packAnn.accent;
              return (
                <div id="ls-listen-runner" className="panel" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span className="tag" style={{ fontSize: 11 }}>
                          {LISTENING_STAGE_META[activePack.stageBand].label} ·{' '}
                          {LISTENING_TASK_TYPE_META[activePack.taskType].label}
                        </span>
                        <span className="listen-neural-badge">
                          {activeAudioMode === 'speech_fallback' && packMutated
                            ? '动态变式合成语音'
                            : `真人神经语音 · ${activeAccent === 'UK' ? '英音 UK' : '美音 US'}`}
                        </span>
                      </div>
                      <h3 style={{ fontSize: 17, color: '#F4F6FA', marginTop: 6 }}>
                        {safeCopy(activePack.title)}
                      </h3>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        stopAllAudioAndMic();
                        setActivePack(null);
                      }}
                    >
                      返回听力大厅
                    </button>
                  </div>

                  {/* 5-Second Pre-Listening Preview Banner */}
                  {preCountdownTarget === 'pack' && preCountdownSec > 0 && !packSummary && (
                    <div className="listen-pre-banner" role="status" aria-live="polite">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <IconBolt size={14} color="#E2B86B" />
                        <strong style={{ fontSize: 13, color: '#F0CF8E' }}>
                          预读题干 {preCountdownSec}s · 锁定高亮关键词
                        </strong>
                        <span className="listen-wh-highlight">{curKeyword}</span>
                      </div>
                      <button
                        id="btn-ls-skip-preread"
                        type="button"
                        className="btn btn-outline-gold btn-sm"
                        style={{ minHeight: 32, padding: '3px 10px', fontSize: 12 }}
                        onClick={() => launchTargetAfterPreRead('pack')}
                      >
                        <Play size={12} /> 立即开播
                      </button>
                    </div>
                  )}

                  {/* Audio Player Box */}
                  <div
                    className="panel-inset"
                    style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 10 }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                        <button
                          id="btn-ls-play-pack"
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={limitActive && packPlaysLeft <= 0}
                          onClick={() => {
                            if (limitActive) {
                              if (packPlaysLeft <= 0) return;
                              const nextPlays = packAudioPlays + 1;
                              setPackAudioPlays(nextPlays);
                              playStudioTrack(`pack-${activePack.id}`, activePack.id, activePack.dialogueTurns, {
                                overrideRate: 1.0,
                                isMutatedDynamic: packMutated,
                                withExamChime: nextPlays === 1,
                              });
                            } else {
                              playStudioTrack(`pack-${activePack.id}`, activePack.id, activePack.dialogueTurns, {
                                overrideRate: rate,
                                isMutatedDynamic: packMutated,
                                withExamChime: packAudioPlays === 0,
                              });
                              setPackAudioPlays((c) => c + 1);
                            }
                          }}
                        >
                          {playingAudioKey === `pack-${activePack.id}` ? (
                            <Pause size={14} />
                          ) : (
                            <Play size={14} />
                          )}
                          <span>
                            {playingAudioKey === `pack-${activePack.id}`
                              ? `播音中 (${activeTurnIdx + 1}/${activePack.dialogueTurns.length})`
                              : limitActive
                                ? packPlaysLeft > 0
                                  ? `播放神经语音（剩余 ${packPlaysLeft}/${MAX_EXAM_AUDIO_PLAYS} 遍 · 1.0×）`
                                  : '已听完 2 遍（作答后可无限精听）'
                                : `无限精听对话 (${rate}×)`}
                          </span>
                        </button>
                        {!limitActive && (
                          <div className="listen-speed-group" role="group" aria-label="精听倍速">
                            {SPEED_PRESETS.map((sp) => (
                              <button
                                key={`pk-sp-${sp.value}`}
                                type="button"
                                className={`btn btn-sm ${Math.abs(rate - sp.value) < 0.06 ? 'btn-outline-gold' : 'btn-secondary'}`}
                                style={{ minHeight: 32, padding: '3px 8px', fontSize: 11.5, fontFamily: 'var(--font-mono)' }}
                                onClick={() => {
                                  SFX.click();
                                  setRate(sp.value);
                                }}
                              >
                                {sp.value}×
                              </button>
                            ))}
                          </div>
                        )}
                        {playingAudioKey && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={stopAllAudioAndMic}
                          >
                            停止播音
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setPackRevealScript((v) => !v)}
                      >
                        {!blindMode || packRevealScript || packSummary
                          ? '收起精听原文'
                          : '展开精听原文'}
                      </button>
                    </div>

                    {blindMode && !packRevealScript && !packSummary ? (
                      <div style={{ fontSize: 12.5, color: '#9AA6B8' }}>
                        当前为盲听模式：作答前默认 1.0× 原速限听 2 遍；作答或进入复盘后，立刻解锁逐句点击回听、A-B 单句循环、红绿陷阱高亮与连读拆解！
                      </div>
                    ) : null}

                    {!(blindMode && !packRevealScript && !packSummary) &&
                      renderIntensiveTranscript({
                        trackKey: `pack-${activePack.id}`,
                        trackId: activePack.id,
                        turns: activePack.dialogueTurns,
                        transcriptEn: activePack.transcriptEn,
                        transcriptZh: activePack.transcriptZh,
                        isMutated: packMutated,
                        evidenceTurnIndices: packAnn.evidenceTurnIndices,
                        distractorTurnIndices: packAnn.distractorTurnIndices,
                        connectedSpeechTips: packAnn.connectedSpeechTips,
                        activeRate: rate,
                      })}
                  </div>

                  {/* Question OR Summary */}
                  {packSummary ? (
                    <div
                      id="ls-pack-summary"
                      className="panel-inset"
                      style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                        <div>
                          <div style={{ fontSize: 12, color: '#9AA6B8' }}>本组声呐听力结算</div>
                          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 30, fontWeight: 800, color: '#F4F6FA' }}>
                            {packSummary.scorePct}%
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          <span className={`tag ${packSummary.passed ? 'tag-emerald' : 'tag-amber'}`}>
                            {packSummary.passed ? `达标 (≥${passThresholdPct}%)` : `未达标线 (${passThresholdPct}%)`}
                          </span>
                          <span className="tag tag-amber">+{packSummary.coins} 星盾币</span>
                          {packSummary.keyAwarded && (
                            <span className="tag tag-emerald">
                              <IconKey size={11} /> 星穹密匙 +1
                            </span>
                          )}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => startListeningPack(activePack, 1)}
                        >
                          <RotateCcw size={14} />
                          <span>打乱变式再练一次</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setActivePack(null)}
                        >
                          切换其他听力场景
                        </button>
                      </div>
                    </div>
                  ) : (
                    currentPackQ && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <span className="tag" style={{ fontFamily: 'var(--font-mono)' }}>
                              第 {packQIdx + 1} / {packQuestions.length} 题
                            </span>
                            <span className="listen-wh-highlight" style={{ fontSize: 11.5 }}>
                              目标：{curKeyword}
                            </span>
                          </div>
                          <span style={{ fontSize: 12, color: '#9AA6B8' }}>
                            已答对 {packCorrectCount} 题 · 选项已防背题洗牌
                          </span>
                        </div>

                        <div style={{ fontSize: 16, fontWeight: 700, color: '#F4F6FA', lineHeight: 1.55 }}>
                          {renderPromptWithWhHighlight(safeCopy(currentPackQ.prompt))}
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 8 }}>
                          {currentPackQ.options.map((opt, idx) => {
                            const isPicked = packPicked === idx;
                            const isRight = idx === currentPackQ.answerIndex;
                            const showState = packPicked !== null;
                            return (
                              <button
                                key={`${currentPackQ.id}-${idx}`}
                                id={`ls-pack-opt-${idx}`}
                                type="button"
                                disabled={showState}
                                className="v13-option-btn"
                                style={
                                  showState
                                    ? isRight
                                      ? { borderColor: 'rgba(45,212,138,0.8)', background: 'rgba(16,74,56,0.35)' }
                                      : isPicked
                                        ? { borderColor: 'rgba(226,184,107,0.85)', background: 'rgba(84,56,18,0.32)' }
                                        : { opacity: 0.65 }
                                    : undefined
                                }
                                onClick={() => handleChoosePackOption(idx)}
                              >
                                <span className="opt-keycap">{OPTION_LETTERS[idx]}</span>
                                <span>{opt}</span>
                              </button>
                            );
                          })}
                        </div>

                        {/* Manual Hold Feedback Box */}
                        {packPicked !== null && (
                          <div
                            className="panel-inset"
                            style={{
                              padding: '12px 14px',
                              borderLeft:
                                packPicked === currentPackQ.answerIndex
                                  ? '3px solid #2DD48A'
                                  : '3px solid #E2B86B',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 8,
                            }}
                          >
                            <div style={{ fontSize: 13.5, fontWeight: 700, color: packPicked === currentPackQ.answerIndex ? '#2DD48A' : '#F0CF8E' }}>
                              {packPicked === currentPackQ.answerIndex
                                ? '锁定正确！'
                                : `听辨偏差 · 正确答案是 ${OPTION_LETTERS[currentPackQ.answerIndex]}. ${currentPackQ.options[currentPackQ.answerIndex]}`}
                            </div>
                            <div style={{ fontSize: 12.5, color: '#CBD4E1', lineHeight: 1.55 }}>
                              {safeCopy(currentPackQ.explanation)}
                            </div>
                            {currentPackQ.ruleHint && (
                              <div style={{ fontSize: 12, color: '#E2B86B' }}>
                                听辨技巧：{safeCopy(currentPackQ.ruleHint)}
                              </div>
                            )}
                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 2 }}>
                              <button
                                id="btn-ls-pack-next"
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={handleNextPackQuestion}
                              >
                                <span>
                                  {packQIdx + 1 >= packQuestions.length
                                    ? '查看本组结算'
                                    : packPicked === currentPackQ.answerIndex
                                      ? '下一题'
                                      : '已吃透，下一题'}
                                </span>
                                <IconChevronRight size={14} />
                              </button>
                              {!packRevealScript && (
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() => setPackRevealScript(true)}
                                >
                                  展开红绿精听原文与单句循环
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  )}
                </div>
              );
            })()
          )}
        </>
      )}

      {/* ==================== NEW SUB-TAB: SIGNAL-WORD CATCHER (30 K1-K12 DRILLS) ==================== */}
      {activeTab === 'signal_catcher' && (
        <div id="signal-catcher-board" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Filters Panel: Grade Band + Term Scope + 6 Traps */}
          <div className="panel" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 12, color: '#9AA6B8' }}>学段：</span>
                <button
                  type="button"
                  className={`btn btn-sm ${scGradeFilter === 'all' ? 'btn-outline-gold' : 'btn-secondary'}`}
                  style={{ minHeight: 32, padding: '3px 10px', fontSize: 11.5 }}
                  onClick={() => {
                    SFX.click();
                    setScGradeFilter('all');
                    setScDrillId(null);
                    setScPicked(null);
                  }}
                >
                  全部 ({SIGNAL_CATCHER_DRILLS.length})
                </button>
                {(['primary', 'junior', 'senior'] as SignalCatcherGradeBand[]).map((gb) => {
                  const isCurrent = gb === studentGradeBand;
                  return (
                    <button
                      key={`sc-gb-${gb}`}
                      type="button"
                      className={`btn btn-sm ${scGradeFilter === gb ? 'btn-outline-gold' : 'btn-secondary'}`}
                      style={{ minHeight: 32, padding: '3px 10px', fontSize: 11.5 }}
                      onClick={() => {
                        SFX.click();
                        setScGradeFilter(gb);
                        setScDrillId(null);
                        setScPicked(null);
                      }}
                    >
                      {GRADE_BAND_META[gb].label}
                      {isCurrent ? ' (当前)' : ''}
                    </button>
                  );
                })}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 12, color: '#9AA6B8' }}>阶段：</span>
                {(['all', 'midterm', 'final'] as const).map((ts) => (
                  <button
                    key={`sc-ts-${ts}`}
                    type="button"
                    className={`btn btn-sm ${scTermFilter === ts ? 'btn-outline-gold' : 'btn-secondary'}`}
                    style={{ minHeight: 32, padding: '3px 9px', fontSize: 11.5 }}
                    onClick={() => {
                      SFX.click();
                      setScTermFilter(ts);
                      setScDrillId(null);
                      setScPicked(null);
                    }}
                  >
                    {ts === 'all' ? '全部' : TERM_SCOPE_META[ts].label}
                  </button>
                ))}
              </div>
            </div>

            {/* 6-Trap Filter Strip (.signal-trap-filter) */}
            <div className="signal-trap-filter" role="tablist" aria-label="6 大听力信号陷阱筛选">
              <button
                type="button"
                role="tab"
                aria-selected={scTrapFilter === 'all'}
                className={`v13-sector-chip ${scTrapFilter === 'all' ? 'active' : ''}`}
                onClick={() => {
                  SFX.click();
                  setScTrapFilter('all');
                  setScDrillId(null);
                  setScPicked(null);
                }}
              >
                全部陷阱 ({filteredScDrills.length})
              </button>
              {TRAP_TYPE_ORDER.map((tp) => (
                <button
                  key={`sc-trap-${tp}`}
                  type="button"
                  role="tab"
                  aria-selected={scTrapFilter === tp}
                  className={`v13-sector-chip ${scTrapFilter === tp ? 'active' : ''}`}
                  onClick={() => {
                    SFX.click();
                    setScTrapFilter(tp);
                    setScDrillId(null);
                    setScPicked(null);
                  }}
                >
                  {SIGNAL_CATCHER_TRAP_META[tp].shortLabel}
                </button>
              ))}
            </div>

            {/* Compact Drill Switcher Strip */}
            <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 }}>
              {filteredScDrills.map((d, idx) => {
                const selected = d.id === activeScDrill.id;
                const cleared = Boolean(scClearedIds[d.id]);
                return (
                  <button
                    key={d.id}
                    type="button"
                    className={`btn btn-sm ${selected ? 'btn-outline-gold' : 'btn-secondary'}`}
                    style={{
                      flex: '0 0 auto',
                      minHeight: 32,
                      padding: '3px 10px',
                      fontSize: 11.5,
                      borderColor: !selected && cleared ? 'rgba(45,212,138,0.45)' : undefined,
                    }}
                    onClick={() => handleSelectScDrill(d)}
                  >
                    <span style={{ fontFamily: 'var(--font-mono)' }}>#{idx + 1}</span>
                    <span>{d.title}</span>
                    {cleared && <IconCheck size={11} color="#2DD48A" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Signal-Word Catcher Drill Card */}
          <div className="panel" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span className="listen-neural-badge">
                    真人神经语音 · {activeScDrill.accent === 'UK' ? '英音 UK' : '美音 US'}
                  </span>
                  <span className="tag tag-amber" style={{ fontSize: 11 }}>
                    {activeScDrill.trapLabel}
                  </span>
                  <span className="tag" style={{ fontSize: 11 }}>
                    {GRADE_BAND_META[activeScDrill.gradeBand].label} · {TERM_SCOPE_META[activeScDrill.examScope].label}
                  </span>
                </div>
                <h3 style={{ fontSize: 17, color: '#F4F6FA', marginTop: 6 }}>
                  {activeScDrill.title}
                </h3>
                <div style={{ fontSize: 12, color: '#9AA6B8', marginTop: 2 }}>
                  拆招口诀：{SIGNAL_CATCHER_TRAP_META[activeScDrill.trapType].tipZh}
                </div>
              </div>
              <span className="tag" style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5 }}>
                本次攻克 {Object.keys(scClearedIds).length} / {SIGNAL_CATCHER_DRILLS.length}
              </span>
            </div>

            {/* Studio Neural MP3 Player Controls */}
            <div
              className="panel-inset"
              style={{
                padding: '12px 14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <button
                  id="btn-sc-play-audio"
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    const nextP = scPlays + 1;
                    setScPlays(nextP);
                    playStudioTrack(`sc-${activeScDrill.id}`, activeScDrill.id, activeScDrill.dialogueTurns, {
                      overrideRate: rate,
                      isMutatedDynamic: false,
                      withExamChime: nextP === 1,
                    });
                  }}
                >
                  {playingAudioKey === `sc-${activeScDrill.id}` ? <Pause size={14} /> : <Play size={14} />}
                  <span>
                    {playingAudioKey === `sc-${activeScDrill.id}`
                      ? `神经语音播音中 (${activeTurnIdx + 1}/${activeScDrill.dialogueTurns.length})`
                      : scPlays === 0
                        ? `播放神经语音抓信号 (${rate}×)`
                        : `再听一遍 (${rate}× · 已听 ${scPlays} 遍)`}
                  </span>
                </button>
                {playingAudioKey && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={stopAllAudioAndMic}>
                    停止
                  </button>
                )}
              </div>

              <div className="listen-speed-group" role="group" aria-label="抓听倍速">
                {SPEED_PRESETS.map((sp) => (
                  <button
                    key={`sc-sp-${sp.value}`}
                    type="button"
                    className={`btn btn-sm ${Math.abs(rate - sp.value) < 0.06 ? 'btn-outline-gold' : 'btn-secondary'}`}
                    style={{ minHeight: 32, padding: '3px 8px', fontSize: 11.5, fontFamily: 'var(--font-mono)' }}
                    onClick={() => {
                      SFX.click();
                      setRate(sp.value);
                    }}
                  >
                    {sp.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Signal Blank Sentence (.signal-blank-sentence + .signal-blank-slot) */}
            {(() => {
              const blankParts = activeScDrill.blankSentenceEn.split('___');
              const filledText =
                scPicked !== null ? scShuffled.options[scPicked] : '听声捕捉信号词';
              const isRightPick = scPicked !== null && scPicked === scShuffled.answerIndex;
              return (
                <div className="signal-blank-sentence">
                  <div style={{ fontSize: 16.5, fontWeight: 700, color: '#F4F6FA', lineHeight: 1.65 }}>
                    <span>{blankParts[0]}</span>
                    <span
                      className={`signal-blank-slot ${scPicked !== null ? (isRightPick ? 'filled is-correct' : 'filled is-wrong') : ''}`}
                    >
                      {filledText}
                    </span>
                    <span>{blankParts.slice(1).join('___')}</span>
                  </div>
                  <div style={{ fontSize: 12.5, color: '#9AA6B8', marginTop: 6 }}>
                    {activeScDrill.blankSentenceZh}
                  </div>
                </div>
              );
            })()}

            {/* 4 Balanced Phonetic Choice Chips (.signal-choice-grid) */}
            <div className="signal-choice-grid">
              {scShuffled.options.map((choice, idx) => {
                const isPicked = scPicked === idx;
                const isRight = idx === scShuffled.answerIndex;
                const show = scPicked !== null;
                return (
                  <button
                    key={`${activeScDrill.id}-opt-${idx}`}
                    id={`sc-opt-${idx}`}
                    type="button"
                    disabled={show}
                    className={`signal-choice-btn ${show ? (isRight ? 'correct' : isPicked ? 'wrong' : '') : ''}`}
                    onClick={() => handlePickScChoice(idx)}
                  >
                    <span className="opt-keycap">{OPTION_LETTERS[idx]}</span>
                    <span>{choice}</span>
                  </button>
                );
              })}
            </div>

            {/* Reveal: Trap Explanation + Clickable Intensive Transcript + A-B Loop + Connected Speech */}
            {scPicked !== null && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div
                  className="panel-inset"
                  style={{
                    padding: '12px 14px',
                    borderLeft:
                      scPicked === scShuffled.answerIndex
                        ? '3px solid #2DD48A'
                        : '3px solid #E2B86B',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <div
                    style={{
                      fontSize: 14,
                      fontWeight: 800,
                      color: scPicked === scShuffled.answerIndex ? '#2DD48A' : '#F0CF8E',
                    }}
                  >
                    {scPicked === scShuffled.answerIndex
                      ? `信号词命中！正确答案：${scShuffled.options[scShuffled.answerIndex]}`
                      : `踩中语音陷阱 · 正确信号词是 ${scShuffled.options[scShuffled.answerIndex]}`}
                  </div>
                  <div style={{ fontSize: 13, color: '#CBD4E1', lineHeight: 1.55 }}>
                    {activeScDrill.trapExplainZh}
                  </div>
                </div>

                {renderIntensiveTranscript({
                  trackKey: `sc-${activeScDrill.id}`,
                  trackId: activeScDrill.id,
                  turns: activeScDrill.dialogueTurns,
                  transcriptEn: activeScDrill.dialogueTurns.map((t) => `${t.name}: ${t.text}`),
                  transcriptZh: activeScDrill.dialogueTurns.map((t) => `${t.name}：${t.zh}`),
                  isMutated: false,
                  evidenceTurnIndices: activeScDrill.dialogueTurns
                    .map((t, i) => (t.role === 'evidence' ? i : -1))
                    .filter((i) => i >= 0),
                  distractorTurnIndices: activeScDrill.dialogueTurns
                    .map((t, i) => (t.role === 'distractor' ? i : -1))
                    .filter((i) => i >= 0),
                  connectedSpeechTips: activeScDrill.connectedSpeechTips,
                  activeRate: rate,
                })}

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    id="btn-sc-next-drill"
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={handleNextScDrill}
                  >
                    <span>下一题信号抓听</span>
                    <IconChevronRight size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleSelectScDrill(activeScDrill)}
                  >
                    <RotateCcw size={13} /> 重新洗牌再抓一次
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 2: 10-QUESTION COMPREHENSIVE BLIND TEST ==================== */}
      {activeTab === 'listen_test' && (
        <div id="ls-listen-test-runner" className="panel" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
          {compItems.length === 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <IconTrophy size={18} color="#E2B86B" />
                <h3 style={{ fontSize: 17, color: '#F4F6FA' }}>
                  声呐 10 题综合盲听验收（短对话 + 长对话 + 独白 + 数字陷阱）
                </h3>
              </div>
              <p style={{ fontSize: 13, color: '#9AA6B8', margin: 0, lineHeight: 1.6 }}>
                每次自动从 56 题听力库中反背题抽取 10 道不同场景变式并洗牌 A/B/C/D 选项，标准行动时限 12 分钟，作答期间 1.0× 原速盲听严格限播 2 遍，到时自动锁定交卷；交卷复盘立即解锁无限次反复精听、调速与双语原文对照。达标线 {passThresholdPct}%，首次达标奖励 +1,500 星盾币与 +1 星穹密匙。
              </p>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <button
                  id="btn-ls-start-comp-listen"
                  type="button"
                  className="btn btn-primary"
                  onClick={startComprehensiveListeningTest}
                >
                  <IconCrosshair size={15} />
                  <span>开启 10 题盲听综合验收</span>
                </button>
                <span className="tag tag-amber" style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                  标准限时 12 分钟 · 限听 2 遍 · 复盘无限精听
                </span>
                {progress.listeningComprehensiveAttempts > 0 && (
                  <span className="tag" style={{ fontFamily: 'var(--font-mono)' }}>
                    历史最佳：{progress.listeningComprehensiveBestPct}%（已测 {progress.listeningComprehensiveAttempts} 次）
                  </span>
                )}
              </div>
            </div>
          ) : compResult ? (
            <div id="ls-comp-listen-report" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div
                className="panel-inset"
                style={{
                  padding: 16,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 12,
                  borderLeft: compResult.passed ? '3px solid #2DD48A' : '3px solid #E2B86B',
                }}
              >
                <div>
                  <div style={{ fontSize: 12, color: '#9AA6B8' }}>
                    声呐综合盲听验收总评{compResult.timedOut ? '（已到时自动锁卷）' : ''}
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 32, fontWeight: 800, color: '#F4F6FA' }}>
                    {compResult.scorePct}%{' '}
                    <span style={{ fontSize: 14, color: '#9AA6B8' }}>
                      ({compResult.correctCount}/{compResult.total} 题正确)
                    </span>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <span className={`tag ${compResult.passed ? 'tag-emerald' : 'tag-amber'}`}>
                    {compResult.passed ? `已通过 ≥${passThresholdPct}% 验收` : `距达标线差 ${passThresholdPct - compResult.scorePct}%`}
                  </span>
                  <span className="tag tag-amber">+{compResult.coins} 币</span>
                  {compResult.keyAwarded && (
                    <span className="tag tag-emerald">
                      <IconKey size={11} /> 密匙 +1
                    </span>
                  )}
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={startComprehensiveListeningTest}
                  >
                    <RotateCcw size={14} />
                    <span>换 10 题新变式再测</span>
                  </button>
                </div>
              </div>

              {/* Unlimited Multi-Speed Intensive Review Toolbar */}
              <div
                className="panel-inset"
                style={{
                  padding: '10px 13px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ fontSize: 12.5, color: '#2DD48A', fontWeight: 700 }}>
                  四步精听复盘已全面解锁：点击任意一句单句回听 · 支持 A-B 单句循环与三档变速
                </span>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                  <div className="listen-speed-group" role="group" aria-label="复盘精听倍速">
                    {SPEED_PRESETS.map((sp) => (
                      <button
                        key={`rev-sp-${sp.value}`}
                        type="button"
                        className={`btn btn-sm ${reviewRate === sp.value ? 'btn-outline-gold' : 'btn-secondary'}`}
                        style={{ minHeight: 30, padding: '2px 8px', fontSize: 11.5, fontFamily: 'var(--font-mono)' }}
                        onClick={() => {
                          SFX.click();
                          setReviewRate(sp.value);
                        }}
                      >
                        {sp.label}
                      </button>
                    ))}
                  </div>
                  {playingAudioKey && (
                    <button type="button" className="btn btn-secondary btn-sm" style={{ minHeight: 30, padding: '2px 8px', fontSize: 11.5 }} onClick={stopAllAudioAndMic}>
                      停止
                    </button>
                  )}
                </div>
              </div>

              {/* Per-question Intensive Review with Clickable Sentences + A-B Loop + Red/Green Traps */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {compItems.map((it, idx) => {
                  const picked = compAnswers[it.id];
                  const ok = picked === it.answerIndex;
                  const parentPackId = it.id.replace(/-q\d+$/, '');
                  const itemAnn = getPackListeningAnnotations(parentPackId);
                  return (
                    <div
                      key={it.id}
                      className="panel-inset"
                      style={{
                        padding: '12px 14px',
                        borderLeft: ok ? '3px solid #2DD48A' : '3px solid #FB7185',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: 13.5, color: '#F4F6FA' }}>
                            {idx + 1}. {renderPromptWithWhHighlight(safeCopy(it.prompt))}
                          </strong>
                          <span className="listen-neural-badge" style={{ fontSize: 10 }}>
                            {itemAnn.accent === 'UK' ? '英音 UK' : '美音 US'}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ minHeight: 32, padding: '3px 9px', fontSize: 11.5 }}
                          onClick={() =>
                            playStudioTrack(`rev-${it.id}`, it.id, it.dialogueTurns, {
                              overrideRate: reviewRate,
                              isMutatedDynamic: Boolean(compMutatedMap[it.id]),
                            })
                          }
                        >
                          <Volume2 size={13} /> 整段精听 ({reviewRate}×)
                        </button>
                      </div>
                      <div style={{ fontSize: 12.5, color: ok ? '#2DD48A' : '#F0CF8E' }}>
                        你的选择：{typeof picked === 'number' ? `${OPTION_LETTERS[picked]}. ${it.options[picked]}` : '未作答'} · 正确答案：{OPTION_LETTERS[it.answerIndex]}. {it.options[it.answerIndex]}
                      </div>
                      <div style={{ fontSize: 12, color: '#CBD4E1' }}>{safeCopy(it.explanation)}</div>
                      {renderIntensiveTranscript({
                        trackKey: `rev-${it.id}`,
                        trackId: it.id,
                        turns: it.dialogueTurns,
                        transcriptEn: it.transcriptEn,
                        transcriptZh: it.transcriptZh,
                        isMutated: Boolean(compMutatedMap[it.id]),
                        evidenceTurnIndices: itemAnn.evidenceTurnIndices,
                        distractorTurnIndices: itemAnn.distractorTurnIndices,
                        connectedSpeechTips: itemAnn.connectedSpeechTips,
                        activeRate: reviewRate,
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            (() => {
              const cur = compItems[compIdx];
              const answeredCount = Object.keys(compAnswers).length;
              const curPlaysUsed = cur ? compAudioPlays[cur.id] ?? 0 : 0;
              const curPlaysLeft = Math.max(0, MAX_EXAM_AUDIO_PLAYS - curPlaysUsed);
              const curParentPackId = cur ? cur.id.replace(/-q\d+$/, '') : '';
              const curAnn = curParentPackId ? getPackListeningAnnotations(curParentPackId) : null;
              const curKw = cur && curAnn ? curAnn.questionKeywords[cur.id] || '锁定关键疑问词' : '锁定关键疑问词';
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {renderStickyTimerBar(
                    compSecondsLeft,
                    LISTEN_TEST_LIMIT_SEC,
                    `盲听验收 · 已答 ${answeredCount}/${compItems.length}`,
                    <button
                      id="btn-ls-submit-comp-listen"
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => submitComprehensiveListeningTest(false)}
                    >
                      交卷结算 ({answeredCount}/{compItems.length})
                    </button>
                  )}

                  {/* 1..10 Jump Strip */}
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    {compItems.map((it, i) => {
                      const done = typeof compAnswers[it.id] === 'number';
                      return (
                        <button
                          key={it.id}
                          type="button"
                          className={`btn btn-sm ${i === compIdx ? 'btn-outline-gold' : 'btn-secondary'}`}
                          style={{
                            minWidth: 34,
                            minHeight: 34,
                            padding: '2px 8px',
                            fontFamily: 'var(--font-mono)',
                            borderColor: done && i !== compIdx ? 'rgba(45,212,138,0.45)' : undefined,
                          }}
                          onClick={() => {
                            stopAllAudioAndMic();
                            setCompIdx(i);
                            if ((compAudioPlays[it.id] ?? 0) === 0) {
                              setPreCountdownSec(5);
                              setPreCountdownTarget('comp');
                            }
                          }}
                        >
                          {i + 1}
                        </button>
                      );
                    })}
                  </div>

                  {cur && (
                    <>
                      {/* 5-Second Pre-Listening Preview Banner for Blind Test */}
                      {preCountdownTarget === 'comp' && preCountdownSec > 0 && curPlaysUsed === 0 && (
                        <div className="listen-pre-banner" role="status" aria-live="polite">
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <IconBolt size={14} color="#E2B86B" />
                            <strong style={{ fontSize: 13, color: '#F0CF8E' }}>
                              预读题干 {preCountdownSec}s · 锁定高亮关键词
                            </strong>
                            <span className="listen-wh-highlight">{curKw}</span>
                          </div>
                          <button
                            id="btn-ls-comp-skip-preread"
                            type="button"
                            className="btn btn-outline-gold btn-sm"
                            style={{ minHeight: 32, padding: '3px 10px', fontSize: 12 }}
                            onClick={() => launchTargetAfterPreRead('comp')}
                          >
                            <Play size={12} /> 立即开播
                          </button>
                        </div>
                      )}

                      <div className="panel-inset" style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                          <button
                            id="btn-ls-comp-play-audio"
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={curPlaysLeft <= 0 || playingAudioKey === `comp-${cur.id}`}
                            onClick={() => {
                              if (curPlaysLeft <= 0) return;
                              const nextCount = (compAudioPlays[cur.id] ?? 0) + 1;
                              setCompAudioPlays((prev) => ({
                                ...prev,
                                [cur.id]: nextCount,
                              }));
                              playStudioTrack(`comp-${cur.id}`, cur.id, cur.dialogueTurns, {
                                overrideRate: 1.0,
                                isMutatedDynamic: Boolean(compMutatedMap[cur.id]),
                                withExamChime: nextCount === 1,
                              });
                            }}
                          >
                            <Play size={14} />
                            <span>
                              {playingAudioKey === `comp-${cur.id}`
                                ? '正在神经语音原速播音 (1.0×)...'
                                : curPlaysLeft > 0
                                  ? `播放神经语音（剩余 ${curPlaysLeft}/${MAX_EXAM_AUDIO_PLAYS} 遍 · 1.0×）`
                                  : '已听完 2 遍（交卷复盘可无限精听）'}
                            </span>
                          </button>
                          <span className="tag" style={{ fontSize: 11 }}>
                            {LISTENING_TASK_TYPE_META[cur.taskType].label}
                          </span>
                          {curAnn && (
                            <span className="listen-neural-badge" style={{ fontSize: 10.5 }}>
                              {curAnn.accent === 'UK' ? '英音 UK' : '美音 US'}
                            </span>
                          )}
                        </div>
                        <span style={{ fontSize: 11.5, color: '#9AA6B8' }}>
                          标准盲听限播 2 遍 · 交卷开放逐句点击与单句循环
                        </span>
                      </div>

                      <div style={{ fontSize: 16, fontWeight: 700, color: '#F4F6FA', lineHeight: 1.55 }}>
                        {compIdx + 1}. {renderPromptWithWhHighlight(safeCopy(cur.prompt))}
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 8 }}>
                        {cur.options.map((opt, idx) => {
                          const selected = compAnswers[cur.id] === idx;
                          return (
                            <button
                              key={`${cur.id}-o-${idx}`}
                              type="button"
                              className="v13-option-btn"
                              style={
                                selected
                                  ? { borderColor: '#E2B86B', background: 'rgba(226,184,107,0.14)' }
                                  : undefined
                              }
                              onClick={() => {
                                SFX.click();
                                setCompAnswers((prev) => ({ ...prev, [cur.id]: idx }));
                              }}
                            >
                              <span className="opt-keycap">{OPTION_LETTERS[idx]}</span>
                              <span>{opt}</span>
                            </button>
                          );
                        })}
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={compIdx === 0}
                          onClick={() => {
                            stopAllAudioAndMic();
                            setCompIdx((i) => Math.max(0, i - 1));
                          }}
                        >
                          上一题
                        </button>
                        {compIdx + 1 < compItems.length ? (
                          <button
                            type="button"
                            className="btn btn-outline-gold btn-sm"
                            onClick={() => {
                              stopAllAudioAndMic();
                              const nextI = Math.min(compItems.length - 1, compIdx + 1);
                              const nextIt = compItems[nextI];
                              setCompIdx(nextI);
                              if (nextIt && (compAudioPlays[nextIt.id] ?? 0) === 0) {
                                setPreCountdownSec(5);
                                setPreCountdownTarget('comp');
                              }
                            }}
                          >
                            下一题 <IconChevronRight size={13} />
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => submitComprehensiveListeningTest(false)}
                          >
                            完成并交卷结算
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })()
          )}
        </div>
      )}

      {/* ==================== TAB 3: SPEAKING 4-STAGE TRAINING ==================== */}
      {activeTab === 'speak_train' &&
        (!speakingEnabled ? (
          renderSpeakingDisabledGate()
        ) : !activeSpeakTask ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {/* v19 Compact Golden Sentence Notebook Shadow-Reading Strip (#speaking-notebook-strip) */}
            <div id="speaking-notebook-strip" className="panel" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                  <IconBook size={15} color="#E2B86B" />
                  <strong style={{ fontSize: 14.5, color: '#F4F6FA' }}>我的王牌句型仿说</strong>
                  <span className="tag" style={{ fontSize: 11, fontFamily: 'var(--font-mono)' }}>
                    {notebookSentences.length} 句
                  </span>
                </div>
                <span style={{ fontSize: 12, color: '#9AA6B8' }}>
                  按意群斜杠停顿跟读 · 把亲手拼出的句型练成脱口而出
                </span>
              </div>

              {notebookSentences.length === 0 ? (
                <div className="panel-inset" style={{ padding: '10px 12px', fontSize: 12.5, color: '#9AA6B8' }}>
                  在「语法构装」完成词块拼句或病句修复后，你的王牌句子会自动同步到这里供 0.75× / 1.0× 仿说跟读。
                </div>
              ) : (
                activeNotebookEntry && (() => {
                  const slashText = (activeNotebookEntry.chunkedSlash || activeNotebookEntry.en).trim();
                  const chunks = slashText
                    .split('/')
                    .map((s) => s.trim())
                    .filter(Boolean);
                  const beatDone = Boolean(nbBeatCompletedIds[activeNotebookEntry.id]);
                  return (
                    <>
                      {notebookSentences.length > 1 && (
                        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 }}>
                          {notebookSentences.slice(0, 8).map((entry, idx) => {
                            const selected = entry.id === activeNotebookEntry.id;
                            const done = Boolean(nbBeatCompletedIds[entry.id]);
                            return (
                              <button
                                key={entry.id}
                                type="button"
                                className={`notebook-sentence-chip ${selected ? 'active' : ''}`}
                                style={{
                                  flex: '0 0 auto',
                                  maxWidth: 230,
                                  padding: '6px 10px',
                                  borderColor: selected
                                    ? 'rgba(226, 184, 107, 0.65)'
                                    : done
                                      ? 'rgba(45, 212, 138, 0.38)'
                                      : undefined,
                                  background: selected ? 'rgba(226, 184, 107, 0.12)' : undefined,
                                }}
                                onClick={() => {
                                  stopAllAudioAndMic();
                                  SFX.click();
                                  setActiveNotebookIdx(idx);
                                  setNbBeatStep(-1);
                                  setNbMicTranscript('');
                                  setNbMicScorePct(null);
                                  setNbMicError('');
                                }}
                              >
                                <span
                                  style={{
                                    fontSize: 12,
                                    color: selected ? '#F0CF8E' : '#CBD4E1',
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                  }}
                                >
                                  {entry.ruleLabel}
                                </span>
                                {done && <IconCheck size={12} color="#2DD48A" />}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <div
                        className="panel-inset"
                        style={{
                          padding: '12px 14px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 8,
                          borderLeft: beatDone ? '3px solid #2DD48A' : '3px solid #E2B86B',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                          <span className="tag" style={{ fontSize: 11 }}>
                            {activeNotebookEntry.ruleLabel}
                          </span>
                          {beatDone && (
                            <span className="tag tag-emerald" style={{ fontSize: 11 }}>
                              <IconCheck size={11} /> 已完成仿说节奏
                            </span>
                          )}
                        </div>

                        {/* Prosodic chunkedSlash display */}
                        <div
                          className="gram-slash-read"
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            gap: '4px 6px',
                            fontSize: 15.5,
                            fontWeight: 700,
                            color: '#F4F6FA',
                            lineHeight: 1.6,
                          }}
                        >
                          {chunks.map((chunk, ci) => {
                            const activeChunk = nbBeatStep >= 0 && ci <= nbBeatStep;
                            return (
                              <span
                                key={`${activeNotebookEntry.id}-ch-${ci}`}
                                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                              >
                                <span
                                  style={{
                                    padding: '2px 6px',
                                    borderRadius: 6,
                                    background: activeChunk
                                      ? 'rgba(45, 212, 138, 0.16)'
                                      : 'rgba(255, 255, 255, 0.04)',
                                    color: activeChunk ? '#6EE7B7' : '#F4F6FA',
                                    border: activeChunk
                                      ? '1px solid rgba(45, 212, 138, 0.4)'
                                      : '1px solid transparent',
                                  }}
                                >
                                  {chunk}
                                </span>
                                {ci < chunks.length - 1 && (
                                  <span style={{ color: '#E2B86B', fontFamily: 'var(--font-mono)', opacity: 0.7 }}>
                                    /
                                  </span>
                                )}
                              </span>
                            );
                          })}
                        </div>

                        {activeNotebookEntry.zh && (
                          <div style={{ fontSize: 12.5, color: '#9AA6B8' }}>
                            {activeNotebookEntry.zh}
                          </div>
                        )}

                        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', alignItems: 'center', marginTop: 2 }}>
                          <button
                            id="btn-nb-play-slow"
                            type="button"
                            className="btn btn-secondary btn-sm"
                            style={{ minHeight: 34, padding: '4px 10px', fontSize: 12 }}
                            onClick={() =>
                              playSingleEnglish(`nb-slow-${activeNotebookEntry.id}`, activeNotebookEntry.en, 0.75)
                            }
                          >
                            <Volume2 size={13} /> 0.75× 慢速拆听
                          </button>
                          <button
                            id="btn-nb-play-normal"
                            type="button"
                            className="btn btn-secondary btn-sm"
                            style={{ minHeight: 34, padding: '4px 10px', fontSize: 12 }}
                            onClick={() =>
                              playSingleEnglish(`nb-norm-${activeNotebookEntry.id}`, activeNotebookEntry.en, 1.0)
                            }
                          >
                            <IconMusicWave size={13} /> 1.0× 原速跟读
                          </button>
                          {micSupported && (
                            <button
                              id="btn-nb-mic-shadow"
                              type="button"
                              className={`btn btn-sm ${nbMicRecording ? 'btn-primary' : 'btn-outline-gold'}`}
                              style={{ minHeight: 34, padding: '4px 11px', fontSize: 12 }}
                              onClick={() => {
                                if (nbMicRecording) {
                                  recognitionRef.current?.stop();
                                } else {
                                  startNotebookMicShadow(activeNotebookEntry);
                                }
                              }}
                            >
                              <Mic size={13} />
                              <span>{nbMicRecording ? '收音中（点此结束）' : '开麦仿说评分'}</span>
                            </button>
                          )}
                          <button
                            id="btn-nb-rhythm-beat"
                            type="button"
                            className="btn btn-secondary btn-sm"
                            style={{ minHeight: 34, padding: '4px 10px', fontSize: 12 }}
                            onClick={() => handleAdvanceNotebookBeat(activeNotebookEntry)}
                          >
                            <IconStarlight size={13} color="#E2B86B" />
                            <span>
                              {nbBeatStep >= chunks.length - 1
                                ? '已完成意群节拍（再打一遍）'
                                : `无麦意群节拍 (${Math.max(0, nbBeatStep + 1)}/${chunks.length})`}
                            </span>
                          </button>
                        </div>

                        {nbMicError && (
                          <div style={{ fontSize: 12, color: '#E2B86B' }}>{nbMicError}</div>
                        )}
                        {nbMicTranscript && (
                          <div style={{ fontSize: 12.5, color: '#CBD4E1' }}>
                            仿说识别：{nbMicTranscript}
                            {nbMicScorePct !== null && (
                              <strong
                                style={{
                                  marginLeft: 8,
                                  color: nbMicScorePct >= 65 ? '#2DD48A' : '#E2B86B',
                                  fontFamily: 'var(--font-mono)',
                                }}
                              >
                                匹配度 {nbMicScorePct}%
                              </strong>
                            )}
                          </div>
                        )}
                      </div>
                    </>
                  );
                })()
              )}
            </div>

            <div className="v13-sector-strip" role="tablist" aria-label="口语 4 阶题型筛选">
              <button
                type="button"
                role="tab"
                aria-selected={speakTypeFilter === 'all'}
                className={`v13-sector-chip ${speakTypeFilter === 'all' ? 'active' : ''}`}
                onClick={() => {
                  SFX.click();
                  setSpeakTypeFilter('all');
                }}
              >
                全部口语任务 ({SPEAKING_EXAM_TASKS.length})
              </button>
              {SPEAKING_TYPES_ORDER.map((st) => {
                const meta = SPEAKING_TASK_TYPE_META[st];
                const stat = summary.speakingByType[st];
                return (
                  <button
                    key={st}
                    type="button"
                    role="tab"
                    aria-selected={speakTypeFilter === st}
                    className={`v13-sector-chip ${speakTypeFilter === st ? 'active' : ''}`}
                    onClick={() => {
                      SFX.click();
                      setSpeakTypeFilter(st);
                    }}
                  >
                    {meta.label} ({stat.completed}/{stat.total})
                  </button>
                );
              })}
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
                gap: 10,
              }}
            >
              {filteredSpeakTasks.map((task) => {
                const rec = progress.speakingTasks[task.id];
                const cleared = (rec?.bestScorePct ?? 0) >= passThresholdPct;
                const typeMeta = SPEAKING_TASK_TYPE_META[task.taskType];
                return (
                  <div
                    key={task.id}
                    id={`ls-speak-card-${task.id}`}
                    className="panel"
                    style={{
                      padding: '13px 14px',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 10,
                      borderColor: cleared ? 'rgba(45, 212, 138, 0.32)' : undefined,
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <span className="tag" style={{ fontSize: 10.5 }}>
                          {typeMeta.label}
                        </span>
                        {cleared ? (
                          <span className="tag tag-emerald" style={{ fontSize: 10.5 }}>
                            <IconCheck size={11} /> {rec.bestScorePct}%
                          </span>
                        ) : rec ? (
                          <span className="tag tag-amber" style={{ fontSize: 10.5 }}>
                            最佳 {rec.bestScorePct}%
                          </span>
                        ) : (
                          <span style={{ fontSize: 11, color: '#647287' }}>待开麦</span>
                        )}
                      </div>
                      <strong style={{ fontSize: 14.5, color: '#F4F6FA' }}>
                        {safeCopy(task.title)}
                      </strong>
                      <p style={{ fontSize: 12, color: '#9AA6B8', margin: 0, lineHeight: 1.45 }}>
                        {safeCopy(task.subtitle)}
                      </p>
                    </div>

                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ width: '100%', justifyContent: 'space-between', minHeight: 40 }}
                      onClick={() => openSpeakTask(task)}
                    >
                      <span>进入口语实战</span>
                      <IconChevronRight size={14} color="#E2B86B" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* ACTIVE SPEAKING TASK RUNNER */
          <div id="ls-speak-runner" className="panel" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <div>
                <span className="tag" style={{ fontSize: 11 }}>
                  {SPEAKING_TASK_TYPE_META[activeSpeakTask.taskType].label}
                </span>
                <h3 style={{ fontSize: 17, color: '#F4F6FA', marginTop: 6 }}>
                  {safeCopy(activeSpeakTask.title)}
                </h3>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  stopAllAudioAndMic();
                  setActiveSpeakTask(null);
                }}
              >
                返回口语列表
              </button>
            </div>

            {/* Prompt & Audio Controls */}
            <div className="panel-inset" style={{ padding: '13px 15px', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: 14.5, color: '#F4F6FA', fontWeight: 600, lineHeight: 1.55 }}>
                {safeCopy(activeSpeakTask.prompt)}
              </div>
              {activeSpeakTask.mindMapNodes && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {activeSpeakTask.mindMapNodes.map((node) => (
                    <span key={node} className="tag tag-amber" style={{ fontSize: 11.5 }}>
                      {node}
                    </span>
                  ))}
                </div>
              )}
              <div style={{ fontSize: 12, color: '#9AA6B8' }}>
                思路提示：{safeCopy(activeSpeakTask.hintZh)} · 语音提示：{activeSpeakTask.phoneticTip}
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    activeSpeakTask.dialogueTurns
                      ? playTurns(`sp-prompt-${activeSpeakTask.id}`, activeSpeakTask.dialogueTurns)
                      : playSingleEnglish(`sp-prompt-${activeSpeakTask.id}`, activeSpeakTask.promptAudioEn)
                  }
                >
                  <Volume2 size={14} /> 听题干音频
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    playSingleEnglish(`sp-model-${activeSpeakTask.id}`, activeSpeakTask.modelAnswerEn)
                  }
                >
                  <IconMusicWave size={14} /> 听标准示范朗读
                </button>
                <button
                  id="btn-ls-silent-mode"
                  type="button"
                  className={`btn btn-sm ${speakInputMode === 'silent' ? 'btn-outline-gold' : 'btn-secondary'}`}
                  onClick={() => {
                    stopAllAudioAndMic();
                    setSpeakInputMode((m) => (m === 'mic' ? 'silent' : 'mic'));
                  }}
                >
                  {speakInputMode === 'mic' ? <MicOff size={14} /> : <Mic size={14} />}
                  <span>
                    {speakInputMode === 'mic'
                      ? '切换静默 4 选 1 应答'
                      : micSupported
                        ? '切回真麦克风跟读'
                        : '当前为静默 4 选 1 模式'}
                  </span>
                </button>
              </div>
            </div>

            {speakInputMode === 'mic' ? (
              <div className="panel-inset" style={{ padding: 15, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <button
                    id="btn-ls-start-mic"
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      if (isRecording) {
                        recognitionRef.current?.stop();
                      } else {
                        startLiveMicCapture(activeSpeakTask, (res) => {
                          setMicEval(res);
                          settleSpeakingTask(activeSpeakTask, res.scorePct, true);
                        });
                      }
                    }}
                  >
                    <Mic size={15} />
                    <span>{isRecording ? '正在收音（点击结束评分）' : '点击开麦朗读 / 作答'}</span>
                  </button>
                  <span style={{ fontSize: 12, color: '#9AA6B8' }}>
                    核心关键词：{activeSpeakTask.keywords.join(' · ')}
                  </span>
                </div>

                {micError && <div style={{ fontSize: 12.5, color: '#E2B86B' }}>{micError}</div>}

                {micTranscript && (
                  <div style={{ fontSize: 13.5, color: '#F4F6FA', padding: '8px 10px', borderRadius: 8, background: '#090C11' }}>
                    识别结果：{micTranscript}
                  </div>
                )}

                {micEval && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ fontSize: 14, fontWeight: 700, color: micEval.passed ? '#2DD48A' : '#E2B86B' }}>
                      口语得分：{micEval.scorePct}%（命中关键词 {micEval.matchedKeywords.length}/{activeSpeakTask.keywords.length}）
                    </div>
                    <div style={{ fontSize: 12.5, color: '#CBD4E1' }}>
                      示范表达：{activeSpeakTask.modelAnswerEn}（{activeSpeakTask.modelAnswerZh}）
                    </div>
                  </div>
                )}
              </div>
            ) : (
              silentShuffled && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ fontSize: 12.5, color: '#9AA6B8' }}>
                    无麦 / 静默情景应答：请选择最地道准确的英文口语表达（选项已防背题洗牌）
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 8 }}>
                    {silentShuffled.options.map((opt, idx) => {
                      const isPicked = silentPicked === idx;
                      const isRight = idx === silentShuffled.answerIndex;
                      const show = silentPicked !== null;
                      return (
                        <button
                          key={`${activeSpeakTask.id}-s-${idx}`}
                          id={`ls-speak-silent-opt-${idx}`}
                          type="button"
                          disabled={show}
                          className="v13-option-btn"
                          style={
                            show
                              ? isRight
                                ? { borderColor: 'rgba(45,212,138,0.8)', background: 'rgba(16,74,56,0.35)' }
                                : isPicked
                                  ? { borderColor: 'rgba(226,184,107,0.85)', background: 'rgba(84,56,18,0.32)' }
                                  : { opacity: 0.65 }
                              : undefined
                          }
                          onClick={() => {
                            setSilentPicked(idx);
                            const ok = idx === silentShuffled.answerIndex;
                            if (ok) SFX.hit(1);
                            else SFX.ricochet();
                            settleSpeakingTask(activeSpeakTask, ok ? 100 : 40, false);
                          }}
                        >
                          <span className="opt-keycap">{OPTION_LETTERS[idx]}</span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                  {silentPicked !== null && (
                    <div className="panel-inset" style={{ padding: '11px 13px', borderLeft: '3px solid #E2B86B' }}>
                      <div style={{ fontSize: 13, color: '#F4F6FA', fontWeight: 600 }}>
                        标准示范：{activeSpeakTask.modelAnswerEn}
                      </div>
                      <div style={{ fontSize: 12, color: '#9AA6B8', marginTop: 4 }}>
                        {safeCopy(activeSpeakTask.explanation)}
                      </div>
                    </div>
                  )}
                </div>
              )
            )}

            {speakDoneBanner && (
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <span className={`tag ${speakDoneBanner.passed ? 'tag-emerald' : 'tag-amber'}`}>
                  本次评级 {speakDoneBanner.scorePct}%
                </span>
                {speakDoneBanner.keyAwarded && (
                  <span className="tag tag-emerald">
                    <IconKey size={11} /> 星穹密匙 +1
                  </span>
                )}
                <button
                  type="button"
                  className="btn btn-outline-gold btn-sm"
                  onClick={() => openSpeakTask(activeSpeakTask)}
                >
                  <RotateCcw size={13} /> 再练一次
                </button>
              </div>
            )}
          </div>
        ))}

      {/* ==================== TAB 4: SPEAKING 4-TYPE COMPREHENSIVE ASSESSMENT ==================== */}
      {activeTab === 'speak_test' &&
        (!speakingEnabled ? (
          renderSpeakingDisabledGate()
        ) : (
          <div id="ls-speak-test-runner" className="panel" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
            {speakTestTasks.length === 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <IconStarlight size={18} color="#E2B86B" />
                  <h3 style={{ fontSize: 17, color: '#F4F6FA' }}>
                    口语 4 阶综合验收（朗读 + 快答 + 转述 + 情景对话）
                  </h3>
                </div>
                <p style={{ fontSize: 13, color: '#9AA6B8', margin: 0, lineHeight: 1.6 }}>
                  自动反背题抽取 4 大口语题型各 1 题连续通关，标准行动时限 7 分钟，每段听力/提示语音限播 2 遍（1.0×），到时自动锁定结算；支持真麦克风关键词实时评分与 1 键无麦静默 4 选 1 兜底，交卷复盘开放无限次慢速跟听。综合得分达到 {passThresholdPct}% 即通过验收，首次通过奖励 +1,400 星盾币与 +1 星穹密匙。
                </p>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                  <button
                    id="btn-ls-start-comp-speak"
                    type="button"
                    className="btn btn-primary"
                    onClick={startComprehensiveSpeakingTest}
                  >
                    <IconBolt size={15} />
                    <span>开启 4 阶口语综合验收</span>
                  </button>
                  <span className="tag tag-amber" style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                    标准限时 7 分钟 · 限听 2 遍 · 复盘无限精听
                  </span>
                  {progress.speakingComprehensiveAttempts > 0 && (
                    <span className="tag" style={{ fontFamily: 'var(--font-mono)' }}>
                      历史最佳：{progress.speakingComprehensiveBestPct}%
                    </span>
                  )}
                </div>
              </div>
            ) : speakTestFinal ? (
              <div id="ls-comp-speak-report" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div
                  className="panel-inset"
                  style={{
                    padding: 16,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 10,
                    borderLeft: speakTestFinal.passed ? '3px solid #2DD48A' : '3px solid #E2B86B',
                  }}
                >
                  <div>
                    <div style={{ fontSize: 12, color: '#9AA6B8' }}>
                      4 阶口语综合验收总分{speakTestFinal.timedOut ? '（已到时自动锁卷）' : ''}
                    </div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: 32, fontWeight: 800, color: '#F4F6FA' }}>
                      {speakTestFinal.avgPct}%
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    <span className={`tag ${speakTestFinal.passed ? 'tag-emerald' : 'tag-amber'}`}>
                      {speakTestFinal.passed ? '综合验收达标' : `待提升 (目标 ≥${passThresholdPct}%)`}
                    </span>
                    <span className="tag tag-amber">+{speakTestFinal.coins} 币</span>
                    {speakTestFinal.keyAwarded && (
                      <span className="tag tag-emerald">
                        <IconKey size={11} /> 密匙 +1
                      </span>
                    )}
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={startComprehensiveSpeakingTest}
                    >
                      <RotateCcw size={14} /> 换新题组再测一轮
                    </button>
                  </div>
                </div>

                {/* Unlimited Review Speed Bar */}
                <div
                  className="panel-inset"
                  style={{
                    padding: '9px 13px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <span style={{ fontSize: 12.5, color: '#2DD48A', fontWeight: 700 }}>
                    复盘无限精听已解锁：可反复跟听原声与标准示范
                  </span>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <span style={{ fontSize: 11.5, color: '#9AA6B8' }}>复盘语速：</span>
                    {([0.8, 1.0, 1.15] as const).map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        className={`btn btn-sm ${reviewRate === spd ? 'btn-outline-gold' : 'btn-secondary'}`}
                        style={{ minHeight: 30, padding: '2px 8px', fontSize: 11.5, fontFamily: 'var(--font-mono)' }}
                        onClick={() => setReviewRate(spd)}
                      >
                        {spd}×
                      </button>
                    ))}
                  </div>
                </div>

                {speakTestScores.map((s) => (
                  <div key={s.task.id} className="panel-inset" style={{ padding: '10px 13px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <div style={{ minWidth: 0, flex: '1 1 240px' }}>
                      <strong style={{ fontSize: 13.5, color: '#F4F6FA' }}>
                        {SPEAKING_TASK_TYPE_META[s.task.taskType].label} · {safeCopy(s.task.title)}
                      </strong>
                      <div style={{ fontSize: 12, color: '#9AA6B8', marginTop: 2 }}>
                        示范：{s.task.modelAnswerEn}（{s.task.modelAnswerZh}）
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() =>
                          s.task.dialogueTurns
                            ? playTurns(`st-rev-p-${s.task.id}`, s.task.dialogueTurns, reviewRate)
                            : playSingleEnglish(`st-rev-p-${s.task.id}`, s.task.promptAudioEn, reviewRate)
                        }
                      >
                        <Volume2 size={13} /> 听原题 ({reviewRate}x)
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => playSingleEnglish(`st-rev-${s.task.id}`, s.task.modelAnswerEn, reviewRate)}
                      >
                        <Volume2 size={13} /> 听示范 ({reviewRate}x)
                      </button>
                      <span className={`tag ${s.scorePct >= passThresholdPct ? 'tag-emerald' : 'tag-amber'}`} style={{ fontFamily: 'var(--font-mono)' }}>
                        {s.scorePct}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              currentSpeakTestTask && (() => {
                const spPlaysUsed = speakTestAudioPlays[currentSpeakTestTask.id] ?? 0;
                const spPlaysLeft = Math.max(0, MAX_EXAM_AUDIO_PLAYS - spPlaysUsed);
                return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {renderStickyTimerBar(
                    speakTestSecondsLeft,
                    SPEAK_TEST_LIMIT_SEC,
                    `口语 4 阶验收 · 第 ${speakTestIdx + 1}/${speakTestTasks.length} 阶`,
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        stopAllAudioAndMic();
                        setSpeakInputMode((m) => (m === 'mic' ? 'silent' : 'mic'));
                      }}
                    >
                      {speakInputMode === 'mic' ? '切静默 4 选 1 应答' : '切真麦跟读'}
                    </button>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <span className="tag tag-amber" style={{ fontFamily: 'var(--font-mono)' }}>
                      阶段 {speakTestIdx + 1} / {speakTestTasks.length} ·{' '}
                      {SPEAKING_TASK_TYPE_META[currentSpeakTestTask.taskType].label}
                    </span>
                  </div>

                  <div className="panel-inset" style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <strong style={{ fontSize: 15, color: '#F4F6FA' }}>
                      {safeCopy(currentSpeakTestTask.prompt)}
                    </strong>
                    {currentSpeakTestTask.mindMapNodes && (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {currentSpeakTestTask.mindMapNodes.map((n) => (
                          <span key={n} className="tag tag-amber" style={{ fontSize: 11.5 }}>
                            {n}
                          </span>
                        ))}
                      </div>
                    )}
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                      <button
                        id="btn-ls-speak-test-play-audio"
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={spPlaysLeft <= 0}
                        onClick={() => {
                          if (spPlaysLeft <= 0) return;
                          setSpeakTestAudioPlays((prev) => ({
                            ...prev,
                            [currentSpeakTestTask.id]: (prev[currentSpeakTestTask.id] ?? 0) + 1,
                          }));
                          if (currentSpeakTestTask.dialogueTurns) {
                            playTurns(`st-p-${currentSpeakTestTask.id}`, currentSpeakTestTask.dialogueTurns, 1.0);
                          } else {
                            playSingleEnglish(`st-p-${currentSpeakTestTask.id}`, currentSpeakTestTask.promptAudioEn, 1.0);
                          }
                        }}
                      >
                        <Volume2 size={14} />{' '}
                        {spPlaysLeft > 0
                          ? `播放本题语音（剩余 ${spPlaysLeft}/${MAX_EXAM_AUDIO_PLAYS} 遍 · 1.0×）`
                          : '已听完 2 遍（交卷复盘可无限精听）'}
                      </button>
                    </div>
                  </div>

                  {speakInputMode === 'mic' ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={speakTestStepScore !== null}
                        onClick={() => {
                          if (isRecording) {
                            recognitionRef.current?.stop();
                          } else {
                            startLiveMicCapture(currentSpeakTestTask, (res) => {
                              setMicEval(res);
                              commitSpeakTestStep(res.scorePct, true);
                            });
                          }
                        }}
                      >
                        <Mic size={15} />
                        <span>{isRecording ? '收音中（点击结束评分）' : '开麦作答本阶段'}</span>
                      </button>
                      {micTranscript && (
                        <div style={{ fontSize: 13, color: '#CBD4E1' }}>识别：{micTranscript}</div>
                      )}
                      {micError && <div style={{ fontSize: 12, color: '#E2B86B' }}>{micError}</div>}
                    </div>
                  ) : (
                    speakTestSilentQ && (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 8 }}>
                        {speakTestSilentQ.options.map((opt, idx) => {
                          const isPicked = speakTestSilentPicked === idx;
                          const isRight = idx === speakTestSilentQ.answerIndex;
                          const show = speakTestSilentPicked !== null;
                          return (
                            <button
                              key={`${currentSpeakTestTask.id}-ct-${idx}`}
                              type="button"
                              disabled={show}
                              className="v13-option-btn"
                              style={
                                show
                                  ? isRight
                                    ? { borderColor: 'rgba(45,212,138,0.8)', background: 'rgba(16,74,56,0.35)' }
                                    : isPicked
                                      ? { borderColor: 'rgba(226,184,107,0.85)', background: 'rgba(84,56,18,0.32)' }
                                      : { opacity: 0.65 }
                                  : undefined
                              }
                              onClick={() => {
                                setSpeakTestSilentPicked(idx);
                                const ok = idx === speakTestSilentQ.answerIndex;
                                if (ok) SFX.hit(1);
                                else SFX.ricochet();
                                commitSpeakTestStep(ok ? 100 : 40, false);
                              }}
                            >
                              <span className="opt-keycap">{OPTION_LETTERS[idx]}</span>
                              <span>{opt}</span>
                            </button>
                          );
                        })}
                      </div>
                    )
                  )}

                  {speakTestStepScore !== null && (
                    <div className="panel-inset" style={{ padding: '11px 13px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                      <div style={{ fontSize: 13, color: '#F4F6FA' }}>
                        本阶段得分 <strong>{speakTestStepScore}%</strong> · 示范：{currentSpeakTestTask.modelAnswerEn}
                      </div>
                      <button
                        id="btn-ls-speak-test-next"
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={advanceSpeakTestStep}
                      >
                        <span>
                          {speakTestIdx + 1 >= speakTestTasks.length
                            ? '查看 4 阶综合验收总评'
                            : '进入下一阶段'}
                        </span>
                        <IconChevronRight size={14} />
                      </button>
                    </div>
                  )}
                </div>
                );
              })()
            )}
          </div>
        ))}
    </div>
  );
}
