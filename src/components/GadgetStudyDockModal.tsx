import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BatteryCharging,
  BookOpen,
  CheckCircle2,
  Coins,
  Flame,
  Gift,
  Lock,
  Radar,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Syringe,
  Unlock,
  Volume2,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { getSkinSpec } from '../data/campaignSystem';
import { SECTOR_MAP } from '../data/sectors';
import {
  STAGE_WAR_MACHINE_THEMES,
  TACTICAL_GADGETS,
  buildThreeStepStudyMission,
  evaluateParentDropProgress,
  getNextSector,
  type CombatFuelStatus,
  type EcosystemStudyQuestion,
  type ParentRewardDrop,
  type StudyStepKind,
  type TacticalEcosystemSave,
  type TacticalGadgetId,
  type TacticalGadgetSpec,
} from '../data/tacticalEcosystem';
import type { PlayerState, SectorId, SkillDimension } from '../types/game';
import { SFX, speakEnglish, stopSpeech } from '../utils/sound';
import { splitSyllables } from '../utils/syllables';

export interface GadgetStudyDockModalProps {
  sector: SectorId;
  state: PlayerState;
  eco: TacticalEcosystemSave;
  fuelStatus: CombatFuelStatus;
  initialTab?: 'gadgets' | 'study' | 'parent_drops';
  speechRate: number;
  onRecordAnswer: (payload: {
    dimension: SkillDimension;
    correct: boolean;
    vocabId?: string;
    vocabMode?: 'recognition' | 'spelling';
    coinsBonus?: number;
  }) => void;
  onCompleteStudyMission: (payload: {
    targetGadgetId?: TacticalGadgetId;
    nextSectorPreviewed: SectorId;
    correctCount: number;
    totalCount: number;
  }) => void;
  onClaimParentDrop: (drop: ParentRewardDrop) => void;
  onClose: () => void;
}

type DockTab = 'gadgets' | 'study' | 'parent_drops';

interface QuestionFeedback {
  ok: boolean;
  chosenIdx: number;
  correctOptionText: string;
  explanation: string;
  ipa?: string;
  audioText?: string;
  nextCorrectCount: number;
  nextMissed: EcosystemStudyQuestion[];
}

interface MissionResult {
  passed: boolean;
  correctCount: number;
  totalCount: number;
  remainingMissed: EcosystemStudyQuestion[];
}

const MODE_LABELS: Record<TacticalGadgetSpec['usableModes'][number], string> = {
  roam: '3D沙盒',
  range: '3D靶场',
  siege: '攻城战',
  tower: '塔防',
  extraction: '撤离行动',
};

const STUDY_STEPS: { kind: StudyStepKind; label: string; shortLabel: string; count: number; color: string }[] = [
  { kind: 'review', label: '① 弹道复盘 (2关)', shortLabel: '① 弹道复盘', count: 2, color: '#38bdf8' },
  { kind: 'preview_next', label: '② 前哨侦察 (2关)', shortLabel: '② 前哨侦察', count: 2, color: '#a855f7' },
  { kind: 'summary', label: '③ 战区解码 (2关)', shortLabel: '③ 战区解码', count: 2, color: '#2dd48a' },
];

const STEP_GAME_LABELS: Record<StudyStepKind, string> = {
  review: '① 弹道复盘',
  preview_next: '② 前哨侦察',
  summary: '③ 战区解码',
};

const REWARD_KIND_LABELS: Record<ParentRewardDrop['rewardKind'], string> = {
  skin: '武器皮肤',
  gadget_pack: '苍穹战术道具礼包',
  custom_perk: '现实心愿奖励',
};

function renderGadgetIcon(id: TacticalGadgetId, color: string, size = 18) {
  switch (id) {
    case 'frag_grenade':
      return <Flame size={size} color={color} />;
    case 'smoke_grenade':
      return <Wind size={size} color={color} />;
    case 'recon_arrow':
      return <Radar size={size} color={color} />;
    case 'combat_stim':
      return <Syringe size={size} color={color} />;
    case 'emp_c4':
      return <Zap size={size} color={color} />;
  }
}

function pickDefaultTargetGadget(eco: TacticalEcosystemSave): TacticalGadgetId {
  const locked = TACTICAL_GADGETS.find((g) => !eco.unlockedGadgets.includes(g.id));
  if (locked) return locked.id;
  const lowStock = TACTICAL_GADGETS.find((g) => (eco.gadgetStock[g.id] ?? 0) < g.maxCarry);
  return lowStock?.id ?? TACTICAL_GADGETS[0]?.id ?? 'frag_grenade';
}

function formatCalibrationSyllables(audioText?: string): string | null {
  if (!audioText) return null;
  const trimmed = audioText.trim();
  if (!/^[a-zA-Z-]{4,}$/.test(trimmed)) return null;
  const parts = splitSyllables(trimmed);
  return parts.length >= 2 ? parts.join(' · ') : null;
}

function sanitizeChildDropCopy(text: string): string {
  return text
    .replace(/[（(][^（）()]*?(?:付费|充值|零花钱|¥|\d+\s*元)[^（）()]*?[）)]/g, '')
    .replace(/¥\s*\d+(?:\.\d+)?/g, '特别嘉奖')
    .replace(/\d+\s*元(?:零花钱)?/g, '特别嘉奖')
    .replace(/不强制付费|强制付费|付费/g, '特别嘉奖')
    .replace(/三步学习闭环|学习闭环/g, '三步战地解码')
    .replace(/学习任务|学习/g, '战地行动')
    .replace(/核心词汇/g, '词弹')
    .replace(/语法/g, '战术构装')
    .replace(/错题/g, '暗影悬赏')
    .replace(/复习/g, '弹道复盘')
    .replace(/预习/g, '前哨侦察')
    .replace(/考试|期末|中考|高考|真题|考纲|教材/g, '星区闯关')
    .trim();
}

