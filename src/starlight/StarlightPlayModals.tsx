import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Coffee,
  Heart,
  Mail,
  Mic,
  MicOff,
  Music,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  X,
} from 'lucide-react';
import {
  DEFAULT_PARENT_EXAM_CONFIG,
  type ParentExamConfig,
} from '../data/examTournamentEngine';
import {
  getActiveGrammarForCurriculum,
  getActiveVocabForCurriculum,
  type CurriculumSettings,
} from '../data/k12Curriculum';
import {
  evaluateSpokenMatch,
  getSentenceExamTasks,
  getSpeakingCommandTasks,
  isSpeechRecognitionSupported,
  type SpeakingCommandItem,
  type SpokenMatchResult,
} from '../data/sentenceSpeakingDeck';
import {
  getAgeBandFromGrade,
  getMusicStagesForGrade,
  getTeaRecipesForGrade,
  pickCalibrationMessage,
  pickComboEncouragement,
  type YouthAgeBand,
} from '../data/youthCultureDeck';
import type { PlayerState, SkillDimension, VocabWord } from '../types/game';
import { speakEnglish, stopSpeech } from '../utils/sound';
import { splitSyllables } from '../utils/syllables';
import {
  STARLIGHT_BRAND,
  STARLIGHT_TEAS,
  getStarlightCity,
  getStarlightGoods,
  getStarlightMusicStageByPhase,
  getStarlightPet,
  type StarlightCityId,
  type StarlightTeaSpec,
} from './starlightCatalog';
import { STARLIGHT_SFX } from './starlightSound';

export type StarlightPlayMode = 'cafe_order' | 'pet_postcard' | 'nova_concert';

export interface StarlightMissionCompletion {
  mode: StarlightPlayMode;
  scorePct: number;
  correctCount: number;
  totalCount: number;
  passed: boolean;
  starCoinsEarned: number;
  unlockedTeaId?: string;
  unlockedTeaHex?: string;
  claimedPostcardId?: string;
  rewardGoodsId?: string;
  cheerPointsEarned?: number;
  linkedPhaseNumber?: number;
  linkedStage?: number;
  skillScores: {
    vocab: number;
    grammar: number;
    listening: number;
    reading: number;
    writing: number;
  };
}

export interface StarlightPlayModalsProps {
  open: boolean;
  mode: StarlightPlayMode | null;
  onClose: () => void;
  playerState: PlayerState;
  curriculum: CurriculumSettings;
  examConfig?: ParentExamConfig;
  activeCityId?: StarlightCityId;
  activePetId?: string;
  activePhaseNumber?: number;
  speechRate?: number;
  onRecordAnswer: (payload: {
    dimension: SkillDimension;
    correct: boolean;
    vocabId?: string;
    vocabMode?: 'recognition' | 'spelling';
    coinsBonus?: number;
  }) => void;
  onCompleteMission: (result: StarlightMissionCompletion) => void;
}

interface StarlightQuestion {
  id: string;
  kind: 'choice' | 'speaking';
  badge: string;
  dimension: SkillDimension;
  vocabId?: string;
  prompt: string;
  subPrompt?: string;
  ipa?: string;
  audioText?: string;
  silentBeforeAnswer: boolean;
  options: string[];
  answerIndex: number;
  explanation: string;
  speakingItem?: SpeakingCommandItem;
}

interface MissionFeedback {
  ok: boolean;
  chosenIdx?: number;
  spokenResult?: SpokenMatchResult;
  transcript?: string;
  correctText: string;
  explanation: string;
  ipa?: string;
  audioText?: string;
  nextHits: number;
  nextMissed: StarlightQuestion[];
  nextCombo: number;
}

interface MissionSummary {
  passed: boolean;
  scorePct: number;
  correctCount: number;
  totalCount: number;
  remainingMissed: StarlightQuestion[];
  starCoinsEarned: number;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function createBrowserSpeechRecognition(): BrowserSpeechRecognition | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  };
  const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
  if (!Ctor) return null;
  try {
    return new Ctor();
  } catch {
    return null;
  }
}

