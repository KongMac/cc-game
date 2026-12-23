import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  MapPin,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Swords,
  Target,
  Trophy,
  Volume2,
  X,
} from 'lucide-react';
import { getDeltaMapSpec, getDeltaWeatherSpec } from '../data/battlefieldMaps';
import {
  DEFAULT_PARENT_EXAM_CONFIG,
  PASS_SCORE_OPTIONS,
  getDifficultyTuning,
  getGamePlayMixProfile,
  loadTournamentState,
  updateParentExamConfig,
  type CombatDifficultyId,
  type ParentExamConfig,
  type PassScoreThreshold,
  type PendingWrongWordItem,
  type TournamentGoalStatus,
  type TournamentPhaseEvaluation,
  type TournamentPhaseSpec,
  type TournamentProgressState,
} from '../data/examTournamentEngine';
import { getSprintGrammarSummary } from '../data/grammarMasteryEngine';
import { loadRegionStudyProfile } from '../data/regionCurriculumMap';
import {
  getUnitMissionOverview,
  loadUnitMissionTimeLimitMin,
} from '../data/unitFullMissionEngine';
import { VOCAB_LIST } from '../data/vocab';
import type { PlayerState, SectorId } from '../types/game';
import { SFX, speakEnglish, stopSpeech } from '../utils/sound';
import { splitSyllables } from '../utils/syllables';
import { IconBook, IconCheck, IconCrosshair, IconLock, IconStarlight } from './UiIcons';

export type { PendingWrongWordItem };

export interface ExamTournamentModalProps {
  open: boolean;
  onClose: () => void;
  accountId: string;
  playerState: PlayerState;
  evaluations: TournamentPhaseEvaluation[];
  pendingWrongWords: PendingWrongWordItem[];
  regionLabel?: string;
  onLaunchPhaseMission: (phase: TournamentPhaseSpec) => void;
  onOpenDailyPlan: (dim?: string) => void;
  onOpenGrammar?: () => void;
  onOpenUnitFullMission?: (sectorId: SectorId) => void;
  onWrongWordsCleared: (wordIds: string[]) => void;
}

export interface ParentTournamentConfigPanelProps {
  accountId: string;
  config?: ParentExamConfig;
  onConfigChange?: (next: ParentExamConfig, state: TournamentProgressState) => void;
}

export interface ParentTournamentSummaryProps {
  evaluations: TournamentPhaseEvaluation[];
  regionLabel?: string;
  accountId?: string;
  onConfigChange?: (next: ParentExamConfig, state: TournamentProgressState) => void;
}

interface RevengeQuestion {
  wordId: string;
  mode: 'zh2en' | 'en2zh';
  silentBeforeAnswer: boolean;
  word: string;
  meaning: string;
  phonetic?: string;
  example?: string;
  prompt: string;
  options: string[];
  answerIndex: number;
}

interface RevengeFeedback {
  ok: boolean;
  chosenIdx: number;
  correctText: string;
  nextClearedIds: string[];
  nextStillMissed: PendingWrongWordItem[];
}

const DIFFICULTY_OPTIONS: CombatDifficultyId[] = ['relaxed', 'standard', 'hardcore'];

function deterministicShuffle<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  for (let i = arr.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function formatSyllableGuide(word: string): string | null {
  const clean = word.trim();
  if (!/^[a-zA-Z-]{4,}$/.test(clean)) return null;
  const parts = splitSyllables(clean);
  return parts.length >= 2 ? parts.join(' · ') : null;
}

function buildRevengeQuestions(
  batch: PendingWrongWordItem[],
  allPending: PendingWrongWordItem[],
  roundNonce: number
): RevengeQuestion[] {
  const fallbackWords = VOCAB_LIST.slice(0, 60);

  return batch.map((item, idx) => {
    const mode: 'zh2en' | 'en2zh' = idx % 2 === 0 ? 'zh2en' : 'en2zh';
    const correctText = mode === 'zh2en' ? item.word : item.meaning;
    const distractorPool: string[] = [];
    const seen = new Set<string>([correctText.trim().toLowerCase()]);

    const tryPush = (candidate: string) => {
      const clean = candidate.trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      distractorPool.push(clean);
    };

    for (const other of allPending) {
      if (other.id === item.id) continue;
      tryPush(mode === 'zh2en' ? other.word : other.meaning);
      if (distractorPool.length >= 3) break;
    }

    if (distractorPool.length < 3) {
      const shuffledFallback = deterministicShuffle(
        fallbackWords,
        `${item.id}-${item.word}-${roundNonce}`
      );
      for (const w of shuffledFallback) {
        tryPush(mode === 'zh2en' ? w.word : w.zh);
        if (distractorPool.length >= 3) break;
      }
    }

    const padded = distractorPool.slice(0, 3);
    while (padded.length < 3) {
      padded.push(mode === 'zh2en' ? `target-${padded.length + 1}` : `备选词义 ${padded.length + 1}`);
    }

    const rawOptions = deterministicShuffle(
      [correctText, ...padded],
      `opt-${item.id}-${mode}-${roundNonce}`
    );
    const answerIndex = Math.max(0, rawOptions.indexOf(correctText));

    return {
      wordId: item.id,
      mode,
      silentBeforeAnswer: mode === 'zh2en',
      word: item.word,
      meaning: item.meaning,
      phonetic: item.phonetic,
      example: item.example,
      prompt: mode === 'zh2en' ? item.meaning : item.word,
      options: rawOptions,
      answerIndex,
    };
  });
}

const CHILD_SKILL_NAMES: Record<string, string> = {
  vocab: '词弹精准',
  grammar: '战术构装',
  listening: '声呐破译',
  reading: '情报解译',
  writing: '战地电报',
};

const CHILD_PHASE_SUBTITLES: Record<number, string> = {
  1: '赛季行动：沧澜星区新兵摸底闯关',
  2: '赛季行动：翠岭溪谷战术构装攻坚',
  3: '赛季行动：星港基地声呐密文突围',
  4: '赛季行动：赤沙古城精英锦标挑战',
  5: '赛季行动：极光科研站巅峰总决战',
};

function sanitizeChildTournamentText(raw: string): string {
  return raw
    .replace(/等价考试[：:]\s*/g, '赛季行动：')
    .replace(/本区县近\s*3\s*年全真模拟考|近\s*3\s*年全真模拟考|全真模拟考/g, '星域精英锦标挑战')
    .replace(/期末综合大考\/国际高中模考|期末综合大考|国际高中模考|国际高中/g, '巅峰赛季总决赛')
    .replace(/单元测试|单元测/g, '星区清缴')
    .replace(/历史错题清零|错题清零/g, '暗影悬赏清零')
    .replace(/错题复仇校准赛|错题靶向校准赛|复仇校准/g, '暗影悬赏清零赛')
    .replace(/历史错题|错题/g, '暗影悬赏')
    .replace(/核心词汇掌握/g, '核心词弹掌握')
    .replace(/核心词汇辨义专项/g, '词弹精准专项')
    .replace(/核心词汇|课标核心词汇/g, '核心词弹')
    .replace(/语法与句型专项考|语法与句型专项训练|语法与句型|语法专项|语法/g, '战术构装')
    .replace(/听力与完形专项考|听力与完形|听力理解|听力/g, '声呐破译')
    .replace(/完形填空|完形/g, '密文补全')
    .replace(/阅读\/写作专项|阅读理解|阅读/g, '情报解译')
    .replace(/作文表达|作文|写作/g, '战地电报')
    .replace(/6维综合专项|六维全科|全科/g, '六维战力')
    .replace(/期末五大板块|期末五大必考板块|期末/g, '五大核心战力')
    .replace(/人教版新版\s*PEP(?:[（(][^）)]*[）)])?|外研版新版(?:[（(][^）)]*[）)])?|译林版新版(?:[（(][^）)]*[）)])?/g, '专属星域频道')
    .replace(/人教版|外研版|译林版|沪教版|北师大版|冀教版|新课标|PEP|教材/gi, '星域频道')
    .replace(/(?:星域频道|专属星域频道)[^·\s]*(?:[（(][^）)]*[）)])?/g, '专属星域频道')
    .replace(/海淀真题|海淀卷|过往真题|本地真题|真题|考纲|中考|高考|战考|模考|模拟考|考试/g, '赛季闯关')
    .replace(/学习与竞赛目标/g, '星区闯关目标')
    .replace(/学习目标|学习/g, '行动任务')
    .replace(/复习/g, '弹道复盘')
    .replace(/预习/g, '前哨侦察')
    .replace(/突击/g, '极速冲榜')
    .replace(/答题/g, '解码');
}

