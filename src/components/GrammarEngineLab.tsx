import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Clock, RotateCcw, Volume2 } from 'lucide-react';
import {
  ALL_GRAMMAR_MODULES,
  getSprintGrammarSummary,
  loadGrammarMastery,
  recordGrammarModuleAttempt,
  type GrammarAttemptResult,
  type GrammarDrillQuestion,
  type GrammarModuleProgress,
  type GrammarModuleSpec,
  type GrammarStageBand,
  type SprintGrammarSummary,
} from '../data/grammarMasteryEngine';
import { loadCurriculumSettings } from '../data/k12Curriculum';
import {
  getExpandedGrammarPoolForModule,
  type RealExamTwinQuestion,
} from '../data/realExamTwinBank';
import {
  getVisualFormulaBlocks,
  resolveGradeBand,
  synthesizeIsomorphicGrammarTwin,
  synthesizeParametricGrammarBatch,
  synthesizeSentenceBuildTask,
  synthesizeSentenceSurgeryTask,
  type GradeBand,
  type GrammarFormatMode,
  type ParametricGrammarItem,
  type ParametricSentenceBuildItem,
  type ParametricSentenceSurgeryItem,
} from '../engine/parametricGrammarEngine';
import type { SectorId, SkillDimension, WrongBounty } from '../types/game';
import {
  loadSeenQuestionIds,
  loadSentenceNotebook,
  markQuestionsSeen,
  recordConceptTransferPass,
  recordDynamicMutationServed,
  recordGrammarProductionAttempt,
  recordGrammarRecognitionAttempt,
  saveMasteredSentenceToNotebook,
  selectAntiMemorizeSession,
  shuffleOptionsBalanced,
  type ShuffledChoiceQuestion,
} from '../utils/antiMemorizeEngine';
import {
  buildReasoningProbe,
  evaluateAnswerAuthenticity,
  recordTrueMasteryEvidence,
  type ReasoningProbeSpec,
  type TrueMasteryLevel,
} from '../utils/deepMasteryEngine';
import { SFX, speakEnglish, stopSpeech } from '../utils/sound';
import {
  IconBolt,
  IconBook,
  IconCheck,
  IconChevronRight,
  IconCrosshair,
  IconCrown,
  IconFlame,
  IconHeadphones,
  IconKey,
  IconShield,
  IconStarlight,
  IconTrophy,
} from './UiIcons';

