import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { HaidianOpsSubMode } from './components/HaidianOpsLab';
import { LoginGate, type GameUniverse } from './components/LoginGate';
import { TacticalSkeletonLoader } from './components/TacticalSkeletonLoader';
import { TopHud } from './components/TopHud';

const WordBreakthrough = lazy(() =>
  import('./components/WordBreakthrough').then((m) => ({ default: m.WordBreakthrough }))
);
const StarlightAtelierApp = lazy(() =>
  import('./starlight/StarlightAtelierApp').then((m) => ({ default: m.StarlightAtelierApp }))
);
const GlobalEditionHub = lazy(() =>
  import('./global/GlobalEditionHub').then((m) => ({ default: m.GlobalEditionHub }))
);
const BountyBoard = lazy(() =>
  import('./components/BountyBoard').then((m) => ({ default: m.BountyBoard }))
);
const HaidianOpsLab = lazy(() =>
  import('./components/HaidianOpsLab').then((m) => ({ default: m.HaidianOpsLab }))
);
const MathPreview = lazy(() =>
  import('./components/MathPreview').then((m) => ({ default: m.MathPreview }))
);
const OpsHub = lazy(() =>
  import('./components/OpsHub').then((m) => ({ default: m.OpsHub }))
);
const ParentDashboard = lazy(() =>
  import('./components/ParentDashboard').then((m) => ({ default: m.ParentDashboard }))
);
const RaidMission = lazy(() =>
  import('./components/RaidMission').then((m) => ({ default: m.RaidMission }))
);
const VocabArmory = lazy(() =>
  import('./components/VocabArmory').then((m) => ({ default: m.VocabArmory }))
);
const VoxelBase = lazy(() =>
  import('./components/VoxelBase').then((m) => ({ default: m.VoxelBase }))
);
const WritingStudio = lazy(() =>
  import('./components/WritingStudio').then((m) => ({ default: m.WritingStudio }))
);
const GrammarEngineLab = lazy(() =>
  import('./components/GrammarEngineLab').then((m) => ({ default: m.GrammarEngineLab }))
);
const UnitFullMissionModal = lazy(() =>
  import('./components/UnitFullMissionModal').then((m) => ({ default: m.UnitFullMissionModal }))
);
const TacticalWarehouseModal = lazy(() =>
  import('./components/TacticalWarehouseModal').then((m) => ({
    default: m.TacticalWarehouseModal,
  }))
);
const GemVaultModal = lazy(() =>
  import('./components/GemVaultModal').then((m) => ({
    default: m.GemVaultModal,
  }))
);
import {
  DEFAULT_BATTLEFIELD_ENV_PREFS,
  loadBattlefieldEnvPrefs,
  saveBattlefieldEnvPrefs,
  type BattlefieldEnvPrefs,
  type DeltaMapId,
  type DeltaVehicleId,
  type DeltaWeatherId,
} from './data/battlefieldMaps';
import { computeRangePowerTier, getSkinSpec } from './data/rangePowerUtils';
import {
  DEFAULT_COSMETICS_SAVE,
  DELTA_SKINS,
  loadCosmeticsSave,
  saveCosmeticsSave,
  WEAPON_CHARMS,
  WEAPON_SPRAYS,
  type CosmeticsSaveData,
  type DeltaSkinId,
} from './data/deltaCosmetics';
import {
  evaluateTournamentPhases,
  getPendingWrongWords,
  loadTournamentState,
  recordTournamentCombatResult,
  recordUnitExamResult,
  recordWrongRevengeCleared,
  type ParentExamConfig,
  type TournamentProgressState,
} from './data/examTournamentEngine';
import type {
  GrammarAttemptResult,
  GrammarModuleSpec,
} from './data/grammarMasteryEngine';
import type { UnitMissionGradeResult } from './data/unitFullMissionEngine';
import { loadUnitMissionTimeLimitMin } from './data/unitMissionConfig';
import {
  awardNonVocabGem,
  awardSubjectGem,
  getGemSummary,
  redeemGemItem,
  syncGemUnlocksFromUnitClears,
  synthesizeCoreGem,
  type GemExchangeItemSpec,
  type NonVocabGemSource,
} from './data/gemRewardEngine';
import {
  recordTechLearningUnlock,
  type TacticalTechSkillKey,
} from './data/tacticalTechUnlockEngine';
import { recordMasteryAttempt } from './utils/antiCheatMasteryEngine';
import { scheduleSmartChunkPrefetch } from './utils/chunkPrefetch';
import {
  computeSafeCampaignCoins,
  evaluateGearUnlock,
  evaluateSkinUnlockGate,
  GEAR_CATALOG,
  LOOT_POOL,
  TACTICAL_WEAPONS,
} from './data/gameCatalog';
import {
  DEFAULT_CURRICULUM_SETTINGS,
  loadCurriculumSettings,
  saveCurriculumSettings,
  type CurriculumSettings,
} from './data/k12Curriculum';
import {
  loadSubscriptionState,
  type ParentSubscriptionState,
} from './data/monetizationCatalog';
import {
  computeDailyFullPlan,
  DEFAULT_REGION_PROFILE,
  loadRegionStudyProfile,
  matchRegionCurriculum,
  saveRegionStudyProfile,
  type StudentRegionStudyProfile,
} from './data/regionCurriculumMap';
import {
  computeCombatFuelStatus,
  DEFAULT_ECOSYSTEM_SAVE,
  getGadgetSpec,
  loadEcosystemSave,
  saveEcosystemSave,
  type ParentRewardDrop,
  type TacticalEcosystemSave,
  type TacticalGadgetId,
} from './data/tacticalEcosystem';
import {
  grantGachaKeys,
  grantMissionKeyShards,
  loadGachaState,
  saveGachaState,
  type TacticalGachaState,
} from './data/tacticalGachaCards';
import { recordDailySkillActivity } from './data/tacticalLoadoutEngine';
import {
  getWarehousePendingCount,
  grantWarehouseItems,
  type WarehouseChestTier,
} from './data/tacticalWarehouse';
import type { RoamArenaResult } from './game3d/TacticalRoamArena3D';
import { applyPlatformDocumentAttributes } from './platform/platformBridge';
import type {
  LootItem,
  MaterialType,
  NavTab,
  PlayerState,
  SectorId,
  SkillDimension,
  StageIndex,
  WeaponSkinId,
  WrongBounty,
} from './types/game';
import {
  mirrorAccountToIndexedDB,
  restoreAccountFromIndexedDBIfMissing,
} from './utils/accountVault';
import {
  cloudLogout,
  cloudPushSnapshot,
  loadCloudSession,
} from './utils/cloudVaultSync';
import {
  isGuestAutoEntryRequested,
  isWeChatMpFreeReviewMode,
  isWeChatMpLearningMode,
  sanitizeTacticalCopyForMp,
} from './utils/mpCompliance';
import { setGlobalSoundEnabled, SFX } from './utils/sound';
import {
  addRankStars,
  createDemoTestState,
  createEmptyDailyLog,
  createInitialPlayerState,
  PRESET_ACCOUNTS,
  getActiveAccountId,
  getBuildingUpgradeCost,
  getTodayKey,
  loadPlayerState,
  recordDimensionHit,
  recordWrongBounty,
  savePlayerState,
  setActiveAccountId,
  updateVocabMastery,
} from './utils/storage';

type AppEdition = 'domestic' | 'global';

const UNIVERSE_PREF_PREFIX = 'apex_universe_pref_v1_';
const EDITION_PREF_PREFIX = 'apex_edition_pref_v1_';

function resolveQueryEdition(): AppEdition | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const qReg = params.get('region')?.trim().toLowerCase();
    if (qReg === 'global' || qReg === 'domestic') {
      return qReg;
    }
  } catch {
    // ignore
  }
  return null;
}

function loadEditionPref(accountId: string | null): AppEdition {
  const queryEd = resolveQueryEdition();
  if (queryEd) return queryEd;
  if (!accountId) return 'domestic';
  try {
    const raw = window.localStorage.getItem(`${EDITION_PREF_PREFIX}${accountId}`);
    if (raw === 'global' || raw === 'domestic') return raw;
  } catch {
    // ignore
  }
  return 'domestic';
}

function saveEditionPref(accountId: string, edition: AppEdition): void {
  try {
    window.localStorage.setItem(`${EDITION_PREF_PREFIX}${accountId}`, edition);
  } catch {
    // ignore
  }
}

function resolveQueryUniverse(): GameUniverse | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const qUni = params.get('universe')?.trim().toLowerCase();
    if (qUni === 'starlight' || qUni === 'tactical') {
      return qUni;
    }
  } catch {
    // ignore
  }
  return null;
}

function loadUniversePref(accountId: string | null): GameUniverse {
  const queryUni = resolveQueryUniverse();
  if (queryUni) return queryUni;
  if (!accountId) return 'tactical';
  try {
    const raw = window.localStorage.getItem(`${UNIVERSE_PREF_PREFIX}${accountId}`);
    if (raw === 'starlight' || raw === 'tactical') return raw;
  } catch {
    // ignore
  }
  return 'tactical';
}

function saveUniversePref(accountId: string, universe: GameUniverse): void {
  try {
    window.localStorage.setItem(`${UNIVERSE_PREF_PREFIX}${accountId}`, universe);
  } catch {
    // ignore
  }
}

const GUEST_MP_ACCOUNT_ID = 'guest_mp';

function ensureGuestMpGachaStarterKey(acc: string): TacticalGachaState {
  const loaded = loadGachaState(acc);
  if (
    acc === GUEST_MP_ACCOUNT_ID &&
    loaded.keys === 0 &&
    loaded.totalKeysEarned === 0 &&
    loaded.totalDraws === 0
  ) {
    const next: TacticalGachaState = {
      ...loaded,
      keys: 1,
      totalKeysEarned: 1,
      lastKeySource: '星穹游客体验礼',
    };
    saveGachaState(acc, next);
    return next;
  }
  return loaded;
}

function resolveInitialAccount(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const qAcc = params.get('account')?.trim().toLowerCase();
    if (qAcc && PRESET_ACCOUNTS.some(preset => preset.username === qAcc)) {
      setActiveAccountId(qAcc);
      return qAcc;
    }
    if (isGuestAutoEntryRequested()) {
      setActiveAccountId(GUEST_MP_ACCOUNT_ID);
      return GUEST_MP_ACCOUNT_ID;
    }
  } catch {
    // ignore
  }
  const id = getActiveAccountId();
  return id && (loadCloudSession(id) || id === GUEST_MP_ACCOUNT_ID || PRESET_ACCOUNTS.some(p => p.username === id)) ? id : null;
}