function formatChildRegionTag(raw: string): string {
  const parts = raw
    .split(/\s*[·•]\s*/)
    .map((p) => p.trim())
    .filter(Boolean);
  const locationParts = parts.filter(
    (p) => !/(人教|外研|译林|沪教|北师|冀教|PEP|新课标|教材|新版|真题|考纲|考试)/i.test(p)
  );
  if (locationParts.length > 0) {
    return `${locationParts.join(' · ')} · 专属星域频道`;
  }
  return '专属星域频道';
}

function getGoalProgressPct(goal: TournamentGoalStatus): number {
  if (goal.completed) return 100;
  if (goal.target <= 0) return goal.completed ? 100 : 0;
  return Math.max(0, Math.min(100, Math.round((goal.current / goal.target) * 100)));
}

function formatGoalCounter(goal: TournamentGoalStatus): string {
  if (goal.kind === 'wrong_cleared') {
    return goal.completed ? '已清零 ✓' : `待清 ${Math.max(1, goal.target - goal.current)} 项`;
  }
  if (goal.kind === 'combat_tournament') {
    return goal.completed ? '已通关 ✓' : `${goal.current}/${goal.target}`;
  }
  return `${goal.current}/${goal.target}`;
}

function getGradeBadgeColor(grade: TournamentPhaseEvaluation['examGrade']): string {
  switch (grade) {
    case 'S':
      return '#facc15';
    case 'A':
      return '#2dd48a';
    case 'B+':
      return '#38bdf8';
    case 'B':
      return '#a78bfa';
    default:
      return '#f59e0b';
  }
}