export function GadgetStudyDockModal({
  sector,
  state,
  eco,
  fuelStatus,
  initialTab = 'gadgets',
  speechRate,
  onRecordAnswer,
  onCompleteStudyMission,
  onClaimParentDrop,
  onClose,
}: GadgetStudyDockModalProps) {
  const [activeTab, setActiveTab] = useState<DockTab>(initialTab);
  const [selectedGadgetId, setSelectedGadgetId] = useState<TacticalGadgetId>(() =>
    pickDefaultTargetGadget(eco)
  );
  const [questions, setQuestions] = useState<EcosystemStudyQuestion[]>(() =>
    buildThreeStepStudyMission(sector, state, pickDefaultTargetGadget(eco))
  );
  const [idx, setIdx] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [originalTotal, setOriginalTotal] = useState(() => questions.length || 6);
  const [missedQuestions, setMissedQuestions] = useState<EcosystemStudyQuestion[]>([]);
  const [isRetryPass, setIsRetryPass] = useState(false);
  const [feedback, setFeedback] = useState<QuestionFeedback | null>(null);
  const [result, setResult] = useState<MissionResult | null>(null);
  const [claimedToast, setClaimedToast] = useState('');

  const advanceTimerRef = useRef<number | null>(null);
  const missionAwardedRef = useRef(false);

  const nextSector = useMemo(() => getNextSector(sector), [sector]);
  const currentSectorInfo = SECTOR_MAP[sector];
  const nextSectorInfo = SECTOR_MAP[nextSector];

  const gadgetMap = useMemo(() => {
    const map = new Map<TacticalGadgetId, TacticalGadgetSpec>();
    for (const g of TACTICAL_GADGETS) map.set(g.id, g);
    return map;
  }, []);

  const selectedGadget = gadgetMap.get(selectedGadgetId) || TACTICAL_GADGETS[0];

  const enabledParentDrops = useMemo(
    () => eco.parentDrops.filter((d) => d.enabled),
    [eco.parentDrops]
  );

  const claimableDropsCount = useMemo(() => {
    let count = 0;
    for (const drop of enabledParentDrops) {
      if (!drop.claimedAt && evaluateParentDropProgress(drop, eco, state).unlocked) {
        count += 1;
      }
    }
    return count;
  }, [enabledParentDrops, eco, state]);

  const clearAdvanceTimer = useCallback(() => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
  }, []);

  const handleClose = useCallback(() => {
    clearAdvanceTimer();
    stopSpeech();
    onClose();
  }, [clearAdvanceTimer, onClose]);

  const startFreshMission = useCallback(
    (gadgetId: TacticalGadgetId, switchToStudy = true) => {
      clearAdvanceTimer();
      stopSpeech();
      const fresh = buildThreeStepStudyMission(sector, state, gadgetId);
      missionAwardedRef.current = false;
      setSelectedGadgetId(gadgetId);
      setQuestions(fresh);
      setOriginalTotal(fresh.length || 6);
      setIdx(0);
      setCorrectCount(0);
      setMissedQuestions([]);
      setIsRetryPass(false);
      setFeedback(null);
      setResult(null);
      if (switchToStudy) {
        setActiveTab('study');
      }
    },
    [clearAdvanceTimer, sector, state]
  );

  const startRetryMissed = useCallback(
    (missedList: EcosystemStudyQuestion[], currentHits: number) => {
      if (missedList.length === 0) return;
      clearAdvanceTimer();
      stopSpeech();
      setQuestions(missedList);
      setIdx(0);
      setCorrectCount(currentHits);
      setMissedQuestions([]);
      setIsRetryPass(true);
      setFeedback(null);
      setResult(null);
    },
    [clearAdvanceTimer]
  );

  const currentQuestion = questions[idx];

  const passMin = Math.min(4, Math.max(1, originalTotal));

  const proceedToNextQuestion = useCallback(
    (nextHits: number, nextMissed: EcosystemStudyQuestion[]) => {
      clearAdvanceTimer();
      stopSpeech();
      if (idx + 1 >= questions.length) {
        const clampedHits = Math.min(originalTotal, nextHits);
        const passed = clampedHits >= passMin || (isRetryPass && nextMissed.length === 0);
        setFeedback(null);
        setResult({
          passed,
          correctCount: clampedHits,
          totalCount: originalTotal,
          remainingMissed: nextMissed,
        });
        if (passed) {
          SFX.extractSuccess();
          if (!missionAwardedRef.current) {
            missionAwardedRef.current = true;
            onCompleteStudyMission({
              targetGadgetId: selectedGadgetId,
              nextSectorPreviewed: nextSector,
              correctCount: clampedHits,
              totalCount: originalTotal,
            });
          }
        } else {
          SFX.damage();
        }
      } else {
        setFeedback(null);
        setIdx((prev) => prev + 1);
      }
    },
    [
      clearAdvanceTimer,
      idx,
      isRetryPass,
      nextSector,
      onCompleteStudyMission,
      originalTotal,
      passMin,
      questions.length,
      selectedGadgetId,
    ]
  );

  const handleChooseOption = useCallback(
    (optIdx: number) => {
      if (!currentQuestion || feedback || result) return;
      const ok = optIdx === currentQuestion.answerIndex;
      const correctOptionText = currentQuestion.options[currentQuestion.answerIndex] || '';
      const nextHits = correctCount + (ok ? 1 : 0);
      const nextMissed = ok ? missedQuestions : [...missedQuestions, currentQuestion];

      setCorrectCount(nextHits);
      setMissedQuestions(nextMissed);

      if (ok) {
        SFX.hit(Math.min(nextHits, 6));
        if (currentQuestion.audioText && currentQuestion.silentBeforeAnswer) {
          speakEnglish(currentQuestion.audioText, speechRate);
        }
      } else {
        SFX.ricochet();
        if (currentQuestion.audioText) {
          speakEnglish(currentQuestion.audioText, Math.min(0.75, speechRate));
        }
      }

      setFeedback({
        ok,
        chosenIdx: optIdx,
        correctOptionText,
        explanation: currentQuestion.explanation,
        ipa: currentQuestion.ipa,
        audioText: currentQuestion.audioText,
        nextCorrectCount: nextHits,
        nextMissed,
      });

      onRecordAnswer({
        dimension: currentQuestion.dimension,
        correct: ok,
        vocabId: currentQuestion.vocabId,
        vocabMode: currentQuestion.dimension === 'vocab' ? 'recognition' : undefined,
        coinsBonus: ok ? 160 : 0,
      });

      // Snappy auto-advance ONLY on CORRECT answers; WRONG answers MUST hold until manual confirm!
      if (ok) {
        clearAdvanceTimer();
        advanceTimerRef.current = window.setTimeout(() => {
          proceedToNextQuestion(nextHits, nextMissed);
        }, 950);
      }
    },
    [
      clearAdvanceTimer,
      correctCount,
      currentQuestion,
      feedback,
      missedQuestions,
      onRecordAnswer,
      proceedToNextQuestion,
      result,
      speechRate,
    ]
  );

  // Cleanup timers and TTS on unmount
  useEffect(() => {
    return () => {
      clearAdvanceTimer();
      stopSpeech();
    };
  }, [clearAdvanceTimer]);

  // Anti-spoiler audio playback on question load in Study tab
  useEffect(() => {
    if (activeTab !== 'study' || !currentQuestion || result) {
      stopSpeech();
      return;
    }
    stopSpeech();
    // STRICT ANTI-SPOILER: NEVER auto-speak zh->en or grammar (silentBeforeAnswer === true)
    if (!currentQuestion.silentBeforeAnswer && currentQuestion.audioText) {
      speakEnglish(currentQuestion.audioText, speechRate);
    }
    return () => stopSpeech();
  }, [activeTab, currentQuestion, idx, result, speechRate]);

  // Keyboard shortcuts: 1-4 to pick option, Space/Enter to confirm wrong-answer hold or skip ok delay, Esc to close
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
        return;
      }
      if (activeTab !== 'study' || result) return;

      if (feedback && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault();
        SFX.click();
        proceedToNextQuestion(feedback.nextCorrectCount, feedback.nextMissed);
        return;
      }

      if (!feedback && currentQuestion) {
        const num = Number(e.key);
        if (num >= 1 && num <= currentQuestion.options.length) {
          e.preventDefault();
          handleChooseOption(num - 1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeTab,
    currentQuestion,
    feedback,
    handleChooseOption,
    handleClose,
    proceedToNextQuestion,
    result,
  ]);

  const fuelColor =
    fuelStatus.level === 'full'
      ? 'var(--accent-emerald)'
      : '#f59e0b';

  const fuelPct =
    fuelStatus.maxFreeSorties > 0
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round(((fuelStatus.maxFreeSorties - fuelStatus.sortiesUsed) / fuelStatus.maxFreeSorties) * 100)
          )
        )
      : 100;

  const isStudyInProgress = idx > 0 || Boolean(feedback) || isRetryPass;

  const handleTabSwitch = (nextTab: DockTab) => {
    SFX.click();
    clearAdvanceTimer();
    stopSpeech();
    setActiveTab(nextTab);
  };

  const handleClaimDropClick = (drop: ParentRewardDrop) => {
    SFX.parentAirdrop();
    onClaimParentDrop(drop);
    setClaimedToast(`已解封家庭战功契约「${drop.title}」！`);
    window.setTimeout(() => {
      setClaimedToast((prev) => (prev.includes(drop.title) ? '' : prev));
    }, 3200);
  };

  const fuelDisplayText =
    fuelStatus.level === 'refuel_needed'
      ? '空投补给就绪 · 破解 6 道战地情报（约 90 秒），满载手雷+扫描箭+满格燃料出击！'
      : sanitizeChildDropCopy(fuelStatus.bannerText);

  const renderFuelCard = (compact = false) => (
    <div
      className="panel-inset"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: compact ? 6 : 9,
        borderColor:
          fuelStatus.level === 'refuel_needed'
            ? 'rgba(245, 158, 11, 0.62)'
            : fuelStatus.level === 'warning'
              ? 'rgba(229, 169, 60, 0.48)'
              : 'rgba(45, 212, 138, 0.4)',
        background:
          fuelStatus.level === 'refuel_needed'
            ? 'linear-gradient(135deg, rgba(180, 108, 16, 0.3), rgba(16, 24, 38, 0.94))'
            : fuelStatus.level === 'warning'
              ? 'linear-gradient(135deg, rgba(120, 72, 12, 0.28), rgba(16, 24, 38, 0.94))'
              : 'linear-gradient(135deg, rgba(6, 78, 59, 0.34), rgba(16, 24, 38, 0.94))',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <BatteryCharging size={18} color={fuelColor} />
          <strong style={{ fontSize: 14, color: '#f8fafc' }}>战备燃料 · 空投补给站</strong>
          <span
            className="tag"
            style={{
              background: fuelStatus.level === 'full' ? 'rgba(45, 212, 138, 0.18)' : 'rgba(245, 158, 11, 0.2)',
              color: fuelColor,
              fontFamily: 'var(--font-mono)',
            }}
          >
            {fuelStatus.level === 'full'
              ? '燃料满格'
              : fuelStatus.level === 'warning'
                ? '补给即将就绪'
                : '空投补给就绪'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12, fontFamily: 'var(--font-mono)' }}>
          <span style={{ color: '#cbd5e1' }}>
            连续出击 {fuelStatus.sortiesUsed}/{fuelStatus.maxFreeSorties}
          </span>
          <span style={{ color: 'var(--accent-cyan)', fontWeight: 700 }}>
            战备充能占比 {fuelStatus.studyRatioPct}%
          </span>
        </div>
      </div>

      <div className="progress-track" style={{ height: 9 }}>
        <div
          className={`progress-fill ${fuelStatus.level === 'full' ? '' : 'progress-fill-amber'}`}
          style={{ width: `${Math.max(12, fuelPct)}%` }}
        />
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <span style={{ fontSize: 12.4, color: fuelStatus.level === 'refuel_needed' ? '#fde68a' : '#cbd5e1', lineHeight: 1.45, fontWeight: fuelStatus.level === 'refuel_needed' ? 600 : 400 }}>
          {fuelDisplayText}
        </span>
        {activeTab !== 'study' && (
          <button
            type="button"
            className={`btn btn-sm ${fuelStatus.level === 'refuel_needed' ? 'btn-primary' : 'btn-emerald'}`}
            style={{ minHeight: 40 }}
            onClick={() => {
              SFX.click();
              startFreshMission(selectedGadgetId, true);
            }}
          >
            <BookOpen size={13} /> 领满载空投补给（6 关 · 约 90 秒）
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="wpicker-backdrop" onClick={handleClose}>
      <div
        className="wpicker-modal"
        style={{
          width: 'min(920px, 100%)',
          maxHeight: 'min(92dvh, 820px)',
          borderColor:
            activeTab === 'parent_drops'
              ? 'rgba(250, 204, 21, 0.58)'
              : activeTab === 'study'
                ? 'rgba(56, 189, 248, 0.58)'
                : 'rgba(45, 212, 138, 0.5)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="wpicker-header">
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="tag tag-emerald">战术空投补给站</span>
              <span className="tag tag-cyan" style={{ fontFamily: 'var(--font-mono)' }}>
                {sector} {currentSectorInfo?.unitLabel} → 侦察 {nextSector} {nextSectorInfo?.unitLabel}
              </span>
            </div>
            <h2 style={{ fontSize: 18, color: '#f8fafc', marginTop: 5 }}>
              战术空投补给站 · 三步战地解码 · 家庭战功契约
            </h2>
          </div>
          <button
            type="button"
            className="hud-icon-btn"
            style={{ minWidth: 42, minHeight: 42 }}
            onClick={handleClose}
            aria-label="关闭战术空投补给站"
          >
            <X size={16} />
          </button>
        </div>

        {/* 3 Main Tabs */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', flexShrink: 0 }}>
          <button
            id="dock-tab-gadgets"
            type="button"
            className={`btn btn-sm ${activeTab === 'gadgets' ? 'btn-emerald' : 'btn-secondary'}`}
            style={{ minHeight: 40 }}
            onClick={() => handleTabSwitch('gadgets')}
          >
            <Zap size={14} />
            <span>苍穹战术道具库</span>
            <span
              className="tag"
              style={{
                padding: '1px 6px',
                fontSize: 10.5,
                fontFamily: 'var(--font-mono)',
                background: activeTab === 'gadgets' ? 'rgba(8,21,15,0.28)' : undefined,
                color: activeTab === 'gadgets' ? '#08150f' : undefined,
              }}
            >
              {eco.unlockedGadgets.length}/{TACTICAL_GADGETS.length}
            </span>
          </button>

          <button
            id="dock-tab-study"
            type="button"
            className={`btn btn-sm ${activeTab === 'study' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ minHeight: 40 }}
            onClick={() => handleTabSwitch('study')}
          >
            <BookOpen size={14} />
            <span>三步战地解码补给</span>
            <span
              className="tag"
              style={{
                padding: '1px 6px',
                fontSize: 10.5,
                background:
                  fuelStatus.level === 'refuel_needed'
                    ? 'rgba(245, 158, 11, 0.92)'
                    : activeTab === 'study'
                      ? 'rgba(17,20,24,0.24)'
                      : undefined,
                color:
                  fuelStatus.level === 'refuel_needed'
                    ? '#111418'
                    : activeTab === 'study'
                      ? '#111418'
                      : undefined,
              }}
            >
              {fuelStatus.level === 'refuel_needed' ? '空投就绪' : '6关补给'}
            </span>
          </button>

          <button
            id="dock-tab-parent-drops"
            type="button"
            className={`btn btn-sm ${activeTab === 'parent_drops' ? 'btn-primary' : 'btn-secondary'}`}
            style={
              claimableDropsCount > 0 && activeTab !== 'parent_drops'
                ? {
                    borderColor: 'rgba(250, 204, 21, 0.85)',
                    boxShadow: '0 0 14px rgba(250, 204, 21, 0.35)',
                  }
                : undefined
            }
            onClick={() => handleTabSwitch('parent_drops')}
          >
            <Gift size={14} />
            <span>家长空投奖励箱</span>
            {claimableDropsCount > 0 ? (
              <span
                className="tag"
                style={{
                  padding: '1px 6px',
                  fontSize: 10.5,
                  background: '#ef4444',
                  color: '#fff',
                }}
              >
                {claimableDropsCount} 可领!
              </span>
            ) : (
              <span
                className="tag"
                style={{
                  padding: '1px 6px',
                  fontSize: 10.5,
                  fontFamily: 'var(--font-mono)',
                  background: activeTab === 'parent_drops' ? 'rgba(17,20,24,0.24)' : undefined,
                  color: activeTab === 'parent_drops' ? '#111418' : undefined,
                }}
              >
                {enabledParentDrops.length}
              </span>
            )}
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            paddingRight: 2,
          }}
        >
          {/* ==================== TAB 1: GADGETS ==================== */}
          {activeTab === 'gadgets' && (
            <>
              {renderFuelCard()}

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(255px, 1fr))',
                  gap: 10,
                }}
              >
                {TACTICAL_GADGETS.map((gadget) => {
                  const isUnlocked = eco.unlockedGadgets.includes(gadget.id);
                  const stock = eco.gadgetStock[gadget.id] ?? 0;
                  const isFull = isUnlocked && stock >= gadget.maxCarry;
                  const usableLabels = gadget.usableModes.map((m) => MODE_LABELS[m]).join(' · ');
                  const recThemes = Object.values(STAGE_WAR_MACHINE_THEMES).filter((th) =>
                    th.recommendedGadgets.includes(gadget.id)
                  );

                  return (
                    <div
                      key={gadget.id}
                      className="panel-inset"
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: 10,
                        borderColor: isUnlocked ? `${gadget.color}66` : 'rgba(148, 163, 184, 0.22)',
                        background: isUnlocked
                          ? `linear-gradient(160deg, ${gadget.color}14 0%, rgba(14, 18, 23, 0.96) 65%)`
                          : 'rgba(14, 18, 23, 0.92)',
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                            <div
                              style={{
                                width: 34,
                                height: 34,
                                borderRadius: 9,
                                background: `${gadget.color}20`,
                                border: `1px solid ${gadget.color}55`,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                              }}
                            >
                              {renderGadgetIcon(gadget.id, gadget.color, 18)}
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontSize: 15, fontWeight: 800, color: '#f8fafc', lineHeight: 1.2 }}>
                                {gadget.name}
                              </div>
                              <div style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: gadget.color }}>
                                {gadget.codename}
                              </div>
                            </div>
                          </div>

                          <span
                            className="tag"
                            style={{
                              fontFamily: 'var(--font-mono)',
                              fontWeight: 800,
                              fontSize: 12.5,
                              background: isUnlocked ? `${gadget.color}26` : 'rgba(255,255,255,0.06)',
                              color: isUnlocked ? gadget.color : 'var(--text-muted)',
                            }}
                          >
                            {isUnlocked ? `×${stock}` : '未解锁'}
                          </span>
                        </div>

                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                          <span className="tag" style={{ fontFamily: 'var(--font-mono)' }}>
                            快捷键 [{gadget.hotkey}]
                          </span>
                          <span className="tag tag-emerald">全模式通用</span>
                          <span className="tag" style={{ fontFamily: 'var(--font-mono)' }}>
                            CD {gadget.cooldownSec}s · 上限 {gadget.maxCarry}
                          </span>
                        </div>

                        <div style={{ fontSize: 12.5, fontWeight: 700, color: '#e2e8f0' }}>
                          {gadget.tagline}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                          {gadget.effectDesc}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          适用战场：{usableLabels}
                        </div>
                        {recThemes.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                            {recThemes.map((th) => (
                              <span
                                key={`${gadget.id}-st-${th.stage}`}
                                className="tag"
                                style={{
                                  fontSize: 10.5,
                                  background: `${th.accentColor}1a`,
                                  color: th.accentColor,
                                  border: `1px solid ${th.accentColor}40`,
                                }}
                              >
                                第{th.stage}关 · {th.title}
                              </span>
                            ))}
                          </div>
                        )}

                        {!isUnlocked && (
                          <div
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                              fontSize: 11.5,
                              color: '#fde68a',
                              padding: '4px 8px',
                              borderRadius: 6,
                              background: 'rgba(229, 169, 60, 0.12)',
                            }}
                          >
                            <Lock size={12} /> 解锁条件：{gadget.unlockRequirementLabel}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        className={`btn btn-sm ${isUnlocked ? (isFull ? 'btn-secondary' : 'btn-emerald') : 'btn-primary'}`}
                        style={{ width: '100%', whiteSpace: 'normal', lineHeight: 1.3, padding: '8px 10px' }}
                        onClick={() => {
                          SFX.click();
                          startFreshMission(gadget.id, true);
                        }}
                      >
                        {isUnlocked ? <Unlock size={14} /> : <Sparkles size={14} />}
                        <span>
                          {isFull
                            ? '库存已满 · 完成 6 关战地解码（复盘+侦察+解码）回满燃料'
                            : `完成 6 关战地解码（复盘+侦察+解码）${isUnlocked ? '补充' : '解锁/补充'} +${gadget.restockPerStudy}`}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* ==================== TAB 2: 3-STEP TACTICAL DECODE LOOP ==================== */}
          {activeTab === 'study' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
              {fuelStatus.level === 'refuel_needed' && !result && renderFuelCard(true)}

              {/* Target Gadget Selector Strip */}
              <div
                className="panel-inset"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  padding: '10px 12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, color: '#f8fafc' }}>
                    {selectedGadget && renderGadgetIcon(selectedGadget.id, selectedGadget.color, 16)}
                    <span>
                      本轮补给目标：
                      <strong style={{ color: selectedGadget?.color || 'var(--accent-amber)' }}>
                        {selectedGadget?.name}（+{selectedGadget?.restockPerStudy ?? 2}）
                      </strong>{' '}
                      + 战备燃料回满
                    </span>
                  </div>
                  <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                    累计完成战地解码：{eco.studyCyclesCompleted} 次
                  </span>
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {TACTICAL_GADGETS.map((g) => {
                    const active = g.id === selectedGadgetId;
                    const stock = eco.gadgetStock[g.id] ?? 0;
                    const unlocked = eco.unlockedGadgets.includes(g.id);
                    return (
                      <button
                        key={g.id}
                        type="button"
                        disabled={isStudyInProgress && !result}
                        className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                        style={{
                          padding: '4px 9px',
                          fontSize: 11.5,
                          opacity: isStudyInProgress && !result && !active ? 0.45 : 1,
                        }}
                        onClick={() => {
                          SFX.click();
                          startFreshMission(g.id, true);
                        }}
                      >
                        <span>{g.name}</span>
                        <span style={{ fontFamily: 'var(--font-mono)', opacity: 0.85 }}>
                          {unlocked ? `×${stock}` : '待解锁'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3-Step Visual Progress Tracker */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                  gap: 8,
                }}
              >
                {STUDY_STEPS.map((st, stepIdx) => {
                  const activeStepKind = currentQuestion?.step;
                  const activeStepOrder = activeStepKind
                    ? STUDY_STEPS.findIndex((s) => s.kind === activeStepKind)
                    : -1;
                  const isCompleted =
                    Boolean(result?.passed) || (!isRetryPass && activeStepOrder > stepIdx);
                  const isCurrent = !result && activeStepKind === st.kind;

                  return (
                    <div
                      key={st.kind}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 9,
                        background: isCurrent
                          ? `${st.color}22`
                          : isCompleted
                            ? 'rgba(45, 212, 138, 0.14)'
                            : 'rgba(15, 23, 38, 0.72)',
                        border: `1.5px solid ${
                          isCurrent
                            ? st.color
                            : isCompleted
                              ? 'rgba(45, 212, 138, 0.55)'
                              : 'rgba(148, 163, 184, 0.2)'
                        }`,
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
                          gap: 4,
                          fontSize: 12,
                          fontWeight: 800,
                          color: isCurrent ? '#fff' : isCompleted ? '#6ee7b7' : '#94a3b8',
                        }}
                      >
                        <span>{st.label}</span>
                        {isCompleted && <CheckCircle2 size={13} color="#2dd48a" />}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {st.kind === 'review'
                          ? `锁定 ${sector} 战区核心词弹`
                          : st.kind === 'preview_next'
                            ? `前哨侦察 ${nextSector} 新星区`
                            : '词弹+战术构装综合解码'}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Quiz Card or Completion Screen */}
              {result ? (
                <div
                  className="roam3d-quiz-card"
                  style={{
                    width: '100%',
                    maxHeight: 'none',
                    borderColor: result.passed ? '#2dd48a' : '#f59e0b',
                    alignItems: 'center',
                    textAlign: 'center',
                    padding: '20px 18px',
                  }}
                >
                  {result.passed ? (
                    <>
                      <Award size={42} color="#facc15" />
                      <h3 style={{ fontSize: 20, color: '#fde047' }}>
                        三步战地解码通关！（{result.correctCount} / {result.totalCount}）
                      </h3>
                      <div style={{ fontSize: 13.5, color: '#e2e8f0', maxWidth: 520, lineHeight: 1.55 }}>
                        已完成「① 弹道复盘 {sector} → ② 前哨侦察 {nextSector} → ③ 战区解码」！
                        <br />
                        <strong style={{ color: selectedGadget?.color || '#2dd48a' }}>
                          {selectedGadget?.name} 已解锁/补充 +{selectedGadget?.restockPerStudy ?? 2}
                        </strong>
                        ，并且战备燃料已回满，随时投入 3D 战场！
                      </div>
                      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginTop: 4 }}>
                        <button
                          type="button"
                          className="btn btn-emerald"
                          onClick={() => handleTabSwitch('gadgets')}
                        >
                          <ShieldCheck size={15} /> 查看我的战术道具库
                        </button>
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => {
                            SFX.click();
                            startFreshMission(selectedGadgetId, true);
                          }}
                        >
                          <RotateCcw size={15} /> 再来一轮继续囤货
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={handleClose}
                        >
                          返回战场出击
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <AlertTriangle size={38} color="#f59e0b" />
                      <h3 style={{ fontSize: 18.5, color: '#fde68a' }}>
                        本轮已命中 {result.correctCount} / {result.totalCount}（命中 ≥ {passMin} 关解锁补给）
                      </h3>
                      <div style={{ fontSize: 13, color: '#cbd5e1', maxWidth: 500, lineHeight: 1.5 }}>
                        已为你锁定 {result.remainingMissed.length} 道偏差情报！逐个完成弹道校准，就能立即解锁{' '}
                        <strong style={{ color: selectedGadget?.color }}>{selectedGadget?.name}</strong> 并满格燃料出击！
                      </div>
                      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginTop: 6 }}>
                        {result.remainingMissed.length > 0 && (
                          <button
                            id="btn-study-retry-missed"
                            type="button"
                            className="btn btn-primary"
                            onClick={() => {
                              SFX.click();
                              startRetryMissed(result.remainingMissed, result.correctCount);
                            }}
                          >
                            <RotateCcw size={15} /> 战术校准偏差目标（{result.remainingMissed.length} 关）
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => {
                            SFX.click();
                            startFreshMission(selectedGadgetId, true);
                          }}
                        >
                          重新抽取 6 关挑战
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ) : currentQuestion ? (
                <div
                  className="roam3d-quiz-card"
                  style={{
                    width: '100%',
                    maxHeight: 'none',
                    borderColor:
                      currentQuestion.step === 'review'
                        ? 'rgba(56, 189, 248, 0.7)'
                        : currentQuestion.step === 'preview_next'
                          ? 'rgba(168, 85, 247, 0.75)'
                          : 'rgba(45, 212, 138, 0.75)',
                  }}
                >
                  {/* Question Header */}
                  <div className="roam3d-quiz-head" style={{ flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span
                        className={`tag ${
                          currentQuestion.step === 'review'
                            ? 'tag-cyan'
                            : currentQuestion.step === 'preview_next'
                              ? 'tag-purple'
                              : 'tag-emerald'
                        }`}
                      >
                        {isRetryPass ? '战术校准 · ' : ''}
                        {STEP_GAME_LABELS[currentQuestion.step]}
                      </span>
                      <span className="tag" style={{ fontFamily: 'var(--font-mono)' }}>
                        {currentQuestion.sector}
                      </span>
                      <span className="tag tag-amber">
                        {currentQuestion.dimension === 'vocab' ? '词弹解码' : '战术构装'}
                      </span>
                      {currentQuestion.silentBeforeAnswer && !feedback && (
                        <span className="tag" style={{ fontSize: 10.5 }}>
                          静音侦察 · 锁定后播放声呐
                        </span>
                      )}
                    </div>

                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: '#cbd5e1', fontWeight: 700 }}>
                      第 {idx + 1}/{questions.length} 关 · 已命中 {correctCount}/{originalTotal}（≥{passMin} 过关）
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
                      padding: '8px 6px',
                    }}
                  >
                    {currentQuestion.subPrompt && (
                      <span className="tag tag-amber">{sanitizeChildDropCopy(currentQuestion.subPrompt)}</span>
                    )}
                    <div
                      style={{
                        fontSize: currentQuestion.prompt.length > 36 ? 16 : 20,
                        fontWeight: 800,
                        color: '#f8fafc',
                        lineHeight: 1.45,
                        whiteSpace: 'pre-line',
                      }}
                    >
                      {currentQuestion.prompt}
                    </div>

                    {/* Show IPA & audio BEFORE answering ONLY when NOT silentBeforeAnswer */}
                    {!currentQuestion.silentBeforeAnswer && (currentQuestion.audioText || currentQuestion.ipa) && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ minHeight: 40, fontFamily: 'var(--font-ipa, var(--font-mono))', color: '#7dd3fc' }}
                        onClick={() =>
                          currentQuestion.audioText && speakEnglish(currentQuestion.audioText, speechRate)
                        }
                      >
                        <Volume2 size={14} />
                        <span>{currentQuestion.ipa || '播放声呐读音'}</span>
                      </button>
                    )}
                  </div>

                  {/* Feedback Banner (with mandatory WRONG-ANSWER HOLD & calm amber calibration!) */}
                  {feedback && (
                    feedback.ok ? (
                      <div
                        className="range3d-killfeed ok"
                        style={{ width: '100%', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, textAlign: 'left', flex: '1 1 200px' }}>
                          <CheckCircle2 size={15} style={{ flexShrink: 0 }} />
                          <span>精准命中！{feedback.explanation}</span>
                        </span>
                        <div style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                          {feedback.audioText && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              style={{ minHeight: 38, padding: '4px 8px', fontSize: 11.5, color: '#7dd3fc' }}
                              onClick={() => speakEnglish(feedback.audioText!, speechRate)}
                            >
                              <Volume2 size={12} /> 声呐
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            style={{ minHeight: 38, padding: '4px 10px', fontSize: 12 }}
                            onClick={() => {
                              SFX.click();
                              proceedToNextQuestion(feedback.nextCorrectCount, feedback.nextMissed);
                            }}
                          >
                            {idx + 1 >= questions.length ? '查看战果 →' : '下一关 →'}
                          </button>
                        </div>
                      </div>
                    ) : (() => {
                      const calSyllables = formatCalibrationSyllables(feedback.audioText);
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
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                              <span
                                className="tag tag-amber"
                                style={{ fontWeight: 800, fontSize: 11.5 }}
                              >
                                {calSyllables ? '密钥偏差 · 音节校准' : '弹道偏差 · 战术校准'}
                              </span>
                              <strong style={{ fontSize: 14.5, color: '#fef3c7' }}>
                                精准目标：{feedback.correctOptionText}
                              </strong>
                              {feedback.ipa && (
                                <span
                                  style={{
                                    fontFamily: 'var(--font-ipa, var(--font-mono))',
                                    fontSize: 12.5,
                                    color: '#7dd3fc',
                                  }}
                                >
                                  {feedback.ipa}
                                </span>
                              )}
                            </div>
                            {feedback.audioText && (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                style={{ padding: '5px 10px', fontSize: 12, color: '#7dd3fc' }}
                                onClick={() => speakEnglish(feedback.audioText!, Math.min(0.75, speechRate))}
                              >
                                <Volume2 size={13} /> 0.75× 慢速跟读
                              </button>
                            )}
                          </div>
                          {calSyllables && (
                            <div style={{ fontSize: 12.2, color: '#93c5fd', fontFamily: 'var(--font-mono)' }}>
                              音节拆解：<strong style={{ color: '#fde68a' }}>{calSyllables}</strong>
                            </div>
                          )}
                          <div style={{ fontSize: 13, lineHeight: 1.55, color: '#f1f5f9', fontWeight: 500 }}>
                            校准解析：{feedback.explanation}
                          </div>
                          <button
                            id="btn-study-dock-continue"
                            type="button"
                            className="btn btn-primary quiz-confirm-btn"
                            style={{ width: '100%', justifyContent: 'center', fontWeight: 800, padding: '10px 14px' }}
                            onClick={() => {
                              SFX.click();
                              proceedToNextQuestion(feedback.nextCorrectCount, feedback.nextMissed);
                            }}
                          >
                            {idx + 1 >= questions.length ? '校准完成 · 查看本轮战果' : '校准完成 · 锁定下一目标'}
                            <span style={{ opacity: 0.85, fontSize: 11.5, marginLeft: 4 }}>(Space / Enter)</span>
                          </button>
                        </div>
                      );
                    })()
                  )}

                  {/* Strict 4-Option Multiple-Choice Grid */}
                  <div className="roam3d-quiz-grid">
                    {currentQuestion.options.map((optText, optIdx) => {
                      const isRight = feedback !== null && optIdx === currentQuestion.answerIndex;
                      const isWrong = feedback !== null && !feedback.ok && feedback.chosenIdx === optIdx;
                      const keyLabel = ['A', 'B', 'C', 'D'][optIdx] || String(optIdx + 1);

                      return (
                        <button
                          key={`${currentQuestion.id}-opt-${optIdx}`}
                          id={`study-dock-opt-${optIdx}`}
                          type="button"
                          disabled={Boolean(feedback)}
                          className={`range3d-fire-btn ${isRight ? 'correct' : isWrong ? 'wrong' : ''}`}
                          style={{ justifyContent: 'flex-start', textAlign: 'left', padding: '11px 12px' }}
                          onClick={() => handleChooseOption(optIdx)}
                        >
                          <span
                            style={{
                              width: 24,
                              height: 24,
                              borderRadius: 6,
                              background: isRight
                                ? 'rgba(45, 212, 138, 0.35)'
                                : isWrong
                                  ? 'rgba(244, 63, 94, 0.35)'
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
                  <p style={{ color: 'var(--text-secondary)', marginBottom: 10 }}>战地情报准备中，点击重新生成本轮 6 关解码行动。</p>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ minHeight: 40 }}
                    onClick={() => startFreshMission(selectedGadgetId, true)}
                  >
                    启动三步战地解码
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ==================== TAB 3: FAMILY HONOR CONTRACTS / PARENT DROPS ==================== */}
          {activeTab === 'parent_drops' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
              <div
                className="panel-inset"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 8,
                  borderColor: 'rgba(245, 158, 11, 0.42)',
                  background:
                    'linear-gradient(135deg, rgba(245, 158, 11, 0.14) 0%, rgba(56, 189, 248, 0.12) 100%)',
                }}
              >
                <span style={{ fontSize: 12.6, color: '#fef3c7', fontWeight: 700, lineHeight: 1.45 }}>
                  家庭战功契约 · 指挥官特别嘉奖令 — 凭自己的硬核战功达成目标，即可亲手解封专属嘉奖空投！
                </span>
                <span className="tag tag-cyan">硬核战功 · 亲手达标解封</span>
              </div>

              {claimedToast && (
                <div
                  className="range3d-killfeed ok"
                  style={{ width: '100%', justifyContent: 'center', padding: '9px 14px' }}
                >
                  <Sparkles size={15} /> {claimedToast}
                </div>
              )}

              {enabledParentDrops.length === 0 ? (
                <div
                  className="panel-inset"
                  style={{ textAlign: 'center', padding: '28px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}
                >
                  <Gift size={32} color="var(--text-muted)" />
                  <strong style={{ fontSize: 15, color: '#e2e8f0' }}>家庭战功契约箱暂时为空</strong>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', maxWidth: 420 }}>
                    家长指挥官可以在「家长终端」为你签发专属涂装、苍穹战术道具礼包或特别嘉奖令，亲手达成战功就能在这里一键解封！
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {enabledParentDrops.map((drop) => {
                    const prog = evaluateParentDropProgress(drop, eco, state);
                    const isClaimed = Boolean(drop.claimedAt);
                    const canClaim = prog.unlocked && !isClaimed;
                    const skinSpec = drop.skinId ? getSkinSpec(drop.skinId) : null;
                    const gadgetEntries = drop.gadgetPack
                      ? (Object.entries(drop.gadgetPack) as [TacticalGadgetId, number][]).filter(([, n]) => n > 0)
                      : [];
                    const cleanDesc = sanitizeChildDropCopy(drop.description);
                    const cleanCondLabel = sanitizeChildDropCopy(drop.conditionLabel);

                    return (
                      <div
                        key={drop.id}
                        className={`panel-inset parent-drop-card ${canClaim ? 'ready-claim' : ''} ${isClaimed ? 'claimed' : ''}`}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 10,
                          borderColor: canClaim
                            ? 'rgba(250, 204, 21, 0.85)'
                            : isClaimed
                              ? 'rgba(45, 212, 138, 0.45)'
                              : 'rgba(56, 189, 248, 0.34)',
                          boxShadow: canClaim ? '0 0 22px rgba(250, 204, 21, 0.2)' : undefined,
                          background: canClaim
                            ? 'linear-gradient(135deg, rgba(250, 204, 21, 0.14) 0%, rgba(16, 28, 46, 0.96) 72%)'
                            : 'linear-gradient(135deg, rgba(245, 158, 11, 0.06) 0%, rgba(15, 24, 38, 0.94) 68%)',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
                          <div style={{ flex: '1 1 250px', minWidth: 0 }}>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
                              <span className="tag tag-cyan">{REWARD_KIND_LABELS[drop.rewardKind]}</span>
                              <span
                                className="tag"
                                style={{
                                  background: drop.isOptionalPaid
                                    ? 'linear-gradient(135deg, rgba(245, 158, 11, 0.24), rgba(56, 189, 248, 0.22))'
                                    : 'rgba(45, 212, 138, 0.18)',
                                  color: drop.isOptionalPaid ? '#fde68a' : '#6ee7b7',
                                  border: drop.isOptionalPaid
                                    ? '1px solid rgba(245, 158, 11, 0.48)'
                                    : '1px solid rgba(45, 212, 138, 0.38)',
                                }}
                              >
                                {drop.isOptionalPaid
                                  ? '家庭战功契约 · 指挥官特别嘉奖令'
                                  : '战功达标 · 荣誉解封'}
                              </span>
                              {isClaimed && (
                                <span className="tag tag-emerald">
                                  <CheckCircle2 size={11} /> 已铭刻战功
                                </span>
                              )}
                            </div>

                            <div style={{ fontSize: 15.5, fontWeight: 800, color: '#f8fafc' }}>{drop.title}</div>
                            {cleanDesc && (
                              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                                {cleanDesc}
                              </div>
                            )}

                            {/* Reward Contents */}
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 7 }}>
                              {skinSpec && (
                                <span
                                  className="tag"
                                  style={{
                                    background: `${drop.customSkinHex || skinSpec.color}22`,
                                    color: drop.customSkinHex || skinSpec.color,
                                    border: `1px solid ${drop.customSkinHex || skinSpec.color}66`,
                                  }}
                                >
                                  武器皮肤：{skinSpec.name}
                                </span>
                              )}
                              {gadgetEntries.map(([gId, qty]) => {
                                const spec = gadgetMap.get(gId);
                                return (
                                  <span
                                    key={gId}
                                    className="tag"
                                    style={{
                                      background: `${spec?.color || '#38bdf8'}22`,
                                      color: spec?.color || '#7dd3fc',
                                    }}
                                  >
                                    {spec?.name || gId} ×{qty}
                                  </span>
                                );
                              })}
                              {drop.coinsBonus && drop.coinsBonus > 0 ? (
                                <span className="tag tag-amber">
                                  <Coins size={11} /> +{drop.coinsBonus.toLocaleString()} 星盾币
                                </span>
                              ) : null}
                            </div>

                            {/* Honor Unlock Inscription (ZERO price/money wording!) */}
                            <div
                              style={{
                                marginTop: 7,
                                padding: '5px 9px',
                                borderRadius: 6,
                                background: 'rgba(56, 189, 248, 0.09)',
                                border: '1px solid rgba(56, 189, 248, 0.28)',
                                fontSize: 11.8,
                                color: '#bae6fd',
                              }}
                            >
                              {isClaimed
                                ? `荣誉铭文：亲手达成「${cleanCondLabel}」，已获指挥官特别嘉奖认证`
                                : `战功铭文：亲手达成「${cleanCondLabel}」即可凭硬核实力解封此份嘉奖令`}
                            </div>
                          </div>

                          <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center' }}>
                            {isClaimed ? (
                              <span
                                className="tag tag-emerald"
                                style={{ padding: '7px 12px', fontSize: 12.5 }}
                              >
                                <CheckCircle2 size={14} /> 已解封嘉奖
                              </span>
                            ) : canClaim ? (
                              <button
                                id={`btn-claim-drop-${drop.id}`}
                                type="button"
                                className="btn btn-primary"
                                style={{
                                  background: 'linear-gradient(135deg, #facc15 0%, #f59e0b 60%, #fb923c 100%)',
                                  color: '#0b1018',
                                  fontWeight: 900,
                                  boxShadow: '0 0 20px rgba(250, 204, 21, 0.55)',
                                }}
                                onClick={() => handleClaimDropClick(drop)}
                              >
                                <Sparkles size={15} /> 立即解封战功空投！
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                style={{ minHeight: 40 }}
                                onClick={() => {
                                  SFX.click();
                                  startFreshMission(selectedGadgetId, true);
                                }}
                              >
                                去解码冲刺 →
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Progress Bar */}
                        <div>
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              fontSize: 12,
                              marginBottom: 5,
                              gap: 8,
                              flexWrap: 'wrap',
                            }}
                          >
                            <span style={{ color: 'var(--text-secondary)' }}>{cleanCondLabel}</span>
                            <span
                              style={{
                                fontFamily: 'var(--font-mono)',
                                fontWeight: 800,
                                color: prog.unlocked ? 'var(--accent-emerald)' : 'var(--accent-amber)',
                              }}
                            >
                              {prog.current} / {prog.target} ({prog.pct}%)
                            </span>
                          </div>
                          <div className="progress-track">
                            <div
                              className={`progress-fill ${prog.unlocked ? '' : 'progress-fill-amber'}`}
                              style={{ width: `${Math.min(100, Math.max(0, prog.pct))}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
