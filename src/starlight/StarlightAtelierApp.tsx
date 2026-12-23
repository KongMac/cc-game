import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  GraduationCap,
  Settings,
  Volume2,
  X,
} from 'lucide-react';
import {
  IconBolt,
  IconBook,
  IconCoffee,
  IconCouture,
  IconFlame,
  IconGlobe,
  IconItaBag,
  IconMusicWave,
  IconPaw,
  IconPostcard,
  IconShield,
  IconStarlight,
  IconTrophy,
} from '../components/UiIcons';
import {
  DEFAULT_PARENT_EXAM_CONFIG,
  SEMESTER_UNIT_LIST,
  evaluateTournamentPhases,
  getPendingWrongWords,
  loadTournamentState,
  recordTournamentCombatResult,
  recordUnitExamResult,
  recordWrongRevengeCleared,
  type ParentExamConfig,
  type PendingWrongWordItem,
  type TournamentPhaseEvaluation,
  type TournamentPhaseSpec,
  type TournamentProgressState,
} from '../data/examTournamentEngine';
import {
  getSprintGrammarSummary,
  type GrammarAttemptResult,
  type GrammarModuleSpec,
} from '../data/grammarMasteryEngine';
import {
  getEditionMeta,
  getGradeLabel,
  type CurriculumSettings,
} from '../data/k12Curriculum';
import type { ParentSubscriptionState } from '../data/monetizationCatalog';
import {
  computeDailyFullPlan,
  matchRegionCurriculum,
  type MatchedRegionCurriculum,
  type StudentRegionStudyProfile,
} from '../data/regionCurriculumMap';
import type { TacticalEcosystemSave } from '../data/tacticalEcosystem';
import {
  getAgeBandFromGrade,
  pickPetSpeechBubble,
} from '../data/youthCultureDeck';
import {
  applyPlatformDocumentAttributes,
  getPlatformBadgeLabel,
  isWeChatMiniProgram,
  triggerHaptic,
} from '../platform/platformBridge';
import type { NavTab, PlayerState, SkillDimension } from '../types/game';
import { speakEnglish, stopSpeech } from '../utils/sound';
import { getTodayKey } from '../utils/storage';
import { StarlightScene3D } from './StarlightScene3D';
import type { StarlightMissionCompletion, StarlightPlayMode } from './StarlightPlayModals';
import type { WardrobeItaBagTab } from './StarlightWardrobeItaBag';
import {
  STARLIGHT_BRAND,
  getStarlightCity,
  getStarlightGoods,
  getStarlightOutfit,
  getStarlightPet,
  getStarlightTea,
  getStarlightWeather,
} from './starlightCatalog';
import { STARLIGHT_SFX, setStarlightSoundEnabled } from './starlightSound';
import {
  MAX_ITABAG_SLOTS,
  getStarlightDailyLoopStatus,
  loadStarlightState,
  recordCafeOrderCompleted,
  recordNovaConcertResult,
  recordPetPostcardClaimed,
  syncUnlockedTeasByWords,
  type StarlightAtelierState,
} from './starlightState';

const StarlightPlayModals = lazy(() =>
  import('./StarlightPlayModals').then((m) => ({ default: m.StarlightPlayModals }))
);
const StarlightWardrobeItaBag = lazy(() =>
  import('./StarlightWardrobeItaBag').then((m) => ({ default: m.StarlightWardrobeItaBag }))
);
const ExamTournamentModal = lazy(() =>
  import('../components/ExamTournamentModal').then((m) => ({ default: m.ExamTournamentModal }))
);
const DailyFullPlanModal = lazy(() =>
  import('../components/DailyFullPlanModal').then((m) => ({ default: m.DailyFullPlanModal }))
);
const CurriculumSelectorModal = lazy(() =>
  import('../components/CurriculumSelectorModal').then((m) => ({
    default: m.CurriculumSelectorModal,
  }))
);
const ParentDashboard = lazy(() =>
  import('../components/ParentDashboard').then((m) => ({ default: m.ParentDashboard }))
);
const GrammarEngineLab = lazy(() =>
  import('../components/GrammarEngineLab').then((m) => ({ default: m.GrammarEngineLab }))
);

export interface StarlightAtelierAppProps {
  accountId: string;
  state: PlayerState;
  eco?: TacticalEcosystemSave;
  curriculum: CurriculumSettings;
  regionProfile: StudentRegionStudyProfile;
  matchedRegion?: MatchedRegionCurriculum;
  tournamentState?: TournamentProgressState;
  tournamentEvals?: TournamentPhaseEvaluation[];
  pendingWrongWords?: PendingWrongWordItem[];
  onUpdateState?: (patch: Partial<PlayerState>) => void;
  onUpdateEco?: (next: TacticalEcosystemSave) => void;
  onUpdateCurriculum: (next: CurriculumSettings) => void;
  onUpdateRegionProfile: (next: StudentRegionStudyProfile) => void;
  onRecordAnswer: (payload: {
    dimension: SkillDimension;
    correct: boolean;
    vocabId?: string;
    vocabMode?: 'recognition' | 'spelling';
    coinsBonus?: number;
  }) => void;
  onWrongWordsCleared?: (wordIds: string[]) => void;
  onTournamentStateChange?: (next: TournamentProgressState) => void;
  onTournamentConfigChange?: (cfg: ParentExamConfig) => void;
  onClaimDailyFullReward?: () => void;
  onSubscriptionChange?: (sub: ParentSubscriptionState) => void;
  onImportState?: (jsonStr: string) => boolean;
  onResetProgress?: () => void;
  onSwitchUniverse: () => void;
}

const SIX_SKILL_COLORS = [
  '#2563EB', // 词汇
  '#B68236', // 语法
  '#0F9D8A', // 听力
  '#C97A18', // 完形
  '#7C5EB5', // 阅读
  '#C86382', // 写作
] as const;

const RING_RADIUS = 13;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const RING_SEG_GAP = 2.6;
const RING_SEG_LEN = RING_CIRCUMFERENCE / 6 - RING_SEG_GAP;