function seededShuffle<T>(items: readonly T[], seedText: string): T[] {
  const arr = [...items];
  let seed = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    seed ^= seedText.charCodeAt(i);
    seed = Math.imul(seed, 16777619) >>> 0;
  }
  for (let i = arr.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function formatSyllableHint(audioText?: string): string | null {
  if (!audioText) return null;
  const clean = audioText.trim();
  if (!/^[a-zA-Z-]{4,}$/.test(clean)) return null;
  const parts = splitSyllables(clean);
  return parts.length >= 2 ? parts.join(' · ') : null;
}

function makeVocabChoiceQuestion(
  target: VocabWord,
  pool: VocabWord[],
  dir: 'en2zh' | 'zh2en',
  badge: string,
  seed: string
): StarlightQuestion {
  const correctText = dir === 'en2zh' ? target.zh : target.word;
  const seen = new Set<string>([correctText.trim().toLowerCase()]);
  const distractors: string[] = [];

  for (const w of seededShuffle(pool, `dist-${seed}-${target.id}`)) {
    if (w.id === target.id) continue;
    const cand = (dir === 'en2zh' ? w.zh : w.word).trim();
    if (!cand) continue;
    const key = cand.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    distractors.push(cand);
    if (distractors.length >= 3) break;
  }
  while (distractors.length < 3) {
    distractors.push(dir === 'en2zh' ? `备选词义 ${distractors.length + 1}` : `option-${distractors.length + 1}`);
  }

  const options = seededShuffle([correctText, ...distractors], `opt-${seed}-${target.id}`);
  const answerIndex = Math.max(0, options.indexOf(correctText));

  return {
    id: `sl-v-${dir}-${target.id}-${seed}`,
    kind: 'choice',
    badge,
    dimension: 'vocab',
    vocabId: target.id,
    prompt: dir === 'en2zh' ? target.word : target.zh,
    subPrompt: dir === 'en2zh' ? '听音选出精准中文词义' : '看中文选出精准英文（防剧透静音）',
    ipa: target.ipa,
    audioText: target.word,
    silentBeforeAnswer: dir === 'zh2en',
    options,
    answerIndex,
    explanation: `${target.word} ${target.ipa} — ${target.zh}。${target.tip || target.exampleZh}`,
  };
}

function buildPostcardClozeQuestion(
  postcardEn: string,
  highlights: string[],
  vocabPool: VocabWord[],
  seed: string
): StarlightQuestion {
  const targetWord =
    highlights.find((h) => new RegExp(`\\b${h}\\b`, 'i').test(postcardEn)) ||
    highlights[0] ||
    'reading';
  const blanked = postcardEn.replace(new RegExp(`\\b${targetWord}\\b`, 'i'), '______');
  const seen = new Set<string>([targetWord.toLowerCase()]);
  const distractors: string[] = [];

  for (const w of seededShuffle(vocabPool, `pc-cloze-${seed}`)) {
    const cand = w.word.trim();
    if (!cand || cand.includes(' ')) continue;
    const key = cand.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    distractors.push(cand);
    if (distractors.length >= 3) break;
  }
  const fallbackWords = ['window', 'journey', 'garden', 'morning'];
  for (const fw of fallbackWords) {
    if (distractors.length >= 3) break;
    if (!seen.has(fw)) {
      seen.add(fw);
      distractors.push(fw);
    }
  }

  const options = seededShuffle([targetWord, ...distractors.slice(0, 3)], `pc-opt-${seed}`);
  const answerIndex = Math.max(0, options.indexOf(targetWord));

  return {
    id: `sl-pc-cloze-${seed}`,
    kind: 'choice',
    badge: '明信片灵感填空',
    dimension: 'cloze',
    prompt: blanked,
    subPrompt: '结合萌宠来信线索，选出最贴合的英文星语',
    audioText: targetWord,
    silentBeforeAnswer: true,
    options,
    answerIndex,
    explanation: `原句关键词为 "${targetWord}"，结合上下文线索即可稳稳锁定。`,
  };
}

function sanitizeGameSubPrompt(raw?: string): string {
  if (!raw) return '星语灵感搭配';
  return raw
    .replace(/海淀真题|海淀卷|中考真题|高考真题|真题/g, '高阶星语线索')
    .replace(/单元测试|单元测|模拟考|期末|考试|考纲|中考|高考|战考/g, '星途挑战')
    .replace(/完形填空|完形/g, '灵感填空')
    .replace(/阅读理解|阅读/g, '明信片解谜')
    .replace(/听力理解|听力/g, '声波倾听')
    .replace(/书面表达|作文|写作/g, '手账寄语')
    .replace(/语法/g, '星语搭配')
    .replace(/错题/g, '遗落星尘')
    .replace(/词汇|单词/g, '星语');
}

function buildMissionQuestions(params: {
  mode: StarlightPlayMode;
  curriculum: CurriculumSettings;
  examConfig: ParentExamConfig;
  activePetId: string;
  activePhaseNumber: number;
  nonce: number;
}): {
  questions: StarlightQuestion[];
  featuredTea: StarlightTeaSpec;
} {
  const { mode, curriculum, examConfig, activePetId, activePhaseNumber, nonce } = params;
  const grade = curriculum.currentGrade || 8;
  const vocabPool = getActiveVocabForCurriculum(curriculum);
  const grammarPool = getActiveGrammarForCurriculum(curriculum);
  const shuffledVocab = seededShuffle(vocabPool, `${mode}-v-${grade}-${nonce}`);
  const shuffledGrammar = seededShuffle(grammarPool, `${mode}-g-${grade}-${nonce}`);
  const sentenceTasks = getSentenceExamTasks(grade, 3);
  const youthTeas = getTeaRecipesForGrade(grade);
  const featuredYouthTea = youthTeas[nonce % youthTeas.length] || youthTeas[0];
  const featuredTea =
    STARLIGHT_TEAS[nonce % STARLIGHT_TEAS.length] || STARLIGHT_TEAS[0];
  const pet = getStarlightPet(activePetId);

  const pickGrammarQ = (gIdx: number, badge: string): StarlightQuestion => {
    const g = shuffledGrammar[gIdx % Math.max(1, shuffledGrammar.length)];
    return {
      id: `sl-g-${g.id}-${nonce}-${gIdx}`,
      kind: 'choice',
      badge,
      dimension: 'grammar',
      prompt: g.prompt,
      subPrompt: sanitizeGameSubPrompt(g.tag),
      silentBeforeAnswer: true,
      options: g.options.slice(0, 4),
      answerIndex: g.answerIndex,
      explanation: `${g.explanation}${g.formula ? `（小贴士：${g.formula}）` : ''}`,
    };
  };

  const pickSentenceQ = (sIdx: number, badge: string, dim: SkillDimension): StarlightQuestion => {
    const s = sentenceTasks[sIdx % Math.max(1, sentenceTasks.length)];
    return {
      id: `sl-s-${s.id}-${nonce}-${sIdx}`,
      kind: 'choice',
      badge,
      dimension: dim,
      prompt: s.sentenceTemplate,
      subPrompt: sanitizeGameSubPrompt(s.prompt),
      audioText: s.speakText,
      silentBeforeAnswer: true,
      options: [...s.options],
      answerIndex: s.answerIndex,
      explanation: s.explanation,
    };
  };

  const questions: StarlightQuestion[] = [];

  if (mode === 'cafe_order') {
    // Q1: Youth-culture original tea ordering quiz (listening / café English)
    questions.push({
      id: `sl-tea-${featuredYouthTea.id}-${nonce}`,
      kind: 'choice',
      badge: '国际茶饮声波点单',
      dimension: 'listening',
      prompt: featuredYouthTea.quizPromptZh,
      subPrompt: `客人口令：${featuredYouthTea.orderPhraseEn}`,
      audioText: featuredYouthTea.orderPhraseEn,
      silentBeforeAnswer: false,
      options: [...featuredYouthTea.quizOptions],
      answerIndex: featuredYouthTea.quizAnswerIndex,
      explanation: featuredYouthTea.quizExplanation,
    });
    // Q2: K1-K12 Vocab en->zh
    questions.push(
      makeVocabChoiceQuestion(shuffledVocab[0], vocabPool, 'en2zh', '茶吧星语听辨', `${nonce}-1`)
    );
    // Q3: K1-K12 Vocab zh->en (strict anti-spoiler silent)
    questions.push(
      makeVocabChoiceQuestion(shuffledVocab[1], vocabPool, 'zh2en', '特调星语盲盒匹配', `${nonce}-2`)
    );
    // Q4: Café dialogue sentence or pairing
    questions.push(
      examConfig.includeSentencesInGame && sentenceTasks.length > 0
        ? pickSentenceQ(0, '点单情景暗号', 'grammar')
        : pickGrammarQ(0, '茶吧星语搭配')
    );
    // Q5: Dessert counter pairing
    questions.push(pickGrammarQ(1, '甜品台灵感搭配'));
  } else if (mode === 'pet_postcard') {
    // Q1: Postcard landmark mystery on pet's travel postcard destination/theme
    const otherDestinations = ['极地雪松站 (Arctic)', '热带珊瑚湾 (Coral Bay)', '沙漠星象台 (Desert)'];
    const destOptions = seededShuffle([pet.postcardDestination, ...otherDestinations], `dest-${pet.id}-${nonce}`);
    questions.push({
      id: `sl-pc-read-${pet.id}-${nonce}`,
      kind: 'choice',
      badge: '环游明信片解谜',
      dimension: 'reading',
      prompt: `根据 ${pet.name} 寄回的英文明信片，它此刻正在哪座灵感地标打卡？`,
      subPrompt: `明信片标题：${pet.postcardTitle}`,
      audioText: pet.postcardEn,
      silentBeforeAnswer: false,
      options: destOptions,
      answerIndex: Math.max(0, destOptions.indexOf(pet.postcardDestination)),
      explanation: `明信片中文大意：${pet.postcardZh}`,
    });
    // Q2: Cloze blank from postcard context
    questions.push(
      buildPostcardClozeQuestion(pet.postcardEn, pet.postcardVocabHighlight, vocabPool, `${nonce}`)
    );
    // Q3: Active curriculum pairing
    questions.push(pickGrammarQ(0, '明信片星语搭配'));
    // Q4: Atelier note phrasing upgrade
    questions.push(
      sentenceTasks.length > 0
        ? pickSentenceQ(1, '手账寄语灵感', 'writing')
        : pickGrammarQ(1, '手账寄语搭配')
    );
    // Q5: Active curriculum vocab zh->en silent
    questions.push(
      makeVocabChoiceQuestion(shuffledVocab[2] || shuffledVocab[0], vocabPool, 'zh2en', '明信片秘密星语', `${nonce}-pc`)
    );
  } else {
    // nova_concert — mapped 1:1 to 90-star Tour Phase!
    const musicPrompts = getMusicStagesForGrade(grade);
    const stageIdx = Math.max(0, Math.min(musicPrompts.length - 1, activePhaseNumber - 1));
    const musicPrompt = musicPrompts[stageIdx] || musicPrompts[0];

    // Q1: NOVA ECHO rhythmic lyric/interview challenge
    questions.push({
      id: `sl-nova-lyric-${musicPrompt.id}-${nonce}`,
      kind: 'choice',
      badge: `星音社舞台 · ${musicPrompt.memberNameZh}`,
      dimension: 'listening',
      prompt: musicPrompt.rhythmLyricEn,
      subPrompt: `${musicPrompt.interviewPromptZh}（${musicPrompt.songTitleZh}）`,
      audioText: musicPrompt.rhythmLyricEn,
      silentBeforeAnswer: false,
      options: [...musicPrompt.options],
      answerIndex: musicPrompt.answerIndex,
      explanation: `${musicPrompt.explanation} · ${musicPrompt.positiveValueNote}`,
    });
    // Q2: Active K1-K12 phrasing
    questions.push(pickGrammarQ(0, '星音舞台星语搭配'));
    // Q3: Stage lyric phrasing
    questions.push(
      examConfig.includeSentencesInGame && sentenceTasks.length > 0
        ? pickSentenceQ(0, '星音舞台手账寄语', 'writing')
        : pickGrammarQ(1, '星音舞台灵感连击')
    );
    // Q4: Active K1-K12 Vocab zh->en silent
    questions.push(
      makeVocabChoiceQuestion(shuffledVocab[3] || shuffledVocab[0], vocabPool, 'zh2en', '星音舞台秘密星语', `${nonce}-nv`)
    );
    // Q5: Optional Parent-Toggled Speaking (strict guardrail: max 1–2 per mission, 1-tap silent 4-choice fallback!)
    const speakingTasks = examConfig.includeSpeakingOptional
      ? getSpeakingCommandTasks(grade, examConfig.speakingCapPerMission || 1)
      : [];
    if (examConfig.includeSpeakingOptional && speakingTasks.length > 0) {
      const sp = speakingTasks[nonce % speakingTasks.length];
      questions.push({
        id: `sl-nova-speak-${sp.id}-${nonce}`,
        kind: 'speaking',
        badge: '星音社麦克风应援',
        dimension: 'listening',
        prompt: sp.targetSentence,
        subPrompt: sp.chineseCue,
        ipa: sp.phoneticTips,
        audioText: sp.targetSentence,
        silentBeforeAnswer: false,
        options: [...sp.fallbackOptions],
        answerIndex: sp.fallbackAnswerIndex,
        explanation: `舞台应援台词：${sp.targetSentence}（${sp.phoneticTips}）`,
        speakingItem: sp,
      });
    } else {
      questions.push(
        makeVocabChoiceQuestion(shuffledVocab[4] || shuffledVocab[1], vocabPool, 'en2zh', '终场安可星光曲', `${nonce}-nv5`)
      );
    }
  }

  return { questions, featuredTea };
}

function computeExamSkillBreakdown(
  mode: StarlightPlayMode,
  scorePct: number
): StarlightMissionCompletion['skillScores'] {
  const base = Math.max(0, Math.min(20, Math.round((scorePct / 100) * 20)));
  if (mode === 'cafe_order') {
    return { vocab: base, grammar: base, listening: base, reading: Math.max(12, base - 2), writing: Math.max(12, base - 2) };
  }
  if (mode === 'pet_postcard') {
    return { vocab: base, grammar: base, listening: Math.max(12, base - 2), reading: base, writing: base };
  }
  return { vocab: base, grammar: base, listening: base, reading: base, writing: base };
}

export function StarlightPlayModals(props: StarlightPlayModalsProps) {
  if (!props.open || !props.mode) return null;
  return (
    <StarlightPlaySession
      key={`${props.mode}-${props.activePhaseNumber ?? 1}-${props.activePetId ?? 'pet-ragdoll'}-${props.curriculum.currentGrade}-${props.curriculum.currentSemester}`}
      {...props}
      mode={props.mode}
    />
  );
}

interface StarlightPlaySessionProps extends Omit<StarlightPlayModalsProps, 'open' | 'mode'> {
  mode: StarlightPlayMode;
}

const STARLIGHT_AGE_BADGES: Record<YouthAgeBand, string> = {
  k1_3: '萌趣星芽馆',
  k4_6: '星光探索季',
  k7_9: '灵感成长季',
  k10_12: '星穹进阶馆',
};

function StarlightPlaySession({
  mode,
  onClose,
  playerState,
  curriculum,
  examConfig = DEFAULT_PARENT_EXAM_CONFIG,
  activeCityId = 'london_bookshop',
  activePetId = 'pet-ragdoll',
  activePhaseNumber = 1,
  speechRate,
  onRecordAnswer,
  onCompleteMission,
}: StarlightPlaySessionProps) {
  const effectiveSpeechRate = speechRate ?? playerState.speechRate ?? 0.9;
  const grade = curriculum.currentGrade || 8;
  const ageBand = getAgeBandFromGrade(grade);
  const ageBadgeLabel = STARLIGHT_AGE_BADGES[ageBand];
  const calibrationCopy = useMemo(() => pickCalibrationMessage(grade, 'starlight'), [grade]);

  const initialMission = useMemo(
    () =>
      buildMissionQuestions({
        mode,
        curriculum,
        examConfig,
        activePetId,
        activePhaseNumber,
        nonce: 1,
      }),
    [activePetId, activePhaseNumber, curriculum, examConfig, mode]
  );

  const [nonce, setNonce] = useState(1);
  const [questions, setQuestions] = useState<StarlightQuestion[]>(() => initialMission.questions);
  const [featuredTea, setFeaturedTea] = useState<StarlightTeaSpec>(() => initialMission.featuredTea);
  const [idx, setIdx] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [originalTotal, setOriginalTotal] = useState(() => initialMission.questions.length || 5);
  const [combo, setCombo] = useState(0);
  const [missed, setMissed] = useState<StarlightQuestion[]>([]);
  const [isRetryPass, setIsRetryPass] = useState(false);
  const [feedback, setFeedback] = useState<MissionFeedback | null>(null);
  const [summary, setSummary] = useState<MissionSummary | null>(null);
  const [showPostcardZh, setShowPostcardZh] = useState(false);
  const [quietFallbackMode, setQuietFallbackMode] = useState(false);
  const [isListeningMic, setIsListeningMic] = useState(false);

  const timerRef = useRef<number | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const completionFiredRef = useRef(false);

  const activeCity = useMemo(() => getStarlightCity(activeCityId), [activeCityId]);
  const activePet = useMemo(() => getStarlightPet(activePetId), [activePetId]);
  const concertStage = useMemo(
    () => getStarlightMusicStageByPhase(activePhaseNumber),
    [activePhaseNumber]
  );
  const rewardGoods = useMemo(
    () => getStarlightGoods(concertStage.rewardGoodsId),
    [concertStage.rewardGoodsId]
  );
  const micSupported = useMemo(() => isSpeechRecognitionSupported(), []);

  const clearPendingTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const stopMic = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setIsListeningMic(false);
  }, []);

  const initMission = useCallback(
    (targetMode: StarlightPlayMode, nextNonce: number) => {
      clearPendingTimer();
      stopMic();
      stopSpeech();
      const built = buildMissionQuestions({
        mode: targetMode,
        curriculum,
        examConfig,
        activePetId,
        activePhaseNumber,
        nonce: nextNonce,
      });
      completionFiredRef.current = false;
      setQuestions(built.questions);
      setFeaturedTea(built.featuredTea);
      setOriginalTotal(built.questions.length || 5);
      setIdx(0);
      setCorrectCount(0);
      setCombo(0);
      setMissed([]);
      setIsRetryPass(false);
      setFeedback(null);
      setSummary(null);
      setShowPostcardZh(false);
      setQuietFallbackMode(false);
    },
    [activePetId, activePhaseNumber, clearPendingTimer, curriculum, examConfig, stopMic]
  );

  const currentQ = questions[idx];

  // Auto-play audio strictly when NOT silentBeforeAnswer
  useEffect(() => {
    if (!currentQ || summary) {
      stopSpeech();
      return;
    }
    stopSpeech();
    if (!currentQ.silentBeforeAnswer && currentQ.audioText && currentQ.kind === 'choice') {
      speakEnglish(currentQ.audioText, effectiveSpeechRate);
    }
    return () => stopSpeech();
  }, [currentQ, effectiveSpeechRate, idx, summary]);

  useEffect(() => {
    return () => {
      clearPendingTimer();
      stopMic();
      stopSpeech();
    };
  }, [clearPendingTimer, stopMic]);

  const handleCloseModal = useCallback(() => {
    clearPendingTimer();
    stopMic();
    stopSpeech();
    onClose();
  }, [clearPendingTimer, onClose, stopMic]);

  const passThresholdPct =
    mode === 'nova_concert' ? examConfig.passScoreThreshold : Math.min(80, examConfig.passScoreThreshold);

  const finalizeStep = useCallback(
    (nextHits: number, nextMissed: StarlightQuestion[]) => {
      if (!mode) return;
      clearPendingTimer();
      stopMic();
      stopSpeech();

      if (idx + 1 >= questions.length) {
        const clampedHits = Math.min(originalTotal, nextHits);
        const scorePct = Math.round((clampedHits / Math.max(1, originalTotal)) * 100);
        const passed = scorePct >= passThresholdPct || (isRetryPass && nextMissed.length === 0);
        const starCoinsEarned =
          mode === 'cafe_order'
            ? featuredTea.starCoinsReward + clampedHits * 40
            : mode === 'pet_postcard'
              ? 240 + clampedHits * 45
              : passed
                ? concertStage.rewardStarCoins
                : 180 + clampedHits * 40;

        setFeedback(null);
        setSummary({
          passed,
          scorePct,
          correctCount: clampedHits,
          totalCount: originalTotal,
          remainingMissed: nextMissed,
          starCoinsEarned,
        });

        if (passed) {
          if (mode === 'cafe_order') STARLIGHT_SFX.teaShakePour();
          else if (mode === 'pet_postcard') {
            STARLIGHT_SFX.postcardStamp();
            STARLIGHT_SFX.petChirp();
          } else {
            STARLIGHT_SFX.coutureSparkle();
          }

          if (!completionFiredRef.current) {
            completionFiredRef.current = true;
            onCompleteMission({
              mode,
              scorePct,
              correctCount: clampedHits,
              totalCount: originalTotal,
              passed: true,
              starCoinsEarned,
              unlockedTeaId: mode === 'cafe_order' ? featuredTea.id : undefined,
              unlockedTeaHex: mode === 'cafe_order' ? featuredTea.cupHex : undefined,
              claimedPostcardId: mode === 'pet_postcard' ? activePet.postcardId : undefined,
              rewardGoodsId: mode === 'nova_concert' ? concertStage.rewardGoodsId : undefined,
              cheerPointsEarned: mode === 'nova_concert' ? 120 + clampedHits * 20 : undefined,
              linkedPhaseNumber: mode === 'nova_concert' ? concertStage.phaseNumber : undefined,
              linkedStage: mode === 'nova_concert' ? concertStage.phaseNumber : undefined,
              skillScores: computeExamSkillBreakdown(mode, scorePct),
            });
          }
        } else {
          STARLIGHT_SFX.gentleCalibrate();
        }
      } else {
        setFeedback(null);
        setQuietFallbackMode(false);
        setIdx((prev) => prev + 1);
      }
    },
    [
      activePet.postcardId,
      clearPendingTimer,
      concertStage.phaseNumber,
      concertStage.rewardGoodsId,
      concertStage.rewardStarCoins,
      featuredTea.cupHex,
      featuredTea.id,
      featuredTea.starCoinsReward,
      idx,
      isRetryPass,
      mode,
      onCompleteMission,
      originalTotal,
      passThresholdPct,
      questions.length,
      stopMic,
    ]
  );

  const applyAnswerOutcome = useCallback(
    (
      ok: boolean,
      extra: { chosenIdx?: number; spokenResult?: SpokenMatchResult; transcript?: string }
    ) => {
      if (!currentQ || feedback || summary) return;
      const correctText =
        currentQ.kind === 'speaking' && currentQ.speakingItem
          ? currentQ.speakingItem.targetSentence
          : currentQ.options[currentQ.answerIndex] || '';
      const nextHits = correctCount + (ok ? 1 : 0);
      const nextCombo = ok ? combo + 1 : 0;
      const nextMissed = ok ? missed : [...missed, currentQ];

      setCorrectCount(nextHits);
      setCombo(nextCombo);
      setMissed(nextMissed);

      if (ok) {
        if (mode === 'nova_concert') STARLIGHT_SFX.concertBeatChime(nextCombo);
        else STARLIGHT_SFX.softTap();
        if (currentQ.audioText && currentQ.silentBeforeAnswer) {
          speakEnglish(currentQ.audioText, effectiveSpeechRate);
        }
      } else {
        STARLIGHT_SFX.gentleCalibrate();
        if (currentQ.audioText) {
          speakEnglish(currentQ.audioText, Math.min(0.75, effectiveSpeechRate));
        }
      }

      setFeedback({
        ok,
        chosenIdx: extra.chosenIdx,
        spokenResult: extra.spokenResult,
        transcript: extra.transcript,
        correctText,
        explanation: currentQ.explanation,
        ipa: currentQ.ipa,
        audioText: currentQ.audioText,
        nextHits,
        nextMissed,
        nextCombo,
      });

      onRecordAnswer({
        dimension: currentQ.dimension,
        correct: ok,
        vocabId: currentQ.vocabId,
        vocabMode: currentQ.dimension === 'vocab' ? 'recognition' : undefined,
        coinsBonus: ok ? 120 : 0,
      });

      // Snappy auto-advance ONLY on correct; wrong answers ALWAYS hold for gentle calibration!
      if (ok) {
        clearPendingTimer();
        timerRef.current = window.setTimeout(() => {
          finalizeStep(nextHits, nextMissed);
        }, 950);
      }
    },
    [
      clearPendingTimer,
      combo,
      correctCount,
      currentQ,
      effectiveSpeechRate,
      feedback,
      finalizeStep,
      missed,
      mode,
      onRecordAnswer,
      summary,
    ]
  );

  const handleChooseOption = useCallback(
    (optIdx: number) => {
      if (!currentQ || feedback || summary) return;
      const ok = optIdx === currentQ.answerIndex;
      applyAnswerOutcome(ok, { chosenIdx: optIdx });
    },
    [applyAnswerOutcome, currentQ, feedback, summary]
  );

  const handleStartMicSpeaking = useCallback(() => {
    if (!currentQ?.speakingItem || feedback || summary) return;
    stopSpeech();
    stopMic();
    const rec = createBrowserSpeechRecognition();
    if (!rec) {
      setQuietFallbackMode(true);
      return;
    }
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (ev) => {
      const transcript = ev.results?.[0]?.[0]?.transcript || '';
      setIsListeningMic(false);
      const sp = currentQ.speakingItem!;
      const evalRes = evaluateSpokenMatch(transcript, sp.targetSentence, sp.keyWords);
      applyAnswerOutcome(evalRes.passed, { spokenResult: evalRes, transcript });
    };
    rec.onerror = () => {
      setIsListeningMic(false);
      setQuietFallbackMode(true);
    };
    rec.onend = () => {
      setIsListeningMic(false);
    };
    recognitionRef.current = rec;
    setIsListeningMic(true);
    try {
      rec.start();
    } catch {
      setIsListeningMic(false);
      setQuietFallbackMode(true);
    }
  }, [applyAnswerOutcome, currentQ, feedback, stopMic, summary]);

  const startRetryMissed = useCallback(
    (remaining: StarlightQuestion[], currentHits: number) => {
      if (remaining.length === 0) return;
      clearPendingTimer();
      stopMic();
      stopSpeech();
      setQuestions(remaining);
      setIdx(0);
      setCorrectCount(currentHits);
      setMissed([]);
      setIsRetryPass(true);
      setFeedback(null);
      setSummary(null);
      setQuietFallbackMode(false);
    },
    [clearPendingTimer, stopMic]
  );

  // Keyboard support: 1-4 options, Space/Enter confirm calibration, Esc close
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        handleCloseModal();
        return;
      }
      if (summary) return;
      if (feedback && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault();
        STARLIGHT_SFX.softTap();
        finalizeStep(feedback.nextHits, feedback.nextMissed);
        return;
      }
      if (!feedback && currentQ && (currentQ.kind === 'choice' || quietFallbackMode || !micSupported)) {
        const n = Number(e.key);
        if (n >= 1 && n <= currentQ.options.length) {
          e.preventDefault();
          handleChooseOption(n - 1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    currentQ,
    feedback,
    finalizeStep,
    handleChooseOption,
    handleCloseModal,
    micSupported,
    quietFallbackMode,
    summary,
  ]);

  const comboBanner = combo > 0 ? pickComboEncouragement(grade, combo, 'starlight') : null;
  const levelTag = `Lv.${curriculum.currentGrade}${curriculum.currentSemester === 1 ? '上' : '下'}`;
  const modeMeta =
    mode === 'cafe_order'
      ? {
          title: '国际茶饮甜品点单台',
          accent: '#f472b6',
          icon: <Coffee size={15} color="#f472b6" />,
          subtitle: `${activeCity.icon} ${activeCity.name} · ${levelTag} 梦幻茶吧`,
        }
      : mode === 'pet_postcard'
        ? {
            title: '萌宠环游旅行明信片',
            accent: '#7dd3fc',
            icon: <Mail size={15} color="#7dd3fc" />,
            subtitle: `${activePet.icon} ${activePet.name} 寄自 ${activePet.postcardDestination}`,
          }
        : {
            title: `${STARLIGHT_BRAND.bandNameZh}流行音乐应援舞台`,
            accent: '#f6c967',
            icon: <Music size={15} color="#f6c967" />,
            subtitle: `${concertStage.title} · 星途第 ${concertStage.phaseNumber} 篇章（≥${examConfig.passScoreThreshold}⭐ 点亮）`,
          };

  const showSpeakingMic =
    currentQ?.kind === 'speaking' && micSupported && !quietFallbackMode && !feedback;

  return (
    <div
      id="starlight-play-modal"
      className="wpicker-backdrop starlight-play-backdrop starlight-app"
      data-universe="starlight"
      data-age-band={ageBand}
      onClick={handleCloseModal}
    >
      <div
        className="wpicker-modal starlight-play-card"
        style={{
          width: 'min(760px, 100%)',
          maxHeight: 'min(92dvh, 840px)',
          background: 'linear-gradient(165deg, #1d1636 0%, #141026 100%)',
          borderColor: `${modeMeta.accent}88`,
          boxShadow: '0 24px 60px rgba(8, 4, 22, 0.78)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="wpicker-header">
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span
                className="tag"
                style={{
                  background: `${modeMeta.accent}24`,
                  color: modeMeta.accent,
                  border: `1px solid ${modeMeta.accent}55`,
                }}
              >
                {modeMeta.icon} {STARLIGHT_BRAND.shortTitleZh}
              </span>
              <span className="tag" style={{ color: '#e9d5ff' }}>
                {ageBadgeLabel} · {levelTag}
              </span>
              {mode === 'nova_concert' && (
                <span className="tag tag-amber" style={{ fontFamily: 'var(--font-mono)' }}>
                  <Trophy size={11} /> 星光认证 ≥{examConfig.passScoreThreshold}⭐
                </span>
              )}
            </div>
            <h2 style={{ fontSize: 18, color: '#faf5ff', marginTop: 5 }}>{modeMeta.title}</h2>
            <div style={{ fontSize: 12, color: '#c4b5fd', marginTop: 2 }}>{modeMeta.subtitle}</div>
          </div>

          <button
            id="btn-close-starlight-play"
            type="button"
            className="hud-icon-btn"
            style={{ minWidth: 42, minHeight: 42 }}
            onClick={handleCloseModal}
            aria-label="关闭星穹玩法窗口"
          >
            <X size={16} />
          </button>
        </div>

        {/* Progress + Combo Strip */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
            padding: '7px 11px',
            borderRadius: 10,
            background: 'rgba(30, 24, 54, 0.9)',
            border: '1px solid rgba(216, 180, 254, 0.2)',
            flexShrink: 0,
            fontSize: 12,
          }}
        >
          <span style={{ color: '#e9d5ff', fontFamily: 'var(--font-mono)', fontVariantNumeric: 'tabular-nums' }}>
            {isRetryPass ? '温柔校准 · ' : ''}
            进度 {Math.min(idx + 1, Math.max(1, questions.length))}/{questions.length} · 已点亮{' '}
            <strong style={{ color: '#5eead4' }}>{correctCount}/{originalTotal}</strong>
          </span>

          {comboBanner ? (
            <span
              className="tag"
              style={{
                background: 'rgba(244, 114, 182, 0.2)',
                color: '#fbcfe8',
                border: '1px solid rgba(244, 114, 182, 0.45)',
              }}
            >
              <Sparkles size={11} /> 连击 ×{combo} · {comboBanner.badge}
            </span>
          ) : (
            <span style={{ color: '#c4b5fd', fontSize: 11.5 }}>
              {mode === 'nova_concert'
                ? `应援奖励：${rewardGoods?.name || '星音社限定吧唧'}`
                : mode === 'cafe_order'
                  ? `今日特调：${featuredTea.icon} ${featuredTea.name}`
                  : `收藏邮票：${activePet.postcardTitle}`}
            </span>
          )}
        </div>

        {/* Scrollable Body */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 11,
            paddingRight: 2,
          }}
        >
          {/* Mode-Specific Atmospheric Header Card (Non-Cluttered) */}
          {!summary && mode === 'cafe_order' && (
            <div
              className="starlight-order-ticket"
              style={{
                padding: '11px 14px',
                borderRadius: 14,
                background: 'linear-gradient(150deg, rgba(46, 35, 76, 0.94), rgba(26, 20, 48, 0.98))',
                border: '1px dashed rgba(246, 201, 103, 0.48)',
                display: 'flex',
                flexDirection: 'column',
                gap: 7,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 10,
                      background: `linear-gradient(180deg, ${featuredTea.layerHex} 0%, ${featuredTea.cupHex} 100%)`,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 18,
                      border: '1px solid rgba(255,255,255,0.4)',
                    }}
                  >
                    {featuredTea.icon}
                  </span>
                  <div>
                    <strong style={{ fontSize: 14, color: '#fef3c7' }}>{featuredTea.name}</strong>
                    <div style={{ fontSize: 11.5, color: '#c4b5fd' }}>{featuredTea.enName}</div>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ minHeight: 40, color: '#7dd3fc' }}
                  onClick={() => speakEnglish(featuredTea.orderCueEn, effectiveSpeechRate)}
                >
                  <Volume2 size={13} /> 听客人点单
                </button>
              </div>
              <div style={{ fontSize: 12.8, color: '#faf5ff', fontStyle: 'italic' }}>
                “{featuredTea.orderCueEn}”
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                {featuredTea.englishKeyPhrases.map((phrase) => (
                  <span
                    key={phrase}
                    className="tag"
                    style={{
                      background: 'rgba(246, 201, 103, 0.16)',
                      color: '#fde68a',
                      fontSize: 11,
                    }}
                  >
                    {phrase}
                  </span>
                ))}
              </div>
            </div>
          )}

          {!summary && mode === 'pet_postcard' && (
            <div
              className="starlight-postcard-frame"
              style={{
                padding: '13px 15px',
                borderRadius: 14,
                background: '#1b1532',
                border: '1px solid rgba(249, 168, 212, 0.36)',
                borderTop: '4px solid #f472b6',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                <span className="tag" style={{ background: 'rgba(125, 211, 252, 0.18)', color: '#bae6fd' }}>
                  {activePet.icon} {activePet.postcardTitle} · {activePet.postcardDestination}
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ minHeight: 40, color: '#7dd3fc' }}
                    onClick={() => speakEnglish(activePet.postcardEn, effectiveSpeechRate)}
                  >
                    <Volume2 size={13} /> 听明信片来信
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ minHeight: 40 }}
                    onClick={() => {
                      STARLIGHT_SFX.softTap();
                      setShowPostcardZh((v) => !v);
                    }}
                  >
                    <BookOpen size={13} /> {showPostcardZh ? '收起译文' : '译文参考'}
                  </button>
                </div>
              </div>
              <div style={{ fontSize: 14.5, lineHeight: 1.75, color: '#faf5ff' }}>
                {activePet.postcardEn}
              </div>
              {showPostcardZh && (
                <div style={{ fontSize: 12.5, lineHeight: 1.6, color: '#e9d5ff', paddingTop: 6, borderTop: '1px dashed rgba(216, 180, 254, 0.25)' }}>
                  {activePet.postcardZh}
                </div>
              )}
            </div>
          )}

          {!summary && mode === 'nova_concert' && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: 14,
                background: 'linear-gradient(135deg, rgba(244, 114, 182, 0.16), rgba(94, 234, 212, 0.12))',
                border: '1px solid rgba(246, 201, 103, 0.4)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 800, color: '#fef3c7' }}>
                  {concertStage.icon} {concertStage.title} · {STARLIGHT_BRAND.bandNameEn}
                </div>
                <div style={{ fontSize: 12, color: '#e9d5ff', marginTop: 2 }}>
                  “{concertStage.cheerChantEn}” — {concertStage.examAlignmentLabel}
                </div>
              </div>
              <span className="tag" style={{ background: 'rgba(254, 240, 138, 0.2)', color: '#fef08a' }}>
                <Star size={11} /> 应援通关解锁 {rewardGoods?.name || '限定谷子'}
              </span>
            </div>
          )}

          {/* ==================== SUMMARY / VICTORY SCREEN ==================== */}
          {summary ? (
            <div
              className="roam3d-quiz-card"
              style={{
                width: '100%',
                maxHeight: 'none',
                background: 'rgba(26, 20, 48, 0.96)',
                borderColor: summary.passed ? '#5eead4' : '#f5b041',
                alignItems: 'center',
                textAlign: 'center',
                padding: '22px 18px',
              }}
            >
              {summary.passed ? (
                <>
                  <Award size={44} color="#f6c967" />
                  <h3 style={{ fontSize: 20, color: '#fef08a' }}>
                    {mode === 'cafe_order'
                      ? `特调出杯成功！${featuredTea.icon} ${featuredTea.name}`
                      : mode === 'pet_postcard'
                        ? `环游明信片已火漆盖章收藏！`
                        : `星音社应援舞台璀璨通关！`}
                  </h3>
                  <div
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 15,
                      fontWeight: 800,
                      color: '#5eead4',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    本轮星光评分：{summary.scorePct}⭐（{summary.correctCount}/{summary.totalCount}） · +{summary.starCoinsEarned} {STARLIGHT_BRAND.currencyName}
                  </div>
                  <div style={{ fontSize: 13, color: '#e9d5ff', maxWidth: 480, lineHeight: 1.55 }}>
                    {mode === 'cafe_order'
                      ? `客人对你的英文点单赞不绝口！3D 咖啡馆吧台已为你换上「${featuredTea.name}」限定杯色。`
                      : mode === 'pet_postcard'
                        ? `${activePet.name} 开心得原地转圈！已解锁「${activePet.postcardTitle}」，手账灵感与星语默契同步提升！`
                        : `已点亮星途第 ${concertStage.phaseNumber} 篇章星光认证，并收入「${rewardGoods?.name || '星音社限定谷子'}」进痛包展示柜！`}
                  </div>
                  {mode === 'pet_postcard' && (
                    <span className="tag" style={{ background: 'rgba(244, 114, 182, 0.2)', color: '#fbcfe8' }}>
                      <Heart size={12} /> {activePet.name} 亲密度 +1
                    </span>
                  )}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 6 }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ minHeight: 44 }}
                      onClick={() => {
                        STARLIGHT_SFX.softTap();
                        const nextN = nonce + 1;
                        setNonce(nextN);
                        initMission(mode, nextN);
                      }}
                    >
                      <RotateCcw size={15} /> 再来一轮继续集卡
                    </button>
                    <button
                      type="button"
                      className="btn btn-emerald"
                      style={{ minHeight: 44 }}
                      onClick={handleCloseModal}
                    >
                      <ShieldCheck size={15} /> 回到 3D 梦想咖啡馆
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <Sparkles size={40} color="#f5b041" />
                  <h3 style={{ fontSize: 18.5, color: '#fde68a' }}>
                    本轮已点亮 {summary.scorePct}⭐（{summary.correctCount}/{summary.totalCount} · 需 ≥ {passThresholdPct}⭐ 过关）
                  </h3>
                  <div style={{ fontSize: 13, color: '#e9d5ff', maxWidth: 480, lineHeight: 1.55 }}>
                    离满分星光只差最后几步！温柔校准刚刚这 {summary.remainingMissed.length} 张星语卡，就能立刻满星拿奖励并点亮星光认证！
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 6 }}>
                    {summary.remainingMissed.length > 0 && (
                      <button
                        id="btn-starlight-retry-missed"
                        type="button"
                        className="btn btn-primary"
                        style={{ minHeight: 44 }}
                        onClick={() => {
                          STARLIGHT_SFX.softTap();
                          startRetryMissed(summary.remainingMissed, summary.correctCount);
                        }}
                      >
                        <RotateCcw size={15} /> 温柔校准这 {summary.remainingMissed.length} 关冲刺 {passThresholdPct}⭐
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ minHeight: 44 }}
                      onClick={() => {
                        STARLIGHT_SFX.softTap();
                        const nextN = nonce + 1;
                        setNonce(nextN);
                        initMission(mode, nextN);
                      }}
                    >
                      重新开始本轮
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : currentQ ? (
            /* ==================== ACTIVE QUESTION CARD ==================== */
            <div
              className="roam3d-quiz-card"
              style={{
                width: '100%',
                maxHeight: 'none',
                background: 'rgba(26, 20, 48, 0.96)',
                borderColor: `${modeMeta.accent}66`,
              }}
            >
              <div className="roam3d-quiz-head" style={{ flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span
                    className="tag"
                    style={{
                      background: `${modeMeta.accent}24`,
                      color: modeMeta.accent,
                    }}
                  >
                    {currentQ.badge}
                  </span>
                  {currentQ.silentBeforeAnswer && !feedback && (
                    <span className="tag" style={{ fontSize: 10.5, color: '#c4b5fd' }}>
                      防剧透静音 · 作答后播放发音
                    </span>
                  )}
                </div>

                {currentQ.kind === 'speaking' && !feedback && (
                  <button
                    id="btn-starlight-toggle-quiet"
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ minHeight: 40, fontSize: 11.5 }}
                    onClick={() => {
                      STARLIGHT_SFX.softTap();
                      stopMic();
                      setQuietFallbackMode((v) => !v);
                    }}
                  >
                    {quietFallbackMode ? <Mic size={13} /> : <MicOff size={13} />}
                    <span>{quietFallbackMode ? '切回麦克风跟读' : '静音四选一'}</span>
                  </button>
                )}
              </div>

              {/* Prompt */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  textAlign: 'center',
                  gap: 7,
                  padding: '8px 6px',
                }}
              >
                {currentQ.subPrompt && (
                  <span className="tag" style={{ background: 'rgba(246, 201, 103, 0.16)', color: '#fde68a' }}>
                    {currentQ.subPrompt}
                  </span>
                )}
                <div
                  style={{
                    fontSize: currentQ.prompt.length > 40 ? 15.5 : 19.5,
                    fontWeight: 800,
                    color: '#faf5ff',
                    lineHeight: 1.5,
                    whiteSpace: 'pre-line',
                  }}
                >
                  {currentQ.prompt}
                </div>

                {/* Audio + IPA BEFORE answer ONLY when NOT silentBeforeAnswer */}
                {!currentQ.silentBeforeAnswer && (currentQ.audioText || currentQ.ipa) && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ minHeight: 40, fontFamily: 'var(--font-ipa, var(--font-mono))', color: '#7dd3fc' }}
                    onClick={() =>
                      currentQ.audioText && speakEnglish(currentQ.audioText, effectiveSpeechRate)
                    }
                  >
                    <Volume2 size={14} />
                    <span>{currentQ.ipa || '听标准示范读音'}</span>
                  </button>
                )}
              </div>

              {/* Feedback Banner: Happy Mint on Correct / Calm Honey-Amber Gentle Calibration on Wrong! */}
              {feedback &&
                (feedback.ok ? (
                  <div
                    className="range3d-killfeed ok"
                    style={{
                      width: '100%',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 8,
                      background: 'rgba(20, 83, 75, 0.88)',
                      borderColor: 'rgba(94, 234, 212, 0.7)',
                      color: '#ccfbf1',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, textAlign: 'left', flex: '1 1 200px' }}>
                      <CheckCircle2 size={15} style={{ flexShrink: 0 }} />
                      <span>
                        {feedback.spokenResult
                          ? `跟读得分 ${feedback.spokenResult.scorePct}%！${feedback.spokenResult.feedback}`
                          : `星光点亮！${feedback.explanation}`}
                      </span>
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ minHeight: 40 }}
                      onClick={() => {
                        STARLIGHT_SFX.softTap();
                        finalizeStep(feedback.nextHits, feedback.nextMissed);
                      }}
                    >
                      {idx + 1 >= questions.length ? '查看战果 →' : '下一题 →'}
                    </button>
                  </div>
                ) : (() => {
                  const syl = formatSyllableHint(feedback.audioText);
                  return (
                    <div
                      className="starlight-calibration-banner quiz-hold-banner"
                      style={{
                        width: '100%',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                        padding: '13px 15px',
                        borderRadius: 14,
                        background: 'linear-gradient(145deg, rgba(38, 28, 66, 0.96), rgba(25, 19, 46, 0.98))',
                        border: '1px solid rgba(245, 176, 65, 0.5)',
                        borderLeft: '4px solid #f5b041',
                        textAlign: 'left',
                      }}
                    >
                      <div className="starlight-calibration-title" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                          <span className="tag tag-amber" style={{ fontWeight: 800 }}>
                            {calibrationCopy.title}
                          </span>
                          <strong style={{ fontSize: 14.5, color: '#fef3c7' }}>
                            正确表达：{feedback.correctText}
                          </strong>
                          {feedback.ipa && (
                            <span style={{ fontFamily: 'var(--font-ipa, var(--font-mono))', fontSize: 12.5, color: '#7dd3fc' }}>
                              {feedback.ipa}
                            </span>
                          )}
                        </div>
                        {feedback.audioText && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            style={{ minHeight: 40, color: '#7dd3fc' }}
                            onClick={() =>
                              speakEnglish(feedback.audioText!, Math.min(0.75, effectiveSpeechRate))
                            }
                          >
                            <Volume2 size={13} /> 0.75× 慢速跟读
                          </button>
                        )}
                      </div>

                      {syl && (
                        <div style={{ fontSize: 12.2, color: '#c4b5fd', fontFamily: 'var(--font-mono)' }}>
                          音节拆解：<strong style={{ color: '#fde68a' }}>{syl}</strong>
                        </div>
                      )}

                      {feedback.spokenResult && (
                        <div style={{ fontSize: 12.5, color: '#fde68a' }}>
                          识别到：“{feedback.transcript || '声音较轻'}” — {feedback.spokenResult.feedback}
                        </div>
                      )}

                      <div style={{ fontSize: 13, lineHeight: 1.58, color: '#faf5ff' }}>
                        {feedback.explanation}
                      </div>

                      <button
                        id="btn-starlight-calibrate-continue"
                        type="button"
                        className="starlight-calibration-confirm quiz-confirm-btn"
                        style={{
                          width: '100%',
                          minHeight: 46,
                          padding: '10px 16px',
                          borderRadius: 12,
                          background: 'linear-gradient(135deg, #f472b6 0%, #f6c967 100%)',
                          color: '#1a1128',
                          fontWeight: 900,
                          fontSize: 14.5,
                        }}
                        onClick={() => {
                          STARLIGHT_SFX.softTap();
                          finalizeStep(feedback.nextHits, feedback.nextMissed);
                        }}
                      >
                        {idx + 1 >= questions.length ? '校准完成 · 查看本轮收获' : calibrationCopy.confirmLabel}
                        <span style={{ opacity: 0.78, fontSize: 11.5, marginLeft: 5 }}>(Space / Enter)</span>
                      </button>
                    </div>
                  );
                })())}

              {/* Interactive Answer Area: Either Optional Speaking Mic OR Strict 4-Choice Grid */}
              {showSpeakingMic ? (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 10,
                    padding: '10px 6px',
                  }}
                >
                  <button
                    id="btn-starlight-mic-speak"
                    type="button"
                    className="btn btn-primary btn-lg"
                    style={{
                      minHeight: 52,
                      padding: '12px 24px',
                      background: isListeningMic
                        ? 'linear-gradient(135deg, #5eead4, #38bdf8)'
                        : 'linear-gradient(135deg, #f472b6, #f6c967)',
                      color: '#1a1128',
                      fontWeight: 900,
                    }}
                    onClick={isListeningMic ? stopMic : handleStartMicSpeaking}
                  >
                    <Mic size={18} />
                    <span>{isListeningMic ? '正在聆听你的声音… 点击结束' : '点击开口跟读应援'}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ minHeight: 42 }}
                    onClick={() => {
                      STARLIGHT_SFX.softTap();
                      stopMic();
                      setQuietFallbackMode(true);
                    }}
                  >
                    <MicOff size={13} /> 不方便出声？一键切换静音四选一
                  </button>
                </div>
              ) : (
                <div className="roam3d-quiz-grid">
                  {currentQ.options.map((optText, optIdx) => {
                    const isRight = feedback !== null && optIdx === currentQ.answerIndex;
                    const isCalibrate =
                      feedback !== null && !feedback.ok && feedback.chosenIdx === optIdx;
                    const keyLabel = ['A', 'B', 'C', 'D'][optIdx] || String(optIdx + 1);

                    return (
                      <button
                        key={`${currentQ.id}-opt-${optIdx}`}
                        id={`starlight-opt-${optIdx}`}
                        type="button"
                        disabled={feedback !== null}
                        className={`starlight-option-btn ${isRight ? 'correct' : isCalibrate ? 'calibrate' : ''}`}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          minHeight: 50,
                          padding: '11px 13px',
                          borderRadius: 12,
                          background: isRight
                            ? 'rgba(94, 234, 212, 0.18)'
                            : isCalibrate
                              ? 'rgba(245, 176, 65, 0.18)'
                              : 'rgba(30, 24, 54, 0.92)',
                          border: isRight
                            ? '1.5px solid #5eead4'
                            : isCalibrate
                              ? '1.5px solid #f5b041'
                              : '1.5px solid rgba(216, 180, 254, 0.24)',
                          color: isRight ? '#ccfbf1' : isCalibrate ? '#fef3c7' : '#faf5ff',
                          textAlign: 'left',
                          fontWeight: 700,
                        }}
                        onClick={() => handleChooseOption(optIdx)}
                      >
                        <span
                          style={{
                            width: 24,
                            height: 24,
                            borderRadius: 7,
                            background: isRight
                              ? 'rgba(94, 234, 212, 0.3)'
                              : isCalibrate
                                ? 'rgba(245, 176, 65, 0.3)'
                                : 'rgba(216, 180, 254, 0.14)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontFamily: 'var(--font-mono)',
                            fontSize: 12,
                            fontWeight: 800,
                            flexShrink: 0,
                          }}
                        >
                          {keyLabel}
                        </span>
                        <span style={{ lineHeight: 1.38 }}>{optText}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
