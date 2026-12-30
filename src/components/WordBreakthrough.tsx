import {
  Fragment,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CalendarClock,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  Compass,
  Crosshair,
  Eye,
  Flame,
  Focus,
  Gem,
  Gift,
  GraduationCap,
  Headphones,
  History,
  ListChecks,
  Lock,
  Maximize2,
  Minimize2,
  Package,
  Palette,
  Plane,
  Radar,
  Rocket,
  RotateCcw,
  Shield,
  Shuffle,
  Skull,
  SlidersHorizontal,
  Sparkles,
  Square,
  Swords,
  Timer,
  Trophy,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import {
  WEAPON_SKINS,
  computeTotalCombatPower,
  getSkinSpec,
} from '../data/rangePowerUtils';
import {
  buildSpellingChoiceOptions,
  getUnitStages,
  type CampaignStageDef,
  type UnifiedTacticalTask,
} from '../data/campaignMeta';
import {
  DELTA_MAPS,
  DELTA_VEHICLES,
  DELTA_WEATHERS,
  getDeltaMapSpec,
  getDeltaVehicleSpec,
  getDeltaWeatherSpec,
  type BattlefieldEnvPrefs,
  type WorldUnlockCertKey,
} from '../data/battlefieldMaps';
import {
  DELTA_MISSION_MODES,
  DELTA_SKINS,
  RARITY_META as COSMETIC_RARITY_META,
  WEAPON_CHARMS,
  WEAPON_SPRAYS,
  evaluateCosmeticUnlock,
  getDeltaSkinSpec,
  getWeaponCharmSpec,
  getWeaponSpraySpec,
  type CosmeticsSaveData,
  type DeltaSkinId,
  type WeaponCharmId,
  type WeaponSprayId,
} from '../data/deltaCosmetics';
import {
  canAccessTournamentStage,
  loadTournamentState,
  type CombatDifficultyId,
  type PendingWrongWordItem,
  type TournamentPhaseEvaluation,
  type TournamentPhaseSpec,
} from '../data/examTournamentEngine';
import {
  computeSafeCampaignCoins,
  evaluateGearUnlock,
  evaluateSkinUnlockGate,
  RARITY_META,
  TACTICAL_WEAPONS,
  WEAPON_CATEGORIES,
  type TacticalWeaponSpec,
  type WeaponCategory,
} from '../data/gameCatalog';
import {
  getActiveVocabForCurriculum,
  getCurriculumUnitLabel,
  getGradeLabel,
  type CurriculumSettings,
} from '../data/k12Curriculum';
import {
  computeDailyFullPlan,
  type MatchedRegionCurriculum,
  type StudentRegionStudyProfile,
} from '../data/regionCurriculumMap';
import { SECTOR_MAP, SECTORS } from '../data/sectors';
import {
  STAGE_WAR_MACHINE_THEMES,
  TACTICAL_GADGETS,
  evaluateParentDropProgress,
  type CombatFuelStatus,
  type ParentRewardDrop,
  type TacticalEcosystemSave,
  type TacticalGadgetId,
} from '../data/tacticalEcosystem';
import {
  GACHA_RARITY_META,
  getGachaCardById,
  type TacticalGachaState,
} from '../data/tacticalGachaCards';
import {
  getGemSummary,
  getNextLockedSecretGem,
  spendGemsForWorldAsset,
} from '../data/gemRewardEngine';
import {
  getTechUnlockSummary,
  getUnitCampaignFunnelState,
  recordTechLearningUnlock,
  type TacticalTechSkillKey,
  type TechUnlockSummaryItem,
} from '../data/tacticalTechUnlockEngine';
import { getUnitMissionDraftStatus } from '../data/unitMissionConfig';
import { VOCAB_LIST } from '../data/vocab';
import type { GradeBand } from '../engine/parametricGrammarEngine';
import type {
  GameMode3D,
  Range3DMode,
  RangeShotEvent,
} from '../game3d/TacticalRange3D';

function resolveGradeBand(grade?: string | number): GradeBand {
  if (typeof grade === 'number' && Number.isFinite(grade)) {
    if (grade <= 6) return 'primary';
    if (grade >= 10) return 'senior';
    return 'junior';
  }
  const raw = String(grade ?? '').trim().toLowerCase();
  if (!raw) return 'junior';
  if (raw === 'primary' || /小学|一年级|二年级|三年级|四年级|五年级|六年级|k[1-6]/.test(raw)) {
    return 'primary';
  }
  if (raw === 'senior' || /高中|高一|高二|高三|k1[0-2]/.test(raw)) {
    return 'senior';
  }
  if (raw === 'junior' || /初中|初一|初二|初三|七年级|八年级|九年级|七上|七下|八上|八下|九上|九下/.test(raw)) {
    return 'junior';
  }
  const numMatch = raw.match(/(\d{1,2})/);
  if (numMatch) {
    const n = Number(numMatch[1]);
    if (n >= 1 && n <= 6) return 'primary';
    if (n >= 10 && n <= 12) return 'senior';
    return 'junior';
  }
  return 'junior';
}
import type { RoamArenaResult } from '../game3d/TacticalRoamArena3D';
import type {
  NavTab,
  PlayerState,
  SectorId,
  SkillDimension,
  StageIndex,
  VocabModality,
  VocabWord,
  WeaponSkinId,
  WrongBounty,
} from '../types/game';
import {
  loadMasteryCertRecord,
  unlockWorldAssetInRecord,
  type MasteryCertificationRecord,
} from '../utils/antiCheatMasteryEngine';
import {
  PRODUCTIVE_VOCAB_MODALITIES,
  VOCAB_MODALITY_LABELS,
  buildCleanContextBlank,
  buildIsomorphicVocabRetest,
  buildTransferVocabQuestion,
  pickSmartVocabDistractors,
  recordConceptTransferPass,
  recordDynamicMutationServed,
  selectNextVocabModality,
  shuffleOptionsBalanced,
  type TransferVocabQuestion,
} from '../utils/antiMemorizeEngine';
import {
  getConceptMasteryLevel,
  recordTrueMasteryEvidence,
} from '../utils/deepMasteryEngine';
import {
  isInFullscreen,
  subscribeFullscreenChange,
  toggleFullscreen,
} from '../utils/fullscreenHelper';
import {
  LOADOUT_SLOT_META,
  LOADOUT_SLOT_ORDER,
  claimAllDimAceKey,
  getDailySynergyStatus,
  getLoadoutCombatBonuses,
  loadTacticalLoadout,
  type LoadoutSlotId,
} from '../data/tacticalLoadoutEngine';
import {
  getMpSafeBlasterInfo,
  isWeChatMpLearningMode,
  sanitizeTacticalCopyForMp,
} from '../utils/mpCompliance';
import { SFX, speakEnglish, speakWordEnZh, stopSpeech } from '../utils/sound';
import { getTodayKey } from '../utils/storage';
import { splitSyllables } from '../utils/syllables';
import type { AmmoReloadResult } from './AmmoReloadModal';
import { TacticalSkeletonLoader } from './TacticalSkeletonLoader';
import {
  IconBolt,
  IconBow,
  IconCardDeck,
  IconCheck,
  IconCrate,
  IconCrosshair,
  IconDiamond,
  IconFlame,
  IconGlobe,
  IconKey,
  IconLock,
  IconOrbCore,
  IconRifle,
  IconShield,
  IconShotgun,
  IconSmg,
  IconSniper,
  IconStarlight,
} from './UiIcons';

const UI_EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]|\uFE0F/gu;
function stripUiEmoji(raw: string): string {
  return raw.replace(UI_EMOJI_RE, '').replace(/\s+/g, ' ').trim();
}

function renderArmoryCategoryIcon(category: WeaponCategory, mpLearning: boolean) {
  if (mpLearning) {
    switch (category) {
      case '突击步枪':
        return <IconDiamond size={12} />;
      case '冲锋枪':
        return <IconBolt size={12} />;
      case '霰弹枪':
        return <IconStarlight size={12} />;
      case '轻机枪':
        return <IconOrbCore size={12} />;
      case '精准射手':
        return <IconCrosshair size={12} />;
      case '狙击步枪':
        return <IconSniper size={12} />;
      case '手枪副武':
        return <IconShield size={12} />;
      case '实验特战':
        return <IconBow size={12} />;
    }
  }
  switch (category) {
    case '突击步枪':
      return <IconRifle size={12} />;
    case '冲锋枪':
      return <IconSmg size={12} />;
    case '霰弹枪':
      return <IconShotgun size={12} />;
    case '轻机枪':
      return <IconFlame size={12} />;
    case '精准射手':
      return <IconCrosshair size={12} />;
    case '狙击步枪':
      return <IconSniper size={12} />;
    case '手枪副武':
      return <IconShield size={12} />;
    case '实验特战':
      return <IconBow size={12} />;
  }
}

const MP_SAFE_CATEGORY_MAP: Record<WeaponCategory, { label: string }> = {
  突击步枪: { label: '棱镜脉冲' },
  冲锋枪: { label: '声波谐振' },
  霰弹枪: { label: '散射光束' },
  轻机枪: { label: '持续星能' },
  精准射手: { label: '逻辑聚焦' },
  狙击步枪: { label: '光学晶镜' },
  手枪副武: { label: '便携脉冲' },
  实验特战: { label: '星域星仪' },
};

const MP_SAFE_MODE_MAP: Record<
  PlayMode3D,
  { label: string; shortLabel: string; ctaLabel: string; hint: string }
> = {
  roam: {
    label: '星能自由探索',
    shortLabel: '星能探索',
    ctaLabel: '进入星能探索',
    hint: '3D 开放星域探索 · 解码能量补给箱 · 净化领主通关',
  },
  range: {
    label: '星能词阵台',
    shortLabel: '星能词阵',
    ctaLabel: '进星能词阵台',
    hint: '3D 星能词阵精准共振 · 听辨/拼写/语境四段式记忆强化',
  },
  siege: {
    label: '全域星盾防线',
    shortLabel: '星盾防线',
    ctaLabel: '启动星盾防线',
    hint: '拦截星域干扰无人机 · 连续共振守护基地护盾',
  },
  tower: {
    label: '星辉能量突破',
    shortLabel: '星辉突破',
    ctaLabel: '启动星辉突破',
    hint: '蓄能激发全息星弧 · 快速突破星域能量矩阵',
  },
  extraction: {
    label: '星库秘境寻宝',
    shortLabel: '星库寻宝',
    ctaLabel: '进入星库寻宝',
    hint: '层层破译星库光门 · 收集珍藏星辉徽章安全撤离',
  },
};

const MP_SAFE_GADGET_CHIP: Record<TacticalGadgetId, string> = {
  frag_grenade: '脉冲波',
  smoke_grenade: '星雾盾',
  recon_arrow: '声呐波',
  combat_stim: '充能针',
  emp_c4: '干扰核',
};

function formatUnlockCheckForMp(text: string): string {
  if (!text) return text;
  let result = text;
  for (const w of TACTICAL_WEAPONS) {
    const safeName = getMpSafeBlasterInfo(w.id).name;
    const baseName = w.name.split(' ')[0];
    if (w.code && result.includes(w.code)) {
      result = result.replaceAll(w.code, safeName);
    }
    if (baseName && baseName.length >= 3 && result.includes(baseName)) {
      result = result.replaceAll(baseName, safeName);
    }
  }
  return sanitizeTacticalCopyForMp(result);
}

const TacticalRange3D = lazy(() =>
  import('../game3d/TacticalRange3D').then((m) => ({ default: m.TacticalRange3D }))
);
const TacticalRoamArena3D = lazy(() =>
  import('../game3d/TacticalRoamArena3D').then((m) => ({ default: m.TacticalRoamArena3D }))
);
const QuickChargeModal = lazy(() =>
  import('./QuickChargeModal').then((m) => ({ default: m.QuickChargeModal }))
);
const AmmoReloadModal = lazy(() =>
  import('./AmmoReloadModal').then((m) => ({ default: m.AmmoReloadModal }))
);
const TacticalTrialModal = lazy(() =>
  import('./TacticalTrialModal').then((m) => ({ default: m.TacticalTrialModal }))
);
const CurriculumSelectorModal = lazy(() =>
  import('./CurriculumSelectorModal').then((m) => ({ default: m.CurriculumSelectorModal }))
);
const DailyFullPlanModal = lazy(() =>
  import('./DailyFullPlanModal').then((m) => ({ default: m.DailyFullPlanModal }))
);
const GadgetStudyDockModal = lazy(() =>
  import('./GadgetStudyDockModal').then((m) => ({ default: m.GadgetStudyDockModal }))
);
const ExamTournamentModal = lazy(() =>
  import('./ExamTournamentModal').then((m) => ({ default: m.ExamTournamentModal }))
);
const TacticalGachaModal = lazy(() =>
  import('./TacticalGachaModal').then((m) => ({ default: m.TacticalGachaModal }))
);

interface WordBreakthroughProps {
  accountId: string;
  state: PlayerState;
  eco: TacticalEcosystemSave;
  fuelStatus: CombatFuelStatus;
  curriculum: CurriculumSettings;
  regionProfile: StudentRegionStudyProfile;
  matchedRegion: MatchedRegionCurriculum;
  cosmetics: CosmeticsSaveData;
  envPrefs: BattlefieldEnvPrefs;
  tournamentEvals: TournamentPhaseEvaluation[];
  pendingWrongWords: PendingWrongWordItem[];
  combatDifficulty: CombatDifficultyId;
  gachaState: TacticalGachaState;
  onUpdateGachaState: (next: TacticalGachaState, bonusCoins?: number) => void;
  openDailyPlanTrigger?: number;
  openGachaTrigger?: number;
  onOpenWarehouse?: () => void;
  warehousePendingCount?: number;
  initialSector?: SectorId;
  onSelectSector?: (sector: SectorId) => void;
  onUpdateCurriculum: (next: CurriculumSettings) => void;
  onUpdateRegionProfile: (next: StudentRegionStudyProfile) => void;
  onUpdateCosmetics: (next: CosmeticsSaveData) => void;
  onUpdateEnvPrefs: (next: BattlefieldEnvPrefs) => void;
  onWrongWordsCleared: (wordIds: string[]) => void;
  onCombatActiveChange?: (active: boolean) => void;
  onConsumeGadget: (id: TacticalGadgetId) => void;
  onCompleteStudyMission: (payload: {
    targetGadgetId?: TacticalGadgetId;
    nextSectorPreviewed: SectorId;
    correctCount: number;
    totalCount: number;
  }) => void;
  onClaimParentDrop: (drop: ParentRewardDrop) => void;
  onClaimDailyFullReward: () => void;
  onRecordSortie: () => void;
  onNavigateTab: (tab: NavTab) => void;
  onOpenUnitFullMission?: (sectorId: SectorId) => void;
  onTechSkillCompleted?: (skill: TacticalTechSkillKey) => void;
  onNavigateStudyTab?: (tab: 'grammar' | 'listening' | 'haidian' | 'writing' | 'ops') => void;
  onNonVocabGemEarned?: (source: 'grammar' | 'listening' | 'reading' | 'writing') => void;
  onBuyOrEquipWeapon: (weaponId: string) => void;
  onRecordAnswer: (payload: {
    dimension: SkillDimension;
    correct: boolean;
    vocabId?: string;
    vocabMode?: 'recognition' | 'spelling';
    vocabModality?: VocabModality;
    isIsomorphicRetest?: boolean;
    wrongBounty?: Omit<WrongBounty, 'id' | 'createdAt' | 'defeated'>;
    coinsBonus?: number;
  }) => void;
  onCompleteSquad: (payload: {
    sector: SectorId;
    wordsCount: number;
    firstTryPct: number;
    isBoss: boolean;
    coinsEarned: number;
    starsDelta: number;
  }) => void;
  onCompleteCampaignRun: (result: RoamArenaResult, sector: SectorId, stage: StageIndex) => void;
  onClaimSkinOrUpgrade: (payload: {
    stageKey?: string;
    skinId?: WeaponSkinId;
    weaponId?: string;
    nextWeaponLevel?: number;
  }) => void;
  onEquipSkin: (skinId: WeaponSkinId) => void;
  onRecordRangeScore: (payload: {
    score: number;
    sector: SectorId;
    accuracyPct: number;
    mode: string;
    kills: number;
    coins: number;
  }) => void;
  onJumpToNextStage: (sector: SectorId) => void;
  externalOverlayOpen?: boolean;
}

type SquadPhase =
  | 'map'
  | 'roam_arena'
  | 'brief'
  | 'snipe'
  | 'spell'
  | 'context'
  | 'extract_decision'
  | 'summary';

type PlayMode3D = 'roam' | GameMode3D;
type OpsDrawerTab = 'supply' | 'vault' | 'season' | 'modes';

interface TransferCombatItem {
  word: VocabWord;
  question: TransferVocabQuestion;
  isIsomorphicRetest?: boolean;
}

interface SpellQueueItem {
  word: VocabWord;
  isIsomorphicRetest?: boolean;
  prevAnswerIdx?: number;
}

type ActiveTrialState =
  | {
      mode: 'review';
      title: string;
      subtitle: string;
      accentColor: string;
      tasks: UnifiedTacticalTask[];
      passMinCorrect: number;
      targetStageDef: CampaignStageDef;
      customWords?: VocabWord[];
    }
  | {
      mode: 'rematch';
      title: string;
      subtitle: string;
      accentColor: string;
      tasks: UnifiedTacticalTask[];
      passMinCorrect: number;
      onConfirm: () => void;
    }
  | {
      mode: 'claim';
      title: string;
      subtitle: string;
      accentColor: string;
      tasks: UnifiedTacticalTask[];
      passMinCorrect: number;
      rewardSkinId: WeaponSkinId;
      stageKey?: string;
      nextWeaponLevel?: number;
    };

const GAME_MODES_3D: {
  id: PlayMode3D;
  label: string;
  shortLabel: string;
  ctaLabel: string;
  accent: string;
  hint: string;
}[] = [
  {
    id: 'roam',
    label: DELTA_MISSION_MODES.roam.label,
    shortLabel: DELTA_MISSION_MODES.roam.shortLabel,
    ctaLabel: '空降苍穹突围',
    accent: DELTA_MISSION_MODES.roam.accentColor,
    hint: DELTA_MISSION_MODES.roam.subtitle,
  },
  {
    id: 'range',
    label: DELTA_MISSION_MODES.range.label,
    shortLabel: DELTA_MISSION_MODES.range.shortLabel,
    ctaLabel: '进特勤靶场',
    accent: DELTA_MISSION_MODES.range.accentColor,
    hint: DELTA_MISSION_MODES.range.subtitle,
  },
  {
    id: 'siege',
    label: DELTA_MISSION_MODES.siege.label,
    shortLabel: DELTA_MISSION_MODES.siege.shortLabel,
    ctaLabel: '出击全域空防',
    accent: DELTA_MISSION_MODES.siege.accentColor,
    hint: DELTA_MISSION_MODES.siege.subtitle,
  },
  {
    id: 'tower',
    label: DELTA_MISSION_MODES.tower.label,
    shortLabel: DELTA_MISSION_MODES.tower.shortLabel,
    ctaLabel: '苍鹰攻坚推塔',
    accent: DELTA_MISSION_MODES.tower.accentColor,
    hint: DELTA_MISSION_MODES.tower.subtitle,
  },
  {
    id: 'extraction',
    label: DELTA_MISSION_MODES.extraction.label,
    shortLabel: DELTA_MISSION_MODES.extraction.shortLabel,
    ctaLabel: '潜入星库摸金',
    accent: DELTA_MISSION_MODES.extraction.accentColor,
    hint: DELTA_MISSION_MODES.extraction.subtitle,
  },
];

const SNIPE_TIME_LIMIT = 15;

const VAULT_TIERS = [
  { tier: 0, relic: '黄金怀表', bonusCoins: 500, mult: 1, tag: 'B1 浅层金库' },
  { tier: 1, relic: '量子词砖', bonusCoins: 1200, mult: 1.5, tag: 'B2 机密金库 ×1.5' },
  { tier: 2, relic: '赤星之心', bonusCoins: 2600, mult: 2, tag: 'B3 绝密主库 ×2' },
] as const;

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickDefaultStageForSector(
  sec: SectorId,
  campaignStages: PlayerState['campaignStages']
): StageIndex {
  const stages = getUnitStages(sec);
  const firstUncleared = stages.find((st) => !campaignStages?.[st.key]?.cleared);
  return firstUncleared ? firstUncleared.stage : 5;
}

type LobbyDrillAngle = 'zh2en' | 'audio_only' | 'context_cloze' | 'en_def';

interface LobbyDrillRound {
  scopeKey: string;
  angle: LobbyDrillAngle;
  angleStep: number;
  promptText: string;
  contextSubCue: string;
  matchedForm: string;
  targetWord: VocabWord;
  options: VocabWord[];
  correctIdx: number;
  revealLane: number | null;
  destroyedLane: number | null;
  feedback: string | null;
  feedbackKind: 'hit' | 'miss' | null;
  coinsAwarded: number;
}

const LOBBY_RANGE_ANGLES: readonly LobbyDrillAngle[] = [
  'context_cloze',
  'zh2en',
  'audio_only',
  'en_def',
];

const LOBBY_ANGLE_META: Record<LobbyDrillAngle, { label: string; mpLabel: string }> = {
  context_cloze: { label: '语境补全', mpLabel: '语境补全' },
  zh2en: { label: '释义狙击', mpLabel: '释义锁定' },
  audio_only: { label: '盲听截获', mpLabel: '盲听辨识' },
  en_def: { label: '词义迁移', mpLabel: '词义迁移' },
};

function buildCleanEnDefClue(word: VocabWord): { clue: string; usedExampleZh: boolean } {
  const cleanWord = word.word.trim();
  const escaped = cleanWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rawTip = (word.tip || '').trim();
  const syllablePattern = cleanWord
    .split('')
    .map((ch) => ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('[-·\\s]?');

  const sanitized = rawTip
    .replace(new RegExp(`\\b${escaped}[a-z]*\\b`, 'gi'), '____')
    .replace(new RegExp(`\\b${syllablePattern}\\b`, 'gi'), '____')
    .replace(/考试|试卷|测验|成绩单|中考|高考|期末|必考|高频考点|考点/g, '高频')
    .replace(/[（(][^）)]*____[^）)]*[）)]/g, '')
    .replace(/(?:音节拆分|音节拼读|注意拼写|注意重音在[^，。；]*)[：:\s]*____[，,、\s]*/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^[：:；;，,\s]+|[；;，,\s]+$/g, '')
    .trim();

  if (sanitized.length >= 4 && !sanitized.toLowerCase().includes(cleanWord.toLowerCase())) {
    return { clue: `${word.pos} · ${sanitized}`, usedExampleZh: false };
  }
  const exZh = (word.exampleZh || '').trim();
  if (exZh.length >= 4) {
    return { clue: `${word.pos} · 语境线索「${exZh}」`, usedExampleZh: true };
  }
  return { clue: `${word.pos} · ${word.zh}`, usedExampleZh: false };
}

function buildLobbyAnglePrompt(
  word: VocabWord,
  angle: LobbyDrillAngle,
  mpLearning: boolean,
  seed?: number
): { promptText: string; contextSubCue: string; matchedForm: string } {
  if (angle === 'context_cloze') {
    const cleanBlank = buildCleanContextBlank(word, seed);
    return {
      promptText: cleanBlank.sentence,
      contextSubCue: cleanBlank.zhCue || word.exampleZh || `${word.pos} · ${word.zh}`,
      matchedForm: cleanBlank.matchedForm || word.word,
    };
  }
  if (angle === 'audio_only') {
    return {
      promptText: mpLearning
        ? '听音辨词 · 锁定听到的英文词靶'
        : '盲听截获 · 瞄准击中听到的英文靶牌',
      contextSubCue: `${word.pos} · 点击右侧喇叭重播 · ${
        mpLearning ? '锁定听到的单词' : '瞄准击中听到的单词'
      }`,
      matchedForm: word.word,
    };
  }
  if (angle === 'en_def') {
    const { clue, usedExampleZh } = buildCleanEnDefClue(word);
    const exZh = (word.exampleZh || '').trim();
    const subCue =
      exZh && !usedExampleZh
        ? exZh
        : `${word.pos}${word.ipa ? ` · ${word.ipa}` : ''} · 结合词义线索锁定英文词靶`;
    return {
      promptText: clue,
      contextSubCue: subCue,
      matchedForm: word.word,
    };
  }
  const sylCount = splitSyllables(word.word).length;
  const phoneticCue = [word.pos, word.ipa, `${sylCount} 音节`].filter(Boolean).join(' · ');
  return {
    promptText: `${mpLearning ? '锁定释义' : '目标释义'}：「${word.zh}」`,
    contextSubCue: `${phoneticCue} · ${
      mpLearning ? '锁定对应英文词靶' : '瞄准击中对应英文靶牌'
    }`,
    matchedForm: word.word,
  };
}

function renderSentenceWithBlank(
  text: string,
  opts?: { filledWord?: string | null; fillState?: 'hit' | 'miss' | null; blankLabel?: string }
): ReactNode {
  const parts = text.split(/(_{3,})/);
  if (parts.length <= 1) return text;
  const blankText = opts?.filledWord || opts?.blankLabel || '?';
  const slotClass =
    opts?.filledWord && opts?.fillState === 'hit'
      ? 'range-blank-slot is-filled-hit'
      : opts?.filledWord && opts?.fillState === 'miss'
        ? 'range-blank-slot is-filled-reveal'
        : 'range-blank-slot';
  return parts.map((part, idx) =>
    /^_{3,}$/.test(part) ? (
      <span key={idx} className={slotClass}>
        {blankText}
      </span>
    ) : (
      <Fragment key={idx}>{part}</Fragment>
    )
  );
}

const WORLD_CERT_META: Record<
  WorldUnlockCertKey,
  { label: string; targetTab: NavTab; actionLabel: string }
> = {
  reading_90: { label: '英语阅读 90+ 认证', targetTab: 'raid', actionLabel: '去密文突围冲 90+' },
  listening_90: { label: '英语听力 90+ 认证', targetTab: 'ops', actionLabel: '去声呐破译冲 90+' },
  writing_90: { label: '英语写作 90+ 认证', targetTab: 'writing', actionLabel: '去战地电报冲 90+' },
  math_90: { label: '数学 90+ 认证', targetTab: 'math', actionLabel: '去全科数理冲 90+' },
  physics_90: { label: '物理 90+ 认证', targetTab: 'math', actionLabel: '去全科物理冲 90+' },
  chinese_90: { label: '语文 90+ 认证', targetTab: 'math', actionLabel: '去全科语文冲 90+' },
  history_90: { label: '历史 90+ 认证', targetTab: 'math', actionLabel: '去全科历史冲 90+' },
};

function isWorldCertSatisfied(
  certKey: WorldUnlockCertKey,
  rec: MasteryCertificationRecord
): boolean {
  switch (certKey) {
    case 'reading_90':
      return rec.reading90Count > 0 || rec.bestReadingScore >= 90;
    case 'listening_90':
      return rec.listening90Count > 0 || rec.bestListeningScore >= 90;
    case 'writing_90':
      return rec.writing90Count > 0 || rec.bestWritingScore >= 90;
    case 'math_90':
      return rec.math90Count > 0 || rec.bestMathScore >= 90;
    case 'physics_90':
      return rec.physics90Count > 0 || rec.bestPhysicsScore >= 90;
    case 'chinese_90':
      return rec.chinese90Count > 0 || rec.bestChineseScore >= 90;
    case 'history_90':
      return rec.history90Count > 0 || rec.bestHistoryScore >= 90;
  }
}