export function App() {
  const [accountId, setAccountId] = useState<string | null>(() => resolveInitialAccount());
  const [edition, setEdition] = useState<AppEdition>(() => loadEditionPref(accountId));
  const [universe, setUniverse] = useState<GameUniverse>(() => loadUniversePref(accountId));
  const [state, setState] = useState<PlayerState>(() =>
    accountId ? loadPlayerState(accountId) : createInitialPlayerState()
  );
  const [eco, setEco] = useState<TacticalEcosystemSave>(() =>
    accountId ? loadEcosystemSave(accountId) : { ...DEFAULT_ECOSYSTEM_SAVE }
  );
  const [curriculum, setCurriculum] = useState<CurriculumSettings>(() =>
    accountId ? loadCurriculumSettings(accountId) : { ...DEFAULT_CURRICULUM_SETTINGS }
  );
  const [regionProfile, setRegionProfile] = useState<StudentRegionStudyProfile>(() =>
    accountId ? loadRegionStudyProfile(accountId) : { ...DEFAULT_REGION_PROFILE }
  );
  const [cosmetics, setCosmetics] = useState<CosmeticsSaveData>(() =>
    accountId ? loadCosmeticsSave(accountId) : { ...DEFAULT_COSMETICS_SAVE }
  );
  const [envPrefs, setEnvPrefs] = useState<BattlefieldEnvPrefs>(() =>
    accountId ? loadBattlefieldEnvPrefs(accountId) : { ...DEFAULT_BATTLEFIELD_ENV_PREFS }
  );
  const [tournamentState, setTournamentState] = useState<TournamentProgressState>(() =>
    loadTournamentState(accountId || 'default')
  );
  const [subscriptionState, setSubscriptionState] = useState<ParentSubscriptionState>(() =>
    loadSubscriptionState(accountId || 'default')
  );
  const [gachaState, setGachaState] = useState<TacticalGachaState>(() =>
    ensureGuestMpGachaStarterKey(accountId || 'default')
  );

  // Default landing tab: Step 1 Word Breakthrough (5-word squads for Unit 1-8!)
  const [activeTab, setActiveTab] = useState<NavTab>('vocab');
  const [activeSector, setActiveSector] = useState<SectorId>('U1');
  const [opsSubView, setOpsSubView] = useState<'haidian' | 'grammar'>('haidian');
  const [opsInitialMode, setOpsInitialMode] = useState<HaidianOpsSubMode>('ls_hub');
  const [opsLaunchKey, setOpsLaunchKey] = useState(0);
  const [bountySubView, setBountySubView] = useState<'bounty' | 'plan' | 'math' | 'base'>('bounty');
  const [dailyPlanOpenKey, setDailyPlanOpenKey] = useState(0);
  const [gachaOpenTrigger, setGachaOpenTrigger] = useState(0);
  const [warehouseOpen, setWarehouseOpen] = useState(false);
  const [warehouseBadgeTick, setWarehouseBadgeTick] = useState(0);
  const [showGemVault, setShowGemVault] = useState(false);
  const [gemVaultTick, setGemVaultTick] = useState(0);
  const [unitMissionModalSector, setUnitMissionModalSector] = useState<SectorId | null>(null);
  const [inActiveCombat, setInActiveCombat] = useState(false);
  const [eyeCareVisible, setEyeCareVisible] = useState(false);
  const [eyeCareCounting, setEyeCareCounting] = useState(false);
  const [eyeCareSecondsLeft, setEyeCareSecondsLeft] = useState(20);
  const [toast, setToast] = useState<string>('');
  const [ttsFallbackNotice, setTtsFallbackNotice] = useState<string>('');
  const [isSessionActive, setIsSessionActive] = useState(true);
  const lastActivityRef = useRef<number>(0);
  const pendingActiveSecRef = useRef<number>(0);
  const eyeCareElapsedRef = useRef<number>(0);
  const eyeCareTimerRef = useRef<number | null>(null);
  const ttsFallbackTimerRef = useRef<number | null>(null);
  const inActiveCombatRef = useRef<boolean>(false);
  const subscriptionRef = useRef<ParentSubscriptionState>(subscriptionState);
  const isSessionActiveRef = useRef<boolean>(true);
  const opsBonusHistoryRef = useRef<Record<string, number[]>>({});
  const skillSessionStatsRef = useRef<{
    listening: { correct: number; total: number };
    reading: { correct: number; total: number };
  }>({
    listening: { correct: 0, total: 0 },
    reading: { correct: 0, total: 0 },
  });

  useEffect(() => {
    inActiveCombatRef.current = inActiveCombat;
  }, [inActiveCombat]);

  useEffect(() => {
    subscriptionRef.current = subscriptionState;
  }, [subscriptionState]);

  // Sync WeChat Mini-Program / native App platform attributes & capsule safe-area CSS vars once
  useEffect(() => {
    applyPlatformDocumentAttributes();
  }, []);

  // Listen for Android WeChat XWeb silent-TTS fallback cue & show lightweight 3.8s non-blocking pill
  useEffect(() => {
    const onTtsFallback = (ev: Event) => {
      const detail = (ev as CustomEvent<{ text?: string }>).detail;
      const snippet = detail?.text ? detail.text.trim().slice(0, 28) : '';
      setTtsFallbackNotice(snippet ? `音标辅助朗读：${snippet}` : '音标辅助朗读已开启');
      if (ttsFallbackTimerRef.current) {
        window.clearTimeout(ttsFallbackTimerRef.current);
      }
      ttsFallbackTimerRef.current = window.setTimeout(() => {
        setTtsFallbackNotice('');
        ttsFallbackTimerRef.current = null;
      }, 3800);
    };
    window.addEventListener('apex-tts-fallback', onTtsFallback);
    const onOpenGrammar = () => {
      setActiveTab('grammar');
      window.scrollTo(0, 0);
    };
    const onOpenUnitMission = (ev: Event) => {
      const detail = (ev as CustomEvent<{ sectorId?: SectorId }>).detail;
      setUnitMissionModalSector(detail?.sectorId || 'U1');
    };
    const onOpenWarehouse = () => {
      setWarehouseOpen(true);
    };
    const onOpenGemVault = () => {
      setShowGemVault(true);
    };
    window.addEventListener('apex-open-grammar', onOpenGrammar);
    window.addEventListener('apex-open-unit-mission', onOpenUnitMission);
    window.addEventListener('apex-open-warehouse', onOpenWarehouse);
    window.addEventListener('apex-open-gem-vault', onOpenGemVault);
    return () => {
      window.removeEventListener('apex-tts-fallback', onTtsFallback);
      window.removeEventListener('apex-open-grammar', onOpenGrammar);
      window.removeEventListener('apex-open-unit-mission', onOpenUnitMission);
      window.removeEventListener('apex-open-warehouse', onOpenWarehouse);
      window.removeEventListener('apex-open-gem-vault', onOpenGemVault);
      if (ttsFallbackTimerRef.current) {
        window.clearTimeout(ttsFallbackTimerRef.current);
        ttsFallbackTimerRef.current = null;
      }
    };
  }, []);

  const gemSummary = useMemo(() => {
    void gemVaultTick;
    return accountId ? getGemSummary(accountId) : null;
  }, [accountId, gemVaultTick]);

  const warehousePendingCount = useMemo(() => {
    void warehouseBadgeTick;
    void gachaState.keyShards;
    if (!accountId) return 0;
    return getWarehousePendingCount(accountId);
  }, [accountId, gachaState.keyShards, warehouseBadgeTick]);

  const matchedRegion = useMemo(
    () => matchRegionCurriculum(regionProfile.cityId, regionProfile.districtId, curriculum.currentGrade),
    [regionProfile.cityId, regionProfile.districtId, curriculum.currentGrade]
  );

  const fuelStatus = useMemo(() => computeCombatFuelStatus(eco, state), [eco, state]);

  const todayKey = getTodayKey();
  const dailyPlanSummary = useMemo(
    () => computeDailyFullPlan(state, regionProfile, todayKey),
    [state, regionProfile, todayKey]
  );
  const dailyDimsDone = useMemo(
    () => dailyPlanSummary.items.map((it) => it.done),
    [dailyPlanSummary]
  );
  const regionDisplayLabel = `${matchedRegion.cityName} · ${matchedRegion.districtName} · ${matchedRegion.editionDisplayName}`;
  const tournamentEvals = useMemo(
    () => evaluateTournamentPhases(state, tournamentState, dailyPlanSummary, regionDisplayLabel),
    [state, tournamentState, dailyPlanSummary, regionDisplayLabel]
  );
  const pendingWrongWords = useMemo(
    () => getPendingWrongWords(state, tournamentState),
    [state, tournamentState]
  );

  const showToast = useCallback((msg: string) => {
    const safeMsg = isWeChatMpLearningMode() ? sanitizeTacticalCopyForMp(msg) : msg;
    setToast(safeMsg);
    setTimeout(() => {
      setToast((prev) => (prev === safeMsg ? '' : prev));
    }, 3400);
  }, []);

  const triggerTechUnlock = useCallback(
    (skill: TacticalTechSkillKey) => {
      if (!accountId) return;
      const unlocked = recordTechLearningUnlock(accountId, skill);
      if (!unlocked) return;
      SFX.attachmentInstall();
      const featName = isWeChatMpLearningMode() ? unlocked.mpName : unlocked.name;
      const benefit = isWeChatMpLearningMode() ? unlocked.mpBenefit : unlocked.benefit;
      showToast(`新战术功能已解锁：${featName}（${benefit}）`);
    },
    [accountId, showToast]
  );

  useEffect(() => {
    if (!accountId) {
      scheduleSmartChunkPrefetch('login');
      return;
    }
    if (universe === 'tactical' && edition === 'domestic') {
      scheduleSmartChunkPrefetch('lobby');
    }
  }, [accountId, edition, universe]);

  const handleStartEyeCareCountdown = useCallback(() => {
    if (eyeCareCounting) return;
    SFX.click();
    setEyeCareCounting(true);
    setEyeCareSecondsLeft(20);
    let left = 20;
    if (eyeCareTimerRef.current) window.clearInterval(eyeCareTimerRef.current);
    eyeCareTimerRef.current = window.setInterval(() => {
      left -= 1;
      if (left <= 0) {
        if (eyeCareTimerRef.current) {
          window.clearInterval(eyeCareTimerRef.current);
          eyeCareTimerRef.current = null;
        }
        setEyeCareCounting(false);
        setEyeCareVisible(false);
        setEyeCareSecondsLeft(20);
        eyeCareElapsedRef.current = 0;
        setState((prev) => ({ ...prev, havocCoins: prev.havocCoins + 300 }));
        SFX.stimInject();
        showToast('光学瞄具散热完成！20 秒护眼远眺达成，补给 +300 星盾币！');
      } else {
        setEyeCareSecondsLeft(left);
      }
    }, 1000);
  }, [eyeCareCounting, showToast]);

  const handleDismissEyeCare = useCallback(() => {
    if (eyeCareTimerRef.current) {
      window.clearInterval(eyeCareTimerRef.current);
      eyeCareTimerRef.current = null;
    }
    setEyeCareCounting(false);
    setEyeCareVisible(false);
    setEyeCareSecondsLeft(20);
    eyeCareElapsedRef.current = 0;
  }, []);

  useEffect(() => {
    return () => {
      if (eyeCareTimerRef.current) {
        window.clearInterval(eyeCareTimerRef.current);
        eyeCareTimerRef.current = null;
      }
    };
  }, []);

  // Keep document.documentElement.dataset.universe & edition synced for scoped CSS tokens
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.universe = universe;
      document.documentElement.dataset.edition = edition;
    }
  }, [universe, edition]);

  const handleSwitchEdition = useCallback(
    (nextEdition: AppEdition) => {
      setEdition(nextEdition);
      if (accountId) {
        saveEditionPref(accountId, nextEdition);
      }
      showToast(
        nextEdition === 'global'
          ? 'Switched to Global Edition App (COPPA & Apple Kids 9+ Safe)!'
          : '已返回国内全学段 K1–K12 双宇宙版本！'
      );
    },
    [accountId, showToast]
  );

  const handleSwitchUniverse = useCallback(
    (nextUniverse: GameUniverse) => {
      setUniverse(nextUniverse);
      if (accountId) {
        saveUniversePref(accountId, nextUniverse);
      }
      showToast(
        nextUniverse === 'starlight'
          ? '已切换至《星穹手账 · 梦想咖啡与时尚学院》，全部词弹与赛季闯关进度实时共享！'
          : '已切换至《苍穹行动 · 战术词域》，全部词弹与赛季闯关进度实时共享！'
      );
    },
    [accountId, showToast]
  );

  const awardMissionGachaKey = useCallback(
    (amount: number, sourceLabel: string): number => {
      if (!accountId || amount <= 0) return 0;
      const res = grantGachaKeys(accountId, amount, sourceLabel);
      setGachaState(res.nextState);
      setWarehouseBadgeTick((t) => t + 1);
      return res.granted;
    },
    [accountId]
  );

  const awardMissionShardsAndChest = useCallback(
    (
      shards: number,
      chestTier: WarehouseChestTier | null,
      sourceLabel: string
    ): { shardsGranted: number; chestGranted: WarehouseChestTier | null } => {
      if (!accountId) return { shardsGranted: 0, chestGranted: null };
      let shardsGranted = 0;
      if (shards > 0) {
        const res = grantMissionKeyShards(accountId, shards, sourceLabel);
        setGachaState(res.nextState);
        shardsGranted = res.grantedShards;
      }
      if (chestTier) {
        grantWarehouseItems(accountId, { chests: { [chestTier]: 1 } });
      }
      setWarehouseBadgeTick((t) => t + 1);
      return { shardsGranted, chestGranted: chestTier };
    },
    [accountId]
  );

  const grantNonVocabGems = useCallback(
    (
      source: NonVocabGemSource,
      opts?: {
        count?: number;
        isUnitPassJackpot?: boolean;
        sectorId?: SectorId;
        scorePct?: number;
        silentToast?: boolean;
      }
    ) => {
      if (!accountId) return null;
      const res = awardNonVocabGem(accountId, source, {
        count: opts?.count,
        isUnitPassJackpot: opts?.isUnitPassJackpot,
        sectorId: opts?.sectorId,
        scorePct: opts?.scorePct,
      });
      setGemVaultTick((t) => t + 1);
      SFX.gemDrop();
      const mpMode = isWeChatMpLearningMode();
      if (res.newlyDecrypted.length > 0) {
        const names = res.newlyDecrypted
          .map((spec) => (mpMode ? spec.mpName : spec.name))
          .join('、');
        showToast(`绝密宝石已解密：${names}（+1 已入库，可前往宝石库兑换传奇装备！）`);
      } else if (!opts?.silentToast && res.totalAdded > 0) {
        const gemName = mpMode ? res.primarySpec.mpName : res.primarySpec.name;
        showToast(
          opts?.isUnitPassJackpot
            ? '六幕总攻宝石大奖！天枢核心冰晶 +1 · 四维钛金棱镜各 +2'
            : `非单词专项奖励：${gemName} +${res.totalAdded}`
        );
      }
      return res;
    },
    [accountId, showToast]
  );

  // Retroactively decrypt hidden secret gems from previously cleared / ace units in tournamentState
  useEffect(() => {
    if (!accountId) return;
    const validSectors = new Set<string>(['G7', 'U1', 'U2', 'U3', 'U4', 'U5', 'U6', 'U7', 'U8']);
    const passThreshold = tournamentState.examConfig.passScoreThreshold || 90;
    const clearedSectors: SectorId[] = [];
    const aceSectors: SectorId[] = [];
    for (const [uid, rec] of Object.entries(tournamentState.unitExamRecords || {})) {
      if (!validSectors.has(uid) || !rec) continue;
      if (rec.bestScore >= passThreshold || rec.passed) {
        clearedSectors.push(uid as SectorId);
      }
      if (rec.bestScore >= 95) {
        aceSectors.push(uid as SectorId);
      }
    }
    if (clearedSectors.length === 0 && aceSectors.length === 0) return;
    const synced = syncGemUnlocksFromUnitClears(accountId, clearedSectors, aceSectors);
    if (synced.newlyDecrypted.length > 0) {
      const tid = window.setTimeout(() => {
        setGemVaultTick((t) => t + 1);
      }, 0);
      return () => window.clearTimeout(tid);
    }
    return undefined;
  }, [accountId, tournamentState]);

  const handleRedeemGemItem = useCallback(
    (item: GemExchangeItemSpec): { ok: boolean; message: string } => {
      if (!accountId) return { ok: false, message: '请先登录账号' };
      const res = redeemGemItem(accountId, item.id);
      if (!res.ok) {
        SFX.damage();
        return { ok: false, message: res.reason || '精工宝石不足，完成非单词专项即可获得' };
      }
      setGemVaultTick((t) => t + 1);
      const mpMode = isWeChatMpLearningMode();
      let rewardMessage = `已成功兑换：${mpMode ? item.mpName : item.name}`;

      switch (item.effectType) {
        case 'gacha_keys': {
          const granted = awardMissionGachaKey(2, `精工宝石兑换 · ${item.name}`);
          rewardMessage = `星穹密匙 +${granted || 2} 已存入仓库！`;
          break;
        }
        case 'weapon_upgrade': {
          const wpId = state.equippedGear.weapon;
          const curLv = state.weaponLevels[wpId] || 1;
          const nextLv = Math.min(10, curLv + 1);
          setState((prev) => ({
            ...prev,
            weaponLevels: {
              ...prev.weaponLevels,
              [prev.equippedGear.weapon]: Math.min(10, (prev.weaponLevels[prev.equippedGear.weapon] || 1) + 1),
            },
          }));
          rewardMessage = mpMode
            ? `当前星能器已强化至 Lv.${nextLv}！`
            : `当前主武器已精工强化至 Lv.${nextLv}！`;
          break;
        }
        case 'tactical_gadgets': {
          setEco((prev) => ({
            ...prev,
            sortiesSinceLastStudy: 0,
            gadgetStock: {
              ...prev.gadgetStock,
              emp_c4: (prev.gadgetStock.emp_c4 || 0) + 2,
              recon_arrow: (prev.gadgetStock.recon_arrow || 0) + 2,
              smoke_grenade: (prev.gadgetStock.smoke_grenade || 0) + 2,
            },
          }));
          rewardMessage = mpMode
            ? 'EMP/侦察/护盾组件各 +2，能源满格补给完成！'
            : '战术 EMP / 侦察箭 / 烟雾弹各 +2，战备燃料满格！';
          break;
        }
        case 'delta_skin': {
          const candidate =
            DELTA_SKINS.find(
              (s) =>
                s.id !== 'default' &&
                s.id !== 'excalibur_angel' &&
                s.id !== 'excalibur_demon' &&
                !cosmetics.unlockedSkins.includes(s.id)
            ) || DELTA_SKINS.find((s) => s.id !== 'default' && !cosmetics.unlockedSkins.includes(s.id));
          if (candidate) {
            setCosmetics((prev) => ({
              ...prev,
              unlockedSkins: prev.unlockedSkins.includes(candidate.id)
                ? prev.unlockedSkins
                : [...prev.unlockedSkins, candidate.id],
              equippedSkin: candidate.id,
            }));
            rewardMessage = `已解锁并装配高阶涂装「${candidate.name}」！`;
          } else {
            setState((prev) => ({ ...prev, havocCoins: prev.havocCoins + 800 }));
            rewardMessage = '全部常规高阶涂装已拥有，自动折返 +800 星盾币！';
          }
          break;
        }
        case 'weapon_charm': {
          const candidate = WEAPON_CHARMS.find(
            (c) => c.id !== 'none' && !cosmetics.unlockedCharms.includes(c.id)
          );
          if (candidate) {
            setCosmetics((prev) => ({
              ...prev,
              unlockedCharms: prev.unlockedCharms.includes(candidate.id)
                ? prev.unlockedCharms
                : [...prev.unlockedCharms, candidate.id],
              equippedCharm: candidate.id,
            }));
            rewardMessage = `已解锁并挂载 3D 挂件「${candidate.name}」！`;
          } else {
            setState((prev) => ({ ...prev, havocCoins: prev.havocCoins + 600 }));
            rewardMessage = '全部 3D 挂件已收藏，自动折返 +600 星盾币！';
          }
          break;
        }
        case 'unlock_weapon': {
          const lockedWp = TACTICAL_WEAPONS.find((w) => !state.unlockedGear.includes(w.id));
          if (lockedWp) {
            setState((prev) => ({
              ...prev,
              unlockedGear: prev.unlockedGear.includes(lockedWp.id)
                ? prev.unlockedGear
                : [...prev.unlockedGear, lockedWp.id],
              equippedGear: { ...prev.equippedGear, weapon: lockedWp.id },
              weaponLevels: {
                ...prev.weaponLevels,
                [lockedWp.id]: prev.weaponLevels[lockedWp.id] || 1,
              },
            }));
            rewardMessage = mpMode
              ? `已解锁并装备高阶星能器「${lockedWp.name}」！`
              : `已解锁并装备名枪「${lockedWp.name}」！`;
          } else {
            setState((prev) => ({
              ...prev,
              havocCoins: prev.havocCoins + 1000,
              weaponLevels: {
                ...prev.weaponLevels,
                [prev.equippedGear.weapon]: Math.min(10, (prev.weaponLevels[prev.equippedGear.weapon] || 1) + 1),
              },
            }));
            rewardMessage = '全军械库已解锁，当前主武自动强化 +1 级并赠 +1,000 星盾币！';
          }
          break;
        }
        case 'mythic_excalibur': {
          const targetId: DeltaSkinId = cosmetics.unlockedSkins.includes('excalibur_angel')
            ? 'excalibur_demon'
            : 'excalibur_angel';
          const spec = DELTA_SKINS.find((s) => s.id === targetId);
          setCosmetics((prev) => ({
            ...prev,
            unlockedSkins: prev.unlockedSkins.includes(targetId)
              ? prev.unlockedSkins
              : [...prev.unlockedSkins, targetId],
            equippedSkin: targetId,
          }));
          rewardMessage = `神话终极涂装「${spec?.name || '圣光剑影'}」已永久解锁并装配！`;
          break;
        }
        case 'secret_rifle': {
          const lockedHighTier =
            TACTICAL_WEAPONS.find(
              (w) =>
                !state.unlockedGear.includes(w.id) &&
                (w.rarity === 'mythic' || w.rarity === 'legendary' || w.rarity === 'epic')
            ) || TACTICAL_WEAPONS.find((w) => !state.unlockedGear.includes(w.id));
          if (lockedHighTier) {
            setState((prev) => ({
              ...prev,
              unlockedGear: prev.unlockedGear.includes(lockedHighTier.id)
                ? prev.unlockedGear
                : [...prev.unlockedGear, lockedHighTier.id],
              equippedGear: { ...prev.equippedGear, weapon: lockedHighTier.id },
              weaponLevels: {
                ...prev.weaponLevels,
                [lockedHighTier.id]: Math.max(prev.weaponLevels[lockedHighTier.id] || 1, 2),
              },
            }));
            rewardMessage = mpMode
              ? `绝密高阶星能器「${lockedHighTier.name}」已解锁并装配！`
              : `绝密传奇名枪「${lockedHighTier.name}」已解锁并装配！`;
          } else {
            setState((prev) => ({
              ...prev,
              havocCoins: prev.havocCoins + 1200,
              weaponLevels: {
                ...prev.weaponLevels,
                [prev.equippedGear.weapon]: Math.min(10, (prev.weaponLevels[prev.equippedGear.weapon] || 1) + 2),
              },
            }));
            rewardMessage = '全高阶武器已齐备，当前主武跃升 +2 级并赠 +1,200 星盾币！';
          }
          break;
        }
        case 'solar_upgrade': {
          const wpId = state.equippedGear.weapon;
          const curLv = state.weaponLevels[wpId] || 1;
          const nextLv = Math.min(10, curLv + 2);
          setState((prev) => ({
            ...prev,
            weaponLevels: {
              ...prev.weaponLevels,
              [prev.equippedGear.weapon]: Math.min(10, (prev.weaponLevels[prev.equippedGear.weapon] || 1) + 2),
            },
          }));
          rewardMessage = mpMode
            ? `日冕超频成功！当前星能器跃升至 Lv.${nextLv}！`
            : `日冕超频强铸成功！当前主武器直冲 Lv.${nextLv}（+2 级）！`;
          break;
        }
        case 'obsidian_bundle': {
          const nextSkin =
            DELTA_SKINS.find(
              (s) =>
                s.id !== 'default' &&
                s.id !== 'excalibur_angel' &&
                s.id !== 'excalibur_demon' &&
                !cosmetics.unlockedSkins.includes(s.id)
            ) || DELTA_SKINS.find((s) => s.id !== 'default' && !cosmetics.unlockedSkins.includes(s.id));
          const nextCharm = WEAPON_CHARMS.find(
            (c) => c.id !== 'none' && !cosmetics.unlockedCharms.includes(c.id)
          );
          setCosmetics((prev) => ({
            ...prev,
            unlockedSkins:
              nextSkin && !prev.unlockedSkins.includes(nextSkin.id)
                ? [...prev.unlockedSkins, nextSkin.id]
                : prev.unlockedSkins,
            equippedSkin: nextSkin ? nextSkin.id : prev.equippedSkin,
            unlockedCharms:
              nextCharm && !prev.unlockedCharms.includes(nextCharm.id)
                ? [...prev.unlockedCharms, nextCharm.id]
                : prev.unlockedCharms,
            equippedCharm: nextCharm ? nextCharm.id : prev.equippedCharm,
          }));
          if (!nextSkin && !nextCharm) {
            setState((prev) => ({ ...prev, havocCoins: prev.havocCoins + 1200 }));
            rewardMessage = '全套高阶涂装与挂件已集齐，自动折返 +1,200 星盾币！';
          } else {
            const parts = [
              nextSkin ? `涂装「${nextSkin.name}」` : null,
              nextCharm ? `3D 挂件「${nextCharm.name}」` : null,
            ].filter(Boolean);
            rewardMessage = `黑曜绝密双装已解锁并装配：${parts.join(' + ')}！`;
          }
          break;
        }
        case 'aurora_mythic_set': {
          const targetId: DeltaSkinId = cosmetics.unlockedSkins.includes('excalibur_angel')
            ? 'excalibur_demon'
            : 'excalibur_angel';
          const spec = DELTA_SKINS.find((s) => s.id === targetId);
          setCosmetics((prev) => ({
            ...prev,
            unlockedSkins: prev.unlockedSkins.includes(targetId)
              ? prev.unlockedSkins
              : [...prev.unlockedSkins, targetId],
            equippedSkin: targetId,
          }));
          const keysGranted = awardMissionGachaKey(3, `极光终极套装 · ${item.name}`);
          rewardMessage = `极光星冕神话套装已装配！「${spec?.name || '圣光剑影'}」+ 星穹密匙 +${keysGranted || 3}！`;
          break;
        }
      }

      SFX.attachmentInstall();
      showToast(rewardMessage);
      return { ok: true, message: rewardMessage };
    },
    [
      accountId,
      awardMissionGachaKey,
      cosmetics.unlockedCharms,
      cosmetics.unlockedSkins,
      showToast,
      state.equippedGear.weapon,
      state.unlockedGear,
      state.weaponLevels,
    ]
  );

  const handleSynthesizeCore = useCallback((): { ok: boolean; message: string } => {
    if (!accountId) return { ok: false, message: '请先登录账号' };
    const res = synthesizeCoreGem(accountId);
    if (!res.ok) {
      SFX.damage();
      return { ok: false, message: res.reason || '需集齐四维棱镜各 1 颗方可共鸣合成' };
    }
    setGemVaultTick((t) => t + 1);
    SFX.gemDrop();
    const msg = '四晶共鸣成功！已精密合成「天枢核心冰晶」×1！';
    showToast(msg);
    return { ok: true, message: msg };
  }, [accountId, showToast]);

  const [vaultHydratedAccount, setVaultHydratedAccount] = useState<string | null>(() => {
    if (!accountId || typeof window === 'undefined') return null;
    try {
      return window.localStorage.getItem(`delta_lexicon_save_v1_${accountId.toLowerCase()}`) !== null
        ? accountId
        : null;
    } catch {
      return accountId;
    }
  });

  const handleLogin = (acc: string, preferredUniverse?: GameUniverse) => {
    const url = new URL(location.href);
    url.searchParams.delete('account');
    url.searchParams.delete('guest');
    history.replaceState(null, '', url);
    setActiveAccountId(acc);
    setAccountId(acc);
    const hasPrimarySave = (() => {
      try {
        return (
          typeof window !== 'undefined' &&
          window.localStorage.getItem(`delta_lexicon_save_v1_${acc.toLowerCase()}`) !== null
        );
      } catch {
        return true;
      }
    })();
    setVaultHydratedAccount(hasPrimarySave ? acc : null);
    const nextUniverse = preferredUniverse || loadUniversePref(acc);
    setUniverse(nextUniverse);
    saveUniversePref(acc, nextUniverse);
    const nextEdition = loadEditionPref(acc);
    setEdition(nextEdition);
    setState(loadPlayerState(acc));
    setEco(loadEcosystemSave(acc));
    setCurriculum(loadCurriculumSettings(acc));
    setRegionProfile(loadRegionStudyProfile(acc));
    setCosmetics(loadCosmeticsSave(acc));
    setEnvPrefs(loadBattlefieldEnvPrefs(acc));
    setTournamentState(loadTournamentState(acc));
    setSubscriptionState(loadSubscriptionState(acc));
    setGachaState(ensureGuestMpGachaStarterKey(acc));
    eyeCareElapsedRef.current = 0;
    setEyeCareVisible(false);
    setActiveTab('vocab');
    showToast(
      acc === GUEST_MP_ACCOUNT_ID
        ? '欢迎进入免登游客体验！已赠 1 枚星穹密匙，可立即体验 3D 词阵与典藏图鉴铸造！'
        : nextUniverse === 'starlight'
          ? `欢迎来到星穹手账，${acc.toUpperCase()}！3D 梦想咖啡馆已开灯！`
          : acc === 'test'
            ? '已进入测试账号 · 默认直达第一星区 5 词突围'
            : `欢迎归队，干员 ${acc.toUpperCase()}！立刻空降星区！`
    );
  };

  const handleGuestTrial = (preferredUniverse?: GameUniverse) => {
    handleLogin(GUEST_MP_ACCOUNT_ID, preferredUniverse);
  };

  const loggingOut = useRef(false);
  const handleLogout = async () => {
    if (loggingOut.current) return;
    loggingOut.current = true;
    try {
      if (accountId && !(await cloudLogout(accountId)).ok) return;
    } finally {
      loggingOut.current = false;
    }
    const url = new URL(location.href);
    url.searchParams.delete('account');
    url.searchParams.delete('guest');
    history.replaceState(null, '', url);
    setActiveAccountId(null);
    setAccountId(null);
    setVaultHydratedAccount(null);
    setActiveTab('vocab');
  };

  // Real accounts have already pulled their server snapshot before mounting.
  useEffect(() => {
    if (!accountId) return;
    let cancelled = false;
    const rehydrateFromLocal = () => {
      setState(loadPlayerState(accountId));
      setEco(loadEcosystemSave(accountId));
      setCurriculum(loadCurriculumSettings(accountId));
      setRegionProfile(loadRegionStudyProfile(accountId));
      setCosmetics(loadCosmeticsSave(accountId));
      setEnvPrefs(loadBattlefieldEnvPrefs(accountId));
      setTournamentState(loadTournamentState(accountId));
      setSubscriptionState(loadSubscriptionState(accountId));
      setGachaState(ensureGuestMpGachaStarterKey(accountId));
      setGemVaultTick((t) => t + 1);
    };
    void (async () => {
      try {
        const restored = !loadCloudSession(accountId) && await restoreAccountFromIndexedDBIfMissing(accountId);
        if (cancelled) return;
        if (restored) {
          rehydrateFromLocal();
          showToast('已从本地 IndexedDB 灾备库自动恢复账号进度！');
        }
      } finally {
        if (!cancelled) {
          setVaultHydratedAccount(accountId);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [accountId, showToast]);

  const canPersistAccount = Boolean(accountId && vaultHydratedAccount === accountId);

  // Sync sound setting & persist per-account state (only fires on real user actions or 12s batched activeSeconds flush)
  useEffect(() => {
    setGlobalSoundEnabled(state.soundEnabled);
    if (canPersistAccount && accountId) {
      savePlayerState(accountId, state);
    }
  }, [accountId, canPersistAccount, state]);

  useEffect(() => {
    if (canPersistAccount && accountId) saveEcosystemSave(accountId, eco);
  }, [accountId, canPersistAccount, eco]);

  useEffect(() => {
    if (canPersistAccount && accountId) saveCurriculumSettings(accountId, curriculum);
  }, [accountId, canPersistAccount, curriculum]);

  useEffect(() => {
    if (canPersistAccount && accountId) saveRegionStudyProfile(accountId, regionProfile);
  }, [accountId, canPersistAccount, regionProfile]);

  useEffect(() => {
    if (canPersistAccount && accountId) saveCosmeticsSave(accountId, cosmetics);
  }, [accountId, canPersistAccount, cosmetics]);

  useEffect(() => {
    if (canPersistAccount && accountId) saveBattlefieldEnvPrefs(accountId, envPrefs);
  }, [accountId, canPersistAccount, envPrefs]);

  const syncIssue = useRef('');
  const syncProgress = useCallback((id: string, leaving = false) => {
    if (loggingOut.current || id === GUEST_MP_ACCOUNT_ID || PRESET_ACCOUNTS.some(p => p.username === id)) return;
    void cloudPushSnapshot(id, leaving).then(result => {
      const message = result.ok ? '' : result.error || '进度尚未上传，请检查网络';
      if (message && syncIssue.current !== message && getActiveAccountId() === id) showToast(message);
      syncIssue.current = message;
    });
  }, [showToast]);

  useEffect(() => {
    if (!canPersistAccount || !accountId) return;
    const flush = () => syncProgress(accountId, document.hidden);
    const hide = () => { if (document.hidden) flush(); };
    // Some minigames update storage directly without changing the main React state.
    const interval = window.setInterval(flush, 20000);
    window.addEventListener('online', flush);
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', hide);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('online', flush);
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [accountId, canPersistAccount, syncProgress]);

  useEffect(() => {
    if (!canPersistAccount || !accountId) return;
    void gemVaultTick;
    const tid = window.setTimeout(() => {
      void mirrorAccountToIndexedDB(accountId);
      syncProgress(accountId);
    }, 900);
    return () => window.clearTimeout(tid);
  }, [
    accountId,
    syncProgress,
    universe,
    edition,
    canPersistAccount,
    cosmetics,
    curriculum,
    eco,
    envPrefs,
    gachaState,
    gemVaultTick,
    regionProfile,
    state,
    subscriptionState,
    tournamentState,
  ]);

  // Anti-AFK real active learning timer: counts in ref every 1s & batches setState every 12s
  // (plus immediate flush on tab hide/pagehide/unmount) — zero 1Hz full-tree re-renders!
  useEffect(() => {
    if (!accountId) return;
    lastActivityRef.current = Date.now();
    const flushPendingSeconds = () => {
      const delta = pendingActiveSecRef.current;
      if (delta <= 0) return;
      pendingActiveSecRef.current = 0;
      const today = getTodayKey();
      setState((prev) => {
        const cur = prev.dailyLogs[today] || createEmptyDailyLog(today);
        return {
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [today]: {
              ...cur,
              activeSeconds: cur.activeSeconds + delta,
            },
          },
        };
      });
    };

    const bump = () => {
      lastActivityRef.current = Date.now();
      if (!isSessionActiveRef.current) {
        isSessionActiveRef.current = true;
        setIsSessionActive(true);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState !== 'visible') {
        flushPendingSeconds();
        if (isSessionActiveRef.current) {
          isSessionActiveRef.current = false;
          setIsSessionActive(false);
        }
      }
    };
    const onPageHide = () => {
      flushPendingSeconds();
    };

    const events: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, bump, { passive: true }));
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);

    const timer = window.setInterval(() => {
      const hidden = document.visibilityState !== 'visible';
      const idle = Date.now() - lastActivityRef.current > 45_000;
      if (hidden || idle) {
        flushPendingSeconds();
        if (isSessionActiveRef.current) {
          isSessionActiveRef.current = false;
          setIsSessionActive(false);
        }
        return;
      }
      if (!isSessionActiveRef.current) {
        isSessionActiveRef.current = true;
        setIsSessionActive(true);
      }
      if (activeTab === 'parent') return;

      pendingActiveSecRef.current += 1;
      eyeCareElapsedRef.current += 1;

      const sub = subscriptionRef.current;
      const eyeLimitSec = Math.max(10, sub.eyeCareMinutesLimit || 20) * 60;
      if (sub.eyeCareEnabled && !inActiveCombatRef.current && eyeCareElapsedRef.current >= eyeLimitSec) {
        eyeCareElapsedRef.current = 0;
        setEyeCareVisible(true);
      }

      if (pendingActiveSecRef.current >= 12) {
        flushPendingSeconds();
      }
    }, 1000);

    return () => {
      flushPendingSeconds();
      events.forEach((ev) => window.removeEventListener(ev, bump));
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.clearInterval(timer);
    };
  }, [accountId, activeTab]);

  const handleDeploySector = (sector: SectorId) => {
    setActiveSector(sector);
    setActiveTab('raid');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigate = (tab: NavTab, sector?: SectorId) => {
    if (sector) setActiveSector(sector);
    if (tab === 'hub') {
      setBountySubView('plan');
      setActiveTab('bounty');
    } else if (tab === 'base') {
      setBountySubView('base');
      setActiveTab('bounty');
    } else if (tab === 'math') {
      setActiveTab('math');
    } else {
      if (tab === 'bounty') setBountySubView('bounty');
      setActiveTab(tab);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenSpecialOps = (opsMode: HaidianOpsSubMode, sector?: SectorId) => {
    if (sector) setActiveSector(sector);
    setOpsSubView('haidian');
    setOpsInitialMode(opsMode);
    setOpsLaunchKey((k) => k + 1);
    setActiveTab('ops');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCompleteWordSquad = (payload: {
    sector: SectorId;
    wordsCount: number;
    firstTryPct: number;
    isBoss: boolean;
    coinsEarned: number;
    starsDelta: number;
  }) => {
    const today = getTodayKey();
    setState((prev) => {
      let next = payload.starsDelta > 0 ? addRankStars(prev, payload.starsDelta) : prev;
      const log = next.dailyLogs[today] || createEmptyDailyLog(today);
      next = {
        ...next,
        xp: next.xp + payload.wordsCount * 28,
        havocCoins: next.havocCoins + payload.coinsEarned,
        materials: {
          ...next.materials,
          iron: next.materials.iron + 2,
          redstone: next.materials.redstone + (payload.firstTryPct >= 80 ? 2 : 1),
          diamond: next.materials.diamond + (payload.isBoss && payload.firstTryPct >= 80 ? 2 : 0),
        },
        dailyLogs: {
          ...next.dailyLogs,
          [today]: {
            ...log,
            phasesDone: { ...log.phasesDone, vocab: true },
          },
        },
      };
      return next;
    });
    setEco((prev) => ({ ...prev, sortiesSinceLastStudy: 0 }));
    let shardBonus = 0;
    let chestEarned = false;
    if (accountId) {
      const vocabPts = Math.min(20, Math.round((payload.firstTryPct / 100) * 20));
      setTournamentState(
        recordUnitExamResult(
          accountId,
          payload.sector,
          { vocab: vocabPts },
          tournamentState.examConfig.mixFinalExamInUnitTests
        )
      );
      if (payload.firstTryPct >= 60) {
        const shards = payload.firstTryPct >= 100 ? 20 : 15;
        const granted = awardMissionShardsAndChest(shards, 'bronze_supply', '3D 靶场突围');
        shardBonus = granted.shardsGranted;
        chestEarned = Boolean(granted.chestGranted);
      }
    }
    showToast(
      `靶场突围结算：+${payload.coinsEarned.toLocaleString()} 星盾币${
        payload.starsDelta > 0 ? ` & 排位 +${payload.starsDelta}★` : ''
      }${shardBonus > 0 ? ` · 密匙碎片 +${shardBonus}` : ''}${chestEarned ? ' · 常规补给箱 ×1' : ''}`
    );
  };

  const handleRecordAnswer = (payload: {
    dimension: SkillDimension;
    correct: boolean;
    vocabId?: string;
    vocabMode?: 'recognition' | 'spelling';
    wrongBounty?: Omit<WrongBounty, 'id' | 'createdAt' | 'defeated'>;
    coinsBonus?: number;
  }) => {
    const today = getTodayKey();
    if (accountId) {
      recordDailySkillActivity(accountId, payload.dimension, 1);
      if (payload.dimension === 'listening') {
        const st = skillSessionStatsRef.current.listening;
        st.total += 1;
        if (payload.correct) st.correct += 1;
        const pct = st.total > 0 ? Math.round((st.correct / st.total) * 100) : 0;
        const isListeningSetPass = payload.correct && (payload.coinsBonus ?? 0) >= 180;
        if (isListeningSetPass || (st.total >= 5 && pct >= 90)) {
          const score = isListeningSetPass ? Math.max(90, pct || 95) : pct;
          const certRes = recordMasteryAttempt(accountId, {
            category: 'listening_90',
            score,
            integrityPassed: true,
          });
          st.correct = 0;
          st.total = 0;
          if (certRes.certified90) {
            setGemVaultTick((t) => t + 1);
          }
        } else if (st.total >= 10) {
          st.correct = 0;
          st.total = 0;
        }
      } else if (payload.dimension === 'reading' || payload.dimension === 'cloze') {
        const st = skillSessionStatsRef.current.reading;
        st.total += 1;
        if (payload.correct) st.correct += 1;
        const pct = st.total > 0 ? Math.round((st.correct / st.total) * 100) : 0;
        if (st.total >= 5 && pct >= 90) {
          const certRes = recordMasteryAttempt(accountId, {
            category: 'reading_90',
            score: pct,
            integrityPassed: true,
          });
          st.correct = 0;
          st.total = 0;
          if (certRes.certified90) {
            setGemVaultTick((t) => t + 1);
          }
        } else if (st.total >= 10) {
          st.correct = 0;
          st.total = 0;
        }
      }
      if (payload.correct) {
        if (payload.dimension === 'listening') {
          triggerTechUnlock('listening');
          if ((payload.coinsBonus ?? 0) >= 180) {
            grantNonVocabGems('listening', { count: 2, silentToast: true });
          }
        } else if (payload.dimension === 'reading' || payload.dimension === 'cloze') {
          triggerTechUnlock('reading');
        }
      }
    }
    setState((prev) => {
      let next = recordDimensionHit(prev, payload.dimension, payload.correct);
      if (payload.vocabId && payload.vocabMode) {
        next = updateVocabMastery(next, payload.vocabId, payload.vocabMode, payload.correct);
      }
      if (!payload.correct && payload.wrongBounty) {
        next = recordWrongBounty(next, {
          ...payload.wrongBounty,
          rewardCoins: Math.min(Math.max(0, payload.wrongBounty.rewardCoins), 800),
        });
      }
      if (payload.coinsBonus && payload.coinsBonus > 0) {
        next = { ...next, havocCoins: next.havocCoins + payload.coinsBonus };
      }

      const log = next.dailyLogs[today] || createEmptyDailyLog(today);
      next = {
        ...next,
        dailyLogs: {
          ...next.dailyLogs,
          [today]: {
            ...log,
            vocabPracticed: log.vocabPracticed + (payload.dimension === 'vocab' ? 1 : 0),
            grammarAnswered: log.grammarAnswered + (payload.dimension === 'grammar' ? 1 : 0),
          },
        },
      };
      return next;
    });
  };

  const handleCompleteRaid = (payload: {
    sector: SectorId;
    extracted: boolean;
    securedLoot: LootItem[];
    materials: Partial<Record<MaterialType, number>>;
    coinsEarned: number;
    starsDelta: number;
    accuracyPct: number;
    xpEarned: number;
  }) => {
    const today = getTodayKey();
    const creditedCoins = Math.min(Math.max(0, payload.coinsEarned), payload.extracted ? 9500 : 2200);
    setState((prev) => {
      let next = addRankStars(prev, payload.starsDelta);
      const nextMaterials = { ...next.materials };
      (Object.entries(payload.materials) as [MaterialType, number][]).forEach(([k, v]) => {
        if (v > 0) nextMaterials[k] = (nextMaterials[k] || 0) + v;
      });

      const nextMythic = { ...next.mythicStash };
      for (const item of payload.securedLoot) {
        if (item.isMythicCollectible) {
          nextMythic[item.id] = (nextMythic[item.id] || 0) + 1;
        }
      }

      const prevSec = next.sectorProgress[payload.sector];
      const log = next.dailyLogs[today] || createEmptyDailyLog(today);

      next = {
        ...next,
        xp: next.xp + payload.xpEarned,
        havocCoins: next.havocCoins + creditedCoins,
        materials: nextMaterials,
        mythicStash: nextMythic,
        sectorProgress: {
          ...next.sectorProgress,
          [payload.sector]: {
            ...prevSec,
            raidsCleared: prevSec.raidsCleared + (payload.extracted ? 1 : 0),
            bestScore: Math.max(prevSec.bestScore, payload.accuracyPct),
          },
        },
        dailyLogs: {
          ...next.dailyLogs,
          [today]: {
            ...log,
            raidsCompleted: log.raidsCompleted + (payload.extracted ? 1 : 0),
            phasesDone: {
              ...log.phasesDone,
              vocab: true,
              grammar: true,
              intel: payload.extracted || log.phasesDone.intel,
            },
          },
        },
      };
      return next;
    });

    if (accountId) {
      const certRes = recordMasteryAttempt(accountId, {
        category: 'reading_90',
        score: payload.accuracyPct,
        integrityPassed: true,
      });
      if (certRes.certified90) {
        setGemVaultTick((t) => t + 1);
      }
    }

    triggerTechUnlock('reading');
    grantNonVocabGems('reading', { count: 2, silentToast: true });
    showToast(
      payload.extracted
        ? `成功撤离！入账 +${creditedCoins.toLocaleString()} 星盾币 · 密文琥珀双晶 +2 & 排位 +${payload.starsDelta}★`
        : `安全箱保底撤离！入账 +${creditedCoins.toLocaleString()} 星盾币 · 密文琥珀双晶 +2`
    );
  };

  const handleSaveEssay = (payload: {
    sector: SectorId;
    title: string;
    text: string;
    score: number;
  }) => {
    const today = getTodayKey();
    const normText = payload.text.trim().replace(/\s+/g, ' ').toLowerCase();
    const isDuplicate = state.savedEssays.some(
      (e) =>
        e.sector === payload.sector &&
        e.text.trim().replace(/\s+/g, ' ').toLowerCase() === normText
    );
    if (isDuplicate) {
      showToast(`该篇战报已评定（${payload.score}/15）并归档，修改扩写后再提交可再获奖励！`);
      return;
    }

    if (accountId) {
      recordDailySkillActivity(accountId, 'writing', 1);
      triggerTechUnlock('writing');
      grantNonVocabGems('writing', { count: 2 });
    }

    const rewardCoins = payload.score * 350;
    const bonusMythic = payload.score >= 12 ? LOOT_POOL.find((i) => i.id === 'lt-l2') : null;

    setState((prev) => {
      if (
        prev.savedEssays.some(
          (e) =>
            e.sector === payload.sector &&
            e.text.trim().replace(/\s+/g, ' ').toLowerCase() === normText
        )
      ) {
        return prev;
      }
      let next = payload.score >= 10 ? addRankStars(prev, 1) : prev;
      const log = next.dailyLogs[today] || createEmptyDailyLog(today);
      const nextMythic = { ...next.mythicStash };
      if (bonusMythic) {
        nextMythic[bonusMythic.id] = (nextMythic[bonusMythic.id] || 0) + 1;
      }

      next = {
        ...next,
        havocCoins: next.havocCoins + rewardCoins,
        materials: {
          ...next.materials,
          diamond: next.materials.diamond + (payload.score >= 11 ? 2 : 1),
          lapis: next.materials.lapis + 2,
        },
        mythicStash: nextMythic,
        dimensionStats: {
          ...next.dimensionStats,
          writing: {
            correct: next.dimensionStats.writing.correct + (payload.score >= 9 ? 1 : 0),
            total: next.dimensionStats.writing.total + 1,
          },
        },
        sectorProgress: {
          ...next.sectorProgress,
          [payload.sector]: {
            ...next.sectorProgress[payload.sector],
            writingCleared: true,
          },
        },
        savedEssays: [
          {
            id: `es-${Date.now()}`,
            sector: payload.sector,
            title: payload.title,
            text: payload.text,
            score: payload.score,
            createdAt: Date.now(),
          },
          ...next.savedEssays,
        ].slice(0, 30),
        dailyLogs: {
          ...next.dailyLogs,
          [today]: {
            ...log,
            writingCompleted: log.writingCompleted + 1,
            phasesDone: { ...log.phasesDone, writing: true },
          },
        },
      };
      return next;
    });

    showToast(
      `前线战报已发送（评定 ${payload.score}/15）！空投 +${rewardCoins.toLocaleString()} 星盾币 & 高纯钻石${
        bonusMythic ? ' + 皇家金箔徽章！' : ''
      }`
    );
  };

  const handleBuildOrUpgrade = (tileIndex: number, buildingId: string) => {
    setState((prev) => {
      const existing = prev.baseGrid.find((b) => b.tileIndex === tileIndex);
      const targetLevel = existing ? existing.level + 1 : 1;
      const cost = getBuildingUpgradeCost(buildingId, targetLevel);

      if (prev.havocCoins < cost.coins) return prev;
      for (const [m, need] of Object.entries(cost.materials) as [MaterialType, number][]) {
        if ((prev.materials[m] || 0) < need) return prev;
      }

      const nextMaterials = { ...prev.materials };
      for (const [m, need] of Object.entries(cost.materials) as [MaterialType, number][]) {
        nextMaterials[m] = (nextMaterials[m] || 0) - need;
      }

      const nextGrid = existing
        ? prev.baseGrid.map((b) =>
            b.tileIndex === tileIndex ? { ...b, level: targetLevel } : b
          )
        : [...prev.baseGrid, { tileIndex, buildingId, level: 1 }];

      return {
        ...prev,
        havocCoins: prev.havocCoins - cost.coins,
        materials: nextMaterials,
        baseGrid: nextGrid,
      };
    });
    showToast('方块战术基地建设完成！干员局内战力已实时提升！');
  };

  const handleCraftOrEquipGear = (gearId: string) => {
    const gear = GEAR_CATALOG.find((g) => g.id === gearId);
    if (!gear) return;
    const evalNow = evaluateGearUnlock(state, gearId);
    if (!evalNow.owned && !evalNow.canUnlock) {
      showToast(`暂不可解锁「${gear.name}」— ${evalNow.summaryText}`);
      return;
    }
    setState((prev) => {
      const check = evaluateGearUnlock(prev, gearId);
      if (check.owned) {
        return {
          ...prev,
          unlockedGear: prev.unlockedGear.includes(gearId)
            ? prev.unlockedGear
            : [...prev.unlockedGear, gearId],
          equippedGear: { ...prev.equippedGear, [gear.slot]: gearId },
        };
      }
      if (!check.canUnlock) return prev;
      const nextMaterials = { ...prev.materials };
      for (const [m, need] of Object.entries(gear.recipe) as [MaterialType, number][]) {
        nextMaterials[m] = (nextMaterials[m] || 0) - need;
      }
      return {
        ...prev,
        havocCoins: prev.havocCoins - gear.coinCost,
        materials: nextMaterials,
        unlockedGear: [...prev.unlockedGear, gearId],
        equippedGear: { ...prev.equippedGear, [gear.slot]: gearId },
      };
    });
    showToast(
      evalNow.owned
        ? `已切换主战装备「${gear.name}」，靶场与突围立即生效！`
        : `锻造解锁并装备「${gear.name}」成功！专属音效与赏金加成已激活！`
    );
  };

  const handleDefeatBounty = (bountyId: string, rewardCoins: number) => {
    const existing = state.wrongBounties.find((b) => b.id === bountyId && !b.defeated);
    if (!existing) return;
    const safeReward = Math.min(Math.max(0, rewardCoins), 800);
    setState((prev) => {
      const stillActive = prev.wrongBounties.some((b) => b.id === bountyId && !b.defeated);
      if (!stillActive) return prev;
      return {
        ...prev,
        havocCoins: prev.havocCoins + safeReward,
        wrongBounties: prev.wrongBounties.map((b) =>
          b.id === bountyId ? { ...b, defeated: true } : b
        ),
      };
    });
    showToast(`悬赏击杀！追回 +${safeReward.toLocaleString()} 星盾币！`);
  };

  const handleFinishPromoExam = (passed: boolean) => {
    if (!passed) return;
    setState((prev) => {
      const promoted = addRankStars(prev, 2);
      return {
        ...promoted,
        havocCoins: promoted.havocCoins + 2500,
        materials: {
          ...promoted.materials,
          diamond: promoted.materials.diamond + 1,
          netherite: promoted.materials.netherite + 1,
        },
      };
    });
    showToast('排位晋级赛胜利！排位 +2★，奖励星钛合金 ×1 + 高纯钻石 ×1 + 2,500 星盾币！');
  };

  const handleCompleteCampaignRun = (
    res: RoamArenaResult,
    sector: SectorId,
    stage: StageIndex
  ) => {
    const today = getTodayKey();
    const equippedWp = TACTICAL_WEAPONS.find((w) => w.id === state.equippedGear.weapon);
    const creditedCoins = computeSafeCampaignCoins(res, stage, equippedWp?.coinBonusPct || 0);
    const earnedNetherite = stage === 5 && res.bossDefeated && res.firstTryPct >= 80 ? 1 : 0;

    setState((prev) => {
      const prevWp = TACTICAL_WEAPONS.find((w) => w.id === prev.equippedGear.weapon);
      const safeCoins = computeSafeCampaignCoins(res, stage, prevWp?.coinBonusPct || 0);
      const starsDelta = res.bossDefeated ? 2 : res.stageCleared ? 1 : 0;
      let next = starsDelta > 0 ? addRankStars(prev, starsDelta) : prev;
      const existing = next.campaignStages[res.stageKey];
      const log = next.dailyLogs[today] || createEmptyDailyLog(today);
      const historyItem = {
        id: `mh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        date: today,
        sector,
        stage,
        mode: 'roam',
        score: res.score,
        accuracy: res.firstTryPct,
        kills: res.enemiesDefeated,
        bossCleared: res.bossDefeated,
        coins: safeCoins,
      };
      next = {
        ...next,
        xp: next.xp + res.cratesOpened * 35 + (res.bossDefeated ? 160 : 40),
        havocCoins: next.havocCoins + safeCoins,
        materials: {
          ...next.materials,
          iron: next.materials.iron + (res.cratesOpened > 0 ? Math.max(1, Math.floor(res.cratesOpened / 2)) : 0),
          redstone: next.materials.redstone + (res.stageCleared ? 2 : res.cratesOpened >= 3 ? 1 : 0),
          lapis: next.materials.lapis + (res.stageCleared && stage >= 3 ? 1 : 0),
          diamond: next.materials.diamond + (res.bossDefeated ? 2 : 0),
          netherite: next.materials.netherite + earnedNetherite,
        },
        campaignStages: {
          ...next.campaignStages,
          [res.stageKey]: {
            cleared: Boolean(existing?.cleared || res.stageCleared),
            bestAccuracy: Math.max(existing?.bestAccuracy || 0, res.firstTryPct),
            bestScore: Math.max(existing?.bestScore || 0, res.score),
            bossDefeated: Boolean(existing?.bossDefeated || res.bossDefeated),
            rewardClaimed: Boolean(existing?.rewardClaimed),
            updatedAt: Date.now(),
          },
        },
        missionHistory: [historyItem, ...(next.missionHistory || [])].slice(0, 30),
        dailyLogs: {
          ...next.dailyLogs,
          [today]: {
            ...log,
            raidsCompleted: log.raidsCompleted + (res.stageCleared ? 1 : 0),
            phasesDone: {
              ...log.phasesDone,
              vocab: true,
              grammar: stage >= 3 ? true : log.phasesDone.grammar,
              intel: stage >= 4 ? true : log.phasesDone.intel,
            },
          },
        },
      };
      return next;
    });
    if (res.cratesOpened >= 3) {
      setEco((prev) => ({ ...prev, sortiesSinceLastStudy: 0 }));
    }
    if (accountId) {
      const victory = Boolean(res.stageCleared && !res.medevacFailed);
      recordTournamentCombatResult(accountId, stage, {
        victory,
        accuracyPct: res.firstTryPct,
        cratesOpened: res.cratesOpened,
        bossDefeated: res.bossDefeated,
      });
      const pts = Math.min(20, Math.round((res.firstTryPct / 100) * 20));
      const skillScores =
        stage <= 2
          ? { vocab: pts }
          : stage === 3
            ? { grammar: pts }
            : stage === 4
              ? { listening: pts, reading: pts }
              : { vocab: pts, grammar: pts, listening: pts, reading: pts };
      const updatedTournament = recordUnitExamResult(
        accountId,
        sector,
        skillScores,
        tournamentState.examConfig.mixFinalExamInUnitTests
      );
      setTournamentState(updatedTournament);
    }
    let shardBonus = 0;
    let chestTierEarned: WarehouseChestTier | null = null;
    if (!res.medevacFailed && (res.stageCleared || res.bossDefeated)) {
      const tier: WarehouseChestTier = res.bossDefeated ? 'silver_elite' : 'bronze_supply';
      const shards = res.bossDefeated ? 25 : 20;
      const granted = awardMissionShardsAndChest(shards, tier, `沙盒第 ${stage} 关通关`);
      shardBonus = granted.shardsGranted;
      chestTierEarned = granted.chestGranted;
    }
    const chestLabel =
      chestTierEarned === 'silver_elite'
        ? '银色精锐箱 ×1'
        : chestTierEarned === 'bronze_supply'
          ? '常规补给箱 ×1'
          : '';
    showToast(
      res.medevacFailed
        ? `医疗紧急撤离！本局破解 ${res.cratesOpened} 箱 · +${creditedCoins.toLocaleString()} 星盾币`
        : res.bossDefeated
          ? `击杀战区 BOSS！入账 +${creditedCoins.toLocaleString()} 星盾币${earnedNetherite ? ' + 星钛合金 ×1' : ''}${shardBonus > 0 ? ` · 密匙碎片 +${shardBonus}` : ''}${chestLabel ? ` · ${chestLabel}` : ''}，赛季闯关进度已同步！`
          : `安全撤离！破解 ${res.cratesOpened}/${res.totalCrates} 箱 · +${creditedCoins.toLocaleString()} 星盾币${shardBonus > 0 ? ` · 密匙碎片 +${shardBonus}` : ''}${chestLabel ? ` · ${chestLabel}` : ''}`
    );
  };

  const handleWrongWordsCleared = useCallback(
    (wordIds: string[]) => {
      if (!accountId || wordIds.length === 0) return;
      const updated = recordWrongRevengeCleared(accountId, wordIds);
      setTournamentState(updated);
      setState((prev) => {
        const nextVocab = { ...prev.vocabMastery };
        for (const wid of wordIds) {
          const cur = nextVocab[wid];
          if (cur) {
            nextVocab[wid] = {
              ...cur,
              recognitionHits: cur.recognitionHits + 1,
              level: Math.min(5, cur.level + 1),
              lastPracticedAt: Date.now(),
            };
          }
        }
        return {
          ...prev,
          vocabMastery: nextVocab,
          havocCoins: prev.havocCoins + Math.min(250, wordIds.length * 50),
        };
      });
      const { shardsGranted } = awardMissionShardsAndChest(15, null, '暗影悬赏清零');
      SFX.extractSuccess();
      showToast(
        `暗影悬赏校准完成！已清零 ${wordIds.length} 个悬赏目标${
          shardsGranted > 0 ? ` · 密匙碎片 +${shardsGranted}` : ''
        }！`
      );
    },
    [accountId, awardMissionShardsAndChest, showToast]
  );

  const handleCompleteGrammarModule = useCallback(
    (result: GrammarAttemptResult, mod: GrammarModuleSpec) => {
      const today = getTodayKey();
      setState((prev) => {
        const log = prev.dailyLogs[today] || createEmptyDailyLog();
        return {
          ...prev,
          havocCoins: prev.havocCoins + result.coinsAwarded,
          xp: prev.xp + result.xpAwarded,
          dailyLogs: {
            ...prev.dailyLogs,
            [today]: {
              ...log,
              phasesDone: { ...log.phasesDone, grammar: true },
            },
          },
        };
      });
      setEco((prev) => ({ ...prev, sortiesSinceLastStudy: 0 }));

      const { shardsGranted, chestGranted } = awardMissionShardsAndChest(
        result.keyShardsAwarded,
        result.chestAwarded,
        `语法构装 · ${mod.title}`
      );
      let keyBonus = 0;
      if (result.gachaKeysAwarded > 0) {
        keyBonus = awardMissionGachaKey(result.gachaKeysAwarded, `语法构装全通 · ${mod.title}`);
      }
      const chestLabel =
        chestGranted === 'crimson_mythic'
          ? '赤金典藏箱 ×1'
          : chestGranted === 'gold_vault'
            ? '金色秘境箱 ×1'
            : chestGranted === 'silver_elite'
              ? '银色精锐箱 ×1'
              : chestGranted === 'bronze_supply'
                ? '常规补给箱 ×1'
                : '';
      if (result.passed) {
        SFX.extractSuccess();
        showToast(
          result.all20NewlyCompleted
            ? `八上及之前 20 阶语法构装全部通关！+${result.coinsAwarded} 币${keyBonus > 0 ? ` · 星穹密匙 +${keyBonus}` : ''}${chestLabel ? ` · ${chestLabel}` : ''}`
            : `语法构装「${mod.title}」达标 (${result.accuracy}%)！+${result.coinsAwarded} 币${shardsGranted > 0 ? ` · 密匙碎片 +${shardsGranted}` : ''}${keyBonus > 0 ? ` · 星穹密匙 +${keyBonus}` : ''}${chestLabel ? ` · ${chestLabel}` : ''} · 进度 ${result.summary.clearedCount}/${result.summary.totalModules}`
        );
      } else {
        showToast(
          `语法构装「${mod.title}」完成 (${result.accuracy}%) · 再刷一次冲过达标线！`
        );
      }
      triggerTechUnlock('grammar');
      grantNonVocabGems('grammar', { count: 2, silentToast: true });
    },
    [
      awardMissionGachaKey,
      awardMissionShardsAndChest,
      grantNonVocabGems,
      showToast,
      triggerTechUnlock,
    ]
  );

  const handleCompleteUnitFullMission = useCallback(
    (result: UnitMissionGradeResult) => {
      const today = getTodayKey();
      const { record } = result;
      const firstClearCoinBonus = record.passed && result.newlyCleared ? 500 : 0;
      const totalCoinsAwarded = result.coinsAwarded + firstClearCoinBonus;
      setState((prev) => {
        const log = prev.dailyLogs[today] || createEmptyDailyLog();
        return {
          ...prev,
          havocCoins: prev.havocCoins + totalCoinsAwarded,
          xp: prev.xp + result.xpAwarded,
          dailyLogs: {
            ...prev.dailyLogs,
            [today]: {
              ...log,
              raidsCompleted: log.raidsCompleted + 1,
              phasesDone: {
                ...log.phasesDone,
                vocab: true,
                grammar: true,
                intel: true,
                writing: true,
              },
            },
          },
        };
      });
      setEco((prev) => ({ ...prev, sortiesSinceLastStudy: 0 }));

      if (accountId) {
        const sec = record.sectionScores;
        const pct = (earned: number, max: number) =>
          max > 0 ? Math.round((earned / max) * 100) : 0;
        const skillScores: Partial<Record<SkillDimension, number>> = {
          listening: pct(sec.listening.earned, sec.listening.max),
          grammar: pct(sec.grammar.earned, sec.grammar.max),
          cloze: pct(sec.cloze.earned, sec.cloze.max),
          reading: pct(sec.reading.earned, sec.reading.max),
          vocab: pct(sec.syntax.earned, sec.syntax.max),
          writing: pct(sec.writing.earned, sec.writing.max),
        };
        const updatedTournament = recordUnitExamResult(
          accountId,
          record.sectorId,
          skillScores,
          tournamentState.examConfig.mixFinalExamInUnitTests
        );
        setTournamentState(updatedTournament);
      }

      let keyBonus = 0;
      let chestMsg = '';
      if (record.passed && result.newlyCleared) {
        const firstClearKeys = Math.max(2, result.gachaKeysAwarded || 0);
        keyBonus = awardMissionGachaKey(
          firstClearKeys,
          `${record.sectorId} 100 分完整战役首次达标`
        );
        awardMissionShardsAndChest(0, 'gold_vault', `${record.sectorId} 首次达标金箱`);
        chestMsg = ' · 金色秘境箱 ×1';
        if (record.score >= 95) {
          awardMissionShardsAndChest(0, 'crimson_mythic', `${record.sectorId} 95%+ S+ 赤金箱`);
          chestMsg += ' + 赤金典藏箱 ×1';
        }
      } else if (record.passed) {
        const { shardsGranted } = awardMissionShardsAndChest(
          20,
          'bronze_supply',
          `${record.sectorId} 完整战役复刷`
        );
        chestMsg = `${shardsGranted > 0 ? ` · 密匙碎片 +${shardsGranted}` : ''} · 常规补给箱 ×1`;
      }
      if (record.passed) {
        SFX.extractSuccess();
        triggerTechUnlock('unit_exam');
        const gemRes = grantNonVocabGems('unit_exam', {
          isUnitPassJackpot: true,
          sectorId: record.sectorId,
          scorePct: record.score,
          silentToast: true,
        });
        if (!gemRes || gemRes.newlyDecrypted.length === 0) {
          showToast(
            `${record.sectorId} 完整战役达标 (${record.score}/100)！+${totalCoinsAwarded.toLocaleString()} 币 · 天枢冰晶 +1 & 四维宝石各 +2${keyBonus > 0 ? ` · 星穹密匙 +${keyBonus}` : ''}${chestMsg}`
          );
        }
      } else {
        showToast(
          `${record.sectorId} 完整战役结算 (${record.score}/100) · 错题已收录复盘，换新变式卷再冲达标线！`
        );
      }
    },
    [
      accountId,
      awardMissionGachaKey,
      awardMissionShardsAndChest,
      grantNonVocabGems,
      showToast,
      tournamentState.examConfig.mixFinalExamInUnitTests,
      triggerTechUnlock,
    ]
  );

  const handleRecordWrongBounties = useCallback(
    (bounties: Omit<WrongBounty, 'id' | 'createdAt' | 'defeated'>[]) => {
      if (!bounties || bounties.length === 0) return;
      const now = Date.now();
      setState((prev) => {
        const existingPrompts = new Set(prev.wrongBounties.map((b) => b.prompt));
        const additions: WrongBounty[] = [];
        bounties.forEach((b, i) => {
          if (!existingPrompts.has(b.prompt)) {
            existingPrompts.add(b.prompt);
            additions.push({
              ...b,
              id: `wb_um_${now}_${i}`,
              createdAt: now,
              defeated: false,
            });
          }
        });
        if (additions.length === 0) return prev;
        return {
          ...prev,
          wrongBounties: [...additions, ...prev.wrongBounties].slice(0, 120),
        };
      });
    },
    []
  );

  const handleTournamentConfigChange = useCallback(
    (_cfg: ParentExamConfig) => {
      if (accountId) {
        setTournamentState(loadTournamentState(accountId));
      }
    },
    [accountId]
  );

  const handleClaimSkinOrUpgrade = (payload: {
    stageKey?: string;
    skinId?: WeaponSkinId;
    weaponId?: string;
    nextWeaponLevel?: number;
  }) => {
    const skinSpec = payload.skinId ? getSkinSpec(payload.skinId) : null;
    if (payload.skinId && !payload.stageKey) {
      const gate = evaluateSkinUnlockGate(state, payload.skinId);
      if (!gate.canAttempt) {
        showToast(`暂不可领取「${skinSpec?.name || payload.skinId}」：${gate.reason}`);
        return;
      }
    }
    setState((prev) => {
      if (payload.skinId && !payload.stageKey) {
        const gate = evaluateSkinUnlockGate(prev, payload.skinId);
        if (!gate.canAttempt) return prev;
      }
      const unlockedSkins =
        payload.skinId && !prev.unlockedSkins.includes(payload.skinId)
          ? [...prev.unlockedSkins, payload.skinId]
          : prev.unlockedSkins;
      const equippedSkin = payload.skinId ? payload.skinId : prev.equippedSkin;
      const weaponId = payload.weaponId || prev.equippedGear.weapon;
      const prevLv = prev.weaponLevels?.[weaponId] || 1;
      const nextLv = payload.nextWeaponLevel ? Math.max(prevLv, payload.nextWeaponLevel) : prevLv;
      const nextCampaign = { ...prev.campaignStages };
      if (payload.stageKey) {
        const cur = nextCampaign[payload.stageKey] || {
          cleared: true,
          bestAccuracy: 100,
          bestScore: 1000,
          bossDefeated: true,
          rewardClaimed: false,
          updatedAt: Date.now(),
        };
        nextCampaign[payload.stageKey] = {
          ...cur,
          rewardClaimed: true,
          updatedAt: Date.now(),
        };
      }
      return {
        ...prev,
        unlockedSkins,
        equippedSkin,
        weaponLevels: {
          ...(prev.weaponLevels || {}),
          [weaponId]: nextLv,
        },
        campaignStages: nextCampaign,
      };
    });
    if (payload.skinId) {
      const targetSkin = payload.skinId as DeltaSkinId;
      setCosmetics((prev) => ({
        ...prev,
        unlockedSkins: prev.unlockedSkins.includes(targetSkin)
          ? prev.unlockedSkins
          : [...prev.unlockedSkins, targetSkin],
        equippedSkin: targetSkin,
      }));
    }
    const parts: string[] = [];
    if (skinSpec && skinSpec.id !== 'default') {
      parts.push(`3D 皮肤「${skinSpec.name}」(+${skinSpec.damageBonusPct}%伤害/+${skinSpec.armorBonus}护甲)`);
    }
    if (payload.nextWeaponLevel) {
      parts.push(`武器进阶 Lv.${payload.nextWeaponLevel}`);
    }
    showToast(`考核通过！已自动装备并存档：${parts.join(' + ') || '专属奖励'}！`);
  };

  const handleEquipSkin = (skinId: WeaponSkinId) => {
    const spec = getSkinSpec(skinId);
    setState((prev) => {
      if (skinId !== 'default' && !prev.unlockedSkins.includes(skinId)) return prev;
      return { ...prev, equippedSkin: skinId };
    });
    setCosmetics((prev) => ({
      ...prev,
      unlockedSkins: prev.unlockedSkins.includes(skinId)
        ? prev.unlockedSkins
        : [...prev.unlockedSkins, skinId],
      equippedSkin: skinId,
    }));
    showToast(
      `已换装 3D 武器皮肤「${spec.name}」(${
        spec.damageBonusPct > 0
          ? `实战伤害 +${spec.damageBonusPct}% · 护甲 +${spec.armorBonus}`
          : '制式涂装'
      })`
    );
  };

  const handleConsumeGadget = useCallback((id: TacticalGadgetId) => {
    setEco((prev) => {
      const cur = prev.gadgetStock[id] || 0;
      if (cur <= 0) return prev;
      return {
        ...prev,
        gadgetStock: {
          ...prev.gadgetStock,
          [id]: Math.max(0, cur - 1),
        },
      };
    });
  }, []);

  const handleCompleteStudyMission = useCallback(
    (payload: {
      targetGadgetId?: TacticalGadgetId;
      nextSectorPreviewed: SectorId;
      correctCount: number;
      totalCount: number;
    }) => {
      setEco((prev) => {
        const nextPreviewed = prev.previewedSectors.includes(payload.nextSectorPreviewed)
          ? prev.previewedSectors
          : [...prev.previewedSectors, payload.nextSectorPreviewed];
        const nextUnlocked = [...prev.unlockedGadgets];
        const nextStock = { ...prev.gadgetStock };

        if (payload.targetGadgetId) {
          const spec = getGadgetSpec(payload.targetGadgetId);
          if (!nextUnlocked.includes(payload.targetGadgetId)) {
            nextUnlocked.push(payload.targetGadgetId);
          }
          nextStock[payload.targetGadgetId] = Math.min(
            spec.maxCarry,
            (nextStock[payload.targetGadgetId] || 0) + spec.restockPerStudy
          );
        } else {
          for (const gId of ['frag_grenade', 'smoke_grenade'] as TacticalGadgetId[]) {
            const spec = getGadgetSpec(gId);
            if (!nextUnlocked.includes(gId)) nextUnlocked.push(gId);
            nextStock[gId] = Math.min(spec.maxCarry, (nextStock[gId] || 0) + 1);
          }
        }

        return {
          ...prev,
          unlockedGadgets: nextUnlocked,
          gadgetStock: nextStock,
          studyCyclesCompleted: prev.studyCyclesCompleted + 1,
          previewedSectors: nextPreviewed,
          sortiesSinceLastStudy: 0,
        };
      });

      setState((prev) => ({
        ...prev,
        havocCoins: prev.havocCoins + 400,
      }));

      const targetSpec = payload.targetGadgetId ? getGadgetSpec(payload.targetGadgetId) : null;
      const { shardsGranted } = awardMissionShardsAndChest(
        15,
        'bronze_supply',
        '三步战备补给'
      );
      SFX.extractSuccess();
      showToast(
        targetSpec
          ? `三步战备充能完成（${payload.correctCount}/${payload.totalCount}）！燃料已满 · 「${targetSpec.name}」+${targetSpec.restockPerStudy} · +400 币${shardsGranted > 0 ? ` · 密匙碎片 +${shardsGranted}` : ''} · 常规补给箱 ×1！`
          : `三步战备充能完成（${payload.correctCount}/${payload.totalCount}）！燃料已满 · 手雷/烟雾补给 +1 · +400 币${shardsGranted > 0 ? ` · 密匙碎片 +${shardsGranted}` : ''} · 常规补给箱 ×1！`
      );
    },
    [awardMissionShardsAndChest, showToast]
  );

  const handleClaimParentDrop = useCallback(
    (drop: ParentRewardDrop) => {
      if (drop.claimedAt) return;
      const now = Date.now();

      setEco((prev) => {
        const target = prev.parentDrops.find((d) => d.id === drop.id);
        if (!target || target.claimedAt) return prev;
        const nextUnlocked = [...prev.unlockedGadgets];
        const nextStock = { ...prev.gadgetStock };

        if (drop.gadgetPack) {
          for (const [gId, qty] of Object.entries(drop.gadgetPack) as [TacticalGadgetId, number][]) {
            if (!qty || qty <= 0) continue;
            const spec = getGadgetSpec(gId);
            if (!nextUnlocked.includes(gId)) nextUnlocked.push(gId);
            nextStock[gId] = Math.min(spec.maxCarry, (nextStock[gId] || 0) + qty);
          }
        }

        return {
          ...prev,
          unlockedGadgets: nextUnlocked,
          gadgetStock: nextStock,
          parentDrops: prev.parentDrops.map((d) =>
            d.id === drop.id ? { ...d, claimedAt: now } : d
          ),
        };
      });

      setState((prev) => {
        const nextUnlockedSkins =
          drop.skinId && !prev.unlockedSkins.includes(drop.skinId)
            ? [...prev.unlockedSkins, drop.skinId]
            : prev.unlockedSkins;
        const bonusCoins = drop.coinsBonus ? Math.min(Math.max(0, drop.coinsBonus), 5000) : 0;
        return {
          ...prev,
          unlockedSkins: nextUnlockedSkins,
          havocCoins: prev.havocCoins + bonusCoins,
        };
      });

      setCosmetics((prev) => {
        const nextSkins = [...prev.unlockedSkins];
        const nextCharms = [...prev.unlockedCharms];
        const nextSprays = [...prev.unlockedSprays];
        const nextGranted = [...prev.parentGrantedIds];

        const grantSkin = (id: DeltaSkinId) => {
          if (!nextSkins.includes(id)) nextSkins.push(id);
          if (!nextGranted.includes(id)) nextGranted.push(id);
        };

        if (drop.skinId && DELTA_SKINS.some((s) => s.id === drop.skinId)) {
          grantSkin(drop.skinId);
        }
        if (
          drop.title.includes('圣光剑影') ||
          drop.title.includes('圣刃') ||
          drop.title.includes('典藏')
        ) {
          grantSkin(drop.title.includes('绯红') || drop.title.includes('魔刃') ? 'excalibur_demon' : 'excalibur_angel');
        }
        for (const skin of DELTA_SKINS) {
          if (drop.title.includes(skin.name)) grantSkin(skin.id);
        }
        for (const ch of WEAPON_CHARMS) {
          if (ch.id !== 'none' && drop.title.includes(ch.name)) {
            if (!nextCharms.includes(ch.id)) nextCharms.push(ch.id);
            if (!nextGranted.includes(ch.id)) nextGranted.push(ch.id);
          }
        }
        for (const sp of WEAPON_SPRAYS) {
          if (sp.id !== 'none' && drop.title.includes(sp.name)) {
            if (!nextSprays.includes(sp.id)) nextSprays.push(sp.id);
            if (!nextGranted.includes(sp.id)) nextGranted.push(sp.id);
          }
        }

        return {
          ...prev,
          unlockedSkins: nextSkins,
          unlockedCharms: nextCharms,
          unlockedSprays: nextSprays,
          parentGrantedIds: nextGranted,
        };
      });

      SFX.parentAirdrop();
      showToast(`已领取家长专属空投「${drop.title}」！装备与奖励已自动入库！`);
    },
    [showToast]
  );

  const handleClaimDailyFullReward = useCallback(() => {
    const today = getTodayKey();
    if (regionProfile.dailyFullRewardClaimedDate === today) {
      showToast('今日 6 项行动满勤空投已领取，明天继续冲榜！');
      return;
    }

    setRegionProfile((prev) => {
      if (prev.dailyFullRewardClaimedDate === today) return prev;
      return { ...prev, dailyFullRewardClaimedDate: today };
    });

    setState((prev) => ({
      ...prev,
      havocCoins: prev.havocCoins + 1500,
    }));

    setEco((prev) => {
      const nextUnlocked = Array.from(
        new Set<TacticalGadgetId>([...prev.unlockedGadgets, 'frag_grenade', 'smoke_grenade'])
      );
      const nextStock = { ...prev.gadgetStock };
      for (const gId of nextUnlocked) {
        const spec = getGadgetSpec(gId);
        nextStock[gId] = Math.min(spec.maxCarry, (nextStock[gId] || 0) + 1);
      }
      return {
        ...prev,
        unlockedGadgets: nextUnlocked,
        gadgetStock: nextStock,
        sortiesSinceLastStudy: 0,
      };
    });

    const keyBonus = awardMissionGachaKey(1, '今日 6 项行动满勤');
    awardMissionShardsAndChest(0, 'silver_elite', '今日 6 项行动满勤银箱');
    SFX.parentAirdrop();
    showToast(
      `今日 6 项行动满勤达成！空投 +1,500 星盾币 + 银色精锐箱 ×1${
        keyBonus > 0 ? ` · 星穹密匙 +${keyBonus}` : ''
      }！`
    );
  }, [
    regionProfile.dailyFullRewardClaimedDate,
    awardMissionGachaKey,
    awardMissionShardsAndChest,
    showToast,
  ]);

  const handleRecordSortie = useCallback(() => {
    setEco((prev) => ({
      ...prev,
      sortiesSinceLastStudy: prev.sortiesSinceLastStudy + 1,
    }));
  }, []);

  const handleRecordRangeScore = (payload: {
    score: number;
    sector: SectorId;
    accuracyPct: number;
    mode: string;
    kills: number;
    coins: number;
  }) => {
    const today = getTodayKey();
    const prevTier = computeRangePowerTier(state.rangeBestScore || 0);
    const nextBest = Math.max(state.rangeBestScore || 0, payload.score);
    const nextTier = computeRangePowerTier(nextBest);

    setState((prev) => {
      const historyItem = {
        id: `mh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        date: today,
        sector: payload.sector,
        mode: payload.mode,
        score: payload.score,
        accuracy: payload.accuracyPct,
        kills: payload.kills,
        coins: payload.coins,
      };
      return {
        ...prev,
        rangeBestScore: Math.max(prev.rangeBestScore || 0, payload.score),
        missionHistory: [historyItem, ...(prev.missionHistory || [])].slice(0, 30),
      };
    });

    if (nextTier.level > prevTier.level) {
      showToast(
        `靶场技能校准升级 → ${nextTier.label}！全武器实战伤害 +${nextTier.damageBonusPct}% · 护甲 +${nextTier.armorBonus}！`
      );
    }
  };

  const handleImportState = (jsonStr: string) => {
    try {
      const parsed = JSON.parse(jsonStr) as PlayerState;
      if (!parsed || typeof parsed.havocCoins !== 'number') return false;
      setState(parsed);
      return true;
    } catch {
      return false;
    }
  };

  const mpFreeReview = isWeChatMpFreeReviewMode();

  if (edition === 'global' && !mpFreeReview) {
    return (
      <Suspense
        fallback={
          <TacticalSkeletonLoader
            variant="page"
            label="Apex Nova Academy · Global Edition"
            sublabel="Preparing international study workspace..."
          />
        }
      >
        <GlobalEditionHub
          accountId={accountId || 'global_explorer'}
          initialGrade={curriculum.currentGrade}
          onSwitchToDomestic={() => handleSwitchEdition('domestic')}
        />
      </Suspense>
    );
  }

  if (!accountId) {
    return (
      <LoginGate
        onLogin={handleLogin}
        onGuestTrial={handleGuestTrial}
        initialUniverse={universe}
        onSwitchToGlobal={mpFreeReview ? undefined : () => handleSwitchEdition('global')}
      />
    );
  }

  if (universe === 'starlight') {
    return (
      <>
        <Suspense
          fallback={
            <TacticalSkeletonLoader
              variant="starlight"
              label="星穹手账 · 梦想咖啡馆"
              sublabel="正在点亮 3D 场景与穿搭衣橱..."
            />
          }
        >
          <StarlightAtelierApp
            accountId={accountId}
            state={state}
            eco={eco}
            curriculum={curriculum}
            regionProfile={regionProfile}
            matchedRegion={matchedRegion}
            tournamentState={tournamentState}
            tournamentEvals={tournamentEvals}
            pendingWrongWords={pendingWrongWords}
            onUpdateState={(patch) => setState((prev) => ({ ...prev, ...patch }))}
            onUpdateEco={setEco}
            onUpdateCurriculum={setCurriculum}
            onUpdateRegionProfile={setRegionProfile}
            onRecordAnswer={handleRecordAnswer}
            onWrongWordsCleared={handleWrongWordsCleared}
            onTournamentStateChange={setTournamentState}
            onTournamentConfigChange={handleTournamentConfigChange}
            onClaimDailyFullReward={handleClaimDailyFullReward}
            onSubscriptionChange={setSubscriptionState}
            onImportState={handleImportState}
            onResetProgress={() => {
              const fresh =
                accountId === 'test'
                  ? createDemoTestState()
                  : createInitialPlayerState(accountId.toUpperCase());
              setState(fresh);
              setEco((prev) => ({
                ...DEFAULT_ECOSYSTEM_SAVE,
                parentDrops: prev.parentDrops,
              }));
              setCosmetics({ ...DEFAULT_COSMETICS_SAVE });
              showToast('已重置当前账号的游戏与学习存档');
            }}
            onSwitchUniverse={() => handleSwitchUniverse('tactical')}
          />
        </Suspense>
        {ttsFallbackNotice && (
          <div id="tts-fallback-toast" className="tts-fallback-toast" role="status" aria-live="polite">
            {ttsFallbackNotice}
          </div>
        )}
      </>
    );
  }

  return (
    <div className="app-shell">
      <TopHud
        state={state}
        activeTab={activeTab}
        onSelectTab={(t) => {
          if (activeTab === 'parent' && t !== 'parent' && accountId) {
            setTournamentState(loadTournamentState(accountId));
            setSubscriptionState(loadSubscriptionState(accountId));
          }
          setActiveTab(t);
          window.scrollTo(0, 0);
        }}
        onToggleSound={() => setState((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))}
        onLogout={handleLogout}
        isSessionActive={isSessionActive}
        dailyDimCount={dailyPlanSummary.completedCount}
        dailyDimsDone={dailyDimsDone}
        onOpenDailyPlan={() => {
          setActiveTab('vocab');
          setDailyPlanOpenKey((k) => k + 1);
        }}
        onOpenWarehouse={() => setWarehouseOpen(true)}
        warehousePendingCount={warehousePendingCount}
        onOpenGacha={() => {
          setActiveTab('vocab');
          setGachaOpenTrigger((k) => k + 1);
        }}
        gachaKeysCount={gachaState.keys}
        gemCount={gemSummary?.totalCount ?? 0}
        onOpenGemVault={() => setShowGemVault(true)}
        onSwitchToStarlight={() => handleSwitchUniverse('starlight')}
        onSwitchToGlobal={mpFreeReview ? undefined : () => handleSwitchEdition('global')}
      />

      {/* Psychology Council 20-Min Non-Blocking Inter-Round Eye-Care Cooldown Card (STRICTLY hidden during combat/quiz!) */}
      {eyeCareVisible && !inActiveCombat && activeTab !== 'parent' && (
        <div id="eyecare-cooldown-card" className="eyecare-cooldown-card" role="status">
          <div className="eyecare-ring" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-mono)', fontWeight: 800, color: '#2dd4bf', fontSize: 14 }}>
            {eyeCareCounting ? `${eyeCareSecondsLeft}s` : '20s'}
          </div>
          <div style={{ flex: 1, minWidth: 160 }}>
            <div style={{ fontSize: 13.5, fontWeight: 800, color: '#5eead4' }}>
              光学瞄具散热 · 20-20-20 护眼补给
            </div>
            <div style={{ fontSize: 11.5, color: '#cbd5e1', marginTop: 2, lineHeight: 1.4 }}>
              已专注 {subscriptionState.eyeCareMinutesLimit || 20} 分钟，向远处眺望 20 秒保护视力，完成自动补给 +300 星盾币！
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              id="btn-eyecare-start"
              type="button"
              className="btn btn-emerald btn-sm"
              disabled={eyeCareCounting}
              onClick={handleStartEyeCareCountdown}
            >
              {eyeCareCounting ? `远眺散热中 ${eyeCareSecondsLeft}s` : '远眺 20s 领+300币'}
            </button>
            <button
              id="btn-eyecare-dismiss"
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleDismissEyeCare}
            >
              稍后
            </button>
          </div>
        </div>
      )}

      {ttsFallbackNotice && (
        <div id="tts-fallback-toast" className="tts-fallback-toast" role="status" aria-live="polite">
          {ttsFallbackNotice}
        </div>
      )}

      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: 22,
            right: 22,
            zIndex: 100,
            background: '#17212b',
            border: '1px solid var(--accent-amber)',
            color: '#fff',
            padding: '11px 16px',
            borderRadius: 10,
            boxShadow: '0 10px 28px rgba(0,0,0,0.6)',
            fontWeight: 600,
            fontSize: 13.5,
            maxWidth: 380,
          }}
        >
          {toast}
        </div>
      )}

      <main className="main-content">
        {activeTab === 'vocab' && (
          <Suspense
            fallback={
              <TacticalSkeletonLoader
                variant="stage3d"
                label={isWeChatMpLearningMode() ? '星能词阵装载中' : '3D 靶场终端装载中'}
                sublabel="正在校准全景实景、装备槽位与单元进度..."
              />
            }
          >
            <WordBreakthrough
              accountId={accountId}
              state={state}
              eco={eco}
              fuelStatus={fuelStatus}
              curriculum={curriculum}
              regionProfile={regionProfile}
              matchedRegion={matchedRegion}
              cosmetics={cosmetics}
              envPrefs={envPrefs}
              tournamentEvals={tournamentEvals}
              pendingWrongWords={pendingWrongWords}
              combatDifficulty={tournamentState.examConfig.combatDifficulty}
              gachaState={gachaState}
              onUpdateGachaState={(next, bonusCoins) => {
                setGachaState(next);
                if (bonusCoins && bonusCoins > 0) {
                  setState((prev) => ({ ...prev, havocCoins: prev.havocCoins + bonusCoins }));
                }
              }}
              openDailyPlanTrigger={dailyPlanOpenKey}
              openGachaTrigger={gachaOpenTrigger}
              onOpenWarehouse={() => setWarehouseOpen(true)}
              warehousePendingCount={warehousePendingCount}
              initialSector={activeSector}
              onSelectSector={(sec) => setActiveSector(sec)}
              onUpdateCurriculum={setCurriculum}
              onUpdateRegionProfile={setRegionProfile}
              onUpdateCosmetics={setCosmetics}
              onUpdateEnvPrefs={setEnvPrefs}
              onWrongWordsCleared={handleWrongWordsCleared}
              onCombatActiveChange={setInActiveCombat}
              onConsumeGadget={handleConsumeGadget}
              onCompleteStudyMission={handleCompleteStudyMission}
              onClaimParentDrop={handleClaimParentDrop}
              onClaimDailyFullReward={handleClaimDailyFullReward}
              onRecordSortie={handleRecordSortie}
              onNavigateTab={(tab) => handleNavigate(tab)}
              onBuyOrEquipWeapon={handleCraftOrEquipGear}
              onRecordAnswer={handleRecordAnswer}
              onCompleteSquad={handleCompleteWordSquad}
              onCompleteCampaignRun={handleCompleteCampaignRun}
              onClaimSkinOrUpgrade={handleClaimSkinOrUpgrade}
              onEquipSkin={handleEquipSkin}
              onRecordRangeScore={handleRecordRangeScore}
              onJumpToNextStage={(sec) => handleOpenSpecialOps('radio', sec)}
              onOpenUnitFullMission={(sec) => setUnitMissionModalSector(sec)}
              onTechSkillCompleted={triggerTechUnlock}
              onNonVocabGemEarned={(source) => grantNonVocabGems(source, { count: 2 })}
              onNavigateStudyTab={(studyTab) => {
                if (studyTab === 'grammar') {
                  handleNavigate('grammar');
                } else if (studyTab === 'writing') {
                  handleNavigate('writing');
                } else if (studyTab === 'listening') {
                  handleOpenSpecialOps('ls_hub', activeSector);
                } else if (studyTab === 'haidian') {
                  handleNavigate('raid');
                } else {
                  handleNavigate('ops');
                }
              }}
            />
          </Suspense>
        )}

        <Suspense
          fallback={
            <TacticalSkeletonLoader
              variant="page"
              label="战术模块装载中"
              sublabel="正在同步个人档案与动态变式题库..."
            />
          }
        >
        {activeTab === 'grammar' && (
          <GrammarEngineLab
            accountId={accountId}
            studyMode={regionProfile.studyMode}
            passThresholdPct={tournamentState.examConfig.passScoreThreshold}
            variant="tactical"
            speechRate={state.speechRate}
            onCompleteModule={handleCompleteGrammarModule}
            onRecordAnswer={handleRecordAnswer}
            onBack={() => {
              setActiveTab('vocab');
              window.scrollTo(0, 0);
            }}
          />
        )}

        {activeTab === 'ops' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="panel" style={{ padding: '10px 14px', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: 12.5, color: 'var(--text-muted)', marginRight: 4 }}>实战模块：</span>
              <button
                id="ops-switch-haidian"
                type="button"
                className={`btn btn-sm ${opsSubView === 'haidian' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setOpsSubView('haidian')}
              >
                前线特勤：声呐截听 / 芯片修复 / 物资派单 / 机密解译
              </button>
              <button
                id="ops-switch-grammar"
                type="button"
                className={`btn btn-sm ${opsSubView === 'grammar' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setOpsSubView('grammar')}
              >
                战术构装 / 信号排雷 / 密钥档案
              </button>
            </div>
            {opsSubView === 'haidian' ? (
              <HaidianOpsLab
                key={`${opsLaunchKey}-${activeSector}`}
                state={state}
                initialMode={opsInitialMode}
                initialSector={activeSector}
                accountId={accountId}
                speakingEnabled={tournamentState.examConfig.includeSpeakingOptional || true}
                passThresholdPct={tournamentState.examConfig.passScoreThreshold}
                onAwardKeys={(amount, sourceLabel) => {
                  const granted = awardMissionGachaKey(amount, sourceLabel);
                  const isComp = sourceLabel.includes('综合');
                  if (isComp) {
                    awardMissionShardsAndChest(0, 'silver_elite', `${sourceLabel}银箱`);
                  }
                  if (granted > 0 || isComp) {
                    showToast(
                      `${sourceLabel}！${granted > 0 ? `星穹密匙 +${granted}` : ''}${isComp ? ' · 银色精锐箱 ×1' : ''}`
                    );
                  }
                }}
                onOpenParent={() => setActiveTab('parent')}
                onRecordAnswer={(payload) => {
                  let safeBonus = payload.coinsBonus;
                  if (safeBonus && safeBonus >= 700) {
                    const now = Date.now();
                    const windowMs = safeBonus >= 1500 ? 15_000 : 20_000;
                    const maxHits = safeBonus >= 1500 ? 1 : safeBonus >= 1000 ? 2 : 4;
                    const key = `${payload.dimension}:${safeBonus}`;
                    const recent = (opsBonusHistoryRef.current[key] || []).filter(
                      (t) => now - t < windowMs
                    );
                    if (recent.length >= maxHits) {
                      safeBonus = 0;
                    } else {
                      opsBonusHistoryRef.current[key] = [...recent, now];
                    }
                  }
                  handleRecordAnswer({ ...payload, coinsBonus: safeBonus });
                }}
              />
            ) : (
              <VocabArmory
                state={state}
                initialMode="browse"
                initialSector={activeSector}
                onRecordAnswer={handleRecordAnswer}
              />
            )}
          </div>
        )}

        {activeTab === 'raid' && (
          <RaidMission
            key={activeSector}
            state={state}
            initialSector={activeSector}
            accountId={accountId}
            passThresholdPct={tournamentState.examConfig.passScoreThreshold}
            onOpenUnitFullMission={(sec) => setUnitMissionModalSector(sec)}
            onCompleteRaid={handleCompleteRaid}
            onRecordAnswer={handleRecordAnswer}
            onJumpToWriting={(sec) => handleNavigate('writing', sec)}
          />
        )}

        {activeTab === 'writing' && (
          <WritingStudio
            key={activeSector}
            accountId={accountId}
            state={state}
            initialSector={activeSector}
            onSaveEssay={handleSaveEssay}
            onWritingCertified90={(score) => {
              grantNonVocabGems('writing', { count: 2, scorePct: score, silentToast: true });
              setGemVaultTick((t) => t + 1);
              showToast(`英语写作 90+ 原创认证达成（${score} 分）！精工宝石 +2 已入库`);
            }}
          />
        )}

        {activeTab === 'math' && (
          <MathPreview
            accountId={accountId}
            onEarnMathReward={(coins) => {
              const safeCoins = Math.min(Math.max(0, coins), 300);
              if (safeCoins > 0) {
                setState((prev) => ({ ...prev, havocCoins: prev.havocCoins + safeCoins }));
              }
            }}
            onSubjectCertified90={(subject, score) => {
              const res = awardSubjectGem(accountId, subject, score);
              setGemVaultTick((t) => t + 1);
              SFX.gemDrop();
              const subjectLabel =
                subject === 'math'
                  ? '数学'
                  : subject === 'physics'
                    ? '物理'
                    : subject === 'chinese'
                      ? '语文'
                      : '历史';
              showToast(
                `${subjectLabel} 90+ 认证达成（${score} 分）！+${res.totalAdded} 枚精工宝石已入库`
              );
            }}
          />
        )}

        {activeTab === 'bounty' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="panel" style={{ padding: '10px 14px', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                type="button"
                className={`btn btn-sm ${bountySubView === 'bounty' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setBountySubView('bounty')}
              >
                暗影悬赏 & 排位晋级
              </button>
              <button
                type="button"
                className={`btn btn-sm ${bountySubView === 'plan' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setBountySubView('plan')}
              >
                30 天赛季路线
              </button>
              <button
                type="button"
                className={`btn btn-sm ${bountySubView === 'math' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setBountySubView('math')}
              >
                数理文史 · 全科闯关
              </button>
              <button
                type="button"
                className={`btn btn-sm ${bountySubView === 'base' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setBountySubView('base')}
              >
                战利品 & 奖励基地
              </button>
            </div>

            {bountySubView === 'bounty' && (
              <BountyBoard
                state={state}
                onDefeatBounty={handleDefeatBounty}
                onFinishPromoExam={handleFinishPromoExam}
              />
            )}
            {bountySubView === 'plan' && (
              <OpsHub
                state={state}
                onDeploySector={handleDeploySector}
                onNavigate={handleNavigate}
                onOpenSpecialOps={handleOpenSpecialOps}
              />
            )}
            {bountySubView === 'math' && (
              <MathPreview
                accountId={accountId}
                onEarnMathReward={(coins) => {
                  const safeCoins = Math.min(Math.max(0, coins), 300);
                  if (safeCoins > 0) {
                    setState((prev) => ({ ...prev, havocCoins: prev.havocCoins + safeCoins }));
                  }
                }}
                onSubjectCertified90={(subject, score) => {
                  const res = awardSubjectGem(accountId, subject, score);
                  setGemVaultTick((t) => t + 1);
                  SFX.gemDrop();
                  const subjectLabel =
                    subject === 'math'
                      ? '数学'
                      : subject === 'physics'
                        ? '物理'
                        : subject === 'chinese'
                          ? '语文'
                          : '历史';
                  showToast(
                    `${subjectLabel} 90+ 认证达成（${score} 分）！+${res.totalAdded} 枚精工宝石已入库`
                  );
                }}
              />
            )}
            {bountySubView === 'base' && (
              <VoxelBase
                state={state}
                onBuildOrUpgrade={handleBuildOrUpgrade}
                onCraftOrEquipGear={handleCraftOrEquipGear}
              />
            )}
          </div>
        )}

        {activeTab === 'parent' && (
          <ParentDashboard
            accountId={accountId}
            state={state}
            eco={eco}
            onUpdateEco={setEco}
            curriculum={curriculum}
            onUpdateCurriculum={setCurriculum}
            regionProfile={regionProfile}
            onRegionProfileChange={setRegionProfile}
            onSubscriptionChange={setSubscriptionState}
            onTournamentConfigChange={handleTournamentConfigChange}
            onUpdateSettings={(patch) => setState((prev) => ({ ...prev, ...patch }))}
            onImportState={handleImportState}
            onResetProgress={() => {
              const fresh =
                accountId === 'test'
                  ? createDemoTestState()
                  : createInitialPlayerState(accountId.toUpperCase());
              setState(fresh);
              setEco((prev) => ({
                ...DEFAULT_ECOSYSTEM_SAVE,
                parentDrops: prev.parentDrops,
              }));
              setCosmetics({ ...DEFAULT_COSMETICS_SAVE });
              showToast('已重置当前账号的游戏与学习存档');
            }}
          />
        )}
        </Suspense>

        {(unitMissionModalSector || warehouseOpen || showGemVault) && (
          <Suspense
            fallback={
              <TacticalSkeletonLoader
                variant="modal"
                label={
                  showGemVault
                    ? '精工宝石库装载中'
                    : unitMissionModalSector
                      ? '六幕总攻终端装载中'
                      : '战备仓库装载中'
                }
                sublabel="正在加载任务清单与个人物资..."
              />
            }
          >
            {unitMissionModalSector && (
              <UnitFullMissionModal
                open={Boolean(unitMissionModalSector)}
                accountId={accountId}
                initialSectorId={unitMissionModalSector}
                passThresholdPct={tournamentState.examConfig.passScoreThreshold}
                timeLimitMinutes={loadUnitMissionTimeLimitMin(accountId)}
                speechRate={state.speechRate}
                onClose={() => setUnitMissionModalSector(null)}
                onCompleteMission={handleCompleteUnitFullMission}
                onRecordWrongBounties={handleRecordWrongBounties}
              />
            )}

            {warehouseOpen && (
              <TacticalWarehouseModal
                open={warehouseOpen}
                accountId={accountId}
                coins={state.havocCoins}
                mpLearningMode={isWeChatMpLearningMode()}
                onClose={() => setWarehouseOpen(false)}
                onSpendCoins={(amount) => {
                  if (amount <= 0) return;
                  setState((prev) => ({
                    ...prev,
                    havocCoins: Math.max(0, prev.havocCoins - amount),
                  }));
                }}
                onEarnCoins={(amount) => {
                  if (amount <= 0) return;
                  setState((prev) => ({
                    ...prev,
                    havocCoins: prev.havocCoins + amount,
                  }));
                }}
                onOpenGacha={() => {
                  setWarehouseOpen(false);
                  setActiveTab('vocab');
                  setGachaOpenTrigger((k) => k + 1);
                }}
                onWarehouseChanged={() => {
                  setWarehouseBadgeTick((t) => t + 1);
                  if (accountId) {
                    setGachaState(loadGachaState(accountId));
                  }
                }}
              />
            )}

            {showGemVault && (
              <GemVaultModal
                open={showGemVault}
                accountId={accountId}
                gemTick={gemVaultTick}
                onClose={() => setShowGemVault(false)}
                onRedeemItem={handleRedeemGemItem}
                onSynthesizeCore={handleSynthesizeCore}
                onWorldAssetUnlocked={(kind, assetId) => {
                  setEnvPrefs((prev) => ({
                    ...prev,
                    ...(kind === 'map'
                      ? { mapId: assetId as DeltaMapId }
                      : kind === 'weather'
                        ? { weatherId: assetId as DeltaWeatherId }
                        : { vehicleId: assetId as DeltaVehicleId }),
                  }));
                  setGemVaultTick((t) => t + 1);
                }}
                onNavigateNonVocab={(route) => {
                  setShowGemVault(false);
                  if (route === 'grammar') {
                    handleNavigate('grammar');
                  } else if (route === 'listening') {
                    handleOpenSpecialOps('ls_hub', activeSector);
                  } else if (route === 'reading') {
                    handleNavigate('raid');
                  } else if (route === 'writing') {
                    handleNavigate('writing');
                  } else {
                    setUnitMissionModalSector(activeSector);
                  }
                }}
              />
            )}
          </Suspense>
        )}
      </main>
    </div>
  );
}

export default App;