const COMPACT_CITY_NAMES: Record<string, string> = {
  london_bookshop: '伦敦书店',
  paris_patisserie: '巴黎甜品',
  oxford_autumn: '牛津学院',
  kyoto_sakura: '京都茶馆',
  aurora_glasshouse: '极光花房',
};

function readMediaMatch(query: string): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(query).matches;
}

function compactGradeLabel(grade: number, semester: 1 | 2): string {
  const sem = semester === 1 ? '上' : '下';
  return `Lv.${grade}${sem}`;
}

export function StarlightAtelierApp({
  accountId,
  state,
  eco,
  curriculum,
  regionProfile,
  matchedRegion: matchedRegionProp,
  tournamentState: tournamentStateProp,
  tournamentEvals: tournamentEvalsProp,
  pendingWrongWords: pendingWrongWordsProp,
  onUpdateState,
  onUpdateEco,
  onUpdateCurriculum,
  onUpdateRegionProfile,
  onRecordAnswer,
  onWrongWordsCleared,
  onTournamentStateChange,
  onTournamentConfigChange,
  onClaimDailyFullReward,
  onSubscriptionChange,
  onImportState,
  onResetProgress,
  onSwitchUniverse,
}: StarlightAtelierAppProps) {
  const safeAccountId = accountId || 'default';
  const todayKey = getTodayKey();
  const inWeChatMp = isWeChatMiniProgram();

  const [isCompactWidth, setIsCompactWidth] = useState<boolean>(() =>
    readMediaMatch('(max-width: 768px)')
  );
  const [isNarrowMobile, setIsNarrowMobile] = useState<boolean>(() =>
    readMediaMatch('(max-width: 430px)')
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mqCompact = window.matchMedia('(max-width: 768px)');
    const mqNarrow = window.matchMedia('(max-width: 430px)');
    const syncCompact = (e: MediaQueryListEvent) => setIsCompactWidth(e.matches);
    const syncNarrow = (e: MediaQueryListEvent) => setIsNarrowMobile(e.matches);
    mqCompact.addEventListener('change', syncCompact);
    mqNarrow.addEventListener('change', syncNarrow);
    return () => {
      mqCompact.removeEventListener('change', syncCompact);
      mqNarrow.removeEventListener('change', syncNarrow);
    };
  }, []);

  // Keep per-account starlight atelier state scoped to current accountId cleanly
  const [atelierEntry, setAtelierEntry] = useState<{
    accountId: string;
    value: StarlightAtelierState;
  }>(() => ({
    accountId: safeAccountId,
    value: loadStarlightState(safeAccountId),
  }));

  const starlightState = useMemo(() => {
    const raw =
      atelierEntry.accountId === safeAccountId
        ? atelierEntry.value
        : loadStarlightState(safeAccountId);
    return syncUnlockedTeasByWords(safeAccountId, raw, state);
  }, [atelierEntry, safeAccountId, state]);

  const setStarlightState = useCallback(
    (next: StarlightAtelierState) => {
      setAtelierEntry({ accountId: safeAccountId, value: next });
    },
    [safeAccountId]
  );

  // Sync tournament state if parent passes it or manage locally as seamless fallback
  const [localTournamentEntry, setLocalTournamentEntry] = useState<{
    accountId: string;
    value: TournamentProgressState;
  }>(() => ({
    accountId: safeAccountId,
    value: tournamentStateProp ?? loadTournamentState(safeAccountId),
  }));

  const activeTournamentState = useMemo(() => {
    if (tournamentStateProp) {
      // Prefer whichever copy has a fresher updatedAt timestamp
      if (
        localTournamentEntry.accountId === safeAccountId &&
        localTournamentEntry.value.updatedAt > tournamentStateProp.updatedAt
      ) {
        return localTournamentEntry.value;
      }
      return tournamentStateProp;
    }
    return localTournamentEntry.accountId === safeAccountId
      ? localTournamentEntry.value
      : loadTournamentState(safeAccountId);
  }, [localTournamentEntry, safeAccountId, tournamentStateProp]);

  const updateTournamentState = useCallback(
    (next: TournamentProgressState) => {
      setLocalTournamentEntry({ accountId: safeAccountId, value: next });
      onTournamentStateChange?.(next);
    },
    [onTournamentStateChange, safeAccountId]
  );

  // Modal & interactive states
  const [activePlayMode, setActivePlayMode] = useState<StarlightPlayMode | null>(null);
  const [activePhaseNumber, setActivePhaseNumber] = useState<number>(1);
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [wardrobeInitialTab, setWardrobeInitialTab] = useState<WardrobeItaBagTab>('wardrobe');
  const [tournamentOpen, setTournamentOpen] = useState(false);
  const [dailyPlanOpen, setDailyPlanOpen] = useState(false);
  const [curriculumOpen, setCurriculumOpen] = useState(false);
  const [parentOpen, setParentOpen] = useState(false);
  const [grammarOpen, setGrammarOpen] = useState(false);
  const [grammarRevision, setGrammarRevision] = useState(0);
  const [celebrateTick, setCelebrateTick] = useState(0);
  const [bubbleSeed, setBubbleSeed] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3400);
  }, []);

  useEffect(() => {
    applyPlatformDocumentAttributes();
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      stopSpeech();
    };
  }, []);

  useEffect(() => {
    setStarlightSoundEnabled(state.soundEnabled);
  }, [state.soundEnabled]);

  // Derived curriculum, region, age-band, daily 6-dim plan & tournament status
  const ageBand = useMemo(
    () => getAgeBandFromGrade(curriculum.currentGrade),
    [curriculum.currentGrade]
  );

  const matchedRegion = useMemo(
    () =>
      matchedRegionProp ??
      matchRegionCurriculum(
        regionProfile.cityId,
        regionProfile.districtId,
        curriculum.currentGrade
      ),
    [curriculum.currentGrade, matchedRegionProp, regionProfile.cityId, regionProfile.districtId]
  );

  const dailyPlanSummary = useMemo(
    () => computeDailyFullPlan(state, regionProfile, todayKey),
    [regionProfile, state, todayKey]
  );

  const dailyDimsDone = useMemo<boolean[]>(() => {
    if (dailyPlanSummary.items.length === 6) {
      return dailyPlanSummary.items.map((item) => item.done);
    }
    return [false, false, false, false, false, false];
  }, [dailyPlanSummary.items]);

  const dailyDimCount = dailyPlanSummary.completedCount;

  const streakDays = useMemo(() => {
    const loggedKeys = Object.keys(state.dailyLogs || {}).filter((k) => {
      const log = state.dailyLogs[k];
      return Boolean(
        log &&
          (log.vocabPracticed > 0 ||
            log.grammarAnswered > 0 ||
            log.raidsCompleted > 0 ||
            log.writingCompleted > 0 ||
            log.activeSeconds > 0)
      );
    });
    return Math.max(1, loggedKeys.length);
  }, [state.dailyLogs]);

  const regionShortLabel = useMemo(() => {
    const raw =
      matchedRegion.districtName ||
      matchedRegion.cityName ||
      matchedRegion.province ||
      '全国';
    return raw.replace(/(特别行政区|自治区|市|区|县|省)$/, '').slice(0, 4) || '全国';
  }, [matchedRegion.cityName, matchedRegion.districtName, matchedRegion.province]);

  const gradeRegionLabel = useMemo(() => {
    const shortGrade = compactGradeLabel(curriculum.currentGrade, curriculum.currentSemester);
    return `${shortGrade} · ${regionShortLabel}`;
  }, [curriculum.currentGrade, curriculum.currentSemester, regionShortLabel]);

  const fullGradeLabel = useMemo(() => {
    const edition = getEditionMeta(curriculum.edition);
    return `${edition.shortName} · ${getGradeLabel(curriculum.currentGrade, curriculum.currentSemester)}`;
  }, [curriculum.currentGrade, curriculum.currentSemester, curriculum.edition]);

  const pendingWrongWords = useMemo(
    () => pendingWrongWordsProp ?? getPendingWrongWords(state, activeTournamentState),
    [activeTournamentState, pendingWrongWordsProp, state]
  );

  const tournamentEvals = useMemo(
    () =>
      tournamentEvalsProp && !localTournamentEntry.value.updatedAt
        ? tournamentEvalsProp
        : evaluateTournamentPhases(
            state,
            activeTournamentState,
            dailyPlanSummary,
            `${matchedRegion.province}${matchedRegion.cityName}`
          ),
    [
      activeTournamentState,
      dailyPlanSummary,
      localTournamentEntry.value.updatedAt,
      matchedRegion.cityName,
      matchedRegion.province,
      state,
      tournamentEvalsProp,
    ]
  );

  const nextUnlockedPhaseNumber = useMemo(() => {
    const currentOpen = tournamentEvals.find((ev) => ev.unlocked && !ev.completed);
    if (currentOpen) return currentOpen.spec.phaseNumber;
    const latestUnlocked = [...tournamentEvals].reverse().find((ev) => ev.unlocked);
    return latestUnlocked ? latestUnlocked.spec.phaseNumber : 1;
  }, [tournamentEvals]);

  const grammarSummary = useMemo(() => {
    const threshold =
      activeTournamentState.examConfig?.passScoreThreshold ??
      DEFAULT_PARENT_EXAM_CONFIG.passScoreThreshold;
    void grammarRevision;
    return getSprintGrammarSummary(safeAccountId, threshold);
  }, [activeTournamentState.examConfig?.passScoreThreshold, grammarRevision, safeAccountId]);

  const dailyLoop = useMemo(
    () => getStarlightDailyLoopStatus(starlightState, state, activeTournamentState),
    [activeTournamentState, starlightState, state]
  );

  // Active 3D scene visuals
  const activeCity = useMemo(
    () => getStarlightCity(starlightState.activeCityId),
    [starlightState.activeCityId]
  );
  const activeWeather = useMemo(
    () => getStarlightWeather(starlightState.activeWeatherId),
    [starlightState.activeWeatherId]
  );
  const activeOutfit = useMemo(
    () => getStarlightOutfit(starlightState.equippedOutfitId),
    [starlightState.equippedOutfitId]
  );
  const activePet = useMemo(
    () => getStarlightPet(starlightState.equippedPetId),
    [starlightState.equippedPetId]
  );
  const activeTea = useMemo(
    () => getStarlightTea(starlightState.activeTeaId),
    [starlightState.activeTeaId]
  );

  const petBubble = useMemo(
    () => pickPetSpeechBubble(curriculum.currentGrade, bubbleSeed),
    [bubbleSeed, curriculum.currentGrade]
  );

  const anyOverlayOpen =
    activePlayMode !== null ||
    wardrobeOpen ||
    tournamentOpen ||
    dailyPlanOpen ||
    curriculumOpen ||
    parentOpen ||
    grammarOpen;

  // Handlers
  const handleCyclePetBubble = useCallback(() => {
    setBubbleSeed((prev) => prev + 1);
    setCelebrateTick((prev) => prev + 1);
    STARLIGHT_SFX.petChirp();
    triggerHaptic('light');
  }, []);

  const handleSpeakPetBubble = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      STARLIGHT_SFX.softTap();
      speakEnglish(petBubble.en, state.speechRate ?? 0.92);
    },
    [petBubble.en, state.speechRate]
  );

  const handleOpenWardrobe = useCallback((tab: WardrobeItaBagTab) => {
    STARLIGHT_SFX.softTap();
    triggerHaptic('light');
    setWardrobeInitialTab(tab);
    setWardrobeOpen(true);
  }, []);

  const handleOpenPlayMode = useCallback(
    (mode: StarlightPlayMode, phaseOverride?: number) => {
      STARLIGHT_SFX.softTap();
      triggerHaptic('light');
      if (mode === 'nova_concert') {
        setActivePhaseNumber(phaseOverride ?? nextUnlockedPhaseNumber);
      }
      setActivePlayMode(mode);
    },
    [nextUnlockedPhaseNumber]
  );

  const handleLaunchPhaseFromTournament = useCallback((phase: TournamentPhaseSpec) => {
    STARLIGHT_SFX.softTap();
    setTournamentOpen(false);
    setActivePhaseNumber(phase.phaseNumber);
    setActivePlayMode('nova_concert');
  }, []);

  const handleWrongWordsCleared = useCallback(
    (wordIds: string[]) => {
      if (wordIds.length > 0) {
        const updated = recordWrongRevengeCleared(safeAccountId, wordIds);
        updateTournamentState(updated);
        onWrongWordsCleared?.(wordIds);
        setCelebrateTick((prev) => prev + 1);
        showToast(`遗落星尘校准完成，已点亮 ${wordIds.length} 颗星语`);
      }
    },
    [onWrongWordsCleared, safeAccountId, showToast, updateTournamentState]
  );

  const handleCompleteMission = useCallback(
    (result: StarlightMissionCompletion) => {
      if (result.mode === 'cafe_order') {
        const teaId = result.unlockedTeaId || starlightState.activeTeaId;
        const outcome = recordCafeOrderCompleted(
          safeAccountId,
          starlightState,
          teaId,
          Math.max(0, result.starCoinsEarned - getStarlightTea(teaId).starCoinsReward)
        );
        setStarlightState(outcome.state);
        setCelebrateTick((prev) => prev + 1);
        const tea = getStarlightTea(teaId);
        showToast(`已奉上「${tea.name}」，获得 +${outcome.coinsEarned} ${STARLIGHT_BRAND.currencyName}`);
        return;
      }

      if (result.mode === 'pet_postcard') {
        const outcome = recordPetPostcardClaimed(
          safeAccountId,
          starlightState,
          starlightState.equippedPetId,
          result.passed ? 40 : 0
        );
        setStarlightState(outcome.state);
        setCelebrateTick((prev) => prev + 1);
        showToast(
          `已珍藏「${activePet.postcardDestination}」明信片，${activePet.name}爱心 +${outcome.isFirstClaim ? 2 : 1}`
        );
        return;
      }

      // nova_concert -> certifies shared 90-point Exam Tournament phase & awards goods!
      const phaseNum = result.linkedPhaseNumber ?? activePhaseNumber;
      const stageNum = result.linkedStage ?? phaseNum;
      const passThreshold =
        activeTournamentState.examConfig?.passScoreThreshold ??
        DEFAULT_PARENT_EXAM_CONFIG.passScoreThreshold;

      const concertOutcome = recordNovaConcertResult(
        safeAccountId,
        starlightState,
        phaseNum,
        result.scorePct,
        passThreshold
      );
      setStarlightState(concertOutcome.state);

      // Update shared Exam Tournament unit paper + phase combat certification
      const unitIndex = Math.max(0, Math.min(SEMESTER_UNIT_LIST.length - 1, phaseNum - 1));
      const targetUnitId = SEMESTER_UNIT_LIST[unitIndex]?.unitId ?? 'U1';
      recordUnitExamResult(
        safeAccountId,
        targetUnitId,
        result.skillScores,
        activeTournamentState.examConfig?.mixFinalExamInUnitTests ?? true
      );
      const nextTournament = recordTournamentCombatResult(safeAccountId, stageNum, {
        victory: result.passed,
        accuracyPct: result.scorePct,
        cratesOpened: result.correctCount,
        bossDefeated: result.passed,
      });
      updateTournamentState(nextTournament);
      setCelebrateTick((prev) => prev + 1);

      if (concertOutcome.passed) {
        const awardedGoods = concertOutcome.awardedGoodsId
          ? getStarlightGoods(concertOutcome.awardedGoodsId)
          : undefined;
        showToast(
          awardedGoods
            ? `舞台 ${result.scorePct} 分星光认证通过！解锁原创谷子「${awardedGoods.name}」`
            : `舞台 ${result.scorePct} 分星光认证通过！+${concertOutcome.coinsEarned} ${STARLIGHT_BRAND.currencyName}`
        );
      } else {
        showToast(
          `本场星光评分 ${result.scorePct} 分（目标 ${passThreshold} 分），再演一轮稳稳晋级`
        );
      }
    },
    [
      activePet.name,
      activePet.postcardDestination,
      activePhaseNumber,
      activeTournamentState.examConfig?.mixFinalExamInUnitTests,
      activeTournamentState.examConfig?.passScoreThreshold,
      safeAccountId,
      setStarlightState,
      showToast,
      starlightState,
      updateTournamentState,
    ]
  );

  const handleCompleteStarlightGrammar = useCallback(
    (result: GrammarAttemptResult, mod: GrammarModuleSpec) => {
      setGrammarRevision((prev) => prev + 1);
      if (result.coinsAwarded > 0 || result.xpAwarded > 0) {
        onUpdateState?.({
          havocCoins: state.havocCoins + result.coinsAwarded,
          xp: state.xp + result.xpAwarded,
        });
      }
      setCelebrateTick((prev) => prev + 1);
      if (result.passed) {
        STARLIGHT_SFX.coutureSparkle();
        showToast(
          result.all20NewlyCompleted
            ? `句法工坊 20 阶全部点亮！+${result.coinsAwarded} 星光币`
            : `句法工坊「${mod.title}」达标 (${result.accuracy}%)！进度 ${result.summary.clearedCount}/${result.summary.totalModules}`
        );
      } else {
        showToast(`句法工坊「${mod.title}」完成 (${result.accuracy}%)，再练一轮即可点亮`);
      }
    },
    [onUpdateState, showToast, state.havocCoins, state.xp]
  );

  const handleDailyPlanJump = useCallback(
    (tab: NavTab) => {
      setDailyPlanOpen(false);
      if (tab === 'grammar') {
        STARLIGHT_SFX.softTap();
        setGrammarOpen(true);
        return;
      }
      if (tab === 'parent') {
        setParentOpen(true);
        return;
      }
      if (tab === 'bounty') {
        setTournamentOpen(true);
        return;
      }
      if (tab === 'raid' || tab === 'writing') {
        handleOpenPlayMode('pet_postcard');
        return;
      }
      handleOpenPlayMode('cafe_order');
    },
    [handleOpenPlayMode]
  );

  const handleWardrobeStateChange = useCallback(
    (nextState: StarlightAtelierState, celebrate?: boolean) => {
      setStarlightState(nextState);
      if (celebrate) {
        setCelebrateTick((prev) => prev + 1);
      }
    },
    [setStarlightState]
  );

  const handleParentTournamentConfigChange = useCallback(
    (cfg: ParentExamConfig) => {
      const reloaded = loadTournamentState(safeAccountId);
      updateTournamentState(reloaded);
      onTournamentConfigChange?.(cfg);
    },
    [onTournamentConfigChange, safeAccountId, updateTournamentState]
  );

  const handleParentUpdateSettings = useCallback(
    (patch: Partial<PlayerState>) => {
      onUpdateState?.(patch);
    },
    [onUpdateState]
  );

  const handleParentImportState = useCallback(
    (jsonStr: string) => (onImportState ? onImportState(jsonStr) : false),
    [onImportState]
  );

  const handleParentResetProgress = useCallback(() => {
    onResetProgress?.();
  }, [onResetProgress]);

  const passBar =
    activeTournamentState.examConfig?.passScoreThreshold ??
    DEFAULT_PARENT_EXAM_CONFIG.passScoreThreshold;

  return (
    <div
      id="starlight-atelier-app"
      className="starlight-app"
      data-universe="starlight"
      data-age-band={ageBand}
    >
      <div className="starlight-stage-shell">
        {/* Full-bleed 60fps 3D Dream Café, Couture Mannequin & Cute Pet Stage */}
        <div className="starlight-canvas-host">
          <StarlightScene3D
            cityId={starlightState.activeCityId}
            weatherId={starlightState.activeWeatherId}
            outfitAccentHex={activeOutfit.accentHex}
            outfitTier={activeOutfit.tier}
            petId={starlightState.equippedPetId}
            activeTeaHex={activeTea.cupHex}
            celebrateTick={celebrateTick}
          />
        </div>

        {/* Anchor 1: Single-Row Minimalist Warm Champagne Silk Top Bar (WeChat Capsule Safe & Zero-Wrap!) */}
        <header
          className="starlight-top-bar"
          aria-label={`${STARLIGHT_BRAND.titleZh} 顶部导航`}
          style={{
            flexWrap: 'nowrap',
            columnGap: isCompactWidth ? 4 : 8,
            width: '100%',
            maxWidth: '100vw',
            boxSizing: 'border-box',
            ...(inWeChatMp
              ? isCompactWidth
                ? {
                    // Place mobile WeChat top bar cleanly below the native top-right capsule (y <= 44px)
                    paddingTop:
                      'max(48px, calc(var(--wx-capsule-top, 14px) + var(--wx-capsule-height, 32px) + 6px))',
                    paddingLeft: 8,
                    paddingRight: 8,
                  }
                : {
                    paddingRight: 'max(14px, calc(var(--wx-capsule-right, 100px) + 10px))',
                  }
              : isCompactWidth
                ? { paddingLeft: 8, paddingRight: 8 }
                : {}),
          }}
        >
          <div
            className="starlight-top-left"
            style={{
              flexShrink: 1,
              minWidth: 0,
              gap: isCompactWidth ? 4 : 6,
            }}
          >
            <button
              id="btn-starlight-curriculum"
              type="button"
              className="starlight-pill-btn"
              onClick={() => {
                STARLIGHT_SFX.softTap();
                setCurriculumOpen(true);
              }}
              title={`${STARLIGHT_BRAND.titleZh} · 切换星域等级与场景`}
              style={{
                position: 'relative',
                flexShrink: 1,
                minWidth: 0,
                minHeight: isCompactWidth ? 36 : 38,
                padding: isCompactWidth ? '4px 7px' : undefined,
                fontSize: isCompactWidth ? 11 : undefined,
                gap: isCompactWidth ? 3 : 5,
              }}
            >
              <GraduationCap size={isCompactWidth ? 13 : 15} color="var(--sl-rose)" />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {isNarrowMobile
                  ? `Lv.${curriculum.currentGrade}${curriculum.currentSemester === 1 ? '上' : '下'}`
                  : gradeRegionLabel}
              </span>
            </button>

            <button
              id="btn-starlight-daily-ring"
              type="button"
              className="starlight-pill-btn skill-ring-chip"
              onClick={() => {
                STARLIGHT_SFX.softTap();
                setDailyPlanOpen(true);
              }}
              title={`今日星穹行动：已完成 ${dailyDimCount}/6 项，连续点亮 ${streakDays} 天`}
              aria-label={`今日星穹行动进度 ${dailyDimCount}/6`}
              style={{
                position: 'relative',
                flexShrink: 0,
                minHeight: isCompactWidth ? 36 : 38,
                paddingLeft: isCompactWidth ? 4 : 6,
                paddingRight: isCompactWidth ? 6 : 10,
                gap: isCompactWidth ? 3 : 5,
              }}
            >
              <svg
                className="skill-ring-mini"
                width={isCompactWidth ? 26 : 32}
                height={isCompactWidth ? 26 : 32}
                viewBox="0 0 34 34"
                aria-hidden="true"
              >
                {SIX_SKILL_COLORS.map((color, idx) => {
                  const done = dailyDimsDone[idx];
                  const segOffset = -(idx * (RING_CIRCUMFERENCE / 6));
                  return (
                    <circle
                      key={color}
                      cx="17"
                      cy="17"
                      r={RING_RADIUS}
                      fill="none"
                      stroke={done ? color : 'rgba(186, 138, 152, 0.28)'}
                      strokeWidth="3.2"
                      strokeLinecap="round"
                      strokeDasharray={`${RING_SEG_LEN} ${RING_CIRCUMFERENCE - RING_SEG_LEN}`}
                      strokeDashoffset={segOffset}
                      transform="rotate(-90 17 17)"
                    />
                  );
                })}
                <text
                  x="17"
                  y="20.5"
                  textAnchor="middle"
                  fill="var(--sl-text-primary)"
                  fontSize="9.5"
                  fontWeight="800"
                >
                  {dailyDimCount}/6
                </text>
              </svg>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 2,
                  fontSize: isCompactWidth ? 11 : 11.5,
                  fontWeight: 700,
                  color: 'var(--sl-gold)',
                }}
              >
                <IconFlame size={12} color="var(--sl-gold)" />
                <span>{streakDays}</span>
              </span>
            </button>
          </div>

          <div
            className="starlight-top-right"
            style={{
              flexShrink: 0,
              gap: isCompactWidth ? 4 : 6,
            }}
          >
            <button
              id="btn-starlight-tournament"
              type="button"
              className="starlight-pill-btn"
              onClick={() => {
                STARLIGHT_SFX.softTap();
                setTournamentOpen(true);
              }}
              title={`星途 ${passBar} 星光进阶篇章与遗落星尘校准`}
              style={{
                position: 'relative',
                flexShrink: 0,
                minHeight: isCompactWidth ? 36 : 38,
                padding: isCompactWidth ? '4px 7px' : undefined,
                fontSize: isCompactWidth ? 11 : undefined,
                gap: isCompactWidth ? 3 : 5,
              }}
            >
              <IconTrophy size={isCompactWidth ? 13 : 14} color="var(--sl-gold)" />
              <span>星途</span>
              {pendingWrongWords.length > 0 && (
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 800,
                    padding: '1px 5px',
                    borderRadius: 999,
                    background: 'rgba(182, 130, 54, 0.16)',
                    color: 'var(--sl-gold)',
                  }}
                >
                  {pendingWrongWords.length}
                </span>
              )}
            </button>

            <button
              id="btn-starlight-parent"
              type="button"
              className="starlight-pill-btn"
              onClick={() => {
                STARLIGHT_SFX.softTap();
                setParentOpen(true);
              }}
              title="家长伴学监控室（PIN 锁保护）"
              style={{
                position: 'relative',
                flexShrink: 0,
                minHeight: isCompactWidth ? 36 : 38,
                padding: isCompactWidth ? '4px 7px' : undefined,
                fontSize: isCompactWidth ? 11 : undefined,
                gap: isCompactWidth ? 3 : 5,
              }}
            >
              <Settings size={isCompactWidth ? 13 : 14} color="var(--sl-text-secondary)" />
              <span>家长</span>
            </button>

            <button
              id="btn-switch-to-tactical"
              type="button"
              className="universe-switcher-pill to-tactical"
              onClick={() => {
                STARLIGHT_SFX.softTap();
                triggerHaptic('light');
                onSwitchUniverse();
              }}
              title="切换至《苍穹行动 · 战术词域》"
              aria-label="切换战术宇宙"
              style={{
                position: 'relative',
                flexShrink: 0,
                minHeight: isCompactWidth ? 36 : 38,
                padding: isCompactWidth ? '4px 8px' : undefined,
                fontSize: isCompactWidth ? 11 : undefined,
                gap: isCompactWidth ? 3 : 5,
              }}
            >
              <IconBolt size={13} color="var(--sl-gold)" />
              <span>{isCompactWidth ? '战术' : '切换战术宇宙'}</span>
            </button>
          </div>
        </header>

        {/* Subtle Floating Pet Bilingual Catchphrase Bubble (Warm Champagne Silk!) */}
        {!anyOverlayOpen && (
          <div
            id="starlight-pet-bubble"
            className="starlight-pet-bubble"
            role="button"
            tabIndex={0}
            onClick={handleCyclePetBubble}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleCyclePetBubble();
              }
            }}
            aria-label="点击切换萌宠双语流行语鼓励"
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div
                  className="starlight-pet-bubble-en"
                  style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}
                >
                  <IconPaw size={13} color="var(--sl-rose)" />
                  <span>
                    {activePet.name.split('·')[1] ?? activePet.name}：“{petBubble.en}”
                  </span>
                </div>
                <div style={{ marginTop: 2, color: 'var(--sl-text-secondary)', fontSize: 12 }}>
                  {petBubble.zh}
                </div>
              </div>
              <button
                id="btn-starlight-bubble-speak"
                type="button"
                onClick={handleSpeakPetBubble}
                aria-label="朗读萌宠英语流行语"
                style={{
                  flexShrink: 0,
                  width: 38,
                  height: 38,
                  minWidth: 38,
                  minHeight: 38,
                  borderRadius: 999,
                  border: '1px solid rgba(202, 152, 78, 0.42)',
                  background: 'rgba(251, 240, 228, 0.92)',
                  color: 'var(--sl-gold)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <Volume2 size={15} />
              </button>
            </div>
          </div>
        )}

        {/* Anchor 2: Compact 2-Row Warm Pearl Silk Dock (Preserves >=55% 3D Viewport!) */}
        {!wardrobeOpen && (
          <section
            className="starlight-bottom-dock"
            aria-label={`${STARLIGHT_BRAND.titleZh} 核心行动台`}
          >
            <div className="starlight-dock-actions">
              <button
                id="btn-starlight-cafe"
                type="button"
                className="starlight-dock-btn"
                onClick={() => handleOpenPlayMode('cafe_order')}
              >
                <IconCoffee size={18} color="var(--sl-gold)" />
                <span>国际茶饮点单</span>
              </button>

              <button
                id="btn-starlight-postcard"
                type="button"
                className="starlight-dock-btn"
                onClick={() => handleOpenPlayMode('pet_postcard')}
              >
                <IconPostcard size={18} color="var(--sl-rose)" />
                <span>萌宠明信片</span>
              </button>

              <button
                id="btn-starlight-concert"
                type="button"
                className="starlight-dock-btn primary-concert"
                onClick={() => handleOpenPlayMode('nova_concert')}
              >
                <IconMusicWave size={18} color="var(--sl-mint)" />
                <span>星音应援赛</span>
              </button>

              <button
                id="btn-starlight-wardrobe"
                type="button"
                className="starlight-dock-btn"
                onClick={() => handleOpenWardrobe('wardrobe')}
              >
                <IconCouture size={18} color="var(--sl-lavender)" />
                <span>换装与谷子柜</span>
              </button>
            </div>

            <div
              className="starlight-dock-status"
              style={{ gap: isNarrowMobile ? 6 : 8, minWidth: 0 }}
            >
              <button
                id="btn-starlight-scene-chip"
                type="button"
                onClick={() => handleOpenWardrobe('pet_scene')}
                style={{
                  background: 'transparent',
                  border: 'none',
                  padding: isCompactWidth ? '0 2px' : 0,
                  minHeight: isCompactWidth ? 40 : 28,
                  color: 'var(--sl-text-secondary)',
                  font: 'inherit',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  cursor: 'pointer',
                  flex: '1 1 auto',
                  minWidth: 0,
                  maxWidth: '100%',
                  overflow: 'hidden',
                }}
                title={`${activeCity.name} · ${activeWeather.name}（点击切换 5 座梦幻城市与 5 种治愈天气）`}
              >
                <IconGlobe size={13} color="var(--sl-rose)" />
                <span
                  style={{
                    display: 'block',
                    minWidth: 0,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {isNarrowMobile
                    ? (COMPACT_CITY_NAMES[activeCity.id] ?? activeCity.name)
                    : `${activeCity.name} · ${activeWeather.name}`}
                </span>
                {inWeChatMp && !isNarrowMobile && (
                  <span style={{ fontSize: 10, color: 'var(--sl-mint)', marginLeft: 4, flexShrink: 0 }}>
                    {getPlatformBadgeLabel()}
                  </span>
                )}
              </button>

              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: isNarrowMobile ? 8 : 10,
                  flexShrink: 0,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <span
                  style={{
                    color: 'var(--sl-gold)',
                    fontWeight: 800,
                    whiteSpace: 'nowrap',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 3,
                  }}
                  title={`${STARLIGHT_BRAND.currencyName}余额`}
                >
                  <IconStarlight size={12} color="var(--sl-gold)" />
                  <span>
                    {isNarrowMobile ? '' : `${STARLIGHT_BRAND.currencyName} `}
                    {starlightState.starCoins.toLocaleString()}
                  </span>
                </span>
                <button
                  id="btn-starlight-itabag-chip"
                  type="button"
                  onClick={() => handleOpenWardrobe('itabag')}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    padding: isCompactWidth ? '0 4px' : 0,
                    minHeight: isCompactWidth ? 40 : 28,
                    minWidth: isCompactWidth ? 40 : undefined,
                    color: 'var(--sl-lavender)',
                    font: 'inherit',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 4,
                    whiteSpace: 'nowrap',
                  }}
                  title="打开 6 槽透明痛包与原创谷子柜"
                >
                  <IconItaBag size={13} color="var(--sl-rose)" />
                  <span>
                    {starlightState.pinnedGoodsIds.length}/{MAX_ITABAG_SLOTS}
                  </span>
                </button>
                <button
                  id="btn-starlight-grammar"
                  type="button"
                  onClick={() => {
                    STARLIGHT_SFX.softTap();
                    triggerHaptic('light');
                    setGrammarOpen(true);
                  }}
                  style={{
                    background: 'rgba(182, 130, 54, 0.12)',
                    border: '1px solid rgba(202, 152, 78, 0.42)',
                    borderRadius: 999,
                    padding: isCompactWidth ? '0 8px' : '2px 10px',
                    minHeight: isCompactWidth ? 40 : 28,
                    color: 'var(--sl-text-primary)',
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 4,
                    whiteSpace: 'nowrap',
                  }}
                  title="打开 20 阶句法工坊（八上及之前完整语法进阶）"
                >
                  <IconBook size={12} color="var(--sl-gold)" />
                  <span>
                    {isNarrowMobile
                      ? `句法 ${grammarSummary.clearedCount}/20`
                      : `句法工坊 (${grammarSummary.clearedCount}/20)`}
                  </span>
                </button>
                <button
                  id="btn-starlight-daily-plan-chip"
                  type="button"
                  onClick={() => {
                    STARLIGHT_SFX.softTap();
                    setDailyPlanOpen(true);
                  }}
                  style={{
                    background: 'rgba(200, 99, 130, 0.10)',
                    border: '1px solid rgba(198, 138, 154, 0.36)',
                    borderRadius: 999,
                    padding: isCompactWidth ? '0 10px' : '2px 10px',
                    minHeight: isCompactWidth ? 40 : 28,
                    color: 'var(--sl-text-primary)',
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    whiteSpace: 'nowrap',
                  }}
                  title={dailyLoop.cheerSummary}
                >
                  {isNarrowMobile ? '今日行动' : '今日星穹行动'}
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Lightweight Non-Blocking Warm Silk Toast */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            style={{
              position: 'fixed',
              top: 'calc(max(12px, var(--safe-top, 12px)) + 52px)',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 110,
              padding: '9px 16px',
              borderRadius: 999,
              background: 'rgba(255, 251, 248, 0.96)',
              border: '1px solid rgba(202, 152, 78, 0.52)',
              color: 'var(--sl-text-primary)',
              fontSize: 13,
              fontWeight: 700,
              boxShadow: '0 10px 28px rgba(74, 42, 66, 0.16)',
              maxWidth: 'min(420px, calc(100% - 28px))',
              textAlign: 'center',
            }}
          >
            {toast}
          </div>
        )}
      </div>

      {/* Lazy-Loaded Modals & Drawers */}
      <Suspense fallback={null}>
        {activePlayMode && (
          <StarlightPlayModals
            open={Boolean(activePlayMode)}
            mode={activePlayMode}
            onClose={() => setActivePlayMode(null)}
            playerState={state}
            curriculum={curriculum}
            examConfig={activeTournamentState.examConfig}
            activeCityId={starlightState.activeCityId}
            activePetId={starlightState.equippedPetId}
            activePhaseNumber={activePhaseNumber}
            speechRate={state.speechRate}
            onRecordAnswer={onRecordAnswer}
            onCompleteMission={handleCompleteMission}
          />
        )}

        {wardrobeOpen && (
          <StarlightWardrobeItaBag
            open={wardrobeOpen}
            initialTab={wardrobeInitialTab}
            accountId={safeAccountId}
            starlightState={starlightState}
            playerState={state}
            tournamentState={activeTournamentState}
            onStateChange={handleWardrobeStateChange}
            onClose={() => setWardrobeOpen(false)}
          />
        )}

        {tournamentOpen && (
          <ExamTournamentModal
            open={tournamentOpen}
            onClose={() => setTournamentOpen(false)}
            accountId={safeAccountId}
            playerState={state}
            evaluations={tournamentEvals}
            pendingWrongWords={pendingWrongWords}
            regionLabel={`${matchedRegion.province} ${matchedRegion.cityName}`}
            onLaunchPhaseMission={handleLaunchPhaseFromTournament}
            onOpenDailyPlan={() => {
              setTournamentOpen(false);
              setDailyPlanOpen(true);
            }}
            onOpenGrammar={() => {
              setTournamentOpen(false);
              setGrammarOpen(true);
            }}
            onWrongWordsCleared={handleWrongWordsCleared}
          />
        )}

        {dailyPlanOpen && (
          <DailyFullPlanModal
            accountId={safeAccountId}
            state={state}
            profile={regionProfile}
            matchedRegion={matchedRegion}
            currentGradeLabel={fullGradeLabel}
            todayKey={todayKey}
            onUpdateProfile={onUpdateRegionProfile}
            onJumpToTab={handleDailyPlanJump}
            onClaimDailyFullReward={() => {
              onClaimDailyFullReward?.();
              setCelebrateTick((prev) => prev + 1);
              STARLIGHT_SFX.coutureSparkle();
              showToast('今日星穹全满勤奖励已领取');
            }}
            onClose={() => setDailyPlanOpen(false)}
          />
        )}

        {grammarOpen && (
          <div
            id="starlight-grammar-overlay"
            className="starlight-play-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="星穹句法工坊"
            style={{ zIndex: 92, alignItems: 'flex-start', overflowY: 'auto' }}
            onClick={() => setGrammarOpen(false)}
          >
            <div
              style={{
                width: 'min(980px, 100%)',
                margin: '12px auto 32px',
                borderRadius: 18,
                padding: isCompactWidth ? 12 : 18,
                background: 'var(--sl-bg-surface)',
                border: '1px solid var(--sl-border-strong)',
                boxShadow: 'var(--sl-shadow-card)',
                color: 'var(--sl-text-primary)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <GrammarEngineLab
                accountId={safeAccountId}
                studyMode={regionProfile.studyMode}
                passThresholdPct={passBar}
                variant="starlight"
                speechRate={state.speechRate}
                onCompleteModule={handleCompleteStarlightGrammar}
                onRecordAnswer={onRecordAnswer}
                onBack={() => setGrammarOpen(false)}
              />
            </div>
          </div>
        )}

        {curriculumOpen && (
          <CurriculumSelectorModal
            accountId={safeAccountId}
            settings={curriculum}
            onUpdateSettings={onUpdateCurriculum}
            onClose={() => setCurriculumOpen(false)}
          />
        )}

        {parentOpen && (
          <div
            className="starlight-play-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="家长伴学监控室"
            style={{ zIndex: 95, alignItems: 'flex-start', overflowY: 'auto' }}
          >
            <div
              className="parent-surface"
              style={{
                width: 'min(960px, 100%)',
                margin: '12px auto 32px',
                borderRadius: 16,
                padding: 16,
                border: '1px solid rgba(148, 175, 212, 0.24)',
                boxShadow: '0 20px 50px rgba(0, 0, 0, 0.6)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  marginBottom: 12,
                  paddingBottom: 10,
                  borderBottom: '1px solid rgba(148, 175, 212, 0.16)',
                }}
              >
                <div>
                  <div
                    style={{
                      fontSize: 15,
                      fontWeight: 800,
                      color: '#edf3fa',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <IconShield size={16} color="#e2b86b" />
                    <span>{STARLIGHT_BRAND.titleZh} · 家长伴学监控室</span>
                  </div>
                  <div style={{ fontSize: 12, color: '#9fb0c6', marginTop: 2 }}>
                    双宇宙学习进度、90 分战考门槛、口语开关与微信小程序战报 100% 互通
                  </div>
                </div>
                <button
                  id="btn-close-starlight-parent"
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setParentOpen(false)}
                  style={{ minHeight: 40, minWidth: 40 }}
                >
                  <X size={16} />
                  <span>返回星穹手账</span>
                </button>
              </div>

              <ParentDashboard
                accountId={safeAccountId}
                state={state}
                eco={eco}
                onUpdateEco={onUpdateEco}
                curriculum={curriculum}
                onUpdateCurriculum={onUpdateCurriculum}
                regionProfile={regionProfile}
                onRegionProfileChange={onUpdateRegionProfile}
                onSubscriptionChange={onSubscriptionChange}
                tournamentState={activeTournamentState}
                onTournamentConfigChange={handleParentTournamentConfigChange}
                onUpdateSettings={handleParentUpdateSettings}
                onImportState={handleParentImportState}
                onResetProgress={handleParentResetProgress}
              />
            </div>
          </div>
        )}
      </Suspense>
    </div>
  );
}

export default StarlightAtelierApp;