export function WordBreakthrough({
  accountId,
  state,
  eco,
  fuelStatus,
  curriculum,
  regionProfile,
  matchedRegion,
  cosmetics,
  envPrefs,
  tournamentEvals,
  pendingWrongWords,
  combatDifficulty,
  gachaState,
  onUpdateGachaState,
  openDailyPlanTrigger = 0,
  openGachaTrigger = 0,
  onOpenWarehouse,
  warehousePendingCount = 0,
  initialSector = 'U1',
  onSelectSector,
  onUpdateCurriculum,
  onUpdateRegionProfile,
  onUpdateCosmetics,
  onUpdateEnvPrefs,
  onWrongWordsCleared,
  onCombatActiveChange,
  onConsumeGadget,
  onCompleteStudyMission,
  onClaimParentDrop,
  onClaimDailyFullReward,
  onRecordSortie,
  onNavigateTab,
  onOpenUnitFullMission,
  onTechSkillCompleted,
  onNavigateStudyTab,
  onNonVocabGemEarned,
  onBuyOrEquipWeapon,
  onRecordAnswer,
  onCompleteSquad,
  onCompleteCampaignRun,
  onClaimSkinOrUpgrade,
  onEquipSkin,
  onRecordRangeScore,
  onJumpToNextStage,
  externalOverlayOpen = false,
}: WordBreakthroughProps) {
  const mpLearning = isWeChatMpLearningMode();
  const [sector, setSector] = useState<SectorId>(initialSector);
  const [gameMode, setGameMode] = useState<PlayMode3D>('roam');
  const [phase, setPhase] = useState<SquadPhase>('map');
  const [squadTitle, setSquadTitle] = useState('第 1 关 · 先遣侦察');
  const [isBossRun, setIsBossRun] = useState(false);

  // v22/v23 Live Home 3D Range 4-Angle Learning Drill, Magazine Ammo & Tech Unlock Tree state
  const [lobbyAmmo, setLobbyAmmo] = useState<number>(6);
  const [lobbyOvercharge, setLobbyOvercharge] = useState<boolean>(false);
  const [lobbyDrillStreak, setLobbyDrillStreak] = useState<number>(0);
  const [showAmmoReloadModal, setShowAmmoReloadModal] = useState<boolean>(false);
  const [showTechTreeModal, setShowTechTreeModal] = useState<boolean>(false);
  const [techTick, setTechTick] = useState<number>(0);
  const lobbyDrillTimerRef = useRef<number | null>(null);
  const lobbyDrillShownAtRef = useRef<number>(0);
  const [lobbyDrillRound, setLobbyDrillRound] = useState<LobbyDrillRound | null>(null);

  // Systematic 5-Stage Campaign, Skins, Pre-Stage Reviews & Local Record State
  const [activeStage, setActiveStage] = useState<StageIndex>(() =>
    pickDefaultStageForSector(initialSector, state.campaignStages)
  );
  const [previewSkinId, setPreviewSkinId] = useState<WeaponSkinId>(state.equippedSkin || 'default');
  const [armoryTab, setArmoryTab] = useState<'weapons' | 'skins' | 'charms' | 'sprays'>('weapons');
  const [weaponCategoryFilter, setWeaponCategoryFilter] = useState<'all' | WeaponCategory>('all');
  const [previewDeltaSkinId, setPreviewDeltaSkinId] = useState<DeltaSkinId>(cosmetics.equippedSkin);
  const [previewCharmId, setPreviewCharmId] = useState<WeaponCharmId>(cosmetics.equippedCharm);
  const [previewSprayId, setPreviewSprayId] = useState<WeaponSprayId>(cosmetics.equippedSpray);
  const [showK12Modal, setShowK12Modal] = useState(false);
  const [showDailyPlanModal, setShowDailyPlanModal] = useState(false);
  const [dismissedDailyPlanTrigger, setDismissedDailyPlanTrigger] = useState(0);
  const [showEnvModal, setShowEnvModal] = useState(false);
  const [envUnlockTick, setEnvUnlockTick] = useState(0);
  const [envModalNotice, setEnvModalNotice] = useState<{
    ok: boolean;
    text: string;
    actionLabel?: string;
    actionKind?: 'gem_vault' | NavTab;
  } | null>(null);
  const rangeStageShellRef = useRef<HTMLElement | null>(null);
  const [isStageFullscreen, setIsStageFullscreen] = useState<boolean>(() => isInFullscreen());
  const [showTournamentModal, setShowTournamentModal] = useState(false);
  const [showGachaModal, setShowGachaModal] = useState(false);
  const [dismissedGachaTrigger, setDismissedGachaTrigger] = useState(0);
  const [gadgetDockTab, setGadgetDockTab] = useState<null | 'gadgets' | 'study' | 'parent_drops'>(null);

  useEffect(() => subscribeFullscreenChange(setIsStageFullscreen), []);

  // Stop any lingering TTS speech when leaving lobby range or unmounting WordBreakthrough
  useEffect(() => {
    if (phase !== 'map') {
      stopSpeech();
    }
  }, [phase]);

  useEffect(() => {
    return () => {
      stopSpeech();
    };
  }, []);

  const isDailyPlanOpen =
    showDailyPlanModal ||
    (openDailyPlanTrigger > 0 && openDailyPlanTrigger !== dismissedDailyPlanTrigger);

  const closeDailyPlanModal = useCallback(() => {
    setShowDailyPlanModal(false);
    if (openDailyPlanTrigger > 0) setDismissedDailyPlanTrigger(openDailyPlanTrigger);
  }, [openDailyPlanTrigger]);

  const isGachaModalOpen =
    showGachaModal ||
    (openGachaTrigger > 0 && openGachaTrigger !== dismissedGachaTrigger);

  const closeGachaModal = useCallback(() => {
    setShowGachaModal(false);
    if (openGachaTrigger > 0) setDismissedGachaTrigger(openGachaTrigger);
  }, [openGachaTrigger]);

  // Keep App-level Eye-Care Cooldown Card strictly hidden during active combat or quiz!
  useEffect(() => {
    const busy = phase !== 'map' && phase !== 'summary';
    onCombatActiveChange?.(busy);
    return () => {
      onCombatActiveChange?.(false);
    };
  }, [phase, onCombatActiveChange]);

  const [activeRoamStageDef, setActiveRoamStageDef] = useState<CampaignStageDef>(
    () => getUnitStages(initialSector)[0]
  );
  const [activeRoamTasks, setActiveRoamTasks] = useState<UnifiedTacticalTask[]>([]);
  const [reviewedStageKeys, setReviewedStageKeys] = useState<Record<string, boolean>>({});
  const [attemptedStageKeys, setAttemptedStageKeys] = useState<Record<string, boolean>>({});
  const [lastRoamResult, setLastRoamResult] = useState<RoamArenaResult | null>(null);
  const [lastRangeScore, setLastRangeScore] = useState<number>(0);
  const [activeTrial, setActiveTrial] = useState<ActiveTrialState | null>(null);
  const [showRecordModal, setShowRecordModal] = useState(false);

  // 3D Armory / Word Picker / Ops Prep Drawer / Mode-Stage Sheet / ADS state
  const [showArsenal, setShowArsenal] = useState(false);
  const [showWordPicker, setShowWordPicker] = useState(false);
  const [opsDrawerTab, setOpsDrawerTab] = useState<OpsDrawerTab | null>(null);
  const [showModeStageSheet, setShowModeStageSheet] = useState(false);
  const [quickChargeSlot, setQuickChargeSlot] = useState<LoadoutSlotId | null>(null);
  const [loadoutTick, setLoadoutTick] = useState(0);
  const [previewWeaponId, setPreviewWeaponId] = useState<string>(state.equippedGear.weapon);
  const [adsActive, setAdsActive] = useState(false);
  const [lobbyHits, setLobbyHits] = useState(0);
  const [lobbyHeadshots, setLobbyHeadshots] = useState(0);

  // Real 3D Gameplay Systems: Armor, Tactical Skills (EMP & Bullet-Time), Headshots & Killstreaks
  const [operatorArmor, setOperatorArmor] = useState(3);
  const [empCharges, setEmpCharges] = useState(1);
  const [slowMoCharges, setSlowMoCharges] = useState(1);
  const [empDisabledLanes, setEmpDisabledLanes] = useState<number[]>([]);
  const [slowMoActive, setSlowMoActive] = useState(false);
  const [headshotCount, setHeadshotCount] = useState(0);
  const [killstreakBanner, setKillstreakBanner] = useState<null | {
    title: string;
    sub: string;
    tone: 'gold' | 'cyan' | 'danger';
  }>(null);

  // Mode 2: Drone Siege Base Defense HP
  const [baseHp, setBaseHp] = useState(100);

  // Mode 3: Apex Ops Extraction Vault State (Risk vs Reward Loop)
  const [vaultTier, setVaultTier] = useState(0);
  const [vaultBreached, setVaultBreached] = useState(false);
  const [extractionBag, setExtractionBag] = useState(0);
  const [extractionRelics, setExtractionRelics] = useState<string[]>([]);
  const [extractionDropped, setExtractionDropped] = useState(0);
  const [sessionWordsCleared, setSessionWordsCleared] = useState<VocabWord[]>([]);

  // Mode 4: MOBA Tower Clash Turret HP & Orbital Ultimate Charge
  const [towerHpPct, setTowerHpPct] = useState(100);
  const [ultCharge, setUltCharge] = useState(0);
  const [ultUsedCount, setUltUsedCount] = useState(0);

  // Unit & cross-unit custom word selection
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pendingBatchWords, setPendingBatchWords] = useState<VocabWord[]>([]);

  // Active squad & 4-phase combat state
  const [squadWords, setSquadWords] = useState<VocabWord[]>([]);
  const [briefIdx, setBriefIdx] = useState(0);

  // Phase 2: 3D Live-Fire Target Elimination (v18 6-Modality Transfer Engine + Isomorphic Retest!)
  const [snipeQueue, setSnipeQueue] = useState<TransferCombatItem[]>([]);
  const [snipeIdx, setSnipeIdx] = useState(0);
  const [snipeFeedback, setSnipeFeedback] = useState<null | {
    ok: boolean;
    timedOut?: boolean;
    headshot?: boolean;
    chosenIdx: number;
    correctWord: VocabWord;
    question: TransferVocabQuestion;
    coinsDelta?: number;
  }>(null);
  const [snipeTimeLeft, setSnipeTimeLeft] = useState(SNIPE_TIME_LIMIT);

  // Phase 3: 3D Armored Boss Core Precision Spelling Multiple-Choice (position-balanced + isomorphic retry)
  const [spellQueue, setSpellQueue] = useState<SpellQueueItem[]>([]);
  const [spellIdx, setSpellIdx] = useState(0);
  const [spellChoiceOptions, setSpellChoiceOptions] = useState<string[]>([]);
  const [spellAnswerIdx, setSpellAnswerIdx] = useState(0);
  const [showHintLevel, setShowHintLevel] = useState(0);
  const [spellFeedback, setSpellFeedback] = useState<null | {
    ok: boolean;
    pickedIdx: number;
    correctIdx: number;
    message: string;
    word: VocabWord;
  }>(null);

  // Phase 4: 50m 3D Sniper Scope Transfer Verification (context_cloze / morph_form / usage_judge)
  const [contextQueue, setContextQueue] = useState<TransferCombatItem[]>([]);
  const [contextIdx, setContextIdx] = useState(0);
  const [contextFeedback, setContextFeedback] = useState<null | {
    ok: boolean;
    headshot?: boolean;
    chosenIdx: number;
    correctWord: VocabWord;
    question: TransferVocabQuestion;
    coinsDelta?: number;
  }>(null);

  // Run score & 3D ballistic event emitter
  const [combo, setCombo] = useState(0);
  const [totalChecks, setTotalChecks] = useState(0);
  const [firstTryHits, setFirstTryHits] = useState(0);
  const [missedWordIds, setMissedWordIds] = useState<string[]>([]);
  const [earnedCoins, setEarnedCoins] = useState(0);
  const [shotEvent, setShotEvent] = useState<RangeShotEvent | null>(null);
  const shotSeqRef = useRef(1);
  const streakTimerRef = useRef<number | null>(null);
  const slowMoTimerRef = useRef<number | null>(null);
  const snipeTimerRef = useRef<number | null>(null);
  const spellTimerRef = useRef<number | null>(null);
  const contextTimerRef = useRef<number | null>(null);
  const pendingSnipeNextRef = useRef<(() => void) | null>(null);
  const pendingSpellNextRef = useRef<(() => void) | null>(null);
  const pendingContextNextRef = useRef<(() => void) | null>(null);
  const snipeTimeLeftRef = useRef<number>(SNIPE_TIME_LIMIT);
  const snipeTimeoutHandlerRef = useRef<() => void>(() => {});

  const activeGameMeta = useMemo(
    () => GAME_MODES_3D.find((m) => m.id === gameMode) || GAME_MODES_3D[0],
    [gameMode]
  );

  const equippedWeapon: TacticalWeaponSpec = useMemo(() => {
    return (
      TACTICAL_WEAPONS.find((w) => w.id === state.equippedGear.weapon) || TACTICAL_WEAPONS[0]
    );
  }, [state.equippedGear.weapon]);

  const activeRangeWeapon: TacticalWeaponSpec = useMemo(() => {
    if (phase === 'map' && showArsenal) {
      return TACTICAL_WEAPONS.find((w) => w.id === previewWeaponId) || equippedWeapon;
    }
    return equippedWeapon;
  }, [phase, showArsenal, previewWeaponId, equippedWeapon]);

  const combatPower = useMemo(() => computeTotalCombatPower(state), [state]);
  const unitStages = useMemo(() => getUnitStages(sector), [sector]);
  const activeStageDef = unitStages[activeStage - 1] || unitStages[0];
  const activeDisplaySkinId: WeaponSkinId =
    phase === 'map' && showArsenal ? previewSkinId : state.equippedSkin || 'default';
  const previewSkinSpec = useMemo(() => getSkinSpec(previewSkinId), [previewSkinId]);

  const unclaimedStageInUnit = useMemo(() => {
    return unitStages.find((st) => {
      const rec = state.campaignStages?.[st.key];
      return Boolean(rec?.cleared && !rec.rewardClaimed);
    });
  }, [unitStages, state.campaignStages]);

  const showCallout = useCallback(
    (title: string, sub: string, tone: 'gold' | 'cyan' | 'danger', ms = 1450) => {
      setKillstreakBanner({
        title: sanitizeTacticalCopyForMp(title),
        sub: sanitizeTacticalCopyForMp(sub),
        tone,
      });
      if (streakTimerRef.current) window.clearTimeout(streakTimerRef.current);
      streakTimerRef.current = window.setTimeout(() => setKillstreakBanner(null), ms);
    },
    []
  );

  const triggerKillstreak = useCallback(
    (nextCombo: number, isHeadshot?: boolean) => {
      if (mpLearning) {
        if (nextCombo >= 5) {
          showCallout('STAR ACE · 五连共振!', '星能超频 +50% 星盾币', 'gold', 1350);
        } else if (nextCombo === 4) {
          showCallout('QUADRA SYNC · 四连共振!', '星能光束全开', 'gold', 1350);
        } else if (nextCombo === 3) {
          showCallout('TRIPLE SYNC · 星能超频!', '连击激活 +50% 赏金加成', 'gold', 1350);
        } else if (nextCombo === 2) {
          showCallout(
            'DOUBLE SYNC · 双连共振!',
            isHeadshot ? '精准共振 ×2' : '节奏火热',
            'cyan',
            1350
          );
        } else if (isHeadshot) {
          showCallout('精准共振 ×2!', '锁定核心节点 ×2 赏金', 'gold', 1350);
        }
        return;
      }
      if (nextCombo >= 5) {
        showCallout('ACE · 超神清场!', '黄金超频 +50% 星盾币', 'gold', 1350);
      } else if (nextCombo === 4) {
        showCallout('QUADRA KILL · 四连杀!', '超频弹道全开', 'gold', 1350);
      } else if (nextCombo === 3) {
        showCallout('TRIPLE KILL · 火力超频!', '连杀激活 +50% 赏金加成', 'gold', 1350);
      } else if (nextCombo === 2) {
        showCallout(
          'DOUBLE KILL · 双杀!',
          isHeadshot ? '爆头暴击 ×2' : '手感火热',
          'cyan',
          1350
        );
      } else if (isHeadshot) {
        showCallout('HEADSHOT · 爆头双倍!', '精准击中弱点 ×2 赏金', 'gold', 1350);
      }
    },
    [mpLearning, showCallout]
  );

  const emitRangeShot = useCallback(
    (
      lane: number,
      hit: boolean,
      opts?: {
        headshot?: boolean;
        overdrive?: boolean;
        micro?: boolean;
        loadMag?: boolean;
        empWave?: boolean;
        orbitalUlt?: boolean;
        empEliminatedLanes?: number[];
        enemyCounterLane?: number;
        revealCorrectLane?: number;
        gadgetFx?: TacticalGadgetId;
      }
    ) => {
      shotSeqRef.current += 1;
      setShotEvent({
        seq: shotSeqRef.current,
        lane,
        hit,
        headshot: opts?.headshot,
        overdrive: opts?.overdrive,
        micro: opts?.micro,
        loadMag: opts?.loadMag,
        empWave: opts?.empWave,
        orbitalUlt: opts?.orbitalUlt,
        empEliminatedLanes: opts?.empEliminatedLanes,
        enemyCounterLane: opts?.enemyCounterLane,
        revealCorrectLane: opts?.revealCorrectLane,
        gadgetFx: opts?.gadgetFx,
      });
    },
    []
  );

  const activeVocabPool = useMemo(() => {
    const pool = getActiveVocabForCurriculum(curriculum);
    return pool.length >= 4 ? pool : VOCAB_LIST;
  }, [curriculum]);

  const unitWords = useMemo(() => {
    const matched = activeVocabPool.filter((w) => w.sector === sector);
    return matched.length >= 4 ? matched : activeVocabPool.slice(0, Math.min(16, activeVocabPool.length));
  }, [activeVocabPool, sector]);

  const sectorInfo = SECTOR_MAP[sector];

  const unitClearedCount = useMemo(
    () => unitWords.filter((w) => (state.vocabMastery[w.id]?.spellingHits || 0) > 0).length,
    [unitWords, state.vocabMastery]
  );

  const selectedWordsList = useMemo(() => {
    const map = new Map(activeVocabPool.map((w) => [w.id, w]));
    return selectedIds.map((id) => map.get(id)).filter((w): w is VocabWord => Boolean(w));
  }, [activeVocabPool, selectedIds]);

  const unitSelectedCount = useMemo(
    () => unitWords.filter((w) => selectedIds.includes(w.id)).length,
    [unitWords, selectedIds]
  );
  const isWholeUnitSelected = unitWords.length > 0 && unitSelectedCount === unitWords.length;

  const toggleWordSelection = (wordId: string) => {
    SFX.click();
    setSelectedIds((prev) =>
      prev.includes(wordId) ? prev.filter((id) => id !== wordId) : [...prev, wordId]
    );
  };

  const toggleSelectWholeUnit = () => {
    SFX.click();
    const idsInUnit = unitWords.map((w) => w.id);
    if (isWholeUnitSelected) {
      setSelectedIds((prev) => prev.filter((id) => !idsInUnit.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...idsInUnit])));
    }
  };

  const selectUnmasteredInUnit = () => {
    SFX.click();
    const unmastered = unitWords
      .filter((w) => (state.vocabMastery[w.id]?.spellingHits || 0) === 0)
      .map((w) => w.id);
    const idsInUnit = unitWords.map((w) => w.id);
    const target = unmastered.length > 0 ? unmastered : idsInUnit;
    setSelectedIds((prev) =>
      Array.from(new Set([...prev.filter((id) => !idsInUnit.includes(id)), ...target]))
    );
  };

  const selectRandomFiveInUnit = () => {
    SFX.click();
    const idsInUnit = unitWords.map((w) => w.id);
    const unmastered = unitWords.filter((w) => (state.vocabMastery[w.id]?.spellingHits || 0) === 0);
    const pool = unmastered.length >= 5 ? unmastered : unitWords;
    const picked = shuffle(pool).slice(0, 5).map((w) => w.id);
    setSelectedIds((prev) =>
      Array.from(new Set([...prev.filter((id) => !idsInUnit.includes(id)), ...picked]))
    );
  };

  const buildBalancedSpellingRound = useCallback(
    (word: VocabWord, avoidAnswerIndex?: number) => {
      const pool = unitWords.length >= 4 ? unitWords : activeVocabPool;
      const smartDistractors = pickSmartVocabDistractors(word, pool, 3, {
        modality: 'zh2en',
        fallbackPool: activeVocabPool,
      });
      const built = buildSpellingChoiceOptions(
        word.word,
        smartDistractors.length >= 3 ? [word, ...smartDistractors] : pool
      );
      const balanced = shuffleOptionsBalanced(built.options, built.answerIndex, `spell:${word.id}`, {
        avoidAnswerIndex,
      });
      recordDynamicMutationServed(accountId, 1);
      return {
        options: [...balanced.options],
        answerIndex: balanced.answerIndex,
      };
    },
    [unitWords, activeVocabPool, accountId]
  );

  const enterSnipePhase = useCallback(
    (words: VocabWord[]) => {
      if (words.length === 0) return;
      if (snipeTimerRef.current) {
        window.clearTimeout(snipeTimerRef.current);
        snipeTimerRef.current = null;
      }
      pendingSnipeNextRef.current = null;
      const pool = unitWords.length >= 4 ? unitWords : activeVocabPool;
      let prevModality: VocabModality | undefined;
      const q: TransferCombatItem[] = shuffle(words).map((word) => {
        const modality = selectNextVocabModality(state.vocabMastery[word.id], {
          avoidModality: prevModality,
        });
        prevModality = modality;
        const question = buildTransferVocabQuestion(word, pool, {
          modality,
          record: state.vocabMastery[word.id],
          fallbackPool: activeVocabPool,
          accountId,
        });
        return { word, question, isIsomorphicRetest: false };
      });
      setSnipeQueue(q);
      setSnipeIdx(0);
      setSnipeFeedback(null);
      snipeTimeLeftRef.current = SNIPE_TIME_LIMIT;
      setSnipeTimeLeft(SNIPE_TIME_LIMIT);
      setPhase('snipe');
      setAdsActive(false);
      setEmpDisabledLanes([]);
      setSlowMoActive(false);
      SFX.reloadWeapon();
      // Auto-speak ONLY when modality is audio_only or en2zh (NEVER leak silent zh2en/context/morph answers!)
      const firstQ = q[0].question;
      if (!firstQ.silentBeforeAnswer && firstQ.audioText) {
        speakEnglish(firstQ.audioText, state.speechRate);
      }
    },
    [unitWords, activeVocabPool, state.vocabMastery, state.speechRate, accountId]
  );

  const enterSpellPhase = useCallback(
    (words: VocabWord[]) => {
      if (words.length === 0) return;
      if (spellTimerRef.current) {
        window.clearTimeout(spellTimerRef.current);
        spellTimerRef.current = null;
      }
      pendingSpellNextRef.current = null;
      const q: SpellQueueItem[] = shuffle(words).map((word) => ({
        word,
        isIsomorphicRetest: false,
      }));
      const firstChoice = buildBalancedSpellingRound(q[0].word);
      setSpellQueue(q);
      setSpellIdx(0);
      setSpellChoiceOptions(firstChoice.options);
      setSpellAnswerIdx(firstChoice.answerIndex);
      setShowHintLevel(0);
      setSpellFeedback(null);
      setEmpDisabledLanes([]);
      setSlowMoActive(false);
      setPhase('spell');
      setAdsActive(false);
      SFX.reloadWeapon();
    },
    [buildBalancedSpellingRound]
  );

  const enterContextPhase = useCallback(
    (words: VocabWord[]) => {
      if (words.length === 0) return;
      if (contextTimerRef.current) {
        window.clearTimeout(contextTimerRef.current);
        contextTimerRef.current = null;
      }
      pendingContextNextRef.current = null;
      const pool = unitWords.length >= 4 ? unitWords : activeVocabPool;
      const transferModalities: readonly VocabModality[] = [
        'context_cloze',
        'morph_form',
        'usage_judge',
      ];
      const shuffledWords = shuffle(words);
      const q: TransferCombatItem[] = shuffledWords.map((word, idx) => {
        const modality = transferModalities[idx % transferModalities.length];
        const question = buildTransferVocabQuestion(word, pool, {
          modality,
          record: state.vocabMastery[word.id],
          fallbackPool: activeVocabPool,
          accountId,
        });
        return { word, question, isIsomorphicRetest: false };
      });
      setSquadWords(shuffledWords);
      setContextQueue(q);
      setContextIdx(0);
      setContextFeedback(null);
      setEmpDisabledLanes([]);
      setSlowMoActive(false);
      setEmpCharges((c) => Math.max(1, c));
      setSlowMoCharges((c) => Math.max(1, c));
      setPhase('context');
      setAdsActive(true);
      SFX.reloadWeapon();
    },
    [unitWords, activeVocabPool, state.vocabMastery, accountId]
  );

  const startRoamNow = useCallback(
    (stageDef: CampaignStageDef, customWords?: VocabWord[]) => {
      onRecordSortie();
      SFX.click();
      SFX.reloadWeapon();
      void import('../data/campaignSystem').then(({ buildStageCrateTasks }) => {
        const tasks = buildStageCrateTasks(stageDef.sector, stageDef.stage, customWords, curriculum);
        setShowArsenal(false);
        setShowWordPicker(false);
        setOpsDrawerTab(null);
        setShowModeStageSheet(false);
        setAdsActive(false);
        setActiveStage(stageDef.stage);
        setActiveRoamStageDef(stageDef);
        setActiveRoamTasks(tasks);
        setSquadTitle(`${getCurriculumUnitLabel(curriculum, stageDef.sector)} · ${stageDef.title}`);
        setLastRoamResult(null);
        setHeadshotCount(0);
        setExtractionRelics([]);
        setEarnedCoins(0);
        setPhase('roam_arena');
      });
    },
    [curriculum, onRecordSortie]
  );

  const openRematchGate = useCallback(
    (stageDef: CampaignStageDef, customWords?: VocabWord[]) => {
      SFX.click();
      void import('../data/campaignSystem').then(({ buildRematchTasks }) => {
        const tasks = buildRematchTasks(
          stageDef.sector,
          stageDef.stage,
          activeRoamStageDef.key === stageDef.key ? activeRoamTasks : undefined,
          lastRoamResult?.stageKey === stageDef.key ? lastRoamResult.missedTaskIds : undefined,
          curriculum
        );
        setShowArsenal(false);
        setShowWordPicker(false);
        setOpsDrawerTab(null);
        setShowModeStageSheet(false);
        setActiveTrial({
          mode: 'rematch',
          title: `再战补给试炼 · ${stageDef.shortTitle}`,
          subtitle: `必须答对全部 3 道核心题才可重新空降「${stageDef.title}」`,
          accentColor: '#f59e0b',
          tasks,
          passMinCorrect: tasks.length,
          onConfirm: () => {
            setAttemptedStageKeys((prev) => ({ ...prev, [stageDef.key]: false }));
            startRoamNow(stageDef, customWords);
          },
        });
      });
    },
    [activeRoamStageDef.key, activeRoamTasks, lastRoamResult, curriculum, startRoamNow]
  );

  // Optional non-blocking pre-stage warmup accessible inside 战备中心 (never blocks 1-click Sandbox entry!)
  const openOptionalPreStageReview = useCallback(
    (stageDef: CampaignStageDef) => {
      if (stageDef.reviewPrevStage === null) return;
      const reviewPrevStage = stageDef.reviewPrevStage;
      const prevDef = unitStages[reviewPrevStage - 1];
      SFX.click();
      void import('../data/campaignSystem').then(({ buildPreStageReviewTasks }) => {
        const reviewTasks = buildPreStageReviewTasks(
          stageDef.sector,
          reviewPrevStage,
          curriculum
        );
        setOpsDrawerTab(null);
        setShowModeStageSheet(false);
        setActiveTrial({
          mode: 'review',
          title: `可选战前热身 · 温故第 ${reviewPrevStage} 关`,
          subtitle: `完成 3 道「${prevDef?.title || '前一关'}」热身题即可满状态直接出击`,
          accentColor: '#E2B86B',
          tasks: reviewTasks,
          passMinCorrect: Math.min(2, reviewTasks.length),
          targetStageDef: stageDef,
        });
      });
    },
    [unitStages, curriculum]
  );

  // Streamlined 1-Click Sandbox Entry:
  // - Keeps stage-locked progression check for locked stages
  // - Keeps 3-question rematch recovery ONLY when retrying immediately after an actual defeat
  // - Fuel & Pre-Stage Warmup are non-blocking optional tactical buffs inside 战备中心!
  const launchCampaignStage = useCallback(
    (stageIdx: StageIndex, customWords?: VocabWord[]) => {
      const access = canAccessTournamentStage(stageIdx, tournamentEvals);
      if (!access.allowed) {
        SFX.ricochet();
        setShowArsenal(false);
        setShowWordPicker(false);
        setOpsDrawerTab(null);
        setShowModeStageSheet(false);
        const missingPreview = access.missingGoals.slice(0, 2).join(' · ') || '完成上一阶段全部目标';
        showCallout(
          `第 ${stageIdx} 关尚未解锁 · 阶段晋级锁`,
          `需先完成上一阶段目标：${missingPreview}`,
          'danger',
          2800
        );
        setShowTournamentModal(true);
        return;
      }
      const stageDef = unitStages[stageIdx - 1] || unitStages[0];
      setActiveStage(stageDef.stage);
      if (attemptedStageKeys[stageDef.key]) {
        openRematchGate(stageDef, customWords);
        return;
      }
      startRoamNow(stageDef, customWords);
    },
    [
      tournamentEvals,
      showCallout,
      unitStages,
      attemptedStageKeys,
      openRematchGate,
      startRoamNow,
    ]
  );

  const handleLaunchTournamentPhase = useCallback(
    (spec: TournamentPhaseSpec) => {
      const targetStage = Math.max(1, Math.min(5, spec.linkedStage)) as StageIndex;
      setShowTournamentModal(false);
      setGameMode('roam');
      setActiveStage(targetStage);
      onUpdateEnvPrefs({ mapId: spec.linkedMapId, weatherId: spec.linkedWeatherId });
      launchCampaignStage(targetStage);
    },
    [onUpdateEnvPrefs, launchCampaignStage]
  );

  const openRewardClaimTrial = useCallback(
    (opts: {
      skinId: WeaponSkinId;
      stageKey?: string;
      nextWeaponLevel?: number;
      rewardTitle?: string;
    }) => {
      if (!opts.stageKey && !evaluateSkinUnlockGate(state, opts.skinId).canAttempt) {
        return;
      }
      const skin = getSkinSpec(opts.skinId);
      SFX.click();
      void import('../data/campaignSystem').then(({ buildRewardClaimTrial }) => {
        const tasks = buildRewardClaimTrial(sector, opts.skinId, curriculum);
        const passMin = Math.min(tasks.length, Math.max(1, skin.trialPassMin || tasks.length));
        setActiveTrial({
          mode: 'claim',
          title: `进阶试炼 · 领取「${opts.rewardTitle || skin.name}」`,
          subtitle: `${skin.tierLabel}（伤害 +${skin.damageBonusPct}% / 护甲 +${skin.armorBonus}）· ${skin.trialDesc}`,
          accentColor: skin.color,
          tasks,
          passMinCorrect: passMin,
          rewardSkinId: opts.skinId,
          stageKey: opts.stageKey,
          nextWeaponLevel: opts.nextWeaponLevel,
        });
      });
    },
    [sector, state, curriculum]
  );

  const launchSquad = useCallback(
    (words: VocabWord[], title: string, boss = false, nextQueue: VocabWord[] = []) => {
      if (words.length === 0) return;
      if (!boss && gameMode === 'roam') {
        launchCampaignStage(activeStage, words);
        return;
      }
      SFX.click();
      SFX.reloadWeapon();
      setShowArsenal(false);
      setShowWordPicker(false);
      setOpsDrawerTab(null);
      setShowModeStageSheet(false);
      setAdsActive(false);
      setSquadWords(words);
      setSessionWordsCleared(words);
      setSquadTitle(title);
      setIsBossRun(boss);
      setPendingBatchWords(nextQueue);
      setCombo(0);
      setTotalChecks(0);
      setFirstTryHits(0);
      setMissedWordIds([]);
      setEarnedCoins(0);
      setOperatorArmor(3);
      setEmpCharges(1);
      setSlowMoCharges(1);
      setEmpDisabledLanes([]);
      setSlowMoActive(false);
      setHeadshotCount(0);
      setKillstreakBanner(null);

      // Reset mode-specific 3D battle state
      setBaseHp(100);
      setVaultTier(0);
      setVaultBreached(false);
      setExtractionBag(0);
      setExtractionRelics([]);
      setExtractionDropped(0);
      setTowerHpPct(100);
      setUltCharge(0);
      setUltUsedCount(0);
      setLastRoamResult(null);

      if (boss) {
        enterSpellPhase(words);
      } else {
        setBriefIdx(0);
        setPhase('brief');
        emitRangeShot(-1, true, { loadMag: true });
        speakEnglish(words[0].word, state.speechRate);
      }
    },
    [enterSpellPhase, emitRangeShot, gameMode, state.speechRate, launchCampaignStage, activeStage]
  );

  const handleCompleteRoam = useCallback(
    (res: RoamArenaResult) => {
      const safeCoins = computeSafeCampaignCoins(
        res,
        activeRoamStageDef.stage,
        equippedWeapon.coinBonusPct
      );
      setLastRoamResult(res);
      // Require 3-question rematch recovery ONLY on retry immediately after actual defeat (never after clear!)
      setAttemptedStageKeys((prev) => ({
        ...prev,
        [activeRoamStageDef.key]: !res.stageCleared && !res.extractedAtPad,
      }));
      setMissedWordIds(res.missedTaskIds);
      setTotalChecks(100);
      setFirstTryHits(res.firstTryPct);
      setHeadshotCount(res.headshots);
      setExtractionRelics(res.relics);
      setEarnedCoins(safeCoins);
      onCompleteCampaignRun(res, activeRoamStageDef.sector, activeRoamStageDef.stage);
      setPhase('summary');
    },
    [activeRoamStageDef, equippedWeapon.coinBonusPct, onCompleteCampaignRun]
  );

  const launchSelectedWords = (batched: boolean) => {
    if (selectedWordsList.length === 0) return;
    if (gameMode === 'roam') {
      launchCampaignStage(activeStage, selectedWordsList);
      return;
    }
    if (batched && selectedWordsList.length > 5) {
      const first5 = selectedWordsList.slice(0, 5);
      const rest = selectedWordsList.slice(5);
      launchSquad(
        first5,
        `${activeGameMeta.label} · 自选第 1 批（共 ${selectedWordsList.length} 词）`,
        false,
        rest
      );
    } else {
      launchSquad(
        selectedWordsList,
        `${activeGameMeta.label} · 自选全 ${selectedWordsList.length} 词`,
        false,
        []
      );
    }
  };

  const launchRandomFive = (preferUnmastered = true) => {
    if (gameMode === 'roam') {
      launchCampaignStage(activeStage);
      return;
    }
    const unmastered = unitWords.filter((w) => (state.vocabMastery[w.id]?.spellingHits || 0) === 0);
    let picked: VocabWord[];
    if (preferUnmastered && unmastered.length >= 5) {
      picked = shuffle(unmastered).slice(0, 5);
    } else if (preferUnmastered && unmastered.length > 0) {
      const others = shuffle(unitWords.filter((w) => !unmastered.some((u) => u.id === w.id)));
      picked = [...shuffle(unmastered), ...others].slice(0, Math.min(5, unitWords.length));
    } else {
      picked = shuffle(unitWords).slice(0, Math.min(5, unitWords.length));
    }
    launchSquad(picked, `${sectorInfo.unitLabel} · ${activeGameMeta.label}`, false);
  };

  const launchUnitBoss = () => {
    const weakFirst = [...unitWords].sort((a, b) => {
      const ma = state.vocabMastery[a.id];
      const mb = state.vocabMastery[b.id];
      const sa = (ma?.spellingMisses || 0) * 3 - (ma?.spellingHits || 0);
      const sb = (mb?.spellingMisses || 0) * 3 - (mb?.spellingHits || 0);
      return sb - sa;
    });
    const picked = weakFirst.slice(0, Math.min(10, unitWords.length));
    launchSquad(picked, `${sectorInfo.unitLabel} · 单元 Boss 精准拼写总检`, true);
  };

  const finishSquad = useCallback(
    (finalHits: number, finalChecks: number, finalCoins: number, overrideReward?: number) => {
      const pct = finalChecks > 0 ? Math.round((finalHits / finalChecks) * 100) : 100;
      const bonusMul = 1 + equippedWeapon.coinBonusPct / 100;
      const baseBonus = Math.round((isBossRun ? 950 : 350) * bonusMul);
      const modeBonus =
        gameMode === 'siege' && baseHp >= 80
          ? 250
          : gameMode === 'tower' && towerHpPct === 0
            ? 300
            : 0;
      const totalReward =
        typeof overrideReward === 'number' ? overrideReward : finalCoins + baseBonus + modeBonus;
      const wordsTotal =
        gameMode === 'extraction' ? Math.max(squadWords.length, sessionWordsCleared.length) : squadWords.length;
      const stars =
        gameMode === 'tower' && towerHpPct === 0
          ? 2
          : gameMode === 'extraction'
            ? Math.min(2, vaultTier + 1)
            : isBossRun
              ? pct >= 80
                ? 2
                : 1
              : pct >= 80
                ? 1
                : 0;
      const rangeScore = Math.round(
        pct * 28 +
          finalHits * 150 +
          headshotCount * 180 +
          (isBossRun ? 1400 : 0) +
          (gameMode === 'tower' && towerHpPct === 0 ? 1200 : 0)
      );

      setLastRangeScore(rangeScore);
      setEarnedCoins(totalReward);
      setPhase('summary');
      setAdsActive(false);
      SFX.extractSuccess();
      onRecordRangeScore({
        score: rangeScore,
        sector,
        accuracyPct: pct,
        mode: gameMode,
        kills: finalHits,
        coins: totalReward,
      });
      onCompleteSquad({
        sector,
        wordsCount: wordsTotal,
        firstTryPct: pct,
        isBoss: isBossRun || (gameMode === 'tower' && towerHpPct === 0),
        coinsEarned: totalReward,
        starsDelta: stars,
      });
    },
    [
      equippedWeapon.coinBonusPct,
      isBossRun,
      gameMode,
      baseHp,
      towerHpPct,
      squadWords.length,
      sessionWordsCleared.length,
      vaultTier,
      headshotCount,
      onRecordRangeScore,
      onCompleteSquad,
      sector,
    ]
  );

  // Mode 3: Apex Ops Extraction — Vault Breached Decision (Extract Safe vs Push Deeper!)
  const enterExtractDecision = useCallback(
    (finalHits: number, finalChecks: number, finalCoins: number) => {
      const tierInfo = VAULT_TIERS[Math.min(2, vaultTier)];
      const relicBonus = Math.round(tierInfo.bonusCoins * (1 + equippedWeapon.coinBonusPct / 100));
      setVaultBreached(true);
      setExtractionBag((bag) => bag + relicBonus);
      setExtractionRelics((prev) =>
        prev.includes(tierInfo.relic) ? prev : [...prev, tierInfo.relic]
      );
      setEarnedCoins(finalCoins + relicBonus);
      setTotalChecks(finalChecks);
      setFirstTryHits(finalHits);
      setAdsActive(false);
      setPhase('extract_decision');
      SFX.extractSuccess();
      showCallout(
        `搜刮大红 · ${tierInfo.relic}!`,
        `金库保险箱已爆开 · 战利品 +${relicBonus.toLocaleString()} 币！`,
        'gold',
        2100
      );
    },
    [vaultTier, equippedWeapon.coinBonusPct, showCallout]
  );

  const handleExtractSafe = () => {
    const finalLoot = Math.max(earnedCoins, extractionBag);
    finishSquad(firstTryHits, totalChecks, finalLoot, finalLoot);
  };

  const handleExtractPushDeeper = () => {
    const nextTier = Math.min(2, vaultTier + 1);
    const tierInfo = VAULT_TIERS[nextTier];

    let nextWords: VocabWord[] = [];
    let nextQueue = pendingBatchWords;
    if (pendingBatchWords.length > 0) {
      nextWords = pendingBatchWords.slice(0, 5);
      nextQueue = pendingBatchWords.slice(5);
    } else {
      const clearedIds = new Set(sessionWordsCleared.map((w) => w.id));
      const freshInUnit = unitWords.filter((w) => !clearedIds.has(w.id));
      const pool = freshInUnit.length >= 5 ? freshInUnit : unitWords;
      nextWords = shuffle(pool).slice(0, Math.min(5, pool.length));
    }
    if (nextWords.length === 0) {
      handleExtractSafe();
      return;
    }

    SFX.reloadWeapon();
    setVaultTier(nextTier);
    setVaultBreached(false);
    setOperatorArmor(3);
    setEmpCharges(1);
    setSlowMoCharges(1);
    setEmpDisabledLanes([]);
    setSlowMoActive(false);
    setPendingBatchWords(nextQueue);
    setSquadWords(nextWords);
    setSessionWordsCleared((prev) => {
      const map = new Map(prev.map((w) => [w.id, w]));
      nextWords.forEach((w) => map.set(w.id, w));
      return Array.from(map.values());
    });
    setSquadTitle(`${sectorInfo.unitLabel} · ${tierInfo.tag}`);
    setBriefIdx(0);
    setPhase('brief');
    emitRangeShot(-1, true, { loadMag: true });
    speakEnglish(nextWords[0].word, state.speechRate);
    showCallout(
      `深入 ${tierInfo.tag}!`,
      `目标大红「${tierInfo.relic}」· 全额赏金 ×${tierInfo.mult} 倍！`,
      'gold',
      1800
    );
  };

  const currentSnipeItem = snipeQueue[snipeIdx];
  const currentSnipeWord = currentSnipeItem?.word;
  const currentSnipeQuestion = currentSnipeItem?.question;
  const currentContextItem = contextQueue[contextIdx];
  const currentContextWord = currentContextItem?.word;
  const currentContextQuestion = currentContextItem?.question;
  const currentSpellItem = spellQueue[spellIdx];
  const currentSpellWord = currentSpellItem?.word;

  // ==================== TACTICAL DAMAGE & SKILLS: [Q] EMP / [E] SLOW-MO / [R] ORBITAL ULT ====================
  const applyDamagePenalty = useCallback(
    (enemyLane = 0, fireCounterShot = false) => {
      if (fireCounterShot) {
        SFX.damage();
        emitRangeShot(-1, false, { enemyCounterLane: enemyLane });
      }
      if (gameMode === 'siege') {
        setBaseHp((hp) => Math.max(10, hp - 20));
      }
      if (operatorArmor <= 1) {
        setOperatorArmor(3);
        if (gameMode === 'extraction' && vaultTier >= 1 && extractionBag > 0) {
          const lost = Math.round(extractionBag * 0.5);
          setExtractionBag((b) => Math.max(0, b - lost));
          setExtractionDropped((d) => d + lost);
          showCallout(
            '护甲击穿 · 战利品掉落!',
            `深层金库掉落 -${lost.toLocaleString()} 币 · 紧急换甲继续！`,
            'danger',
            2400
          );
        }
      } else {
        setOperatorArmor((prev) => Math.max(1, prev - 1));
      }
    },
    [emitRangeShot, gameMode, operatorArmor, vaultTier, extractionBag, showCallout]
  );

  const activateEmpSkill = useCallback(() => {
    if (empCharges <= 0) return;
    if (phase === 'snipe' && currentSnipeQuestion && !snipeFeedback) {
      const wrongLanes = currentSnipeQuestion.options
        .map((_, idx) => idx)
        .filter((idx) => idx !== currentSnipeQuestion.answerIndex && !empDisabledLanes.includes(idx));
      const toBlast = shuffle(wrongLanes).slice(0, 2);
      if (toBlast.length === 0) return;
      setEmpCharges((c) => c - 1);
      setEmpDisabledLanes((prev) => [...prev, ...toBlast]);
      const boosted = Math.min(SNIPE_TIME_LIMIT, snipeTimeLeftRef.current + 4);
      snipeTimeLeftRef.current = boosted;
      setSnipeTimeLeft(boosted);
      SFX.scanner();
      SFX.shieldBlock();
      emitRangeShot(-3, true, { empWave: true, empEliminatedLanes: toBlast });
      showCallout('EMP 电磁排雷!', '当场炸毁 2 个干扰目标 · 倒计时 +4s', 'cyan', 2200);
    } else if (phase === 'context' && currentContextQuestion && !contextFeedback) {
      const wrongLanes = currentContextQuestion.options
        .map((_, idx) => idx)
        .filter((idx) => idx !== currentContextQuestion.answerIndex && !empDisabledLanes.includes(idx));
      const toBlast = shuffle(wrongLanes).slice(0, 2);
      if (toBlast.length === 0) return;
      setEmpCharges((c) => c - 1);
      setEmpDisabledLanes((prev) => [...prev, ...toBlast]);
      SFX.scanner();
      SFX.shieldBlock();
      emitRangeShot(-3, true, { empWave: true, empEliminatedLanes: toBlast });
      showCallout('EMP 电磁排雷!', '50M 阵地 2 个假目标已瘫痪', 'cyan', 2200);
    }
  }, [
    empCharges,
    phase,
    currentSnipeQuestion,
    snipeFeedback,
    empDisabledLanes,
    currentContextQuestion,
    contextFeedback,
    emitRangeShot,
    showCallout,
  ]);

  const activateSlowMoSkill = useCallback(() => {
    if (slowMoCharges <= 0 || slowMoActive) return;
    if (phase !== 'snipe' && phase !== 'context') return;
    setSlowMoCharges((c) => c - 1);
    setSlowMoActive(true);
    SFX.scanner();
    // Only replay slow English audio when modality permits audio before answer (en2zh / audio_only)!
    if (phase === 'snipe' && currentSnipeQuestion && !currentSnipeQuestion.silentBeforeAnswer && currentSnipeQuestion.audioText) {
      speakEnglish(currentSnipeQuestion.audioText, 0.72);
      showCallout(
        mpLearning ? '缓时力场 · SLOW-MO!' : '子弹时间 · SLOW-MO!',
        '敌方减速 70% · 清晰慢速重播读音',
        'cyan',
        2200
      );
    } else {
      showCallout(
        mpLearning ? '缓时力场 · SLOW-MO!' : '子弹时间 · SLOW-MO!',
        '敌方与倒计时减速 70% · 冷静锁定目标',
        'cyan',
        2200
      );
    }
    if (slowMoTimerRef.current) window.clearTimeout(slowMoTimerRef.current);
    slowMoTimerRef.current = window.setTimeout(() => setSlowMoActive(false), 6500);
  }, [slowMoCharges, slowMoActive, phase, currentSnipeQuestion, mpLearning, showCallout]);

  // Mode 4: MOBA Tower Clash — [R] Sky-Splitting 3D Orbital Ultimate!
  const activateOrbitalUlt = useCallback(() => {
    if (gameMode !== 'tower' || ultCharge < 100) return;
    if (phase !== 'snipe' && phase !== 'spell' && phase !== 'context') return;

    setUltCharge(0);
    setUltUsedCount((c) => c + 1);
    setTowerHpPct((hp) => Math.max(0, hp - 38));
    setEarnedCoins((c) => c + 180);

    let blastedLanes: number[] = [];
    if (phase === 'snipe' && currentSnipeQuestion && !snipeFeedback) {
      const wrongLanes = currentSnipeQuestion.options
        .map((_, idx) => idx)
        .filter((idx) => idx !== currentSnipeQuestion.answerIndex && !empDisabledLanes.includes(idx));
      const toBlast = shuffle(wrongLanes).slice(0, 2);
      if (toBlast.length > 0) {
        setEmpDisabledLanes((prev) => [...prev, ...toBlast]);
        blastedLanes = toBlast;
      }
      const boosted = Math.min(SNIPE_TIME_LIMIT, snipeTimeLeftRef.current + 4);
      snipeTimeLeftRef.current = boosted;
      setSnipeTimeLeft(boosted);
    } else if (phase === 'context' && currentContextQuestion && !contextFeedback) {
      const wrongLanes = currentContextQuestion.options
        .map((_, idx) => idx)
        .filter((idx) => idx !== currentContextQuestion.answerIndex && !empDisabledLanes.includes(idx));
      const toBlast = shuffle(wrongLanes).slice(0, 2);
      if (toBlast.length > 0) {
        setEmpDisabledLanes((prev) => [...prev, ...toBlast]);
        blastedLanes = toBlast;
      }
    } else if (phase === 'spell') {
      setShowHintLevel(2);
    }

    SFX.weaponFire('railgun');
    SFX.extractSuccess();
    emitRangeShot(-4, true, { orbitalUlt: true, empEliminatedLanes: blastedLanes });
    showCallout(
      '天基轨道炮 · ORBITAL STRIKE!',
      '敌方防御塔重创 -38% · +180 星盾币！',
      'gold',
      2200
    );
  }, [
    gameMode,
    ultCharge,
    phase,
    currentSnipeQuestion,
    snipeFeedback,
    empDisabledLanes,
    currentContextQuestion,
    contextFeedback,
    emitRangeShot,
    showCallout,
  ]);

  // Apex Ops Tactical Gadgets usable across Range / Siege / Tower / Extraction combat!
  const triggerCombatRangeGadget = useCallback(
    (id: TacticalGadgetId) => {
      if (phase !== 'snipe' && phase !== 'spell' && phase !== 'context') return;
      const stock = eco.gadgetStock[id] || 0;
      if (stock <= 0) {
        SFX.ammoEmpty();
        showCallout('战术道具已耗尽!', '回大厅点「战备中心」补给充能即可补充！', 'danger', 2200);
        return;
      }

      onConsumeGadget(id);

      const eliminateWrongs = (count: number): number[] => {
        if (phase === 'snipe' && currentSnipeQuestion && !snipeFeedback) {
          const wrongLanes = currentSnipeQuestion.options
            .map((_, idx) => idx)
            .filter((idx) => idx !== currentSnipeQuestion.answerIndex && !empDisabledLanes.includes(idx));
          const toBlast = shuffle(wrongLanes).slice(0, count);
          if (toBlast.length > 0) {
            setEmpDisabledLanes((prev) => [...prev, ...toBlast]);
          }
          return toBlast;
        }
        if (phase === 'context' && currentContextQuestion && !contextFeedback) {
          const wrongLanes = currentContextQuestion.options
            .map((_, idx) => idx)
            .filter((idx) => idx !== currentContextQuestion.answerIndex && !empDisabledLanes.includes(idx));
          const toBlast = shuffle(wrongLanes).slice(0, count);
          if (toBlast.length > 0) {
            setEmpDisabledLanes((prev) => [...prev, ...toBlast]);
          }
          return toBlast;
        }
        return [];
      };

      if (id === 'frag_grenade') {
        const blasted = eliminateWrongs(2);
        if (phase === 'spell') setShowHintLevel((v) => Math.max(1, v));
        if (gameMode === 'tower') setTowerHpPct((hp) => Math.max(0, hp - 15));
        SFX.fragExplode();
        emitRangeShot(-3, true, { gadgetFx: 'frag_grenade', empEliminatedLanes: blasted });
        showCallout('破片手榴弹 · FRAG OUT!', '高爆清除 2 个干扰靶位 · 敌方震荡！', 'gold', 2200);
      } else if (id === 'smoke_grenade') {
        if (phase === 'snipe') {
          const boosted = Math.min(SNIPE_TIME_LIMIT, snipeTimeLeftRef.current + 6);
          snipeTimeLeftRef.current = boosted;
          setSnipeTimeLeft(boosted);
        }
        setSlowMoActive(true);
        if (slowMoTimerRef.current) window.clearTimeout(slowMoTimerRef.current);
        slowMoTimerRef.current = window.setTimeout(() => setSlowMoActive(false), 6500);
        SFX.smokeHiss();
        emitRangeShot(-3, true, { gadgetFx: 'smoke_grenade' });
        showCallout('战术烟雾弹 · SMOKE COVER!', '烟幕掩护 · 倒计时 +6s 且敌方减速 70%！', 'cyan', 2200);
      } else if (id === 'recon_arrow') {
        const blasted = eliminateWrongs(1);
        if (phase === 'spell') setShowHintLevel(2);
        SFX.reconPulse();
        emitRangeShot(-3, true, { gadgetFx: 'recon_arrow', empEliminatedLanes: blasted });
        showCallout('侦察扫描箭 · RECON PULSE!', '全息声纳扫描 · 锁定弱点与提示！', 'cyan', 2200);
      } else if (id === 'combat_stim') {
        setOperatorArmor(3);
        if (gameMode === 'siege') setBaseHp((hp) => Math.min(100, hp + 20));
        SFX.stimInject();
        emitRangeShot(-3, true, { gadgetFx: 'combat_stim' });
        showCallout('激素医疗针 · COMBAT STIM!', '护甲瞬间回满 (3/3) · 战力提振！', 'gold', 2200);
      } else if (id === 'emp_c4') {
        const blasted = eliminateWrongs(2);
        if (phase === 'spell') setShowHintLevel(2);
        if (gameMode === 'tower') {
          setTowerHpPct((hp) => Math.max(0, hp - 25));
          setUltCharge((u) => Math.min(100, u + 30));
        }
        SFX.empDetonate();
        emitRangeShot(-3, true, { gadgetFx: 'emp_c4', empWave: true, empEliminatedLanes: blasted });
        showCallout('电磁破甲 C4 · EMP BLAST!', '重甲瘫痪 + 清除干扰目标！', 'cyan', 2200);
      }
    },
    [
      phase,
      eco.gadgetStock,
      onConsumeGadget,
      currentSnipeQuestion,
      snipeFeedback,
      empDisabledLanes,
      currentContextQuestion,
      contextFeedback,
      gameMode,
      emitRangeShot,
      showCallout,
    ]
  );

  // Clean up combat timers whenever leaving their phase or unmounting
  useEffect(() => {
    if (phase !== 'snipe') {
      if (snipeTimerRef.current) {
        window.clearTimeout(snipeTimerRef.current);
        snipeTimerRef.current = null;
      }
      pendingSnipeNextRef.current = null;
    }
    if (phase !== 'spell') {
      if (spellTimerRef.current) {
        window.clearTimeout(spellTimerRef.current);
        spellTimerRef.current = null;
      }
      pendingSpellNextRef.current = null;
    }
    if (phase !== 'context') {
      if (contextTimerRef.current) {
        window.clearTimeout(contextTimerRef.current);
        contextTimerRef.current = null;
      }
      pendingContextNextRef.current = null;
    }
  }, [phase]);

  useEffect(() => {
    return () => {
      if (snipeTimerRef.current) window.clearTimeout(snipeTimerRef.current);
      if (spellTimerRef.current) window.clearTimeout(spellTimerRef.current);
      if (contextTimerRef.current) window.clearTimeout(contextTimerRef.current);
      if (streakTimerRef.current) window.clearTimeout(streakTimerRef.current);
      if (slowMoTimerRef.current) window.clearTimeout(slowMoTimerRef.current);
    };
  }, []);

  const proceedAfterSnipeFeedback = useCallback(() => {
    const fn = pendingSnipeNextRef.current;
    if (!fn) return;
    pendingSnipeNextRef.current = null;
    SFX.click();
    fn();
  }, []);

  const proceedAfterSpellFeedback = useCallback(() => {
    const fn = pendingSpellNextRef.current;
    if (!fn) return;
    pendingSpellNextRef.current = null;
    SFX.click();
    fn();
  }, []);

  const proceedAfterContextFeedback = useCallback(() => {
    const fn = pendingContextNextRef.current;
    if (!fn) return;
    pendingContextNextRef.current = null;
    SFX.click();
    fn();
  }, []);

  // ==================== PHASE 2: 3D SNIPE COUNTDOWN, TIMEOUT & 6-MODALITY ANSWER ====================
  useEffect(() => {
    snipeTimeLeftRef.current = snipeTimeLeft;
  }, [snipeTimeLeft]);

  const handleSnipeTimeout = useCallback(() => {
    if (!currentSnipeWord || !currentSnipeItem || !currentSnipeQuestion || snipeFeedback) return;
    const correctLane = currentSnipeQuestion.answerIndex;
    const pool = unitWords.length >= 4 ? unitWords : activeVocabPool;
    setTotalChecks((c) => c + 1);
    setCombo(0);
    applyDamagePenalty(Math.floor(Math.random() * 4), true);
    emitRangeShot(correctLane, false, { revealCorrectLane: correctLane });
    setMissedWordIds((prev) =>
      prev.includes(currentSnipeWord.id) ? prev : [...prev, currentSnipeWord.id]
    );

    // Synthesize a BRAND-NEW isomorphic variant (different modality + different slot) scheduled 2-3 items ahead!
    const isomorphicQ = buildIsomorphicVocabRetest(
      currentSnipeWord,
      pool,
      currentSnipeQuestion.modality,
      {
        missedAnswerIndex: currentSnipeQuestion.answerIndex,
        fallbackPool: activeVocabPool,
        accountId,
      }
    );
    const isomorphicItem: TransferCombatItem = {
      word: currentSnipeWord,
      question: isomorphicQ,
      isIsomorphicRetest: true,
    };
    const nextQueue = [...snipeQueue];
    const insertAt = Math.min(nextQueue.length, snipeIdx + 3);
    nextQueue.splice(insertAt, 0, isomorphicItem);
    setSnipeQueue(nextQueue);

    speakEnglish(currentSnipeWord.word, state.speechRate);
    onRecordAnswer({
      dimension: 'vocab',
      correct: false,
      vocabId: currentSnipeWord.id,
      vocabMode: PRODUCTIVE_VOCAB_MODALITIES.includes(currentSnipeQuestion.modality)
        ? 'spelling'
        : 'recognition',
      vocabModality: currentSnipeQuestion.modality,
      isIsomorphicRetest: Boolean(currentSnipeItem.isIsomorphicRetest),
      coinsBonus: 0,
    });
    setSnipeFeedback({
      ok: false,
      timedOut: true,
      chosenIdx: -1,
      correctWord: currentSnipeWord,
      question: currentSnipeQuestion,
      coinsDelta: 0,
    });

    const nextIdx = snipeIdx + 1;
    const nextItem = nextQueue[nextIdx];
    pendingSnipeNextRef.current = () => {
      if (!nextItem) {
        enterSpellPhase(squadWords);
      } else {
        setSnipeIdx(nextIdx);
        setSnipeFeedback(null);
        setEmpDisabledLanes([]);
        snipeTimeLeftRef.current = SNIPE_TIME_LIMIT;
        setSnipeTimeLeft(SNIPE_TIME_LIMIT);
        if (!nextItem.question.silentBeforeAnswer && nextItem.question.audioText) {
          speakEnglish(nextItem.question.audioText, state.speechRate);
        }
      }
    };
  }, [
    currentSnipeWord,
    currentSnipeItem,
    currentSnipeQuestion,
    snipeFeedback,
    unitWords,
    activeVocabPool,
    applyDamagePenalty,
    emitRangeShot,
    accountId,
    snipeQueue,
    snipeIdx,
    state.speechRate,
    onRecordAnswer,
    enterSpellPhase,
    squadWords,
  ]);

  useEffect(() => {
    snipeTimeoutHandlerRef.current = handleSnipeTimeout;
  }, [handleSnipeTimeout]);

  useEffect(() => {
    if (phase !== 'snipe' || snipeFeedback) return;
    const step = slowMoActive ? 0.03 : 0.1;
    const timer = window.setInterval(() => {
      const next = Math.max(0, Number((snipeTimeLeftRef.current - step).toFixed(2)));
      snipeTimeLeftRef.current = next;
      setSnipeTimeLeft(next);
      if (next === 0) {
        window.clearInterval(timer);
        snipeTimeoutHandlerRef.current();
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [phase, snipeFeedback, snipeIdx, slowMoActive]);

  const handleSnipeChoice = useCallback(
    (laneIdx: number, isHeadshot = false) => {
      if (
        !currentSnipeWord ||
        !currentSnipeItem ||
        !currentSnipeQuestion ||
        snipeFeedback ||
        empDisabledLanes.includes(laneIdx)
      ) {
        return;
      }
      if (laneIdx < 0 || laneIdx >= currentSnipeQuestion.options.length) return;

      const correctLane = currentSnipeQuestion.answerIndex;
      const ok = laneIdx === correctLane;
      const nextChecks = totalChecks + 1;
      const nextHits = firstTryHits + (ok ? 1 : 0);
      const nextCombo = ok ? combo + 1 : 0;
      const overdriveMul = nextCombo >= 3 ? 1.5 : 1;
      const headshotMul = ok && isHeadshot ? 2 : 1;
      const weaponMul = 1 + equippedWeapon.coinBonusPct / 100;
      const vaultMul = gameMode === 'extraction' ? VAULT_TIERS[Math.min(2, vaultTier)].mult : 1;
      const deltaCoins = ok
        ? Math.round((snipeTimeLeft >= 7.5 ? 65 : 45) * weaponMul * overdriveMul * headshotMul * vaultMul)
        : 0;

      setTotalChecks(nextChecks);
      setFirstTryHits(nextHits);
      setSnipeFeedback({
        ok,
        headshot: ok && isHeadshot,
        chosenIdx: laneIdx,
        correctWord: currentSnipeWord,
        question: currentSnipeQuestion,
        coinsDelta: deltaCoins,
      });

      SFX.weaponFire(equippedWeapon.soundProfile ?? equippedWeapon.modelVariant ?? equippedWeapon.archetype);
      emitRangeShot(laneIdx, ok, {
        headshot: ok && isHeadshot,
        overdrive: nextCombo >= 3,
        revealCorrectLane: ok ? undefined : correctLane,
      });

      let nextQueue = snipeQueue;
      if (ok) {
        setCombo(nextCombo);
        setEarnedCoins((c) => c + deltaCoins);
        if (gameMode === 'extraction') {
          setExtractionBag((b) => b + deltaCoins);
        }
        if (gameMode === 'siege' && (isHeadshot || nextCombo >= 3)) {
          setBaseHp((hp) => Math.min(100, hp + 5));
        }
        if (gameMode === 'tower') {
          setTowerHpPct((hp) => Math.max(0, hp - 8));
          setUltCharge((u) => Math.min(100, u + (isHeadshot ? 45 : 34)));
        }
        if (isHeadshot) setHeadshotCount((h) => h + 1);
        SFX.hit(isHeadshot ? nextCombo + 3 : nextCombo);
        triggerKillstreak(nextCombo, isHeadshot);
        recordConceptTransferPass(accountId, {
          conceptId: currentSnipeWord.id,
          conceptType: 'vocab',
          modalityOrFormat: currentSnipeQuestion.modality,
          fingerprint: currentSnipeQuestion.fingerprint,
          isIsomorphicRetest: Boolean(currentSnipeItem.isIsomorphicRetest),
        });
        // Reinforce pronunciation right AFTER answering silent modalities!
        if (currentSnipeQuestion.silentBeforeAnswer) {
          speakEnglish(currentSnipeWord.word, state.speechRate);
        }
      } else {
        setCombo(0);
        applyDamagePenalty(laneIdx, false);
        setMissedWordIds((prev) =>
          prev.includes(currentSnipeWord.id) ? prev : [...prev, currentSnipeWord.id]
        );
        // NEVER verbatim replay! Synthesize a fresh isomorphic transfer retest 2-3 items ahead
        const pool = unitWords.length >= 4 ? unitWords : activeVocabPool;
        const isomorphicQ = buildIsomorphicVocabRetest(
          currentSnipeWord,
          pool,
          currentSnipeQuestion.modality,
          {
            missedAnswerIndex: currentSnipeQuestion.answerIndex,
            fallbackPool: activeVocabPool,
            accountId,
          }
        );
        const isomorphicItem: TransferCombatItem = {
          word: currentSnipeWord,
          question: isomorphicQ,
          isIsomorphicRetest: true,
        };
        nextQueue = [...snipeQueue];
        const insertAt = Math.min(nextQueue.length, snipeIdx + 3);
        nextQueue.splice(insertAt, 0, isomorphicItem);
        setSnipeQueue(nextQueue);
        SFX.ricochet();
        SFX.damage();
        speakEnglish(currentSnipeWord.word, state.speechRate);
      }

      // Coins are accumulated in earnedCoins and paid ONCE in finishSquad (prevents 2x double-payment!)
      onRecordAnswer({
        dimension: 'vocab',
        correct: ok,
        vocabId: currentSnipeWord.id,
        vocabMode: PRODUCTIVE_VOCAB_MODALITIES.includes(currentSnipeQuestion.modality)
          ? 'spelling'
          : 'recognition',
        vocabModality: currentSnipeQuestion.modality,
        isIsomorphicRetest: Boolean(currentSnipeItem.isIsomorphicRetest),
        coinsBonus: 0,
      });

      const advanceSnipeNow = () => {
        stopSpeech();
        const nextIdx = snipeIdx + 1;
        const nextItem = nextQueue[nextIdx];
        if (!nextItem) {
          enterSpellPhase(squadWords);
        } else {
          setSnipeIdx(nextIdx);
          setSnipeFeedback(null);
          setEmpDisabledLanes([]);
          snipeTimeLeftRef.current = SNIPE_TIME_LIMIT;
          setSnipeTimeLeft(SNIPE_TIME_LIMIT);
          // Speak ONLY when next modality allows audio before answer (en2zh / audio_only)!
          if (!nextItem.question.silentBeforeAnswer && nextItem.question.audioText) {
            speakEnglish(nextItem.question.audioText, state.speechRate);
          }
        }
      };

      if (snipeTimerRef.current) {
        window.clearTimeout(snipeTimerRef.current);
        snipeTimerRef.current = null;
      }
      if (ok) {
        pendingSnipeNextRef.current = null;
        snipeTimerRef.current = window.setTimeout(advanceSnipeNow, 750);
      } else {
        // Hold wrong-answer review until the student clicks "我记住了，继续" (or presses Space/Enter)!
        pendingSnipeNextRef.current = advanceSnipeNow;
      }
    },
    [
      currentSnipeWord,
      currentSnipeItem,
      currentSnipeQuestion,
      snipeFeedback,
      empDisabledLanes,
      totalChecks,
      firstTryHits,
      snipeTimeLeft,
      combo,
      equippedWeapon,
      gameMode,
      vaultTier,
      emitRangeShot,
      triggerKillstreak,
      applyDamagePenalty,
      accountId,
      state.speechRate,
      onRecordAnswer,
      snipeIdx,
      snipeQueue,
      enterSpellPhase,
      squadWords,
      unitWords,
      activeVocabPool,
    ]
  );

  // ==================== PHASE 3: 3D ARMORED CORE / MOTHERSHIP / VAULT / TURRET PRECISION SPELLING CHOICE ====================
  const advanceSpell = useCallback(
    (nextQueue: SpellQueueItem[], currentChecks: number, currentHits: number, currentCoins: number) => {
      const nextIdx = spellIdx + 1;
      if (nextIdx >= nextQueue.length) {
        if (gameMode === 'extraction') {
          setVaultBreached(true);
          SFX.craft();
        }
        if (isBossRun) {
          if (gameMode === 'extraction') {
            enterExtractDecision(currentHits, currentChecks, currentCoins);
          } else {
            finishSquad(currentHits, currentChecks, currentCoins);
          }
        } else {
          if (gameMode === 'extraction') {
            showCallout('金库密码门已爆破!', '清除 50M 追兵即可搜刮大红撤离！', 'gold', 2200);
          }
          enterContextPhase(squadWords);
        }
      } else {
        const nextEntry = nextQueue[nextIdx];
        const built = buildBalancedSpellingRound(nextEntry.word, nextEntry.prevAnswerIdx);
        setSpellIdx(nextIdx);
        setSpellChoiceOptions(built.options);
        setSpellAnswerIdx(built.answerIndex);
        setShowHintLevel(0);
        setSpellFeedback(null);
      }
    },
    [
      spellIdx,
      gameMode,
      isBossRun,
      enterExtractDecision,
      finishSquad,
      showCallout,
      enterContextPhase,
      squadWords,
      buildBalancedSpellingRound,
    ]
  );

  const handleSpellChoice = useCallback(
    (choiceIdx: number) => {
      if (!currentSpellWord || !currentSpellItem || spellFeedback) return;
      const pickedWord = spellChoiceOptions[choiceIdx];
      if (!pickedWord) return;

      const target = currentSpellWord;
      const ok = choiceIdx === spellAnswerIdx;
      const nextChecks = totalChecks + 1;
      const nextHits = firstTryHits + (ok ? 1 : 0);
      const nextCombo = ok ? combo + 1 : 0;
      const overdriveMul = nextCombo >= 3 ? 1.5 : 1;
      const bonusMul = 1 + equippedWeapon.coinBonusPct / 100;
      const vaultMul = gameMode === 'extraction' ? VAULT_TIERS[Math.min(2, vaultTier)].mult : 1;
      const deltaCoins = ok
        ? Math.round((showHintLevel === 0 ? 90 : 60) * bonusMul * overdriveMul * vaultMul)
        : 0;
      const nextCoins = earnedCoins + deltaCoins;

      setTotalChecks(nextChecks);
      setFirstTryHits(nextHits);

      SFX.weaponFire(equippedWeapon.soundProfile ?? equippedWeapon.modelVariant ?? equippedWeapon.archetype);
      emitRangeShot(-1, ok, { overdrive: ok && nextCombo >= 3 });

      if (ok) {
        setCombo(nextCombo);
        setEarnedCoins(nextCoins);
        if (gameMode === 'extraction') {
          setExtractionBag((b) => b + deltaCoins);
        }
        if (gameMode === 'tower') {
          setTowerHpPct((hp) => Math.max(0, hp - 18));
          setUltCharge((u) => Math.min(100, u + 34));
        }
        SFX.hit(Math.max(4, nextCombo + 1));
        triggerKillstreak(nextCombo);
        speakEnglish(target.word, state.speechRate);

        recordConceptTransferPass(accountId, {
          conceptId: target.id,
          conceptType: 'vocab',
          modalityOrFormat: 'zh2en',
          fingerprint: `spell:${target.id}:slot${spellAnswerIdx}`,
          isIsomorphicRetest: Boolean(currentSpellItem.isIsomorphicRetest),
        });

        const hitVerb =
          gameMode === 'siege'
            ? '母舰护盾击穿！'
            : gameMode === 'extraction'
              ? '金库锁芯破译！'
              : gameMode === 'tower'
                ? '敌塔重创 -18%！'
                : '穿甲击爆！';
        setSpellFeedback({
          ok: true,
          pickedIdx: choiceIdx,
          correctIdx: spellAnswerIdx,
          message: `${hitVerb} ${target.word} ${target.ipa} (+${deltaCoins} 币)`,
          word: target,
        });
        // Coins are paid ONCE at squad settlement (prevents 2x double-payment!)
        onRecordAnswer({
          dimension: 'vocab',
          correct: true,
          vocabId: target.id,
          vocabMode: 'spelling',
          vocabModality: 'zh2en',
          isIsomorphicRetest: Boolean(currentSpellItem.isIsomorphicRetest),
          coinsBonus: 0,
        });
        if (spellTimerRef.current) window.clearTimeout(spellTimerRef.current);
        pendingSpellNextRef.current = null;
        spellTimerRef.current = window.setTimeout(() => {
          advanceSpell(spellQueue, nextChecks, nextHits, nextCoins);
        }, 750);
      } else {
        setCombo(0);
        applyDamagePenalty(0, false);
        SFX.ricochet();
        SFX.damage();
        setMissedWordIds((prev) => (prev.includes(target.id) ? prev : [...prev, target.id]));
        const alreadyQueuedLater = spellQueue
          .slice(spellIdx + 1)
          .some((item) => item.word.id === target.id);
        let nextQueue = spellQueue;
        if (!alreadyQueuedLater) {
          // Schedule fresh distractor + anti-repeat slot variant 2-3 items ahead!
          nextQueue = [...spellQueue];
          const insertAt = Math.min(nextQueue.length, spellIdx + 3);
          nextQueue.splice(insertAt, 0, {
            word: target,
            isIsomorphicRetest: true,
            prevAnswerIdx: spellAnswerIdx,
          });
          setSpellQueue(nextQueue);
        }
        setSpellFeedback({
          ok: false,
          pickedIdx: choiceIdx,
          correctIdx: spellAnswerIdx,
          message: `装甲弹开！正确拼写：${target.word} ${target.ipa}（${target.zh}）｜音节：${splitSyllables(target.word).join(' · ')}｜${target.tip}（已安排异构复测）`,
          word: target,
        });
        speakEnglish(target.word, state.speechRate);
        onRecordAnswer({
          dimension: 'vocab',
          correct: false,
          vocabId: target.id,
          vocabMode: 'spelling',
          vocabModality: 'zh2en',
          isIsomorphicRetest: Boolean(currentSpellItem.isIsomorphicRetest),
          wrongBounty: {
            sourceType: 'vocab',
            sector: target.sector,
            prompt: `精准拼写选配：${target.zh} (${target.pos})`,
            userAnswer: pickedWord,
            correctAnswer: target.word,
            options: spellChoiceOptions,
            ruleOrTip: `音节拆分：${splitSyllables(target.word).join(' · ')}｜常考：${target.tip}`,
            rewardCoins: 350,
            wordId: target.id,
            modality: 'zh2en',
          },
        });
        if (spellTimerRef.current) {
          window.clearTimeout(spellTimerRef.current);
          spellTimerRef.current = null;
        }
        // Hold wrong-answer spelling explanation until student clicks "我记住了，继续" (or Space/Enter)!
        pendingSpellNextRef.current = () => {
          advanceSpell(nextQueue, nextChecks, nextHits, nextCoins);
        };
      }
    },
    [
      currentSpellWord,
      currentSpellItem,
      spellFeedback,
      spellChoiceOptions,
      spellAnswerIdx,
      totalChecks,
      firstTryHits,
      combo,
      equippedWeapon,
      gameMode,
      vaultTier,
      showHintLevel,
      earnedCoins,
      emitRangeShot,
      triggerKillstreak,
      accountId,
      state.speechRate,
      onRecordAnswer,
      advanceSpell,
      spellQueue,
      applyDamagePenalty,
      spellIdx,
    ]
  );

  // ==================== PHASE 4: 50M 3D SNIPER SCOPE TRANSFER VERIFICATION ====================
  const handleContextChoice = (laneIdx: number, isHeadshot = false) => {
    if (
      !currentContextWord ||
      !currentContextItem ||
      !currentContextQuestion ||
      contextFeedback ||
      empDisabledLanes.includes(laneIdx)
    ) {
      return;
    }
    if (laneIdx < 0 || laneIdx >= currentContextQuestion.options.length) return;

    const correctLane = currentContextQuestion.answerIndex;
    const ok = laneIdx === correctLane;
    const nextChecks = totalChecks + 1;
    const nextHits = firstTryHits + (ok ? 1 : 0);
    const nextCombo = ok ? combo + 1 : 0;
    const overdriveMul = nextCombo >= 3 ? 1.5 : 1;
    const headshotMul = ok && isHeadshot ? 2 : 1;
    const weaponMul = 1 + equippedWeapon.coinBonusPct / 100;
    const vaultMul = gameMode === 'extraction' ? VAULT_TIERS[Math.min(2, vaultTier)].mult : 1;
    const deltaCoins = ok ? Math.round(75 * weaponMul * overdriveMul * headshotMul * vaultMul) : 0;
    const nextCoins = earnedCoins + deltaCoins;

    setTotalChecks(nextChecks);
    setFirstTryHits(nextHits);
    setContextFeedback({
      ok,
      headshot: ok && isHeadshot,
      chosenIdx: laneIdx,
      correctWord: currentContextWord,
      question: currentContextQuestion,
      coinsDelta: deltaCoins,
    });

    SFX.weaponFire(equippedWeapon.soundProfile ?? equippedWeapon.modelVariant ?? equippedWeapon.archetype);
    emitRangeShot(laneIdx, ok, {
      headshot: ok && isHeadshot,
      overdrive: nextCombo >= 3,
      revealCorrectLane: ok ? undefined : correctLane,
    });

    let nextQueue = contextQueue;
    if (ok) {
      setCombo(nextCombo);
      setEarnedCoins(nextCoins);
      if (gameMode === 'extraction') {
        setExtractionBag((b) => b + deltaCoins);
      }
      if (gameMode === 'tower') {
        setTowerHpPct((hp) => Math.max(0, hp - 12));
        setUltCharge((u) => Math.min(100, u + (isHeadshot ? 45 : 34)));
      }
      if (isHeadshot) setHeadshotCount((h) => h + 1);
      SFX.hit(isHeadshot ? nextCombo + 4 : nextCombo + 2);
      triggerKillstreak(nextCombo, isHeadshot);
      recordConceptTransferPass(accountId, {
        conceptId: currentContextWord.id,
        conceptType: 'vocab',
        modalityOrFormat: currentContextQuestion.modality,
        fingerprint: currentContextQuestion.fingerprint,
        isIsomorphicRetest: Boolean(currentContextItem.isIsomorphicRetest),
      });
      speakEnglish(currentContextWord.example, state.speechRate);
    } else {
      setCombo(0);
      applyDamagePenalty(laneIdx, false);
      setMissedWordIds((prev) =>
        prev.includes(currentContextWord.id) ? prev : [...prev, currentContextWord.id]
      );
      // Schedule an unseen isomorphic transfer retest 2-3 items ahead (zero verbatim replay!)
      const pool = unitWords.length >= 4 ? unitWords : activeVocabPool;
      const alreadyRetestedLater = contextQueue
        .slice(contextIdx + 1)
        .some((item) => item.word.id === currentContextWord.id);
      if (!alreadyRetestedLater) {
        const isomorphicQ = buildIsomorphicVocabRetest(
          currentContextWord,
          pool,
          currentContextQuestion.modality,
          {
            missedAnswerIndex: currentContextQuestion.answerIndex,
            fallbackPool: activeVocabPool,
            accountId,
          }
        );
        nextQueue = [...contextQueue];
        const insertAt = Math.min(nextQueue.length, contextIdx + 3);
        nextQueue.splice(insertAt, 0, {
          word: currentContextWord,
          question: isomorphicQ,
          isIsomorphicRetest: true,
        });
        setContextQueue(nextQueue);
      }
      SFX.ricochet();
      SFX.damage();
      speakEnglish(currentContextWord.example, state.speechRate);
    }

    // Coins are accumulated in earnedCoins and paid ONCE in finishSquad (prevents 2x double-payment!)
    onRecordAnswer({
      dimension: 'vocab',
      correct: ok,
      vocabId: currentContextWord.id,
      vocabMode: PRODUCTIVE_VOCAB_MODALITIES.includes(currentContextQuestion.modality)
        ? 'spelling'
        : 'recognition',
      vocabModality: currentContextQuestion.modality,
      isIsomorphicRetest: Boolean(currentContextItem.isIsomorphicRetest),
      coinsBonus: 0,
    });

    const advanceContextNow = () => {
      stopSpeech();
      const nextIdx = contextIdx + 1;
      const nextItem = nextQueue[nextIdx];
      if (!nextItem) {
        if (gameMode === 'extraction') {
          enterExtractDecision(nextHits, nextChecks, nextCoins);
        } else {
          finishSquad(nextHits, nextChecks, nextCoins);
        }
      } else {
        setContextIdx(nextIdx);
        setContextFeedback(null);
        setEmpDisabledLanes([]);
        if (!nextItem.question.silentBeforeAnswer && nextItem.question.audioText) {
          speakEnglish(nextItem.question.audioText, state.speechRate);
        }
      }
    };

    if (contextTimerRef.current) {
      window.clearTimeout(contextTimerRef.current);
      contextTimerRef.current = null;
    }
    if (ok) {
      pendingContextNextRef.current = null;
      contextTimerRef.current = window.setTimeout(advanceContextNow, 820);
    } else {
      // Hold wrong-answer context review until student clicks "我记住了，继续" (or Space/Enter)!
      pendingContextNextRef.current = advanceContextNow;
    }
  };

  // Hotkeys: 1-4 shoot, Q = EMP Blast, E = Bullet Time, R = Orbital Ultimate, Space/Enter = Confirm wrong-answer review or Brief Next
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        if (quickChargeSlot) {
          setQuickChargeSlot(null);
          return;
        }
        if (opsDrawerTab) {
          setOpsDrawerTab(null);
          return;
        }
        if (showModeStageSheet) {
          setShowModeStageSheet(false);
          return;
        }
      }
      if (
        activeTrial ||
        showArsenal ||
        showWordPicker ||
        showRecordModal ||
        showK12Modal ||
        isDailyPlanOpen ||
        showEnvModal ||
        showTournamentModal ||
        showGachaModal ||
        Boolean(gadgetDockTab) ||
        Boolean(opsDrawerTab) ||
        showModeStageSheet ||
        Boolean(quickChargeSlot)
      ) {
        return;
      }

      if ((e.code === 'Space' || e.key === 'Enter') && phase === 'snipe' && snipeFeedback && !snipeFeedback.ok) {
        e.preventDefault();
        proceedAfterSnipeFeedback();
        return;
      }
      if ((e.code === 'Space' || e.key === 'Enter') && phase === 'spell' && spellFeedback && !spellFeedback.ok) {
        e.preventDefault();
        proceedAfterSpellFeedback();
        return;
      }
      if ((e.code === 'Space' || e.key === 'Enter') && phase === 'context' && contextFeedback && !contextFeedback.ok) {
        e.preventDefault();
        proceedAfterContextFeedback();
        return;
      }

      if (phase === 'brief' && e.code === 'Space') {
        e.preventDefault();
        if (briefIdx + 1 < squadWords.length) {
          const next = briefIdx + 1;
          setBriefIdx(next);
          SFX.loadBullet();
          emitRangeShot(-1, true, { loadMag: true });
          speakEnglish(squadWords[next].word, state.speechRate);
        } else {
          enterSnipePhase(squadWords);
        }
        return;
      }
      if (
        gameMode === 'tower' &&
        ultCharge >= 100 &&
        (phase === 'snipe' || phase === 'spell' || phase === 'context') &&
        (e.key === 'r' || e.key === 'R')
      ) {
        e.preventDefault();
        activateOrbitalUlt();
        return;
      }
      if ((phase === 'snipe' || phase === 'context') && (e.key === 'q' || e.key === 'Q')) {
        e.preventDefault();
        activateEmpSkill();
        return;
      }
      if ((phase === 'snipe' || phase === 'context') && (e.key === 'e' || e.key === 'E')) {
        e.preventDefault();
        activateSlowMoSkill();
        return;
      }
      if (phase === 'snipe' && !snipeFeedback && currentSnipeQuestion && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (idx < currentSnipeQuestion.options.length) handleSnipeChoice(idx, false);
      }
      if (phase === 'spell' && !spellFeedback && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (spellChoiceOptions[idx]) handleSpellChoice(idx);
      }
      if (phase === 'context' && !contextFeedback && currentContextQuestion && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (idx < currentContextQuestion.options.length) handleContextChoice(idx, false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Compute live 3D mode, target plates, and armor integrity for the persistent 3D WebGL stage
  const range3DMode: Range3DMode =
    phase === 'map' || phase === 'roam_arena'
      ? showArsenal
        ? 'armory'
        : 'lobby'
      : phase === 'summary'
        ? 'victory'
        : phase;

  const active3DTargets = useMemo(() => {
    if (phase === 'snipe' && currentSnipeQuestion) {
      return currentSnipeQuestion.options.map((optText, idx) => ({
        id: `${currentSnipeQuestion.id}-${idx}`,
        word: optText,
        destroyed: Boolean(snipeFeedback?.ok && snipeFeedback.chosenIdx === idx),
        empDisabled: empDisabledLanes.includes(idx),
      }));
    }
    if (phase === 'context' && currentContextQuestion) {
      return currentContextQuestion.options.map((optText, idx) => ({
        id: `${currentContextQuestion.id}-${idx}`,
        word: optText,
        destroyed: Boolean(contextFeedback?.ok && contextFeedback.chosenIdx === idx),
        empDisabled: empDisabledLanes.includes(idx),
      }));
    }
    return [];
  }, [phase, currentSnipeQuestion, snipeFeedback, currentContextQuestion, contextFeedback, empDisabledLanes]);

  const armorPct = useMemo(() => {
    if (phase !== 'spell' || !currentSpellWord) return 100;
    if (spellFeedback?.ok) return 0;
    return showHintLevel === 0 ? 100 : showHintLevel === 1 ? 75 : 50;
  }, [phase, currentSpellWord, spellFeedback, showHintLevel]);

  const activeMpBlaster = mpLearning ? getMpSafeBlasterInfo(activeRangeWeapon.id) : null;
  const equippedMpBlaster = mpLearning ? getMpSafeBlasterInfo(equippedWeapon.id) : null;
  const activeModeLabel = mpLearning ? MP_SAFE_MODE_MAP[gameMode].label : activeGameMeta.label;
  const activeModeCta = mpLearning ? MP_SAFE_MODE_MAP[gameMode].ctaLabel : activeGameMeta.ctaLabel;
  const activeModeHint = mpLearning ? MP_SAFE_MODE_MAP[gameMode].hint : activeGameMeta.hint;
  const contextTotalCount = Math.max(contextQueue.length, squadWords.length);

  const phaseTitleMap: Record<SquadPhase, string> = {
    map: showArsenal
      ? mpLearning
        ? '3D 星能校准台 · 360° 全息检视'
        : '3D 军械改枪台 · 360° 实景检视'
      : `${activeModeLabel} · 待命`,
    roam_arena: mpLearning ? '3D 星能词境 · 探索解码补给' : '3D 自由战场 · 击敌开箱摸金',
    brief: mpLearning
      ? `1/4 · 3D 词阵建档 (${briefIdx + 1}/${squadWords.length})`
      : `1/4 · 3D 装弹建档 (${briefIdx + 1}/${squadWords.length})`,
    snipe:
      gameMode === 'siege'
        ? `2/4 · 拦截俯冲无人机 (${snipeIdx + 1}/${snipeQueue.length})`
        : gameMode === 'extraction'
          ? mpLearning
            ? `2/4 · 星库信号破译 (${snipeIdx + 1}/${snipeQueue.length})`
            : `2/4 · 金库伏击战 (${snipeIdx + 1}/${snipeQueue.length})`
          : gameMode === 'tower'
            ? mpLearning
              ? `2/4 · 净化机甲矩阵 (${snipeIdx + 1}/${snipeQueue.length})`
              : `2/4 · 清剿机甲兵线 (${snipeIdx + 1}/${snipeQueue.length})`
            : mpLearning
              ? `2/4 · 3D 星能精准共振 (${snipeIdx + 1}/${snipeQueue.length})`
              : `2/4 · 3D 实弹清靶 (${snipeIdx + 1}/${snipeQueue.length})`,
    spell:
      gameMode === 'siege'
        ? mpLearning
          ? `3/4 · 拼写能量选配 · 净化母舰 (${spellIdx + 1}/${spellQueue.length})`
          : `3/4 · 穿甲拼写选配 · 击坠母舰 (${spellIdx + 1}/${spellQueue.length})`
        : gameMode === 'extraction'
          ? `3/4 · 精准拼写选配 · 破译金库 (${spellIdx + 1}/${spellQueue.length})`
          : gameMode === 'tower'
            ? mpLearning
              ? `3/4 · 拼写能量选配 · 突破星塔 (${spellIdx + 1}/${spellQueue.length})`
              : `3/4 · 穿甲拼写选配 · 强攻敌塔 (${spellIdx + 1}/${spellQueue.length})`
            : `3/4 · 精准拼写选配 · 重甲核心 (${spellIdx + 1}/${spellQueue.length})`,
    context:
      gameMode === 'extraction'
        ? `4/4 · 50M 撤离掩护 (${contextIdx + 1}/${contextTotalCount})`
        : gameMode === 'tower'
          ? mpLearning
            ? `4/4 · 50M 能量总解 (${contextIdx + 1}/${contextTotalCount})`
            : `4/4 · 50M 推塔总攻 (${contextIdx + 1}/${contextTotalCount})`
          : mpLearning
            ? `4/4 · 50M 光学共振 (${contextIdx + 1}/${contextTotalCount})`
            : `4/4 · 50M 狙击 (${contextIdx + 1}/${contextTotalCount})`,
    extract_decision: mpLearning
      ? `${VAULT_TIERS[Math.min(2, vaultTier)].tag} · 星库光门已开启！`
      : `${VAULT_TIERS[Math.min(2, vaultTier)].tag} · 金库已爆开！`,
    summary:
      gameMode === 'roam'
        ? mpLearning
          ? '3D 星能探索安全撤离'
          : '3D 自由战场安全撤离'
        : gameMode === 'siege'
          ? mpLearning
            ? '星盾防线守护成功'
            : '基地防空守卫成功'
          : gameMode === 'extraction'
            ? mpLearning
              ? '星库秘境探索成功'
              : '苍穹大红撤离成功'
            : gameMode === 'tower'
              ? mpLearning
                ? '星辉突破 VICTORY'
                : '苍鹰推塔 VICTORY'
              : mpLearning
                ? '3D 星能词阵完成'
                : '3D 靶场突围完成',
  };

  const previewWeaponUnlock = evaluateGearUnlock(state, activeRangeWeapon.id);
  const previewOwned = previewWeaponUnlock.owned;
  const previewEquipped = state.equippedGear.weapon === activeRangeWeapon.id;
  const previewCanUnlock = previewWeaponUnlock.canUnlock;

  const briefWord = squadWords[briefIdx];
  const firstTryPct = totalChecks > 0 ? Math.round((firstTryHits / totalChecks) * 100) : 100;
  const snipeUrgency =
    phase === 'snipe' ? Math.max(0, Math.min(1, 1 - snipeTimeLeft / SNIPE_TIME_LIMIT)) : 0;

  const activeStageRec = state.campaignStages?.[activeStageDef.key];
  const activeStageNeedsClaim = Boolean(activeStageRec?.cleared && !activeStageRec.rewardClaimed);
  const claimableStage = activeStageNeedsClaim ? activeStageDef : unclaimedStageInUnit;
  const previewSkinGate = evaluateSkinUnlockGate(state, previewSkinId);
  const previewSkinOwned = previewSkinGate.owned;
  const previewSkinEquipped = (state.equippedSkin || 'default') === previewSkinId;

  const todayKey = getTodayKey();
  const dailyPlan = useMemo(
    () => computeDailyFullPlan(state, regionProfile, todayKey),
    [state, regionProfile, todayKey]
  );
  const readyParentDropCount = useMemo(
    () =>
      eco.parentDrops.filter(
        (d) => d.enabled && !d.claimedAt && evaluateParentDropProgress(d, eco, state).unlocked
      ).length,
    [eco, state]
  );
  const enabledParentDropsCount = eco.parentDrops.filter((d) => d.enabled && !d.claimedAt).length;
  const totalGadgetCount = Object.values(eco.gadgetStock).reduce((sum, n) => sum + (n || 0), 0);
  const opsPrepBadgeCount = readyParentDropCount + gachaState.keys + warehousePendingCount;
  const orderedCombatGadgets = useMemo(
    () =>
      [...TACTICAL_GADGETS].sort((a, b) => {
        const qa = (eco.gadgetStock[a.id] || 0) > 0 ? 1 : 0;
        const qb = (eco.gadgetStock[b.id] || 0) > 0 ? 1 : 0;
        return qb - qa;
      }),
    [eco.gadgetStock]
  );
  const stageTheme = STAGE_WAR_MACHINE_THEMES[activeStage];
  const curMapSpec = getDeltaMapSpec(envPrefs.mapId);
  const curWeatherSpec = getDeltaWeatherSpec(envPrefs.weatherId);
  const curVehicleSpec = getDeltaVehicleSpec(envPrefs.vehicleId);
  const envMasteryRecord = useMemo(() => {
    void showEnvModal;
    void envUnlockTick;
    return loadMasteryCertRecord(accountId);
  }, [accountId, showEnvModal, envUnlockTick]);
  const envGemTotal = useMemo(() => {
    void showEnvModal;
    void envUnlockTick;
    return getGemSummary(accountId).totalCount;
  }, [accountId, showEnvModal, envUnlockTick]);
  const filteredArmoryWeapons = useMemo(
    () =>
      weaponCategoryFilter === 'all'
        ? TACTICAL_WEAPONS
        : TACTICAL_WEAPONS.filter((w) => w.category === weaponCategoryFilter),
    [weaponCategoryFilter]
  );

  const activeDisplayDeltaSkinId: DeltaSkinId =
    phase === 'map' && showArsenal ? previewDeltaSkinId : cosmetics.equippedSkin;
  const activeDisplayCharmId: WeaponCharmId =
    phase === 'map' && showArsenal ? previewCharmId : cosmetics.equippedCharm;
  const activeDisplaySprayId: WeaponSprayId =
    phase === 'map' && showArsenal ? previewSprayId : cosmetics.equippedSpray;

  const previewDeltaSkinSpec = getDeltaSkinSpec(previewDeltaSkinId);
  const previewDeltaSkinEval = evaluateCosmeticUnlock(state, eco, previewDeltaSkinSpec, cosmetics);
  const previewDeltaSkinEquipped = cosmetics.equippedSkin === previewDeltaSkinSpec.id;

  const previewCharmSpec = getWeaponCharmSpec(previewCharmId);
  const previewCharmEval = evaluateCosmeticUnlock(state, eco, previewCharmSpec, cosmetics);
  const previewCharmEquipped = cosmetics.equippedCharm === previewCharmSpec.id;

  const previewSpraySpec = getWeaponSpraySpec(previewSprayId);
  const previewSprayEval = evaluateCosmeticUnlock(state, eco, previewSpraySpec, cosmetics);
  const previewSprayEquipped = cosmetics.equippedSpray === previewSpraySpec.id;

  const handleEquipOrUnlockDeltaSkin = () => {
    if (!previewDeltaSkinEval.unlocked) return;
    const isExcalibur =
      previewDeltaSkinSpec.id === 'excalibur_angel' ||
      previewDeltaSkinSpec.id === 'excalibur_demon';
    if (isExcalibur) SFX.excaliburUnsheathe();
    else SFX.reloadWeapon();
    const nextUnlocked = cosmetics.unlockedSkins.includes(previewDeltaSkinSpec.id)
      ? cosmetics.unlockedSkins
      : [...cosmetics.unlockedSkins, previewDeltaSkinSpec.id];
    onUpdateCosmetics({
      ...cosmetics,
      unlockedSkins: nextUnlocked,
      equippedSkin: previewDeltaSkinSpec.id,
    });
    if (
      previewDeltaSkinSpec.legacySkinId === 'default' ||
      state.unlockedSkins.includes(previewDeltaSkinSpec.legacySkinId)
    ) {
      onEquipSkin(previewDeltaSkinSpec.legacySkinId);
    }
  };

  const handleEquipOrUnlockCharm = () => {
    if (!previewCharmEval.unlocked) return;
    SFX.reloadWeapon();
    const nextUnlocked = cosmetics.unlockedCharms.includes(previewCharmSpec.id)
      ? cosmetics.unlockedCharms
      : [...cosmetics.unlockedCharms, previewCharmSpec.id];
    onUpdateCosmetics({
      ...cosmetics,
      unlockedCharms: nextUnlocked,
      equippedCharm: previewCharmSpec.id,
    });
  };

  const handleEquipOrUnlockSpray = () => {
    if (!previewSprayEval.unlocked) return;
    SFX.reloadWeapon();
    const nextUnlocked = cosmetics.unlockedSprays.includes(previewSpraySpec.id)
      ? cosmetics.unlockedSprays
      : [...cosmetics.unlockedSprays, previewSpraySpec.id];
    onUpdateCosmetics({
      ...cosmetics,
      unlockedSprays: nextUnlocked,
      equippedSpray: previewSpraySpec.id,
    });
  };

  const roamSpellWordIds = useMemo(() => {
    const ids = new Set<string>();
    for (const t of activeRoamTasks) {
      if (t.vocabId && (t.id.startsWith('t-sp-') || t.codename.includes('拼写'))) {
        ids.add(t.vocabId);
      }
    }
    return ids;
  }, [activeRoamTasks]);

  const roamVocabPracticeWords = useMemo(() => {
    const base = selectedWordsList.length > 0 ? selectedWordsList : unitWords;
    const unmastered = base.filter((w) => (state.vocabMastery[w.id]?.spellingHits || 0) === 0);
    const mastered = base.filter((w) => (state.vocabMastery[w.id]?.spellingHits || 0) > 0);
    return [...unmastered, ...mastered];
  }, [selectedWordsList, unitWords, state.vocabMastery]);

  const [roamGoldenPatterns, setRoamGoldenPatterns] = useState<
    Array<{ en: string; zh: string; ruleLabel: string; blocks: string }>
  >([]);

  useEffect(() => {
    if (phase !== 'roam_arena') return;
    let cancelled = false;
    const unitKey = activeRoamStageDef.sector.toLowerCase();
    const band = resolveGradeBand(curriculum.currentGrade);
    void import('../engine/parametricGrammarEngine')
      .then((mod) => {
        if (!cancelled) {
          setRoamGoldenPatterns(mod.getUnitGoldenSentences(unitKey, band));
        }
      })
      .catch(() => {
        // Offline fallback: roam arena runs cleanly with vocab words even without golden patterns
      });
    return () => {
      cancelled = true;
    };
  }, [phase, activeRoamStageDef.sector, curriculum.currentGrade]);

  const isRoamGrammarStage =
    activeRoamStageDef.stage === 3 && selectedWordsList.length === 0;

  const isRoamVocabPractice = useMemo(
    () =>
      !isRoamGrammarStage &&
      (activeRoamStageDef.stage === 1 ||
        activeRoamStageDef.stage === 2 ||
        selectedWordsList.length > 0 ||
        activeRoamTasks.some((t) => t.dimension === 'vocab')),
    [isRoamGrammarStage, activeRoamStageDef.stage, selectedWordsList.length, activeRoamTasks]
  );

  // Live v21 Cross-Skill 4-Slot Tactical Loadout & Daily Synergy state
  const activeGradeBand = useMemo(
    () => resolveGradeBand(curriculum.currentGrade),
    [curriculum.currentGrade]
  );
  const loadoutRefreshKey = `${accountId}:${loadoutTick}:${state.missionHistory.length}:${state.dimensionStats.grammar.total}:${state.dimensionStats.listening.total}:${state.dimensionStats.reading.total}:${state.dimensionStats.writing.total}`;
  const loadoutSnapshot = useMemo(() => {
    void loadoutRefreshKey;
    return {
      data: loadTacticalLoadout(accountId),
      bonuses: getLoadoutCombatBonuses(accountId),
      synergy: getDailySynergyStatus(accountId),
    };
  }, [accountId, loadoutRefreshKey]);
  const loadoutData = loadoutSnapshot.data;
  const loadoutBonuses = loadoutSnapshot.bonuses;
  const dailySynergy = loadoutSnapshot.synergy;

  // v22 Tactical Tech Unlock Summary & Unmissable Unit Final-Assault Funnel
  const techRefreshKey = `${accountId}:${techTick}:${loadoutRefreshKey}:${tournamentEvals.length}`;
  const techSummary = useMemo(() => {
    void techRefreshKey;
    return getTechUnlockSummary(accountId);
  }, [accountId, techRefreshKey]);

  const tournamentProgress = useMemo(() => {
    void techRefreshKey;
    return loadTournamentState(accountId);
  }, [accountId, techRefreshKey]);

  const unitPassThresholdPct = tournamentProgress.examConfig?.passScoreThreshold || 90;
  const unitFunnel = useMemo(
    () =>
      getUnitCampaignFunnelState(
        sector,
        tournamentProgress,
        unitPassThresholdPct,
        lobbyDrillStreak,
        dailySynergy.activeDimensions.length
      ),
    [sector, tournamentProgress, unitPassThresholdPct, lobbyDrillStreak, dailySynergy.activeDimensions.length]
  );

  const unitDraftStatus = useMemo(() => {
    void techRefreshKey;
    return getUnitMissionDraftStatus(accountId, sector);
  }, [accountId, sector, techRefreshKey]);

  const nextSecretGem = useMemo(() => {
    void techRefreshKey;
    return getNextLockedSecretGem(accountId);
  }, [accountId, techRefreshKey]);

  const launchUnitMission = useCallback(
    (targetSector: SectorId = sector) => {
      SFX.click();
      setOpsDrawerTab(null);
      setShowModeStageSheet(false);
      setShowTechTreeModal(false);
      if (onOpenUnitFullMission) {
        onOpenUnitFullMission(targetSector);
      } else if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('apex-open-unit-mission', { detail: { sectorId: targetSector } })
        );
      }
    },
    [onOpenUnitFullMission, sector]
  );

  const triggerLocalTechUnlock = useCallback(
    (skill: TacticalTechSkillKey) => {
      const newlyUnlocked = recordTechLearningUnlock(accountId, skill);
      setTechTick((n) => n + 1);
      if (newlyUnlocked) {
        SFX.attachmentInstall();
        showCallout(
          mpLearning ? `新能力已解锁：${newlyUnlocked.mpName}` : `新战术功能已解锁：${newlyUnlocked.name}`,
          mpLearning ? newlyUnlocked.mpBenefit : newlyUnlocked.benefit,
          'gold',
          2800
        );
      }
      onTechSkillCompleted?.(skill);
    },
    [accountId, mpLearning, onTechSkillCompleted, showCallout]
  );

  const lobbyScopeKey = `${accountId}:${sector}:${curriculum.edition}:${curriculum.currentGrade}:${curriculum.currentSemester}`;

  const buildNextLobbyDrillRound = useCallback(
    (
      avoidWordId?: string,
      avoidCorrectIdx?: number,
      angleStep = 0,
      deterministicSeed?: number
    ) => {
      const srcPool = unitWords.length >= 4 ? unitWords : activeVocabPool;
      const pool = srcPool.length >= 4 ? srcPool : VOCAB_LIST;
      const unmastered = pool.filter(
        (w) => w.id !== avoidWordId && (state.vocabMastery[w.id]?.recognitionHits || 0) < 2
      );
      const candidates =
        unmastered.length > 0 ? unmastered : pool.filter((w) => w.id !== avoidWordId);
      const pickPool = candidates.length > 0 ? candidates : pool;
      const pickIdx =
        typeof deterministicSeed === 'number'
          ? Math.abs(deterministicSeed) % pickPool.length
          : Math.floor(Math.random() * pickPool.length);
      const targetWord = pickPool[pickIdx] || pool[0];
      const safeStep = ((angleStep % LOBBY_RANGE_ANGLES.length) + LOBBY_RANGE_ANGLES.length) % LOBBY_RANGE_ANGLES.length;
      const angle = LOBBY_RANGE_ANGLES[safeStep];
      const distractorModality: VocabModality =
        angle === 'audio_only' ? 'audio_only' : angle === 'context_cloze' ? 'context_cloze' : 'zh2en';
      const distractors = pickSmartVocabDistractors(targetWord, pool, 3, {
        modality: distractorModality,
        fallbackPool: activeVocabPool,
        seed: deterministicSeed,
      });
      const rawOptions = [targetWord, ...distractors];
      const sh = shuffleOptionsBalanced(
        rawOptions.map((w) => w.word),
        0,
        `lobby-range:${sector}:${targetWord.id}:${angle}`,
        { avoidAnswerIndex: avoidCorrectIdx, seed: deterministicSeed }
      );
      const options = sh.originalOptionOrder.map((origIdx) => rawOptions[origIdx] || targetWord);
      const promptSeed =
        typeof deterministicSeed === 'number'
          ? (Math.abs(Math.floor(deterministicSeed)) + 1) * 6
          : undefined;
      const promptBundle = buildLobbyAnglePrompt(targetWord, angle, mpLearning, promptSeed);
      return {
        scopeKey: lobbyScopeKey,
        angle,
        angleStep: safeStep,
        promptText: promptBundle.promptText,
        contextSubCue: promptBundle.contextSubCue,
        matchedForm: promptBundle.matchedForm,
        targetWord,
        options,
        correctIdx: sh.answerIndex,
        revealLane: null,
        destroyedLane: null,
        feedback: null,
        feedbackKind: null,
        coinsAwarded: 0,
      };
    },
    [activeVocabPool, lobbyScopeKey, mpLearning, sector, state.vocabMastery, unitWords]
  );

  const defaultLobbyDrillRound = useMemo(() => {
    let h = 17;
    for (let i = 0; i < lobbyScopeKey.length; i += 1) {
      h = (h * 31 + lobbyScopeKey.charCodeAt(i)) | 0;
    }
    return buildNextLobbyDrillRound(undefined, undefined, 0, Math.abs(h) + 7);
  }, [buildNextLobbyDrillRound, lobbyScopeKey]);

  const activeLobbyDrillRound =
    lobbyDrillRound && lobbyDrillRound.scopeKey === lobbyScopeKey
      ? lobbyDrillRound
      : defaultLobbyDrillRound;

  const activeWordMasteryLv = useMemo(() => {
    void techRefreshKey;
    if (!activeLobbyDrillRound) return 0;
    return getConceptMasteryLevel(accountId, `vocab:${activeLobbyDrillRound.targetWord.id}`);
  }, [accountId, activeLobbyDrillRound, techRefreshKey]);

  // Track exact question presentation timestamp (for responseMs audit) & auto-speak on blind audio_only rounds
  const activeLobbyWordId = activeLobbyDrillRound?.targetWord.id || '';
  const activeLobbyWordText = activeLobbyDrillRound?.targetWord.word || '';
  const activeLobbyAngle = activeLobbyDrillRound?.angle;
  const activeLobbyFeedback = activeLobbyDrillRound?.feedback ?? null;

  useEffect(() => {
    if (phase !== 'map' || showArsenal || !activeLobbyWordId) return;
    if (activeLobbyFeedback !== null) return;
    lobbyDrillShownAtRef.current =
      typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (activeLobbyAngle === 'audio_only' && activeLobbyWordText) {
      speakEnglish(activeLobbyWordText, state.speechRate);
    }
  }, [
    phase,
    showArsenal,
    activeLobbyWordId,
    activeLobbyWordText,
    activeLobbyAngle,
    activeLobbyFeedback,
    state.speechRate,
  ]);

  useEffect(() => {
    return () => {
      if (lobbyDrillTimerRef.current !== null) {
        window.clearTimeout(lobbyDrillTimerRef.current);
        lobbyDrillTimerRef.current = null;
        stopSpeech();
      }
    };
  }, [lobbyScopeKey]);

  // Desktop `R` shortcut in Lobby opens 3-question Quick Ammo Reload modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'KeyR') return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (phase !== 'map' || showArsenal) return;
      if (
        showAmmoReloadModal ||
        showTechTreeModal ||
        Boolean(quickChargeSlot) ||
        Boolean(activeTrial) ||
        showWordPicker ||
        showEnvModal ||
        showK12Modal ||
        isDailyPlanOpen ||
        isGachaModalOpen ||
        Boolean(opsDrawerTab) ||
        showModeStageSheet
      ) {
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      e.preventDefault();
      SFX.click();
      setShowAmmoReloadModal(true);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    phase,
    showArsenal,
    showAmmoReloadModal,
    showTechTreeModal,
    quickChargeSlot,
    activeTrial,
    showWordPicker,
    showEnvModal,
    showK12Modal,
    isDailyPlanOpen,
    isGachaModalOpen,
    opsDrawerTab,
    showModeStageSheet,
  ]);

  const lobbyTargetLabels = useMemo(() => {
    if (!activeLobbyDrillRound) return [];
    return activeLobbyDrillRound.options.map((optWord, idx) => ({
      id: `lobby-${activeLobbyDrillRound.targetWord.id}-${idx}`,
      word: optWord.word,
      destroyed: activeLobbyDrillRound.destroyedLane === idx,
      empDisabled: false,
    }));
  }, [activeLobbyDrillRound]);

  const handleLobbyRangeShoot = useCallback(
    (idx: number, isHeadshot: boolean) => {
      const round = activeLobbyDrillRound;
      if (!round) return;
      if (round.revealLane !== null || round.destroyedLane !== null) return;
      if (lobbyAmmo <= 0) {
        SFX.ammoEmpty();
        showCallout(
          mpLearning ? '晶匣已空' : '弹匣空仓！',
          mpLearning ? '完成 3 题快速充能立即满格' : '完成 3 题快速压弹立即满匣上弹',
          'danger',
          1800
        );
        setShowAmmoReloadModal(true);
        return;
      }

      const nowTs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const responseMs =
        lobbyDrillShownAtRef.current > 0
          ? Math.max(0, Math.round(nowTs - lobbyDrillShownAtRef.current))
          : 2000;

      const nextAmmo = Math.max(0, lobbyAmmo - 1);
      setLobbyAmmo(nextAmmo);
      if (nextAmmo === 0) {
        setLobbyOvercharge(false);
      }

      const target = round.targetWord;
      const isHit = idx === round.correctIdx;
      const nextAngleStep = (round.angleStep + 1) % LOBBY_RANGE_ANGLES.length;
      const recordModality: VocabModality =
        round.angle === 'audio_only'
          ? 'audio_only'
          : round.angle === 'context_cloze'
            ? 'context_cloze'
            : 'zh2en';

      // Log 4-angle True Mastery cognitive transfer evidence with exact reaction latency
      recordTrueMasteryEvidence(accountId, {
        conceptKey: `vocab:${target.id}`,
        conceptLabel: target.word,
        modality: round.angle,
        isCorrect: isHit,
        responseMs,
      });
      setTechTick((n) => n + 1);

      // This handler owns target judgment. Free shots play directly in the 3D scene.
      SFX.weaponFire(activeRangeWeapon.soundProfile ?? activeRangeWeapon.modelVariant ?? activeRangeWeapon.archetype);
      emitRangeShot(idx, isHit, {
        headshot: isHit && isHeadshot,
        revealCorrectLane: isHit ? undefined : round.correctIdx,
      });

      if (isHit) {
        setLobbyHits((h) => h + 1);
        if (isHeadshot) {
          setLobbyHeadshots((hs) => hs + 1);
        }
        const nextStreak = lobbyDrillStreak + 1;
        setLobbyDrillStreak(nextStreak);
        if (isHeadshot) SFX.headshot();
        else SFX.hit(Math.min(8, nextStreak));

        const baseReward = isHeadshot || lobbyOvercharge ? 40 : 25;
        const isFiveStreakBurst = nextStreak > 0 && nextStreak % 5 === 0;
        const totalCoins = baseReward + (isFiveStreakBurst ? 120 : 0);

        onRecordAnswer({
          dimension: 'vocab',
          correct: true,
          vocabId: target.id,
          vocabMode: 'recognition',
          vocabModality: recordModality,
          coinsBonus: totalCoins,
        });

        setLobbyDrillRound({
          ...round,
          destroyedLane: idx,
          revealLane: idx,
          feedback: `${
            isHeadshot
              ? mpLearning
                ? '精准共振'
                : '爆头暴击'
              : '命中目标'
          } · ${target.word}${target.ipa ? ` ${target.ipa}` : ''}（${target.zh}） +${totalCoins} 币`,
          feedbackKind: 'hit',
          coinsAwarded: totalCoins,
        });

        if (isFiveStreakBurst) {
          SFX.attachmentInstall();
          showCallout(
            mpLearning ? '星阵五连共振激励!' : '靶场神枪手补给激励 (+120 星币)',
            !unitFunnel.step3UnitExamPassed
              ? `状态拉满！随时可出征 ${sectorInfo.unitLabel} 六幕总攻赢传奇金箱`
              : `连续 5 发精准命中！+120 星盾币已自动入账`,
            'gold',
            2600
          );
        }
      } else {
        SFX.damage();
        setLobbyDrillStreak(0);
        onRecordAnswer({
          dimension: 'vocab',
          correct: false,
          vocabId: target.id,
          vocabMode: 'recognition',
          vocabModality: recordModality,
          coinsBonus: 0,
        });

        setLobbyDrillRound({
          ...round,
          revealLane: round.correctIdx,
          feedback: `正确目标 · ${target.word}${target.ipa ? ` ${target.ipa}` : ''}（${target.zh}）`,
          feedbackKind: 'miss',
          coinsAwarded: 0,
        });
      }

      // Give the translation time to finish. Cancellation, mute or a missing TTS
      // engine must still advance the exercise, even when onEnd never arrives.
      const earliest = performance.now() + (isHit ? 1050 : 1150);
      const advance = () => {
        lobbyDrillTimerRef.current = null;
        setLobbyDrillRound(buildNextLobbyDrillRound(target.id, round.correctIdx, nextAngleStep));
      };
      if (lobbyDrillTimerRef.current !== null) window.clearTimeout(lobbyDrillTimerRef.current);
      const fallback = window.setTimeout(advance, 3500);
      lobbyDrillTimerRef.current = fallback;
      const afterSpeech = () => {
        if (lobbyDrillTimerRef.current !== fallback) return;
        window.clearTimeout(fallback);
        lobbyDrillTimerRef.current = window.setTimeout(advance, Math.max(80, earliest - performance.now()));
      };
      const started = speakWordEnZh(target.word, target.zh, {
        afterShot: true,
        rate: isHit ? state.speechRate : Math.min(0.82, state.speechRate),
        onEnd: afterSpeech,
      });
      if (!started) afterSpeech();
    },
    [
      accountId,
      activeLobbyDrillRound,
      activeRangeWeapon,
      buildNextLobbyDrillRound,
      emitRangeShot,
      lobbyAmmo,
      lobbyDrillStreak,
      lobbyOvercharge,
      mpLearning,
      onRecordAnswer,
      sectorInfo.unitLabel,
      showCallout,
      state.speechRate,
      unitFunnel.step3UnitExamPassed,
    ]
  );

  const handleAmmoReloadComplete = useCallback(
    (result: AmmoReloadResult) => {
      setShowAmmoReloadModal(false);
      setLobbyAmmo(Math.max(1, result.roundsLoaded || 6));
      setLobbyOvercharge(result.perfectOvercharge);
      if (result.perfectOvercharge) {
        SFX.activeReloadSuccess();
      } else {
        SFX.attachmentInstall();
      }
      emitRangeShot(0, true, { loadMag: true, overdrive: result.perfectOvercharge });
      if (result.bonusCoins > 0) {
        onRecordAnswer({
          dimension: 'vocab',
          correct: true,
          vocabId: result.newlyMasteredWordIds[0],
          vocabMode: 'recognition',
          coinsBonus: result.bonusCoins,
        });
      }
      triggerLocalTechUnlock('range_reload');
      showCallout(
        result.perfectOvercharge
          ? mpLearning
            ? '3/3 满格超频充能 (+25% 星力)!'
            : '3/3 满匣金色穿甲弹 (+25% 火力)!'
          : mpLearning
            ? '星能晶匣已满格充能!'
            : `弹匣已满 (${result.roundsLoaded}/6) · 实弹就绪!`,
        `获得 +${result.bonusCoins} 星盾币 · 点击 3D 钢靶继续精准学习`,
        result.perfectOvercharge ? 'gold' : 'cyan',
        2400
      );
    },
    [emitRangeShot, mpLearning, onRecordAnswer, showCallout, triggerLocalTechUnlock]
  );

  const handleOpenTechTask = useCallback(
    (item: TechUnlockSummaryItem) => {
      SFX.click();
      setShowTechTreeModal(false);
      if (item.skill === 'range_reload') {
        setShowAmmoReloadModal(true);
        return;
      }
      if (item.skill === 'unit_exam') {
        launchUnitMission(sector);
        return;
      }
      if (item.skill === 'grammar') {
        setQuickChargeSlot('barrel_grammar');
        return;
      }
      if (item.skill === 'listening') {
        setQuickChargeSlot('radar_listening');
        return;
      }
      if (item.skill === 'reading') {
        setQuickChargeSlot('optic_reading');
        return;
      }
      if (item.skill === 'writing') {
        setQuickChargeSlot('core_writing');
        return;
      }
      if (onNavigateStudyTab) {
        onNavigateStudyTab(item.targetTab === 'ops' ? 'ops' : 'grammar');
      }
    },
    [launchUnitMission, onNavigateStudyTab, sector]
  );

  const isLobbyRangeActive = phase === 'map' && !showArsenal;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {phase === 'roam_arena' ? (
        <Suspense
          fallback={
            <TacticalSkeletonLoader
              variant="stage3d"
              label={mpLearning ? '3D 星域探索初始化中...' : '3D 战区空降加载中...'}
              sublabel="正在同步场景模型与战术补给箱"
            />
          }
        >
          <TacticalRoamArena3D
            accountId={accountId}
            weapon={equippedWeapon}
            skinId={state.equippedSkin || 'default'}
            deltaSkinId={cosmetics.equippedSkin}
            charmId={cosmetics.equippedCharm}
            sprayId={cosmetics.equippedSpray}
            mapId={envPrefs.mapId}
            weatherId={envPrefs.weatherId}
            combatDifficulty={combatDifficulty}
            damageBonusPct={combatPower.totalDamageBonusPct}
            armorBonus={combatPower.totalArmorBonus}
            stageDef={activeRoamStageDef}
            tasks={activeRoamTasks}
            vocabPracticeWords={roamVocabPracticeWords}
            isVocabPractice={isRoamVocabPractice}
            goldenPatternSentences={roamGoldenPatterns}
            speechRate={state.speechRate}
            gadgetStock={eco.gadgetStock}
            onConsumeGadget={onConsumeGadget}
            onRecordAnswer={(payload) => {
              // TacticalRoamArena3D already banks crate coins into `bagCoins` and settles them ONCE
              // via `onCompleteRoam`; strip `coinsBonus` here to prevent 2x crate coin double-payment!
              const resolvedVocabMode =
                payload.vocabId && roamSpellWordIds.has(payload.vocabId)
                  ? 'spelling'
                  : payload.vocabMode;
              onRecordAnswer({
                ...payload,
                vocabMode: resolvedVocabMode,
                coinsBonus: 0,
              });
            }}
            onCompleteRoam={handleCompleteRoam}
            onAbort={() => {
              setAttemptedStageKeys((prev) => ({ ...prev, [activeRoamStageDef.key]: true }));
              setPhase('map');
            }}
          />
        </Suspense>
      ) : (
        /* ==================== PERSISTENT FULL-SIZE 3D WEBGL MULTI-MODE STAGE ==================== */
        <section
          ref={rangeStageShellRef}
          className={`range3d-stage-shell ${phase !== 'map' ? 'combat-tall' : ''}`}
          data-phase={phase}
          data-arsenal={showArsenal ? '1' : '0'}
        >
          <Suspense
            fallback={
              <TacticalSkeletonLoader
                variant="stage3d"
                label={mpLearning ? '3D 星能词阵台启动中...' : '3D 实弹战术靶场启动中...'}
                sublabel="零卡顿引擎渲染预热"
              />
            }
          >
            <TacticalRange3D
              weapon={activeRangeWeapon}
              skinId={activeDisplaySkinId}
              deltaSkinId={activeDisplayDeltaSkinId}
              charmId={activeDisplayCharmId}
              sprayId={activeDisplaySprayId}
              loadoutLevels={loadoutBonuses.levels}
              mapId={envPrefs.mapId}
              weatherId={envPrefs.weatherId}
              vehicleId={envPrefs?.vehicleId}
              mode={range3DMode}
              gameMode={gameMode === 'roam' ? 'range' : gameMode}
              paused={Boolean(
                externalOverlayOpen ||
                  showAmmoReloadModal ||
                  showTechTreeModal ||
                  quickChargeSlot ||
                  showEnvModal ||
                  showK12Modal ||
                  isDailyPlanOpen ||
                  isGachaModalOpen ||
                  showWordPicker ||
                  showRecordModal ||
                  opsDrawerTab ||
                  showModeStageSheet
              )}
              targetLabels={isLobbyRangeActive ? lobbyTargetLabels : active3DTargets}
              lobbyAmmo={isLobbyRangeActive ? lobbyAmmo : undefined}
              lobbyRevealLane={isLobbyRangeActive ? activeLobbyDrillRound?.revealLane ?? null : null}
              onDryFire={() => {
                showCallout(
                  mpLearning ? '晶匣已空' : '弹匣空仓！',
                  mpLearning ? '完成 3 题快速充能立即满格' : '完成 3 题快速压弹立即满匣上弹',
                  'danger',
                  1800
                );
                setShowAmmoReloadModal(true);
              }}
              armorPct={armorPct}
              vaultTier={vaultTier}
              vaultBreached={vaultBreached}
              towerHpPct={towerHpPct}
              urgency={snipeUrgency}
              slowMoActive={slowMoActive}
              overdriveActive={combo >= 3 || (isLobbyRangeActive && lobbyOvercharge)}
              shotEvent={shotEvent}
              adsActive={adsActive}
              onToggleAds={(nextAds) => {
                SFX.click();
                setAdsActive(nextAds);
              }}
              onFreeFireHit={(isHead) => {
                setLobbyHits((h) => h + 1);
                if (isHead) {
                  setLobbyHeadshots((hs) => hs + 1);
                  triggerKillstreak(1, true);
                }
              }}
              onShootTargetIndex={(idx, isHeadshot) => {
                if (isLobbyRangeActive) {
                  handleLobbyRangeShoot(idx, isHeadshot);
                } else if (phase === 'snipe' && currentSnipeQuestion && idx < currentSnipeQuestion.options.length) {
                  handleSnipeChoice(idx, isHeadshot);
                } else if (
                  phase === 'context' &&
                  currentContextQuestion &&
                  idx < currentContextQuestion.options.length
                ) {
                  handleContextChoice(idx, isHeadshot);
                }
              }}
            />
          </Suspense>

          {/* FLOATING KILLSTREAK / HEADSHOT / SKILL ANNOUNCER */}
          {killstreakBanner && (
            <div className={`range3d-streak-callout ${killstreakBanner.tone}`}>
              <div className="streak-title">{killstreakBanner.title}</div>
              <div className="streak-sub">{killstreakBanner.sub}</div>
            </div>
          )}

          {/* MINIMALIST FLAGSHIP TOP HUD */}
          <div className="range3d-hud-top">
            <div className="range3d-hud-cluster">
              {phase === 'map' && !showArsenal ? (
                <div className="range3d-telemetry-plate">
                  <button
                    id="btn-open-records"
                    type="button"
                    className="range3d-pill"
                    style={{
                      cursor: 'pointer',
                      borderColor: combatPower.skin.color,
                      color: '#f8fafc',
                    }}
                    onClick={() => {
                      SFX.click();
                      setShowRecordModal(true);
                    }}
                    title={
                      mpLearning
                        ? '查看个人本地存档、星能词阵星力与通关记录'
                        : '查看个人本地存档、靶场校准战力与通关记录'
                    }
                  >
                    <strong style={{ color: combatPower.skin.color }}>
                      {activeMpBlaster ? activeMpBlaster.name.slice(0, 6) : activeRangeWeapon.code}
                    </strong>
                    <span style={{ opacity: 0.85, fontSize: 11 }}>
                      Lv.{state.weaponLevels?.[activeRangeWeapon.id] || 1}
                    </span>
                    <span style={{ opacity: 0.45 }}>·</span>
                    <IconBolt size={11} />
                    <span style={{ color: '#34d399', fontWeight: 800 }}>
                      +{combatPower.totalDamageBonusPct}%
                    </span>
                  </button>
                  {mpLearning && (
                    <span className="mp-scifi-badge" id="mp-scifi-mode-badge">
                      <IconBolt size={11} />
                      <span>星能词阵</span>
                    </span>
                  )}
                </div>
              ) : (
                <>
                  <span
                    className="range3d-pill"
                    style={{
                      borderColor: combatPower.skin.color,
                      color: combatPower.skin.color,
                    }}
                  >
                    <strong>{activeMpBlaster ? activeMpBlaster.name.slice(0, 6) : activeRangeWeapon.code}</strong>
                    <span style={{ opacity: 0.85, fontSize: 11 }}>
                      {phase === 'map' && showArsenal && !previewOwned
                        ? 'Lv.1 · 未解锁'
                        : `Lv.${state.weaponLevels?.[activeRangeWeapon.id] || 1}`}
                    </span>
                  </span>
                  <span className="range3d-pill muted">{phaseTitleMap[phase]}</span>
                </>
              )}
              {phase !== 'map' && phase !== 'summary' && phase !== 'extract_decision' && (
                <span
                  className={`range3d-pill ${operatorArmor <= 1 ? 'danger' : 'emerald'}`}
                  title={
                    mpLearning
                      ? '护盾能量（超时或选错会衰减护盾）'
                      : '干员战术护甲（超时或打错目标会被敌方激光反击）'
                  }
                >
                  <Shield size={13} /> {operatorArmor}/3
                </span>
              )}
              {phase !== 'map' && phase !== 'summary' && gameMode === 'siege' && (
                <span className={`range3d-pill ${baseHp <= 40 ? 'danger' : ''}`}>
                  <Radar size={13} /> {mpLearning ? '星盾' : '基地'} {baseHp}%
                </span>
              )}
              {phase !== 'map' && phase !== 'summary' && gameMode === 'extraction' && (
                <span className="range3d-pill hot">
                  <Gem size={13} /> 背包 {extractionBag.toLocaleString()}币 · B{vaultTier + 1}
                </span>
              )}
              {phase !== 'map' && phase !== 'summary' && gameMode === 'tower' && (
                <>
                  <span className={`range3d-pill ${towerHpPct <= 30 ? 'emerald' : 'danger'}`}>
                    <Swords size={13} />{' '}
                    {towerHpPct === 0
                      ? mpLearning
                        ? '矩阵已净化'
                        : '敌塔已摧毁'
                      : `${mpLearning ? '矩阵' : '敌塔'} ${towerHpPct}%`}
                  </span>
                  <span className={`range3d-pill ${ultCharge >= 100 ? 'hot' : ''}`}>
                    <Rocket size={13} /> {mpLearning ? '星能充能' : '大招'} {ultCharge}%
                  </span>
                </>
              )}
              {combo >= 2 && (
                <span className="range3d-pill hot">
                  <Flame size={13} />{' '}
                  {mpLearning
                    ? combo >= 3
                      ? `${combo}连共振 · 超频`
                      : `${combo} 连共振`
                    : combo >= 3
                      ? `${combo}连杀 · 超频`
                      : `${combo} 连杀`}
                </span>
              )}
            </div>

            <div className="range3d-hud-cluster range3d-hud-actions">
              {/* ADS toggle shown STRICTLY during active combat (hidden in Lobby!) */}
              {phase === 'snipe' ? (
                <button
                  id="btn-toggle-ads"
                  type="button"
                  className={`btn btn-sm ${adsActive ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => {
                    SFX.click();
                    setAdsActive((v) => !v);
                  }}
                >
                  <Focus size={13} />{' '}
                  {mpLearning
                    ? adsActive
                      ? '退出聚焦'
                      : '光学聚焦'
                    : adsActive
                      ? '退出开镜'
                      : '开镜'}
                </button>
              ) : null}

              {phase === 'map' && (
                <button
                  id="btn-toggle-arsenal"
                  type="button"
                  className={`btn btn-sm ${showArsenal ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => {
                    SFX.click();
                    setShowWordPicker(false);
                    setOpsDrawerTab(null);
                    setShowModeStageSheet(false);
                    setPreviewWeaponId(equippedWeapon.id);
                    setPreviewSkinId(state.equippedSkin || 'default');
                    setPreviewDeltaSkinId(cosmetics.equippedSkin);
                    setPreviewCharmId(cosmetics.equippedCharm);
                    setPreviewSprayId(cosmetics.equippedSpray);
                    setArmoryTab('weapons');
                    setWeaponCategoryFilter('all');
                    setShowArsenal((v) => !v);
                  }}
                >
                  <Palette size={13} />{' '}
                  {mpLearning
                    ? showArsenal
                      ? '返回星域'
                      : '星能器校准'
                    : showArsenal
                      ? '返回战场'
                      : '3D 改枪台'}
                </button>
              )}

              {phase === 'map' && !showArsenal && (
                <button
                  id="btn-open-ops-drawer"
                  type="button"
                  className={`btn btn-sm ${opsPrepBadgeCount > 0 ? 'btn-outline-gold' : 'btn-secondary'}`}
                  onClick={() => {
                    SFX.click();
                    setShowModeStageSheet(false);
                    setOpsDrawerTab('supply');
                  }}
                  title={
                    mpLearning
                      ? '打开学习中心（补给空投 / 仓库图鉴 / 赛季星区 / 玩法地图）'
                      : '打开战备中心（补给空投 / 仓库图鉴 / 赛季星区 / 玩法战区）'
                  }
                >
                  <SlidersHorizontal size={13} />
                  <span>{mpLearning ? '学习中心' : '战备中心'}</span>
                  {opsPrepBadgeCount > 0 && (
                    <span
                      className="ops-badge-count"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 3,
                        padding: '1px 6px',
                        borderRadius: 999,
                        background: '#E2B86B',
                        color: '#0D1117',
                        fontSize: 10.5,
                        fontWeight: 800,
                        lineHeight: 1.2,
                      }}
                    >
                      ●{opsPrepBadgeCount}
                    </span>
                  )}
                </button>
              )}

              {phase !== 'map' && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setPhase('map');
                    setAdsActive(false);
                    setVaultBreached(false);
                  }}
                >
                  <RotateCcw size={13} /> 撤出
                </button>
              )}

              <button
                id="btn-range3d-fullscreen"
                type="button"
                className={`range3d-fullscreen-btn ${isStageFullscreen ? 'is-active' : ''}`}
                onClick={() => {
                  SFX.click();
                  void toggleFullscreen(rangeStageShellRef.current);
                }}
                title={isStageFullscreen ? '退出 3D 全屏 (Esc)' : '3D 靶场全屏沉浸模式'}
                aria-label={isStageFullscreen ? '退出 3D 全屏' : '进入 3D 全屏'}
              >
                {isStageFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              </button>
            </div>
          </div>

          {/* HERO AAA TACTICAL TARGET BRIEFING PLATE (4-Angle Complete Context + Telemetry Strip) */}
          {isLobbyRangeActive && activeLobbyDrillRound && (
            <div
              id="lobby-range-drill-bar"
              className={`range-mission-hud${
                activeLobbyDrillRound.feedbackKind === 'hit'
                  ? ' is-hit'
                  : activeLobbyDrillRound.feedbackKind === 'miss'
                    ? ' is-miss'
                    : ''
              }`}
              role="region"
              aria-label="3D 实弹靶场四维任务简报板"
            >
              {/* Row A: Sleek Top Telemetry Strip */}
              <div className="range-mission-telemetry">
                <div className="range-mission-telemetry-left">
                  <span
                    className="range-drill-angle-pill"
                    data-angle={activeLobbyDrillRound.angle}
                    title="4 维防背轮换（语境补全 / 释义狙击 / 盲听截获 / 词义迁移）与真懂掌握等级"
                  >
                    <Crosshair size={11} className="range-drill-angle-icon" />
                    <span>
                      {mpLearning
                        ? LOBBY_ANGLE_META[activeLobbyDrillRound.angle].mpLabel
                        : LOBBY_ANGLE_META[activeLobbyDrillRound.angle].label}{' '}
                      · Lv.{activeWordMasteryLv}
                    </span>
                  </span>

                  <span
                    className="range-mission-streak"
                    title="连续精准命中 5 个英文标靶即触发 +120 星盾币补给激励"
                  >
                    <Flame size={11} />
                    <span>连中 {lobbyDrillStreak % 5}/5</span>
                  </span>
                </div>

                <div className="range-mission-telemetry-actions">
                  <button
                    type="button"
                    className={`range-mission-audio-btn${
                      activeLobbyDrillRound.angle === 'audio_only' ? ' is-primary-cue' : ''
                    }`}
                    aria-label="重播目标单词读音"
                    title={
                      activeLobbyDrillRound.angle === 'audio_only'
                        ? '重播盲听语音'
                        : '重播目标读音'
                    }
                    onClick={() => {
                      SFX.click();
                      speakEnglish(activeLobbyDrillRound.targetWord.word, state.speechRate);
                    }}
                  >
                    <Volume2 size={12} />
                    <span>重播读音</span>
                  </button>

                  <button
                    id="btn-range-ammo-reload"
                    type="button"
                    className={`range-mission-ammo-btn${lobbyAmmo === 0 ? ' is-empty' : ''}${
                      lobbyOvercharge ? ' is-overcharged' : ''
                    }`}
                    onClick={() => {
                      SFX.click();
                      setShowAmmoReloadModal(true);
                    }}
                    title={
                      mpLearning
                        ? '点击完成 3 题快速充能（快捷键 R）'
                        : '点击完成 3 题学习快速压弹，3/3全对触发 +25% 金色穿甲弹（快捷键 R）'
                    }
                  >
                    <span className="range-mission-ammo-pips" aria-hidden="true">
                      {Array.from({ length: 6 }, (_, i) => (
                        <span
                          key={i}
                          className={`ammo-pip${i < lobbyAmmo ? ' loaded' : ''}${
                            lobbyOvercharge && i < lobbyAmmo ? ' overcharged' : ''
                          }`}
                        />
                      ))}
                    </span>
                    <span>
                      {mpLearning ? `星能 ${lobbyAmmo}/6` : `实弹 ${lobbyAmmo}/6`}
                    </span>
                  </button>

                  <button
                    id="btn-open-tech-tree"
                    type="button"
                    className="range-mission-util-btn"
                    onClick={() => {
                      SFX.click();
                      setShowTechTreeModal(true);
                    }}
                    title="查看 6 项核心战术功能解锁进度，完成对应学科任务永久解锁"
                  >
                    <Zap size={11} />
                    <span>
                      技能 {techSummary.unlockedCount}/{techSummary.totalCount}
                    </span>
                  </button>

                  <button
                    id="btn-lobby-open-gem-vault"
                    type="button"
                    className="range-mission-util-btn"
                    onClick={() => {
                      SFX.click();
                      if (typeof window !== 'undefined') {
                        window.dispatchEvent(new CustomEvent('apex-open-gem-vault'));
                      }
                    }}
                    title={
                      mpLearning
                        ? '精工宝石库：完成语法、听力、阅读、写作与六幕总攻专属掉落，兑换顶级星能典藏'
                        : '精工钛金宝石库：非单词学科专属掉落，兑换顶级军械与战术涂装'
                    }
                  >
                    <Gem size={11} />
                    <span>宝石库</span>
                  </button>
                </div>
              </div>

              {/* Row B: Hero Full-Width Prompt Readout (ZERO truncation!) */}
              <div className="range-mission-prompt-body">
                <div className="range-mission-prompt-text">
                  {/_{3,}/.test(activeLobbyDrillRound.promptText)
                    ? renderSentenceWithBlank(activeLobbyDrillRound.promptText, {
                        filledWord: activeLobbyDrillRound.feedback
                          ? activeLobbyDrillRound.matchedForm ||
                            activeLobbyDrillRound.targetWord.word
                          : null,
                        fillState: activeLobbyDrillRound.feedbackKind,
                      })
                    : activeLobbyDrillRound.promptText}
                </div>

                {activeLobbyDrillRound.feedback ? (
                  <div
                    className={`range-mission-feedback ${
                      activeLobbyDrillRound.feedbackKind === 'hit' ? 'is-hit' : 'is-miss'
                    }`}
                  >
                    {activeLobbyDrillRound.feedbackKind === 'hit' ? (
                      <CheckCircle2 size={14} className="range-mission-feedback-icon" />
                    ) : (
                      <Crosshair size={14} className="range-mission-feedback-icon" />
                    )}
                    <span>{activeLobbyDrillRound.feedback}</span>
                  </div>
                ) : (
                  activeLobbyDrillRound.contextSubCue && (
                    <div className="range-mission-subcue">
                      {activeLobbyDrillRound.contextSubCue}
                    </div>
                  )
                )}
              </div>
            </div>
          )}

          {/* LOW-PROFILE AAA LOBBY COMMAND DOCK */}
          {phase === 'map' && !showArsenal && (
            <div className="range3d-lobby-dock lobby-dock-v18 dock-command-bar">
              {/* Unit 6-Act Total Assault Funnel Strip */}
              <div
                id="lobby-unit-mission-banner"
                className="dock-funnel-strip"
                role="region"
                aria-label="当前单元六幕总攻引导条"
              >
                <div className="dock-funnel-main">
                  <span className="dock-funnel-steps">
                    <span
                      className={`dock-funnel-step${unitFunnel.step1RangeReady ? ' is-done' : ''}`}
                    >
                      靶场热身
                    </span>
                    <span className="dock-funnel-sep" aria-hidden="true">
                      /
                    </span>
                    <span
                      className={`dock-funnel-step${unitFunnel.step2LoadoutReady ? ' is-done' : ''}`}
                    >
                      配件充能
                    </span>
                    <span className="dock-funnel-sep" aria-hidden="true">
                      /
                    </span>
                    <strong
                      className={`dock-funnel-step is-target${
                        unitFunnel.step3UnitExamPassed ? ' is-done' : ' is-active'
                      }`}
                    >
                      {sectorInfo.unitLabel} 六幕总攻
                    </strong>
                  </span>
                  <span
                    className={`dock-funnel-meta${unitFunnel.step3UnitExamPassed ? ' is-done' : ''}`}
                  >
                    {unitDraftStatus?.hasDraft ? (
                      `进行中 第${unitDraftStatus.currentSectionIndex + 1}/6幕`
                    ) : unitFunnel.step3UnitExamPassed ? (
                      <span className="dock-funnel-cleared">
                        <Check size={11} /> 已收复 {unitFunnel.bestScore}分
                      </span>
                    ) : nextSecretGem ? (
                      `解密「${mpLearning ? nextSecretGem.spec.mpName : nextSecretGem.spec.name}」`
                    ) : (
                      `冲 ${unitPassThresholdPct} 分领金箱+解锁下一单元`
                    )}
                  </span>
                </div>
                <button
                  id="btn-launch-unit-mission"
                  type="button"
                  className="dock-funnel-cta"
                  onClick={() => launchUnitMission(sector)}
                >
                  <Swords size={12} />
                  <span>
                    {unitDraftStatus?.hasDraft
                      ? '继续总攻'
                      : unitFunnel.step3UnitExamPassed
                        ? '复盘冲满分'
                        : '出征六幕总攻'}
                  </span>
                </button>
              </div>

              {/* 4-Slot Tactical Loadout Rail + Daily Synergy */}
              <div
                id="lobby-loadout-strip"
                className="dock-loadout-rail"
                role="group"
                aria-label="四槽战术配件与全维协同"
              >
                {LOADOUT_SLOT_ORDER.map((slotId) => {
                  const slot = loadoutData.slots[slotId];
                  const meta = LOADOUT_SLOT_META[slotId];
                  const isPriority = dailySynergy.prioritySlot === slotId;
                  const isCharged = slot.level > 0 || slot.chargedToday;
                  const shortLabelMap: Record<LoadoutSlotId, { std: string; mp: string }> = {
                    barrel_grammar: { std: '枪管·语法', mp: '导轨·语法' },
                    radar_listening: { std: '雷达·听力', mp: '信标·听力' },
                    optic_reading: { std: '瞄具·密文', mp: '目镜·密文' },
                    core_writing: { std: '核心·电报', mp: '晶片·电报' },
                  };
                  const labelText = mpLearning
                    ? shortLabelMap[slotId].mp
                    : shortLabelMap[slotId].std;
                  return (
                    <button
                      key={slotId}
                      id={`btn-loadout-slot-${slotId}`}
                      type="button"
                      className={`loadout-slot-chip${isCharged ? ' loadout-slot-chip--charged' : ''}${
                        isPriority ? ' loadout-slot-chip--priority' : ''
                      }`}
                      onClick={() => {
                        SFX.click();
                        setOpsDrawerTab(null);
                        setShowModeStageSheet(false);
                        setQuickChargeSlot(slotId);
                      }}
                      title={`${mpLearning ? meta.mpName : meta.name} Lv.${slot.level} · ${slot.bonusSummary}（点击 90 秒零打字快速充能）`}
                    >
                      <span className="loadout-slot-dot" aria-hidden="true" />
                      <span className="loadout-slot-label">{labelText}</span>
                      <span className="loadout-slot-lv">Lv.{slot.level}</span>
                      {isPriority && <span className="loadout-slot-priority-tag">2×</span>}
                    </button>
                  );
                })}
                <button
                  id="btn-loadout-synergy"
                  type="button"
                  className={`loadout-synergy-pill${
                    dailySynergy.allDimAceKeyReady ? ' is-ready' : ''
                  }`}
                  onClick={() => {
                    SFX.click();
                    if (dailySynergy.allDimAceKeyReady) {
                      const claimed = claimAllDimAceKey(accountId);
                      if (claimed) {
                        SFX.attachmentInstall();
                        onUpdateGachaState({ ...gachaState, keys: gachaState.keys + 1 });
                        setLoadoutTick((n) => n + 1);
                        showCallout(
                          '全维协同王牌奖励!',
                          '今日完成 4 维学习协同 · 免费领取星穹密匙 ×1！',
                          'gold',
                          2600
                        );
                        return;
                      }
                    }
                    const nextToCharge =
                      dailySynergy.prioritySlot ||
                      LOADOUT_SLOT_ORDER.find((id) => !loadoutData.slots[id].chargedToday) ||
                      'barrel_grammar';
                    setQuickChargeSlot(nextToCharge);
                  }}
                  title={
                    dailySynergy.allDimAceKeyReady
                      ? '今日 4 维学习已齐活！点击领取 1 把王牌星穹密匙'
                      : `今日已激活 ${dailySynergy.activeDimensions.length} 维学习 · 全维协同倍率 ${dailySynergy.synergyMultiplier.toFixed(1)}×（点击快速充能下一维度）`
                  }
                >
                  <Sparkles size={11} />
                  <span>
                    {dailySynergy.allDimAceKeyReady
                      ? '领全维密匙'
                      : dailySynergy.synergyMultiplier > 1
                        ? `${dailySynergy.synergyMultiplier.toFixed(1)}× 全维协同`
                        : `全维 ${dailySynergy.activeDimensions.length}/4`}
                  </span>
                </button>
              </div>

              {/* Row 1: Mode & Stage Selector + Unit Select + Word Picker */}
              <div className="lobby-v18-row1 dock-launch-row dock-launch-row--selectors">
                <button
                  id="btn-open-mode-stage-sheet"
                  type="button"
                  className="btn btn-secondary btn-sm lobby-mode-stage-btn"
                  onClick={() => {
                    SFX.click();
                    setOpsDrawerTab(null);
                    setShowModeStageSheet(true);
                  }}
                  title="切换 5 种 3D 玩法模式、5 关卡进度与战区地图"
                >
                  <Compass size={14} className="dock-mode-icon" />
                  <span className="dock-mode-label">
                    {gameMode === 'roam'
                      ? `${activeModeLabel} · 第${activeStage}关`
                      : activeModeLabel}
                  </span>
                  <ChevronDown size={13} className="dock-mode-chevron" />
                </button>

                <select
                  id="wb-unit-select"
                  aria-label="选择单元"
                  className="range3d-unit-select"
                  value={sector}
                  onChange={(e) => {
                    const nextSec = e.target.value as SectorId;
                    SFX.click();
                    setSector(nextSec);
                    setActiveStage(pickDefaultStageForSector(nextSec, state.campaignStages));
                    onSelectSector?.(nextSec);
                  }}
                >
                  {SECTORS.map((sec) => {
                    const list = activeVocabPool.filter((w) => w.sector === sec.id);
                    const done = list.filter((w) => (state.vocabMastery[w.id]?.spellingHits || 0) > 0).length;
                    return (
                      <option key={sec.id} value={sec.id}>
                        {getCurriculumUnitLabel(curriculum, sec.id)} ({done}/{list.length})
                      </option>
                    );
                  })}
                </select>

                <button
                  id="btn-open-word-picker"
                  type="button"
                  className={`btn btn-sm ${selectedIds.length > 0 ? 'btn-emerald' : 'btn-secondary'}`}
                  onClick={() => {
                    SFX.click();
                    setShowWordPicker(true);
                  }}
                >
                  <ListChecks size={14} />
                  <span>{selectedIds.length > 0 ? `已选 ${selectedIds.length} 词` : '选词'}</span>
                </button>
              </div>

              {/* Row 2: Compact Map/Weather OR Claimable Stage Reward + Dominant AAA Deploy CTA */}
              <div className="lobby-v18-row2 dock-launch-row dock-launch-row--deploy">
                {claimableStage ? (
                  <button
                    id="btn-claim-stage-reward"
                    type="button"
                    className="btn btn-sm btn-outline-gold range3d-claim-cta"
                    onClick={() =>
                      openRewardClaimTrial({
                        skinId: claimableStage.rewardSkinId,
                        stageKey: claimableStage.key,
                        nextWeaponLevel: claimableStage.rewardWeaponLevel,
                        rewardTitle: claimableStage.rewardTitle,
                      })
                    }
                  >
                    <Gift size={13} />
                    <span>领「{getSkinSpec(claimableStage.rewardSkinId).tierLabel.slice(0, 2)}」奖</span>
                  </button>
                ) : (
                  <button
                    id="btn-open-env-picker"
                    type="button"
                    className="lobby-env-compact-pill"
                    onClick={() => {
                      SFX.click();
                      setShowEnvModal(true);
                    }}
                    title={`战区地图：${curMapSpec.name} · 天气：${curWeatherSpec.name}（点击切换）`}
                  >
                    <IconGlobe size={12} />
                    <span>
                      {stripUiEmoji(curMapSpec.name)} · {stripUiEmoji(curWeatherSpec.name)}
                    </span>
                  </button>
                )}

                <button
                  id="btn-wb-random-5"
                  type="button"
                  className="btn btn-primary btn-launch-aaa lobby-primary-cta dock-deploy-cta"
                  onClick={() => {
                    if (gameMode === 'roam') {
                      launchCampaignStage(
                        activeStage,
                        selectedWordsList.length > 0 ? selectedWordsList : undefined
                      );
                    } else if (selectedIds.length > 0) {
                      launchSelectedWords(selectedIds.length > 5);
                    } else {
                      launchRandomFive(true);
                    }
                  }}
                >
                  <Crosshair size={16} />
                  <span>
                    {gameMode === 'roam'
                      ? attemptedStageKeys[activeStageDef.key]
                        ? `再战第 ${activeStage} 关 · 3题复测`
                        : activeStage === 5
                          ? mpLearning
                            ? '挑战第 5 关星域领主'
                            : '迎战第 5 关总 BOSS'
                          : mpLearning
                            ? `进入第 ${activeStage} 关 · ${activeStageDef.crateCount}箱`
                            : `空降第 ${activeStage} 关 · ${activeStageDef.crateCount}箱`
                      : selectedIds.length > 0
                        ? `${activeModeCta} (${selectedIds.length}词)`
                        : `${activeModeCta} · 5词`}
                  </span>
                </button>
              </div>
            </div>
          )}

        {/* ==================== 360° 3D GUNSMITH SHOWROOM & DELTA COSMETICS STUDIO ==================== */}
        {phase === 'map' && showArsenal && (
          <div className="range3d-armory-overlay">
            {/* 4-Tab Gunsmith Sub-Navigation: Weapons / 7-Tier Skins (Excalibur) / 3D Charms / Sprays */}
            <div className="armory-subtabs">
              {(
                [
                  {
                    id: 'weapons',
                    label: mpLearning
                      ? `星能器库 (${TACTICAL_WEAPONS.length})`
                      : `名枪库 (${TACTICAL_WEAPONS.length})`,
                  },
                  {
                    id: 'skins',
                    label: mpLearning
                      ? `星能涂装 · 圣光星辉 (${DELTA_SKINS.length})`
                      : `稀有皮肤 · 圣光剑影 (${DELTA_SKINS.length})`,
                  },
                  { id: 'charms', label: `3D 挂件 · 星狼徽章 (${WEAPON_CHARMS.length})` },
                  {
                    id: 'sprays',
                    label: mpLearning
                      ? `全息纹章 (${WEAPON_SPRAYS.length})`
                      : `战术喷涂 (${WEAPON_SPRAYS.length})`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  id={`armory-tab-${tab.id}`}
                  type="button"
                  className={`btn btn-sm armory-subtab-btn ${armoryTab === tab.id ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => {
                    SFX.weaponInspectClick();
                    setArmoryTab(tab.id);
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {armoryTab === 'weapons' && (
              <>
                <div className="range3d-armory-detail">
                  <div style={{ minWidth: 0, flex: '1 1 260px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: 15.5, color: '#f8fafc' }}>
                        {activeMpBlaster ? activeMpBlaster.name : activeRangeWeapon.name}
                      </strong>
                      <span
                        className="tag"
                        style={{
                          color: RARITY_META[activeRangeWeapon.rarity].color,
                          background: RARITY_META[activeRangeWeapon.rarity].bg,
                        }}
                      >
                        {RARITY_META[activeRangeWeapon.rarity].label} ·{' '}
                        {activeMpBlaster ? activeMpBlaster.id.toUpperCase().slice(0, 10) : activeRangeWeapon.code} Lv.{state.weaponLevels?.[activeRangeWeapon.id] || 1}
                      </span>
                      <span
                        className="tag"
                        style={{
                          color: activeMpBlaster ? activeMpBlaster.accentHex : activeRangeWeapon.accentColor,
                          background: `${activeMpBlaster ? activeMpBlaster.accentHex : activeRangeWeapon.accentColor}22`,
                          border: `1px solid ${activeMpBlaster ? activeMpBlaster.accentHex : activeRangeWeapon.accentColor}55`,
                        }}
                        title={
                          activeMpBlaster
                            ? activeMpBlaster.subtitle
                            : activeRangeWeapon.passiveDesc
                        }
                      >
                        {mpLearning
                          ? MP_SAFE_CATEGORY_MAP[activeRangeWeapon.category].label
                          : activeRangeWeapon.category}{' '}
                        · {sanitizeTacticalCopyForMp(activeRangeWeapon.innovationTag)}
                      </span>
                      <span
                        className="tag"
                        style={{
                          color: COSMETIC_RARITY_META[previewDeltaSkinSpec.rarity].color,
                          background: previewDeltaSkinSpec.bg,
                          border: `1px solid ${COSMETIC_RARITY_META[previewDeltaSkinSpec.rarity].border}`,
                        }}
                      >
                        {sanitizeTacticalCopyForMp(previewDeltaSkinSpec.name)}
                        {previewDeltaSkinSpec.damageBonusPct > 0
                          ? ` · ${mpLearning ? '星力' : '伤'}+${previewDeltaSkinSpec.damageBonusPct}% ${mpLearning ? '护盾' : '甲'}+${previewDeltaSkinSpec.armorBonus}`
                          : ''}
                      </span>
                    </div>
                    <div className="range3d-armory-desc" style={{ fontSize: 11.5, color: '#cbd5e1', marginTop: 2 }}>
                      {previewSkinOwned
                        ? activeMpBlaster
                          ? `${activeMpBlaster.subtitle} · ${sanitizeTacticalCopyForMp(activeRangeWeapon.passiveDesc)}`
                          : `${activeRangeWeapon.passiveTitle}：${activeRangeWeapon.passiveDesc}`
                        : `皮肤途径：${sanitizeTacticalCopyForMp(previewSkinSpec.unlockTrack)} · ${sanitizeTacticalCopyForMp(previewSkinSpec.trialDesc)}`}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 7, alignItems: 'center', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        if (activeRangeWeapon.soundProfile === 'sonic') SFX.fireSonicVector();
                        else if (activeRangeWeapon.soundProfile === 'dragon') SFX.fireDragonShotgun();
                        else if (activeRangeWeapon.soundProfile === 'excalibur') SFX.fireExcaliburRifle();
                        else if (activeRangeWeapon.soundProfile === 'lmg') SFX.fireHeavyLmg();
                        else if (activeRangeWeapon.soundProfile === 'pistol') SFX.fireDesertEagle();
                        else if (activeRangeWeapon.soundProfile === 'bow') SFX.fireTacticalBow();
                        else SFX.weaponFire(activeRangeWeapon.archetype);
                        emitRangeShot(-2, true);
                      }}
                    >
                      <Volume2 size={14} /> {mpLearning ? '脉冲试演' : '试射'}
                    </button>

                    {/* Legacy Stage Skin Action Button */}
                    {previewSkinEquipped ? (
                      <button type="button" className="btn btn-secondary btn-sm" disabled>
                        <Palette size={13} /> 已用此涂装
                      </button>
                    ) : previewSkinOwned ? (
                      <button
                        id="btn-equip-skin"
                        type="button"
                        className="btn btn-emerald btn-sm"
                        onClick={() => {
                          SFX.reloadWeapon();
                          onEquipSkin(previewSkinId);
                          setPreviewDeltaSkinId(previewSkinId);
                        }}
                      >
                        <Palette size={13} /> 换装「{previewSkinSpec.tierLabel.slice(0, 2)}」涂装
                      </button>
                    ) : previewSkinGate.canAttempt ? (
                      <button
                        id="btn-trial-claim-skin"
                        type="button"
                        className="btn btn-primary btn-sm"
                        style={{ background: previewSkinSpec.color, color: '#090d14', borderColor: previewSkinSpec.color }}
                        onClick={() =>
                          openRewardClaimTrial({
                            skinId: previewSkinId,
                            rewardTitle: previewSkinSpec.name,
                          })
                        }
                      >
                        <Award size={13} /> 试炼领此皮肤 ({previewSkinSpec.trialCount}题)
                      </button>
                    ) : (
                      <button
                        id="btn-trial-claim-skin"
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled
                        title={previewSkinGate.reason}
                      >
                        <Lock size={13} /> {previewSkinGate.reason}
                      </button>
                    )}

                    {/* Weapon Action Button */}
                    {previewEquipped ? (
                      <button type="button" className="btn btn-emerald btn-sm" disabled>
                        <Check size={14} /> {mpLearning ? '星能器已装' : '主枪已装'}
                      </button>
                    ) : previewOwned ? (
                      <button
                        id="btn-armory-action"
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          SFX.reloadWeapon();
                          onBuyOrEquipWeapon(activeRangeWeapon.id);
                        }}
                      >
                        {mpLearning ? '装备星能器' : '装备主枪'}
                      </button>
                    ) : (
                      <button
                        id="btn-armory-action"
                        type="button"
                        className={`btn btn-sm ${previewCanUnlock ? 'btn-primary' : 'btn-secondary'}`}
                        disabled={!previewCanUnlock}
                        title={previewWeaponUnlock.summaryText}
                        onClick={() => {
                          SFX.craft();
                          SFX.reloadWeapon();
                          onBuyOrEquipWeapon(activeRangeWeapon.id);
                        }}
                      >
                        <Lock size={13} />{' '}
                        {previewCanUnlock
                          ? `${activeRangeWeapon.coinCost.toLocaleString()}币锻造解锁`
                          : `未达条件（差${previewWeaponUnlock.missingChecks.length}项）`}
                      </button>
                    )}
                  </div>
                </div>

                {/* VISIBLE ON BOTH DESKTOP & MOBILE: Clean Neutral Matte-Carbon Unlock Progress Pills */}
                {!previewOwned && previewWeaponUnlock.checks.length > 0 && (
                  <div
                    id="armory-weapon-reqs"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 5,
                      flexWrap: 'wrap',
                      padding: '5px 8px',
                      borderRadius: 7,
                    }}
                  >
                    <span style={{ fontSize: 11, fontWeight: 700, color: '#9AA6B8', marginRight: 2 }}>
                      解锁条件：
                    </span>
                    {previewWeaponUnlock.checks.map((chk) => {
                      const rawLabel = mpLearning ? formatUnlockCheckForMp(chk.label) : chk.label;
                      const cleanLabel = stripUiEmoji(rawLabel);
                      return (
                        <span
                          key={chk.key}
                          className={`tag ${chk.met ? 'tag-emerald' : ''}`}
                          style={{
                            fontSize: 11,
                            padding: '2px 7px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                          }}
                          title={mpLearning ? formatUnlockCheckForMp(chk.detail) : chk.detail}
                        >
                          {chk.met ? (
                            <IconCheck size={11} />
                          ) : (
                            <span
                              aria-hidden="true"
                              style={{
                                width: 5,
                                height: 5,
                                borderRadius: '50%',
                                background: chk.key === 'coins' ? '#E2B86B' : '#647287',
                                flexShrink: 0,
                              }}
                            />
                          )}
                          <span>{cleanLabel}</span>
                        </span>
                      );
                    })}
                  </div>
                )}

                {/* 3D PBR WEAPON SKIN SELECTOR STRIP (Default / Silver / Purple / Gold / Red) */}
                <div
                  className="armory-skin-strip"
                  role="radiogroup"
                  aria-label={mpLearning ? '切换 3D 星能器涂装' : '切换 3D 武器皮肤涂装'}
                >
                  {WEAPON_SKINS.map((skin) => {
                    const skinGate = evaluateSkinUnlockGate(state, skin.id);
                    const owned = skinGate.owned;
                    const equipped = (state.equippedSkin || 'default') === skin.id;
                    const active = previewSkinId === skin.id;
                    return (
                      <button
                        key={skin.id}
                        id={`arsenal-skin-${skin.id}`}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        className={`armory-skin-pill ${active ? 'active' : ''}`}
                        style={{
                          borderColor: active ? skin.color : 'rgba(255, 255, 255, 0.10)',
                          background: active ? skin.bg : 'rgba(255, 255, 255, 0.035)',
                          opacity: owned || skinGate.canAttempt ? 1 : 0.68,
                        }}
                        onClick={() => {
                          SFX.click();
                          setPreviewSkinId(skin.id);
                          setPreviewDeltaSkinId(skin.id);
                        }}
                      >
                        <span className="skin-swatch" style={{ background: skin.color }} />
                        <span className="skin-pill-name" style={{ color: active ? skin.color : '#CBD4E1' }}>
                          {skin.tierLabel.slice(0, 2)}
                        </span>
                        <span className="skin-pill-meta">
                          {equipped
                            ? '已穿戴'
                            : owned
                              ? `+${skin.damageBonusPct}%`
                              : skinGate.canAttempt
                                ? `${skin.trialCount}题试炼`
                                : `第${skinGate.requiredStage}关解锁`}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* 8-CATEGORY 苍穹 32-WEAPON FILTER STRIP */}
                <div
                  className="armory-cat-pills"
                  role="tablist"
                  aria-label={mpLearning ? '按星能类型筛选 32 套星能解码器' : '按枪械大类筛选 32 把名枪'}
                >
                  <button
                    id="armory-cat-all"
                    type="button"
                    role="tab"
                    aria-selected={weaponCategoryFilter === 'all'}
                    className={`armory-cat-pill ${weaponCategoryFilter === 'all' ? 'active' : ''}`}
                    onClick={() => {
                      SFX.weaponInspectClick();
                      setWeaponCategoryFilter('all');
                    }}
                  >
                    <span>全部</span>
                    <span className="armory-cat-count">{TACTICAL_WEAPONS.length}</span>
                  </button>
                  {WEAPON_CATEGORIES.map((cat) => {
                    const count = TACTICAL_WEAPONS.filter((w) => w.category === cat.id).length;
                    const active = weaponCategoryFilter === cat.id;
                    const safeCat = mpLearning ? MP_SAFE_CATEGORY_MAP[cat.id] : null;
                    return (
                      <button
                        key={cat.id}
                        id={`armory-cat-${cat.id}`}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        className={`armory-cat-pill ${active ? 'active' : ''}`}
                        onClick={() => {
                          SFX.weaponInspectClick();
                          setWeaponCategoryFilter(cat.id);
                          const firstInCat = TACTICAL_WEAPONS.find((w) => w.category === cat.id);
                          if (firstInCat) setPreviewWeaponId(firstInCat.id);
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          {renderArmoryCategoryIcon(cat.id, mpLearning)}
                          <span>{safeCat ? safeCat.label : cat.label}</span>
                        </span>
                        <span className="armory-cat-count">{count}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="range3d-weapon-strip">
                  {filteredArmoryWeapons.map((wp) => {
                    const wpUnlock = evaluateGearUnlock(state, wp.id);
                    const owned = wpUnlock.owned;
                    const equipped = state.equippedGear.weapon === wp.id;
                    const active = activeRangeWeapon.id === wp.id;
                    const wpBlaster = mpLearning ? getMpSafeBlasterInfo(wp.id) : null;
                    const wpShortName = wpBlaster ? wpBlaster.name : wp.name.split(' ')[0];
                    return (
                      <button
                        key={wp.id}
                        id={`arsenal-wp-${wp.id}`}
                        type="button"
                        className={`range3d-wp-tab ${active ? 'active' : ''}`}
                        style={
                          active
                            ? { borderColor: wpBlaster ? wpBlaster.accentHex : wp.accentColor }
                            : undefined
                        }
                        onClick={() => {
                          SFX.weaponInspectClick();
                          setPreviewWeaponId(wp.id);
                        }}
                      >
                        <div className="wp-tab-top">
                          <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, fontSize: 12 }}>
                            {wpBlaster ? wpBlaster.id.slice(5, 11).toUpperCase() : wp.code}
                          </span>
                          <span
                            style={{
                              fontSize: 10.5,
                              color: equipped
                                ? 'var(--accent-emerald)'
                                : owned
                                  ? '#cbd5e1'
                                  : wpUnlock.canUnlock
                                    ? '#fde047'
                                    : '#fda4af',
                            }}
                          >
                            {equipped
                              ? '已装备'
                              : owned
                                ? '已拥有'
                                : wpUnlock.canUnlock
                                  ? '可解锁!'
                                  : `${Math.round(wp.coinCost / 1000)}k币`}
                          </span>
                        </div>
                        <div
                          style={{
                            fontSize: 11,
                            color: owned ? '#e2e8f0' : '#94a3b8',
                            textAlign: 'left',
                            marginTop: 2,
                            lineHeight: 1.35,
                            wordBreak: 'break-word',
                          }}
                        >
                          {owned
                            ? wpShortName
                            : wpUnlock.canUnlock
                              ? `${wpShortName} · 条件达成`
                              : stripUiEmoji(
                                  (mpLearning && wpUnlock.missingChecks[0]?.label
                                    ? formatUnlockCheckForMp(wpUnlock.missingChecks[0].label)
                                    : wpUnlock.missingChecks[0]?.label) || wpShortName
                                )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {/* TAB 2: 7-TIER APEX SKINS INCLUDING APEX COLLECTION 「圣光剑影」 */}
            {armoryTab === 'skins' && (
              <>
                <div className="range3d-armory-detail">
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                      <span
                        className="tag"
                        style={{
                          color: COSMETIC_RARITY_META[previewDeltaSkinSpec.rarity].color,
                          background: COSMETIC_RARITY_META[previewDeltaSkinSpec.rarity].bg,
                          border: `1px solid ${COSMETIC_RARITY_META[previewDeltaSkinSpec.rarity].border}`,
                        }}
                      >
                        {COSMETIC_RARITY_META[previewDeltaSkinSpec.rarity].label}
                      </span>
                      <span className="tag">{previewDeltaSkinSpec.seasonTag}</span>
                      <strong style={{ fontSize: 15.5, color: previewDeltaSkinSpec.color }}>
                        {previewDeltaSkinSpec.name}
                      </strong>
                    </div>
                    <div style={{ fontSize: 12, color: '#cbd5e1', marginTop: 3 }}>
                      {previewDeltaSkinSpec.subtitle}
                      {previewDeltaSkinSpec.damageBonusPct > 0
                        ? ` · 伤+${previewDeltaSkinSpec.damageBonusPct}% 甲+${previewDeltaSkinSpec.armorBonus}`
                        : ''}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 7, alignItems: 'center', flexWrap: 'wrap' }}>
                    {previewDeltaSkinEquipped ? (
                      <button type="button" className="btn btn-emerald btn-sm" disabled>
                        <Check size={13} /> 已穿戴此皮肤
                      </button>
                    ) : previewDeltaSkinEval.unlocked ? (
                      <button
                        id="btn-delta-skin-action"
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={handleEquipOrUnlockDeltaSkin}
                      >
                        <Sparkles size={13} /> {previewDeltaSkinEval.alreadyOwned ? '立即穿戴' : '解锁并穿戴'}
                      </button>
                    ) : (
                      <button
                        id="btn-delta-skin-action"
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled
                        title={previewDeltaSkinEval.requirementSummary}
                      >
                        <Lock size={13} /> 未达条件（支持家长空投）
                      </button>
                    )}
                  </div>
                </div>

                {!previewDeltaSkinEval.unlocked && (
                  <div
                    style={{
                      fontSize: 11.5,
                      color: '#fda4af',
                      background: 'rgba(15, 23, 38, 0.84)',
                      border: '1px solid rgba(244, 63, 94, 0.35)',
                      borderRadius: 7,
                      padding: '5px 9px',
                    }}
                  >
                    <IconLock size={11} /> 解锁要求：{previewDeltaSkinSpec.unlockRule.label}（当前进度 {previewDeltaSkinEval.progressPct}%）
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(126px, 1fr))', gap: 6 }}>
                  {DELTA_SKINS.map((sk) => {
                    const rm = COSMETIC_RARITY_META[sk.rarity];
                    const ev = evaluateCosmeticUnlock(state, eco, sk, cosmetics);
                    const isEq = cosmetics.equippedSkin === sk.id;
                    const isAct = previewDeltaSkinId === sk.id;
                    return (
                      <button
                        key={sk.id}
                        id={`delta-skin-${sk.id}`}
                        type="button"
                        className={`range3d-wp-tab ${isAct ? 'active' : ''}`}
                        style={{
                          borderColor: isAct ? sk.color : rm.border,
                          background: isAct ? rm.bg : 'rgba(15, 23, 34, 0.9)',
                          boxShadow: isAct && sk.rarity === 'collection' ? rm.glow : undefined,
                          textAlign: 'left',
                        }}
                        onClick={() => {
                          if (sk.id === 'excalibur_angel' || sk.id === 'excalibur_demon') {
                            SFX.excaliburUnsheathe();
                          } else {
                            SFX.click();
                          }
                          setPreviewDeltaSkinId(sk.id);
                          setPreviewSkinId(sk.legacySkinId);
                        }}
                      >
                        <div className="wp-tab-top">
                          <span style={{ fontSize: 10, fontWeight: 800, color: rm.color }}>
                            {rm.shortLabel}
                          </span>
                          <span style={{ fontSize: 10, color: isEq ? '#2dd48a' : ev.unlocked ? '#fde047' : '#94a3b8' }}>
                            {isEq ? '已装' : ev.unlocked ? '可用' : <IconLock size={11} />}
                          </span>
                        </div>
                        <div style={{ fontSize: 11.5, fontWeight: 700, color: '#f8fafc', marginTop: 2, lineHeight: 1.35, wordBreak: 'break-word' }}>
                          {sk.name}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {/* TAB 3: 3D HANGING WEAPON CHARMS (INCLUDING 星狼徽章·苍穹图腾) */}
            {armoryTab === 'charms' && (
              <>
                <div className="range3d-armory-detail">
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                      <span
                        className="tag"
                        style={{
                          color: COSMETIC_RARITY_META[previewCharmSpec.rarity].color,
                          background: COSMETIC_RARITY_META[previewCharmSpec.rarity].bg,
                          border: `1px solid ${COSMETIC_RARITY_META[previewCharmSpec.rarity].border}`,
                        }}
                      >
                        {COSMETIC_RARITY_META[previewCharmSpec.rarity].label}
                      </span>
                      <strong
                        style={{
                          fontSize: 15.5,
                          color: COSMETIC_RARITY_META[previewCharmSpec.rarity].color,
                        }}
                      >
                        {previewCharmSpec.icon} {previewCharmSpec.name}
                      </strong>
                    </div>
                    <div style={{ fontSize: 12, color: '#cbd5e1', marginTop: 3 }}>
                      {sanitizeTacticalCopyForMp(previewCharmSpec.subtitle)}
                      {mpLearning
                        ? '（实时挂载在 3D 星能器侧导轨上）'
                        : '（实时挂载在 3D 枪身侧导轨上晃动）'}
                    </div>
                  </div>
                  <div>
                    {previewCharmEquipped ? (
                      <button type="button" className="btn btn-emerald btn-sm" disabled>
                        <Check size={13} /> {mpLearning ? '已挂装' : '已挂在枪身'}
                      </button>
                    ) : previewCharmEval.unlocked ? (
                      <button
                        id="btn-delta-charm-action"
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={handleEquipOrUnlockCharm}
                      >
                        <Sparkles size={13} /> {previewCharmEval.alreadyOwned ? '挂装 3D 挂件' : '解锁并挂装'}
                      </button>
                    ) : (
                      <button
                        id="btn-delta-charm-action"
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled
                      >
                        <Lock size={13} /> {previewCharmSpec.unlockRule.label}
                      </button>
                    )}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(126px, 1fr))', gap: 6 }}>
                  {WEAPON_CHARMS.map((ch) => {
                    const rm = COSMETIC_RARITY_META[ch.rarity];
                    const ev = evaluateCosmeticUnlock(state, eco, ch, cosmetics);
                    const isEq = cosmetics.equippedCharm === ch.id;
                    const isAct = previewCharmId === ch.id;
                    return (
                      <button
                        key={ch.id}
                        id={`delta-charm-${ch.id}`}
                        type="button"
                        className={`range3d-wp-tab ${isAct ? 'active' : ''}`}
                        style={{
                          borderColor: isAct ? rm.color : rm.border,
                          background: isAct ? rm.bg : 'rgba(15, 23, 34, 0.9)',
                          textAlign: 'left',
                        }}
                        onClick={() => {
                          SFX.weaponInspectClick();
                          setPreviewCharmId(ch.id);
                        }}
                      >
                        <div className="wp-tab-top">
                          <span style={{ fontSize: 10, fontWeight: 800, color: rm.color }}>
                            {ch.icon} {rm.shortLabel}
                          </span>
                          <span style={{ fontSize: 10, color: isEq ? '#2dd48a' : ev.unlocked ? '#fde047' : '#94a3b8' }}>
                            {isEq ? '已挂' : ev.unlocked ? '可用' : <IconLock size={11} />}
                          </span>
                        </div>
                        <div style={{ fontSize: 11.5, fontWeight: 700, color: '#f8fafc', marginTop: 2, lineHeight: 1.35, wordBreak: 'break-word' }}>
                          {ch.name}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {/* TAB 4: 3D PROCEDURAL WEAPON SPRAYS */}
            {armoryTab === 'sprays' && (
              <>
                <div className="range3d-armory-detail">
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                      <span
                        className="tag"
                        style={{
                          color: COSMETIC_RARITY_META[previewSpraySpec.rarity].color,
                          background: COSMETIC_RARITY_META[previewSpraySpec.rarity].bg,
                          border: `1px solid ${COSMETIC_RARITY_META[previewSpraySpec.rarity].border}`,
                        }}
                      >
                        {COSMETIC_RARITY_META[previewSpraySpec.rarity].label}
                      </span>
                      <span
                        style={{
                          width: 14,
                          height: 14,
                          borderRadius: 4,
                          background: previewSpraySpec.swatchGradient,
                          border: '1px solid rgba(255,255,255,0.35)',
                          display: 'inline-block',
                        }}
                      />
                      <strong
                        style={{
                          fontSize: 15.5,
                          color: COSMETIC_RARITY_META[previewSpraySpec.rarity].color,
                        }}
                      >
                        {previewSpraySpec.name}
                      </strong>
                    </div>
                    <div style={{ fontSize: 12, color: '#cbd5e1', marginTop: 3 }}>
                      {sanitizeTacticalCopyForMp(previewSpraySpec.subtitle)}
                      {mpLearning
                        ? '（实时映照在 3D 星能器晶核外壳）'
                        : '（实时喷涂在 3D 枪身机匣与护木表面）'}
                    </div>
                  </div>
                  <div>
                    {previewSprayEquipped ? (
                      <button type="button" className="btn btn-emerald btn-sm" disabled>
                        <Check size={13} /> 已喷涂生效
                      </button>
                    ) : previewSprayEval.unlocked ? (
                      <button
                        id="btn-delta-spray-action"
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={handleEquipOrUnlockSpray}
                      >
                        <Sparkles size={13} /> {previewSprayEval.alreadyOwned ? '立即喷涂' : '解锁并喷涂'}
                      </button>
                    ) : (
                      <button
                        id="btn-delta-spray-action"
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled
                      >
                        <Lock size={13} /> {previewSpraySpec.unlockRule.label}
                      </button>
                    )}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(126px, 1fr))', gap: 6 }}>
                  {WEAPON_SPRAYS.map((sp) => {
                    const rm = COSMETIC_RARITY_META[sp.rarity];
                    const ev = evaluateCosmeticUnlock(state, eco, sp, cosmetics);
                    const isEq = cosmetics.equippedSpray === sp.id;
                    const isAct = previewSprayId === sp.id;
                    return (
                      <button
                        key={sp.id}
                        id={`delta-spray-${sp.id}`}
                        type="button"
                        className={`range3d-wp-tab ${isAct ? 'active' : ''}`}
                        style={{
                          borderColor: isAct ? rm.color : rm.border,
                          background: isAct ? rm.bg : 'rgba(15, 23, 34, 0.9)',
                          textAlign: 'left',
                        }}
                        onClick={() => {
                          SFX.weaponInspectClick();
                          setPreviewSprayId(sp.id);
                        }}
                      >
                        <div className="wp-tab-top">
                          <span style={{ fontSize: 10, fontWeight: 800, color: rm.color, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <span
                              style={{
                                width: 8,
                                height: 8,
                                borderRadius: 2,
                                background: sp.swatchGradient,
                                display: 'inline-block',
                              }}
                            />
                            {rm.shortLabel}
                          </span>
                          <span style={{ fontSize: 10, color: isEq ? '#2dd48a' : ev.unlocked ? '#fde047' : '#94a3b8' }}>
                            {isEq ? '已喷' : ev.unlocked ? '可用' : <IconLock size={11} />}
                          </span>
                        </div>
                        <div style={{ fontSize: 11.5, fontWeight: 700, color: '#f8fafc', marginTop: 2, lineHeight: 1.35, wordBreak: 'break-word' }}>
                          {sp.name}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {/* ==================== PHASE 1 OVERLAY: 3D WEAPON INSPECT & AP CARTRIDGE LOAD ==================== */}
        {phase === 'brief' && briefWord && (
          <div className="range3d-combat-bottom">
            <div className="range3d-brief-card">
              <div style={{ fontSize: 11.5, color: 'var(--accent-cyan)', fontFamily: 'var(--font-mono)' }}>
                AP CARTRIDGE {briefIdx + 1}/{squadWords.length} · {squadTitle}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginTop: 2 }}>
                <div className="wb-syllable-word">
                  {briefWord.word}
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ fontFamily: 'var(--font-mono)', fontSize: 14, color: '#7dd3fc' }}
                  onClick={() => speakEnglish(briefWord.word, state.speechRate)}
                  title="点击听发音"
                >
                  <Volume2 size={15} /> {briefWord.ipa}
                </button>
              </div>

              <div style={{ fontSize: 17, fontWeight: 800, color: 'var(--accent-amber)', marginTop: 4 }}>
                {briefWord.pos} {briefWord.zh}
                <span style={{ fontSize: 12.5, fontWeight: 500, color: '#cbd5e1', marginLeft: 10 }}>
                  {briefWord.tip}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginTop: 10, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 12.5, color: '#94a3b8' }}>
                  例句：{briefWord.example}
                </span>
                <button
                  id="btn-brief-next"
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    if (briefIdx + 1 < squadWords.length) {
                      const next = briefIdx + 1;
                      setBriefIdx(next);
                      SFX.loadBullet();
                      emitRangeShot(-1, true, { loadMag: true });
                      speakEnglish(squadWords[next].word, state.speechRate);
                    } else {
                      enterSnipePhase(squadWords);
                    }
                  }}
                >
                  {briefIdx + 1 < squadWords.length ? (
                    <>
                      <span>装填下一发 ({briefIdx + 2}/{squadWords.length}) [Space]</span>
                      <ArrowRight size={16} />
                    </>
                  ) : (
                    <>
                      <Crosshair size={16} />
                      <span>
                        {gameMode === 'siege'
                          ? '装弹完毕 · 拦截俯冲无人机！'
                          : gameMode === 'extraction'
                            ? '装弹完毕 · 空降突入金库！'
                            : gameMode === 'tower'
                              ? '装弹完毕 · 进中路清兵推塔！'
                              : '装弹完毕 · 进 3D 实弹清靶！'}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ==================== PHASE 2 OVERLAY: 3D LIVE-FIRE 6-MODALITY TRANSFER ELIMINATION ==================== */}
        {phase === 'snipe' && currentSnipeWord && currentSnipeQuestion && (
          <>
            <div className="range3d-intel-banner">
              <div className="range3d-intel-header">
                <span
                  className={`tag ${
                    currentSnipeQuestion.modality === 'audio_only' ||
                    currentSnipeQuestion.modality === 'en2zh'
                      ? 'tag-cyan'
                      : 'tag-amber'
                  }`}
                >
                  {VOCAB_MODALITY_LABELS[currentSnipeQuestion.modality]}
                </span>
                {currentSnipeItem?.isIsomorphicRetest && (
                  <span className="tag" style={{ color: '#E2B86B', background: 'rgba(226,184,107,0.14)' }}>
                    异构复测
                  </span>
                )}
                {currentSnipeQuestion.blindAudio ? (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() =>
                      speakEnglish(
                        currentSnipeQuestion.audioText || currentSnipeWord.word,
                        state.speechRate
                      )
                    }
                  >
                    <Volume2 size={14} /> 听声辨词 · 重播读音
                  </button>
                ) : (
                  currentSnipeQuestion.ipa &&
                  !currentSnipeQuestion.silentBeforeAnswer && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ fontFamily: 'var(--font-mono)', color: '#7dd3fc' }}
                      onClick={() =>
                        speakEnglish(
                          currentSnipeQuestion.audioText || currentSnipeWord.word,
                          state.speechRate
                        )
                      }
                    >
                      <Headphones size={13} /> {currentSnipeQuestion.ipa}
                    </button>
                  )
                )}
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontWeight: 800,
                    fontSize: 13,
                    color: snipeTimeLeft <= 4 ? 'var(--accent-crimson)' : 'var(--accent-cyan)',
                  }}
                >
                  {snipeFeedback && !snipeFeedback.ok ? '已暂停复盘' : `${snipeTimeLeft.toFixed(1)}s`}
                </span>
              </div>
              {currentSnipeQuestion.blindAudio ? (
                <div className="range3d-intel-subcue">
                  {stripUiEmoji(currentSnipeQuestion.subPrompt || '盲听锁定唯一目标')}
                </div>
              ) : (
                <>
                  <div className="range3d-intel-prompt">
                    {renderSentenceWithBlank(stripUiEmoji(currentSnipeQuestion.prompt), {
                      filledWord: snipeFeedback ? snipeFeedback.question.correctText : null,
                      fillState: snipeFeedback ? (snipeFeedback.ok ? 'hit' : 'miss') : null,
                    })}
                  </div>
                  {currentSnipeQuestion.subPrompt && (
                    <div className="range3d-intel-subcue">
                      {stripUiEmoji(currentSnipeQuestion.subPrompt)}
                    </div>
                  )}
                </>
              )}
              <div className="progress-track" style={{ height: 4, marginTop: 6 }}>
                <div
                  className="progress-fill"
                  style={{
                    width: `${(snipeTimeLeft / SNIPE_TIME_LIMIT) * 100}%`,
                    background: snipeTimeLeft <= 4 ? 'var(--accent-crimson)' : 'var(--accent-amber)',
                  }}
                />
              </div>
            </div>

            <div className="range3d-combat-bottom">
              {snipeFeedback && (
                <div
                  className={`range3d-killfeed ${snipeFeedback.ok ? 'ok' : 'miss'}`}
                  style={
                    snipeFeedback.ok
                      ? undefined
                      : {
                          flexWrap: 'wrap',
                          justifyContent: 'center',
                          textAlign: 'center',
                          width: 'min(760px, 100%)',
                          maxWidth: '100%',
                          padding: '10px 14px',
                          gap: 8,
                        }
                  }
                >
                  {snipeFeedback.ok ? (
                    <span>
                      {snipeFeedback.headshot
                        ? 'HEADSHOT 暴击双倍！'
                        : gameMode === 'siege'
                          ? '无人机坠毁！'
                          : gameMode === 'tower'
                            ? '机甲击破 · 大招充能！'
                            : '击倒目标！'}
                      <strong>{snipeFeedback.correctWord.word}</strong> {snipeFeedback.correctWord.ipa} ({snipeFeedback.correctWord.zh})
                      {snipeFeedback.coinsDelta ? ` +${snipeFeedback.coinsDelta} 币` : ''}
                    </span>
                  ) : (
                    <>
                      <div style={{ lineHeight: 1.45 }}>
                        <AlertTriangle size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
                        {snipeFeedback.timedOut ? '倒计时超时遭反击！' : '打偏掉甲！'}
                        正确目标：<strong style={{ color: '#fde047' }}>{snipeFeedback.question.correctText}</strong>{' '}
                        <span style={{ fontFamily: 'var(--font-mono)', color: '#7dd3fc' }}>
                          {snipeFeedback.correctWord.word} {snipeFeedback.correctWord.ipa}
                        </span>{' '}
                        ({snipeFeedback.correctWord.pos} {snipeFeedback.correctWord.zh})
                        <div style={{ fontSize: 12, color: '#fde68a', marginTop: 3, fontWeight: 500 }}>
                          {snipeFeedback.question.explanation}（已安排 2–3 题后异构变式复测）
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => speakEnglish(snipeFeedback.correctWord.word, state.speechRate)}
                        >
                          <Volume2 size={13} /> 听发音
                        </button>
                        <button
                          id="btn-snipe-continue"
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={proceedAfterSnipeFeedback}
                        >
                          <ArrowRight size={14} /> 我记住了，继续
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              <div className="range3d-skills-row range3d-combat-tools-row">
                <button
                  id="btn-skill-emp"
                  type="button"
                  className="range3d-skill-chip"
                  disabled={empCharges <= 0 || Boolean(snipeFeedback)}
                  onClick={activateEmpSkill}
                >
                  <Zap size={13} />
                  <span>
                    <span className="kbd-hint">[Q] </span>
                    {mpLearning ? 'EMP 净扰' : 'EMP 排雷'} ({empCharges})
                  </span>
                </button>
                <button
                  id="btn-skill-slowmo"
                  type="button"
                  className={`range3d-skill-chip ${slowMoActive ? 'active' : ''}`}
                  disabled={slowMoCharges <= 0 || slowMoActive || Boolean(snipeFeedback)}
                  onClick={activateSlowMoSkill}
                >
                  <Timer size={13} />
                  <span>
                    <span className="kbd-hint">[E] </span>
                    {mpLearning
                      ? slowMoActive
                        ? '缓时力场中'
                        : `缓时力场 (${slowMoCharges})`
                      : slowMoActive
                        ? '子弹时间中'
                        : `子弹时间 (${slowMoCharges})`}
                  </span>
                </button>
                {gameMode === 'tower' && (
                  <button
                    id="btn-skill-ult"
                    type="button"
                    className={`range3d-skill-chip ${ultCharge >= 100 ? 'ult-ready' : ''}`}
                    disabled={ultCharge < 100}
                    onClick={activateOrbitalUlt}
                  >
                    <Rocket size={13} />
                    <span>
                      <span className="kbd-hint">[R] </span>
                      {ultCharge >= 100
                        ? mpLearning
                          ? '星穹光束 READY!'
                          : '天基核爆 READY!'
                        : `${mpLearning ? '星能充能' : '大招'} ${ultCharge}%`}
                    </span>
                  </button>
                )}
                {orderedCombatGadgets.map((g) => {
                  const qty = eco.gadgetStock[g.id] || 0;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      className={`range3d-skill-chip ${qty > 0 ? 'gadget-ready' : 'gadget-empty'}`}
                      disabled={Boolean(snipeFeedback)}
                      style={{
                        borderColor: qty > 0 ? `${g.color}88` : undefined,
                        color: qty > 0 ? g.color : '#64748b',
                        opacity: qty > 0 ? 1 : 0.65,
                      }}
                      title={`${sanitizeTacticalCopyForMp(g.name)}：${sanitizeTacticalCopyForMp(g.tagline)}`}
                      onClick={() => triggerCombatRangeGadget(g.id)}
                    >
                      {mpLearning ? MP_SAFE_GADGET_CHIP[g.id] : g.name.slice(0, 2)} ×{qty}
                    </button>
                  );
                })}
              </div>

              <div className="range3d-quick-fire-bar">
                {currentSnipeQuestion.options.map((optText, idx) => {
                  const isChosen = snipeFeedback?.chosenIdx === idx;
                  const isRight = Boolean(snipeFeedback && idx === currentSnipeQuestion.answerIndex);
                  const empOut = empDisabledLanes.includes(idx);
                  const isCjkOpt = /[\u4e00-\u9fff]/.test(optText);
                  return (
                    <button
                      key={`${currentSnipeQuestion.id}-${idx}`}
                      id={`wb-snipe-opt-${idx}`}
                      type="button"
                      disabled={Boolean(snipeFeedback) || empOut}
                      className={`range3d-fire-btn ${
                        empOut
                          ? 'emp-out'
                          : isRight
                            ? 'correct'
                            : isChosen && !snipeFeedback?.ok
                              ? 'wrong'
                              : ''
                      }`}
                      onClick={() => handleSnipeChoice(idx, false)}
                    >
                      <span className="kbd-key">{idx + 1}</span>
                      <span
                        style={{
                          fontFamily: isCjkOpt ? 'var(--font-sans)' : 'var(--font-mono)',
                          fontWeight: 800,
                        }}
                      >
                        {optText}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* ==================== PHASE 3 OVERLAY: BOSS CORE / MOTHERSHIP / VAULT / TURRET PRECISION SPELLING CHOICE ==================== */}
        {phase === 'spell' && currentSpellWord && (
          <>
            <div className="range3d-intel-banner">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
                <span className="tag tag-cyan">
                  {gameMode === 'siege'
                    ? `穿甲拼写选配 · 空中母舰 护盾 ${armorPct}%`
                    : gameMode === 'extraction'
                      ? `精准拼写选配 · ${VAULT_TIERS[Math.min(2, vaultTier)].tag} 锁芯 ${armorPct}%`
                      : gameMode === 'tower'
                        ? `穿甲拼写选配 · 激光防御塔 HP ${towerHpPct}%`
                        : `精准拼写选配 · 3D 重甲核心 ${armorPct}%`}
                </span>
                <strong style={{ fontSize: 19, color: '#f8fafc' }}>
                  {currentSpellWord.pos} {currentSpellWord.zh}
                </strong>
                {spellFeedback ? (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ fontFamily: 'var(--font-mono)', color: '#7dd3fc' }}
                    onClick={() => speakEnglish(currentSpellWord.word, state.speechRate)}
                  >
                    <Volume2 size={13} /> {currentSpellWord.ipa}
                  </button>
                ) : (
                  <span
                    className="tag"
                    style={{
                      fontFamily: 'var(--font-mono)',
                      color: '#7dd3fc',
                      background: 'rgba(56, 189, 248, 0.14)',
                    }}
                  >
                    {currentSpellWord.ipa}
                  </span>
                )}
                {!spellFeedback && (
                  <button
                    id="btn-wb-spell-hint"
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={showHintLevel >= 2}
                    onClick={() => {
                      SFX.click();
                      setShowHintLevel((v) => Math.min(2, v + 1));
                    }}
                  >
                    <Eye size={13} />{' '}
                    {showHintLevel === 0 ? '首尾提示' : showHintLevel === 1 ? '音节提示' : '已展开全提示'}
                  </button>
                )}
                {gameMode === 'tower' && (
                  <button
                    id="btn-skill-ult-spell"
                    type="button"
                    className={`range3d-skill-chip ${ultCharge >= 100 ? 'ult-ready' : ''}`}
                    disabled={ultCharge < 100}
                    onClick={activateOrbitalUlt}
                  >
                    <Rocket size={13} />{' '}
                    {ultCharge >= 100 ? '[R] 放天基核爆大招!' : `大招 ${ultCharge}%`}
                  </button>
                )}
              </div>
              {showHintLevel > 0 && (
                <div style={{ fontSize: 12.5, fontFamily: 'var(--font-mono)', color: 'var(--accent-amber)', marginTop: 4 }}>
                  {showHintLevel === 1
                    ? `首尾字母：${currentSpellWord.word[0]} ${'_ '.repeat(Math.max(1, currentSpellWord.word.length - 2))}${currentSpellWord.word.slice(-1)} (${currentSpellWord.word.length}位)`
                    : `音节结构：${splitSyllables(currentSpellWord.word).map((c) => `${c[0]}${'·'.repeat(Math.max(0, c.length - 1))}`).join(' - ')}`}
                </div>
              )}
            </div>

            <div className="range3d-combat-bottom">
              {spellFeedback && (
                <div
                  className={`range3d-killfeed ${spellFeedback.ok ? 'ok' : 'miss'}`}
                  style={
                    spellFeedback.ok
                      ? undefined
                      : {
                          flexWrap: 'wrap',
                          justifyContent: 'center',
                          textAlign: 'center',
                          width: 'min(760px, 100%)',
                          maxWidth: '100%',
                          padding: '10px 14px',
                          gap: 8,
                        }
                  }
                >
                  {spellFeedback.ok ? (
                    <>
                      <CheckCircle2 size={15} />
                      <span>{spellFeedback.message}</span>
                    </>
                  ) : (
                    <>
                      <div style={{ lineHeight: 1.45 }}>
                        <AlertTriangle size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
                        装甲弹开！正确拼写：<strong style={{ color: '#fde047' }}>{spellFeedback.word.word}</strong>{' '}
                        <span style={{ fontFamily: 'var(--font-mono)', color: '#7dd3fc' }}>
                          {spellFeedback.word.ipa}
                        </span>{' '}
                        ({spellFeedback.word.zh})
                        <div style={{ fontSize: 12, color: '#fde68a', marginTop: 3, fontWeight: 500 }}>
                          音节：{splitSyllables(spellFeedback.word.word).join(' · ')} ｜ {spellFeedback.word.tip}（已加入队尾复测）
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => speakEnglish(spellFeedback.word.word, state.speechRate)}
                        >
                          <Volume2 size={13} /> 听发音
                        </button>
                        <button
                          id="btn-spell-continue"
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={proceedAfterSpellFeedback}
                        >
                          <ArrowRight size={14} /> 我记住了，继续
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              <div className="range3d-skills-row range3d-combat-tools-row">
                {orderedCombatGadgets.map((g) => {
                  const qty = eco.gadgetStock[g.id] || 0;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      className={`range3d-skill-chip ${qty > 0 ? 'gadget-ready' : 'gadget-empty'}`}
                      disabled={Boolean(spellFeedback)}
                      style={{
                        borderColor: qty > 0 ? `${g.color}88` : undefined,
                        color: qty > 0 ? g.color : '#64748b',
                        opacity: qty > 0 ? 1 : 0.65,
                      }}
                      title={`${g.name}：${g.tagline}`}
                      onClick={() => triggerCombatRangeGadget(g.id)}
                    >
                      {g.name.slice(0, 2)} ×{qty}
                    </button>
                  );
                })}
              </div>

              <div className="range3d-quick-fire-bar">
                {spellChoiceOptions.map((opt, idx) => {
                  const isRight = Boolean(spellFeedback && idx === spellFeedback.correctIdx);
                  const isWrong = Boolean(
                    spellFeedback && !spellFeedback.ok && idx === spellFeedback.pickedIdx
                  );
                  return (
                    <button
                      key={`${currentSpellWord.id}-${idx}-${opt}`}
                      id={`wb-spell-choice-${idx}`}
                      type="button"
                      disabled={Boolean(spellFeedback)}
                      className={`range3d-fire-btn ${
                        isRight ? 'correct' : isWrong ? 'wrong' : ''
                      }`}
                      onClick={() => handleSpellChoice(idx)}
                    >
                      <span className="kbd-key">{idx + 1}</span>
                      <span
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontWeight: 800,
                          letterSpacing: '0.03em',
                        }}
                      >
                        {opt}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* ==================== PHASE 4 OVERLAY: 50M 3D SNIPER SCOPE TRANSFER VERIFICATION ==================== */}
        {phase === 'context' && currentContextWord && currentContextQuestion && (
          <>
            <div className="range3d-intel-banner">
              <div className="range3d-intel-header">
                <span className="tag tag-cyan">
                  {mpLearning ? '50M 光学迁移验证' : '50M 狙击迁移验证'} ({contextIdx + 1}/{contextTotalCount})
                </span>
                <span className="tag tag-amber">
                  {VOCAB_MODALITY_LABELS[currentContextQuestion.modality]}
                </span>
                {currentContextItem?.isIsomorphicRetest && (
                  <span className="tag" style={{ color: '#E2B86B', background: 'rgba(226,184,107,0.14)' }}>
                    异构复测
                  </span>
                )}
                {currentContextQuestion.blindAudio && !contextFeedback && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() =>
                      speakEnglish(
                        currentContextQuestion.audioText || currentContextWord.word,
                        state.speechRate
                      )
                    }
                  >
                    <Volume2 size={13} /> 重播读音
                  </button>
                )}
                {contextFeedback && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => speakEnglish(currentContextWord.example, state.speechRate)}
                  >
                    <Headphones size={13} /> 听完整例句
                  </button>
                )}
              </div>
              <div className="range3d-intel-prompt">
                {renderSentenceWithBlank(stripUiEmoji(currentContextQuestion.prompt), {
                  filledWord: contextFeedback ? contextFeedback.question.correctText : null,
                  fillState: contextFeedback ? (contextFeedback.ok ? 'hit' : 'miss') : null,
                })}
              </div>
              {currentContextQuestion.subPrompt && (
                <div className="range3d-intel-subcue">
                  {stripUiEmoji(currentContextQuestion.subPrompt)}
                </div>
              )}
            </div>

            <div className="range3d-combat-bottom">
              {contextFeedback && (
                <div
                  className={`range3d-killfeed ${contextFeedback.ok ? 'ok' : 'miss'}`}
                  style={
                    contextFeedback.ok
                      ? undefined
                      : {
                          flexWrap: 'wrap',
                          justifyContent: 'center',
                          textAlign: 'center',
                          width: 'min(760px, 100%)',
                          maxWidth: '100%',
                          padding: '10px 14px',
                          gap: 8,
                        }
                  }
                >
                  {contextFeedback.ok ? (
                    <span>
                      {mpLearning
                        ? contextFeedback.headshot
                          ? '50M 精准共振 ×2！'
                          : '50M 脉冲锁定！'
                        : contextFeedback.headshot
                          ? '50M 爆头双倍狙杀！'
                          : '50M 一枪狙杀！'}
                      <strong>{contextFeedback.question.correctText}</strong>
                      {contextFeedback.coinsDelta ? ` +${contextFeedback.coinsDelta} 币` : ''}
                    </span>
                  ) : (
                    <>
                      <div style={{ lineHeight: 1.45 }}>
                        <AlertTriangle size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
                        弹道偏离！正确目标：<strong style={{ color: '#fde047' }}>{contextFeedback.question.correctText}</strong>{' '}
                        <span style={{ fontFamily: 'var(--font-mono)', color: '#7dd3fc' }}>
                          {contextFeedback.correctWord.word} {contextFeedback.correctWord.ipa}
                        </span>{' '}
                        ({contextFeedback.correctWord.pos} {contextFeedback.correctWord.zh})
                        <div style={{ fontSize: 12, color: '#fde68a', marginTop: 3, fontWeight: 500 }}>
                          {contextFeedback.question.explanation}（已安排 2–3 题后异构复测）
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => speakEnglish(contextFeedback.correctWord.word, state.speechRate)}
                        >
                          <Volume2 size={13} /> 听单词
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => speakEnglish(contextFeedback.correctWord.example, state.speechRate)}
                        >
                          <Headphones size={13} /> 听例句
                        </button>
                        <button
                          id="btn-context-continue"
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={proceedAfterContextFeedback}
                        >
                          <ArrowRight size={14} /> 我记住了，继续
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              <div className="range3d-skills-row range3d-combat-tools-row">
                <button
                  type="button"
                  className="range3d-skill-chip"
                  disabled={empCharges <= 0 || Boolean(contextFeedback)}
                  onClick={activateEmpSkill}
                >
                  <Zap size={13} />
                  <span>
                    <span className="kbd-hint">[Q] </span>
                    {mpLearning ? 'EMP 净扰' : 'EMP 排雷'} ({empCharges})
                  </span>
                </button>
                <button
                  type="button"
                  className={`range3d-skill-chip ${slowMoActive ? 'active' : ''}`}
                  disabled={slowMoCharges <= 0 || slowMoActive || Boolean(contextFeedback)}
                  onClick={activateSlowMoSkill}
                >
                  <Timer size={13} />
                  <span>
                    <span className="kbd-hint">[E] </span>
                    {mpLearning
                      ? slowMoActive
                        ? '缓时力场中'
                        : `缓时力场 (${slowMoCharges})`
                      : slowMoActive
                        ? '子弹时间中'
                        : `子弹时间 (${slowMoCharges})`}
                  </span>
                </button>
                {gameMode === 'tower' && (
                  <button
                    id="btn-skill-ult-ctx"
                    type="button"
                    className={`range3d-skill-chip ${ultCharge >= 100 ? 'ult-ready' : ''}`}
                    disabled={ultCharge < 100}
                    onClick={activateOrbitalUlt}
                  >
                    <Rocket size={13} />
                    <span>
                      <span className="kbd-hint">[R] </span>
                      {ultCharge >= 100
                        ? mpLearning
                          ? '星穹光束 READY!'
                          : '天基核爆 READY!'
                        : `${mpLearning ? '星能充能' : '大招'} ${ultCharge}%`}
                    </span>
                  </button>
                )}
                {orderedCombatGadgets.map((g) => {
                  const qty = eco.gadgetStock[g.id] || 0;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      className={`range3d-skill-chip ${qty > 0 ? 'gadget-ready' : 'gadget-empty'}`}
                      disabled={Boolean(contextFeedback)}
                      style={{
                        borderColor: qty > 0 ? `${g.color}88` : undefined,
                        color: qty > 0 ? g.color : '#64748b',
                        opacity: qty > 0 ? 1 : 0.65,
                      }}
                      title={`${sanitizeTacticalCopyForMp(g.name)}：${sanitizeTacticalCopyForMp(g.tagline)}`}
                      onClick={() => triggerCombatRangeGadget(g.id)}
                    >
                      {mpLearning ? MP_SAFE_GADGET_CHIP[g.id] : g.name.slice(0, 2)} ×{qty}
                    </button>
                  );
                })}
              </div>

              <div className="range3d-quick-fire-bar">
                {currentContextQuestion.options.map((optText, idx) => {
                  const isChosen = contextFeedback?.chosenIdx === idx;
                  const isRight = Boolean(contextFeedback && idx === currentContextQuestion.answerIndex);
                  const empOut = empDisabledLanes.includes(idx);
                  const isCjkOpt = /[\u4e00-\u9fff]/.test(optText);
                  return (
                    <button
                      key={`${currentContextQuestion.id}-${idx}`}
                      id={`wb-ctx-opt-${idx}`}
                      type="button"
                      disabled={Boolean(contextFeedback) || empOut}
                      className={`range3d-fire-btn ${
                        empOut
                          ? 'emp-out'
                          : isRight
                            ? 'correct'
                            : isChosen && !contextFeedback?.ok
                              ? 'wrong'
                              : ''
                      }`}
                      onClick={() => handleContextChoice(idx, false)}
                    >
                      <span className="kbd-key">{idx + 1}</span>
                      <span
                        style={{
                          fontFamily: isCjkOpt ? 'var(--font-sans)' : 'var(--font-mono)',
                          fontWeight: 800,
                        }}
                      >
                        {optText}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* ==================== MODE 3 DELTA FORCE EXTRACTION DECISION: SAFE EXTRACT vs PUSH DEEPER ==================== */}
        {phase === 'extract_decision' && (
          <div className="range3d-combat-bottom">
            <div className="range3d-extract-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
                <Gem size={20} color="#fde047" />
                <strong style={{ fontSize: 20, color: '#fde047' }}>
                  {VAULT_TIERS[Math.min(2, vaultTier)].tag} 已破开 · 大红入包！
                </strong>
              </div>

              <div style={{ display: 'flex', justifyContent: 'center', gap: 14, flexWrap: 'wrap', marginTop: 8 }}>
                <span className="tag tag-amber" style={{ fontSize: 13.5, padding: '4px 10px' }}>
                  战术背包：+{extractionBag.toLocaleString()} 星盾币
                </span>
                {extractionRelics.map((relic) => (
                  <span key={relic} className="tag tag-emerald" style={{ fontSize: 13, padding: '4px 10px' }}>
                    大红 · {relic}
                  </span>
                ))}
              </div>

              {extractionDropped > 0 && (
                <div style={{ fontSize: 12, color: '#fda4af', marginTop: 6 }}>
                  本局曾破甲掉落 -{extractionDropped.toLocaleString()} 币，立即撤离可锁定当前剩余全部战利品
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap', marginTop: 12 }}>
                <button
                  id="btn-extract-safe"
                  type="button"
                  className="btn btn-emerald"
                  onClick={handleExtractSafe}
                >
                  <Plane size={16} /> 呼叫直升机安全撤离（锁定 +{extractionBag.toLocaleString()} 币）
                </button>

                {vaultTier < 2 && (
                  <button
                    id="btn-extract-deeper"
                    type="button"
                    className="btn btn-primary"
                    onClick={handleExtractPushDeeper}
                  >
                    <AlertTriangle size={16} /> 深入 {VAULT_TIERS[vaultTier + 1].tag}（抢「{VAULT_TIERS[vaultTier + 1].relic}」+{VAULT_TIERS[vaultTier + 1].bonusCoins.toLocaleString()}币 · 破甲掉半包）
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== PHASE 5 OVERLAY: 3D CAMPAIGN / RANGE SETTLEMENT ==================== */}
        {phase === 'summary' && (
          <div className="range3d-combat-bottom">
            <div className="range3d-brief-card" style={{ textAlign: 'center' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                {gameMode === 'roam' && lastRoamResult?.medevacFailed ? (
                  <AlertTriangle size={20} color="#fb7185" />
                ) : gameMode === 'roam' && lastRoamResult?.bossDefeated ? (
                  <Trophy size={20} color="#fde047" />
                ) : (
                  <Award size={20} color="var(--accent-amber)" />
                )}
                <strong style={{ fontSize: 19 }}>
                  {gameMode === 'roam' && lastRoamResult
                    ? lastRoamResult.medevacFailed
                      ? `紧急医疗撤离 · ${activeRoamStageDef.title}`
                      : lastRoamResult.bossDefeated
                        ? `${mpLearning ? '净化领主通关' : '击杀 BOSS 通关'} · ${activeRoamStageDef.title}`
                        : `安全撤离 · ${activeRoamStageDef.title}`
                    : `${phaseTitleMap.summary} · ${squadTitle}`}
                </strong>
                <span className="tag tag-emerald" style={{ fontSize: 11 }}>
                  本地已自动存档
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'center', gap: 14, marginTop: 8, flexWrap: 'wrap' }}>
                {gameMode === 'roam' && lastRoamResult ? (
                  <>
                    <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, color: 'var(--accent-emerald)' }}>
                      补给破解：{lastRoamResult.cratesOpened}/{lastRoamResult.totalCrates} 箱
                    </span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, color: 'var(--accent-cyan)' }}>
                      首击正确率：{lastRoamResult.firstTryPct}%
                    </span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, color: '#fda4af' }}>
                      {mpLearning ? '净化目标' : '击毙敌军'} ×{lastRoamResult.enemiesDefeated}
                    </span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, color: '#fde047' }}>
                      战绩分：{lastRoamResult.score}
                    </span>
                  </>
                ) : (
                  <>
                    <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, color: 'var(--accent-emerald)' }}>
                      本轮攻克：{squadWords.length} 词
                    </span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, color: 'var(--accent-cyan)' }}>
                      命中率：{firstTryPct}%
                    </span>
                    {lastRangeScore > 0 && (
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, color: '#fde047' }}>
                        校准分 {lastRangeScore}（{mpLearning ? '共振星力' : '实战伤害'} +{combatPower.rangeTier.damageBonusPct}%）
                      </span>
                    )}
                  </>
                )}
                {gameMode === 'siege' && (
                  <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, color: '#7dd3fc' }}>
                    {mpLearning ? '星盾耐久' : '基地耐久'}：{baseHp}%{baseHp >= 80 ? ' (完美守护 +250币)' : ''}
                  </span>
                )}
                {gameMode === 'tower' && (
                  <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, color: '#d8b4fe' }}>
                    {towerHpPct === 0
                      ? mpLearning
                        ? '矩阵净化 (+2星 +300币)'
                        : '敌塔摧毁 (+2星 +300币)'
                      : `${mpLearning ? '矩阵剩余' : '敌塔剩余'} ${towerHpPct}%`}
                    {ultUsedCount > 0 ? ` · ${mpLearning ? '星能光束' : '轨道炮'} ×${ultUsedCount}` : ''}
                  </span>
                )}
                {(gameMode === 'roam' || gameMode === 'extraction') && extractionRelics.length > 0 && (
                  <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, color: '#fde047' }}>
                    {mpLearning ? '典藏珍宝' : '大红珍宝'}：{extractionRelics.join(' / ')}
                  </span>
                )}
                {headshotCount > 0 && (
                  <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, color: '#fde047' }}>
                    {mpLearning ? '精准共振' : '爆头'} ×{headshotCount}
                  </span>
                )}
                <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, color: 'var(--accent-amber)' }}>
                  +{earnedCoins.toLocaleString()} 星盾币
                </span>
              </div>

              {gameMode !== 'roam' && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginTop: 10 }}>
                  {squadWords.map((w) => {
                    const hadMiss = missedWordIds.includes(w.id);
                    return (
                      <button
                        key={w.id}
                        type="button"
                        className={`tag ${hadMiss ? 'tag-amber' : 'tag-emerald'}`}
                        style={{ padding: '4px 9px', fontSize: 12.5 }}
                        onClick={() => speakEnglish(w.word, state.speechRate)}
                      >
                        {hadMiss ? '↺ 复测通过 ' : '✓ '}
                        <strong>{w.word}</strong>{' '}
                        <span style={{ opacity: 0.85, fontFamily: 'var(--font-mono)', fontSize: 11.5 }}>{w.ipa}</span>{' '}
                        ({w.zh})
                      </button>
                    );
                  })}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                {!unitFunnel.step3UnitExamPassed && (
                  <button
                    id="btn-summary-launch-unit-mission"
                    type="button"
                    className="btn btn-primary"
                    style={{
                      background: 'linear-gradient(135deg, #E2B86B 0%, #C8973E 100%)',
                      color: '#0D1117',
                      borderColor: '#E2B86B',
                      fontWeight: 800,
                    }}
                    onClick={() => launchUnitMission(sector)}
                  >
                    <Swords size={15} />{' '}
                    {mpLearning
                      ? `星力已就绪 → 出征 ${sectorInfo.unitLabel} 六幕总攻（领星辉宝箱）`
                      : `火力已就绪 → 出征 ${sectorInfo.unitLabel} 六幕总攻（领传奇金箱 + 2密匙）`}
                  </button>
                )}
                {gameMode === 'roam' && lastRoamResult ? (
                  <>
                    {lastRoamResult.stageCleared &&
                      !state.campaignStages?.[activeRoamStageDef.key]?.rewardClaimed && (
                        <button
                          id="btn-summary-claim-reward"
                          type="button"
                          className="btn btn-primary"
                          style={{
                            background: getSkinSpec(activeRoamStageDef.rewardSkinId).color,
                            color: '#090d14',
                            borderColor: getSkinSpec(activeRoamStageDef.rewardSkinId).color,
                          }}
                          onClick={() =>
                            openRewardClaimTrial({
                              skinId: activeRoamStageDef.rewardSkinId,
                              stageKey: activeRoamStageDef.key,
                              nextWeaponLevel: activeRoamStageDef.rewardWeaponLevel,
                              rewardTitle: activeRoamStageDef.rewardTitle,
                            })
                          }
                        >
                          <Gift size={15} /> 进阶试炼领取「{activeRoamStageDef.rewardTitle}」
                        </button>
                      )}
                    {lastRoamResult.stageCleared && activeRoamStageDef.stage < 5 ? (
                      <>
                        <button
                          id="btn-summary-next-stage"
                          type="button"
                          className="btn btn-emerald"
                          onClick={() =>
                            launchCampaignStage((activeRoamStageDef.stage + 1) as StageIndex)
                          }
                        >
                          <ArrowRight size={15} /> 挑战第 {activeRoamStageDef.stage + 1} 关（先温故本关）
                        </button>
                        <button
                          id="btn-summary-rematch"
                          type="button"
                          className="btn btn-primary"
                          onClick={() => openRematchGate(activeRoamStageDef)}
                        >
                          <Skull size={15} /> 再战本关（需答3题）
                        </button>
                      </>
                    ) : (
                      <button
                        id="btn-summary-rematch"
                        type="button"
                        className="btn btn-primary"
                        onClick={() => openRematchGate(activeRoamStageDef)}
                      >
                        <Skull size={15} /> 再战「{activeRoamStageDef.shortTitle}」（需答3题）
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        setPhase('map');
                        setVaultBreached(false);
                      }}
                    >
                      <RotateCcw size={14} />{' '}
                      {mpLearning ? '返回星域大厅 / 星能校准' : '返回战区大厅 / 换枪换皮'}
                    </button>
                  </>
                ) : (
                  <>
                    {pendingBatchWords.length > 0 ? (
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => {
                          const next5 = pendingBatchWords.slice(0, 5);
                          const rest = pendingBatchWords.slice(5);
                          launchSquad(
                            next5,
                            `${activeModeLabel} · 队列继续（剩 ${pendingBatchWords.length} 词）`,
                            false,
                            rest
                          );
                        }}
                      >
                        <ArrowRight size={15} /> 继续下一批 5 词（剩 {pendingBatchWords.length} 词）
                      </button>
                    ) : (
                      <button
                        id="btn-summary-range-rematch"
                        type="button"
                        className="btn btn-primary"
                        onClick={() => {
                          SFX.click();
                          void import('../data/campaignSystem').then(({ buildRangeRematchTasks }) => {
                            const rematchTasks = buildRangeRematchTasks(sector, squadWords, curriculum);
                            setActiveTrial({
                              mode: 'rematch',
                              title: `再战试炼 · ${activeModeLabel}`,
                              subtitle: mpLearning
                                ? '再战必须答完并通过全部 3 道核心题才可重新充能！'
                                : '再战必须答完并通过全部 3 道核心题才可重新开火！',
                              accentColor: '#f59e0b',
                              tasks: rematchTasks,
                              passMinCorrect: rematchTasks.length,
                              onConfirm: () => launchRandomFive(true),
                            });
                          });
                        }}
                      >
                        <Shuffle size={15} /> {mpLearning ? '再战词阵（需答3题）' : '再战靶场（需答3题）'}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-emerald"
                      onClick={() => onJumpToNextStage(sector)}
                    >
                      <Zap size={15} /> 本单元专项精练
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        setPhase('map');
                        setVaultBreached(false);
                      }}
                    >
                      <RotateCcw size={14} /> 返回大厅
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
        {/* ==================== CLEAN ON-DEMAND UNIT & WORD PICKER MODAL ==================== */}
        {phase === 'map' && showWordPicker && (
          <div className="wpicker-backdrop" onClick={() => setShowWordPicker(false)}>
            <div className="wpicker-modal" onClick={(e) => e.stopPropagation()}>
              <div className="wpicker-header">
                <div>
                  <strong style={{ fontSize: 16.5 }}>
                    选单元与词 — {getCurriculumUnitLabel(curriculum, sector)}（{sectorInfo.titleZh}）
                  </strong>
                  <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
                    可本单元全选、只选未过词，或跨单元自由勾选任意具体词
                  </div>
                </div>
                <button
                  id="btn-close-word-picker"
                  type="button"
                  className="hud-icon-btn"
                  onClick={() => setShowWordPicker(false)}
                  aria-label="关闭选词窗"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Unit Tabs */}
              <div className="wpicker-units">
                {SECTORS.map((sec) => {
                  const list = activeVocabPool.filter((w) => w.sector === sec.id);
                  const done = list.filter((w) => (state.vocabMastery[w.id]?.spellingHits || 0) > 0).length;
                  const selInUnit = list.filter((w) => selectedIds.includes(w.id)).length;
                  const active = sec.id === sector;
                  return (
                    <button
                      key={sec.id}
                      id={`wb-unit-${sec.id}`}
                      type="button"
                      className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => {
                        SFX.click();
                        setSector(sec.id);
                        onSelectSector?.(sec.id);
                      }}
                    >
                      <span>{sec.id === 'G7' ? '新兵前哨' : sec.id}</span>
                      <span style={{ opacity: 0.75, fontFamily: 'var(--font-mono)', fontSize: 11 }}>
                        {done}/{list.length}
                      </span>
                      {selInUnit > 0 && (
                        <span className="tag tag-emerald" style={{ padding: '0 4px', fontSize: 10 }}>
                          选{selInUnit}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Quick Selection Presets */}
              <div className="wpicker-actions">
                <button
                  id="btn-select-all-unit"
                  type="button"
                  className={`btn btn-sm ${isWholeUnitSelected ? 'btn-emerald' : 'btn-primary'}`}
                  onClick={toggleSelectWholeUnit}
                >
                  {isWholeUnitSelected ? <CheckSquare size={14} /> : <Square size={14} />}
                  <span>
                    {isWholeUnitSelected
                      ? `取消全选 (${unitWords.length}词)`
                      : `本单元全选 (${unitWords.length}词)`}
                  </span>
                </button>
                <button
                  id="btn-select-unmastered"
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={selectUnmasteredInUnit}
                >
                  只选未过词
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={selectRandomFiveInUnit}
                >
                  随机 5 词
                </button>
                <button
                  id="btn-wb-boss-10"
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={launchUnitBoss}
                >
                  10词拼写总检
                </button>
                {selectedIds.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      SFX.click();
                      setSelectedIds([]);
                    }}
                  >
                    清空 ({selectedIds.length})
                  </button>
                )}
              </div>

              {/* Clean Compact Word Grid (no noisy paragraphs!) */}
              <div className="wpicker-grid">
                {unitWords.map((w) => {
                  const rec = state.vocabMastery[w.id];
                  const spelled = (rec?.spellingHits || 0) > 0;
                  const checked = selectedIds.includes(w.id);

                  return (
                    <div
                      key={w.id}
                      role="button"
                      tabIndex={0}
                      className={`wpicker-chip ${checked ? 'selected' : ''} ${spelled ? 'cleared' : ''}`}
                      onClick={() => toggleWordSelection(w.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          toggleWordSelection(w.id);
                        }
                      }}
                    >
                      <button
                        type="button"
                        className="wpicker-speak"
                        onClick={(e) => {
                          e.stopPropagation();
                          speakEnglish(w.word, state.speechRate);
                        }}
                        title="听发音"
                      >
                        <Volume2 size={13} />
                      </button>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, minWidth: 0 }}>
                          <span className="wpicker-word">{w.word}</span>
                          <span className="wpicker-ipa">{w.ipa}</span>
                        </div>
                        <div className="wpicker-zh">{w.zh}</div>
                      </div>
                      <span style={{ color: checked ? 'var(--accent-amber)' : spelled ? 'var(--accent-emerald)' : '#64748b' }}>
                        {checked ? <CheckSquare size={16} /> : <Square size={16} />}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Clean Sticky Footer Launch Bar */}
              <div className="wpicker-footer">
                <div style={{ fontSize: 13, color: '#cbd5e1' }}>
                  {selectedIds.length > 0 ? (
                    <>
                      已锁定 <strong style={{ color: 'var(--accent-amber)' }}>{selectedIds.length}</strong> 个词（当前单元 {unitSelectedCount} 词）
                    </>
                  ) : (
                    '点上方词卡勾选，或直接全选本单元'
                  )}
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {selectedIds.length > 5 && (
                    <button
                      id="btn-launch-selected-batched"
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => launchSelectedWords(true)}
                    >
                      <Sparkles size={14} /> 分批 5 词连刷（共 {selectedIds.length} 词）
                    </button>
                  )}
                  {selectedIds.length > 0 ? (
                    <button
                      id="btn-launch-selected-all"
                      type="button"
                      className={`btn btn-sm ${selectedIds.length <= 5 ? 'btn-primary' : 'btn-emerald'}`}
                      onClick={() => launchSelectedWords(false)}
                    >
                      <Crosshair size={14} /> 携带所选 {selectedIds.length} 词开打
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => launchRandomFive(true)}
                    >
                      <Shuffle size={14} /> 随机 5 词开打
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
        </section>
      )}

      {/* ==================== MANDATORY PRE-STAGE REVIEW & ESCALATING SKIN CLAIM TRIAL MODAL ==================== */}
      {activeTrial && (
        <Suspense fallback={<TacticalSkeletonLoader variant="modal" label="正在载入战术模块..." />}>
          <TacticalTrialModal
            mode={activeTrial.mode}
            title={activeTrial.title}
            subtitle={activeTrial.subtitle}
            accentColor={activeTrial.accentColor}
            sector={sector}
            tasks={activeTrial.tasks}
            passMinCorrect={activeTrial.passMinCorrect}
            speechRate={state.speechRate}
            gradeLevel={curriculum.currentGrade}
            onRecordAnswer={(payload) => {
              const isSpellTask =
                payload.vocabId &&
                activeTrial.tasks.some(
                  (t) =>
                    t.vocabId === payload.vocabId &&
                    (t.id.startsWith('t-sp-') || t.codename.includes('拼写'))
                );
              onRecordAnswer({
                ...payload,
                vocabMode: isSpellTask ? 'spelling' : payload.vocabMode,
              });
            }}
            onPass={() => {
              const trial = activeTrial;
              setActiveTrial(null);
              if (trial.mode === 'review') {
                setReviewedStageKeys((prev) => ({ ...prev, [trial.targetStageDef.key]: true }));
                startRoamNow(trial.targetStageDef, trial.customWords);
              } else if (trial.mode === 'rematch') {
                trial.onConfirm();
              } else {
                onClaimSkinOrUpgrade({
                  stageKey: trial.stageKey,
                  skinId: trial.rewardSkinId,
                  weaponId: equippedWeapon.id,
                  nextWeaponLevel: trial.nextWeaponLevel,
                });
                setPreviewSkinId(trial.rewardSkinId);
              }
            }}
            onClose={() => setActiveTrial(null)}
          />
        </Suspense>
      )}

      {/* ==================== LOCAL PERSONAL RECORD & COMBAT POWER MODAL ==================== */}
      {showRecordModal && (
        <div className="wpicker-backdrop" onClick={() => setShowRecordModal(false)}>
          <div className="wpicker-modal" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()}>
            <div className="wpicker-header">
              <div>
                <strong style={{ fontSize: 16.5 }}>
                  个人本地战绩档案 · 技能校准战力 +{combatPower.totalDamageBonusPct}%
                </strong>
                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
                  {mpLearning
                    ? '所有通关进度、全息涂装、星能器等级与词阵最高分均实时保存在本地缓存中'
                    : '所有通关进度、皮肤涂装、武器等级与靶场最高分均实时保存在本机浏览器缓存中'}
                </div>
              </div>
              <button
                id="btn-close-record-modal"
                type="button"
                className="hud-icon-btn"
                onClick={() => setShowRecordModal(false)}
                aria-label="关闭战绩档案"
              >
                <X size={16} />
              </button>
            </div>

            <div className="record-power-grid">
              <div className="record-stat-box">
                <div className="record-stat-label">{mpLearning ? '词阵校准星力' : '靶场校准战力'}</div>
                <div className="record-stat-val" style={{ color: '#fde047' }}>
                  +{combatPower.rangeTier.damageBonusPct}% {mpLearning ? '星力' : '伤'} / +{combatPower.rangeTier.armorBonus} {mpLearning ? '护盾' : '甲'}
                </div>
                <div className="record-stat-sub">
                  历史最高分 {state.rangeBestScore || 0}（{combatPower.rangeTier.label}
                  {combatPower.rangeTier.nextScore ? ` · 下一档 ${combatPower.rangeTier.nextScore}` : ' · 已满级'}）
                </div>
              </div>
              <div className="record-stat-box">
                <div className="record-stat-label">
                  {mpLearning ? '当前星能解码器与 3D 涂装' : '当前武器与 3D 涂装'}
                </div>
                <div className="record-stat-val" style={{ color: combatPower.skin.color }}>
                  {equippedMpBlaster ? equippedMpBlaster.name : equippedWeapon.code} Lv.{combatPower.weaponLevel} · {combatPower.skin.name}
                </div>
                <div className="record-stat-sub">
                  已解锁{mpLearning ? '涂装' : '皮肤'} {state.unlockedSkins?.length || 1}/5 · {sectorInfo.unitLabel} 词汇 {unitClearedCount}/{unitWords.length}
                </div>
              </div>
            </div>

            <div style={{ padding: '0 16px 14px', overflowY: 'auto', maxHeight: '46vh' }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: '#cbd5e1', marginBottom: 8 }}>
                {sectorInfo.unitLabel} 关卡进度（1~4关专攻单科，第5关{mpLearning ? '星域领主' : '总BOSS'}综合破盾）
              </div>
              <div className="record-stage-list">
                {unitStages.map((st) => {
                  const rec = state.campaignStages?.[st.key];
                  const skin = getSkinSpec(st.rewardSkinId);
                  return (
                    <div key={st.key} className="record-stage-row">
                      <div>
                        <strong style={{ fontSize: 13 }}>{st.title}</strong>
                        <div style={{ fontSize: 11.5, color: '#94a3b8' }}>
                          {sanitizeTacticalCopyForMp(st.knowledgeFocus)}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                        {rec?.cleared ? (
                          <span className="tag tag-emerald">
                            已通 · {rec.bestAccuracy}%
                          </span>
                        ) : (
                          <span className="tag" style={{ color: '#94a3b8', background: 'rgba(148,163,184,0.12)' }}>
                            待攻略
                          </span>
                        )}
                        {rec?.cleared && !rec.rewardClaimed ? (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            style={{ background: skin.color, color: '#090d14', borderColor: skin.color }}
                            onClick={() => {
                              setShowRecordModal(false);
                              openRewardClaimTrial({
                                skinId: st.rewardSkinId,
                                stageKey: st.key,
                                nextWeaponLevel: st.rewardWeaponLevel,
                                rewardTitle: st.rewardTitle,
                              });
                            }}
                          >
                            试炼领奖
                          </button>
                        ) : rec?.rewardClaimed ? (
                          <span className="tag" style={{ color: skin.color, background: skin.bg }}>
                            已领「{skin.tierLabel.slice(0, 2)}」
                          </span>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>

              {(state.missionHistory?.length || 0) > 0 && (
                <>
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: '#cbd5e1', margin: '12px 0 6px' }}>
                    最近本地实战记录（共 {state.missionHistory.length} 条）
                  </div>
                  <div className="record-history-list">
                    {state.missionHistory.slice(0, 8).map((item) => (
                      <div key={item.id} className="record-history-row">
                        <span style={{ color: '#94a3b8', fontFamily: 'var(--font-mono)', fontSize: 11 }}>
                          {item.date}
                        </span>
                        <span style={{ fontWeight: 700, fontSize: 12.5 }}>
                          {item.sector}{' '}
                          {item.stage
                            ? `第${item.stage}关`
                            : item.mode === 'range'
                              ? mpLearning
                                ? '星能词阵'
                                : '校准靶场'
                              : item.mode}
                        </span>
                        <span style={{ color: '#fde047', fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                          {item.score}分 · {item.accuracy}%
                        </span>
                        <span style={{ color: '#2dd48a', fontFamily: 'var(--font-mono)', fontSize: 11.5 }}>
                          +{item.coins}币
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== K12 CURRICULUM / DAILY FULL PLAN / DELTA GADGETS & STUDY DOCK MODALS ==================== */}
      <Suspense fallback={<TacticalSkeletonLoader variant="modal" label="正在载入战术模块..." />}>
        {showK12Modal && (
          <CurriculumSelectorModal
            accountId={accountId}
            settings={curriculum}
            onUpdateSettings={onUpdateCurriculum}
            onClose={() => setShowK12Modal(false)}
          />
        )}

        {isDailyPlanOpen && (
          <DailyFullPlanModal
            state={state}
            profile={regionProfile}
            matchedRegion={matchedRegion}
            currentGradeLabel={getGradeLabel(curriculum.currentGrade, curriculum.currentSemester)}
            todayKey={todayKey}
            onUpdateProfile={onUpdateRegionProfile}
            onJumpToTab={(tab) => {
              closeDailyPlanModal();
              onNavigateTab(tab);
            }}
            onClaimDailyFullReward={onClaimDailyFullReward}
            onClose={closeDailyPlanModal}
          />
        )}

        {gadgetDockTab && (
          <GadgetStudyDockModal
            sector={sector}
            state={state}
            eco={eco}
            fuelStatus={fuelStatus}
            initialTab={gadgetDockTab}
            speechRate={state.speechRate}
            onRecordAnswer={onRecordAnswer}
            onCompleteStudyMission={onCompleteStudyMission}
            onClaimParentDrop={onClaimParentDrop}
            onClose={() => setGadgetDockTab(null)}
          />
        )}

        {showTournamentModal && (
          <ExamTournamentModal
            open={showTournamentModal}
            onClose={() => setShowTournamentModal(false)}
            accountId={accountId}
            playerState={state}
            evaluations={tournamentEvals}
            pendingWrongWords={pendingWrongWords}
            regionLabel={`${matchedRegion.cityName} · ${matchedRegion.districtName} · ${matchedRegion.editionDisplayName}`}
            onLaunchPhaseMission={handleLaunchTournamentPhase}
            onOpenDailyPlan={(dim) => {
              setShowTournamentModal(false);
              if (dim === 'writing') onNavigateTab('writing');
              else if (dim === 'grammar') onNavigateTab('grammar');
              else if (dim === 'listening') onNavigateTab('ops');
              else if (dim === 'reading') onNavigateTab('raid');
              else setShowDailyPlanModal(true);
            }}
            onWrongWordsCleared={onWrongWordsCleared}
          />
        )}

        {isGachaModalOpen && (
          <TacticalGachaModal
            open={isGachaModalOpen}
            onClose={closeGachaModal}
            accountId={accountId}
            gachaState={gachaState}
            onUpdateGachaState={onUpdateGachaState}
            speechRate={state.speechRate}
            mpLearningMode={mpLearning}
            onOpenWarehouse={
              onOpenWarehouse
                ? () => {
                    closeGachaModal();
                    onOpenWarehouse();
                  }
                : undefined
            }
            onGoEarnKeys={() => {
              closeGachaModal();
              if (fuelStatus.level === 'refuel_needed') {
                setGadgetDockTab('study');
              } else if (gameMode === 'roam') {
                launchCampaignStage(activeStage);
              } else {
                launchRandomFive(true);
              }
            }}
          />
        )}
      </Suspense>

      {/* ==================== 8 MAPS × 8 WEATHERS × 6 VEHICLES BATTLEFIELD ENVIRONMENT MODAL ==================== */}
      {showEnvModal && (() => {
        const unlockedMapSet = new Set(envMasteryRecord.unlockedMapIds);
        const unlockedWeatherSet = new Set(envMasteryRecord.unlockedWeatherIds);
        const unlockedVehicleSet = new Set(envMasteryRecord.unlockedVehicleIds);

        const tryUnlockAsset = (
          kind: 'map' | 'weather' | 'vehicle',
          assetId: string,
          assetName: string,
          requiredCerts: WorldUnlockCertKey[],
          gemCost: number
        ) => {
          const missingCerts = requiredCerts.filter((c) => !isWorldCertSatisfied(c, envMasteryRecord));
          if (missingCerts.length > 0) {
            SFX.damage();
            const firstMissing = WORLD_CERT_META[missingCerts[0]];
            const missingLabels = missingCerts.map((c) => WORLD_CERT_META[c].label).join(' + ');
            setEnvModalNotice({
              ok: false,
              text: `解锁「${assetName}」需先达成：${missingLabels}（并消耗 ${gemCost} 颗宝石）`,
              actionLabel: firstMissing.actionLabel,
              actionKind: firstMissing.targetTab,
            });
            return;
          }
          const spendRes = spendGemsForWorldAsset(accountId, gemCost, assetName);
          if (!spendRes.ok) {
            SFX.damage();
            setEnvModalNotice({
              ok: false,
              text: spendRes.reason || `宝石不足（需要 ${gemCost} 颗，当前 ${envGemTotal} 颗）`,
              actionLabel: '打开精工宝石库',
              actionKind: 'gem_vault',
            });
            return;
          }
          unlockWorldAssetInRecord(accountId, kind, assetId);
          SFX.extractSuccess();
          setEnvUnlockTick((t) => t + 1);
          if (kind === 'map') {
            const spec = getDeltaMapSpec(assetId);
            onUpdateEnvPrefs({
              ...envPrefs,
              mapId: spec.id,
              weatherId: unlockedWeatherSet.has(spec.defaultWeather)
                ? spec.defaultWeather
                : envPrefs.weatherId,
            });
          } else if (kind === 'weather') {
            const spec = getDeltaWeatherSpec(assetId);
            onUpdateEnvPrefs({ ...envPrefs, weatherId: spec.id });
          } else {
            const spec = getDeltaVehicleSpec(assetId);
            onUpdateEnvPrefs({ ...envPrefs, vehicleId: spec.id });
          }
          setEnvModalNotice({
            ok: true,
            text: `已解锁并立即部署「${assetName}」！`,
          });
        };

        return (
          <div
            className="wpicker-backdrop"
            onClick={() => {
              setEnvModalNotice(null);
              setShowEnvModal(false);
            }}
          >
            <div
              id="env-picker-modal"
              className="wpicker-modal"
              style={{ maxWidth: 720 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="wpicker-header">
                <div>
                  <strong style={{ fontSize: 16, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <IconGlobe size={15} />
                    <span>
                      战区地图 · 动态天气 · 3D 载具 · {curMapSpec.name}（{curWeatherSpec.name}
                      {curVehicleSpec.id !== 'none' ? ` / ${curVehicleSpec.name}` : ''}）
                    </span>
                  </strong>
                  <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <span>
                      8 张 3D 战区 · 8 种动态天气 · 6 款 3D 战术载具 · 当前难度：
                      {combatDifficulty === 'relaxed'
                        ? '轻松护航'
                        : combatDifficulty === 'standard'
                          ? '标准战术'
                          : '硬核摸金'}
                    </span>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        color: '#7dd3fc',
                        fontFamily: 'var(--font-mono)',
                        fontWeight: 700,
                      }}
                    >
                      <IconDiamond size={11} color="#7dd3fc" />
                      可用宝石 {envGemTotal}
                    </span>
                  </div>
                </div>
                <button
                  id="btn-close-env-modal"
                  type="button"
                  className="hud-icon-btn"
                  onClick={() => {
                    setEnvModalNotice(null);
                    setShowEnvModal(false);
                  }}
                  aria-label="关闭地图天气与载具设置"
                >
                  <X size={16} />
                </button>
              </div>

              <div style={{ padding: '12px 16px 16px', display: 'flex', flexDirection: 'column', gap: 14, overflowY: 'auto', maxHeight: '76vh' }}>
                {envModalNotice && (
                  <div
                    className="panel-inset"
                    style={{
                      padding: '9px 12px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      flexWrap: 'wrap',
                      borderColor: envModalNotice.ok
                        ? 'rgba(45, 212, 138, 0.45)'
                        : 'rgba(245, 158, 11, 0.45)',
                      background: envModalNotice.ok
                        ? 'rgba(45, 212, 138, 0.12)'
                        : 'rgba(245, 158, 11, 0.12)',
                      color: envModalNotice.ok ? '#a7f3d0' : '#fde68a',
                      fontSize: 12,
                      fontWeight: 600,
                    }}
                  >
                    <span>{envModalNotice.text}</span>
                    {envModalNotice.actionLabel && envModalNotice.actionKind && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        style={{ minHeight: 28, padding: '3px 10px', fontSize: 11.5 }}
                        onClick={() => {
                          const target = envModalNotice.actionKind;
                          setEnvModalNotice(null);
                          setShowEnvModal(false);
                          if (target === 'gem_vault') {
                            window.dispatchEvent(new CustomEvent('apex-open-gem-vault'));
                          } else if (target) {
                            onNavigateTab(target);
                          }
                        }}
                      >
                        {envModalNotice.actionLabel}
                      </button>
                    )}
                  </div>
                )}

                {/* Section 1: 8 Maps */}
                <div>
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: '#cbd5e1', marginBottom: 8 }}>
                    选择 3D 战区地图（{DELTA_MAPS.length} 张实景战区 · 含海岛/雨林/雪地）
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 8 }}>
                    {DELTA_MAPS.map((m) => {
                      const unlocked = unlockedMapSet.has(m.id) || m.unlockRule.gemCost === 0;
                      const active = unlocked && envPrefs.mapId === m.id;
                      const certsMet = m.unlockRule.requiredCerts.every((c) =>
                        isWorldCertSatisfied(c, envMasteryRecord)
                      );
                      const canUnlockNow = !unlocked && certsMet && envGemTotal >= m.unlockRule.gemCost;
                      return (
                        <button
                          key={m.id}
                          id={`btn-map-${m.id}`}
                          type="button"
                          className="panel-inset"
                          style={{
                            textAlign: 'left',
                            cursor: 'pointer',
                            padding: '9px 10px',
                            borderColor: active
                              ? m.badgeColor
                              : canUnlockNow
                                ? 'rgba(45, 212, 138, 0.55)'
                                : 'rgba(148,163,184,0.22)',
                            background: active
                              ? `${m.badgeColor}20`
                              : unlocked
                                ? 'rgba(15,23,36,0.75)'
                                : 'rgba(11,17,27,0.68)',
                            opacity: unlocked || canUnlockNow ? 1 : 0.84,
                          }}
                          onClick={() => {
                            if (unlocked) {
                              SFX.weaponInspectClick();
                              setEnvModalNotice(null);
                              onUpdateEnvPrefs({
                                ...envPrefs,
                                mapId: m.id,
                                weatherId: unlockedWeatherSet.has(m.defaultWeather)
                                  ? m.defaultWeather
                                  : envPrefs.weatherId,
                              });
                            } else {
                              tryUnlockAsset(
                                'map',
                                m.id,
                                m.name,
                                m.unlockRule.requiredCerts,
                                m.unlockRule.gemCost
                              );
                            }
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                            <strong style={{ fontSize: 13, color: active ? m.badgeColor : '#f8fafc' }}>
                              {m.name}
                            </strong>
                            <span style={{ fontSize: 10, fontFamily: 'var(--font-mono)', color: unlocked ? '#94a3b8' : canUnlockNow ? '#34d399' : '#f59e0b', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                              {!unlocked && <Lock size={10} />}
                              {m.code}
                            </span>
                          </div>
                          <div style={{ fontSize: 11, color: '#cbd5e1', marginTop: 3 }}>
                            {m.subtitle}
                          </div>
                          {!unlocked && (
                            <div
                              style={{
                                marginTop: 6,
                                paddingTop: 5,
                                borderTop: '1px solid rgba(148,163,184,0.14)',
                                fontSize: 10.5,
                                color: canUnlockNow ? '#34d399' : '#fbbf24',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 4,
                              }}
                            >
                              <span>{canUnlockNow ? '点击立即解锁' : m.unlockRule.unlockHint}</span>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, fontFamily: 'var(--font-mono)', fontWeight: 700, flexShrink: 0 }}>
                                <IconDiamond size={10} color="#7dd3fc" />
                                {m.unlockRule.gemCost}
                              </span>
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Section 2: 8 Weathers */}
                <div>
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: '#cbd5e1', marginBottom: 8 }}>
                    选择动态天气与时段（{DELTA_WEATHERS.length} 种实景光影粒子）
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(145px, 1fr))', gap: 7 }}>
                    {DELTA_WEATHERS.map((w) => {
                      const unlocked = unlockedWeatherSet.has(w.id) || w.unlockRule.gemCost === 0;
                      const active = unlocked && envPrefs.weatherId === w.id;
                      const certsMet = w.unlockRule.requiredCerts.every((c) =>
                        isWorldCertSatisfied(c, envMasteryRecord)
                      );
                      const canUnlockNow = !unlocked && certsMet && envGemTotal >= w.unlockRule.gemCost;
                      return (
                        <button
                          key={w.id}
                          id={`btn-weather-${w.id}`}
                          type="button"
                          className="panel-inset"
                          style={{
                            textAlign: 'left',
                            cursor: 'pointer',
                            padding: '8px 10px',
                            borderColor: active
                              ? '#38bdf8'
                              : canUnlockNow
                                ? 'rgba(45, 212, 138, 0.55)'
                                : 'rgba(148,163,184,0.22)',
                            background: active
                              ? 'rgba(56,189,248,0.18)'
                              : unlocked
                                ? 'rgba(15,23,36,0.75)'
                                : 'rgba(11,17,27,0.68)',
                            opacity: unlocked || canUnlockNow ? 1 : 0.84,
                          }}
                          onClick={() => {
                            if (unlocked) {
                              SFX.click();
                              setEnvModalNotice(null);
                              onUpdateEnvPrefs({ ...envPrefs, weatherId: w.id });
                            } else {
                              tryUnlockAsset(
                                'weather',
                                w.id,
                                w.name,
                                w.unlockRule.requiredCerts,
                                w.unlockRule.gemCost
                              );
                            }
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                            <strong style={{ fontSize: 12.5, color: active ? '#7dd3fc' : '#f8fafc' }}>
                              {w.name}
                            </strong>
                            <span style={{ fontSize: 10, fontFamily: 'var(--font-mono)', color: unlocked ? '#94a3b8' : canUnlockNow ? '#34d399' : '#f59e0b', display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                              {!unlocked && <Lock size={10} />}
                              {w.icon}
                            </span>
                          </div>
                          {!unlocked && (
                            <div
                              style={{
                                marginTop: 5,
                                fontSize: 10,
                                color: canUnlockNow ? '#34d399' : '#fbbf24',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 4,
                              }}
                            >
                              <span>{canUnlockNow ? '点击解锁' : w.unlockRule.unlockHint}</span>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, fontFamily: 'var(--font-mono)', fontWeight: 700, flexShrink: 0 }}>
                                <IconDiamond size={10} color="#7dd3fc" />
                                {w.unlockRule.gemCost}
                              </span>
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Section 3: 6 Tactical 3D Vehicles */}
                <div>
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: '#cbd5e1', marginBottom: 8 }}>
                    选择 3D 停机坪展示载具（{DELTA_VEHICLES.length} 款战术载具 · 实时渲染于靶场右侧）
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 8 }}>
                    {DELTA_VEHICLES.map((v) => {
                      const unlocked = unlockedVehicleSet.has(v.id) || v.unlockRule.gemCost === 0;
                      const active = unlocked && (envPrefs.vehicleId || 'none') === v.id;
                      const certsMet = v.unlockRule.requiredCerts.every((c) =>
                        isWorldCertSatisfied(c, envMasteryRecord)
                      );
                      const canUnlockNow = !unlocked && certsMet && envGemTotal >= v.unlockRule.gemCost;
                      return (
                        <button
                          key={v.id}
                          id={`btn-vehicle-${v.id}`}
                          type="button"
                          className="panel-inset"
                          style={{
                            textAlign: 'left',
                            cursor: 'pointer',
                            padding: '9px 10px',
                            borderColor: active
                              ? v.badgeColor
                              : canUnlockNow
                                ? 'rgba(45, 212, 138, 0.55)'
                                : 'rgba(148,163,184,0.22)',
                            background: active
                              ? `${v.badgeColor}20`
                              : unlocked
                                ? 'rgba(15,23,36,0.75)'
                                : 'rgba(11,17,27,0.68)',
                            opacity: unlocked || canUnlockNow ? 1 : 0.84,
                          }}
                          onClick={() => {
                            if (unlocked) {
                              SFX.weaponInspectClick();
                              setEnvModalNotice(null);
                              onUpdateEnvPrefs({ ...envPrefs, vehicleId: v.id });
                            } else {
                              tryUnlockAsset(
                                'vehicle',
                                v.id,
                                v.name,
                                v.unlockRule.requiredCerts,
                                v.unlockRule.gemCost
                              );
                            }
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                            <strong style={{ fontSize: 13, color: active ? v.badgeColor : '#f8fafc' }}>
                              {v.name}
                            </strong>
                            <span style={{ fontSize: 10, fontFamily: 'var(--font-mono)', color: unlocked ? '#94a3b8' : canUnlockNow ? '#34d399' : '#f59e0b', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                              {!unlocked && <Lock size={10} />}
                              {v.code}
                            </span>
                          </div>
                          <div style={{ fontSize: 11, color: '#cbd5e1', marginTop: 3 }}>
                            {v.subtitle}
                          </div>
                          {!unlocked && (
                            <div
                              style={{
                                marginTop: 6,
                                paddingTop: 5,
                                borderTop: '1px solid rgba(148,163,184,0.14)',
                                fontSize: 10.5,
                                color: canUnlockNow ? '#34d399' : '#fbbf24',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 4,
                              }}
                            >
                              <span>{canUnlockNow ? '点击立即解锁' : v.unlockRule.unlockHint}</span>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, fontFamily: 'var(--font-mono)', fontWeight: 700, flexShrink: 0 }}>
                                <IconDiamond size={10} color="#7dd3fc" />
                                {v.unlockRule.gemCost}
                              </span>
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setEnvModalNotice(null);
                      setShowEnvModal(false);
                      window.dispatchEvent(new CustomEvent('apex-open-gem-vault'));
                    }}
                  >
                    <IconDiamond size={13} color="#7dd3fc" /> 前往宝石库查看 90+ 认证
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      setEnvModalNotice(null);
                      setShowEnvModal(false);
                    }}
                  >
                    <Check size={14} /> 确认战区与载具
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ==================== COMPACT MODE & STAGE SELECTOR SHEET ==================== */}
      {showModeStageSheet && (
        <div
          className="ops-prep-backdrop"
          onClick={() => setShowModeStageSheet(false)}
        >
          <div
            id="mode-stage-sheet"
            className="wpicker-modal ops-prep-drawer ops-sheet-panel"
            style={{
              maxWidth: 640,
              background: '#111620',
              border: '1px solid rgba(255, 255, 255, 0.12)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="wpicker-header">
              <div>
                <strong style={{ fontSize: 15.5, color: '#f8fafc', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Compass size={15} style={{ color: '#E2B86B' }} />
                  <span>{mpLearning ? '选择 3D 探索玩法与关卡' : '选择 3D 战术模式与关卡'}</span>
                </strong>
                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
                  {activeModeLabel} · {stripUiEmoji(curMapSpec.name)} · {stripUiEmoji(curWeatherSpec.name)}
                </div>
              </div>
              <button
                id="btn-close-mode-stage-sheet"
                type="button"
                className="hud-icon-btn"
                onClick={() => setShowModeStageSheet(false)}
                aria-label="关闭模式与关卡面板"
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ padding: '12px 16px 16px', display: 'flex', flexDirection: 'column', gap: 12, overflowY: 'auto', maxHeight: '72vh' }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#9aa6b8', marginBottom: 6 }}>
                  5 种 3D 玩法模式
                </div>
                <div className="range3d-mode-bar five-modes" role="tablist" aria-label="选择 3D 玩法模式">
                  {GAME_MODES_3D.map((m) => {
                    const active = gameMode === m.id;
                    const ModeIcon =
                      m.id === 'roam'
                        ? Compass
                        : m.id === 'range'
                          ? Crosshair
                          : m.id === 'siege'
                            ? Radar
                            : m.id === 'extraction'
                              ? Gem
                              : Swords;
                    const dispLabel = mpLearning ? MP_SAFE_MODE_MAP[m.id].label : m.label;
                    const dispShort = mpLearning ? MP_SAFE_MODE_MAP[m.id].shortLabel : m.shortLabel;
                    return (
                      <button
                        key={m.id}
                        id={`btn-mode-${m.id}`}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        className={`range3d-mode-pill ${active ? 'active' : ''}`}
                        onClick={() => {
                          SFX.click();
                          setGameMode(m.id);
                          setVaultTier(0);
                          setVaultBreached(false);
                          setTowerHpPct(100);
                        }}
                      >
                        <ModeIcon size={14} style={active ? { color: '#E2B86B' } : undefined} />
                        <span className="mode-label-full">{dispLabel}</span>
                        <span className="mode-label-short">{dispShort}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {gameMode === 'roam' ? (
                <>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#9aa6b8', marginBottom: 6 }}>
                      本单元 5 关卡进度（解锁即可 1 键空降）
                    </div>
                    <div className="range3d-stage-strip" role="radiogroup" aria-label="选择本单元关卡">
                      {unitStages.map((st) => {
                        const rec = state.campaignStages?.[st.key];
                        const isSelected = activeStage === st.stage;
                        const skinInfo = getSkinSpec(st.rewardSkinId);
                        const needsClaim = Boolean(rec?.cleared && !rec.rewardClaimed);
                        const stageAccess = canAccessTournamentStage(st.stage, tournamentEvals);
                        const isStageLocked = !stageAccess.allowed;
                        return (
                          <button
                            key={st.key}
                            id={`btn-stage-${st.stage}`}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            className={`range3d-stage-chip ${isSelected ? 'active' : ''} ${
                              rec?.cleared ? 'cleared' : ''
                            } ${st.stage === 5 ? 'boss' : ''} ${needsClaim ? 'unclaimed' : ''}`}
                            style={isStageLocked ? { opacity: 0.65 } : undefined}
                            onClick={() => {
                              SFX.click();
                              setActiveStage(st.stage);
                            }}
                          >
                            <span className="stage-chip-label">{st.shortTitle}</span>
                            <span
                              className="stage-chip-badge"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                color: isStageLocked
                                  ? '#647287'
                                  : needsClaim
                                    ? '#E2B86B'
                                    : rec?.cleared
                                      ? '#34D399'
                                      : '#9AA6B8',
                              }}
                            >
                              {isStageLocked ? (
                                <IconLock size={11} />
                              ) : needsClaim ? (
                                '可领'
                              ) : rec?.cleared ? (
                                '已通'
                              ) : st.stage === 5 ? (
                                mpLearning ? '领主' : '首领'
                              ) : (
                                skinInfo.tierLabel.slice(0, 2)
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div
                    className="panel-inset"
                    style={{
                      padding: '10px 12px',
                      background: '#161c28',
                      border: '1px solid rgba(255,255,255,0.08)',
                      fontSize: 12.5,
                      color: '#cbd5e1',
                      lineHeight: 1.5,
                    }}
                  >
                    <span
                      className="tag"
                      style={{
                        marginRight: 6,
                        fontSize: 10.5,
                        padding: '1px 6px',
                        color: '#E2B86B',
                        background: 'rgba(226, 184, 107, 0.12)',
                      }}
                    >
                      {sanitizeTacticalCopyForMp(stageTheme.badge)}
                    </span>
                    <strong style={{ color: '#f8fafc' }}>{activeStageDef.title}</strong> ·{' '}
                    {sanitizeTacticalCopyForMp(activeStageDef.knowledgeFocus)}
                  </div>
                </>
              ) : (
                <div
                  className="panel-inset"
                  style={{
                    padding: '10px 12px',
                    background: '#161c28',
                    border: '1px solid rgba(255,255,255,0.08)',
                    fontSize: 12.5,
                    color: '#cbd5e1',
                  }}
                >
                  {activeModeHint} · 当前最高 <strong style={{ color: '#E2B86B' }}>{state.rangeBestScore || 0}</strong> 分（
                  {combatPower.rangeTier.label} → {mpLearning ? '共振星力' : '实战伤害'} +{combatPower.rangeTier.damageBonusPct}%）
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    SFX.click();
                    setShowModeStageSheet(false);
                    setShowEnvModal(true);
                  }}
                >
                  <IconGlobe size={13} /> 切换地图与天气（{stripUiEmoji(curMapSpec.name)} · {stripUiEmoji(curWeatherSpec.name)}）
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    SFX.click();
                    setShowModeStageSheet(false);
                  }}
                >
                  <Check size={14} /> 确认选择
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== UNIFIED 4-TAB 战备中心 DRAWER (#ops-prep-drawer) ==================== */}
      {opsDrawerTab && (
        <div
          className="ops-prep-backdrop"
          onClick={() => setOpsDrawerTab(null)}
        >
          <div
            id="ops-prep-drawer"
            className="wpicker-modal ops-prep-drawer"
            style={{
              maxWidth: 680,
              background: '#111620',
              border: '1px solid rgba(255, 255, 255, 0.12)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="wpicker-header">
              <div>
                <strong style={{ fontSize: 16, color: '#f8fafc', display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                  <SlidersHorizontal size={15} style={{ color: '#E2B86B' }} />
                  <span>{mpLearning ? '星域学习中心' : '战备中心'}</span>
                </strong>
                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
                  Lv.{curriculum.currentGrade}
                  {curriculum.currentSemester === 1 ? '上' : '下'} · 今日行动 {dailyPlan.completedCount}/6 ·{' '}
                  {mpLearning ? '星能道具' : '战术道具'} ×{totalGadgetCount}
                </div>
              </div>
              <button
                id="btn-close-ops-drawer"
                type="button"
                className="hud-icon-btn"
                onClick={() => setOpsDrawerTab(null)}
                aria-label="关闭战备中心"
              >
                <X size={16} />
              </button>
            </div>

            {/* 4 Clean Sub-Tabs */}
            <div
              className="ops-drawer-tabs"
              role="tablist"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                gap: 6,
                padding: '10px 16px 0',
                borderBottom: '1px solid rgba(255,255,255,0.08)',
              }}
            >
              {(
                [
                  { id: 'supply', label: '补给与空投', badge: readyParentDropCount },
                  {
                    id: 'vault',
                    label: '仓库与图鉴',
                    badge: gachaState.keys + warehousePendingCount,
                  },
                  { id: 'season', label: '赛季与星区', badge: 0 },
                  { id: 'modes', label: mpLearning ? '玩法与星域' : '玩法与战区', badge: 0 },
                ] as Array<{ id: OpsDrawerTab; label: string; badge: number }>
              ).map((tab) => {
                const active = opsDrawerTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    id={`ops-tab-${tab.id}`}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={`ops-drawer-tab ${active ? 'active' : ''}`}
                    style={{
                      padding: '8px 6px 10px',
                      background: 'transparent',
                      border: 'none',
                      borderBottom: active ? '2px solid #E2B86B' : '2px solid transparent',
                      color: active ? '#E2B86B' : '#94a3b8',
                      fontWeight: active ? 800 : 600,
                      fontSize: 12.5,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                    }}
                    onClick={() => {
                      SFX.click();
                      setOpsDrawerTab(tab.id);
                    }}
                  >
                    <span>{tab.label}</span>
                    {tab.badge > 0 && (
                      <span
                        style={{
                          padding: '0 5px',
                          borderRadius: 999,
                          background: '#E2B86B',
                          color: '#0d1117',
                          fontSize: 10,
                          fontWeight: 800,
                        }}
                      >
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div style={{ padding: '14px 16px 18px', display: 'flex', flexDirection: 'column', gap: 12, overflowY: 'auto', maxHeight: '68vh' }}>
              {/* TAB 1: 补给与空投 */}
              {opsDrawerTab === 'supply' && (
                <>
                  <div className="panel-inset" style={{ padding: '12px 14px', background: '#161c28', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 800, color: '#f8fafc', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <Package size={14} style={{ color: '#E2B86B' }} />
                        <span>战备燃料与道具补给（可选增益）</span>
                      </div>
                      <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 3 }}>
                        {sanitizeTacticalCopyForMp(stripUiEmoji(fuelStatus.bannerText))} · 当前库存 {totalGadgetCount} 件
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        id="btn-open-gadget-dock"
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          SFX.click();
                          setOpsDrawerTab(null);
                          setGadgetDockTab('gadgets');
                        }}
                      >
                        道具库 ({totalGadgetCount})
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          SFX.click();
                          setOpsDrawerTab(null);
                          setGadgetDockTab('study');
                        }}
                      >
                        充能领补给
                      </button>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(114px, 1fr))', gap: 7 }}>
                    {TACTICAL_GADGETS.map((g) => {
                      const qty = eco.gadgetStock[g.id] || 0;
                      return (
                        <div
                          key={g.id}
                          className="panel-inset"
                          style={{
                            padding: '8px 10px',
                            background: '#141924',
                            borderColor: qty > 0 ? `${g.color}55` : 'rgba(255,255,255,0.08)',
                          }}
                        >
                          <div style={{ fontSize: 12, fontWeight: 700, color: qty > 0 ? '#f8fafc' : '#64748b' }}>
                            {mpLearning ? MP_SAFE_GADGET_CHIP[g.id] : g.name}
                          </div>
                          <div style={{ fontSize: 11.5, fontFamily: 'var(--font-mono)', color: qty > 0 ? '#E2B86B' : '#64748b', marginTop: 2 }}>
                            库存 ×{qty}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="panel-inset" style={{ padding: '12px 14px', background: '#161c28', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 800, color: '#f8fafc', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <Gift size={14} style={{ color: '#E2B86B' }} />
                        <span>家长专属空投</span>
                      </div>
                      <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 3 }}>
                        {readyParentDropCount > 0
                          ? `当前有 ${readyParentDropCount} 份达标空投奖励可立即领取`
                          : enabledParentDropsCount > 0
                            ? `${enabledParentDropsCount} 项进行中 · 达成目标自动解锁`
                            : '指挥官可在家长终端投放专属激励空投'}
                      </div>
                    </div>
                    <button
                      id="btn-open-parent-drops"
                      type="button"
                      className={`btn btn-sm ${readyParentDropCount > 0 ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => {
                        SFX.click();
                        setOpsDrawerTab(null);
                        setGadgetDockTab('parent_drops');
                      }}
                    >
                      {readyParentDropCount > 0 ? `领取空投 (${readyParentDropCount})` : '查看进度'}
                    </button>
                  </div>

                  {activeStageDef.reviewPrevStage !== null && !reviewedStageKeys[activeStageDef.key] && (
                    <div className="panel-inset" style={{ padding: '10px 14px', background: '#141a24', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <div style={{ fontSize: 12, color: '#cbd5e1' }}>
                        <strong style={{ color: '#E2B86B' }}>可选热身增益</strong> · 温故第 {activeStageDef.reviewPrevStage} 关核心题（不阻塞直接空降）
                      </div>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => openOptionalPreStageReview(activeStageDef)}
                      >
                        3 题快速热身
                      </button>
                    </div>
                  )}
                </>
              )}

              {/* TAB 2: 仓库与图鉴 */}
              {opsDrawerTab === 'vault' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {onOpenWarehouse && (
                    <div className="panel-inset" style={{ padding: '12px 14px', background: '#161c28', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <div>
                        <div style={{ fontSize: 13.5, fontWeight: 800, color: '#f8fafc', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <IconCrate size={14} />
                          <span>{mpLearning ? '星能物资仓库' : '战备仓库'}</span>
                        </div>
                        <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 3 }}>
                          {warehousePendingCount > 0
                            ? `当前有 ${warehousePendingCount} 个待开启补给箱与装配升级`
                            : '装配道具、升级专属技能与管理战利品宝箱'}
                        </div>
                      </div>
                      <button
                        id="btn-open-warehouse"
                        type="button"
                        className={`btn btn-sm ${warehousePendingCount > 0 ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() => {
                          SFX.click();
                          setOpsDrawerTab(null);
                          onOpenWarehouse();
                        }}
                      >
                        打开仓库 {warehousePendingCount > 0 ? `(${warehousePendingCount})` : ''}
                      </button>
                    </div>
                  )}

                  <div className="panel-inset" style={{ padding: '12px 14px', background: '#161c28', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 800, color: '#f8fafc', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <IconCardDeck size={14} />
                        <span>{mpLearning ? '星穹典藏铸造馆' : '王牌卡池与图鉴'}</span>
                      </div>
                      <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 3 }}>
                        持有星穹密匙 ×{gachaState.keys}
                        {gachaState.featuredCardId && (() => {
                          const c = getGachaCardById(gachaState.featuredCardId);
                          if (!c) return '';
                          const meta = GACHA_RARITY_META[c.rarity];
                          return ` · 典藏展示：${meta.shortTag} ${mpLearning ? sanitizeTacticalCopyForMp(c.name) : c.name}`;
                        })()}
                      </div>
                    </div>
                    <button
                      id="btn-open-tactical-gacha"
                      type="button"
                      className={`btn btn-sm ${gachaState.keys > 0 ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => {
                        SFX.click();
                        setOpsDrawerTab(null);
                        setShowGachaModal(true);
                      }}
                    >
                      <IconKey size={12} /> {mpLearning ? '典藏铸造' : '空投抽卡'} ({gachaState.keys})
                    </button>
                  </div>

                  <div className="panel-inset" style={{ padding: '12px 14px', background: '#161c28', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 800, color: '#f8fafc', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <History size={14} style={{ color: '#E2B86B' }} />
                        <span>个人本地战绩档案</span>
                      </div>
                      <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 3 }}>
                        累计记录 {state.missionHistory?.length || 0} 条 · 靶场最高 {state.rangeBestScore || 0} 分
                        {lobbyHits > 0 ? ` · 本次热身命中 ${lobbyHits} 次${lobbyHeadshots > 0 ? `（暴击 ${lobbyHeadshots}）` : ''}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        SFX.click();
                        setOpsDrawerTab(null);
                        setShowRecordModal(true);
                      }}
                    >
                      查看档案
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 3: 赛季与星区 */}
              {opsDrawerTab === 'season' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="panel-inset" style={{ padding: '12px 14px', background: '#161c28', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 800, color: '#f8fafc', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <CalendarClock size={14} style={{ color: '#E2B86B' }} />
                        <span>今日 6 维星域行动清单</span>
                      </div>
                      <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 3 }}>
                        {regionProfile.studyMode === 'sprint' ? '极速冲榜' : '常规巡航'} · 已完成 {dailyPlan.completedCount}/6 项行动
                      </div>
                    </div>
                    <button
                      id="btn-open-daily-plan"
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        SFX.click();
                        setOpsDrawerTab(null);
                        setShowDailyPlanModal(true);
                      }}
                    >
                      查看今日行动
                    </button>
                  </div>

                  <div className="panel-inset" style={{ padding: '12px 14px', background: '#161c28', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 800, color: '#f8fafc', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <Trophy size={14} style={{ color: '#E2B86B' }} />
                        <span>赛季 5 阶段闯关晋级</span>
                      </div>
                      <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 3 }}>
                        已通关 {tournamentEvals.filter((e) => e.completed).length}/5 阶段 · 查看星区评级矩阵与悬赏清零进度
                      </div>
                    </div>
                    <button
                      id="btn-open-exam-tournament"
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        SFX.click();
                        setOpsDrawerTab(null);
                        setShowTournamentModal(true);
                      }}
                    >
                      赛季晋级图
                    </button>
                  </div>

                  <div className="panel-inset" style={{ padding: '12px 14px', background: '#161c28', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 800, color: '#f8fafc', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <GraduationCap size={14} style={{ color: '#E2B86B' }} />
                        <span>星区等级与教材版本</span>
                      </div>
                      <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 3 }}>
                        Lv.{curriculum.currentGrade}
                        {curriculum.currentSemester === 1 ? '上' : '下'} · {matchedRegion.cityName} · {matchedRegion.editionDisplayName}
                      </div>
                    </div>
                    <button
                      id="btn-open-k12-curriculum"
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        SFX.click();
                        setOpsDrawerTab(null);
                        setShowK12Modal(true);
                      }}
                    >
                      切换星区
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 4: 玩法与战区 */}
              {opsDrawerTab === 'modes' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div className="range3d-mode-bar five-modes" role="tablist" aria-label="选择 3D 玩法模式">
                    {GAME_MODES_3D.map((m) => {
                      const active = gameMode === m.id;
                      const ModeIcon =
                        m.id === 'roam'
                          ? Compass
                          : m.id === 'range'
                            ? Crosshair
                            : m.id === 'siege'
                              ? Radar
                              : m.id === 'extraction'
                                ? Gem
                                : Swords;
                      const dispLabel = mpLearning ? MP_SAFE_MODE_MAP[m.id].label : m.label;
                      const dispShort = mpLearning ? MP_SAFE_MODE_MAP[m.id].shortLabel : m.shortLabel;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          className={`range3d-mode-pill ${active ? 'active' : ''}`}
                          onClick={() => {
                            SFX.click();
                            setGameMode(m.id);
                            setVaultTier(0);
                            setVaultBreached(false);
                            setTowerHpPct(100);
                          }}
                        >
                          <ModeIcon size={14} style={active ? { color: '#E2B86B' } : undefined} />
                          <span className="mode-label-full">{dispLabel}</span>
                          <span className="mode-label-short">{dispShort}</span>
                        </button>
                      );
                    })}
                  </div>

                  {gameMode === 'roam' && (
                    <div className="range3d-stage-strip" role="radiogroup" aria-label="选择本单元关卡">
                      {unitStages.map((st) => {
                        const rec = state.campaignStages?.[st.key];
                        const isSelected = activeStage === st.stage;
                        const skinInfo = getSkinSpec(st.rewardSkinId);
                        const needsClaim = Boolean(rec?.cleared && !rec.rewardClaimed);
                        const stageAccess = canAccessTournamentStage(st.stage, tournamentEvals);
                        const isStageLocked = !stageAccess.allowed;
                        return (
                          <button
                            key={st.key}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            className={`range3d-stage-chip ${isSelected ? 'active' : ''} ${
                              rec?.cleared ? 'cleared' : ''
                            } ${st.stage === 5 ? 'boss' : ''} ${needsClaim ? 'unclaimed' : ''}`}
                            style={isStageLocked ? { opacity: 0.65 } : undefined}
                            onClick={() => {
                              SFX.click();
                              setActiveStage(st.stage);
                            }}
                          >
                            <span className="stage-chip-label">{st.shortTitle}</span>
                            <span className="stage-chip-badge" style={{ color: isStageLocked ? '#647287' : needsClaim ? '#E2B86B' : rec?.cleared ? '#34D399' : '#9AA6B8' }}>
                              {isStageLocked ? <IconLock size={11} /> : needsClaim ? '可领' : rec?.cleared ? '已通' : st.stage === 5 ? (mpLearning ? '领主' : '首领') : skinInfo.tierLabel.slice(0, 2)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="panel-inset" style={{ padding: '12px 14px', background: '#161c28', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 800, color: '#f8fafc', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <IconGlobe size={14} />
                        <span>5 战区地图 × 5 动态天气</span>
                      </div>
                      <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 3 }}>
                        当前实景：{stripUiEmoji(curMapSpec.name)} · {stripUiEmoji(curWeatherSpec.name)}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        SFX.click();
                        setOpsDrawerTab(null);
                        setShowEnvModal(true);
                      }}
                    >
                      切换战区与天气
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== v21 90-SECOND ZERO-TYPING QUICK-CHARGE LOADOUT MODAL ==================== */}
      {quickChargeSlot && (
        <Suspense fallback={<TacticalSkeletonLoader variant="modal" label="正在载入快速充能..." />}>
          <QuickChargeModal
            accountId={accountId}
            slotId={quickChargeSlot}
            unitId={sector}
            gradeBand={activeGradeBand}
            speechRate={state.speechRate}
            onClose={() => setQuickChargeSlot(null)}
            onChargeComplete={(chargedSlotId, launchSandboxAfter) => {
              setQuickChargeSlot(null);
              setLoadoutTick((n) => n + 1);
              const skillMap: Record<
                LoadoutSlotId,
                'grammar' | 'listening' | 'reading' | 'writing'
              > = {
                barrel_grammar: 'grammar',
                radar_listening: 'listening',
                optic_reading: 'reading',
                core_writing: 'writing',
              };
              const completedNonVocabSkill = skillMap[chargedSlotId];
              triggerLocalTechUnlock(completedNonVocabSkill);
              onNonVocabGemEarned?.(completedNonVocabSkill);
              const meta = LOADOUT_SLOT_META[chargedSlotId];
              showCallout(
                mpLearning ? `${meta.mpName}已装配!` : `${meta.name}已装配上枪!`,
                `${meta.skillLabel}充能完成 · 实时战力与 3D 外观已生效`,
                'gold',
                2400
              );
              if (launchSandboxAfter) {
                if (gameMode === 'roam') {
                  launchCampaignStage(
                    activeStage,
                    selectedWordsList.length > 0 ? selectedWordsList : undefined
                  );
                } else if (selectedIds.length > 0) {
                  launchSelectedWords(selectedIds.length > 5);
                } else {
                  launchRandomFive(true);
                }
              }
            }}
          />
        </Suspense>
      )}

      {/* ==================== v22 3-QUESTION QUICK AMMO RELOAD MODAL (HOME 3D RANGE) ==================== */}
      {showAmmoReloadModal && (
        <Suspense
          fallback={
            <TacticalSkeletonLoader
              variant="modal"
              label={mpLearning ? '正在载入星能晶匣充能...' : '正在载入战术弹匣压弹...'}
            />
          }
        >
          <AmmoReloadModal
            open={showAmmoReloadModal}
            accountId={accountId}
            sectorId={sector}
            vocabPool={unitWords.length >= 4 ? unitWords : activeVocabPool}
            speechRate={state.speechRate}
            magCapacity={6}
            isFirstUnlock={!techSummary.items.find((x) => x.skill === 'range_reload')?.unlocked}
            onClose={() => setShowAmmoReloadModal(false)}
            onComplete={handleAmmoReloadComplete}
          />
        </Suspense>
      )}

      {/* ==================== v22 TACTICAL TECH UNLOCK TREE DRAWER ==================== */}
      {showTechTreeModal && (
        <div
          className="ops-prep-backdrop"
          onClick={() => setShowTechTreeModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label={mpLearning ? '星能核心能力图谱' : '战术技能解锁图谱'}
        >
          <div
            id="tech-unlock-modal"
            style={{ padding: '16px 18px 18px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 12,
                paddingBottom: 12,
                marginBottom: 14,
                borderBottom: '1px solid rgba(255, 255, 255, 0.09)',
              }}
            >
              <div>
                <span className="tag tag-amber" style={{ fontSize: 11 }}>
                  {mpLearning ? '星能核心成长 · 边学边解锁' : '战术功能解锁树 · 学习驱动装备'}
                </span>
                <h3 style={{ margin: '6px 0 2px', fontSize: 18, color: '#F4F6FA' }}>
                  {mpLearning ? '核心能力解锁进度' : '战术技能解锁图谱'}（{techSummary.unlockedCount}/
                  {techSummary.totalCount}）
                </h3>
                <p style={{ margin: 0, fontSize: 12.5, color: '#9AA6B8' }}>
                  每完成 1 项新学科任务，立即永久解锁对应实战核心能力与增益
                </p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                aria-label="关闭技能解锁图谱"
                onClick={() => {
                  SFX.click();
                  setShowTechTreeModal(false);
                }}
              >
                <X size={15} />
              </button>
            </div>

            <div className="tech-unlock-grid">
              {techSummary.items.map((item) => {
                const displayName = mpLearning ? item.mpName : item.name;
                const displayCond = mpLearning ? item.mpUnlockCondition : item.unlockCondition;
                const displayBenefit = mpLearning ? item.mpBenefit : item.benefit;
                return (
                  <div
                    key={item.id}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 7,
                      padding: '12px 13px',
                      borderRadius: 11,
                      background: item.unlocked
                        ? 'rgba(20, 34, 31, 0.92)'
                        : 'rgba(17, 22, 32, 0.94)',
                      border: item.unlocked
                        ? '1px solid rgba(52, 211, 153, 0.36)'
                        : '1px solid rgba(255, 255, 255, 0.10)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <span
                        style={{
                          padding: '2px 7px',
                          borderRadius: 6,
                          fontSize: 10.5,
                          fontWeight: 800,
                          border: item.unlocked
                            ? '1px solid rgba(52, 211, 153, 0.45)'
                            : '1px solid rgba(226, 184, 107, 0.38)',
                          color: item.unlocked ? '#34D399' : '#E2B86B',
                          background: item.unlocked
                            ? 'rgba(52, 211, 153, 0.10)'
                            : 'rgba(226, 184, 107, 0.08)',
                        }}
                      >
                        {item.skillLabel}
                      </span>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          fontSize: 11.5,
                          fontWeight: 800,
                          color: item.unlocked ? '#34D399' : '#9AA6B8',
                        }}
                      >
                        {item.unlocked ? (
                          <>
                            <CheckCircle2 size={12} /> 已装备
                          </>
                        ) : (
                          <>
                            <Lock size={12} /> 待解锁
                          </>
                        )}
                      </span>
                    </div>

                    <div style={{ fontSize: 14.5, fontWeight: 800, color: '#F4F6FA' }}>
                      {displayName}
                    </div>
                    <div style={{ fontSize: 12.5, color: '#CBD4E1', lineHeight: 1.45 }}>
                      {displayBenefit}
                    </div>
                    <div style={{ fontSize: 11.5, color: '#9AA6B8', lineHeight: 1.4 }}>
                      解锁条件：{displayCond}
                    </div>

                    <div style={{ marginTop: 'auto', paddingTop: 4 }}>
                      <button
                        type="button"
                        className={`btn btn-sm ${item.unlocked ? 'btn-secondary' : 'btn-primary'}`}
                        style={{ width: '100%' }}
                        onClick={() => handleOpenTechTask(item)}
                      >
                        {item.unlocked ? '再次训练巩固' : '去完成任务解锁'}
                        <ArrowRight size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
