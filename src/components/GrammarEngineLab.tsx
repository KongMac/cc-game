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
import {
  getExpandedGrammarPoolForModule,
  type RealExamTwinQuestion,
} from '../data/realExamTwinBank';
import {
  synthesizeIsomorphicGrammarTwin,
  synthesizeParametricGrammarBatch,
  type GrammarFormatMode,
  type ParametricGrammarItem,
} from '../engine/parametricGrammarEngine';
import type { SectorId, SkillDimension, WrongBounty } from '../types/game';
import {
  loadSeenQuestionIds,
  markQuestionsSeen,
  recordConceptTransferPass,
  recordDynamicMutationServed,
  selectAntiMemorizeSession,
  shuffleOptionsBalanced,
  type ShuffledChoiceQuestion,
} from '../utils/antiMemorizeEngine';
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

const GRAMMAR_DRILL_LIMIT_SEC = 360; // 6:00 standard 45s/question hard countdown per 8-question drill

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
type ActiveGrammarQuestion = ShuffledChoiceQuestion<RealExamTwinQuestion | GrammarDrillQuestion> & {
  ruleId?: string;
  ruleLabel?: string;
  lexicalKey?: string;
  formatMode?: GrammarFormatMode;
  fingerprint?: string;
  isParametric?: boolean;
  isIsomorphicRetest?: boolean;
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

function renderHighlightedPrompt(prompt: string, filledText: string | null, isCorrect: boolean | null, isStarlight: boolean) {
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
  onCompleteModule,
  onRecordAnswer,
  onBack,
}: GrammarEngineLabProps) {
  const isStarlight = variant === 'starlight';
  const isSprint = studyMode === 'sprint';

  const [masteryRev, setMasteryRev] = useState(0);
  const masteryMap = useMemo<Record<string, GrammarModuleProgress>>(() => {
    void masteryRev;
    return loadGrammarMastery(accountId);
  }, [accountId, masteryRev]);
  const summary = useMemo<SprintGrammarSummary>(() => {
    void masteryRev;
    return getSprintGrammarSummary(accountId, passThresholdPct);
  }, [accountId, passThresholdPct, masteryRev]);
  const [bandFilter, setBandFilter] = useState<BandFilter>('ALL');

  const initialMod = useMemo(
    () => (initialModuleId ? ALL_GRAMMAR_MODULES.find((m) => m.id === initialModuleId) || null : null),
    [initialModuleId]
  );

  const [stage, setStage] = useState<LabStage>(() => (initialMod ? 'formula' : 'hub'));
  const [activeModule, setActiveModule] = useState<GrammarModuleSpec | null>(() => initialMod);

  // Active 8-question blended curated + live parametric drill state + 6:00 countdown
  const sessionNonceRef = useRef(1);
  const warned30sRef = useRef(false);
  const autoSubmitRef = useRef(false);
  const usedFingerprintsRef = useRef<Set<string>>(new Set());
  const baseDrillCountRef = useRef(8);
  const deferredRecheckSourcesRef = useRef<ActiveGrammarQuestion[]>([]);
  const [sessionQuestions, setSessionQuestions] = useState<ActiveGrammarQuestion[]>([]);
  const [qIdx, setQIdx] = useState(0);
  const [pickedOpt, setPickedOpt] = useState<number | null>(null);
  const [showQuickFormula, setShowQuickFormula] = useState(false);
  const [firstPassCorrect, setFirstPassCorrect] = useState(0);
  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const [timeLeftSec, setTimeLeftSec] = useState(GRAMMAR_DRILL_LIMIT_SEC);
  const [timedOut, setTimedOut] = useState(false);

  // Recheck missed-question loop state (always fresh isomorphic twins!)
  const [recheckQueue, setRecheckQueue] = useState<ActiveGrammarQuestion[]>([]);
  const [recheckIdx, setRecheckIdx] = useState(0);
  const [recheckPicked, setRecheckPicked] = useState<number | null>(null);
  const [recheckSolvedCount, setRecheckSolvedCount] = useState(0);

  // Summary result
  const [attemptResult, setAttemptResult] = useState<GrammarAttemptResult | null>(null);

  useEffect(() => {
    return () => stopSpeech();
  }, []);

  const filteredModules = useMemo(() => {
    if (bandFilter === 'ALL') return ALL_GRAMMAR_MODULES;
    return ALL_GRAMMAR_MODULES.filter((m) => m.band === bandFilter);
  }, [bandFilter]);

  const openModuleFormula = useCallback((mod: GrammarModuleSpec) => {
    SFX.click();
    stopSpeech();
    setActiveModule(mod);
    setStage('formula');
    setSessionQuestions([]);
    setQIdx(0);
    setPickedOpt(null);
    setShowQuickFormula(false);
    setFirstPassCorrect(0);
    setWrongIds([]);
    setTimeLeftSec(GRAMMAR_DRILL_LIMIT_SEC);
    setTimedOut(false);
    warned30sRef.current = false;
    autoSubmitRef.current = false;
    deferredRecheckSourcesRef.current = [];
    setRecheckQueue([]);
    setRecheckIdx(0);
    setRecheckPicked(null);
    setRecheckSolvedCount(0);
    setAttemptResult(null);
  }, []);

  const startModuleDrill = useCallback(() => {
    if (!activeModule) return;
    SFX.click();
    stopSpeech();
    sessionNonceRef.current += 1;
    const totalNeeded = Math.max(8, activeModule.questions.length);
    baseDrillCountRef.current = totalNeeded;
    deferredRecheckSourcesRef.current = [];

    const scope = `grammar:${activeModule.id}`;
    const seenIds = new Set(loadSeenQuestionIds(accountId, scope));
    const expandedPool = getExpandedGrammarPoolForModule(activeModule.id, activeModule.questions);
    const unseenCuratedCount = expandedPool.filter((q) => !seenIds.has(q.id)).length;

    // Blend curated unseen real-exam items (up to 4) + live parametric items so replays NEVER exhaust static stems!
    const curatedCount = Math.min(4, unseenCuratedCount);
    const parametricCount = Math.max(4, totalNeeded - curatedCount);

    const curatedDrawn: ActiveGrammarQuestion[] =
      curatedCount > 0
        ? selectAntiMemorizeSession(accountId, scope, expandedPool, curatedCount, {
            allowSurfaceVariation: true,
            sessionNonce: sessionNonceRef.current,
          }).map((q) => {
            const balanced = shuffleOptionsBalanced(
              q.options,
              q.answerIndex,
              `${scope}:${q.id}`
            );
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

    const parametricBatch = synthesizeParametricGrammarBatch(activeModule.id, parametricCount, {
      excludeFingerprints: seenIds,
      seed: Date.now() ^ (sessionNonceRef.current * 4999),
    }).map((item) => adaptParametricToActiveQuestion(item, false));

    // Interleave curated + parametric so format variety hits right from Q1
    const blended: ActiveGrammarQuestion[] = [];
    const maxLen = Math.max(curatedDrawn.length, parametricBatch.length);
    for (let i = 0; i < maxLen; i += 1) {
      if (i < parametricBatch.length) blended.push(parametricBatch[i]);
      if (i < curatedDrawn.length) blended.push(curatedDrawn[i]);
    }
    const finalSession = blended.slice(0, totalNeeded);

    const fpSet = new Set<string>(seenIds);
    for (const q of finalSession) {
      fpSet.add(q.fingerprint || q.id);
    }
    usedFingerprintsRef.current = fpSet;
    recordDynamicMutationServed(accountId, parametricBatch.length);

    setSessionQuestions(finalSession);
    setStage('drill');
    setQIdx(0);
    setPickedOpt(null);
    setShowQuickFormula(false);
    setFirstPassCorrect(0);
    setWrongIds([]);
    setTimeLeftSec(GRAMMAR_DRILL_LIMIT_SEC);
    setTimedOut(false);
    warned30sRef.current = false;
    autoSubmitRef.current = false;
    setRecheckQueue([]);
    setRecheckIdx(0);
    setRecheckPicked(null);
    setRecheckSolvedCount(0);
    setAttemptResult(null);
  }, [accountId, activeModule]);

  const finalizeModuleAttempt = useCallback(
    (
      mod: GrammarModuleSpec,
      correctCount: number,
      missedIds: string[],
      seenPool: ActiveGrammarQuestion[],
      didTimeOut = false
    ) => {
      const baseTotal = baseDrillCountRef.current || mod.questions.length;
      if (seenPool.length > 0) {
        markQuestionsSeen(
          accountId,
          `grammar:${mod.id}`,
          seenPool.map((q) => q.fingerprint || q.id)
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
      setTimedOut(didTimeOut);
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

  const currentQuestion = stage === 'drill' ? sessionQuestions[qIdx] || null : null;
  const currentRecheckQ = stage === 'recheck' ? recheckQueue[recheckIdx] || null : null;
  const isWrongReviewPaused =
    stage === 'drill' &&
    currentQuestion !== null &&
    pickedOpt !== null &&
    pickedOpt !== currentQuestion.answerIndex;

  // Hard 6:00 countdown timer during active drill (auto-pauses while studying wrong-answer calibration!)
  useEffect(() => {
    if (stage !== 'drill' || !activeModule || isWrongReviewPaused) return;
    if (timeLeftSec <= 0) return;

    const timerId = window.setInterval(() => {
      setTimeLeftSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(timerId);
          return 0;
        }
        const next = prev - 1;
        if (next === 30 && !warned30sRef.current) {
          warned30sRef.current = true;
          SFX.click();
        }
        return next;
      });
    }, 1000);

    return () => window.clearInterval(timerId);
  }, [activeModule, isWrongReviewPaused, stage, timeLeftSec]);

  // Auto-lock & finalize immediately when countdown reaches 00:00
  useEffect(() => {
    if (stage !== 'drill' || !activeModule || timeLeftSec > 0 || autoSubmitRef.current) return;
    autoSubmitRef.current = true;
    const timeoutId = window.setTimeout(() => {
      SFX.ricochet();
      stopSpeech();
      const remainingIds = sessionQuestions
        .slice(pickedOpt !== null ? qIdx + 1 : qIdx)
        .filter((q) => !q.isIsomorphicRetest)
        .map((q) => q.id);
      const mergedMissed = Array.from(new Set([...wrongIds, ...remainingIds]));
      finalizeModuleAttempt(activeModule, firstPassCorrect, mergedMissed, sessionQuestions, true);
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, [
    activeModule,
    finalizeModuleAttempt,
    firstPassCorrect,
    pickedOpt,
    qIdx,
    sessionQuestions,
    stage,
    timeLeftSec,
    wrongIds,
  ]);

  const handleSelectDrillOption = useCallback(
    (optIdx: number) => {
      if (!activeModule || !currentQuestion || pickedOpt !== null) return;
      setPickedOpt(optIdx);
      const isCorrect = optIdx === currentQuestion.answerIndex;
      const correctText = currentQuestion.options[currentQuestion.answerIndex];
      const filledSentence = buildFilledSentence(currentQuestion.prompt, correctText);

      if (isCorrect) {
        SFX.hit(Math.min(5, firstPassCorrect + 2));
        if (!currentQuestion.isIsomorphicRetest) {
          setFirstPassCorrect((c) => c + 1);
        }
        recordConceptTransferPass(accountId, {
          conceptId: currentQuestion.ruleId || `${activeModule.id}:${currentQuestion.id}`,
          conceptType: 'grammar',
          modalityOrFormat: currentQuestion.formatMode || 'fill_blank',
          fingerprint: currentQuestion.fingerprint || currentQuestion.id,
          isIsomorphicRetest: Boolean(currentQuestion.isIsomorphicRetest),
        });
        speakEnglish(filledSentence, speechRate);
      } else {
        SFX.ricochet();
        if (!currentQuestion.isIsomorphicRetest) {
          setWrongIds((prev) =>
            prev.includes(currentQuestion.id) ? prev : [...prev, currentQuestion.id]
          );
        }

        // Synthesize a brand-new unseen isomorphic twin of the EXACT SAME rule (different lexicon + format + answer slot!)
        const twinItem = synthesizeIsomorphicGrammarTwin(
          {
            moduleId: activeModule.id,
            ruleId: currentQuestion.ruleId,
            lexicalKey: currentQuestion.lexicalKey,
            formatMode: currentQuestion.formatMode,
            answerIndex: currentQuestion.answerIndex,
          },
          usedFingerprintsRef.current
        );
        usedFingerprintsRef.current.add(twinItem.fingerprint);
        recordDynamicMutationServed(accountId, 1);
        const adaptedTwin = adaptParametricToActiveQuestion(twinItem, true);

        // Schedule spaced isomorphic re-test 2-3 questions ahead when enough runway remains; otherwise queue for end-of-drill isomorphic recheck!
        if (!currentQuestion.isIsomorphicRetest && qIdx + 2 < sessionQuestions.length) {
          const insertAt = Math.min(sessionQuestions.length, qIdx + 3);
          setSessionQuestions((prev) => {
            const next = [...prev];
            next.splice(insertAt, 0, adaptedTwin);
            return next;
          });
        } else {
          deferredRecheckSourcesRef.current = [...deferredRecheckSourcesRef.current, currentQuestion];
        }

        speakEnglish(filledSentence, Math.min(0.76, speechRate));
      }

      onRecordAnswer?.({
        dimension: 'grammar',
        correct: isCorrect,
        coinsBonus: isCorrect ? 120 : 0,
        wrongBounty: isCorrect
          ? undefined
          : {
              sourceType: 'grammar',
              sector: resolveSectorFromModule(activeModule),
              prompt: `${activeModule.title}：${currentQuestion.prompt}`,
              correctAnswer: correctText,
              userAnswer: currentQuestion.options[optIdx],
              ruleOrTip: `${currentQuestion.ruleHint}（${activeModule.formula}）`,
              options: [...currentQuestion.options],
              rewardCoins: 1200,
              moduleId: activeModule.id,
              ruleId: currentQuestion.ruleId,
              lexicalKey: currentQuestion.lexicalKey,
              formatMode: currentQuestion.formatMode,
            },
      });
    },
    [
      accountId,
      activeModule,
      currentQuestion,
      firstPassCorrect,
      onRecordAnswer,
      pickedOpt,
      qIdx,
      sessionQuestions.length,
      speechRate,
    ]
  );

  const handleAdvanceDrill = useCallback(() => {
    if (!activeModule || pickedOpt === null) return;
    SFX.click();
    stopSpeech();
    const isLast = qIdx + 1 >= sessionQuestions.length;
    if (!isLast) {
      setQIdx((i) => i + 1);
      setPickedOpt(null);
      setShowQuickFormula(false);
      return;
    }

    // End of drill: any late-missed or unresolved rules trigger a fresh isomorphic twin recheck (NEVER verbatim replay!)
    if (deferredRecheckSourcesRef.current.length > 0) {
      const twinQueue = deferredRecheckSourcesRef.current.map((src) => {
        const twin = synthesizeIsomorphicGrammarTwin(
          {
            moduleId: activeModule.id,
            ruleId: src.ruleId,
            lexicalKey: src.lexicalKey,
            formatMode: src.formatMode,
            answerIndex: src.answerIndex,
          },
          usedFingerprintsRef.current
        );
        usedFingerprintsRef.current.add(twin.fingerprint);
        return adaptParametricToActiveQuestion(twin, true);
      });
      recordDynamicMutationServed(accountId, twinQueue.length);
      deferredRecheckSourcesRef.current = [];
      setRecheckQueue(twinQueue);
      setRecheckIdx(0);
      setRecheckPicked(null);
      setRecheckSolvedCount(0);
      setStage('recheck');
      return;
    }

    finalizeModuleAttempt(activeModule, firstPassCorrect, wrongIds, sessionQuestions, false);
  }, [
    accountId,
    activeModule,
    finalizeModuleAttempt,
    firstPassCorrect,
    pickedOpt,
    qIdx,
    sessionQuestions,
    wrongIds,
  ]);

  const handleSelectRecheckOption = useCallback(
    (optIdx: number) => {
      if (!activeModule || !currentRecheckQ || recheckPicked !== null) return;
      setRecheckPicked(optIdx);
      const isCorrect = optIdx === currentRecheckQ.answerIndex;
      const correctText = currentRecheckQ.options[currentRecheckQ.answerIndex];
      const filledSentence = buildFilledSentence(currentRecheckQ.prompt, correctText);
      if (isCorrect) {
        SFX.hit(4);
        setRecheckSolvedCount((c) => c + 1);
        recordConceptTransferPass(accountId, {
          conceptId: currentRecheckQ.ruleId || `${activeModule.id}:${currentRecheckQ.id}`,
          conceptType: 'grammar',
          modalityOrFormat: currentRecheckQ.formatMode || 'fill_blank',
          fingerprint: currentRecheckQ.fingerprint || currentRecheckQ.id,
          isIsomorphicRetest: true,
        });
        speakEnglish(filledSentence, speechRate);
      } else {
        SFX.ricochet();
        speakEnglish(filledSentence, Math.min(0.76, speechRate));
      }
    },
    [accountId, activeModule, currentRecheckQ, recheckPicked, speechRate]
  );

  const handleAdvanceRecheck = useCallback(() => {
    if (!activeModule || !currentRecheckQ || recheckPicked === null) return;
    SFX.click();
    stopSpeech();
    const isCorrect = recheckPicked === currentRecheckQ.answerIndex;
    if (!isCorrect) {
      // Missed again during recheck: synthesize a BRAND-NEW isomorphic twin instead of re-showing the same sentence!
      const freshTwin = synthesizeIsomorphicGrammarTwin(
        {
          moduleId: activeModule.id,
          ruleId: currentRecheckQ.ruleId,
          lexicalKey: currentRecheckQ.lexicalKey,
          formatMode: currentRecheckQ.formatMode,
          answerIndex: currentRecheckQ.answerIndex,
        },
        usedFingerprintsRef.current
      );
      usedFingerprintsRef.current.add(freshTwin.fingerprint);
      recordDynamicMutationServed(accountId, 1);
      setRecheckQueue((prev) => [...prev, adaptParametricToActiveQuestion(freshTwin, true)]);
      setRecheckIdx((i) => i + 1);
      setRecheckPicked(null);
      return;
    }
    if (recheckIdx + 1 < recheckQueue.length) {
      setRecheckIdx((i) => i + 1);
      setRecheckPicked(null);
      return;
    }
    finalizeModuleAttempt(activeModule, firstPassCorrect, wrongIds, sessionQuestions, false);
  }, [
    accountId,
    activeModule,
    currentRecheckQ,
    finalizeModuleAttempt,
    firstPassCorrect,
    recheckIdx,
    recheckPicked,
    recheckQueue.length,
    sessionQuestions,
    wrongIds,
  ]);

  // Desktop keyboard shortcuts (1-4 to pick option, Enter/Space to advance after feedback)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (stage === 'drill' && currentQuestion) {
        if (pickedOpt === null && ['1', '2', '3', '4'].includes(e.key)) {
          e.preventDefault();
          handleSelectDrillOption(Number(e.key) - 1);
        } else if (pickedOpt !== null && (e.code === 'Space' || e.code === 'Enter')) {
          e.preventDefault();
          handleAdvanceDrill();
        }
      } else if (stage === 'recheck' && currentRecheckQ) {
        if (recheckPicked === null && ['1', '2', '3', '4'].includes(e.key)) {
          e.preventDefault();
          handleSelectRecheckOption(Number(e.key) - 1);
        } else if (recheckPicked !== null && (e.code === 'Space' || e.code === 'Enter')) {
          e.preventDefault();
          handleAdvanceRecheck();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    currentQuestion,
    currentRecheckQ,
    handleAdvanceDrill,
    handleAdvanceRecheck,
    handleSelectDrillOption,
    handleSelectRecheckOption,
    pickedOpt,
    recheckPicked,
    stage,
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
            ink: '#F4F6FA',
            ink2: '#9AA6B8',
            muted: '#647287',
            surface: '#10151E',
            inset: '#0C1018',
            rim: 'rgba(255, 255, 255, 0.08)',
            accent: '#E2B86B',
            accentGold: '#F0CF8E',
            accentSoft: 'rgba(226, 184, 107, 0.12)',
            accentRim: 'rgba(226, 184, 107, 0.34)',
            okColor: '#2dd48a',
            okBg: 'rgba(45, 212, 138, 0.11)',
            warnColor: '#FDE68A',
            warnBg: '#131B29',
            warnRim: 'rgba(245, 158, 11, 0.38)',
            trackBg: 'rgba(255, 255, 255, 0.08)',
            pillBg: 'rgba(255, 255, 255, 0.04)',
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
                  gap: 8,
                  padding: '15px 16px',
                  borderRadius: 12,
                  background: isNext ? theme.accentSoft : theme.surface,
                  border: `1px solid ${
                    isNext ? theme.accent : cleared ? `${theme.okColor}44` : theme.rim
                  }`,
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
                        color: isNext ? theme.accent : theme.ink2,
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
                        border: `1px solid ${theme.rim}`,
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
                        padding: '2px 8px',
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

                {/* 3-Second Formula Preview */}
                <div
                  style={{
                    fontSize: 12.2,
                    color: theme.ink2,
                    lineHeight: 1.48,
                    padding: '7px 9px',
                    borderRadius: 8,
                    background: theme.inset,
                    border: `1px solid ${theme.rim}`,
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                  }}
                >
                  {mod.formula}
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

  // ==================== VIEW 2: 3-SECOND FORMULA CARD ====================
  if (stage === 'formula') {
    const prog = masteryMap[activeModule.id];
    return (
      <div
        id="grammar-formula-stage"
        className={`grammar-formula-card ${isStarlight ? 'is-starlight' : 'is-tactical'}`}
        style={{
          maxWidth: 780,
          margin: '0 auto',
          width: '100%',
          padding: '22px 22px 24px',
          borderRadius: 14,
          background: theme.surface,
          border: `1px solid ${theme.rim}`,
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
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
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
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

        <div>
          <div style={{ fontSize: 12.5, color: theme.ink2, marginBottom: 4 }}>{activeModule.codename}</div>
          <h2 style={{ fontSize: 23, margin: 0, color: theme.ink, letterSpacing: '-0.01em' }}>
            {activeModule.title}
          </h2>
        </div>

        {/* 3-Second Core Formula Box */}
        <div
          style={{
            padding: '16px 18px',
            borderRadius: 12,
            background: theme.inset,
            border: `1px solid ${theme.accentRim}`,
            borderLeft: `3.5px solid ${theme.accent}`,
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
        >
          <div
            style={{
              fontSize: 12,
              fontWeight: 700,
              color: theme.accent,
              letterSpacing: '0.04em',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <IconBolt size={13} /> 3 秒核心口诀公式
          </div>
          <div style={{ fontSize: 16.5, fontWeight: 800, color: theme.ink, lineHeight: 1.55 }}>
            {activeModule.formula}
          </div>
        </div>

        {/* 2 Authentic Example Sentences with Audio Playback */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: 12.5, fontWeight: 700, color: theme.ink2 }}>高频实战例句（点击听标准发音）</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {activeModule.examples.map((ex, i) => (
              <div
                key={`ex-${i}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '11px 14px',
                  borderRadius: 10,
                  background: theme.inset,
                  border: `1px solid ${theme.rim}`,
                }}
              >
                <span style={{ fontSize: 14.5, fontWeight: 600, color: theme.ink, lineHeight: 1.5 }}>
                  <span style={{ fontFamily: 'var(--font-mono)', color: theme.accent, marginRight: 8 }}>
                    0{i + 1}
                  </span>
                  {ex}
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ minHeight: 36, minWidth: 36, padding: '4px 10px', flexShrink: 0 }}
                  onClick={() => speakEnglish(ex, speechRate)}
                  aria-label="播放例句发音"
                >
                  <IconHeadphones size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Common Trap Warning */}
        <div
          style={{
            padding: '12px 15px',
            borderRadius: 10,
            background: theme.warnBg,
            border: `1px solid ${theme.warnRim}`,
            borderLeft: `3px solid ${isStarlight ? '#C97A18' : '#f59e0b'}`,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 800, color: theme.warnColor }}>最易踩坑预警</div>
          <div style={{ fontSize: 13.5, color: theme.ink, lineHeight: 1.5 }}>{activeModule.trapWarning}</div>
        </div>

        {/* Sole Primary CTA + Prominent 5-Min Hard Countdown Notice */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, paddingTop: 4 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span
              className="tag"
              style={{
                background: theme.accentSoft,
                border: `1px solid ${theme.accentRim}`,
                color: theme.accentGold,
                fontFamily: 'var(--font-mono)',
                fontWeight: 700,
              }}
            >
              <Clock size={12} /> 限时 6 分钟 · 到时自动锁定交卷 · 双卷变式防背
            </span>
            <span style={{ fontSize: 12.2, color: theme.ink2 }}>
              共 {activeModule.questions.length} 关 · 正确率 ≥ {passThresholdPct}% 即刻打通本阶（解析定格时暂停计时）
            </span>
          </div>
          <button
            id="btn-grammar-start-drill"
            type="button"
            className="btn btn-primary"
            style={{ minHeight: 48, padding: '10px 24px', fontSize: 15 }}
            onClick={startModuleDrill}
          >
            <IconBolt size={16} /> 开始 {activeModule.questions.length} 关限时特训（6:00）
          </button>
        </div>
      </div>
    );
  }

  // ==================== VIEW 3: 8-QUESTION 4-CHOICE KEYCAP DRILL / RECHECK LOOP ====================
  if ((stage === 'drill' && currentQuestion) || (stage === 'recheck' && currentRecheckQ)) {
    const isRecheck = stage === 'recheck';
    const activeQ = (isRecheck ? currentRecheckQ : currentQuestion)!;
    const activePicked = isRecheck ? recheckPicked : pickedOpt;
    const isAnswered = activePicked !== null;
    const isCorrect = isAnswered && activePicked === activeQ.answerIndex;
    const totalCount = isRecheck ? recheckQueue.length : sessionQuestions.length || activeModule.questions.length;
    const currentNum = (isRecheck ? recheckIdx : qIdx) + 1;
    const correctAnswerText = activeQ.options[activeQ.answerIndex];
    const filledSentence = buildFilledSentence(activeQ.prompt, correctAnswerText);
    const timePct = Math.max(0, Math.min(100, (timeLeftSec / GRAMMAR_DRILL_LIMIT_SEC) * 100));
    const timerStateCls = isWrongReviewPaused
      ? 'is-paused'
      : timeLeftSec <= 36
        ? 'is-critical'
        : timeLeftSec <= 90
          ? 'is-warn'
          : '';
    const timerStatusLabel = isWrongReviewPaused
      ? '解析暂停中 · 吃透公式后继续计时'
      : timeLeftSec <= 36
        ? '最后 36 秒 · 到时自动锁定交卷'
        : timeLeftSec <= 90
          ? '剩余不足 2 分钟 · 请抓紧核对'
          : '双卷防背变式 · 标准限时 6 分钟';

    return (
      <div
        id={isRecheck ? 'grammar-recheck-stage' : 'grammar-drill-stage'}
        className={`grammar-formula-card ${isStarlight ? 'is-starlight' : 'is-tactical'}`}
        style={{
          maxWidth: 780,
          margin: '0 auto',
          width: '100%',
          padding: '20px 20px 22px',
          borderRadius: 14,
          background: theme.surface,
          border: `1px solid ${theme.rim}`,
          display: 'flex',
          flexDirection: 'column',
          gap: 15,
        }}
      >
        {/* Prominent Sticky 5:00 Countdown Banner (#grammar-drill-timer-bar) */}
        {!isRecheck && (
          <div
            id="grammar-drill-timer-bar"
            className={`mission-timer-bar ${timerStateCls}`}
            role="timer"
            aria-live="polite"
          >
            <div className="mission-timer-row">
              <div className="mission-timer-clock">
                <Clock size={16} />
                <span>
                  剩余 <strong>{formatMmSs(timeLeftSec)}</strong> / {formatMmSs(GRAMMAR_DRILL_LIMIT_SEC)}
                </span>
              </div>
              <span className="mission-timer-status">{timerStatusLabel}</span>
            </div>
            <div className="mission-timer-track">
              <div className="mission-timer-fill" style={{ width: `${timePct}%` }} />
            </div>
          </div>
        )}

        {/* Top Progress Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ minHeight: 36 }}
            onClick={() => {
              SFX.click();
              stopSpeech();
              setStage('formula');
            }}
          >
            ← 返回公式卡
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span
              className="tag"
              style={{
                background: isRecheck || activeQ.isIsomorphicRetest ? theme.warnBg : theme.accentSoft,
                border: `1px solid ${isRecheck || activeQ.isIsomorphicRetest ? theme.warnRim : theme.accentRim}`,
                color: isRecheck || activeQ.isIsomorphicRetest ? theme.warnColor : theme.accentGold,
                fontWeight: 700,
              }}
            >
              {isRecheck || activeQ.isIsomorphicRetest
                ? '同源变式复检 · 规则迁移验证'
                : `${activeModule.gradeLabel} · ${activeModule.title}`}
            </span>
            {activeQ.formatMode && activeQ.formatMode !== 'fill_blank' && (
              <span
                className="tag"
                style={{
                  background: theme.pillBg,
                  color: theme.ink2,
                  fontSize: 11,
                }}
              >
                {activeQ.formatMode === 'mini_dialogue'
                  ? '情景对话'
                  : activeQ.formatMode === 'polarity_flip'
                    ? '句式变换'
                    : '慧眼纠错'}
              </span>
            )}
            <span
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 13,
                fontWeight: 800,
                color: theme.ink,
              }}
            >
              {currentNum} / {totalCount}
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ minHeight: 34, padding: '4px 10px', fontSize: 12 }}
              onClick={() => setShowQuickFormula((v) => !v)}
            >
              {showQuickFormula ? '收起口诀' : '看口诀'}
            </button>
          </div>
        </div>

        {/* Thin Progress Track */}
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

        {/* Optional Quick Formula Drawer */}
        {showQuickFormula && (
          <div
            style={{
              padding: '10px 13px',
              borderRadius: 9,
              background: theme.inset,
              border: `1px solid ${theme.accentRim}`,
              fontSize: 12.8,
              color: theme.ink2,
              lineHeight: 1.5,
            }}
          >
            <strong style={{ color: theme.accent, marginRight: 6 }}>核心口诀：</strong>
            {activeModule.formula}
          </div>
        )}

        {/* Question Prompt Surface */}
        <div
          className="v13-question-surface"
          style={{
            padding: '20px 18px',
            borderRadius: 12,
            background: theme.inset,
            border: `1px solid ${theme.rim}`,
            fontSize: 18.5,
            fontWeight: 700,
            color: theme.ink,
            lineHeight: 1.65,
          }}
        >
          {renderHighlightedPrompt(
            activeQ.prompt,
            isAnswered ? correctAnswerText : null,
            isAnswered ? isCorrect : null,
            isStarlight
          )}
        </div>

        {/* 4-Choice A/B/C/D Keycap Grid */}
        <div className="option-grid" style={{ gap: 10 }}>
          {activeQ.options.map((opt, idx) => {
            let cls = 'v13-option-btn option-btn';
            if (isAnswered) {
              if (idx === activeQ.answerIndex) cls += ' correct';
              else if (idx === activePicked) cls += ' wrong';
            }
            return (
              <button
                key={`${activeQ.id}-opt-${idx}`}
                id={`grammar-opt-${idx}`}
                type="button"
                className={cls}
                disabled={isAnswered}
                onClick={() =>
                  isRecheck ? handleSelectRecheckOption(idx) : handleSelectDrillOption(idx)
                }
              >
                <span className="opt-keycap option-key">{String.fromCharCode(65 + idx)}</span>
                <span>{opt}</span>
              </button>
            );
          })}
        </div>

        {/* Answer Feedback (STRICT MANUAL CONFIRM ON WRONG ANSWER — NEVER AUTO-ADVANCES!) */}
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
              <strong
                style={{
                  fontSize: 15,
                  color: isCorrect ? theme.okColor : theme.warnColor,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                {isCorrect ? (
                  <>
                    <IconCheck size={16} color={theme.okColor} />
                    <span>{isRecheck ? '复检秒杀成功！' : '精准命中！'} 正确填入：{correctAnswerText}</span>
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

            <div
              style={{
                fontSize: 12.6,
                color: theme.ink2,
                padding: '7px 10px',
                borderRadius: 8,
                background: isStarlight ? 'rgba(255,255,255,0.68)' : 'rgba(9, 12, 17, 0.55)',
                border: `1px solid ${theme.rim}`,
              }}
            >
              <strong style={{ color: theme.accent, marginRight: 6 }}>速记口诀：</strong>
              {activeQ.ruleHint} · {activeModule.formula}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: 2 }}>
              <button
                id="btn-grammar-next-q"
                type="button"
                className="btn btn-primary"
                style={{ minHeight: 44, padding: '8px 20px', fontWeight: 800 }}
                onClick={isRecheck ? handleAdvanceRecheck : handleAdvanceDrill}
              >
                {isRecheck
                  ? isCorrect
                    ? recheckIdx + 1 < recheckQueue.length
                      ? '已吃透，下一复检项 →'
                      : '复检全部清零 · 查看结算 →'
                    : '记住了，稍后再秒杀这一句 →'
                  : isCorrect
                    ? qIdx + 1 < totalCount
                      ? '下一关 →'
                      : wrongIds.length > 0
                        ? `进入脱靶项复检 (${wrongIds.length}) →`
                        : '查看本阶结算 →'
                    : qIdx + 1 < totalCount
                      ? '已吃透，下一关 →'
                      : `已吃透，进入复检 (${wrongIds.length}) →`}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== VIEW 4: MODULE COMPLETION SUMMARY ====================
  const passed = Boolean(attemptResult?.passed);
  const accuracy = attemptResult?.accuracy ?? 0;
  const elapsedSec = Math.max(0, GRAMMAR_DRILL_LIMIT_SEC - timeLeftSec);
  const totalAttemptedCount = sessionQuestions.length || activeModule.questions.length;

  return (
    <div
      id="grammar-summary-stage"
      className={`grammar-formula-card ${isStarlight ? 'is-starlight' : 'is-tactical'}`}
      style={{
        maxWidth: 720,
        margin: '0 auto',
        width: '100%',
        padding: '26px 24px',
        borderRadius: 14,
        background: theme.surface,
        border: `1px solid ${passed ? `${theme.okColor}55` : theme.rim}`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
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
              background: timedOut ? theme.warnBg : theme.pillBg,
              color: timedOut ? theme.warnColor : theme.ink2,
            }}
          >
            <Clock size={11} /> {timedOut ? '到时自动交卷 · 06:00' : `用时 ${formatMmSs(elapsedSec)}`}
          </span>
        </div>
        <h2 style={{ fontSize: 24, margin: '6px 0 4px', color: theme.ink }}>
          {passed
            ? attemptResult?.all20NewlyCompleted
              ? '20 阶语法构装大满贯全部打通！'
              : `本阶打通：${activeModule.title}`
            : timedOut
              ? `倒计时归零自动锁定交卷（首轮 ${accuracy}%，达标线 ${passThresholdPct}%）`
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