function formatMmSs(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export interface GrammarEngineLabProps {
  accountId: string;
  studyMode?: 'daily' | 'sprint';
  passThresholdPct?: number;
  variant?: 'tactical' | 'starlight';
  initialModuleId?: string;
  speechRate?: number;
  gradeBand?: GradeBand;
  onCompleteModule?: (result: GrammarAttemptResult, moduleSpec: GrammarModuleSpec) => void;
  onRecordAnswer?: (payload: {
    dimension: SkillDimension;
    correct: boolean;
    vocabId?: string;
    vocabMode?: 'recognition' | 'spelling';
    wrongBounty?: Omit<WrongBounty, 'id' | 'createdAt' | 'defeated'>;
    coinsBonus?: number;
  }) => void;
  onBack?: () => void;
}

type BandFilter = 'ALL' | GrammarStageBand;
type LabStage = 'hub' | 'formula' | 'drill' | 'recheck' | 'summary';
type WorkshopPracticeMode = 'ladder' | 'build_only' | 'surgery_only';

type ActiveGrammarQuestion = ShuffledChoiceQuestion<RealExamTwinQuestion | GrammarDrillQuestion> & {
  ruleId?: string;
  ruleLabel?: string;
  lexicalKey?: string;
  formatMode?: GrammarFormatMode;
  fingerprint?: string;
  isParametric?: boolean;
  isIsomorphicRetest?: boolean;
};

type WorkshopDrillItem =
  | {
      kind: 'choice';
      id: string;
      stepTag: string;
      question: ActiveGrammarQuestion;
      isIsomorphicRetest?: boolean;
    }
  | {
      kind: 'sentence_build';
      id: string;
      stepTag: string;
      data: ParametricSentenceBuildItem;
      isIsomorphicRetest?: boolean;
    }
  | {
      kind: 'sentence_surgery';
      id: string;
      stepTag: string;
      data: ParametricSentenceSurgeryItem;
      isIsomorphicRetest?: boolean;
    };

const GRADE_BAND_LABELS: Record<GradeBand, string> = {
  primary: '小学情景版',
  junior: '初中进阶版',
  senior: '高中强化版',
};

const PRACTICE_MODE_OPTIONS: Array<{
  id: WorkshopPracticeMode;
  label: string;
  desc: string;
}> = [
  { id: 'ladder', label: '四步综合通关', desc: '3 信号辨析 + 2 词块拼句 + 2 病句手术 + 1 换壳终检' },
  { id: 'build_only', label: '专项词块拼句', desc: '6 句零打字点击拼整句 + 剔除 1 枚陷阱干扰块' },
  { id: 'surgery_only', label: '专项病句手术', desc: '6 句两步互动排雷：先点病灶词，再选修复药方' },
];

const BRICK_ROLE_TAG: Record<'signal' | 'subject' | 'verb' | 'object' | 'trap', string> = {
  signal: '信号',
  subject: '主语',
  verb: '核心动词',
  object: '补全/搭配',
  trap: '避坑警戒',
};

function adaptParametricToActiveQuestion(
  item: ParametricGrammarItem,
  isIsomorphicRetest = false
): ActiveGrammarQuestion {
  const balanced = shuffleOptionsBalanced(
    item.options,
    item.answerIndex,
    `grammar:${item.moduleId}:${item.ruleId}`
  );
  return {
    id: item.id,
    moduleId: item.moduleId,
    prompt: item.prompt,
    options: balanced.options,
    answerIndex: balanced.answerIndex,
    originalOptionOrder: balanced.originalOptionOrder,
    variantSeed: 0,
    ruleHint: item.tacticalTip || item.ruleLabel,
    explanation: item.explanation,
    difficulty: item.difficulty,
    ruleId: item.ruleId,
    ruleLabel: item.ruleLabel,
    lexicalKey: item.lexicalKey,
    formatMode: item.formatMode,
    fingerprint: item.fingerprint,
    isParametric: true,
    isIsomorphicRetest,
  };
}

const BAND_TABS: Array<{ id: BandFilter; label: string; starlightLabel: string; count: number }> = [
  { id: 'ALL', label: '全部', starlightLabel: '全部', count: 20 },
  { id: 'foundation_g7a', label: '七上筑基', starlightLabel: '七上基础', count: 6 },
  { id: 'g7b', label: '七下进阶', starlightLabel: '七下进阶', count: 6 },
  { id: 'g8a', label: '八上主线', starlightLabel: '八上主线', count: 8 },
];

const BAND_SHORT_LABEL: Record<GrammarStageBand, string> = {
  foundation_g7a: '七上筑基',
  g7b: '七下进阶',
  g8a: '八上主线',
};

function resolveSectorFromModule(mod: GrammarModuleSpec): SectorId {
  if (mod.band !== 'g8a') return 'G7';
  const unitIdx = Math.max(1, Math.min(8, mod.order - 12));
  return `U${unitIdx}` as SectorId;
}

function buildFilledSentence(prompt: string, answerText: string): string {
  if (/_{2,}/.test(prompt)) {
    return prompt.replace(/_{2,}/, answerText);
  }
  return `${prompt} ${answerText}`.trim();
}

function renderHighlightedPrompt(
  prompt: string,
  filledText: string | null,
  isCorrect: boolean | null,
  isStarlight: boolean
) {
  const parts = prompt.split(/(_{2,})/);
  if (parts.length <= 1) {
    return <span>{prompt}</span>;
  }
  return (
    <>
      {parts.map((part, idx) => {
        if (/^_{2,}$/.test(part)) {
          const borderCol =
            isCorrect === true
              ? isStarlight
                ? '#0F9D8A'
                : '#2dd48a'
              : isCorrect === false
                ? isStarlight
                  ? '#C97A18'
                  : '#f59e0b'
                : isStarlight
                  ? '#C86382'
                  : '#E2B86B';
          const bgCol =
            isCorrect === true
              ? isStarlight
                ? 'rgba(15, 157, 138, 0.12)'
                : 'rgba(45, 212, 138, 0.14)'
              : isCorrect === false
                ? isStarlight
                  ? 'rgba(201, 122, 24, 0.14)'
                  : 'rgba(245, 158, 11, 0.16)'
                : isStarlight
                  ? 'rgba(200, 99, 130, 0.10)'
                  : 'rgba(226, 184, 107, 0.13)';
          return (
            <span
              key={`blank-${idx}`}
              style={{
                display: 'inline-block',
                minWidth: 68,
                padding: '1px 10px',
                margin: '0 4px',
                borderRadius: 6,
                borderBottom: `2px solid ${borderCol}`,
                background: bgCol,
                color: filledText ? borderCol : 'inherit',
                fontWeight: 800,
                textAlign: 'center',
              }}
            >
              {filledText || '____'}
            </span>
          );
        }
        return <span key={`txt-${idx}`}>{part}</span>;
      })}
    </>
  );
}

export function GrammarEngineLab({
  accountId,
  studyMode = 'daily',
  passThresholdPct = 80,
  variant = 'tactical',
  initialModuleId,
  speechRate = 0.92,
  gradeBand: gradeBandProp,
  onCompleteModule,
  onRecordAnswer,
  onBack,
}: GrammarEngineLabProps) {
  const isStarlight = variant === 'starlight';
  const isSprint = studyMode === 'sprint';

  const activeGradeBand = useMemo<GradeBand>(() => {
    if (gradeBandProp) return gradeBandProp;
    const cur = loadCurriculumSettings(accountId);
    return resolveGradeBand(cur.currentGrade);
  }, [accountId, gradeBandProp]);

  const [masteryRev, setMasteryRev] = useState(0);
  const masteryMap = useMemo<Record<string, GrammarModuleProgress>>(() => {
    void masteryRev;
    return loadGrammarMastery(accountId);
  }, [accountId, masteryRev]);
  const summary = useMemo<SprintGrammarSummary>(() => {
    void masteryRev;
    return getSprintGrammarSummary(accountId, passThresholdPct);
  }, [accountId, passThresholdPct, masteryRev]);
  const notebookCount = useMemo(() => {
    void masteryRev;
    return loadSentenceNotebook(accountId).length;
  }, [accountId, masteryRev]);

  const [bandFilter, setBandFilter] = useState<BandFilter>('ALL');
  const [practiceMode, setPracticeMode] = useState<WorkshopPracticeMode>('ladder');

  const initialMod = useMemo(
    () => (initialModuleId ? ALL_GRAMMAR_MODULES.find((m) => m.id === initialModuleId) || null : null),
    [initialModuleId]
  );

  const [stage, setStage] = useState<LabStage>(() => (initialMod ? 'formula' : 'hub'));
  const [activeModule, setActiveModule] = useState<GrammarModuleSpec | null>(() => initialMod);

  // Active 4-step workshop drill state (calm focus clock, zero stressful countdown!)
  const sessionNonceRef = useRef(1);
  const usedFingerprintsRef = useRef<Set<string>>(new Set());
  const baseDrillCountRef = useRef(8);
  const deferredRecheckSourcesRef = useRef<WorkshopDrillItem[]>([]);
  const [baseDrillCount, setBaseDrillCount] = useState(8);
  const [deferredRecheckCount, setDeferredRecheckCount] = useState(0);

  const [sessionItems, setSessionItems] = useState<WorkshopDrillItem[]>([]);
  const [qIdx, setQIdx] = useState(0);
  const [showQuickFormula, setShowQuickFormula] = useState(false);
  const [firstPassCorrect, setFirstPassCorrect] = useState(0);
  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const [focusElapsedSec, setFocusElapsedSec] = useState(0);
  const [sessionSavedSentences, setSessionSavedSentences] = useState(0);

  // Per-item interactive state (Choice / Sentence Build / 2-Step Surgery)
  const [pickedOpt, setPickedOpt] = useState<number | null>(null);
  const [selectedChunkIds, setSelectedChunkIds] = useState<string[]>([]);
  const [buildSubmitted, setBuildSubmitted] = useState<boolean>(false);
  const [buildPassed, setBuildPassed] = useState<boolean>(false);
  const [buildSavedFlag, setBuildSavedFlag] = useState<boolean>(false);

  const [surgeryBugFound, setSurgeryBugFound] = useState<boolean>(false);
  const [surgeryWrongTokenIdx, setSurgeryWrongTokenIdx] = useState<number | null>(null);
  const [surgeryMissedLocate, setSurgeryMissedLocate] = useState<boolean>(false);
  const [surgeryPickedFix, setSurgeryPickedFix] = useState<number | null>(null);
  const [surgerySavedFlag, setSurgerySavedFlag] = useState<boolean>(false);

  // v23 Anti-Memorization responseMs & 1-Tap Reasoning Probe state
  const questionShownAtRef = useRef<number>(0);
  const [reasoningProbe, setReasoningProbe] = useState<ReasoningProbeSpec | null>(null);
  const [reasoningPicked, setReasoningPicked] = useState<number | null>(null);
  const [reasoningFastFlag, setReasoningFastFlag] = useState<boolean>(false);
  const [reasoningReasonBanner, setReasoningReasonBanner] = useState<string>('');
  const [reasoningAwardedLevel, setReasoningAwardedLevel] = useState<TrueMasteryLevel | null>(null);
  const [reasoningAppendedTwin, setReasoningAppendedTwin] = useState<boolean>(false);

  // End-of-drill isomorphic recheck queue
  const [recheckQueue, setRecheckQueue] = useState<WorkshopDrillItem[]>([]);
  const [recheckIdx, setRecheckIdx] = useState(0);
  const [recheckSolvedCount, setRecheckSolvedCount] = useState(0);

  // Summary result
  const [attemptResult, setAttemptResult] = useState<GrammarAttemptResult | null>(null);

  useEffect(() => {
    return () => stopSpeech();
  }, []);

  const resetItemInputs = useCallback(() => {
    setPickedOpt(null);
    setSelectedChunkIds([]);
    setBuildSubmitted(false);
    setBuildPassed(false);
    setBuildSavedFlag(false);
    setSurgeryBugFound(false);
    setSurgeryWrongTokenIdx(null);
    setSurgeryMissedLocate(false);
    setSurgeryPickedFix(null);
    setSurgerySavedFlag(false);
    setShowQuickFormula(false);
    setReasoningProbe(null);
    setReasoningPicked(null);
    setReasoningFastFlag(false);
    setReasoningReasonBanner('');
    setReasoningAwardedLevel(null);
    setReasoningAppendedTwin(false);
    questionShownAtRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
  }, []);

  const filteredModules = useMemo(() => {
    if (bandFilter === 'ALL') return ALL_GRAMMAR_MODULES;
    return ALL_GRAMMAR_MODULES.filter((m) => m.band === bandFilter);
  }, [bandFilter]);

  useEffect(() => {
    if (typeof window !== 'undefined') window.scrollTo(0, 0);
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.scrollTop = 0;
    }
  }, [stage]);

  const openModuleFormula = useCallback(
    (mod: GrammarModuleSpec, modeOverride?: WorkshopPracticeMode) => {
      SFX.click();
      stopSpeech();
      if (modeOverride) setPracticeMode(modeOverride);
      setActiveModule(mod);
      setStage('formula');
      setSessionItems([]);
      setQIdx(0);
      resetItemInputs();
      setFirstPassCorrect(0);
      setWrongIds([]);
      setFocusElapsedSec(0);
      setSessionSavedSentences(0);
      deferredRecheckSourcesRef.current = [];
      setDeferredRecheckCount(0);
      setRecheckQueue([]);
      setRecheckIdx(0);
      setRecheckSolvedCount(0);
      setAttemptResult(null);
    },
    [resetItemInputs]
  );

  const synthesizeFreshTwinForItem = useCallback(
    (mod: GrammarModuleSpec, src: WorkshopDrillItem, seedBump: number): WorkshopDrillItem => {
      const seed = (Date.now() ^ (sessionNonceRef.current * 6133) ^ (seedBump * 97)) >>> 0;
      if (src.kind === 'sentence_build') {
        const fresh = synthesizeSentenceBuildTask(mod.id, {
          excludeFingerprints: usedFingerprintsRef.current,
          gradeBand: activeGradeBand,
          seed,
        });
        usedFingerprintsRef.current.add(fresh.fingerprint);
        return {
          kind: 'sentence_build',
          id: `${fresh.id}-rt-${seedBump}`,
          stepTag: '同源拼句复检',
          data: fresh,
          isIsomorphicRetest: true,
        };
      }
      if (src.kind === 'sentence_surgery') {
        const fresh = synthesizeSentenceSurgeryTask(mod.id, {
          excludeFingerprints: usedFingerprintsRef.current,
          gradeBand: activeGradeBand,
          seed,
        });
        usedFingerprintsRef.current.add(fresh.fingerprint);
        return {
          kind: 'sentence_surgery',
          id: `${fresh.id}-rt-${seedBump}`,
          stepTag: '同源手术复检',
          data: fresh,
          isIsomorphicRetest: true,
        };
      }
      const twin = synthesizeIsomorphicGrammarTwin(
        {
          moduleId: mod.id,
          ruleId: src.question.ruleId,
          lexicalKey: src.question.lexicalKey,
          formatMode: src.question.formatMode,
          answerIndex: src.question.answerIndex,
        },
        usedFingerprintsRef.current
      );
      usedFingerprintsRef.current.add(twin.fingerprint);
      const adapted = adaptParametricToActiveQuestion(twin, true);
      return {
        kind: 'choice',
        id: adapted.id,
        stepTag: '同源变式复检',
        question: adapted,
        isIsomorphicRetest: true,
      };
    },
    [activeGradeBand]
  );

  const startModuleDrill = useCallback(
    (modeOverride?: WorkshopPracticeMode) => {
      if (!activeModule) return;
      const mode = modeOverride ?? practiceMode;
      if (modeOverride) setPracticeMode(modeOverride);
      SFX.click();
      stopSpeech();
      sessionNonceRef.current += 1;
      deferredRecheckSourcesRef.current = [];

      const scope = `grammar:${activeModule.id}`;
      const seenIds = new Set(loadSeenQuestionIds(accountId, scope));
      const fpSet = new Set<string>(seenIds);
      const baseSeed = (Date.now() ^ (sessionNonceRef.current * 4999)) >>> 0;
      const builtItems: WorkshopDrillItem[] = [];
      let dynamicCount = 0;

      if (mode === 'build_only') {
        for (let i = 0; i < 6; i += 1) {
          const item = synthesizeSentenceBuildTask(activeModule.id, {
            excludeFingerprints: fpSet,
            gradeBand: activeGradeBand,
            seed: baseSeed + i * 317,
          });
          fpSet.add(item.fingerprint);
          dynamicCount += 1;
          builtItems.push({
            kind: 'sentence_build',
            id: `${item.id}-${i}`,
            stepTag: '专项 · 词块拼句',
            data: item,
          });
        }
      } else if (mode === 'surgery_only') {
        for (let i = 0; i < 6; i += 1) {
          const item = synthesizeSentenceSurgeryTask(activeModule.id, {
            excludeFingerprints: fpSet,
            gradeBand: activeGradeBand,
            seed: baseSeed + i * 353,
          });
          fpSet.add(item.fingerprint);
          dynamicCount += 1;
          builtItems.push({
            kind: 'sentence_surgery',
            id: `${item.id}-${i}`,
            stepTag: '专项 · 病句手术',
            data: item,
          });
        }
      } else {
        // 4-Step Full Ladder (8 items: 3 signal recognition + 2 sentence build + 2 sentence surgery + 1 transfer check)
        const expandedPool = getExpandedGrammarPoolForModule(activeModule.id, activeModule.questions);
        const unseenCuratedCount = expandedPool.filter((q) => !seenIds.has(q.id)).length;
        const curatedCount = Math.min(1, unseenCuratedCount);
        const paramRecCount = 3 - curatedCount;

        const curatedDrawn: ActiveGrammarQuestion[] =
          curatedCount > 0
            ? selectAntiMemorizeSession(accountId, scope, expandedPool, curatedCount, {
                allowSurfaceVariation: true,
                sessionNonce: sessionNonceRef.current,
              }).map((q) => {
                const balanced = shuffleOptionsBalanced(q.options, q.answerIndex, `${scope}:${q.id}`);
                return {
                  ...q,
                  options: balanced.options,
                  answerIndex: balanced.answerIndex,
                  originalOptionOrder: balanced.originalOptionOrder,
                  formatMode: 'fill_blank' as GrammarFormatMode,
                  fingerprint: q.id,
                };
              })
            : [];

        const paramRecBatch = synthesizeParametricGrammarBatch(activeModule.id, paramRecCount, {
          excludeFingerprints: fpSet,
          preferFormat: 'mini_dialogue',
          seed: baseSeed + 17,
        }).map((item) => {
          fpSet.add(item.fingerprint);
          return adaptParametricToActiveQuestion(item, false);
        });
        dynamicCount += paramRecBatch.length;

        const step1Choices = [...paramRecBatch, ...curatedDrawn].slice(0, 3);
        for (const q of step1Choices) {
          fpSet.add(q.fingerprint || q.id);
          builtItems.push({
            kind: 'choice',
            id: q.id,
            stepTag: '一 · 信号辨析',
            question: q,
          });
        }

        // Items 4-5: Dynamic Chunk Sentence Build (+ 1 trap chunk)
        for (let b = 0; b < 2; b += 1) {
          const buildItem = synthesizeSentenceBuildTask(activeModule.id, {
            excludeFingerprints: fpSet,
            gradeBand: activeGradeBand,
            seed: baseSeed + 101 + b * 233,
          });
          fpSet.add(buildItem.fingerprint);
          dynamicCount += 1;
          builtItems.push({
            kind: 'sentence_build',
            id: `${buildItem.id}-${b}`,
            stepTag: '二 · 词块拼句',
            data: buildItem,
          });
        }

        // Items 6-7: Interactive 2-Step Sentence Surgery
        for (let s = 0; s < 2; s += 1) {
          const surgItem = synthesizeSentenceSurgeryTask(activeModule.id, {
            excludeFingerprints: fpSet,
            gradeBand: activeGradeBand,
            seed: baseSeed + 409 + s * 271,
          });
          fpSet.add(surgItem.fingerprint);
          dynamicCount += 1;
          builtItems.push({
            kind: 'sentence_surgery',
            id: `${surgItem.id}-${s}`,
            stepTag: '三 · 病句手术',
            data: surgItem,
          });
        }

        // Item 8: Final Transfer Check (polarity_flip / error_spot)
        const transferBatch = synthesizeParametricGrammarBatch(activeModule.id, 1, {
          excludeFingerprints: fpSet,
          preferFormat: sessionNonceRef.current % 2 === 0 ? 'error_spot' : 'polarity_flip',
          seed: baseSeed + 887,
        });
        if (transferBatch[0]) {
          fpSet.add(transferBatch[0].fingerprint);
          dynamicCount += 1;
          const adapted = adaptParametricToActiveQuestion(transferBatch[0], false);
          builtItems.push({
            kind: 'choice',
            id: adapted.id,
            stepTag: '四 · 换壳终检',
            question: adapted,
          });
        }
      }

      baseDrillCountRef.current = builtItems.length;
      setBaseDrillCount(builtItems.length);
      setDeferredRecheckCount(0);
      usedFingerprintsRef.current = fpSet;
      if (dynamicCount > 0) {
        recordDynamicMutationServed(accountId, dynamicCount);
      }

      setSessionItems(builtItems);
      setStage('drill');
      setQIdx(0);
      resetItemInputs();
      setFirstPassCorrect(0);
      setWrongIds([]);
      setFocusElapsedSec(0);
      setSessionSavedSentences(0);
      setRecheckQueue([]);
      setRecheckIdx(0);
      setRecheckSolvedCount(0);
      setAttemptResult(null);
    },
    [accountId, activeGradeBand, activeModule, practiceMode, resetItemInputs]
  );

  const finalizeModuleAttempt = useCallback(
    (
      mod: GrammarModuleSpec,
      correctCount: number,
      missedIds: string[],
      seenPool: WorkshopDrillItem[]
    ) => {
      const baseTotal = baseDrillCountRef.current || mod.questions.length;
      if (seenPool.length > 0) {
        markQuestionsSeen(
          accountId,
          `grammar:${mod.id}`,
          seenPool.map((it) =>
            it.kind === 'choice'
              ? it.question.fingerprint || it.question.id
              : it.data.fingerprint || it.id
          )
        );
      }
      const res = recordGrammarModuleAttempt(
        accountId,
        mod.id,
        Math.min(correctCount, baseTotal),
        baseTotal,
        missedIds,
        passThresholdPct
      );
      setAttemptResult(res);
      setMasteryRev((r) => r + 1);
      setStage('summary');
      if (res.passed) {
        SFX.extractSuccess();
      } else {
        SFX.hit(2);
      }
      onCompleteModule?.(res, mod);
    },
    [accountId, onCompleteModule, passThresholdPct]
  );

  const activeItem: WorkshopDrillItem | null =
    stage === 'drill'
      ? sessionItems[qIdx] || null
      : stage === 'recheck'
        ? recheckQueue[recheckIdx] || null
        : null;

  // Calm upward focus timer during practice (ZERO stressful countdown or forced timeout!)
  useEffect(() => {
    if (stage !== 'drill' || !activeModule) return;
    const timerId = window.setInterval(() => {
      setFocusElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timerId);
  }, [activeModule, stage]);

  const scheduleIsomorphicRetest = useCallback(
    (mod: GrammarModuleSpec, src: WorkshopDrillItem) => {
      if (stage === 'recheck') return;
      const twinItem = synthesizeFreshTwinForItem(mod, src, sessionItems.length + 1);
      recordDynamicMutationServed(accountId, 1);
      if (!src.isIsomorphicRetest && qIdx + 2 < sessionItems.length) {
        const insertAt = Math.min(sessionItems.length, qIdx + 3);
        setSessionItems((prev) => {
          const next = [...prev];
          next.splice(insertAt, 0, twinItem);
          return next;
        });
      } else {
        const nextDeferred = [...deferredRecheckSourcesRef.current, src];
        deferredRecheckSourcesRef.current = nextDeferred;
        setDeferredRecheckCount(nextDeferred.length);
      }
    },
    [accountId, qIdx, sessionItems.length, stage, synthesizeFreshTwinForItem]
  );

  // ---------- HANDLER 1: CHOICE ITEM (Items 1-3 Signal Discrimination + Item 8 Transfer + v23 Reasoning Probe) ----------
  const handleSelectChoiceOption = useCallback(
    (optIdx: number) => {
      if (!activeModule || !activeItem || activeItem.kind !== 'choice' || pickedOpt !== null) return;
      const q = activeItem.question;
      setPickedOpt(optIdx);
      const isCorrect = optIdx === q.answerIndex;
      const correctText = q.options[q.answerIndex];
      const filledSentence = buildFilledSentence(q.prompt, correctText);
      const isRecheck = stage === 'recheck';
      const ruleId = q.ruleId || `${activeModule.id}:${q.id}`;
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const responseMs =
        questionShownAtRef.current > 0
          ? Math.max(120, Math.round(now - questionShownAtRef.current))
          : 2600;

      recordGrammarRecognitionAttempt(accountId, {
        moduleId: activeModule.id,
        ruleId,
        correct: isCorrect,
      });

      const verdict = evaluateAnswerAuthenticity({
        accountId,
        conceptKey: ruleId,
        conceptLabel: `${activeModule.title} · ${q.ruleHint}`,
        promptLength: q.prompt.length,
        responseMs,
        chosenIndex: optIdx,
        isCorrect,
        modality: activeItem.isIsomorphicRetest ? 'isomorphic_twin' : 'grammar_choice',
      });

      const shouldTriggerProbe =
        isCorrect &&
        (verdict.requireReasoningProbe ||
          (!isRecheck && qIdx === 0) ||
          activeItem.stepTag.includes('换壳终检'));

      if (isCorrect) {
        SFX.hit(Math.min(5, firstPassCorrect + 2));
        if (isRecheck) {
          setRecheckSolvedCount((c) => c + 1);
        } else if (!activeItem.isIsomorphicRetest) {
          setFirstPassCorrect((c) => c + 1);
        }
        recordConceptTransferPass(accountId, {
          conceptId: ruleId,
          conceptType: 'grammar',
          modalityOrFormat: q.formatMode || 'fill_blank',
          fingerprint: q.fingerprint || q.id,
          isIsomorphicRetest: isRecheck || Boolean(activeItem.isIsomorphicRetest),
        });
        if (shouldTriggerProbe) {
          const probe = buildReasoningProbe({
            conceptKey: ruleId,
            conceptLabel: activeModule.title,
            ruleHint: `${q.ruleHint} ${activeModule.formula}`,
            correctAnswer: correctText,
            category: 'grammar',
            seed: Date.now() + qIdx * 37,
          });
          setReasoningProbe(probe);
          setReasoningPicked(null);
          setReasoningFastFlag(verdict.flag === 'fast_guess');
          setReasoningReasonBanner(
            verdict.flag === 'fast_guess'
              ? verdict.reasonText || '作答极快！1 键原理速证确认你是真懂而非蒙中：'
              : '1 键「真懂原理速证」· 点选正确判断依据即刻晋升真懂等级：'
          );
          setReasoningAwardedLevel(null);
          setReasoningAppendedTwin(false);
        } else {
          const ev = recordTrueMasteryEvidence(accountId, {
            conceptKey: ruleId,
            conceptLabel: activeModule.title,
            modality: activeItem.isIsomorphicRetest ? 'isomorphic_twin' : 'grammar_choice',
            isCorrect: true,
            responseMs,
            isIsomorphicTwin: Boolean(activeItem.isIsomorphicRetest),
            fastGuessFlag: verdict.flag === 'fast_guess',
          });
          setReasoningAwardedLevel(ev.level);
        }
        speakEnglish(filledSentence, speechRate);
      } else {
        SFX.ricochet();
        recordTrueMasteryEvidence(accountId, {
          conceptKey: ruleId,
          conceptLabel: activeModule.title,
          modality: activeItem.isIsomorphicRetest ? 'isomorphic_twin' : 'grammar_choice',
          isCorrect: false,
          responseMs,
          fastGuessFlag: verdict.flag === 'fast_guess',
        });
        if (!isRecheck && !activeItem.isIsomorphicRetest) {
          setWrongIds((prev) => (prev.includes(activeItem.id) ? prev : [...prev, activeItem.id]));
        }
        if (!isRecheck) {
          scheduleIsomorphicRetest(activeModule, activeItem);
        }
        speakEnglish(filledSentence, Math.min(0.76, speechRate));
      }

      if (!isRecheck) {
        onRecordAnswer?.({
          dimension: 'grammar',
          correct: isCorrect,
          coinsBonus: isCorrect ? 120 : 0,
          wrongBounty: isCorrect
            ? undefined
            : {
                sourceType: 'grammar',
                sector: resolveSectorFromModule(activeModule),
                prompt: `${activeModule.title}：${q.prompt}`,
                correctAnswer: correctText,
                userAnswer: q.options[optIdx],
                ruleOrTip: `${q.ruleHint}（${activeModule.formula}）`,
                options: [...q.options],
                rewardCoins: 1200,
                moduleId: activeModule.id,
                ruleId: q.ruleId,
                lexicalKey: q.lexicalKey,
                formatMode: q.formatMode,
              },
        });
      }
    },
    [
      accountId,
      activeItem,
      activeModule,
      firstPassCorrect,
      onRecordAnswer,
      pickedOpt,
      qIdx,
      scheduleIsomorphicRetest,
      speechRate,
      stage,
    ]
  );

  const handleSelectReasoningProbeOption = useCallback(
    (probeOptIdx: number) => {
      if (!activeModule || !activeItem || activeItem.kind !== 'choice' || !reasoningProbe || reasoningPicked !== null) {
        return;
      }
      const q = activeItem.question;
      const ruleId = q.ruleId || `${activeModule.id}:${q.id}`;
      const passed = probeOptIdx === reasoningProbe.correctIndex;
      setReasoningPicked(probeOptIdx);

      const ev = recordTrueMasteryEvidence(accountId, {
        conceptKey: ruleId,
        conceptLabel: activeModule.title,
        modality: activeItem.isIsomorphicRetest ? 'isomorphic_twin' : 'grammar_choice',
        isCorrect: true,
        reasoningPassed: passed,
        isIsomorphicTwin: Boolean(activeItem.isIsomorphicRetest),
        fastGuessFlag: reasoningFastFlag,
      });
      setReasoningAwardedLevel(ev.level);

      if (passed) {
        SFX.hit(5);
      } else {
        SFX.ricochet();
        // Reasoning probe failed -> dynamically synthesize a fresh unseen parametric mutated twin!
        const altFormat: GrammarFormatMode =
          q.formatMode === 'mini_dialogue' ? 'polarity_flip' : 'mini_dialogue';
        const freshBatch = synthesizeParametricGrammarBatch(activeModule.id, 1, {
          excludeFingerprints: usedFingerprintsRef.current,
          preferFormat: altFormat,
          seed: (Date.now() ^ (sessionNonceRef.current * 7919)) >>> 0,
        });
        if (freshBatch[0]) {
          usedFingerprintsRef.current.add(freshBatch[0].fingerprint);
          recordDynamicMutationServed(accountId, 1);
          const adapted = adaptParametricToActiveQuestion(freshBatch[0], true);
          const twinItem: WorkshopDrillItem = {
            kind: 'choice',
            id: `${adapted.id}-probe-twin`,
            stepTag: '换壳实证复检',
            question: adapted,
            isIsomorphicRetest: true,
          };
          if (stage === 'drill') {
            const insertAt = Math.min(sessionItems.length, qIdx + 2);
            setSessionItems((prev) => {
              const next = [...prev];
              next.splice(insertAt, 0, twinItem);
              return next;
            });
          } else {
            setRecheckQueue((prev) => [...prev, twinItem]);
          }
          setReasoningAppendedTwin(true);
        }
      }
    },
    [
      accountId,
      activeItem,
      activeModule,
      qIdx,
      reasoningFastFlag,
      reasoningPicked,
      reasoningProbe,
      sessionItems.length,
      stage,
    ]
  );

  // ---------- HANDLER 2: ZERO-TYPING SENTENCE BUILD (+ 1 TRAP CHUNK) ----------
  const handleToggleBuildChunk = useCallback(
    (chunkId: string) => {
      if (!activeItem || activeItem.kind !== 'sentence_build' || buildSubmitted) return;
      SFX.click();
      setSelectedChunkIds((prev) => {
        if (prev.includes(chunkId)) {
          return prev.filter((id) => id !== chunkId);
        }
        if (prev.length >= activeItem.data.correctChunks.length) {
          return prev;
        }
        return [...prev, chunkId];
      });
    },
    [activeItem, buildSubmitted]
  );

  const handleSubmitSentenceBuild = useCallback(() => {
    if (!activeModule || !activeItem || activeItem.kind !== 'sentence_build' || buildSubmitted) return;
    const data = activeItem.data;
    if (selectedChunkIds.length < data.correctChunks.length) return;

    const poolMap = new Map(data.shuffledPool.map((c) => [c.id, c]));
    const selectedChunks = selectedChunkIds
      .map((id) => poolMap.get(id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
    const pickedTrap = selectedChunks.some((c) => c.isTrap);
    const exactMatch =
      !pickedTrap &&
      selectedChunks.length === data.correctChunks.length &&
      selectedChunks.every(
        (c, idx) => c.text.trim().toLowerCase() === data.correctChunks[idx].trim().toLowerCase()
      );

    setBuildSubmitted(true);
    setBuildPassed(exactMatch);
    const isRecheck = stage === 'recheck';

    recordGrammarProductionAttempt(accountId, {
      moduleId: activeModule.id,
      ruleId: data.ruleId,
      taskType: 'sentence_build',
      correct: exactMatch,
    });
    recordTrueMasteryEvidence(accountId, {
      conceptKey: data.ruleId || `${activeModule.id}:${data.id}`,
      conceptLabel: `${activeModule.title} · ${data.ruleLabel}`,
      modality: 'tap_build',
      isCorrect: exactMatch,
      isIsomorphicTwin: Boolean(activeItem.isIsomorphicRetest),
    });

    if (exactMatch) {
      SFX.hit(5);
      if (isRecheck) {
        setRecheckSolvedCount((c) => c + 1);
      } else if (!activeItem.isIsomorphicRetest) {
        setFirstPassCorrect((c) => c + 1);
      }
      saveMasteredSentenceToNotebook(accountId, {
        en: data.targetSentence,
        zh: data.zhCue,
        ruleLabel: data.ruleLabel,
        moduleId: activeModule.id,
        chunkedSlash: data.chunkedSlashSentence,
      });
      setBuildSavedFlag(true);
      setSessionSavedSentences((n) => n + 1);
      setMasteryRev((r) => r + 1);
      speakEnglish(data.targetSentence, speechRate);
    } else {
      SFX.ricochet();
      if (!isRecheck && !activeItem.isIsomorphicRetest) {
        setWrongIds((prev) => (prev.includes(activeItem.id) ? prev : [...prev, activeItem.id]));
      }
      if (!isRecheck) {
        scheduleIsomorphicRetest(activeModule, activeItem);
      }
      speakEnglish(data.targetSentence, Math.min(0.75, speechRate));
    }

    if (!isRecheck) {
      onRecordAnswer?.({
        dimension: 'grammar',
        correct: exactMatch,
        coinsBonus: exactMatch ? 180 : 0,
      });
    }
  }, [
    accountId,
    activeItem,
    activeModule,
    buildSubmitted,
    onRecordAnswer,
    scheduleIsomorphicRetest,
    selectedChunkIds,
    speechRate,
    stage,
  ]);

  // ---------- HANDLER 3: 2-STEP INTERACTIVE SENTENCE SURGERY ----------
  const handleTapSurgeryToken = useCallback(
    (tokenIndex: number) => {
      if (!activeItem || activeItem.kind !== 'sentence_surgery' || surgeryBugFound) return;
      const tok = activeItem.data.tokens[tokenIndex];
      if (!tok) return;
      if (tok.isBug) {
        SFX.hit(3);
        setSurgeryBugFound(true);
        setSurgeryWrongTokenIdx(null);
      } else {
        SFX.ricochet();
        setSurgeryWrongTokenIdx(tokenIndex);
        setSurgeryMissedLocate(true);
      }
    },
    [activeItem, surgeryBugFound]
  );

  const handlePickSurgeryFix = useCallback(
    (fixIdx: number) => {
      if (
        !activeModule ||
        !activeItem ||
        activeItem.kind !== 'sentence_surgery' ||
        !surgeryBugFound ||
        surgeryPickedFix !== null
      ) {
        return;
      }
      const data = activeItem.data;
      setSurgeryPickedFix(fixIdx);
      const fixCorrect = fixIdx === data.correctFixIndex;
      const fullCleanPass = fixCorrect && !surgeryMissedLocate;
      const isRecheck = stage === 'recheck';

      recordGrammarProductionAttempt(accountId, {
        moduleId: activeModule.id,
        ruleId: data.ruleId,
        taskType: 'sentence_surgery',
        correct: fixCorrect,
      });
      recordTrueMasteryEvidence(accountId, {
        conceptKey: data.ruleId || `${activeModule.id}:${data.id}`,
        conceptLabel: `${activeModule.title} · ${data.ruleLabel}`,
        modality: 'sentence_surgery',
        isCorrect: fixCorrect,
        isIsomorphicTwin: Boolean(activeItem.isIsomorphicRetest),
      });

      if (fixCorrect) {
        SFX.hit(5);
        if (isRecheck) {
          setRecheckSolvedCount((c) => c + 1);
        } else if (!activeItem.isIsomorphicRetest && fullCleanPass) {
          setFirstPassCorrect((c) => c + 1);
        } else if (!isRecheck && !activeItem.isIsomorphicRetest) {
          // Located wrong token first, still reward half/pass learning credit if fix is right
          setFirstPassCorrect((c) => c + 1);
        }
        saveMasteredSentenceToNotebook(accountId, {
          en: data.fixedSentence,
          zh: data.zhCue,
          ruleLabel: data.ruleLabel,
          moduleId: activeModule.id,
          chunkedSlash: data.chunkedSlashSentence,
        });
        setSurgerySavedFlag(true);
        setSessionSavedSentences((n) => n + 1);
        setMasteryRev((r) => r + 1);
        speakEnglish(data.fixedSentence, speechRate);
      } else {
        SFX.ricochet();
        if (!isRecheck && !activeItem.isIsomorphicRetest) {
          setWrongIds((prev) => (prev.includes(activeItem.id) ? prev : [...prev, activeItem.id]));
        }
        if (!isRecheck) {
          scheduleIsomorphicRetest(activeModule, activeItem);
        }
        speakEnglish(data.fixedSentence, Math.min(0.75, speechRate));
      }

      if (!isRecheck) {
        onRecordAnswer?.({
          dimension: 'grammar',
          correct: fixCorrect,
          coinsBonus: fixCorrect ? 180 : 0,
        });
      }
    },
    [
      accountId,
      activeItem,
      activeModule,
      onRecordAnswer,
      scheduleIsomorphicRetest,
      speechRate,
      stage,
      surgeryBugFound,
      surgeryMissedLocate,
      surgeryPickedFix,
    ]
  );

  const isCurrentItemSettled = useMemo(() => {
    if (!activeItem) return false;
    if (activeItem.kind === 'choice') {
      if (pickedOpt === null) return false;
      if (reasoningProbe && reasoningPicked === null) return false;
      return true;
    }
    if (activeItem.kind === 'sentence_build') return buildSubmitted;
    return surgeryPickedFix !== null;
  }, [activeItem, buildSubmitted, pickedOpt, reasoningPicked, reasoningProbe, surgeryPickedFix]);

  const isCurrentItemPassed = useMemo(() => {
    if (!activeItem || !isCurrentItemSettled) return false;
    if (activeItem.kind === 'choice') return pickedOpt === activeItem.question.answerIndex;
    if (activeItem.kind === 'sentence_build') return buildPassed;
    return surgeryPickedFix === activeItem.data.correctFixIndex;
  }, [activeItem, buildPassed, isCurrentItemSettled, pickedOpt, surgeryPickedFix]);

  const handleAdvanceActiveItem = useCallback(() => {
    if (!activeModule || !activeItem || !isCurrentItemSettled) return;
    SFX.click();
    stopSpeech();

    if (stage === 'recheck') {
      if (!isCurrentItemPassed) {
        const fresh = synthesizeFreshTwinForItem(activeModule, activeItem, recheckQueue.length + 11);
        recordDynamicMutationServed(accountId, 1);
        setRecheckQueue((prev) => [...prev, fresh]);
        setRecheckIdx((i) => i + 1);
        resetItemInputs();
        return;
      }
      if (recheckIdx + 1 < recheckQueue.length) {
        setRecheckIdx((i) => i + 1);
        resetItemInputs();
        return;
      }
      finalizeModuleAttempt(activeModule, firstPassCorrect, wrongIds, sessionItems);
      return;
    }

    if (qIdx + 1 < sessionItems.length) {
      setQIdx((i) => i + 1);
      resetItemInputs();
      return;
    }

    if (deferredRecheckSourcesRef.current.length > 0) {
      const twins = deferredRecheckSourcesRef.current.map((src, idx) =>
        synthesizeFreshTwinForItem(activeModule, src, idx + 31)
      );
      recordDynamicMutationServed(accountId, twins.length);
      deferredRecheckSourcesRef.current = [];
      setDeferredRecheckCount(0);
      setRecheckQueue(twins);
      setRecheckIdx(0);
      setRecheckSolvedCount(0);
      resetItemInputs();
      setStage('recheck');
      return;
    }

    finalizeModuleAttempt(activeModule, firstPassCorrect, wrongIds, sessionItems);
  }, [
    accountId,
    activeItem,
    activeModule,
    finalizeModuleAttempt,
    firstPassCorrect,
    isCurrentItemPassed,
    isCurrentItemSettled,
    qIdx,
    recheckIdx,
    recheckQueue.length,
    resetItemInputs,
    sessionItems,
    stage,
    synthesizeFreshTwinForItem,
    wrongIds,
  ]);

  // Desktop keyboard shortcuts (1-4 for choices, Enter/Space to advance after settlement)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if ((stage !== 'drill' && stage !== 'recheck') || !activeItem) return;

      if (activeItem.kind === 'choice' && pickedOpt === null && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        handleSelectChoiceOption(Number(e.key) - 1);
      } else if (
        activeItem.kind === 'sentence_surgery' &&
        surgeryBugFound &&
        surgeryPickedFix === null &&
        ['1', '2', '3'].includes(e.key)
      ) {
        e.preventDefault();
        handlePickSurgeryFix(Number(e.key) - 1);
      } else if (isCurrentItemSettled && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault();
        handleAdvanceActiveItem();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeItem,
    handleAdvanceActiveItem,
    handlePickSurgeryFix,
    handleSelectChoiceOption,
    isCurrentItemSettled,
    pickedOpt,
    stage,
    surgeryBugFound,
    surgeryPickedFix,
  ]);

  // Scoped theme palette (Tactical Matte Carbon Gold vs Starlight Warm Champagne Ivory Silk)
  const theme = useMemo(
    () =>
      isStarlight
        ? {
            ink: 'var(--sl-text-primary, #2B1E34)',
            ink2: 'var(--sl-text-secondary, #6E5978)',
            muted: 'var(--sl-text-muted, #9883A3)',
            surface: 'var(--sl-bg-surface, #FFFDFB)',
            inset: 'var(--sl-bg-inset, #F3EAE4)',
            rim: 'var(--sl-border-hairline, rgba(186, 138, 152, 0.24))',
            accent: 'var(--sl-rose, #C86382)',
            accentGold: 'var(--sl-gold, #B68236)',
            accentSoft: 'rgba(200, 99, 130, 0.10)',
            accentRim: 'rgba(200, 99, 130, 0.36)',
            okColor: '#0F9D8A',
            okBg: 'rgba(15, 157, 138, 0.10)',
            warnColor: '#B45309',
            warnBg: '#FFFBEB',
            warnRim: 'rgba(201, 122, 24, 0.36)',
            trackBg: 'rgba(186, 138, 152, 0.20)',
            pillBg: 'rgba(43, 30, 52, 0.05)',
          }
        : {
            ink: '#F2F6FC',
            ink2: '#B4C3D8',
            muted: '#8295AE',
            surface: 'linear-gradient(180deg, #172133 0%, #111927 100%)',
            inset: 'rgba(7, 11, 19, 0.56)',
            rim: 'rgba(196, 214, 240, 0.095)',
            accent: '#EAB44D',
            accentGold: '#F7D88B',
            accentSoft: 'rgba(234, 180, 77, 0.12)',
            accentRim: 'rgba(234, 180, 77, 0.28)',
            okColor: '#34D399',
            okBg: 'rgba(52, 211, 153, 0.13)',
            warnColor: '#FDBA74',
            warnBg: 'rgba(245, 158, 75, 0.13)',
            warnRim: 'rgba(245, 158, 75, 0.30)',
            trackBg: 'rgba(196, 214, 240, 0.09)',
            pillBg: 'rgba(196, 214, 240, 0.055)',
          },
    [isStarlight]
  );

  const nextMod = summary.nextRecommendedModule;

  // ==================== VIEW 1: 20-STAGE GRAMMAR HUB ====================
  if (stage === 'hub' || !activeModule) {
    return (
      <div
        id="grammar-engine-lab"
        className={`grammar-lab-shell grammar-engine-lab ${isStarlight ? 'is-starlight' : 'is-tactical'}`}
        style={{ display: 'flex', flexDirection: 'column', gap: 16, width: '100%', maxWidth: '100%', minWidth: 0, boxSizing: 'border-box' }}
      >
        {/* Top Sprint Progress Banner (#grammar-sprint-banner) */}
        <section
          id="grammar-sprint-banner"
          className="grammar-sprint-banner"
          style={{
            padding: '18px 18px 16px',
            borderRadius: 14,
            background: theme.surface,
            border: `1px solid ${theme.rim}`,
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            width: '100%',
            maxWidth: '100%',
            minWidth: 0,
            boxSizing: 'border-box',
          }}
        >
          <div
            className="grammar-sprint-head"
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12,
              width: '100%',
              maxWidth: '100%',
              minWidth: 0,
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0, flex: '1 1 240px', maxWidth: '100%' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                {onBack && (
                  <button
                    id="btn-grammar-lab-back"
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ minHeight: 34, padding: '4px 10px' }}
                    onClick={() => {
                      SFX.click();
                      stopSpeech();
                      onBack();
                    }}
                  >
                    ← 返回
                  </button>
                )}
                <span
                  className="tag"
                  style={{
                    background: theme.accentSoft,
                    border: `1px solid ${theme.accentRim}`,
                    color: theme.accentGold,
                  }}
                >
                  {isSprint ? <IconFlame size={12} /> : <IconBook size={12} />}
                  <span>
                    {isSprint
                      ? isStarlight
                        ? '星途冲刺全通必达 · 20 阶句法工坊'
                        : '突击全通必达 · 20 阶语法构装'
                      : isStarlight
                        ? '星穹句法工坊 · 20 阶系统进阶'
                        : '语法构装中心 · 20 阶渐进特训'}
                  </span>
                </span>
                <span
                  id="grammar-grade-band-badge"
                  className="tag"
                  style={{
                    background: isStarlight ? theme.pillBg : 'rgba(92, 164, 246, 0.13)',
                    border: isStarlight ? `1px solid ${theme.accentRim}` : '1px solid rgba(92, 164, 246, 0.24)',
                    color: isStarlight ? theme.accentGold : '#93C5FD',
                    fontWeight: 700,
                  }}
                >
                  {GRADE_BAND_LABELS[activeGradeBand]}
                </span>
                <span
                  className="tag"
                  style={{
                    fontFamily: 'var(--font-mono)',
                    background: theme.pillBg,
                    border: `1px solid ${theme.rim}`,
                    color: theme.ink2,
                  }}
                >
                  达标线 ≥ {passThresholdPct}%
                </span>
                <span
                  className="tag"
                  style={{
                    fontFamily: 'var(--font-mono)',
                    background: theme.okBg,
                    border: `1px solid ${theme.okColor}44`,
                    color: theme.okColor,
                  }}
                >
                  王牌句型本 {notebookCount} 句
                </span>
              </div>

              <h1
                style={{
                  fontSize: 22,
                  margin: 0,
                  color: theme.ink,
                  letterSpacing: '-0.01em',
                  display: 'flex',
                  alignItems: 'baseline',
                  gap: 10,
                  flexWrap: 'wrap',
                }}
              >
                <span>
                  {isStarlight ? '八上及之前句法全通：' : '八上及之前语法全通：'}
                  <strong style={{ fontFamily: 'var(--font-mono)', color: theme.accent }}>
                    {summary.clearedCount} / {summary.totalModules}
                  </strong>{' '}
                  阶
                </span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 14, color: theme.ink2, fontWeight: 700 }}>
                  {summary.percent}%
                </span>
              </h1>
            </div>

            {/* Sole Brushed Champagne-Gold Primary CTA */}
            <button
              id="btn-grammar-next-recommended"
              type="button"
              className="btn btn-primary grammar-sprint-cta"
              style={{
                minHeight: 46,
                padding: '10px 16px',
                maxWidth: '100%',
                minWidth: 0,
                boxSizing: 'border-box',
              }}
              onClick={() => openModuleFormula(nextMod || ALL_GRAMMAR_MODULES[0])}
            >
              {nextMod ? (
                <>
                  {isStarlight ? <IconStarlight size={15} /> : <IconCrosshair size={15} />}
                  <span style={{ minWidth: 0 }}>攻克下一阶：{nextMod.title}</span>
                  <IconChevronRight size={15} />
                </>
              ) : (
                <>
                  <IconCrown size={15} />
                  <span style={{ minWidth: 0 }}>20/20 全部打通 · 任选一阶巩固</span>
                </>
              )}
            </button>
          </div>

          {/* 3-Mode Workshop Sub-Bar (四步综合通关 | 专项词块拼句 | 专项病句手术) */}
          <div
            id="grammar-workshop-mode-bar"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 8,
              padding: '8px 10px',
              borderRadius: 10,
              background: theme.inset,
              border: `1px solid ${theme.rim}`,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              {PRACTICE_MODE_OPTIONS.map((opt) => {
                const active = practiceMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    id={`btn-grammar-mode-${opt.id}`}
                    type="button"
                    className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                    style={{
                      minHeight: 34,
                      padding: '4px 12px',
                      fontSize: 12.5,
                      fontWeight: active ? 700 : 500,
                    }}
                    onClick={() => {
                      SFX.click();
                      setPracticeMode(opt.id);
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <span style={{ fontSize: 12, color: theme.ink2 }}>
              {PRACTICE_MODE_OPTIONS.find((m) => m.id === practiceMode)?.desc}
            </span>
          </div>

          {/* Progress Track */}
          <div
            style={{
              height: 7,
              borderRadius: 999,
              background: theme.trackBg,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${Math.max(0, Math.min(100, summary.percent))}%`,
                height: '100%',
                borderRadius: 999,
                background: summary.isAllPre8aAnd8aComplete ? theme.okColor : theme.accent,
                transition: 'width 0.35s ease',
              }}
            />
          </div>

          {/* 3 Stage-Band Progress Badges */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(168px, 1fr))',
              gap: 10,
            }}
          >
            {summary.bands.map((b) => {
              const bandDone = b.cleared >= b.total && b.total > 0;
              const isSelected = bandFilter === b.band;
              return (
                <button
                  key={b.band}
                  id={`grammar-band-chip-${b.band}`}
                  type="button"
                  onClick={() => {
                    SFX.click();
                    setBandFilter(isSelected ? 'ALL' : b.band);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: isSelected ? theme.accentSoft : theme.inset,
                    border: `1px solid ${bandDone ? `${theme.okColor}55` : isSelected ? theme.accentRim : theme.rim}`,
                    color: theme.ink,
                    cursor: 'pointer',
                    textAlign: 'left',
                    minHeight: 44,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                    <span
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: 99,
                        flexShrink: 0,
                        background: bandDone ? theme.okColor : b.cleared > 0 ? theme.accent : theme.muted,
                      }}
                    />
                    <span style={{ fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {BAND_SHORT_LABEL[b.band]}
                    </span>
                  </div>
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 12.5,
                      fontWeight: 800,
                      color: bandDone ? theme.okColor : theme.ink2,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    {bandDone && <IconCheck size={12} color={theme.okColor} />}
                    {b.cleared}/{b.total}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Sprint Gate Motivation Note */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 8,
              padding: '9px 12px',
              borderRadius: 9,
              background: theme.inset,
              border: `1px solid ${theme.rim}`,
              fontSize: 12.4,
              color: theme.ink2,
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              {summary.isAllPre8aAnd8aComplete ? (
                <>
                  <IconTrophy size={14} color={theme.okColor} />
                  <strong style={{ color: theme.okColor }}>
                    八上及之前 20 阶语法构装已全部打通！终局巅峰赛全面解锁。
                  </strong>
                </>
              ) : isSprint ? (
                <>
                  <IconShield size={14} color={theme.accent} />
                  <span>
                    突击模式需打通八上及之前全部 20 阶构装解锁终局巅峰赛（还差{' '}
                    <strong style={{ color: theme.ink }}>{summary.totalModules - summary.clearedCount}</strong> 阶）
                  </span>
                </>
              ) : (
                <>
                  <IconKey size={14} color={theme.accent} />
                  <span>每新打通 1 阶赠 +1 星穹密匙 +1,200 币，整段全通再赠 +1 密匙，20/20 全通额外 +2 密匙</span>
                </>
              )}
            </span>
            {summary.weakModuleIds.length > 0 && (
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11.8, color: theme.accent }}>
                待巩固阶数：{summary.weakModuleIds.length}
              </span>
            )}
          </div>
        </section>

        {/* Band Filter Underline Tabs */}
        <div className="v13-underline-tabs" role="tablist" aria-label="语法阶段筛选">
          {BAND_TABS.map((tab) => {
            const active = bandFilter === tab.id;
            return (
              <button
                key={tab.id}
                id={`grammar-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                className={`v13-underline-tab ${active ? 'active' : ''}`}
                onClick={() => {
                  SFX.click();
                  setBandFilter(tab.id);
                }}
              >
                <span>{isStarlight ? tab.starlightLabel : tab.label}</span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, opacity: 0.78 }}>
                  ({tab.count})
                </span>
              </button>
            );
          })}
        </div>

        {/* 20-Module Cards Grid */}
        <div className="grammar-module-grid">
          {filteredModules.map((mod) => {
            const prog = masteryMap[mod.id];
            const cleared = Boolean(prog?.cleared);
            const isWeak = summary.weakModuleIds.includes(mod.id);
            const isNext = nextMod?.id === mod.id;
            const orderStr = String(mod.order).padStart(2, '0');

            return (
              <button
                key={mod.id}
                id={`grammar-module-card-${mod.id}`}
                type="button"
                className={`grammar-module-card ${cleared ? 'cleared is-cleared' : ''} ${isNext ? 'recommended is-next is-recommended' : ''} ${isWeak ? 'weak is-weak' : ''}`}
                onClick={() => openModuleFormula(mod)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 9,
                  padding: '16px 17px',
                  borderRadius: 13,
                  background: isNext
                    ? isStarlight
                      ? theme.accentSoft
                      : 'linear-gradient(180deg, rgba(234, 180, 77, 0) 10%, rgba(234, 180, 77, 0.92) 22%, rgba(234, 180, 77, 0.92) 78%, rgba(234, 180, 77, 0) 90%) 0 50% / 3px 100% no-repeat, linear-gradient(180deg, #1E2A40 0%, #162033 100%)'
                    : theme.surface,
                  border: `1px solid ${
                    isNext ? theme.accentRim : cleared ? `${theme.okColor}40` : theme.rim
                  }`,
                  boxShadow: isNext
                    ? isStarlight
                      ? '0 8px 22px rgba(200, 99, 130, 0.14)'
                      : 'inset 0 1px 0 rgba(247, 216, 139, 0.18), 0 10px 24px rgba(2, 6, 14, 0.36)'
                    : isStarlight
                      ? undefined
                      : 'inset 0 1px 0 rgba(255, 255, 255, 0.06)',
                  textAlign: 'left',
                  cursor: 'pointer',
                  color: theme.ink,
                }}
              >
                {/* Card Top Meta Row */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 11.5,
                        fontWeight: 800,
                        color: isNext ? theme.accentGold : theme.ink2,
                      }}
                    >
                      {orderStr}
                    </span>
                    <span
                      style={{
                        fontSize: 11,
                        padding: '2px 7px',
                        borderRadius: 6,
                        background: theme.pillBg,
                        border: 'none',
                        color: theme.ink2,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {mod.gradeLabel}
                    </span>
                  </div>

                  {cleared ? (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: 11,
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: 999,
                        background: theme.okBg,
                        color: theme.okColor,
                      }}
                    >
                      <IconCheck size={11} color={theme.okColor} /> 已打通
                    </span>
                  ) : isNext ? (
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        padding: '2px 9px',
                        borderRadius: 999,
                        background: theme.accentSoft,
                        border: `1px solid ${theme.accentRim}`,
                        color: theme.accentGold,
                      }}
                    >
                      推荐下一阶
                    </span>
                  ) : isWeak ? (
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: 999,
                        background: theme.warnBg,
                        border: `1px solid ${theme.warnRim}`,
                        color: theme.warnColor,
                      }}
                    >
                      待巩固
                    </span>
                  ) : (
                    <span style={{ fontSize: 11, color: theme.muted }}>待攻克</span>
                  )}
                </div>

                {/* Title & Codename */}
                <div>
                  <div style={{ fontSize: 15.5, fontWeight: 800, color: theme.ink, lineHeight: 1.35 }}>
                    {mod.title}
                  </div>
                  <div style={{ fontSize: 11.8, color: theme.muted, marginTop: 2 }}>{mod.codename}</div>
                </div>

                {/* 3-Second Formula Preview (Recessed borderless well — inner span prevents padding text clipping) */}
                <div
                  style={{
                    padding: '9px 11px',
                    borderRadius: 9,
                    background: theme.inset,
                    border: isStarlight ? `1px solid ${theme.rim}` : '1px solid rgba(196, 214, 240, 0.045)',
                  }}
                >
                  <span
                    style={{
                      fontSize: 12.2,
                      color: theme.ink2,
                      lineHeight: 1.52,
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {mod.formula}
                  </span>
                </div>

                {/* Footer Row */}
                <div
                  style={{
                    marginTop: 'auto',
                    paddingTop: 4,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: 12,
                  }}
                >
                  <span style={{ fontFamily: 'var(--font-mono)', color: cleared ? theme.okColor : theme.muted }}>
                    {prog && prog.attempts > 0
                      ? `最高 ${prog.bestAccuracy}% · ${prog.attempts} 次`
                      : `8 关特训 · 含口诀卡`}
                  </span>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 3,
                      fontWeight: 700,
                      color: isNext ? theme.accent : theme.ink2,
                    }}
                  >
                    {cleared ? '巩固' : '进入'} <IconChevronRight size={13} />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // ==================== VIEW 2: STEP 1 · TRUE 3-SECOND VISUAL BRICK FORMULA CARD ====================
  if (stage === 'formula') {
    const prog = masteryMap[activeModule.id];
    const visualSpec = getVisualFormulaBlocks(activeModule.id);
    const activeModeMeta =
      PRACTICE_MODE_OPTIONS.find((m) => m.id === practiceMode) || PRACTICE_MODE_OPTIONS[0];

    return (
      <div
        id="grammar-formula-stage"
        className={`grammar-formula-card grammar-stage-full ${isStarlight ? 'is-starlight' : 'is-tactical'}`}
        style={{
          width: '100%',
          padding: '22px 24px 24px',
          borderRadius: 16,
          background: theme.surface,
          border: `1px solid ${theme.rim}`,
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
        }}
      >
        {/* Top Command Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
            paddingBottom: 14,
            borderBottom: `1px solid ${theme.rim}`,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', minWidth: 0 }}>
            <button
              id="btn-grammar-back-hub"
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ minHeight: 38 }}
              onClick={() => {
                SFX.click();
                stopSpeech();
                setStage('hub');
              }}
            >
              ← 返回 20 阶图谱
            </button>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 12, color: theme.muted, marginBottom: 2 }}>{activeModule.codename}</div>
              <h2 style={{ fontSize: 22, margin: 0, color: theme.ink, letterSpacing: '-0.01em' }}>
                {activeModule.title}
              </h2>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span
              className="tag"
              style={{
                fontFamily: 'var(--font-mono)',
                background: theme.accentSoft,
                border: `1px solid ${theme.accentRim}`,
                color: theme.accentGold,
              }}
            >
              NO.{String(activeModule.order).padStart(2, '0')} · {activeModule.gradeLabel}
            </span>
            <span
              className="tag"
              style={{
                background: 'rgba(92, 164, 246, 0.12)',
                border: '1px solid rgba(92, 164, 246, 0.24)',
                color: '#93C5FD',
              }}
            >
              {GRADE_BAND_LABELS[activeGradeBand]}
            </span>
            {prog && prog.attempts > 0 && (
              <span
                className="tag"
                style={{
                  fontFamily: 'var(--font-mono)',
                  background: prog.cleared ? theme.okBg : theme.pillBg,
                  color: prog.cleared ? theme.okColor : theme.ink2,
                }}
              >
                最高 {prog.bestAccuracy}%
              </span>
            )}
          </div>
        </div>

        {/* Widescreen 2-Column Command Body (stacks cleanly on tablet/mobile) */}
        <div className="grammar-formula-split">
          {/* LEFT: 3-Second Visual Lego Formula + Wrong/Right + Prosodic Audio */}
          <div
            id="gram-visual-formula-card"
            style={{
              padding: '20px 22px',
              borderRadius: 14,
              background: theme.inset,
              border: `1px solid ${theme.rim}`,
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <span
                style={{
                  fontSize: 12.5,
                  fontWeight: 800,
                  color: theme.accent,
                  letterSpacing: '0.04em',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <IconBolt size={14} /> 3 秒视觉积木公式
              </span>
              <strong style={{ fontSize: 15, color: theme.ink }}>{visualSpec.oneLineKey}</strong>
            </div>

            <div className="gram-brick-row" style={{ gap: 10 }}>
              {visualSpec.bricks.map((brick, bIdx) => (
                <div
                  key={`brick-${bIdx}`}
                  className={`gram-brick gram-brick--${brick.role}`}
                  style={{ flex: '1 1 150px', padding: '11px 14px' }}
                >
                  <span className="gram-brick-role">{BRICK_ROLE_TAG[brick.role]}</span>
                  <span className="gram-brick-text">{brick.text}</span>
                </div>
              ))}
            </div>

            {/* Wrong vs Right High-Contrast Visual Comparison */}
            <div className="gram-compare-grid" style={{ gap: 12 }}>
              <div className="gram-compare-bad">
                <span className="gram-compare-label">常见踩坑错句</span>
                <span className="gram-compare-text" style={{ fontSize: 14.5 }}>{visualSpec.wrongExample}</span>
              </div>
              <div className="gram-compare-good">
                <span className="gram-compare-label">标准高分正句</span>
                <span className="gram-compare-text" style={{ fontSize: 14.5 }}>{visualSpec.rightExample}</span>
              </div>
            </div>

            {/* Prosodic Chunked Slash Reading + 0.75x Slow Audio */}
            <div className="gram-slash-read" style={{ padding: '13px 16px', marginTop: 'auto' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0, flex: '1 1 220px' }}>
                <span style={{ fontSize: 11.5, color: theme.muted, fontWeight: 700 }}>
                  意群断句跟读节拍
                </span>
                <span style={{ fontSize: 15.5, fontWeight: 700, color: theme.ink, fontFamily: 'var(--font-mono)' }}>
                  {visualSpec.chunkedRead}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <button
                  id="btn-formula-slow-audio"
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ minHeight: 38, padding: '5px 12px', fontSize: 12.5 }}
                  onClick={() => speakEnglish(visualSpec.rightExample, Math.min(0.75, speechRate))}
                >
                  <Volume2 size={14} /> 0.75× 慢速听
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ minHeight: 38, padding: '5px 12px', fontSize: 12.5 }}
                  onClick={() => speakEnglish(visualSpec.rightExample, speechRate)}
                >
                  <IconHeadphones size={14} /> 原速听整句
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT: Training Path Console + Pass Rules + Primary Launch CTA */}
          <div
            style={{
              padding: '20px 20px',
              borderRadius: 14,
              background: theme.inset,
              border: `1px solid ${theme.rim}`,
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <span style={{ fontSize: 12.5, fontWeight: 800, color: theme.ink2, letterSpacing: '0.04em' }}>
                选择训练路径
              </span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, color: theme.accentGold }}>
                达标线 ≥ {passThresholdPct}%
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {PRACTICE_MODE_OPTIONS.map((opt) => {
                const active = practiceMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    id={`btn-formula-mode-${opt.id}`}
                    type="button"
                    onClick={() => {
                      SFX.click();
                      setPracticeMode(opt.id);
                    }}
                    style={{
                      textAlign: 'left',
                      padding: '12px 14px 12px 16px',
                      borderRadius: 11,
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                      background: active
                        ? 'linear-gradient(180deg, rgba(234, 180, 77, 0) 12%, rgba(234, 180, 77, 0.94) 26%, rgba(234, 180, 77, 0.94) 74%, rgba(234, 180, 77, 0) 88%) 0 50% / 3px 100% no-repeat, linear-gradient(180deg, #1E2A40 0%, #162033 100%)'
                        : 'rgba(18, 27, 42, 0.72)',
                      border: `1px solid ${active ? theme.accentRim : theme.rim}`,
                      color: active ? theme.ink : theme.ink2,
                      transition: 'border-color 0.15s ease, background 0.15s ease',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <strong style={{ fontSize: 14, color: active ? theme.accentGold : theme.ink }}>
                        {opt.label}
                      </strong>
                      {active && (
                        <span
                          style={{
                            fontSize: 10.5,
                            fontWeight: 800,
                            padding: '2px 7px',
                            borderRadius: 999,
                            background: theme.accentSoft,
                            color: theme.accentGold,
                          }}
                        >
                          已选定
                        </span>
                      )}
                    </div>
                    <span style={{ fontSize: 12, color: theme.muted, lineHeight: 1.45 }}>{opt.desc}</span>
                  </button>
                );
              })}
            </div>

            <div
              style={{
                padding: '12px 14px',
                borderRadius: 10,
                background: 'rgba(52, 211, 153, 0.08)',
                border: '1px solid rgba(52, 211, 153, 0.20)',
                display: 'flex',
                flexDirection: 'column',
                gap: 5,
                marginTop: 'auto',
              }}
            >
              <span style={{ fontSize: 12.2, fontWeight: 700, color: theme.okColor }}>
                无压迫精练 · 通关自动收录至王牌句型本
              </span>
              <span style={{ fontSize: 12, color: theme.ink2, lineHeight: 1.48 }}>
                答错自动生成同源新题验证真懂，杜绝死记背选项；达标即刻点亮本阶并计入 20 阶全通进度。
              </span>
            </div>

            <button
              id="btn-grammar-start-drill"
              type="button"
              className="btn btn-primary"
              style={{ width: '100%', minHeight: 50, padding: '12px 24px', fontSize: 15.5 }}
              onClick={() => startModuleDrill()}
            >
              <IconBolt size={17} /> 开始{activeModeMeta.label}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==================== VIEW 3: 4-STEP INTERACTIVE WORKSHOP (CHOICE / BUILD / SURGERY) ====================
  if ((stage === 'drill' || stage === 'recheck') && activeItem) {
    const isRecheck = stage === 'recheck';
    const totalCount = isRecheck ? recheckQueue.length : sessionItems.length;
    const currentNum = (isRecheck ? recheckIdx : qIdx) + 1;
    const visualQuick = getVisualFormulaBlocks(activeModule.id);

    const nextCtaLabel = isRecheck
      ? isCurrentItemPassed
        ? recheckIdx + 1 < recheckQueue.length
          ? '已吃透，下一复检项 →'
          : '复检全部清零 · 查看结算 →'
        : '记住了，换新变式再练一次 →'
      : isCurrentItemPassed
        ? qIdx + 1 < totalCount
          ? '下一关 →'
          : deferredRecheckCount > 0
            ? `进入同源变式复检 (${deferredRecheckCount}) →`
            : '查看本阶结算 →'
        : qIdx + 1 < totalCount
          ? '已吃透，下一关 →'
          : '已吃透，进入同源复检 →';

    return (
      <div
        id={isRecheck ? 'grammar-recheck-stage' : 'grammar-drill-stage'}
        className={`grammar-formula-card grammar-stage-full ${isStarlight ? 'is-starlight' : 'is-tactical'}`}
        style={{
          width: '100%',
          padding: '22px 24px 24px',
          borderRadius: 16,
          background: theme.surface,
          border: `1px solid ${theme.rim}`,
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        {/* Calm Focus Progress Header (Zero stressful red countdown!) */}
        <div
          id="grammar-focus-header"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
            padding: '10px 12px',
            borderRadius: 10,
            background: theme.inset,
            border: `1px solid ${theme.rim}`,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ minHeight: 34, padding: '4px 10px' }}
              onClick={() => {
                SFX.click();
                stopSpeech();
                setStage('formula');
              }}
            >
              ← 积木公式卡
            </button>
            <span
              className="tag"
              style={{
                background: isRecheck || activeItem.isIsomorphicRetest ? theme.warnBg : theme.accentSoft,
                border: `1px solid ${isRecheck || activeItem.isIsomorphicRetest ? theme.warnRim : theme.accentRim}`,
                color: isRecheck || activeItem.isIsomorphicRetest ? theme.warnColor : theme.accentGold,
                fontWeight: 700,
              }}
            >
              {activeItem.stepTag}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 13,
                fontWeight: 800,
                color: theme.ink,
              }}
            >
              第 {currentNum} / {totalCount} 关 · 无压迫精练
            </span>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                fontFamily: 'var(--font-mono)',
                fontSize: 12,
                color: theme.muted,
              }}
            >
              <Clock size={12} /> {formatMmSs(focusElapsedSec)}
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ minHeight: 32, padding: '4px 10px', fontSize: 12 }}
              onClick={() => setShowQuickFormula((v) => !v)}
            >
              {showQuickFormula ? '收起积木' : '看积木'}
            </button>
          </div>
        </div>

        {/* Thin Calm Progress Track */}
        <div style={{ height: 5, borderRadius: 999, background: theme.trackBg, overflow: 'hidden' }}>
          <div
            style={{
              width: `${Math.round((currentNum / Math.max(1, totalCount)) * 100)}%`,
              height: '100%',
              borderRadius: 999,
              background: isRecheck ? (isStarlight ? '#C97A18' : '#f59e0b') : theme.accent,
              transition: 'width 0.25s ease',
            }}
          />
        </div>

        {/* Optional Quick Visual Brick Formula Drawer */}
        {showQuickFormula && (
          <div
            style={{
              padding: '10px 13px',
              borderRadius: 9,
              background: theme.inset,
              border: `1px solid ${theme.accentRim}`,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ fontSize: 12.6, color: theme.ink, fontWeight: 700 }}>
              {visualQuick.oneLineKey}
            </div>
            <div className="gram-brick-row">
              {visualQuick.bricks.map((b, idx) => (
                <span key={`qb-${idx}`} className={`gram-brick gram-brick--${b.role}`}>
                  <span className="gram-brick-text">{b.text}</span>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* ==================== BRANCH A: CHOICE ITEM ==================== */}
        {activeItem.kind === 'choice' && (() => {
          const activeQ = activeItem.question;
          const isAnswered = pickedOpt !== null;
          const isCorrect = isAnswered && pickedOpt === activeQ.answerIndex;
          const correctAnswerText = activeQ.options[activeQ.answerIndex];
          const filledSentence = buildFilledSentence(activeQ.prompt, correctAnswerText);

          return (
            <>
              <div
                className="v13-question-surface"
                style={{
                  display: 'block',
                  padding: '22px 24px',
                  borderRadius: 12,
                  background: theme.inset,
                  border: `1px solid ${theme.rim}`,
                  fontSize: 18.5,
                  fontWeight: 700,
                  color: theme.ink,
                  lineHeight: 1.72,
                }}
              >
                {renderHighlightedPrompt(
                  activeQ.prompt,
                  isAnswered ? correctAnswerText : null,
                  isAnswered ? isCorrect : null,
                  isStarlight
                )}
              </div>

              <div className="option-grid" style={{ gap: 10 }}>
                {activeQ.options.map((opt, idx) => {
                  let cls = 'v13-option-btn option-btn';
                  if (isAnswered) {
                    if (idx === activeQ.answerIndex) cls += ' correct';
                    else if (idx === pickedOpt) cls += ' wrong';
                  }
                  return (
                    <button
                      key={`${activeQ.id}-opt-${idx}`}
                      id={`grammar-opt-${idx}`}
                      type="button"
                      className={cls}
                      disabled={isAnswered}
                      onClick={() => handleSelectChoiceOption(idx)}
                    >
                      <span className="opt-keycap option-key">{String.fromCharCode(65 + idx)}</span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>

              {isAnswered && (
                <div
                  id="grammar-feedback-card"
                  style={{
                    padding: '14px 16px',
                    borderRadius: 12,
                    background: isCorrect ? theme.okBg : theme.warnBg,
                    border: `1px solid ${isCorrect ? `${theme.okColor}55` : theme.warnRim}`,
                    borderLeft: `4px solid ${isCorrect ? theme.okColor : isStarlight ? '#C97A18' : '#f59e0b'}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                    <strong style={{ fontSize: 15, color: isCorrect ? theme.okColor : theme.warnColor, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      {isCorrect ? (
                        <>
                          <IconCheck size={16} color={theme.okColor} />
                          <span>{isRecheck ? '同源复检命中！' : '精准命中！'} 正确填入：{correctAnswerText}</span>
                        </>
                      ) : (
                        <span>
                          {isStarlight ? '星光偏差 · 句法校准' : '弹道偏差 · 公式校准'} · 正确选项：{correctAnswerText}
                        </span>
                      )}
                    </strong>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ minHeight: 36, padding: '4px 10px', fontSize: 12 }}
                      onClick={() => speakEnglish(filledSentence, isCorrect ? speechRate : Math.min(0.75, speechRate))}
                    >
                      <Volume2 size={14} /> {isCorrect ? '再听整句' : '0.75× 慢速听整句'}
                    </button>
                  </div>

                  <div style={{ fontSize: 13.5, color: theme.ink, lineHeight: 1.55 }}>
                    <strong>解析：</strong>
                    {activeQ.explanation}
                  </div>

                  {/* v23 1-Tap「真懂原理速证」Inline Probe (#grammar-reasoning-probe) */}
                  {reasoningProbe && (
                    <div
                      id="grammar-reasoning-probe"
                      style={{
                        padding: '12px 13px',
                        borderRadius: 10,
                        background: theme.inset,
                        border: `1px solid ${reasoningFastFlag ? theme.warnRim : theme.accentRim}`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                        <strong style={{ fontSize: 12.8, color: reasoningFastFlag ? theme.warnColor : theme.accentGold }}>
                          {reasoningReasonBanner}
                        </strong>
                        {reasoningPicked !== null && reasoningAwardedLevel !== null && (
                          <span
                            className="tag"
                            style={{
                              fontSize: 11,
                              fontFamily: 'var(--font-mono)',
                              background:
                                reasoningPicked === reasoningProbe.correctIndex
                                  ? theme.okBg
                                  : theme.warnBg,
                              color:
                                reasoningPicked === reasoningProbe.correctIndex
                                  ? theme.okColor
                                  : theme.warnColor,
                              fontWeight: 800,
                            }}
                          >
                            {reasoningPicked === reasoningProbe.correctIndex
                              ? `真懂认证 Lv.${reasoningAwardedLevel}`
                              : '已触发换壳实证'}
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: theme.ink }}>
                        {reasoningProbe.questionPrompt}
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {reasoningProbe.options.map((pOpt, pIdx) => {
                          const answeredProbe = reasoningPicked !== null;
                          const isRightOpt = pIdx === reasoningProbe.correctIndex;
                          const isPickedOpt = pIdx === reasoningPicked;
                          return (
                            <button
                              key={`probe-opt-${pIdx}`}
                              id={`grammar-probe-opt-${pIdx}`}
                              type="button"
                              disabled={answeredProbe}
                              onClick={() => handleSelectReasoningProbeOption(pIdx)}
                              style={{
                                minHeight: 38,
                                padding: '7px 11px',
                                borderRadius: 8,
                                textAlign: 'left',
                                fontSize: 12.8,
                                fontWeight: 600,
                                cursor: answeredProbe ? 'default' : 'pointer',
                                background:
                                  answeredProbe && isRightOpt
                                    ? theme.okBg
                                    : answeredProbe && isPickedOpt
                                      ? theme.warnBg
                                      : theme.surface,
                                border:
                                  answeredProbe && isRightOpt
                                    ? `1.5px solid ${theme.okColor}`
                                    : answeredProbe && isPickedOpt
                                      ? `1.5px solid ${theme.warnColor}`
                                      : `1px solid ${theme.rim}`,
                                color: theme.ink,
                              }}
                            >
                              {pIdx + 1}. {pOpt}
                            </button>
                          );
                        })}
                      </div>
                      {reasoningPicked !== null && (
                        <div
                          style={{
                            fontSize: 12.4,
                            color:
                              reasoningPicked === reasoningProbe.correctIndex
                                ? theme.okColor
                                : theme.warnColor,
                            lineHeight: 1.5,
                          }}
                        >
                          {reasoningPicked === reasoningProbe.correctIndex
                            ? `原理核验通过！${reasoningProbe.explanation}`
                            : `疑似记住选项，换个新场景验证一下！${reasoningProbe.explanation}${reasoningAppendedTwin ? '（已自动追加 1 题全新同源换壳复检）' : ''}`}
                        </div>
                      )}
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: 2 }}>
                    <button
                      id="btn-grammar-next-q"
                      type="button"
                      className="btn btn-primary"
                      disabled={Boolean(reasoningProbe && reasoningPicked === null)}
                      style={{ minHeight: 44, padding: '8px 20px', fontWeight: 800 }}
                      onClick={handleAdvanceActiveItem}
                    >
                      {reasoningProbe && reasoningPicked === null
                        ? '请先完成上方 1 键原理速证'
                        : nextCtaLabel}
                    </button>
                  </div>
                </div>
              )}
            </>
          );
        })()}

        {/* ==================== BRANCH B: ZERO-TYPING SENTENCE BUILD (+ 1 TRAP CHUNK) ==================== */}
        {activeItem.kind === 'sentence_build' && (() => {
          const data = activeItem.data;
          const poolMap = new Map(data.shuffledPool.map((c) => [c.id, c]));
          const selectedChunks = selectedChunkIds
            .map((id) => poolMap.get(id))
            .filter((c): c is NonNullable<typeof c> => Boolean(c));
          const neededCount = data.correctChunks.length;
          const canSubmit = !buildSubmitted && selectedChunks.length === neededCount;

          return (
            <div id="gram-sentence-build-board" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div
                style={{
                  padding: '16px 18px',
                  borderRadius: 12,
                  background: theme.inset,
                  border: `1px solid ${theme.rim}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 700, color: theme.accent }}>
                  点击下方英文词块，拼出完整地道句子（已混入 1 枚陷阱干扰块，请剔除！）
                </div>
                <div style={{ fontSize: 18, fontWeight: 800, color: theme.ink, lineHeight: 1.5 }}>
                  {data.zhCue}
                </div>
                <div style={{ fontSize: 12, color: theme.muted }}>
                  考点：{data.ruleLabel} · 需要选入 {neededCount} 枚词块（已选 {selectedChunks.length} / {neededCount}）
                </div>
              </div>

              <div className="sentence-build-tray">
                {selectedChunks.length === 0 ? (
                  <span style={{ fontSize: 13.5, color: theme.muted }}>
                    点击下方词块依次装入此处组装整句（点已装词块可退回）
                  </span>
                ) : (
                  selectedChunks.map((chunk, idx) => {
                    let extraCls = '';
                    if (buildSubmitted && !buildPassed) {
                      if (chunk.isTrap) {
                        extraCls = 'sentence-chunk-chip--trap';
                      } else if (
                        chunk.text.trim().toLowerCase() !==
                        (data.correctChunks[idx] || '').trim().toLowerCase()
                      ) {
                        extraCls = 'sentence-chunk-chip--misplaced';
                      }
                    }
                    return (
                      <button
                        key={`tray-${chunk.id}`}
                        type="button"
                        className={`sentence-chunk-chip ${extraCls}`.trim()}
                        disabled={buildSubmitted}
                        onClick={() => handleToggleBuildChunk(chunk.id)}
                      >
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, opacity: 0.65, marginRight: 5 }}>
                          {idx + 1}
                        </span>
                        <span>{chunk.text}</span>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="sentence-chunk-pool">
                {data.shuffledPool.map((chunk) => {
                  const inTray = selectedChunkIds.includes(chunk.id);
                  const revealTrap = buildSubmitted && chunk.isTrap;
                  return (
                    <button
                      key={chunk.id}
                      type="button"
                      className={`sentence-chunk-chip ${inTray ? 'sentence-chunk-chip--in-tray' : ''} ${revealTrap ? 'sentence-chunk-chip--trap' : ''}`.trim()}
                      disabled={buildSubmitted || inTray}
                      onClick={() => handleToggleBuildChunk(chunk.id)}
                    >
                      {chunk.text}
                      {revealTrap && <span style={{ marginLeft: 6, fontSize: 10.5, fontWeight: 800 }}>陷阱块</span>}
                    </button>
                  );
                })}
              </div>

              {!buildSubmitted && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <button
                    id="btn-grammar-reset-build"
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ minHeight: 40 }}
                    disabled={selectedChunkIds.length === 0}
                    onClick={() => {
                      SFX.click();
                      setSelectedChunkIds([]);
                    }}
                  >
                    <RotateCcw size={13} /> 清空重拼
                  </button>
                  <button
                    id="btn-grammar-submit-build"
                    type="button"
                    className="btn btn-primary"
                    style={{ minHeight: 44, padding: '8px 22px', fontWeight: 800 }}
                    disabled={!canSubmit}
                    onClick={handleSubmitSentenceBuild}
                  >
                    <IconCheck size={15} /> 确认拼装整句 ({selectedChunks.length}/{neededCount})
                  </button>
                </div>
              )}

              {buildSubmitted && (
                <div
                  id="grammar-feedback-card"
                  style={{
                    padding: '14px 16px',
                    borderRadius: 12,
                    background: buildPassed ? theme.okBg : theme.warnBg,
                    border: `1px solid ${buildPassed ? `${theme.okColor}55` : theme.warnRim}`,
                    borderLeft: `4px solid ${buildPassed ? theme.okColor : isStarlight ? '#C97A18' : '#f59e0b'}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                    <strong style={{ fontSize: 15, color: buildPassed ? theme.okColor : theme.warnColor, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      {buildPassed ? (
                        <>
                          <IconCheck size={16} color={theme.okColor} />
                          <span>造句完美通关！精准避开陷阱块「{data.trapChunk}」</span>
                        </>
                      ) : (
                        <span>语序或陷阱校准 · 干扰块「{data.trapChunk}」应剔除</span>
                      )}
                    </strong>
                    {buildSavedFlag && (
                      <span
                        className="tag"
                        style={{
                          background: theme.accentSoft,
                          border: `1px solid ${theme.accentRim}`,
                          color: theme.accentGold,
                          fontWeight: 700,
                        }}
                      >
                        <IconBook size={12} /> 已收录至我的王牌句型本
                      </span>
                    )}
                  </div>

                  {!buildPassed && (
                    <div style={{ fontSize: 13.2, color: theme.warnColor, lineHeight: 1.5 }}>
                      <strong>陷阱拆解：</strong>
                      {data.trapReason}
                    </div>
                  )}

                  <div className="gram-slash-read">
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0, flex: '1 1 200px' }}>
                      <span style={{ fontSize: 11, color: theme.muted, fontWeight: 700 }}>标准整句与意群断句</span>
                      <span style={{ fontSize: 15.5, fontWeight: 800, color: theme.ink }}>{data.targetSentence}</span>
                      <span style={{ fontSize: 13, fontFamily: 'var(--font-mono)', color: theme.ink2 }}>
                        {data.chunkedSlashSentence}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ minHeight: 36, fontSize: 12 }}
                        onClick={() => speakEnglish(data.targetSentence, Math.min(0.75, speechRate))}
                      >
                        <Volume2 size={14} /> 0.75× 慢速听
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ minHeight: 36, fontSize: 12 }}
                        onClick={() => speakEnglish(data.targetSentence, speechRate)}
                      >
                        <IconHeadphones size={14} /> 原速跟读
                      </button>
                    </div>
                  </div>

                  <div style={{ fontSize: 13.2, color: theme.ink, lineHeight: 1.55 }}>
                    <strong>句法解析：</strong>
                    {data.explanation}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      id="btn-grammar-next-q"
                      type="button"
                      className="btn btn-primary"
                      style={{ minHeight: 44, padding: '8px 20px', fontWeight: 800 }}
                      onClick={handleAdvanceActiveItem}
                    >
                      {nextCtaLabel}
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* ==================== BRANCH C: 2-STEP INTERACTIVE SENTENCE SURGERY ==================== */}
        {activeItem.kind === 'sentence_surgery' && (() => {
          const data = activeItem.data;
          const isSettled = surgeryPickedFix !== null;
          const isHealed = isSettled && surgeryPickedFix === data.correctFixIndex;
          const correctFixText = data.fixChoices[data.correctFixIndex];

          return (
            <div id="gram-sentence-surgery-board" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div
                style={{
                  padding: '16px 18px',
                  borderRadius: 12,
                  background: theme.inset,
                  border: `1px solid ${theme.rim}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 700, color: surgeryBugFound ? theme.okColor : theme.accent }}>
                  {!surgeryBugFound
                    ? '第 1 步（定位病灶）：直接点击下面句子中唯一有语法错误的词块'
                    : !isSettled
                      ? `第 2 步（精准修复）：已锁定病灶「${data.bugText}」，请选出正确修复药方`
                      : isHealed
                        ? '手术成功！病句已彻底修复为地道高分句'
                        : '手术校准：对照正确修复药方吃透规律'}
                </div>
                <div style={{ fontSize: 14.5, color: theme.ink2 }}>句意参考：{data.zhCue}</div>
              </div>

              <div className="surgery-token-row">
                {data.tokens.map((tok) => {
                  let cls = 'surgery-token';
                  let displayText = tok.text;
                  if (tok.isBug && isHealed) {
                    cls += ' surgery-token--healed';
                    displayText = correctFixText;
                  } else if (tok.isBug && surgeryBugFound) {
                    cls += ' surgery-token--bug';
                  } else if (surgeryWrongTokenIdx === tok.index && !surgeryBugFound) {
                    cls += ' surgery-token--selected';
                  }
                  return (
                    <button
                      key={`surg-tok-${tok.index}`}
                      id={`surgery-token-${tok.index}`}
                      type="button"
                      className={cls}
                      disabled={surgeryBugFound}
                      onClick={() => handleTapSurgeryToken(tok.index)}
                    >
                      {displayText}
                    </button>
                  );
                })}
              </div>

              {surgeryWrongTokenIdx !== null && !surgeryBugFound && (
                <div
                  style={{
                    fontSize: 12.8,
                    color: theme.warnColor,
                    padding: '8px 12px',
                    borderRadius: 8,
                    background: theme.warnBg,
                    border: `1px solid ${theme.warnRim}`,
                  }}
                >
                  这一处语法没有问题，再顺着「{data.ruleLabel}」排查核心动词、冠词或连词位置！
                </div>
              )}

              {surgeryBugFound && (
                <div className="surgery-fix-bar">
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: theme.ink2, width: '100%' }}>
                    将病灶「<strong style={{ color: theme.warnColor }}>{data.bugText}</strong>」替换为：
                  </div>
                  {data.fixChoices.map((choice, fIdx) => {
                    let cls = 'surgery-fix-chip';
                    if (isSettled) {
                      if (fIdx === data.correctFixIndex) cls += ' is-correct';
                      else if (fIdx === surgeryPickedFix) cls += ' is-wrong';
                    }
                    return (
                      <button
                        key={`surg-fix-${fIdx}`}
                        id={`surgery-fix-${fIdx}`}
                        type="button"
                        className={cls}
                        disabled={isSettled}
                        onClick={() => handlePickSurgeryFix(fIdx)}
                      >
                        <span className="opt-keycap option-key" style={{ marginRight: 8 }}>
                          {fIdx + 1}
                        </span>
                        <span>{choice}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {isSettled && (
                <div
                  id="grammar-feedback-card"
                  style={{
                    padding: '14px 16px',
                    borderRadius: 12,
                    background: isHealed ? theme.okBg : theme.warnBg,
                    border: `1px solid ${isHealed ? `${theme.okColor}55` : theme.warnRim}`,
                    borderLeft: `4px solid ${isHealed ? theme.okColor : isStarlight ? '#C97A18' : '#f59e0b'}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                    <strong style={{ fontSize: 15, color: isHealed ? theme.okColor : theme.warnColor, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      {isHealed ? (
                        <>
                          <IconCheck size={16} color={theme.okColor} />
                          <span>病句手术治愈！「{data.bugText}」→「{correctFixText}」</span>
                        </>
                      ) : (
                        <span>
                          手术校准：应将「{data.bugText}」修复为「{correctFixText}」
                        </span>
                      )}
                    </strong>
                    {surgerySavedFlag && (
                      <span
                        className="tag"
                        style={{
                          background: theme.accentSoft,
                          border: `1px solid ${theme.accentRim}`,
                          color: theme.accentGold,
                          fontWeight: 700,
                        }}
                      >
                        <IconBook size={12} /> 已收录至我的王牌句型本
                      </span>
                    )}
                  </div>

                  <div className="gram-slash-read">
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0, flex: '1 1 200px' }}>
                      <span style={{ fontSize: 11, color: theme.muted, fontWeight: 700 }}>治愈后标准整句与断句</span>
                      <span style={{ fontSize: 15.5, fontWeight: 800, color: theme.ink }}>{data.fixedSentence}</span>
                      <span style={{ fontSize: 13, fontFamily: 'var(--font-mono)', color: theme.ink2 }}>
                        {data.chunkedSlashSentence}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ minHeight: 36, fontSize: 12 }}
                        onClick={() => speakEnglish(data.fixedSentence, Math.min(0.75, speechRate))}
                      >
                        <Volume2 size={14} /> 0.75× 慢速听
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ minHeight: 36, fontSize: 12 }}
                        onClick={() => speakEnglish(data.fixedSentence, speechRate)}
                      >
                        <IconHeadphones size={14} /> 原速跟读
                      </button>
                    </div>
                  </div>

                  <div style={{ fontSize: 13.2, color: theme.ink, lineHeight: 1.55 }}>
                    <strong>手术原理：</strong>
                    {data.explanation}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      id="btn-grammar-next-q"
                      type="button"
                      className="btn btn-primary"
                      style={{ minHeight: 44, padding: '8px 20px', fontWeight: 800 }}
                      onClick={handleAdvanceActiveItem}
                    >
                      {nextCtaLabel}
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })()}
      </div>
    );
  }

  // ==================== VIEW 4: MODULE COMPLETION SUMMARY ====================
  const passed = Boolean(attemptResult?.passed);
  const accuracy = attemptResult?.accuracy ?? 0;
  const totalAttemptedCount = baseDrillCount || activeModule.questions.length;

  return (
    <div
      id="grammar-summary-stage"
      className={`grammar-formula-card grammar-stage-full ${isStarlight ? 'is-starlight' : 'is-tactical'}`}
      style={{
        width: '100%',
        padding: '28px 26px',
        borderRadius: 16,
        background: theme.surface,
        border: `1px solid ${passed ? `${theme.okColor}55` : theme.rim}`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        gap: 16,
      }}
    >
      <div
        style={{
          width: 56,
          height: 56,
          borderRadius: 16,
          background: passed ? theme.okBg : theme.accentSoft,
          border: `1px solid ${passed ? `${theme.okColor}55` : theme.accentRim}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {passed ? (
          <IconTrophy size={28} color={theme.okColor} />
        ) : (
          <IconShield size={28} color={theme.accent} />
        )}
      </div>

      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
          <span
            className="tag"
            style={{
              background: passed ? theme.okBg : theme.warnBg,
              color: passed ? theme.okColor : theme.warnColor,
            }}
          >
            NO.{String(activeModule.order).padStart(2, '0')} · {activeModule.gradeLabel}
          </span>
          <span
            className="tag"
            style={{
              fontFamily: 'var(--font-mono)',
              background: theme.pillBg,
              color: theme.ink2,
            }}
          >
            <Clock size={11} /> 专注用时 {formatMmSs(focusElapsedSec)}
          </span>
          {sessionSavedSentences > 0 && (
            <span
              className="tag"
              style={{
                background: theme.accentSoft,
                border: `1px solid ${theme.accentRim}`,
                color: theme.accentGold,
                fontWeight: 700,
              }}
            >
              <IconBook size={11} /> 新增 {sessionSavedSentences} 句王牌句型
            </span>
          )}
        </div>
        <h2 style={{ fontSize: 24, margin: '6px 0 4px', color: theme.ink }}>
          {passed
            ? attemptResult?.all20NewlyCompleted
              ? '20 阶语法构装大满贯全部打通！'
              : `本阶打通：${activeModule.title}`
            : `差一点就打通了（首轮 ${accuracy}%，达标线 ${passThresholdPct}%）`}
        </h2>
        <p style={{ margin: 0, fontSize: 13.5, color: theme.ink2 }}>
          首轮命中 {firstPassCorrect} / {totalAttemptedCount}
          {recheckSolvedCount > 0 ? ` · 复检闭环已额外清零 ${recheckSolvedCount} 项` : ''}
          {' · '}总进度 {summary.clearedCount} / {summary.totalModules} 阶 ({summary.percent}%)
        </p>
      </div>

      {/* Reward Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: 10,
          width: '100%',
        }}
      >
        <div style={{ padding: '12px 10px', borderRadius: 10, background: theme.inset, border: `1px solid ${theme.rim}` }}>
          <div style={{ fontSize: 11.5, color: theme.muted }}>首轮准确率</div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 22, fontWeight: 800, color: passed ? theme.okColor : theme.ink }}>
            {accuracy}%
          </div>
        </div>
        <div style={{ padding: '12px 10px', borderRadius: 10, background: theme.inset, border: `1px solid ${theme.rim}` }}>
          <div style={{ fontSize: 11.5, color: theme.muted }}>{isStarlight ? '星尘币奖励' : '星盾币奖励'}</div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 22, fontWeight: 800, color: theme.accent }}>
            +{(attemptResult?.coinsAwarded || 0).toLocaleString()}
          </div>
        </div>
        <div style={{ padding: '12px 10px', borderRadius: 10, background: theme.inset, border: `1px solid ${theme.rim}` }}>
          <div style={{ fontSize: 11.5, color: theme.muted }}>星穹密匙</div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 22, fontWeight: 800, color: theme.accentGold }}>
            +{attemptResult?.gachaKeysAwarded || 0}
          </div>
        </div>
      </div>

      {/* Milestone celebration note */}
      {(attemptResult?.bandNewlyCompleted || attemptResult?.all20NewlyCompleted) && (
        <div
          style={{
            width: '100%',
            padding: '10px 14px',
            borderRadius: 10,
            background: theme.accentSoft,
            border: `1px solid ${theme.accentRim}`,
            color: theme.accentGold,
            fontSize: 13.2,
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          <IconCrown size={16} />
          <span>
            {attemptResult.all20NewlyCompleted
              ? '里程碑达成：八上及之前全部 20 阶语法构装已通关，额外追加 +2 星穹密匙！'
              : `整段里程碑达成：「${BAND_SHORT_LABEL[attemptResult.bandNewlyCompleted!]}」全部打通，额外追加 +1 星穹密匙！`}
          </span>
        </div>
      )}

      {/* Action Buttons (Sole Primary CTA) */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', paddingTop: 4 }}>
        {passed && nextMod ? (
          <button
            id="btn-grammar-summary-next"
            type="button"
            className="btn btn-primary"
            style={{ minHeight: 46, padding: '10px 22px' }}
            onClick={() => openModuleFormula(nextMod)}
          >
            <IconBolt size={15} /> 立即攻克下一阶：{nextMod.title}
          </button>
        ) : (
          <button
            id="btn-grammar-summary-retry"
            type="button"
            className="btn btn-primary"
            style={{ minHeight: 46, padding: '10px 22px' }}
            onClick={() => openModuleFormula(activeModule)}
          >
            <RotateCcw size={15} /> {passed ? '再刷一遍巩固' : '复看公式 · 再战本阶'}
          </button>
        )}

        <button
          id="btn-grammar-summary-hub"
          type="button"
          className="btn btn-secondary"
          style={{ minHeight: 46, padding: '10px 18px' }}
          onClick={() => {
            SFX.click();
            stopSpeech();
            setStage('hub');
          }}
        >
          返回 20 阶图谱
        </button>
      </div>
    </div>
  );
}