export function ExamTournamentModal({
  open,
  onClose,
  accountId,
  playerState,
  evaluations,
  pendingWrongWords,
  regionLabel,
  onLaunchPhaseMission,
  onOpenDailyPlan,
  onOpenGrammar,
  onOpenUnitFullMission,
  onWrongWordsCleared,
}: ExamTournamentModalProps) {
  const [view, setView] = useState<'phases' | 'revenge'>('phases');
  const [revengeBatch, setRevengeBatch] = useState<PendingWrongWordItem[]>([]);
  const [revengeQuestions, setRevengeQuestions] = useState<RevengeQuestion[]>([]);
  const [revengeIdx, setRevengeIdx] = useState(0);
  const [revengeFeedback, setRevengeFeedback] = useState<RevengeFeedback | null>(null);
  const [sessionClearedIds, setSessionClearedIds] = useState<string[]>([]);
  const [stillMissed, setStillMissed] = useState<PendingWrongWordItem[]>([]);
  const [revengeDone, setRevengeDone] = useState(false);
  const [roundNonce, setRoundNonce] = useState(1);

  const advanceTimerRef = useRef<number | null>(null);
  const reportedIdsRef = useRef<Set<string>>(new Set());

  const speechRate = playerState.speechRate || 0.9;

  const clearTimer = useCallback(() => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
  }, []);

  const flushClearedIds = useCallback(
    (ids: string[]) => {
      const fresh = ids.filter((id) => !reportedIdsRef.current.has(id));
      if (fresh.length === 0) return;
      for (const id of fresh) reportedIdsRef.current.add(id);
      onWrongWordsCleared(fresh);
    },
    [onWrongWordsCleared]
  );

  const handleModalClose = useCallback(() => {
    clearTimer();
    stopSpeech();
    if (sessionClearedIds.length > 0) {
      flushClearedIds(sessionClearedIds);
    }
    setView('phases');
    setRevengeFeedback(null);
    setRevengeDone(false);
    onClose();
  }, [clearTimer, flushClearedIds, onClose, sessionClearedIds]);

  const handleGotoGrammar = useCallback(() => {
    SFX.click();
    handleModalClose();
    if (onOpenGrammar) {
      onOpenGrammar();
    } else {
      window.dispatchEvent(new CustomEvent('apex-open-grammar'));
    }
  }, [handleModalClose, onOpenGrammar]);

  const startRevengeRound = useCallback(
    (sourceWords: PendingWrongWordItem[]) => {
      const batch = sourceWords.slice(0, 5);
      if (batch.length === 0) return;
      clearTimer();
      stopSpeech();
      const nextNonce = roundNonce + 1;
      setRoundNonce(nextNonce);
      setRevengeBatch(batch);
      setRevengeQuestions(buildRevengeQuestions(batch, pendingWrongWords, nextNonce));
      setRevengeIdx(0);
      setRevengeFeedback(null);
      setSessionClearedIds([]);
      setStillMissed([]);
      setRevengeDone(false);
      setView('revenge');
    },
    [clearTimer, pendingWrongWords, roundNonce]
  );

  const currentRevengeQ = revengeQuestions[revengeIdx];

  const proceedRevengeStep = useCallback(
    (nextCleared: string[], nextMissed: PendingWrongWordItem[]) => {
      clearTimer();
      stopSpeech();
      if (revengeIdx + 1 >= revengeQuestions.length) {
        setRevengeFeedback(null);
        setRevengeDone(true);
        if (nextCleared.length > 0) {
          flushClearedIds(nextCleared);
          SFX.extractSuccess();
        }
      } else {
        setRevengeFeedback(null);
        setRevengeIdx((prev) => prev + 1);
      }
      setSessionClearedIds(nextCleared);
      setStillMissed(nextMissed);
    },
    [clearTimer, flushClearedIds, revengeIdx, revengeQuestions.length]
  );

  const handleChooseRevengeOption = useCallback(
    (optIdx: number) => {
      if (!currentRevengeQ || revengeFeedback || revengeDone) return;
      const ok = optIdx === currentRevengeQ.answerIndex;
      const correctText = currentRevengeQ.options[currentRevengeQ.answerIndex] || '';
      const currentItem = revengeBatch[revengeIdx];

      const nextCleared =
        ok && !sessionClearedIds.includes(currentRevengeQ.wordId)
          ? [...sessionClearedIds, currentRevengeQ.wordId]
          : sessionClearedIds;
      const nextMissed =
        !ok && currentItem && !stillMissed.some((m) => m.id === currentItem.id)
          ? [...stillMissed, currentItem]
          : stillMissed;

      setSessionClearedIds(nextCleared);
      setStillMissed(nextMissed);

      if (ok) {
        SFX.hit(Math.min(nextCleared.length, 5));
        if (currentRevengeQ.silentBeforeAnswer) {
          speakEnglish(currentRevengeQ.word, speechRate);
        }
      } else {
        SFX.ricochet();
        speakEnglish(currentRevengeQ.word, Math.min(0.75, speechRate));
      }

      setRevengeFeedback({
        ok,
        chosenIdx: optIdx,
        correctText,
        nextClearedIds: nextCleared,
        nextStillMissed: nextMissed,
      });

      // Snappy auto-advance ONLY on correct; WRONG answers strictly hold until manual calibration confirm!
      if (ok) {
        clearTimer();
        advanceTimerRef.current = window.setTimeout(() => {
          proceedRevengeStep(nextCleared, nextMissed);
        }, 900);
      }
    },
    [
      clearTimer,
      currentRevengeQ,
      proceedRevengeStep,
      revengeBatch,
      revengeDone,
      revengeFeedback,
      revengeIdx,
      sessionClearedIds,
      speechRate,
      stillMissed,
    ]
  );

  useEffect(() => {
    if (!open) {
      clearTimer();
      stopSpeech();
      reportedIdsRef.current.clear();
    }
    return () => {
      clearTimer();
      stopSpeech();
    };
  }, [clearTimer, open]);

  // Anti-spoiler audio on revenge question load: silent for zh->en, spoken for en->zh
  useEffect(() => {
    if (!open || view !== 'revenge' || !currentRevengeQ || revengeDone) {
      stopSpeech();
      return;
    }
    stopSpeech();
    if (!currentRevengeQ.silentBeforeAnswer) {
      speakEnglish(currentRevengeQ.word, speechRate);
    }
    return () => stopSpeech();
  }, [currentRevengeQ, open, revengeDone, revengeIdx, speechRate, view]);

  // Keyboard shortcuts: Esc to close, 1-4 to pick option, Space/Enter to confirm calibration
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        handleModalClose();
        return;
      }
      if (view !== 'revenge' || revengeDone) return;

      if (revengeFeedback && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault();
        SFX.click();
        proceedRevengeStep(revengeFeedback.nextClearedIds, revengeFeedback.nextStillMissed);
        return;
      }

      if (!revengeFeedback && currentRevengeQ) {
        const num = Number(e.key);
        if (num >= 1 && num <= currentRevengeQ.options.length) {
          e.preventDefault();
          handleChooseRevengeOption(num - 1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    currentRevengeQ,
    handleChooseRevengeOption,
    handleModalClose,
    open,
    proceedRevengeStep,
    revengeDone,
    revengeFeedback,
    view,
  ]);

  const clearedCount = useMemo(
    () => evaluations.filter((e) => e.completed).length,
    [evaluations]
  );

  const activePhaseIndex = useMemo(() => {
    const firstUnlockedIncomplete = evaluations.findIndex((e) => e.unlocked && !e.completed);
    if (firstUnlockedIncomplete >= 0) return firstUnlockedIncomplete;
    return Math.max(0, evaluations.length - 1);
  }, [evaluations]);

  if (!open) return null;

  const totalPendingWrong = pendingWrongWords.length;
  const activeEval = evaluations[activePhaseIndex] || evaluations[0];
  const passBar = activeEval?.passScoreThreshold ?? DEFAULT_PARENT_EXAM_CONFIG.passScoreThreshold;
  const diffId = activeEval?.combatDifficulty ?? DEFAULT_PARENT_EXAM_CONFIG.combatDifficulty;
  const diffTuning = getDifficultyTuning(diffId);
  const mixFinalEnabled =
    activeEval?.mixFinalExamInUnitTests ?? DEFAULT_PARENT_EXAM_CONFIG.mixFinalExamInUnitTests;
  const unitRecords = activeEval?.unitExamRecords || [];
  const examSections = activeEval?.examSections || [];
  const passedUnitsCount = activeEval?.passedUnitsCount ?? 0;
  const totalUnitsCount = activeEval?.totalUnitsCount ?? unitRecords.length;
  const examPaperTotalScore = examSections.reduce((sum, s) => sum + s.score, 0);
  const studyMode = loadRegionStudyProfile(accountId).studyMode;
  const grammarSummary = getSprintGrammarSummary(accountId, passBar);
  const sprintGrammarIncomplete =
    studyMode === 'sprint' && !grammarSummary.isAllPre8aAnd8aComplete;

  return (
    <div id="exam-tournament-modal" className="wpicker-backdrop" onClick={handleModalClose}>
      <div
        className="wpicker-modal"
        style={{
          width: 'min(940px, 100%)',
          maxHeight: 'min(92dvh, 860px)',
          background: '#0f1724',
          borderColor:
            view === 'revenge' ? 'rgba(245, 158, 11, 0.62)' : 'rgba(56, 189, 248, 0.5)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="wpicker-header">
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span className="tag tag-cyan">
                <Trophy size={12} /> 赛季闯关 · 战区晋级图
              </span>
              <span className="tag tag-amber" style={{ fontFamily: 'var(--font-mono)' }}>
                战区评级 ≥{passBar}
              </span>
              <span className="tag" style={{ color: '#bae6fd', border: '1px solid rgba(56, 189, 248, 0.35)' }}>
                难度：{diffTuning.label}
              </span>
              {mixFinalEnabled && (
                <span className="tag tag-emerald">高阶精英任务已开启</span>
              )}
              {regionLabel && (
                <span className="tag">
                  <MapPin size={11} /> {formatChildRegionTag(regionLabel)}
                </span>
              )}
            </div>
            <h2 style={{ fontSize: 18, color: '#f8fafc', marginTop: 5 }}>
              {view === 'revenge'
                ? '暗影悬赏清零赛 · 弹道精准校准'
                : '完成本星区闯关任务 · 解锁下一高阶战区'}
            </h2>
          </div>

          <button
            id="btn-close-tournament-modal"
            type="button"
            className="hud-icon-btn"
            style={{ minWidth: 42, minHeight: 42 }}
            onClick={handleModalClose}
            aria-label="关闭赛季晋级图"
          >
            <X size={16} />
          </button>
        </div>

        {/* Summary KPI Strip */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
            padding: '8px 12px',
            borderRadius: 10,
            background: '#131b29',
            border: '1px solid rgba(148, 163, 184, 0.18)',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: 12.5 }}>
            <span style={{ color: '#e2e8f0', fontVariantNumeric: 'tabular-nums' }}>
              已通关{' '}
              <strong style={{ color: '#2dd48a', fontFamily: 'var(--font-mono)' }}>
                {clearedCount}/{evaluations.length}
              </strong>{' '}
              阶段
            </span>
            <span style={{ color: 'var(--text-muted)' }}>·</span>
            <span style={{ color: '#e2e8f0', fontVariantNumeric: 'tabular-nums' }}>
              星区清缴{' '}
              <strong style={{ color: '#38bdf8', fontFamily: 'var(--font-mono)' }}>
                {passedUnitsCount}/{totalUnitsCount}
              </strong>
            </span>
            <span style={{ color: 'var(--text-muted)' }}>·</span>
            <span style={{ color: '#e2e8f0', fontVariantNumeric: 'tabular-nums' }}>
              待清悬赏{' '}
              <strong
                style={{
                  color: totalPendingWrong === 0 ? '#2dd48a' : '#f59e0b',
                  fontFamily: 'var(--font-mono)',
                }}
              >
                {totalPendingWrong} 项
              </strong>
            </span>
            <span className="tag" style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5 }}>
              {playerState.callsign || accountId}
            </span>
          </div>

          {view === 'revenge' ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ minHeight: 40 }}
              onClick={() => {
                SFX.click();
                clearTimer();
                stopSpeech();
                if (sessionClearedIds.length > 0) flushClearedIds(sessionClearedIds);
                setView('phases');
              }}
            >
              <ArrowLeft size={13} /> 返回战区晋级图
            </button>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
              {evaluations.map((ev, i) => (
                <span
                  key={ev.spec.id}
                  className="tag"
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 11,
                    background: ev.completed
                      ? 'rgba(45, 212, 138, 0.2)'
                      : ev.unlocked
                        ? 'rgba(56, 189, 248, 0.22)'
                        : 'rgba(255, 255, 255, 0.05)',
                    color: ev.completed ? '#6ee7b7' : ev.unlocked ? '#7dd3fc' : '#64748b',
                    border:
                      i === activePhaseIndex
                        ? '1px solid rgba(56, 189, 248, 0.65)'
                        : '1px solid transparent',
                  }}
                >
                  {ev.completed ? '✓' : ev.unlocked ? `P${ev.spec.phaseNumber}` : `🔒${ev.spec.phaseNumber}`}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Scrollable Content Body */}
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
          {/* ==================== VIEW 1: SECTOR MATRIX + 5-PHASE STEPPER ==================== */}
          {view === 'phases' && (
            <>
              {/* Compact 100-Point Tactical Power Blueprint: 5 Combat Skills + Sector Clearance Matrix */}
              {(unitRecords.length > 0 || examSections.length > 0) && (
                <div
                  id="exam-blueprint-matrix"
                  className="panel-inset"
                  style={{
                    background: 'linear-gradient(160deg, rgba(20, 31, 49, 0.94), rgba(13, 19, 29, 0.96))',
                    borderColor: 'rgba(56, 189, 248, 0.34)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 11,
                  }}
                >
                  {/* 5 Core Combat Dimensions (Each 20 pts = 100 Rating) */}
                  {examSections.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: 6,
                        }}
                      >
                        <strong style={{ fontSize: 13.5, color: '#f8fafc' }}>
                          五大核心战力维度（每项 20 战力 = 100 评级，全维达标解锁下一战区）
                        </strong>
                        <span
                          className="tag tag-cyan"
                          style={{ fontFamily: 'var(--font-mono)', fontVariantNumeric: 'tabular-nums' }}
                        >
                          当前星区评级：{examPaperTotalScore}/100（晋级线 ≥{passBar}）
                        </span>
                      </div>

                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                          gap: 7,
                        }}
                      >
                        {examSections.map((sec) => {
                          const pct = Math.max(
                            0,
                            Math.min(100, Math.round((sec.score / Math.max(1, sec.maxScore)) * 100))
                          );
                          const childLabel = CHILD_SKILL_NAMES[sec.key] || sanitizeChildTournamentText(sec.label);
                          return (
                            <button
                              key={sec.key}
                              type="button"
                              onClick={() => {
                                SFX.click();
                                if (sec.key === 'grammar') {
                                  handleGotoGrammar();
                                } else {
                                  onOpenDailyPlan(sec.key);
                                }
                              }}
                              style={{
                                textAlign: 'left',
                                padding: '8px 10px',
                                borderRadius: 8,
                                background: sec.passed
                                  ? 'rgba(45, 212, 138, 0.12)'
                                  : 'rgba(13, 19, 29, 0.85)',
                                border: `1px solid ${
                                  sec.passed
                                    ? 'rgba(45, 212, 138, 0.44)'
                                    : 'rgba(245, 158, 11, 0.34)'
                                }`,
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 5,
                                cursor: 'pointer',
                              }}
                            >
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: 4,
                                  fontSize: 12,
                                }}
                              >
                                <strong style={{ color: '#f1f5f9' }}>{childLabel}</strong>
                                <span
                                  style={{
                                    fontSize: 10.5,
                                    fontWeight: 700,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 3,
                                    color: sec.passed ? '#6ee7b7' : '#fde68a',
                                  }}
                                >
                                  {sec.passed ? (
                                    <>
                                      <IconCheck size={11} /> 达标
                                    </>
                                  ) : (
                                    '去提升 →'
                                  )}
                                </span>
                              </div>
                              <div className="progress-track" style={{ height: 5 }}>
                                <div
                                  className={`progress-fill ${sec.passed ? '' : 'progress-fill-amber'}`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <div
                                style={{
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  fontSize: 10.5,
                                  fontFamily: 'var(--font-mono)',
                                  fontVariantNumeric: 'tabular-nums',
                                  color: 'var(--text-secondary)',
                                }}
                              >
                                <span>
                                  {sec.score}/{sec.maxScore}
                                </span>
                                <span>线 ≥{sec.minPassScore}</span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Sector Clearance 100-Rating Matrix */}
                  {unitRecords.length > 0 && (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 7,
                        paddingTop: examSections.length > 0 ? 8 : 0,
                        borderTop: examSections.length > 0 ? '1px solid var(--border-hairline)' : 'none',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: 6,
                        }}
                      >
                        <strong style={{ fontSize: 13, color: '#e2e8f0' }}>
                          星区清缴矩阵（已清缴 {passedUnitsCount}/{totalUnitsCount} 星区 · 评级需 ≥{passBar} · 支持整单元 100 分战役）
                        </strong>
                        {mixFinalEnabled && (
                          <span style={{ fontSize: 11.5, color: '#6ee7b7' }}>
                            已激活「高阶精英混编任务」
                          </span>
                        )}
                      </div>

                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fill, minmax(136px, 1fr))',
                          gap: 8,
                        }}
                      >
                        {unitRecords.map((u) => {
                          const unitSecId = (['G7', 'U1', 'U2', 'U3', 'U4', 'U5', 'U6', 'U7', 'U8'].includes(u.unitId)
                            ? u.unitId
                            : 'U1') as SectorId;
                          const unit100 = getUnitMissionOverview(accountId, passBar).bySector[unitSecId];
                          const unit100Limit = loadUnitMissionTimeLimitMin();
                          const launchUnit100 = () => {
                            SFX.click();
                            onClose();
                            if (onOpenUnitFullMission) {
                              onOpenUnitFullMission(unitSecId);
                            } else if (typeof window !== 'undefined') {
                              window.dispatchEvent(
                                new CustomEvent('apex-open-unit-mission', { detail: { sectorId: unitSecId } })
                              );
                            }
                          };
                          return (
                            <div
                              key={u.unitId}
                              style={{
                                padding: '8px 9px',
                                borderRadius: 9,
                                textAlign: 'left',
                                background: u.passed || unit100?.passed
                                  ? 'rgba(45, 212, 138, 0.10)'
                                  : u.bestScore > 0 || (unit100?.bestScore || 0) > 0
                                    ? 'rgba(226, 184, 107, 0.09)'
                                    : '#10151E',
                                border: `1px solid ${
                                  u.passed || unit100?.passed
                                    ? 'rgba(45, 212, 138, 0.42)'
                                    : u.bestScore > 0 || (unit100?.bestScore || 0) > 0
                                      ? 'rgba(226, 184, 107, 0.34)'
                                      : 'rgba(255, 255, 255, 0.09)'
                                }`,
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 5,
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  SFX.click();
                                  if (activeEval) onLaunchPhaseMission(activeEval.spec);
                                }}
                                style={{
                                  background: 'transparent',
                                  border: 'none',
                                  padding: 0,
                                  textAlign: 'left',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: 2,
                                }}
                              >
                                <div
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    fontSize: 11.5,
                                    fontWeight: 800,
                                    fontFamily: 'var(--font-mono)',
                                    color: u.passed ? '#6ee7b7' : '#e2e8f0',
                                  }}
                                >
                                  <span>{u.unitId}</span>
                                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                    {u.passed ? (
                                      <>
                                        {u.bestScore} <IconCheck size={11} color="#2dd48a" />
                                      </>
                                    ) : u.bestScore > 0 ? (
                                      <>
                                        {u.bestScore} <IconStarlight size={10} color="#E2B86B" />
                                      </>
                                    ) : (
                                      '待出击'
                                    )}
                                  </span>
                                </div>
                                <div
                                  style={{
                                    fontSize: 10.2,
                                    color: 'var(--text-muted)',
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                  }}
                                >
                                  {sanitizeChildTournamentText(u.unitLabel.replace(/^U\d+\s*·\s*/, ''))}
                                </div>
                              </button>

                              <button
                                id={`btn-tournament-unit-100-${u.unitId}`}
                                type="button"
                                onClick={launchUnit100}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: 4,
                                  padding: '4px 7px',
                                  borderRadius: 6,
                                  background: 'rgba(226, 184, 107, 0.11)',
                                  border: '1px solid rgba(226, 184, 107, 0.30)',
                                  color: '#F0CF8E',
                                  fontSize: 10.5,
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  minHeight: 28,
                                }}
                                title={`发起 ${u.unitId} 整单元 100 分完整战役（限时 ${unit100Limit} 分钟）`}
                              >
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                  <IconCrosshair size={10} /> 100 分战役
                                </span>
                                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10 }}>
                                  {unit100?.bestScore ? `${unit100.bestScore}/100` : `${unit100Limit}m`}
                                </span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Sprint Mandatory 20-Stage Pre-8A & 8A Grammar Gate */}
              {sprintGrammarIncomplete && (
                <div
                  id="tournament-sprint-grammar-lock"
                  className="panel-inset"
                  style={{
                    background: '#10151E',
                    border: '1px solid rgba(226, 184, 107, 0.36)',
                    borderLeft: '3px solid #E2B86B',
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
                      gap: 10,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                      <IconLock size={14} color="#E2B86B" />
                      <strong style={{ fontSize: 13.5, color: '#F4F6FA' }}>
                        突击模式须先完成八上及之前全部 20 阶语法构装（当前{' '}
                        {grammarSummary.clearedCount}/{grammarSummary.totalModules}，还差{' '}
                        {grammarSummary.totalModules - grammarSummary.clearedCount} 阶）
                      </strong>
                    </div>
                    <button
                      id="btn-tournament-goto-grammar"
                      type="button"
                      className="btn btn-outline-gold btn-sm"
                      style={{ minHeight: 38, padding: '5px 12px', fontSize: 12 }}
                      onClick={handleGotoGrammar}
                    >
                      <IconBook size={13} />
                      <span>前往语法构装补齐</span>
                    </button>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {grammarSummary.bands.map((b) => (
                      <span
                        key={b.band}
                        className="tag"
                        style={{
                          fontSize: 11,
                          fontFamily: 'var(--font-mono)',
                          color: b.cleared >= b.total ? '#2DD48A' : '#CBD4E1',
                        }}
                      >
                        {b.label} {b.cleared}/{b.total}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* 5 Progressive Phase Cards */}
              {evaluations.map((ev, idx) => {
                const mapSpec = getDeltaMapSpec(ev.spec.linkedMapId);
                const weatherSpec = getDeltaWeatherSpec(ev.spec.linkedWeatherId);
                const isActivePhase = idx === activePhaseIndex;
                const prevEval = idx > 0 ? evaluations[idx - 1] : undefined;
                const isFinalSprintGrammarLocked =
                  ev.spec.phaseNumber === 5 && sprintGrammarIncomplete;
                const blockingItems = [
                  ...(isFinalSprintGrammarLocked
                    ? [
                        `八上及之前 20 阶语法构装全通（当前 ${grammarSummary.clearedCount}/${grammarSummary.totalModules}）`,
                      ]
                    : []),
                  ...(prevEval && prevEval.missingGoalLabels.length > 0
                    ? prevEval.missingGoalLabels
                    : ev.missingGoalLabels
                  ).map(sanitizeChildTournamentText),
                ];
                const phaseMissionTitle =
                  CHILD_PHASE_SUBTITLES[ev.spec.phaseNumber] ||
                  sanitizeChildTournamentText(ev.spec.examEquivalentTitle);
                const skillGoal = ev.goals.find((g) => g.kind === 'skill_focus');
                const wrongCountForCard = Math.max(ev.pendingWrongCount, totalPendingWrong);
                const gradeColor = getGradeBadgeColor(ev.examGrade);

                if (!ev.unlocked || isFinalSprintGrammarLocked) {
                  return (
                    <div
                      key={ev.spec.id}
                      id={`tournament-phase-${ev.spec.phaseNumber}`}
                      className="panel-inset"
                      style={{
                        background: 'rgba(15, 23, 36, 0.78)',
                        borderColor: isFinalSprintGrammarLocked
                          ? 'rgba(226, 184, 107, 0.36)'
                          : 'rgba(148, 163, 184, 0.2)',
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
                          flexWrap: 'wrap',
                          gap: 8,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                          <span
                            className="tag"
                            style={{
                              background: 'rgba(226, 184, 107, 0.14)',
                              color: '#F0CF8E',
                              border: '1px solid rgba(226, 184, 107, 0.35)',
                            }}
                          >
                            <IconLock size={11} />{' '}
                            {isFinalSprintGrammarLocked ? '突击语法全通锁' : '战区晋级锁'}
                          </span>
                          <strong style={{ fontSize: 15, color: '#cbd5e1' }}>
                            {sanitizeChildTournamentText(ev.spec.title)}
                          </strong>
                        </div>
                        <span className="tag" style={{ fontSize: 11 }}>
                          {mapSpec.name} · {weatherSpec.name}
                        </span>
                      </div>

                      <div style={{ fontSize: 12.2, color: 'var(--text-secondary)' }}>
                        <strong style={{ color: '#e2e8f0' }}>{phaseMissionTitle}</strong>
                        {' · '}
                        通关勋章：<span style={{ color: '#E2B86B' }}>{ev.spec.rewardBadge}</span>
                      </div>

                      <div
                        style={{
                          padding: '8px 11px',
                          borderRadius: 8,
                          background: '#0C1018',
                          border: '1px solid rgba(226, 184, 107, 0.3)',
                          borderLeft: '3px solid #E2B86B',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6,
                        }}
                      >
                        <div style={{ fontSize: 12.2, color: '#F0CF8E', fontWeight: 700 }}>
                          {isFinalSprintGrammarLocked
                            ? `突击模式须先完成八上及之前全部 20 阶语法构装（当前 ${grammarSummary.clearedCount}/${grammarSummary.totalModules}，还差 ${grammarSummary.totalModules - grammarSummary.clearedCount} 阶）`
                            : ev.lockedReason
                              ? sanitizeChildTournamentText(ev.lockedReason)
                              : `完成第 ${ev.spec.phaseNumber - 1} 阶段全部行动目标后立即解锁本战区`}
                        </div>
                        {blockingItems.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                            {blockingItems.map((item) => (
                              <span
                                key={`${ev.spec.id}-blk-${item}`}
                                className="tag"
                                style={{
                                  fontSize: 11,
                                  background: 'rgba(226, 184, 107, 0.12)',
                                  color: '#F4F6FA',
                                }}
                              >
                                待完成：{item}
                              </span>
                            ))}
                          </div>
                        )}
                        {isFinalSprintGrammarLocked && (
                          <div style={{ marginTop: 2 }}>
                            <button
                              id="btn-phase5-goto-grammar"
                              type="button"
                              className="btn btn-outline-gold btn-sm"
                              style={{ minHeight: 38, padding: '5px 12px', fontSize: 12 }}
                              onClick={handleGotoGrammar}
                            >
                              <IconBook size={13} />
                              <span>前往语法构装补齐</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={ev.spec.id}
                    id={`tournament-phase-${ev.spec.phaseNumber}`}
                    className="panel-inset"
                    style={{
                      background: ev.completed
                        ? 'linear-gradient(155deg, rgba(6, 78, 59, 0.24) 0%, rgba(19, 27, 41, 0.96) 65%)'
                        : 'linear-gradient(155deg, rgba(24, 38, 62, 0.94) 0%, rgba(16, 24, 38, 0.98) 70%)',
                      borderColor: ev.completed
                        ? 'rgba(45, 212, 138, 0.55)'
                        : isActivePhase
                          ? 'rgba(56, 189, 248, 0.65)'
                          : 'rgba(148, 163, 184, 0.3)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 11,
                    }}
                  >
                    {/* Phase Card Top Row */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        justifyContent: 'space-between',
                        gap: 10,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ flex: '1 1 260px', minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 5 }}>
                          <span className={`tag ${ev.completed ? 'tag-emerald' : 'tag-cyan'}`}>
                            {ev.completed ? (
                              <>
                                <CheckCircle2 size={11} /> 第 {ev.spec.phaseNumber} 阶段 · 已通关
                              </>
                            ) : (
                              <>
                                <Swords size={11} /> 第 {ev.spec.phaseNumber} 阶段 · 进行中
                              </>
                            )}
                          </span>
                          <span className="tag" style={{ fontSize: 11 }}>
                            {mapSpec.icon} {mapSpec.name} · {weatherSpec.icon} {weatherSpec.name}
                          </span>
                          <span className="tag tag-amber" style={{ fontSize: 11 }}>
                            <Award size={11} /> {ev.spec.rewardBadge} · +{ev.spec.rewardCoins.toLocaleString()}
                          </span>
                        </div>

                        <h3 style={{ fontSize: 16.5, color: '#f8fafc' }}>
                          {sanitizeChildTournamentText(ev.spec.title)}
                        </h3>
                        <div style={{ fontSize: 12.5, color: '#93c5fd', marginTop: 3, fontWeight: 600 }}>
                          {phaseMissionTitle}（晋级评级 ≥ {ev.passScoreThreshold}）
                        </div>
                      </div>

                      {/* Star Sector Rating Pill */}
                      <div
                        style={{
                          padding: '8px 12px',
                          borderRadius: 10,
                          background: 'rgba(13, 19, 29, 0.88)',
                          border: `1px solid ${gradeColor}55`,
                          textAlign: 'center',
                          minWidth: 106,
                          flexShrink: 0,
                        }}
                      >
                        <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>星区战力评级</div>
                        <div
                          style={{
                            fontFamily: 'var(--font-mono)',
                            fontSize: 20,
                            fontWeight: 800,
                            color: gradeColor,
                            fontVariantNumeric: 'tabular-nums',
                            lineHeight: 1.2,
                          }}
                        >
                          {ev.estimatedExamScore}
                          <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>/100</span>
                        </div>
                        <div style={{ fontSize: 11, fontWeight: 700, color: gradeColor }}>
                          评级：{ev.examGrade}
                        </div>
                      </div>
                    </div>

                    {/* Live Mastery Goals Checklist */}
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                        gap: 8,
                      }}
                    >
                      {ev.goals.map((goal) => {
                        const pct = getGoalProgressPct(goal);
                        return (
                          <div
                            key={goal.id}
                            style={{
                              padding: '8px 10px',
                              borderRadius: 8,
                              background: goal.completed
                                ? 'rgba(45, 212, 138, 0.1)'
                                : 'rgba(13, 19, 29, 0.78)',
                              border: `1px solid ${
                                goal.completed
                                  ? 'rgba(45, 212, 138, 0.42)'
                                  : 'rgba(148, 163, 184, 0.18)'
                              }`,
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 5,
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 6,
                                fontSize: 12.2,
                              }}
                            >
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 5,
                                  fontWeight: 700,
                                  color: goal.completed ? '#6ee7b7' : '#f1f5f9',
                                }}
                              >
                                {goal.completed ? (
                                  <CheckCircle2 size={13} color="#2dd48a" />
                                ) : (
                                  <Target size={13} color="#f59e0b" />
                                )}
                                <span>{sanitizeChildTournamentText(goal.label)}</span>
                              </span>
                              <span
                                style={{
                                  fontFamily: 'var(--font-mono)',
                                  fontSize: 11.5,
                                  fontWeight: 800,
                                  fontVariantNumeric: 'tabular-nums',
                                  color: goal.completed ? '#2dd48a' : '#fde68a',
                                }}
                              >
                                {formatGoalCounter(goal)}
                              </span>
                            </div>
                            <div style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.35 }}>
                              {sanitizeChildTournamentText(goal.detail)}
                            </div>
                            <div className="progress-track" style={{ height: 6 }}>
                              <div
                                className={`progress-fill ${goal.completed ? '' : 'progress-fill-amber'}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Direct Action Buttons */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                      <button
                        id={isActivePhase ? 'btn-launch-phase-mission' : `btn-launch-phase-${ev.spec.phaseNumber}`}
                        type="button"
                        className={`btn btn-sm ${ev.completed ? 'btn-emerald' : 'btn-primary'}`}
                        style={{ minHeight: 44, padding: '8px 14px', flex: '1 1 220px' }}
                        onClick={() => {
                          SFX.click();
                          onLaunchPhaseMission(ev.spec);
                        }}
                      >
                        <Play size={14} />
                        <span>
                          {ev.completed
                            ? `重战第 ${ev.spec.phaseNumber} 阶段刷新高分`
                            : '出征本阶段闯关任务（同步解锁星区评级）'}
                        </span>
                      </button>

                      {wrongCountForCard > 0 && pendingWrongWords.length > 0 && (
                        <button
                          id={isActivePhase ? 'btn-start-wrong-revenge' : `btn-wrong-revenge-${ev.spec.phaseNumber}`}
                          type="button"
                          className="btn btn-sm"
                          style={{
                            minHeight: 44,
                            padding: '8px 13px',
                            background: 'rgba(245, 158, 11, 0.18)',
                            color: '#fde68a',
                            border: '1px solid rgba(245, 158, 11, 0.52)',
                          }}
                          onClick={() => {
                            SFX.click();
                            startRevengeRound(pendingWrongWords);
                          }}
                        >
                          <RotateCcw size={14} />
                          <span>去清零暗影悬赏 ({pendingWrongWords.length} 项)</span>
                        </button>
                      )}

                      {skillGoal && !skillGoal.completed && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ minHeight: 44, padding: '8px 12px' }}
                          onClick={() => {
                            SFX.click();
                            onOpenDailyPlan(ev.spec.requiredSkillDim);
                          }}
                        >
                          <BookOpen size={14} />
                          <span>去补齐战力维度</span>
                          <ChevronRight size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </>
          )}

          {/* ==================== VIEW 2: SHADOW BOUNTY 4-CHOICE CALIBRATION ==================== */}
          {view === 'revenge' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {revengeDone ? (
                <div
                  className="roam3d-quiz-card"
                  style={{
                    width: '100%',
                    maxHeight: 'none',
                    borderColor: stillMissed.length === 0 ? '#2dd48a' : '#f59e0b',
                    alignItems: 'center',
                    textAlign: 'center',
                    padding: '22px 18px',
                  }}
                >
                  {stillMissed.length === 0 ? (
                    <>
                      <ShieldCheck size={42} color="#2dd48a" />
                      <h3 style={{ fontSize: 19, color: '#6ee7b7' }}>
                        本轮 {sessionClearedIds.length} 项暗影悬赏全部清零！
                      </h3>
                      <div style={{ fontSize: 13, color: '#cbd5e1', maxWidth: 460, lineHeight: 1.5 }}>
                        战区悬赏档案已实时同步！继续清缴剩余目标，或直接返回晋级图出征本阶段闯关任务！
                      </div>
                    </>
                  ) : (
                    <>
                      <Sparkles size={38} color="#f59e0b" />
                      <h3 style={{ fontSize: 18.5, color: '#fde68a' }}>
                        已清零 {sessionClearedIds.length} 项 · 还有 {stillMissed.length} 项待二次校准
                      </h3>
                      <div style={{ fontSize: 13, color: '#cbd5e1', maxWidth: 460, lineHeight: 1.5 }}>
                        已命中的 {sessionClearedIds.length} 项悬赏已经消掉啦！立刻再校准剩下的 {stillMissed.length} 项就能彻底拿下「暗影悬赏清零」！
                      </div>
                    </>
                  )}

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 4 }}>
                    {stillMissed.length > 0 && (
                      <button
                        type="button"
                        className="btn btn-primary"
                        style={{ minHeight: 44 }}
                        onClick={() => {
                          SFX.click();
                          startRevengeRound(stillMissed);
                        }}
                      >
                        <RotateCcw size={15} /> 再校准剩余 {stillMissed.length} 项
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-emerald"
                      style={{ minHeight: 44 }}
                      onClick={() => {
                        SFX.click();
                        setView('phases');
                      }}
                    >
                      <ArrowLeft size={15} /> 返回战区晋级图
                    </button>
                  </div>
                </div>
              ) : currentRevengeQ ? (
                <div
                  className="roam3d-quiz-card"
                  style={{
                    width: '100%',
                    maxHeight: 'none',
                    borderColor: 'rgba(245, 158, 11, 0.6)',
                  }}
                >
                  <div className="roam3d-quiz-head" style={{ flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span className="tag tag-amber">暗影悬赏清零赛</span>
                      <span className="tag tag-cyan">
                        {currentRevengeQ.mode === 'zh2en' ? '密文词弹锁定（静音模式）' : '声呐词弹辨识'}
                      </span>
                    </div>
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 12,
                        color: '#cbd5e1',
                        fontWeight: 700,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      第 {revengeIdx + 1}/{revengeQuestions.length} 关 · 已清零 {sessionClearedIds.length} 项
                    </span>
                  </div>

                  {/* Prompt */}
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      textAlign: 'center',
                      gap: 7,
                      padding: '10px 6px',
                    }}
                  >
                    <div style={{ fontSize: 21, fontWeight: 800, color: '#f8fafc', lineHeight: 1.4 }}>
                      {currentRevengeQ.prompt}
                    </div>
                    {!currentRevengeQ.silentBeforeAnswer && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ minHeight: 40, fontFamily: 'var(--font-ipa, var(--font-mono))', color: '#7dd3fc' }}
                        onClick={() => speakEnglish(currentRevengeQ.word, speechRate)}
                      >
                        <Volume2 size={14} />
                        <span>{currentRevengeQ.phonetic || '播放声呐读音'}</span>
                      </button>
                    )}
                  </div>

                  {/* Feedback Banner (Calm Amber Calibration + Mandatory Hold on Wrong) */}
                  {revengeFeedback &&
                    (revengeFeedback.ok ? (
                      <div
                        className="range3d-killfeed ok"
                        style={{ width: '100%', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <CheckCircle2 size={15} />
                          <span>
                            精准清零！{currentRevengeQ.word} — {currentRevengeQ.meaning}
                          </span>
                        </span>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ minHeight: 40, padding: '6px 12px', fontSize: 12 }}
                          onClick={() => {
                            SFX.click();
                            proceedRevengeStep(
                              revengeFeedback.nextClearedIds,
                              revengeFeedback.nextStillMissed
                            );
                          }}
                        >
                          {revengeIdx + 1 >= revengeQuestions.length ? '查看清零战果 →' : '下一目标 →'}
                        </button>
                      </div>
                    ) : (() => {
                      const syllables = formatSyllableGuide(currentRevengeQ.word);
                      return (
                        <div
                          className="quiz-hold-banner"
                          style={{
                            width: '100%',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'stretch',
                            textAlign: 'left',
                            padding: '12px 14px',
                            borderRadius: 10,
                            background: 'rgba(21, 32, 50, 0.96)',
                            border: '1px solid rgba(245, 158, 11, 0.48)',
                            borderLeft: '4px solid #f59e0b',
                            gap: 8,
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              flexWrap: 'wrap',
                              gap: 8,
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                              <span className="tag tag-amber" style={{ fontWeight: 800 }}>
                                {syllables ? '密钥偏差 · 音节校准' : '弹道偏差 · 战术校准'}
                              </span>
                              <strong style={{ fontSize: 15, color: '#fef3c7' }}>
                                {currentRevengeQ.word}
                              </strong>
                              {currentRevengeQ.phonetic && (
                                <span
                                  style={{
                                    fontFamily: 'var(--font-ipa, var(--font-mono))',
                                    fontSize: 12.5,
                                    color: '#7dd3fc',
                                  }}
                                >
                                  {currentRevengeQ.phonetic}
                                </span>
                              )}
                              <span style={{ fontSize: 13, color: '#e2e8f0' }}>
                                {currentRevengeQ.meaning}
                              </span>
                            </div>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              style={{ minHeight: 40, padding: '6px 11px', fontSize: 12, color: '#7dd3fc' }}
                              onClick={() =>
                                speakEnglish(currentRevengeQ.word, Math.min(0.75, speechRate))
                              }
                            >
                              <Volume2 size={13} /> 0.75× 慢速跟读
                            </button>
                          </div>

                          {syllables && (
                            <div style={{ fontSize: 12.2, color: '#93c5fd', fontFamily: 'var(--font-mono)' }}>
                              音节拆解：<strong style={{ color: '#fde68a' }}>{syllables}</strong>
                            </div>
                          )}

                          {currentRevengeQ.example && (
                            <div style={{ fontSize: 12.5, color: '#cbd5e1', lineHeight: 1.5 }}>
                              情报例句：{currentRevengeQ.example}
                            </div>
                          )}

                          <button
                            id="btn-revenge-continue"
                            type="button"
                            className="btn btn-primary quiz-confirm-btn"
                            style={{ width: '100%', justifyContent: 'center', fontWeight: 800, padding: '10px 14px' }}
                            onClick={() => {
                              SFX.click();
                              proceedRevengeStep(
                                revengeFeedback.nextClearedIds,
                                revengeFeedback.nextStillMissed
                              );
                            }}
                          >
                            校准完成 · 继续
                            <span style={{ opacity: 0.85, fontSize: 11.5, marginLeft: 4 }}>
                              (Space / Enter)
                            </span>
                          </button>
                        </div>
                      );
                    })())}

                  {/* Strict 4-Choice Options Grid */}
                  <div className="roam3d-quiz-grid">
                    {currentRevengeQ.options.map((optText, optIdx) => {
                      const isRight =
                        revengeFeedback !== null && optIdx === currentRevengeQ.answerIndex;
                      const isWrong =
                        revengeFeedback !== null &&
                        !revengeFeedback.ok &&
                        revengeFeedback.chosenIdx === optIdx;
                      const keyLabel = ['A', 'B', 'C', 'D'][optIdx] || String(optIdx + 1);

                      return (
                        <button
                          key={`${currentRevengeQ.wordId}-opt-${optIdx}`}
                          id={`revenge-opt-${optIdx}`}
                          type="button"
                          disabled={revengeFeedback !== null}
                          className={`range3d-fire-btn ${isRight ? 'correct' : isWrong ? 'wrong' : ''}`}
                          style={{ justifyContent: 'flex-start', textAlign: 'left', padding: '11px 12px', minHeight: 48 }}
                          onClick={() => handleChooseRevengeOption(optIdx)}
                        >
                          <span
                            style={{
                              width: 24,
                              height: 24,
                              borderRadius: 6,
                              background: isRight
                                ? 'rgba(45, 212, 138, 0.35)'
                                : isWrong
                                  ? 'rgba(245, 158, 11, 0.32)'
                                  : 'rgba(255, 255, 255, 0.08)',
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
                          <span style={{ fontWeight: 800, lineHeight: 1.35 }}>{optText}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="panel-inset" style={{ textAlign: 'center', padding: 20 }}>
                  <p style={{ color: 'var(--text-secondary)', marginBottom: 10 }}>当前没有待清零的暗影悬赏！</p>
                  <button
                    type="button"
                    className="btn btn-emerald btn-sm"
                    style={{ minHeight: 40 }}
                    onClick={() => setView('phases')}
                  >
                    返回战区晋级图
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Parent-only control panel for adjusting the Exam Pass Score Bar (70/80/90/95),
 * 3D Combat Difficulty (relaxed/standard/hardcore), and Final-Exam Mixing in Unit Tests.
 */
export function ParentTournamentConfigPanel({
  accountId,
  config,
  onConfigChange,
}: ParentTournamentConfigPanelProps) {
  const [localConfig, setLocalConfig] = useState<ParentExamConfig>(
    () => config || loadTournamentState(accountId).examConfig
  );
  const [savedToast, setSavedToast] = useState('');

  const activeConfig = config || localConfig;

  const applyPatch = (patch: Partial<ParentExamConfig>, msg: string) => {
    SFX.click();
    const updatedState = updateParentExamConfig(accountId, patch);
    setLocalConfig(updatedState.examConfig);
    onConfigChange?.(updatedState.examConfig, updatedState);
    setSavedToast(msg);
    window.setTimeout(() => {
      setSavedToast((prev) => (prev === msg ? '' : prev));
    }, 2400);
  };

  const sectionMinBar = Math.round(activeConfig.passScoreThreshold / 5);

  return (
    <div
      id="parent-tournament-config-panel"
      className="panel-inset"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 13,
        borderColor: 'rgba(56, 189, 248, 0.34)',
        background: 'rgba(15, 23, 36, 0.86)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <div>
          <span className="tag tag-cyan">家长考纲参数 · 实时生效</span>
          <h4 style={{ fontSize: 15, color: '#f8fafc', marginTop: 5 }}>
            单元测试过关分数线 · 游戏难度 · 期末综合混测配置
          </h4>
        </div>
        {savedToast && (
          <span className="tag tag-emerald" style={{ fontSize: 11.5 }}>
            <CheckCircle2 size={12} /> {savedToast}
          </span>
        )}
      </div>

      {/* 1. Pass Score Bar Selector */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ fontSize: 12.2, color: 'var(--text-secondary)' }}>
          1. 单元测试与阶段过关线（默认 <strong style={{ color: '#fde68a' }}>90 分</strong>，五大板块单项同步要求 ≥{' '}
          <strong style={{ color: '#7dd3fc', fontFamily: 'var(--font-mono)' }}>{sectionMinBar}/20</strong> 分）
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
          {PASS_SCORE_OPTIONS.map((score: PassScoreThreshold) => {
            const selected = activeConfig.passScoreThreshold === score;
            return (
              <button
                key={score}
                id={`parent-exam-pass-${score}`}
                type="button"
                className={`btn btn-sm ${selected ? 'btn-primary' : 'btn-secondary'}`}
                style={{ minHeight: 40, padding: '6px 14px', fontFamily: 'var(--font-mono)' }}
                onClick={() =>
                  applyPatch({ passScoreThreshold: score }, `已将过关线设为 ${score} 分`)
                }
              >
                {score}分{score === 90 ? '（推荐）' : score === 95 ? '（尖子）' : ''}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Combat Difficulty Selector */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ fontSize: 12.2, color: 'var(--text-secondary)' }}>
          2. 3D 战场对抗难度（家长可随时按孩子手感微调，只调战斗强度，不降低英语过关标准）
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: 8,
          }}
        >
          {DIFFICULTY_OPTIONS.map((diffId) => {
            const tuning = getDifficultyTuning(diffId);
            const selected = activeConfig.combatDifficulty === diffId;
            return (
              <button
                key={diffId}
                id={`parent-exam-diff-${diffId}`}
                type="button"
                onClick={() =>
                  applyPatch({ combatDifficulty: diffId }, `已切换战斗难度：${tuning.label}`)
                }
                style={{
                  textAlign: 'left',
                  padding: '9px 11px',
                  borderRadius: 9,
                  background: selected ? 'rgba(56, 189, 248, 0.16)' : 'rgba(13, 19, 29, 0.8)',
                  border: selected
                    ? '1.5px solid var(--accent-cyan)'
                    : '1px solid var(--border-hairline)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 3,
                  cursor: 'pointer',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <strong style={{ fontSize: 13.5, color: selected ? '#7dd3fc' : '#f1f5f9' }}>
                    {tuning.label}
                  </strong>
                  <span style={{ fontSize: 10.5, fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                    敌血 {Math.round(tuning.enemyHpMul * 100)}%
                  </span>
                </div>
                <div style={{ fontSize: 11.2, color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                  {tuning.desc}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Mix Final Exam Questions in Unit Tests Toggle */}
      <label
        htmlFor="parent-exam-mix-final"
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: 10,
          padding: '10px 12px',
          borderRadius: 9,
          background: activeConfig.mixFinalExamInUnitTests
            ? 'rgba(45, 212, 138, 0.1)'
            : 'rgba(255, 255, 255, 0.03)',
          border: `1px solid ${
            activeConfig.mixFinalExamInUnitTests
              ? 'rgba(45, 212, 138, 0.42)'
              : 'var(--border-hairline)'
          }`,
          cursor: 'pointer',
        }}
      >
        <input
          id="parent-exam-mix-final"
          type="checkbox"
          checked={activeConfig.mixFinalExamInUnitTests}
          onChange={(e) =>
            applyPatch(
              { mixFinalExamInUnitTests: e.target.checked },
              e.target.checked ? '已开启单元测试混入期末真题' : '已关闭单元测试混入期末真题'
            )
          }
          style={{ width: 17, height: 17, marginTop: 2, accentColor: '#2dd48a', cursor: 'pointer' }}
        />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <strong style={{ fontSize: 13, color: '#f8fafc' }}>
            单元测试中混入期末综合真题（推荐开启）
          </strong>
          <span style={{ fontSize: 11.8, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
            孩子攻克每个单元过关战时，自动穿插本区县近 3 年期末听力/语法/阅读/写作真题，让单元测试直接对齐期末大考！
          </span>
        </div>
      </label>

      {/* 4. Exam Sentences in Combat Crates & Unit Tests */}
      <label
        htmlFor="parent-exam-sentences"
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: 10,
          padding: '10px 12px',
          borderRadius: 9,
          background: activeConfig.includeSentencesInGame
            ? 'rgba(56, 189, 248, 0.1)'
            : 'rgba(255, 255, 255, 0.03)',
          border: `1px solid ${
            activeConfig.includeSentencesInGame
              ? 'rgba(56, 189, 248, 0.42)'
              : 'var(--border-hairline)'
          }`,
          cursor: 'pointer',
        }}
      >
        <input
          id="parent-exam-sentences"
          type="checkbox"
          checked={activeConfig.includeSentencesInGame}
          onChange={(e) =>
            applyPatch(
              { includeSentencesInGame: e.target.checked },
              e.target.checked ? '已开启实战融入考试核心句型' : '已关闭实战句型穿插'
            )
          }
          style={{ width: 17, height: 17, marginTop: 2, accentColor: '#38bdf8', cursor: 'pointer' }}
        />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <strong style={{ fontSize: 13, color: '#f8fafc' }}>
            考试核心句子与情景交际融入游戏宝箱（推荐开启）
          </strong>
          <span style={{ fontSize: 11.8, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
            以 4 选 1 战地密电形式将高频句型、中英互译与情景交际穿插进宝箱，不打字、不卡节奏。
          </span>
        </div>
      </label>

      {/* 5. Optional Speaking Module with Hard 1-2/Mission Experience Guardrail */}
      <div
        style={{
          padding: '10px 12px',
          borderRadius: 9,
          background: activeConfig.includeSpeakingOptional
            ? 'rgba(245, 158, 11, 0.1)'
            : 'rgba(255, 255, 255, 0.03)',
          border: `1px solid ${
            activeConfig.includeSpeakingOptional
              ? 'rgba(245, 158, 11, 0.42)'
              : 'var(--border-hairline)'
          }`,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        <label
          htmlFor="parent-exam-speaking"
          style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}
        >
          <input
            id="parent-exam-speaking"
            type="checkbox"
            checked={activeConfig.includeSpeakingOptional}
            onChange={(e) =>
              applyPatch(
                { includeSpeakingOptional: e.target.checked },
                e.target.checked ? '已开启口语备选任务（含防打断体验护栏）' : '已关闭口语备选任务'
              )
            }
            style={{ width: 17, height: 17, marginTop: 2, accentColor: '#f59e0b', cursor: 'pointer' }}
          />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <strong style={{ fontSize: 13, color: '#f8fafc' }}>
              可选加入口语跟读/应答（默认关闭 · 备考听说/国际高中面试可开）
            </strong>
            <span style={{ fontSize: 11.8, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
              内置体验护栏：即便开启，每局最多穿插 1–2 道语音呼号任务，且孩子可随时一键切静音 4 选 1，绝不破坏射击心流。
            </span>
          </div>
        </label>

        {activeConfig.includeSpeakingOptional && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', paddingLeft: 27 }}>
            <span style={{ fontSize: 11.8, color: '#fde68a', fontWeight: 700 }}>每局口语上限护栏：</span>
            {([1, 2] as const).map((cap) => (
              <button
                key={cap}
                id={`parent-exam-speaking-cap-${cap}`}
                type="button"
                className={`btn btn-sm ${activeConfig.speakingCapPerMission === cap ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '4px 10px', fontSize: 11.8 }}
                onClick={() =>
                  applyPatch({ speakingCapPerMission: cap }, `已设每局口语上限为 ${cap} 题`)
                }
              >
                每局最多 {cap} 题{cap === 1 ? '（推荐流畅）' : ''}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Live Experience Guardrail Summary */}
      <div
        style={{
          fontSize: 11.8,
          color: '#bae6fd',
          padding: '8px 11px',
          borderRadius: 8,
          background: 'rgba(56, 189, 248, 0.08)',
          border: '1px solid rgba(56, 189, 248, 0.25)',
          lineHeight: 1.45,
        }}
      >
        体验护栏状态：{getGamePlayMixProfile(activeConfig).experienceGuardSummary}
      </div>
    </div>
  );
}

export function ParentTournamentSummary({
  evaluations,
  regionLabel,
  accountId,
  onConfigChange,
}: ParentTournamentSummaryProps) {
  const clearedCount = evaluations.filter((e) => e.completed).length;
  const activeEval =
    evaluations.find((e) => e.unlocked && !e.completed) ||
    evaluations[evaluations.length - 1];
  const pendingWrongs = activeEval?.pendingWrongCount ?? 0;
  const passBar = activeEval?.passScoreThreshold ?? DEFAULT_PARENT_EXAM_CONFIG.passScoreThreshold;
  const diffTuning = getDifficultyTuning(
    activeEval?.combatDifficulty ?? DEFAULT_PARENT_EXAM_CONFIG.combatDifficulty
  );
  const examSections = activeEval?.examSections || [];
  const passedUnitsCount = activeEval?.passedUnitsCount ?? 0;
  const totalUnitsCount = activeEval?.totalUnitsCount ?? 0;

  return (
    <div
      id="parent-tournament-summary"
      className="panel parent-surface"
      style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 8,
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
            <span className="tag tag-cyan">
              <Trophy size={12} /> 战考合一 · 期末全科达标追踪
            </span>
            <span className="tag tag-amber" style={{ fontFamily: 'var(--font-mono)' }}>
              ≥{passBar}分过关
            </span>
            <span className="tag">{diffTuning.label}</span>
            {regionLabel && <span className="tag">{regionLabel}</span>}
          </div>
          <h3 style={{ fontSize: 16.5, marginTop: 6, color: '#f8fafc' }}>
            单元测试过关矩阵 · 期末五大必考板块 · 5 阶段硬核晋级锁
          </h3>
        </div>
      </div>

      {/* 4 Compact KPI Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
          gap: 10,
        }}
      >
        <div className="panel-inset">
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>已达标认证阶段</div>
          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 22,
              fontWeight: 800,
              color: 'var(--accent-emerald)',
              fontVariantNumeric: 'tabular-nums',
              marginTop: 2,
            }}
          >
            {clearedCount}
            <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>/{evaluations.length}</span>
          </div>
        </div>

        <div className="panel-inset">
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>单元测试过关数</div>
          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 22,
              fontWeight: 800,
              color: '#38bdf8',
              fontVariantNumeric: 'tabular-nums',
              marginTop: 2,
            }}
          >
            {passedUnitsCount}
            <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>/{totalUnitsCount}</span>
          </div>
        </div>

        <div className="panel-inset">
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>当前阶段等价模考</div>
          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 22,
              fontWeight: 800,
              color: activeEval ? getGradeBadgeColor(activeEval.examGrade) : '#38bdf8',
              fontVariantNumeric: 'tabular-nums',
              marginTop: 2,
            }}
          >
            {activeEval?.estimatedExamScore ?? 0}
            <span style={{ fontSize: 12.5, color: 'var(--text-muted)', marginLeft: 4 }}>
              ({activeEval?.examGrade ?? '待达标'})
            </span>
          </div>
        </div>

        <div className="panel-inset">
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>历史错题清零状态</div>
          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 20,
              fontWeight: 800,
              color: pendingWrongs === 0 ? 'var(--accent-emerald)' : '#f59e0b',
              fontVariantNumeric: 'tabular-nums',
              marginTop: 4,
            }}
          >
            {pendingWrongs === 0 ? '已清零 ✓' : `待校准 ${pendingWrongs} 题`}
          </div>
        </div>
      </div>

      {/* 5 Final-Exam Sections Strip */}
      {examSections.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {examSections.map((sec) => (
            <span
              key={sec.key}
              className={`tag ${sec.passed ? 'tag-emerald' : 'tag-amber'}`}
              style={{ fontFamily: 'var(--font-mono)', fontVariantNumeric: 'tabular-nums' }}
            >
              {sec.label} {sec.score}/{sec.maxScore} {sec.passed ? '✅' : `(需≥${sec.minPassScore})`}
            </span>
          ))}
        </div>
      )}

      {/* Optional Embedded Parent Config Controls when accountId is provided */}
      {accountId && (
        <ParentTournamentConfigPanel
          accountId={accountId}
          onConfigChange={onConfigChange}
        />
      )}

      {/* 5-Row Phase Progress List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
        {evaluations.map((ev) => (
          <div
            key={ev.spec.id}
            className="panel-inset"
            style={{
              padding: '9px 12px',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              opacity: ev.unlocked ? 1 : 0.72,
              borderColor: ev.completed
                ? 'rgba(45, 212, 138, 0.35)'
                : ev.unlocked
                  ? 'rgba(56, 189, 248, 0.32)'
                  : 'var(--border-hairline)',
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
              <div style={{ fontSize: 13, fontWeight: 700, color: '#f1f5f9' }}>
                第 {ev.spec.phaseNumber} 阶段 · {ev.spec.examEquivalentTitle.replace(/^等价考试：/, '')}
              </div>
              <span
                className={`tag ${ev.completed ? 'tag-emerald' : ev.unlocked ? 'tag-cyan' : ''}`}
                style={{ fontSize: 11, fontVariantNumeric: 'tabular-nums' }}
              >
                {ev.completed
                  ? `已达标 · ${ev.estimatedExamScore}分`
                  : ev.unlocked
                    ? `进行中 ${ev.completionPct}%`
                    : '🔒 未解锁'}
              </span>
            </div>

            <div className="progress-track" style={{ height: 6 }}>
              <div
                className={`progress-fill ${ev.completed ? '' : 'progress-fill-amber'}`}
                style={{ width: `${Math.max(0, Math.min(100, ev.completionPct))}%` }}
              />
            </div>

            {ev.unlocked && !ev.completed && ev.missingGoalLabels.length > 0 && (
              <div style={{ fontSize: 11.5, color: '#fde68a' }}>
                当前待补目标：{ev.missingGoalLabels.join(' · ')}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
