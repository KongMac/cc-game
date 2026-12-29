import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Mic,
  RotateCcw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Upload,
} from 'lucide-react';
import { ParentCurriculumPanel } from './CurriculumSelectorModal';
import { ParentMembershipPanel } from './ParentMembershipPanel';
import { ParentRewardVault } from './ParentRewardVault';
import {
  IconBook,
  IconCheck,
  IconCrosshair,
  IconFlame,
  IconHeadphones,
  IconLock,
  IconShield,
  IconStarlight,
  IconTrophy,
} from './UiIcons';
import {
  evaluateTournamentPhases,
  getDifficultyTuning,
  getGamePlayMixProfile,
  loadTournamentState,
  updateParentExamConfig,
  type CombatDifficultyId,
  type ParentExamConfig,
  type PassScoreThreshold,
  type TournamentProgressState,
} from '../data/examTournamentEngine';
import {
  ALL_GRAMMAR_MODULES,
  getSprintGrammarSummary,
  loadGrammarMastery,
} from '../data/grammarMasteryEngine';
import {
  getActiveVocabForCurriculum,
  getEditionMeta,
  getGradeLabel,
  loadCurriculumSettings,
  saveCurriculumSettings,
  type CurriculumSettings,
} from '../data/k12Curriculum';
import {
  getListeningSpeakingSummary,
  type ListeningTaskType,
  type SpeakingTaskType,
} from '../data/listeningSpeakingExamBank';
import {
  buildParentPraiseTip,
  computeParentReportStats,
  type ParentSubscriptionState,
} from '../data/monetizationCatalog';
import {
  loadRegionStudyProfile,
  saveRegionStudyProfile,
  type StudentRegionStudyProfile,
} from '../data/regionCurriculumMap';
import {
  loadEcosystemSave,
  saveEcosystemSave,
  type TacticalEcosystemSave,
} from '../data/tacticalEcosystem';
import {
  LOADOUT_SLOT_META,
  LOADOUT_SLOT_ORDER,
  computeFiveDimBalance,
  getDailySynergyStatus,
  loadTacticalLoadout,
  setParentPrioritySlot,
  type LoadoutSlotId,
} from '../data/tacticalLoadoutEngine';
import {
  BASE_GEM_ORDER,
  GEM_SPECS,
  SECRET_GEM_ORDER,
  getGemSummary,
} from '../data/gemRewardEngine';
import { getTechUnlockSummary } from '../data/tacticalTechUnlockEngine';
import {
  UNIT_MISSION_TIME_LIMIT_OPTIONS,
  getUnitMissionDraftStatus,
  loadUnitMissionTimeLimitMin,
  saveUnitMissionTimeLimitMin,
} from '../data/unitMissionConfig';
import type { AiSettings, PlayerState, SectorId, SkillDimension } from '../types/game';
import {
  exportAccountSnapshotJson,
  exportAccountSyncCode,
  hasAccountPasscode,
  importAccountSnapshot,
  listAllAccountStorageEntries,
  mirrorAccountToIndexedDB,
  registerAccountPasscode,
} from '../utils/accountVault';
import {
  checkCloudHealth,
  cloudPullAndRestore,
  cloudPushSnapshot,
  formatSyncTimeLabel,
  getCloudApiBase,
  loadCloudSession,
  setCloudApiBase,
} from '../utils/cloudVaultSync';
import { loadMasteryCertRecord } from '../utils/antiCheatMasteryEngine';
import {
  getAntiMemorizeStats,
  getListeningAnalyticsSummary,
  getTransferMasterySummary,
} from '../utils/antiMemorizeEngine';
import { getDeepMasteryAuditSummary } from '../utils/deepMasteryEngine';
import {
  computeVocabTransferBreakdown,
  estimateExamScore,
  generateParentReportMarkdown,
  getActiveAccountId,
  getTodayKey,
} from '../utils/storage';

type UnitMissionSectionKey =
  | 'listening'
  | 'grammar'
  | 'cloze'
  | 'reading'
  | 'syntax'
  | 'writing';

interface UnitMissionAttemptRecordLite {
  paperId: string;
  sectorId: SectorId;
  score: number;
  passed: boolean;
  passThreshold: number;
  sectionScores: Record<UnitMissionSectionKey, { earned: number; max: number }>;
  wrongCount: number;
  elapsedSec: number;
  timeLimitSec?: number;
  timedOut?: boolean;
  completedAt: number;
}

interface UnitMissionOverviewLite {
  clearedUnits: number;
  totalUnits: number;
  bySector: Record<
    SectorId,
    {
      bestScore: number;
      attempts: number;
      passed: boolean;
      hasDraft: boolean;
      latest?: UnitMissionAttemptRecordLite;
    }
  >;
}

const UNIT_MISSION_ALL_SECTORS: readonly SectorId[] = [
  'G7',
  'U1',
  'U2',
  'U3',
  'U4',
  'U5',
  'U6',
  'U7',
  'U8',
];

const UNIT_MISSION_SECTION_SHORT: Array<{ key: UnitMissionSectionKey; short: string }> = [
  { key: 'listening', short: '听' },
  { key: 'grammar', short: '语' },
  { key: 'cloze', short: '完' },
  { key: 'reading', short: '阅' },
  { key: 'syntax', short: '构' },
  { key: 'writing', short: '写' },
];

function readUnitMissionOverviewLite(
  accountId: string,
  passThreshold = 90
): UnitMissionOverviewLite {
  const safeId = (accountId || 'default').trim().toLowerCase() || 'default';
  const safeThreshold = Math.max(60, Math.min(100, Math.round(passThreshold || 90)));
  const recordsMap = {} as Record<SectorId, UnitMissionAttemptRecordLite[]>;
  for (const sec of UNIT_MISSION_ALL_SECTORS) {
    recordsMap[sec] = [];
  }

  let loadedFromStorage = false;
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(`apex_unit_mission_records_v1_${safeId}`);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<
          Record<SectorId, UnitMissionAttemptRecordLite[]>
        > | null;
        if (parsed && typeof parsed === 'object') {
          loadedFromStorage = true;
          for (const sec of UNIT_MISSION_ALL_SECTORS) {
            const list = parsed[sec];
            if (Array.isArray(list)) {
              recordsMap[sec] = list.filter(
                (rec): rec is UnitMissionAttemptRecordLite =>
                  Boolean(rec && typeof rec.score === 'number' && rec.sectionScores)
              );
            }
          }
        }
      }
    }
  } catch {
    // Ignore malformed localStorage
  }

  // Exact demo seed parity for 'test' account when not yet persisted
  if (!loadedFromStorage && safeId === 'test') {
    const now = Date.now();
    recordsMap.G7 = [
      {
        paperId: 'um-g7-v1-demo',
        sectorId: 'G7',
        score: 92,
        passed: true,
        passThreshold: 90,
        sectionScores: {
          listening: { earned: 18, max: 18 },
          grammar: { earned: 18, max: 20 },
          cloze: { earned: 14, max: 16 },
          reading: { earned: 21, max: 24 },
          syntax: { earned: 12, max: 12 },
          writing: { earned: 9, max: 10 },
        },
        wrongCount: 3,
        elapsedSec: 1860,
        timeLimitSec: 3600,
        timedOut: false,
        completedAt: now - 36 * 3600 * 1000,
      },
    ];
    recordsMap.U1 = [
      {
        paperId: 'um-u1-v1-demo',
        sectorId: 'U1',
        score: 84,
        passed: false,
        passThreshold: 90,
        sectionScores: {
          listening: { earned: 15, max: 18 },
          grammar: { earned: 16, max: 20 },
          cloze: { earned: 14, max: 16 },
          reading: { earned: 21, max: 24 },
          syntax: { earned: 9, max: 12 },
          writing: { earned: 9, max: 10 },
        },
        wrongCount: 6,
        elapsedSec: 2140,
        timeLimitSec: 3600,
        timedOut: false,
        completedAt: now - 12 * 3600 * 1000,
      },
    ];
  }

  const bySector = {} as UnitMissionOverviewLite['bySector'];
  let clearedUnits = 0;
  for (const sec of UNIT_MISSION_ALL_SECTORS) {
    const history = recordsMap[sec] || [];
    const bestScore = history.reduce((max, r) => Math.max(max, r.score), 0);
    const passed = bestScore >= safeThreshold;
    if (passed) clearedUnits += 1;
    const draft = getUnitMissionDraftStatus(safeId, sec);
    bySector[sec] = {
      bestScore,
      attempts: history.length,
      passed,
      hasDraft: Boolean(draft?.hasDraft),
      latest: history[0],
    };
  }

  return {
    clearedUnits,
    totalUnits: UNIT_MISSION_ALL_SECTORS.length,
    bySector,
  };
}

interface ParentDashboardProps {
  state: PlayerState;
  onUpdateSettings: (patch: Partial<PlayerState>) => void;
  onImportState: (jsonStr: string) => boolean;
  onResetProgress: () => void;
  accountId?: string;
  eco?: TacticalEcosystemSave;
  onUpdateEco?: (next: TacticalEcosystemSave) => void;
  curriculum?: CurriculumSettings;
  onUpdateCurriculum?: (next: CurriculumSettings) => void;
  regionProfile?: StudentRegionStudyProfile;
  onRegionProfileChange?: (next: StudentRegionStudyProfile) => void;
  onSubscriptionChange?: (sub: ParentSubscriptionState) => void;
  tournamentState?: TournamentProgressState;
  onTournamentConfigChange?: (cfg: ParentExamConfig) => void;
}

const DIM_LABELS: Record<SkillDimension, string> = {
  listening: '听力理解与听说（海淀25分）',
  vocab: '词汇3阶默写与拼写',
  grammar: '初一/八上语法与短文填空',
  cloze: '完形填空语境推演（12分）',
  reading: '阅读选择/信息匹配/阅读表达（28分）',
  writing: '三段式书面表达（15分）',
};

const PARENT_SECTION_ANCHORS: { id: string; label: string }[] = [
  { id: 'parent-overview-panel', label: '学情总览' },
  { id: 'parent-true-mastery-audit-card', label: '真懂体检' },
  { id: 'parent-unit-exam-tracker-card', label: '期末与功能解锁' },
  { id: 'parent-balance-radar-card', label: '防偏科雷达' },
  { id: 'parent-transfer-mastery-card', label: '防背题真掌握' },
  { id: 'parent-listening-heatmap-card', label: '听力热力图' },
  { id: 'parent-account-backup-card', label: '存档与密码' },
  { id: 'parent-grammar-sprint-card', label: '20 阶语法全通' },
  { id: 'parent-unit-100-card', label: '100 分单元卷' },
  { id: 'parent-ls-antimem-card', label: '听说与防背库' },
  { id: 'parent-exam-controls', label: '战考标准与口语调控' },
  { id: 'parent-curriculum-panel', label: 'K12 年级与教材' },
  { id: 'parent-reward-vault', label: '家长奖励空投' },
  { id: 'parent-membership-panel', label: '微信战报 · 护眼与增值' },
  { id: 'parent-settings-section', label: '基础参数与 AI' },
];

const UNIT_100_SECTORS: { id: SectorId; label: string }[] = [
  { id: 'G7', label: 'G7 筑基' },
  { id: 'U1', label: '八上 U1' },
  { id: 'U2', label: '八上 U2' },
  { id: 'U3', label: '八上 U3' },
  { id: 'U4', label: '八上 U4' },
  { id: 'U5', label: '八上 U5' },
  { id: 'U6', label: '八上 U6' },
  { id: 'U7', label: '八上 U7' },
  { id: 'U8', label: '八上 U8' },
];

const UNIT_100_SECTION_LABELS: { key: UnitMissionSectionKey; short: string; max: number }[] = [
  { key: 'listening', short: '听力', max: 18 },
  { key: 'grammar', short: '单选', max: 20 },
  { key: 'cloze', short: '完形', max: 16 },
  { key: 'reading', short: '阅读', max: 24 },
  { key: 'syntax', short: '语篇', max: 12 },
  { key: 'writing', short: '写作', max: 10 },
];

const LISTENING_TYPE_PARENT_LABELS: { key: ListeningTaskType; label: string }[] = [
  { key: 'short_dialogue', label: '短对话听选' },
  { key: 'long_dialogue', label: '长对话深听' },
  { key: 'monologue', label: '独白信息捕捉' },
  { key: 'number_time_trap', label: '细节数字时间陷阱' },
];

const SPEAKING_TYPE_PARENT_LABELS: { key: SpeakingTaskType; label: string }[] = [
  { key: 'read_aloud', label: '听后朗读跟读' },
  { key: 'listen_answer', label: '听后快速回答' },
  { key: 'retell', label: '听后要点转述' },
  { key: 'interview', label: '国际高中情景口试' },
];

function formatElapsedMinSec(totalSec: number): string {
  const safe = Math.max(0, Math.round(totalSec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const PASS_SCORE_PILLS: { value: PassScoreThreshold; label: string }[] = [
  { value: 70, label: '70分 基础' },
  { value: 80, label: '80分 良好' },
  { value: 90, label: '90分 严格推荐' },
  { value: 95, label: '95分 学霸' },
];

const DIFFICULTY_PILLS: { value: CombatDifficultyId; label: string }[] = [
  { value: 'relaxed', label: '轻松护航' },
  { value: 'standard', label: '标准战术' },
  { value: 'hardcore', label: '硬核摸金' },
];

export function ParentDashboard({
  state,
  onUpdateSettings,
  onImportState,
  onResetProgress,
  accountId,
  eco,
  onUpdateEco,
  curriculum,
  onUpdateCurriculum,
  regionProfile,
  onRegionProfileChange,
  onSubscriptionChange,
  tournamentState,
  onTournamentConfigChange,
}: ParentDashboardProps) {
  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinErr, setPinErr] = useState('');
  const [activeAnchor, setActiveAnchor] = useState<string>('parent-overview-panel');

  const resolvedAccountId = accountId || getActiveAccountId() || 'default';

  const [localEcoEntry, setLocalEcoEntry] = useState<{
    accountId: string;
    value: TacticalEcosystemSave;
  }>(() => ({
    accountId: resolvedAccountId,
    value: loadEcosystemSave(resolvedAccountId),
  }));

  const [localCurriculumEntry, setLocalCurriculumEntry] = useState<{
    accountId: string;
    value: CurriculumSettings;
  }>(() => ({
    accountId: resolvedAccountId,
    value: loadCurriculumSettings(resolvedAccountId),
  }));

  const [localTournamentEntry, setLocalTournamentEntry] = useState<{
    accountId: string;
    value: TournamentProgressState;
  }>(() => ({
    accountId: resolvedAccountId,
    value: loadTournamentState(resolvedAccountId),
  }));

  const [localRegionEntry, setLocalRegionEntry] = useState<{
    accountId: string;
    value: StudentRegionStudyProfile;
  }>(() => ({
    accountId: resolvedAccountId,
    value: loadRegionStudyProfile(resolvedAccountId),
  }));

  const [examConfigToast, setExamConfigToast] = useState('');
  const [sprintToggleToast, setSprintToggleToast] = useState('');
  const [unitMissionTimeMin, setUnitMissionTimeMin] = useState<number>(() =>
    loadUnitMissionTimeLimitMin(resolvedAccountId)
  );
  const [unitTimeToast, setUnitTimeToast] = useState('');

  const activeEco =
    eco ??
    (localEcoEntry.accountId === resolvedAccountId
      ? localEcoEntry.value
      : loadEcosystemSave(resolvedAccountId));

  const activeCurriculum =
    curriculum ??
    (localCurriculumEntry.accountId === resolvedAccountId
      ? localCurriculumEntry.value
      : loadCurriculumSettings(resolvedAccountId));

  const activeTournamentState =
    tournamentState ??
    (localTournamentEntry.accountId === resolvedAccountId
      ? localTournamentEntry.value
      : loadTournamentState(resolvedAccountId));

  const activeRegionProfile = useMemo(
    () =>
      regionProfile ??
      (localRegionEntry.accountId === resolvedAccountId
        ? localRegionEntry.value
        : loadRegionStudyProfile(resolvedAccountId)),
    [regionProfile, localRegionEntry, resolvedAccountId]
  );

  const handleEnableSprintMode = () => {
    if (activeRegionProfile.studyMode === 'sprint') return;
    const nextProfile: StudentRegionStudyProfile = {
      ...activeRegionProfile,
      studyMode: 'sprint',
    };
    saveRegionStudyProfile(resolvedAccountId, nextProfile);
    setLocalRegionEntry({ accountId: resolvedAccountId, value: nextProfile });
    onRegionProfileChange?.(nextProfile);
    setSprintToggleToast('已切换为突击冲刺模式 · 已启用 20 阶语法全通硬门禁');
    window.setTimeout(() => setSprintToggleToast(''), 2800);
  };

  const handleSelectUnitTimeLimit = (minutes: number) => {
    saveUnitMissionTimeLimitMin(resolvedAccountId, minutes);
    setUnitMissionTimeMin(minutes);
    setUnitTimeToast(`整单元 100 分作战限时已设为 ${minutes} 分钟（到时自动交卷）`);
    window.setTimeout(() => setUnitTimeToast(''), 2600);
  };

  const gradeLabel = useMemo(
    () =>
      getGradeLabel(activeCurriculum.currentGrade, activeCurriculum.currentSemester) || '八年级上册',
    [activeCurriculum.currentGrade, activeCurriculum.currentSemester]
  );

  const grammarProgressMap = useMemo(
    () => loadGrammarMastery(resolvedAccountId),
    [resolvedAccountId]
  );
  const grammarSummary = useMemo(
    () =>
      getSprintGrammarSummary(
        resolvedAccountId,
        activeTournamentState.examConfig.passScoreThreshold
      ),
    [resolvedAccountId, activeTournamentState.examConfig.passScoreThreshold]
  );
  const unitMissionOverview = useMemo(
    () =>
      readUnitMissionOverviewLite(
        resolvedAccountId,
        activeTournamentState.examConfig.passScoreThreshold
      ),
    [resolvedAccountId, activeTournamentState.examConfig.passScoreThreshold]
  );
  const techUnlockSummary = useMemo(
    () => getTechUnlockSummary(resolvedAccountId),
    [resolvedAccountId]
  );
  const gemSummary = useMemo(
    () => getGemSummary(resolvedAccountId),
    [resolvedAccountId]
  );
  const masteryCertRecord = useMemo(
    () => loadMasteryCertRecord(resolvedAccountId),
    [resolvedAccountId]
  );
  const deepMasteryAudit = useMemo(
    () => getDeepMasteryAuditSummary(resolvedAccountId),
    [resolvedAccountId]
  );
  const lsSummary = useMemo(
    () =>
      getListeningSpeakingSummary(
        resolvedAccountId,
        activeTournamentState.examConfig.passScoreThreshold
      ),
    [resolvedAccountId, activeTournamentState.examConfig.passScoreThreshold]
  );
  const antiMemStats = useMemo(
    () => getAntiMemorizeStats(resolvedAccountId),
    [resolvedAccountId]
  );
  const transferSummary = useMemo(
    () => getTransferMasterySummary(resolvedAccountId, state.vocabMastery),
    [resolvedAccountId, state.vocabMastery]
  );
  const vocabTransfer = useMemo(
    () => computeVocabTransferBreakdown(state),
    [state]
  );
  const listeningAnalytics = useMemo(
    () => getListeningAnalyticsSummary(resolvedAccountId),
    [resolvedAccountId]
  );

  // v21 Five-Dimension Balance Radar & Parent Priority Loadout Slot state
  const [loadoutRev, setLoadoutRev] = useState(0);
  const [priorityToast, setPriorityToast] = useState('');
  const fiveDimBalance = useMemo(() => {
    void loadoutRev;
    return computeFiveDimBalance(resolvedAccountId, state);
  }, [resolvedAccountId, state, loadoutRev]);
  const synergyStatus = useMemo(() => {
    void loadoutRev;
    return getDailySynergyStatus(resolvedAccountId);
  }, [resolvedAccountId, loadoutRev]);
  const loadoutData = useMemo(() => {
    void loadoutRev;
    return loadTacticalLoadout(resolvedAccountId);
  }, [resolvedAccountId, loadoutRev]);

  const handleTogglePrioritySlot = (slotId: LoadoutSlotId) => {
    const nextSlot = synergyStatus.prioritySlot === slotId ? null : slotId;
    setParentPrioritySlot(resolvedAccountId, nextSlot);
    setLoadoutRev((r) => r + 1);
    const meta = LOADOUT_SLOT_META[slotId];
    setPriorityToast(
      nextSlot
        ? `已下发今晚双倍充能指令：「${meta.name}」（孩子大厅该配件将点亮 2× 双倍标记）`
        : `已取消「${meta.name}」双倍定向指令`
    );
    window.setTimeout(() => setPriorityToast(''), 3200);
  };

  // v21 Account Passcode & Full Disaster-Recovery Vault state
  const [vaultRev, setVaultRev] = useState(0);
  const [vaultStatusMsg, setVaultStatusMsg] = useState('');
  const [vaultErrorMsg, setVaultErrorMsg] = useState('');
  const [syncCodePreview, setSyncCodePreview] = useState('');
  const [vaultImportText, setVaultImportText] = useState('');
  const [vaultRestoreAccount, setVaultRestoreAccount] = useState('');
  const [newPasscode, setNewPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [passcodeSaving, setPasscodeSaving] = useState(false);

  // Aliyun ECS Cloud Sync panel state
  const [cloudApiInput, setCloudApiInput] = useState<string>(() => getCloudApiBase());
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudMsg, setCloudMsg] = useState('');
  const [cloudErr, setCloudErr] = useState('');

  const cloudSession = useMemo(() => {
    void vaultRev;
    return loadCloudSession(resolvedAccountId);
  }, [resolvedAccountId, vaultRev]);

  const handleTestAndSaveCloudApi = async () => {
    setCloudBusy(true);
    setCloudMsg('');
    setCloudErr('');
    const trimmed = cloudApiInput.trim();
    if (!trimmed) {
      setCloudApiBase('');
      setCloudMsg('已清空云端地址，切换为纯本地离线模式');
      setCloudBusy(false);
      setVaultRev((r) => r + 1);
      return;
    }
    const health = await checkCloudHealth(trimmed);
    setCloudBusy(false);
    if (!health.ok) {
      setCloudErr(health.error || '无法连接到阿里云 ECS 服务器');
      return;
    }
    const saved = setCloudApiBase(trimmed);
    setCloudApiInput(saved);
    setCloudMsg(`已绑定阿里云 ECS（${health.latencyMs}ms）：${saved}`);
    setVaultRev((r) => r + 1);
  };

  const handleManualCloudPush = async () => {
    setCloudBusy(true);
    setCloudMsg('');
    setCloudErr('');
    const res = await cloudPushSnapshot(resolvedAccountId, true);
    setCloudBusy(false);
    if (!res.ok) {
      setCloudErr(res.error || '尚未登录云端会话，请退出后用账号密码登录一次即可开启同步');
      return;
    }
    setCloudMsg(`已同步到阿里云 ECS（版本 #${res.revision || 1}）`);
    setVaultRev((r) => r + 1);
  };

  const handleManualCloudPull = async () => {
    setCloudBusy(true);
    setCloudMsg('');
    setCloudErr('');
    const res = await cloudPullAndRestore(resolvedAccountId, true);
    setCloudBusy(false);
    if (!res.ok) {
      setCloudErr(res.error || '从云端拉取失败');
      return;
    }
    if (!res.restored) {
      setCloudMsg('云端暂无历史档案，可先点击「立即上传到云端」');
      return;
    }
    setCloudMsg(`已从阿里云拉取并恢复 ${res.restoredKeys || 0} 项数据，刷新页面后立即生效`);
    setVaultRev((r) => r + 1);
  };

  const accountHasPasscode = useMemo(() => {
    void vaultRev;
    return hasAccountPasscode(resolvedAccountId);
  }, [resolvedAccountId, vaultRev]);

  const vaultKeyCount = useMemo(() => {
    void vaultRev;
    return Object.keys(listAllAccountStorageEntries(resolvedAccountId)).length;
  }, [resolvedAccountId, vaultRev]);

  const handleExportVaultJson = () => {
    setVaultErrorMsg('');
    try {
      const jsonStr = exportAccountSnapshotJson(resolvedAccountId);
      const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `apex-backup-${resolvedAccountId}-${getTodayKey()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      void mirrorAccountToIndexedDB(resolvedAccountId);
      setVaultStatusMsg(
        `已导出全量存档 JSON（含 ${vaultKeyCount} 项学习/装备/句型记录）并已同步至 IndexedDB 容灾库`
      );
    } catch {
      setVaultErrorMsg('导出存档失败，请检查浏览器下载权限后重试。');
    }
  };

  const handleCopySyncCode = async () => {
    setVaultErrorMsg('');
    try {
      const code = exportAccountSyncCode(resolvedAccountId);
      setSyncCodePreview(code);
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(code);
        setVaultStatusMsg(
          `跨设备同步码已复制（${code.length} 字符，带 SHA-256 防篡改校验）！可在新设备登录页一键粘贴恢复。`
        );
      } else {
        setVaultStatusMsg('已生成跨设备同步码，请在下方文本框内全选复制。');
      }
      void mirrorAccountToIndexedDB(resolvedAccountId);
    } catch {
      setVaultErrorMsg('生成同步码失败，请重试。');
    }
  };

  const handleManualMirrorVault = async () => {
    setVaultErrorMsg('');
    const ok = await mirrorAccountToIndexedDB(resolvedAccountId);
    if (ok) {
      setVaultStatusMsg(`已完成 IndexedDB 本地双写保险备份（${vaultKeyCount} 项完整记录）。`);
    } else {
      setVaultErrorMsg('当前浏览器环境暂不支持 IndexedDB，建议使用 JSON 文件或同步码手动备份。');
    }
  };

  const handleImportVaultRestore = async (rawOverride?: string) => {
    setVaultErrorMsg('');
    setVaultStatusMsg('');
    const raw = (rawOverride ?? vaultImportText).trim();
    if (!raw) {
      setVaultErrorMsg('请先粘贴 APEX-SYNC-v1 同步码或上传备份 JSON 文件。');
      return;
    }
    const res = importAccountSnapshot(raw);
    if (!res.ok || !res.accountId) {
      setVaultErrorMsg(res.error || '备份校验失败，请确认内容完整未被截断。');
      return;
    }
    await mirrorAccountToIndexedDB(res.accountId);
    setVaultRestoreAccount(res.accountId);
    setVaultImportText('');
    setVaultRev((v) => v + 1);
    setVaultStatusMsg(
      `已通过 SHA-256 校验并恢复账号「${res.accountId}」（共 ${res.restoredKeys ?? 0} 项全量记录）！点击右侧立即刷新即可加载最新进度。`
    );
  };

  const handleUploadVaultFile = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setVaultImportText(content);
      void handleImportVaultRestore(content);
    };
    reader.readAsText(file);
  };

  const handleSaveAccountPasscode = async () => {
    setVaultErrorMsg('');
    setVaultStatusMsg('');
    const clean = newPasscode.trim();
    if (clean.length < 4 || clean.length > 16) {
      setVaultErrorMsg('登录安全密码需为 4–16 位字母、数字或字符。');
      return;
    }
    if (clean !== confirmPasscode.trim()) {
      setVaultErrorMsg('两次输入的密码不一致，请核对后重试。');
      return;
    }
    setPasscodeSaving(true);
    try {
      await registerAccountPasscode(resolvedAccountId, clean);
      await mirrorAccountToIndexedDB(resolvedAccountId);
      setNewPasscode('');
      setConfirmPasscode('');
      setVaultRev((v) => v + 1);
      setVaultStatusMsg(
        `账号「${resolvedAccountId}」已启用本地加盐 SHA-256 安全密码，并已写入 IndexedDB 容灾镜像！`
      );
    } catch {
      setVaultErrorMsg('设置安全密码失败，请稍后重试。');
    } finally {
      setPasscodeSaving(false);
    }
  };

  const handleUpdateEco = (next: TacticalEcosystemSave) => {
    saveEcosystemSave(resolvedAccountId, next);
    setLocalEcoEntry({ accountId: resolvedAccountId, value: next });
    onUpdateEco?.(next);
  };

  const handleUpdateCurriculum = (next: CurriculumSettings) => {
    saveCurriculumSettings(resolvedAccountId, next);
    setLocalCurriculumEntry({ accountId: resolvedAccountId, value: next });
    onUpdateCurriculum?.(next);
  };

  const handleUpdateExamConfig = (patch: Partial<ParentExamConfig>, toastText: string) => {
    const updated = updateParentExamConfig(resolvedAccountId, patch);
    setLocalTournamentEntry({ accountId: resolvedAccountId, value: updated });
    onTournamentConfigChange?.(updated.examConfig);
    setExamConfigToast(toastText);
    window.setTimeout(() => setExamConfigToast(''), 2600);
  };

  // Editable settings
  const [callsign, setCallsign] = useState(state.callsign);
  const [weekdayGoal, setWeekdayGoal] = useState(state.weekdayGoalMinutes);
  const [weekendGoal, setWeekendGoal] = useState(state.weekendGoalMinutes);
  const [newPin, setNewPin] = useState(state.parentPin);
  const [aiCfg, setAiCfg] = useState<AiSettings>(state.aiSettings);
  const [saveToast, setSaveToast] = useState('');
  const [copiedReport, setCopiedReport] = useState(false);

  const activeVocab = useMemo(
    () => getActiveVocabForCurriculum(activeCurriculum),
    [activeCurriculum]
  );
  const tournamentEvaluations = useMemo(
    () =>
      evaluateTournamentPhases(
        state,
        activeTournamentState,
        undefined,
        `${activeRegionProfile.cityName} · ${activeRegionProfile.districtName}`
      ),
    [state, activeTournamentState, activeRegionProfile.cityName, activeRegionProfile.districtName]
  );
  const examMixProfile = useMemo(
    () => getGamePlayMixProfile(activeTournamentState.examConfig),
    [activeTournamentState.examConfig]
  );
  const activeDifficultyTuning = useMemo(
    () => getDifficultyTuning(activeTournamentState.examConfig.combatDifficulty),
    [activeTournamentState.examConfig.combatDifficulty]
  );
  const praiseTip = useMemo(
    () =>
      buildParentPraiseTip(
        computeParentReportStats(state, activeEco, activeRegionProfile, gradeLabel)
      ),
    [state, activeEco, activeRegionProfile, gradeLabel]
  );
  const est = useMemo(() => estimateExamScore(state), [state]);
  const logs = useMemo(
    () => Object.values(state.dailyLogs).sort((a, b) => b.date.localeCompare(a.date)),
    [state.dailyLogs]
  );

  const totalFocusMins = Math.round(
    logs.reduce((acc, l) => acc + l.activeSeconds, 0) / 60
  );
  const todayMins = Math.round((state.dailyLogs[getTodayKey()]?.activeSeconds || 0) / 60);
  const pendingBounties = state.wrongBounties.filter((b) => !b.defeated);

  const handleUnlock = () => {
    if (pinInput.trim() === state.parentPin) {
      setUnlocked(true);
      setPinErr('');
    } else {
      setPinErr('指挥官密码不正确（默认初始密码为 0000）');
    }
  };

  const handleSaveSettings = () => {
    onUpdateSettings({
      callsign: callsign.trim() || 'ALPHA-08',
      weekdayGoalMinutes: Math.max(15, Math.min(240, Number(weekdayGoal) || 60)),
      weekendGoalMinutes: Math.max(30, Math.min(360, Number(weekendGoal) || 120)),
      parentPin: newPin.trim() || '0000',
      aiSettings: aiCfg,
    });
    setSaveToast('设置已保存生效！');
    setTimeout(() => setSaveToast(''), 2500);
  };

  const handleCopyReport = async () => {
    const md = generateParentReportMarkdown(state);
    try {
      await navigator.clipboard.writeText(md);
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 2400);
    } catch {
      // Fallback download
      handleDownloadReport();
    }
  };

  const handleDownloadReport = () => {
    const md = generateParentReportMarkdown(state);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `delta-lexicon-report-${getTodayKey()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportSave = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `delta-lexicon-backup-${getTodayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImportState(String(reader.result || ''));
      setSaveToast(ok ? '存档导入成功！电脑/iPad 进度已同步！' : '存档文件格式无效');
    };
    reader.readAsText(file);
  };

  if (!unlocked) {
    return (
      <div
        className="panel"
        style={{
          maxWidth: 440,
          margin: '48px auto',
          textAlign: 'center',
          padding: 32,
          background: '#10151E',
          border: '1px solid rgba(255, 255, 255, 0.09)',
        }}
      >
        <div
          style={{
            width: 52,
            height: 52,
            borderRadius: 14,
            margin: '0 auto',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(226, 184, 107, 0.1)',
            border: '1px solid rgba(226, 184, 107, 0.28)',
            color: '#E2B86B',
          }}
        >
          <IconLock size={24} />
        </div>
        <h1 style={{ fontSize: 22, marginTop: 14, color: '#F4F6FA' }}>系统终端配置</h1>
        <p style={{ color: '#9AA6B8', fontSize: 13.5, margin: '8px 0 20px', lineHeight: 1.6 }}>
          输入管理员 PIN 密码进入战报统计、K12 年级教材设定、家长奖励投放、存档同步与 AI 配置（初始 PIN：0000）。
        </p>
        <input
          id="input-parent-pin"
          type="password"
          className="tactical-input"
          style={{ textAlign: 'center', fontFamily: 'var(--font-mono)', fontSize: 18, letterSpacing: '0.25em' }}
          placeholder="输入 PIN"
          value={pinInput}
          onChange={(e) => setPinInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleUnlock()}
          autoFocus
        />
        {pinErr && <div style={{ color: '#FB7185', fontSize: 12.5, marginTop: 8 }}>{pinErr}</div>}
        <button
          id="btn-unlock-parent"
          type="button"
          className="btn btn-primary"
          style={{ width: '100%', marginTop: 16, minHeight: 44 }}
          onClick={handleUnlock}
        >
          验证进入终端
        </button>
      </div>
    );
  }

  const fakeMasteryGap = Math.max(0, est.recognizedCount - est.spelledCount);
  const currentEditionMeta = getEditionMeta(activeCurriculum.edition);

  const scrollToSection = (id: string) => {
    setActiveAnchor(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="parent-surface" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Flagship v13 Borderless Underline Anchor Navigation (Apple Screen Time / Linear style) */}
      <nav
        aria-label="家长中心快速导航"
        className="parent-anchor-nav"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          paddingBottom: 2,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            overflowX: 'auto',
            maxWidth: '100%',
            scrollbarWidth: 'none',
          }}
        >
          {PARENT_SECTION_ANCHORS.map((sec) => {
            const isActive = activeAnchor === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                className={`parent-anchor-btn ${isActive ? 'active' : ''}`}
                onClick={() => scrollToSection(sec.id)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  borderBottom: isActive ? '2px solid #E2B86B' : '2px solid transparent',
                  borderRadius: 0,
                  padding: '9px 11px',
                  fontSize: 13,
                  fontWeight: isActive ? 700 : 500,
                  color: isActive ? '#F4F6FA' : '#9AA6B8',
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                  transition: 'color 0.15s ease, border-color 0.15s ease',
                }}
              >
                {sec.label}
              </button>
            );
          })}
        </div>
        <span
          style={{
            fontSize: 12,
            color: '#647287',
            fontFamily: 'var(--font-mono)',
            paddingBottom: 6,
            whiteSpace: 'nowrap',
          }}
        >
          {activeRegionProfile.cityName} · {activeRegionProfile.districtName} ·{' '}
          {activeRegionProfile.studyMode === 'sprint'
            ? `考前突击（剩余 ${activeRegionProfile.sprintDaysLeft} 天）`
            : '日常稳步模式'}
        </span>
      </nav>

      {/* Executive Telemetry Summary */}
      <div
        id="parent-overview-panel"
        className="panel"
        style={{
          background: '#10151E',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          padding: '20px 22px',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <div className="section-header" style={{ marginBottom: 0 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span
                className="tag"
                style={{
                  background: 'rgba(255, 255, 255, 0.04)',
                  border: '1px solid rgba(255, 255, 255, 0.09)',
                  color: '#CBD4E1',
                }}
              >
                <IconShield size={12} color="#2dd48a" /> 家长指挥官监控室 · 真实学习遥测（非挂机数据）
              </span>
              <span
                className="tag"
                style={{
                  background: 'rgba(226, 184, 107, 0.09)',
                  border: '1px solid rgba(226, 184, 107, 0.28)',
                  color: '#F0CF8E',
                }}
              >
                {currentEditionMeta.shortName} · {gradeLabel}
              </span>
            </div>
            <h1 style={{ fontSize: 24, marginTop: 8, color: '#F4F6FA', letterSpacing: '-0.01em' }}>
              孩子 30 天期末冲刺学情总览
            </h1>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleCopyReport}>
              {copiedReport ? <IconCheck size={14} /> : <Copy size={14} />}
              <span>{copiedReport ? '已复制今日错题战报' : '复制早背晚默战报'}</span>
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleDownloadReport}>
              <Download size={14} /> 导出 Markdown 纸条
            </button>
          </div>
        </div>

        {/* Unified Bone-White 32px Tabular KPI Grid (Apple Screen Time / Linear Restraint) */}
        <div className="grid-4" style={{ gap: 12 }}>
          <div
            className="panel-inset"
            style={{
              padding: '15px 16px',
              background: '#0C1018',
              border: '1px solid rgba(255, 255, 255, 0.07)',
              borderRadius: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, color: '#9AA6B8' }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#2dd48a', flexShrink: 0 }} />
              <span>预估百分制期末成绩</span>
            </div>
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 32,
                fontWeight: 700,
                lineHeight: 1.1,
                fontVariantNumeric: 'tabular-nums',
                color: '#F4F6FA',
              }}
            >
              {est.projected}{' '}
              <span style={{ fontSize: 13.5, fontWeight: 500, color: '#647287' }}>/100</span>
            </div>
            <div style={{ fontSize: 11.5, color: '#647287' }}>基线 50 分 → 目标 75–85+</div>
          </div>

          <div
            className="panel-inset"
            style={{
              padding: '15px 16px',
              background: '#0C1018',
              border: '1px solid rgba(255, 255, 255, 0.07)',
              borderRadius: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, color: '#9AA6B8' }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#E2B86B', flexShrink: 0 }} />
              <span>今日真实有效专注</span>
            </div>
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 32,
                fontWeight: 700,
                lineHeight: 1.1,
                fontVariantNumeric: 'tabular-nums',
                color: '#F4F6FA',
              }}
            >
              {todayMins}{' '}
              <span style={{ fontSize: 13.5, fontWeight: 500, color: '#647287' }}>分钟</span>
            </div>
            <div style={{ fontSize: 11.5, color: '#647287' }}>累计总专注：{totalFocusMins} 分钟</div>
          </div>

          <div
            className="panel-inset"
            style={{
              padding: '15px 16px',
              background: '#0C1018',
              border: '1px solid rgba(255, 255, 255, 0.07)',
              borderRadius: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, color: '#9AA6B8' }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#38BDF8', flexShrink: 0 }} />
              <span>单词“真掌握”实拼率</span>
            </div>
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 32,
                fontWeight: 700,
                lineHeight: 1.1,
                fontVariantNumeric: 'tabular-nums',
                color: '#F4F6FA',
              }}
            >
              {est.spelledCount}{' '}
              <span style={{ fontSize: 13.5, fontWeight: 500, color: '#647287' }}>/{activeVocab.length}</span>
            </div>
            <div style={{ fontSize: 11.5, color: '#647287' }}>
              浅层认读 {est.recognizedCount} 词（待转实拼：{fakeMasteryGap}）
            </div>
          </div>

          <div
            className="panel-inset"
            style={{
              padding: '15px 16px',
              background: '#0C1018',
              border: '1px solid rgba(255, 255, 255, 0.07)',
              borderRadius: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, color: '#9AA6B8' }}>
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  background: pendingBounties.length > 0 ? '#FB7185' : '#2dd48a',
                  flexShrink: 0,
                }}
              />
              <span>待清零高危错题</span>
            </div>
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 32,
                fontWeight: 700,
                lineHeight: 1.1,
                fontVariantNumeric: 'tabular-nums',
                color: pendingBounties.length > 0 ? '#FB7185' : '#F4F6FA',
              }}
            >
              {pendingBounties.length}
            </div>
            <div style={{ fontSize: 11.5, color: '#647287' }}>
              已完成实战作文：{state.savedEssays.length} 篇
            </div>
          </div>
        </div>

        {/* 2-Column Calm Matte Insight Cards (Replacing full-width colored Bootstrap alerts) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: 12,
          }}
        >
          <div
            id="parent-praise-tip-card"
            className="panel-inset"
            style={{
              padding: '13px 15px',
              background: '#0C1018',
              border: '1px solid rgba(255, 255, 255, 0.07)',
              borderLeft: '2.5px solid #2dd4bf',
              borderRadius: 10,
              display: 'flex',
              alignItems: 'flex-start',
              gap: 10,
            }}
          >
            <IconStarlight size={16} color="#2dd4bf" />
            <div style={{ fontSize: 12.8, lineHeight: 1.6 }}>
              <strong style={{ color: '#F4F6FA', display: 'block', marginBottom: 2 }}>
                今日 1 句高情商夸奖建议
              </strong>
              <span style={{ color: '#9AA6B8' }}>{praiseTip}</span>
            </div>
          </div>

          {fakeMasteryGap > 5 && (
            <div
              className="panel-inset"
              style={{
                padding: '13px 15px',
                background: '#0C1018',
                border: '1px solid rgba(255, 255, 255, 0.07)',
                borderLeft: '2.5px solid #E2B86B',
                borderRadius: 10,
                display: 'flex',
                alignItems: 'flex-start',
                gap: 10,
              }}
            >
              <AlertTriangle size={16} color="#E2B86B" style={{ flexShrink: 0, marginTop: 2 }} />
              <div style={{ fontSize: 12.8, lineHeight: 1.6 }}>
                <strong style={{ color: '#F4F6FA', display: 'block', marginBottom: 2 }}>
                  教学诊断提醒
                </strong>
                <span style={{ color: '#9AA6B8' }}>
                  孩子目前有 {fakeMasteryGap} 个词停留在“看英文选中文”浅层认读，尚未通过「拼写锻造」。建议今晚优先安排 10 分钟词汇拼写特训！
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Flagship v18: Anti-Memorization & Cross-Modal Transfer True Mastery Diagnostics (Parent-Only, 0 Emoji) */}
      <section
        id="parent-transfer-mastery-card"
        className="panel"
        style={{
          background: '#10151E',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          padding: '20px 22px',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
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
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <IconShield size={17} color="#2DD48A" />
              <h3 style={{ fontSize: 16.5, color: '#F4F6FA' }}>
                防死记硬背 · 迁移真掌握诊断
              </h3>
              <span
                className="tag"
                style={{
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  background: 'rgba(45, 212, 138, 0.12)',
                  border: '1px solid rgba(45, 212, 138, 0.34)',
                  color: '#2DD48A',
                }}
              >
                迁移转化率 {transferSummary.transferRatePct}%
              </span>
              <span
                className="tag"
                style={{
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  background: 'rgba(226, 184, 107, 0.11)',
                  border: '1px solid rgba(226, 184, 107, 0.3)',
                  color: '#F0CF8E',
                }}
              >
                6 模态词汇 × 4 形态动态语法 × 异构错题复测
              </span>
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: '#9AA6B8' }}>
              单次蒙对仅计“仅初见”绝不虚增掌握度；须跨至少 2 种题型（盲听/拼写/语境/词形/纠错）才计“跨题型验证”，跨 3 种题型或跨日复测稳固才计“跨日真掌握”。
            </p>
          </div>
        </div>

        {/* 3-Tier Stacked Transfer Funnel Bar */}
        {(() => {
          const total = Math.max(1, vocabTransfer.totalPracticed);
          const pctExposed = Math.round((vocabTransfer.exposedCount / total) * 100);
          const pctVerified = Math.round((vocabTransfer.transferVerifiedCount / total) * 100);
          const pctMastered = Math.max(0, 100 - pctExposed - pctVerified);
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div
                style={{
                  height: 8,
                  borderRadius: 999,
                  background: '#080B10',
                  border: '1px solid rgba(255, 255, 255, 0.06)',
                  overflow: 'hidden',
                  display: 'flex',
                }}
              >
                {vocabTransfer.trueMasteredCount > 0 && (
                  <div
                    style={{
                      width: `${pctMastered}%`,
                      background: '#2DD48A',
                      height: '100%',
                    }}
                  />
                )}
                {vocabTransfer.transferVerifiedCount > 0 && (
                  <div
                    style={{
                      width: `${pctVerified}%`,
                      background: '#38BDF8',
                      height: '100%',
                    }}
                  />
                )}
                {vocabTransfer.exposedCount > 0 && (
                  <div
                    style={{
                      width: `${pctExposed}%`,
                      background: '#647287',
                      height: '100%',
                    }}
                  />
                )}
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
                  gap: 10,
                }}
              >
                <div
                  id="parent-transfer-tier-exposed"
                  className="panel-inset"
                  style={{
                    padding: '12px 14px',
                    background: '#0C1018',
                    border: '1px solid rgba(255, 255, 255, 0.07)',
                    borderRadius: 10,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#9AA6B8' }}>
                    <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#647287' }} />
                    <span>仅初见（浅层认读）</span>
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 26, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: '#F4F6FA', lineHeight: 1.15 }}>
                    {vocabTransfer.exposedCount}
                    <span style={{ fontSize: 12.5, color: '#647287', fontWeight: 500 }}> 词</span>
                  </div>
                  <div style={{ fontSize: 11, color: '#647287' }}>待跨题型复验，不计真掌握</div>
                </div>

                <div
                  id="parent-transfer-tier-verified"
                  className="panel-inset"
                  style={{
                    padding: '12px 14px',
                    background: '#0C1018',
                    border: '1px solid rgba(56, 189, 248, 0.24)',
                    borderRadius: 10,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#9AA6B8' }}>
                    <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#38BDF8' }} />
                    <span>跨题型验证（≥2 模态）</span>
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 26, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: '#F4F6FA', lineHeight: 1.15 }}>
                    {vocabTransfer.transferVerifiedCount}
                    <span style={{ fontSize: 12.5, color: '#647287', fontWeight: 500 }}> 词</span>
                  </div>
                  <div style={{ fontSize: 11, color: '#7DD3FC' }}>已通过盲听/语境/词形/纠错迁移</div>
                </div>

                <div
                  id="parent-transfer-tier-mastered"
                  className="panel-inset"
                  style={{
                    padding: '12px 14px',
                    background: '#0C1018',
                    border: '1px solid rgba(45, 212, 138, 0.3)',
                    borderRadius: 10,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#9AA6B8' }}>
                    <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#2DD48A' }} />
                    <span>跨日真掌握（稳定输出）</span>
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 26, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: '#F4F6FA', lineHeight: 1.15 }}>
                    {vocabTransfer.trueMasteredCount}
                    <span style={{ fontSize: 12.5, color: '#647287', fontWeight: 500 }}> 词</span>
                  </div>
                  <div style={{ fontSize: 11, color: '#2DD48A' }}>≥3 种题型或跨日 ≥2 天复测稳固</div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Bottom 3-Column Telemetry: Multi-Format Grammar + Isomorphic Retests + Dynamic Mutations */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
            gap: 10,
          }}
        >
          <div
            className="panel-inset"
            style={{
              padding: '12px 14px',
              background: '#0C1018',
              border: '1px solid rgba(255, 255, 255, 0.07)',
              borderRadius: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            <span style={{ fontSize: 12, color: '#9AA6B8' }}>语法多题型迁移验证 / 稳固</span>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 22, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: '#F4F6FA' }}>
              {transferSummary.grammarConceptsVerified}
              <span style={{ fontSize: 12, color: '#647287', fontWeight: 500 }}> 验证 · </span>
              <span style={{ color: '#2DD48A' }}>{transferSummary.grammarConceptsMastered}</span>
              <span style={{ fontSize: 12, color: '#647287', fontWeight: 500 }}> 稳固</span>
            </div>
            <span style={{ fontSize: 11, color: '#647287' }}>
              覆盖填空 / 对话 / 句式变换 / 慧眼纠错 4 形态
            </span>
          </div>

          <div
            id="parent-transfer-isomorphic-recoveries"
            className="panel-inset"
            style={{
              padding: '12px 14px',
              background: '#0C1018',
              border: '1px solid rgba(255, 255, 255, 0.07)',
              borderRadius: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            <span style={{ fontSize: 12, color: '#9AA6B8' }}>错题异构变式复测通过</span>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 22, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: '#F4F6FA' }}>
              {transferSummary.isomorphicRecoveries}
              <span style={{ fontSize: 12, color: '#647287', fontWeight: 500 }}> 次</span>
            </div>
            <span style={{ fontSize: 11, color: '#647287' }}>
              答错不重放原题，换词干/题型/选项位证明真懂
            </span>
          </div>

          <div
            id="parent-transfer-dynamic-mutations"
            className="panel-inset"
            style={{
              padding: '12px 14px',
              background: '#0C1018',
              border: '1px solid rgba(255, 255, 255, 0.07)',
              borderRadius: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            <span style={{ fontSize: 12, color: '#9AA6B8' }}>动态防背题变异量</span>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 22, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: '#F0CF8E' }}>
              {transferSummary.dynamicMutationsServed}
              <span style={{ fontSize: 12, color: '#647287', fontWeight: 500 }}> 题</span>
            </div>
            <span style={{ fontSize: 11, color: '#647287' }}>
              实时合成参数语法 + 6 模态词汇 + 听力动态槽位
            </span>
          </div>
        </div>

        {/* v19 Grammar Recognition vs Production Dual Telemetry + Sentence Notebook Strip */}
        <div
          id="parent-gram-dual-grid"
          className="parent-gram-dual-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
            gap: 10,
            paddingTop: 4,
            borderTop: '1px solid rgba(255, 255, 255, 0.06)',
          }}
        >
          <div
            id="parent-gram-dual-recognition"
            className="parent-gram-dual-item panel-inset"
            style={{
              padding: '12px 14px',
              background: '#0C1018',
              border: '1px solid rgba(56, 189, 248, 0.22)',
              borderRadius: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            <span style={{ fontSize: 12, color: '#9AA6B8' }}>四选一辨析识别率</span>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 22, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: '#7DD3FC' }}>
              {transferSummary.grammarRecognitionPct}%
              <span style={{ fontSize: 12, color: '#647287', fontWeight: 500 }}>
                {' '}· {transferSummary.grammarRecognitionAttempts} 次
              </span>
            </div>
            <span style={{ fontSize: 11, color: '#647287' }}>
              信号词与语境选择题辨析准确率
            </span>
          </div>

          <div
            id="parent-gram-dual-production"
            className="parent-gram-dual-item panel-inset"
            style={{
              padding: '12px 14px',
              background: '#0C1018',
              border: '1px solid rgba(45, 212, 138, 0.28)',
              borderRadius: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            <span style={{ fontSize: 12, color: '#9AA6B8' }}>拼句 / 排雷实操产出率</span>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 22, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: '#2DD48A' }}>
              {transferSummary.grammarProductionPct}%
              <span style={{ fontSize: 12, color: '#647287', fontWeight: 500 }}>
                {' '}· {transferSummary.grammarProductionAttempts} 次
              </span>
            </div>
            <span style={{ fontSize: 11, color: '#647287' }}>
              零打字词块拼整句 + 两步病句手术真实产出率
            </span>
          </div>

          <div
            id="parent-gram-dual-notebook"
            className="parent-gram-dual-item panel-inset"
            style={{
              padding: '12px 14px',
              background: '#0C1018',
              border: '1px solid rgba(226, 184, 107, 0.28)',
              borderRadius: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            <span style={{ fontSize: 12, color: '#9AA6B8' }}>个人王牌句型本</span>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 22, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: '#F0CF8E' }}>
              {transferSummary.notebookSentenceCount}
              <span style={{ fontSize: 12, color: '#647287', fontWeight: 500 }}> 句</span>
            </div>
            <span style={{ fontSize: 11, color: '#647287' }}>
              孩子亲手拼通/治愈的高分句，写作与跟读一键复用
            </span>
          </div>
        </div>
      </section>

      {/* Flagship v20: K1-K12 Midterm/Final Intensive Listening Diagnostics & 5-Dimension Heatmap */}
      <section
        id="parent-listening-heatmap-card"
        className="panel"
        style={{
          background: '#10151E',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          padding: '20px 22px',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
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
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <IconHeadphones size={17} color="#38BDF8" />
              <h3 style={{ fontSize: 16.5, color: '#F4F6FA' }}>
                {gradeLabel} · 期中/期末听力精听诊断与失分热力图
              </h3>
              <span
                className="tag"
                style={{
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  background: 'rgba(56, 189, 248, 0.12)',
                  border: '1px solid rgba(56, 189, 248, 0.34)',
                  color: '#7DD3FC',
                }}
              >
                综合准确率 {listeningAnalytics.overallAccuracyPct}%（{listeningAnalytics.totalAttempts} 题）
              </span>
              <span
                className="tag"
                style={{
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  background: 'rgba(226, 184, 107, 0.11)',
                  border: '1px solid rgba(226, 184, 107, 0.3)',
                  color: '#F0CF8E',
                }}
              >
                信号词抓听通关 {listeningAnalytics.signalCatcherClearedCount} 题
              </span>
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: '#9AA6B8' }}>
              覆盖小学至高中各年级期中/期末核心听力题型，自动区分“首遍直接听懂”与“二遍补救听懂”，精准定位连读弱读与数字时间失分项。
            </p>
          </div>
        </div>

        {/* First-Play vs Second-Play + 1.15x Fast-Speed Comparison Strip */}
        <div
          id="parent-listening-pass-compare"
          className="listen-pass-compare"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))',
            gap: 10,
          }}
        >
          <div
            className="panel-inset"
            style={{
              padding: '12px 14px',
              background: '#0C1018',
              border: '1px solid rgba(56, 189, 248, 0.24)',
              borderRadius: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            <span style={{ fontSize: 12, color: '#9AA6B8' }}>首遍听懂率（真实考场反应）</span>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 24, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: '#7DD3FC' }}>
              {listeningAnalytics.firstPlayAccuracyPct}%
              <span style={{ fontSize: 12, color: '#647287', fontWeight: 500 }}>
                {' '}· {listeningAnalytics.firstPlayAttempts} 题
              </span>
            </div>
            <span style={{ fontSize: 11, color: '#647287' }}>仅听 1 遍即精准抓出答案</span>
          </div>

          <div
            className="panel-inset"
            style={{
              padding: '12px 14px',
              background: '#0C1018',
              border: '1px solid rgba(45, 212, 138, 0.28)',
              borderRadius: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            <span style={{ fontSize: 12, color: '#9AA6B8' }}>二遍听懂率（复听校准稳度）</span>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 24, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: '#2DD48A' }}>
              {listeningAnalytics.secondPlayAccuracyPct}%
              <span style={{ fontSize: 12, color: '#647287', fontWeight: 500 }}>
                {' '}· {listeningAnalytics.secondPlayAttempts} 题
              </span>
            </div>
            <span style={{ fontSize: 11, color: '#647287' }}>完整听完 2 遍后锁定正确率</span>
          </div>

          <div
            className="panel-inset"
            style={{
              padding: '12px 14px',
              background: '#0C1018',
              border: '1px solid rgba(226, 184, 107, 0.28)',
              borderRadius: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            <span style={{ fontSize: 12, color: '#9AA6B8' }}>1.15× 提速抗压通关</span>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 24, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: '#F0CF8E' }}>
              {listeningAnalytics.fastSpeedClearedCount}
              <span style={{ fontSize: 12, color: '#647287', fontWeight: 500 }}> 题</span>
            </div>
            <span style={{ fontSize: 11, color: '#647287' }}>平时 1.15× 练熟，期中/期末 1.0× 游刃有余</span>
          </div>
        </div>

        {/* 5-Dimension Listening Accuracy Heatmap */}
        <div
          id="parent-listening-heatmap-grid"
          className="listen-heatmap-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
            gap: 10,
          }}
        >
          {listeningAnalytics.byType.map((stat) => {
            const isWeakest =
              listeningAnalytics.weakestType?.taskType === stat.taskType && stat.attempts > 0;
            const barColor =
              stat.attempts === 0
                ? '#475569'
                : stat.accuracyPct >= 85
                  ? '#2DD48A'
                  : stat.accuracyPct >= 65
                    ? '#E2B86B'
                    : '#FB7185';
            return (
              <div
                key={stat.taskType}
                className="listen-heatmap-row panel-inset"
                style={{
                  padding: '11px 13px',
                  background: '#0C1018',
                  border: isWeakest
                    ? '1px solid rgba(251, 113, 133, 0.44)'
                    : '1px solid rgba(255, 255, 255, 0.07)',
                  borderRadius: 10,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 7,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 12.8, fontWeight: 700, color: '#F4F6FA' }}>
                      {stat.label}
                    </span>
                    {isWeakest && (
                      <span
                        className="tag"
                        style={{
                          fontSize: 10.5,
                          padding: '1px 6px',
                          background: 'rgba(251, 113, 133, 0.14)',
                          border: '1px solid rgba(251, 113, 133, 0.42)',
                          color: '#FDA4AF',
                        }}
                      >
                        当前最薄弱项
                      </span>
                    )}
                  </div>
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 13,
                      fontWeight: 800,
                      color: barColor,
                    }}
                  >
                    {stat.attempts > 0 ? `${stat.accuracyPct}%` : '待测'}
                  </span>
                </div>

                <div
                  className="listen-heatmap-bar"
                  style={{
                    height: 6,
                    borderRadius: 999,
                    background: '#080B10',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${stat.attempts > 0 ? Math.max(6, stat.accuracyPct) : 0}%`,
                      height: '100%',
                      borderRadius: 999,
                      background: barColor,
                      transition: 'width 0.3s ease',
                    }}
                  />
                </div>

                <div style={{ fontSize: 11, color: '#647287', fontFamily: 'var(--font-mono)' }}>
                  命中 {stat.hits} / {stat.attempts} 题
                </div>
              </div>
            );
          })}
        </div>

        {/* Dynamic Parent Coaching Recommendation (K1-K12 Midterm/Final Tailored) */}
        <div
          id="parent-listening-coaching-tip"
          className="panel-inset"
          style={{
            padding: '12px 14px',
            background: '#0C1018',
            border: '1px solid rgba(56, 189, 248, 0.22)',
            borderLeft: '3px solid #38BDF8',
            borderRadius: 10,
            fontSize: 12.6,
            color: '#CBD5E1',
            lineHeight: 1.6,
          }}
        >
          <strong style={{ color: '#7DD3FC', marginRight: 6 }}>
            {gradeLabel} 精听提效建议：
          </strong>
          {listeningAnalytics.totalAttempts === 0
            ? `尚未采集到 ${gradeLabel} 期中/期末精听记录。建议今晚先进入「声呐听说 → 信号词抓听」完成 3 题，并体验 0.8× 单句循环精听建立听力语感！`
            : listeningAnalytics.weakestType?.taskType === 'number_time_trap'
              ? `孩子在「数字时间陷阱」准确率偏低（${listeningAnalytics.weakestType.accuracyPct}%），多半容易混淆十几/几十重音或未做时间/找零加减。建议今晚在「信号词抓听」筛选「十几vs几十 / 时间换算 / 价格找零」，搭配 0.8× 单句循环听清重读音节！`
              : listeningAnalytics.firstPlayAttempts > 0 &&
                  listeningAnalytics.secondPlayAccuracyPct - listeningAnalytics.firstPlayAccuracyPct >= 12
                ? `孩子二遍听懂率高达 ${listeningAnalytics.secondPlayAccuracyPct}%，但首遍听懂率仅 ${listeningAnalytics.firstPlayAccuracyPct}%，说明词汇量够但听前预读习惯未建立。建议强化 5 秒预读高亮 WH 疑问词，首遍直接锁定答案依据句！`
                : listeningAnalytics.weakestType
                  ? `当前最优先补强项为「${listeningAnalytics.weakestType.label}」（${listeningAnalytics.weakestType.accuracyPct}%）。建议考前每周用 1.15× 提速模式精听 2 套 ${gradeLabel} 期中/期末对应单元，并在复盘时点击错误句开启 A-B 单句循环！`
                  : `当前各维度表现均衡，建议逐步开启 1.15× 提速挑战巩固期中/期末考场反应速度！`}
        </div>
      </section>

      {/* Flagship v22: Unit Final-Exam Full-Flow Completion & Progressive Tactical Feature Unlock Tracker */}
      <section
        id="parent-unit-exam-tracker-card"
        className="panel"
        style={{
          background: '#10151E',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          padding: '20px 22px',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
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
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <IconTrophy size={17} color="#E2B86B" />
              <h3 style={{ fontSize: 16.5, color: '#F4F6FA' }}>
                各单元期末全流程任务达成 &amp; 战术功能学习解锁
              </h3>
              <span
                className="tag"
                style={{
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  background: 'rgba(226, 184, 107, 0.14)',
                  border: '1px solid rgba(226, 184, 107, 0.36)',
                  color: '#F0CF8E',
                }}
              >
                {gradeLabel} · 单元全流程通关 {unitMissionOverview.clearedUnits} / {unitMissionOverview.totalUnits}
              </span>
              <span
                id="parent-tech-unlock-count-pill"
                className="tag"
                style={{
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  background: 'rgba(45, 212, 138, 0.12)',
                  border: '1px solid rgba(45, 212, 138, 0.34)',
                  color: '#2DD48A',
                }}
              >
                学习驱动功能解锁 {techUnlockSummary.unlockedCount} / {techUnlockSummary.totalCount} ({techUnlockSummary.unlockedPct}%)
              </span>
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: '#9AA6B8' }}>
              追踪 U1–U8 各单元按学校期中/期末 6 幕流程（听力→语法→完形→阅读→构装→写作，100 分）的实测达标率，以及孩子通过跨技能学习任务逐项解锁的 6 项核心互动能力。
            </p>
          </div>
        </div>

        {/* U1-U8 Unit Final-Exam 6-Stage Pass Matrix */}
        <div
          id="parent-unit-exam-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: 9,
          }}
        >
          {(['U1', 'U2', 'U3', 'U4', 'U5', 'U6', 'U7', 'U8'] as SectorId[]).map((secId) => {
            const info = unitMissionOverview.bySector[secId];
            const latestScores = info?.latest?.sectionScores;
            return (
              <div
                key={`tracker-${secId}`}
                className="panel-inset"
                style={{
                  padding: '10px 11px',
                  background: '#0C1018',
                  border: info?.passed
                    ? '1px solid rgba(45, 212, 138, 0.34)'
                    : info?.hasDraft
                      ? '1px solid rgba(226, 184, 107, 0.36)'
                      : '1px solid rgba(255, 255, 255, 0.07)',
                  borderRadius: 10,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <strong style={{ fontFamily: 'var(--font-mono)', fontSize: 13, color: '#F4F6FA' }}>
                    {secId}
                  </strong>
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 12.5,
                      fontWeight: 800,
                      color: info?.passed
                        ? '#2DD48A'
                        : info?.attempts
                          ? '#F0CF8E'
                          : '#647287',
                    }}
                  >
                    {info?.attempts ? `${info.bestScore}/100` : info?.hasDraft ? '作答中' : '未挑战'}
                  </span>
                </div>

                {/* 6-Stage Micro Status Chips (听 / 语 / 完 / 阅 / 构 / 写) */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 3 }}>
                  {UNIT_MISSION_SECTION_SHORT.map((s) => {
                    const secData = latestScores?.[s.key];
                    const ratio =
                      secData && secData.max > 0 ? secData.earned / secData.max : null;
                    const bg =
                      ratio === null
                        ? 'rgba(255, 255, 255, 0.04)'
                        : ratio >= 0.8
                          ? 'rgba(45, 212, 138, 0.2)'
                          : ratio >= 0.6
                            ? 'rgba(226, 184, 107, 0.2)'
                            : 'rgba(251, 113, 133, 0.22)';
                    const fg =
                      ratio === null
                        ? '#647287'
                        : ratio >= 0.8
                          ? '#2DD48A'
                          : ratio >= 0.6
                            ? '#F0CF8E'
                            : '#FDA4AF';
                    return (
                      <span
                        key={`${secId}-${s.key}`}
                        title={
                          secData
                            ? `${s.short}：${secData.earned}/${secData.max} 分`
                            : `${s.short}：待作答`
                        }
                        style={{
                          textAlign: 'center',
                          fontSize: 10.5,
                          fontWeight: 700,
                          padding: '2px 0',
                          borderRadius: 4,
                          background: bg,
                          color: fg,
                        }}
                      >
                        {s.short}
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* 6 Progressive Learning-Gated Tactical Feature Unlocks */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
            <span style={{ fontSize: 12.5, fontWeight: 700, color: '#E2E8F0' }}>
              游戏战术功能学习解锁进度（每完成 1 项新学习维度解锁 1 项高阶操作）
            </span>
            <span style={{ fontSize: 11.5, fontFamily: 'var(--font-mono)', color: '#9AA6B8' }}>
              {techUnlockSummary.unlockedCount} / {techUnlockSummary.totalCount} 已解锁
            </span>
          </div>

          <div
            id="parent-tech-unlock-grid"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: 9,
            }}
          >
            {techUnlockSummary.items.map((tech) => (
              <div
                key={tech.id}
                className="panel-inset"
                style={{
                  padding: '10px 12px',
                  background: '#0C1018',
                  border: tech.unlocked
                    ? '1px solid rgba(45, 212, 138, 0.32)'
                    : '1px solid rgba(255, 255, 255, 0.07)',
                  borderRadius: 10,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <strong style={{ fontSize: 12.8, color: tech.unlocked ? '#F4F6FA' : '#9AA6B8' }}>
                    {tech.name}
                  </strong>
                  <span
                    className="tag"
                    style={{
                      fontSize: 10.5,
                      padding: '1px 6px',
                      background: tech.unlocked
                        ? 'rgba(45, 212, 138, 0.14)'
                        : 'rgba(148, 163, 184, 0.1)',
                      border: tech.unlocked
                        ? '1px solid rgba(45, 212, 138, 0.36)'
                        : '1px solid rgba(148, 163, 184, 0.2)',
                      color: tech.unlocked ? '#2DD48A' : '#94A3B8',
                      flexShrink: 0,
                    }}
                  >
                    {tech.unlocked ? '已解锁' : '待学习解锁'}
                  </span>
                </div>
                <div style={{ fontSize: 11.4, color: '#9AA6B8' }}>
                  对应学习：{tech.skillLabel} · {tech.unlockCondition}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* v23 Apple Pro 12-Gem Precision-Engineering Titanium Vault Distribution (5 Base + 7 Hidden Secret) */}
        <div
          id="parent-gem-vault-strip"
          style={{
            paddingTop: 12,
            borderTop: '1px solid rgba(255, 255, 255, 0.07)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12.8, fontWeight: 700, color: '#F4F6FA' }}>
                12 枚精工钛金宝石解密总览 · 严格零单词掉落
              </span>
              <span
                className="tag"
                style={{
                  fontSize: 10.8,
                  fontFamily: 'var(--font-mono)',
                  background: 'rgba(56, 189, 248, 0.12)',
                  border: '1px solid rgba(56, 189, 248, 0.34)',
                  color: '#7DD3FC',
                }}
              >
                5 常规 + {gemSummary.unlockedSecretCount}/{gemSummary.totalSecretCount} 绝密总攻隐藏宝石
              </span>
              <span
                className="tag"
                style={{
                  fontSize: 10.8,
                  fontFamily: 'var(--font-mono)',
                  background: 'rgba(45, 212, 138, 0.12)',
                  border: '1px solid rgba(45, 212, 138, 0.34)',
                  color: '#2DD48A',
                }}
              >
                当前持有 {gemSummary.totalCount} 颗 · 累计获取 {gemSummary.totalEarned} 颗
              </span>
              <span
                id="parent-gem-redeemed-pill"
                className="tag"
                style={{
                  fontSize: 10.8,
                  fontFamily: 'var(--font-mono)',
                  background: 'rgba(226, 184, 107, 0.12)',
                  border: '1px solid rgba(226, 184, 107, 0.34)',
                  color: '#F0CF8E',
                }}
              >
                已兑换顶级装备 {gemSummary.totalRedeemedCount} 次
              </span>
            </div>
            <span style={{ fontSize: 11.2, color: '#9AA6B8' }}>
              常规 5 枚仅非单词项目掉落 · 7 枚绝密棱晶需收复战区六幕总攻解密
            </span>
          </div>

          {/* 5 Base Non-Vocab Gems */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(152px, 1fr))',
              gap: 8,
            }}
          >
            {BASE_GEM_ORDER.map((gemId) => {
              const spec = GEM_SPECS[gemId];
              const count = gemSummary.balances[gemId] || 0;
              return (
                <div
                  key={`parent-gem-${gemId}`}
                  className="panel-inset"
                  style={{
                    padding: '9px 10px',
                    background: '#0C1018',
                    border: `1px solid ${count > 0 ? `${spec.accentHex}55` : 'rgba(255, 255, 255, 0.07)'}`,
                    borderRadius: 10,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 9,
                  }}
                >
                  <img
                    src={spec.image}
                    alt={spec.name}
                    loading="lazy"
                    width={34}
                    height={34}
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 8,
                      objectFit: 'cover',
                      flexShrink: 0,
                      border: `1px solid ${spec.accentHex}44`,
                      background: '#080B10',
                    }}
                  />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        color: '#F4F6FA',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {spec.name}
                    </div>
                    <div style={{ fontSize: 10.5, color: '#9AA6B8' }}>{spec.sourceLabel}</div>
                  </div>
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 16,
                      fontWeight: 800,
                      fontVariantNumeric: 'tabular-nums',
                      color: count > 0 ? spec.accentHex : '#647287',
                      flexShrink: 0,
                    }}
                  >
                    {count}
                  </span>
                </div>
              );
            })}
          </div>

          {/* 7 Hidden Secret Total-Assault Gems */}
          <div
            id="parent-secret-gem-grid"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(156px, 1fr))',
              gap: 8,
            }}
          >
            {SECRET_GEM_ORDER.map((gemId) => {
              const spec = GEM_SPECS[gemId];
              const unlocked = gemSummary.unlockedSecretGemIds.includes(gemId);
              const count = gemSummary.balances[gemId] || 0;
              return (
                <div
                  key={`parent-secret-gem-${gemId}`}
                  className="panel-inset"
                  style={{
                    padding: '8px 10px',
                    background: unlocked ? '#0C1018' : '#090D14',
                    border: unlocked
                      ? `1px solid ${spec.accentHex}55`
                      : '1px dashed rgba(148, 163, 184, 0.22)',
                    borderRadius: 10,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    opacity: unlocked ? 1 : 0.78,
                  }}
                >
                  {unlocked ? (
                    <img
                      src={spec.image}
                      alt={spec.name}
                      loading="lazy"
                      width={30}
                      height={30}
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 7,
                        objectFit: 'cover',
                        flexShrink: 0,
                        border: `1px solid ${spec.accentHex}55`,
                        background: '#080B10',
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 7,
                        flexShrink: 0,
                        background: '#111827',
                        border: '1px dashed rgba(148, 163, 184, 0.32)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontFamily: 'var(--font-mono)',
                        fontSize: 10,
                        fontWeight: 800,
                        color: '#647287',
                      }}
                    >
                      ?
                    </div>
                  )}
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        fontSize: 11.5,
                        fontWeight: 700,
                        color: unlocked ? '#F4F6FA' : '#94A3B8',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {unlocked ? spec.name : '密档封存'}
                    </div>
                    <div style={{ fontSize: 10, color: '#647287', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {unlocked
                        ? `${spec.rarityLabel} · 已解密`
                        : `${spec.rarityLabel} · 需通关 ${spec.requiredUnitClears} 个单元总攻`}
                    </div>
                  </div>
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: unlocked ? 14 : 10.5,
                      fontWeight: 800,
                      color: unlocked ? spec.accentHex : '#647287',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                      padding: unlocked ? undefined : '2px 6px',
                      borderRadius: unlocked ? undefined : 5,
                      background: unlocked ? undefined : 'rgba(148, 163, 184, 0.1)',
                      border: unlocked ? undefined : '1px solid rgba(148, 163, 184, 0.22)',
                    }}
                  >
                    {unlocked ? count : '未解密'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Flagship v24: Anti-Cheat Integrity Radar & 5-Subject 90+ Certification Overview */}
      <section
        id="parent-anticheat-audit-card"
        className="panel"
        style={{
          background: '#10151E',
          border: '1px solid rgba(56, 189, 248, 0.22)',
          padding: '20px 22px',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            {masteryCertRecord.integrityScore >= 80 ? (
              <ShieldCheck size={19} style={{ color: '#2DD48A', flexShrink: 0 }} />
            ) : (
              <ShieldAlert size={19} style={{ color: '#FB7185', flexShrink: 0 }} />
            )}
            <div>
              <h2 style={{ fontSize: 16.5, margin: 0, color: '#F4F6FA', letterSpacing: '-0.01em' }}>
                防作弊诚信雷达 &amp; 五科 90+ 认证总览
              </h2>
              <div style={{ fontSize: 12, color: '#94A3B8', marginTop: 2 }}>
                同步监测粘贴/批量注入拦截、秒选盲猜、AI 疑似特征与作者自证 2 问记录
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span
              className="tag"
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 12,
                fontWeight: 800,
                color:
                  masteryCertRecord.integrityScore >= 85
                    ? '#34D399'
                    : masteryCertRecord.integrityScore >= 65
                      ? '#FCD34D'
                      : '#FDA4AF',
                background:
                  masteryCertRecord.integrityScore >= 85
                    ? 'rgba(16, 185, 129, 0.14)'
                    : masteryCertRecord.integrityScore >= 65
                      ? 'rgba(245, 158, 11, 0.14)'
                      : 'rgba(244, 63, 94, 0.14)',
                border:
                  masteryCertRecord.integrityScore >= 85
                    ? '1px solid rgba(16, 185, 129, 0.36)'
                    : masteryCertRecord.integrityScore >= 65
                      ? '1px solid rgba(245, 158, 11, 0.36)'
                      : '1px solid rgba(244, 63, 94, 0.36)',
              }}
            >
              综合诚信度 {masteryCertRecord.integrityScore}/100
            </span>
            <span
              className="tag"
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 11,
                color: '#CBD5E1',
                background: 'rgba(148, 163, 184, 0.1)',
                border: '1px solid rgba(148, 163, 184, 0.22)',
              }}
            >
              战区资产：地图 {masteryCertRecord.unlockedMapIds.length} · 天气{' '}
              {masteryCertRecord.unlockedWeatherIds.length} · 载具{' '}
              {masteryCertRecord.unlockedVehicleIds.length}
            </span>
          </div>
        </div>

        {/* Anti-Cheat Telemetry Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
            gap: 10,
          }}
        >
          <div
            style={{
              padding: '11px 13px',
              borderRadius: 10,
              background: '#0B1019',
              border: '1px solid rgba(255, 255, 255, 0.07)',
            }}
          >
            <div style={{ fontSize: 11.5, color: '#94A3B8' }}>粘贴 / 拖拽拦截</div>
            <div
              style={{
                fontSize: 20,
                fontWeight: 800,
                fontFamily: 'var(--font-mono)',
                color: masteryCertRecord.pasteBlockedTotal > 0 ? '#FDA4AF' : '#34D399',
                marginTop: 4,
              }}
            >
              {masteryCertRecord.pasteBlockedTotal} 次
            </div>
          </div>

          <div
            style={{
              padding: '11px 13px',
              borderRadius: 10,
              background: '#0B1019',
              border: '1px solid rgba(255, 255, 255, 0.07)',
            }}
          >
            <div style={{ fontSize: 11.5, color: '#94A3B8' }}>秒选盲猜 / 异常脉冲</div>
            <div
              style={{
                fontSize: 20,
                fontWeight: 800,
                fontFamily: 'var(--font-mono)',
                color: masteryCertRecord.fastGuessFlagTotal > 0 ? '#FCD34D' : '#34D399',
                marginTop: 4,
              }}
            >
              {masteryCertRecord.fastGuessFlagTotal} 次
            </div>
          </div>

          <div
            style={{
              padding: '11px 13px',
              borderRadius: 10,
              background: '#0B1019',
              border: '1px solid rgba(255, 255, 255, 0.07)',
            }}
          >
            <div style={{ fontSize: 11.5, color: '#94A3B8' }}>AI 代写疑似标记</div>
            <div
              style={{
                fontSize: 20,
                fontWeight: 800,
                fontFamily: 'var(--font-mono)',
                color: masteryCertRecord.aiSuspectFlagTotal > 0 ? '#FDA4AF' : '#34D399',
                marginTop: 4,
              }}
            >
              {masteryCertRecord.aiSuspectFlagTotal} 次
            </div>
          </div>

          <div
            style={{
              padding: '11px 13px',
              borderRadius: 10,
              background: '#0B1019',
              border: '1px solid rgba(255, 255, 255, 0.07)',
            }}
          >
            <div style={{ fontSize: 11.5, color: '#94A3B8' }}>写作作者自证 2 问</div>
            <div
              style={{
                fontSize: 18,
                fontWeight: 800,
                fontFamily: 'var(--font-mono)',
                color: '#E2E8F0',
                marginTop: 4,
              }}
            >
              <span style={{ color: '#34D399' }}>{masteryCertRecord.authorDefensePassed} 通过</span>
              <span style={{ color: '#64748B', margin: '0 6px' }}>/</span>
              <span
                style={{
                  color: masteryCertRecord.authorDefenseFailed > 0 ? '#FDA4AF' : '#94A3B8',
                }}
              >
                {masteryCertRecord.authorDefenseFailed} 拦截
              </span>
            </div>
          </div>
        </div>

        {/* Five-Subject (7-Pillar) 90+ Certification Progress Grid */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: 12.5, fontWeight: 700, color: '#CBD5E1' }}>
            五科 90+ 真实力认证进度（英语听读写 + 数理语史）
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(158px, 1fr))',
              gap: 9,
            }}
          >
            {[
              {
                key: 'reading',
                label: '英语 · 阅读',
                count: masteryCertRecord.reading90Count,
                best: masteryCertRecord.bestReadingScore,
                accent: '#F59E0B',
              },
              {
                key: 'listening',
                label: '英语 · 听力',
                count: masteryCertRecord.listening90Count,
                best: masteryCertRecord.bestListeningScore,
                accent: '#38BDF8',
              },
              {
                key: 'writing',
                label: '英语 · 写作',
                count: masteryCertRecord.writing90Count,
                best: masteryCertRecord.bestWritingScore,
                accent: '#FB7185',
              },
              {
                key: 'math',
                label: '数学',
                count: masteryCertRecord.math90Count,
                best: masteryCertRecord.bestMathScore,
                accent: '#10B981',
              },
              {
                key: 'physics',
                label: '物理',
                count: masteryCertRecord.physics90Count,
                best: masteryCertRecord.bestPhysicsScore,
                accent: '#A855F7',
              },
              {
                key: 'chinese',
                label: '语文',
                count: masteryCertRecord.chinese90Count,
                best: masteryCertRecord.bestChineseScore,
                accent: '#F472B6',
              },
              {
                key: 'history',
                label: '历史',
                count: masteryCertRecord.history90Count,
                best: masteryCertRecord.bestHistoryScore,
                accent: '#EAB308',
              },
            ].map((pillar) => {
              const certified = pillar.count > 0;
              return (
                <div
                  key={`cert-pillar-${pillar.key}`}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: '#0B1019',
                    border: certified
                      ? `1px solid ${pillar.accent}55`
                      : '1px solid rgba(148, 163, 184, 0.14)',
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
                    }}
                  >
                    <span style={{ fontSize: 12.5, fontWeight: 700, color: '#F1F5F9' }}>
                      {pillar.label}
                    </span>
                    <span
                      style={{
                        fontSize: 10.5,
                        fontWeight: 800,
                        fontFamily: 'var(--font-mono)',
                        padding: '1px 6px',
                        borderRadius: 999,
                        color: certified ? '#6EE7B7' : '#94A3B8',
                        background: certified
                          ? 'rgba(16, 185, 129, 0.14)'
                          : 'rgba(148, 163, 184, 0.1)',
                      }}
                    >
                      {certified ? `已认证 ×${pillar.count}` : '待点亮'}
                    </span>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'baseline',
                      justifyContent: 'space-between',
                      fontSize: 11.5,
                      color: '#94A3B8',
                      fontFamily: 'var(--font-mono)',
                    }}
                  >
                    <span>最高分</span>
                    <strong style={{ color: pillar.best >= 90 ? pillar.accent : '#CBD5E1', fontSize: 14 }}>
                      {pillar.best > 0 ? `${pillar.best} 分` : '--'}
                    </strong>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent Anti-Cheat Audit Log */}
        {masteryCertRecord.recentEvents.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#FDA4AF' }}>
              近期防作弊拦截与复核记录（最近 {Math.min(5, masteryCertRecord.recentEvents.length)} 条）
            </div>
            {masteryCertRecord.recentEvents.slice(0, 5).map((ev, idx) => (
              <div
                key={`audit-ev-${ev.at}-${idx}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                  padding: '8px 11px',
                  borderRadius: 8,
                  background: 'rgba(244, 63, 94, 0.08)',
                  border: '1px solid rgba(244, 63, 94, 0.24)',
                  fontSize: 12,
                  color: '#FECDD3',
                }}
              >
                <span>
                  <strong style={{ textTransform: 'uppercase', marginRight: 6 }}>
                    [{ev.category}]
                  </strong>
                  {ev.reason}
                </span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: '#94A3B8' }}>
                  {new Date(ev.at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div
            style={{
              padding: '9px 12px',
              borderRadius: 9,
              background: 'rgba(16, 185, 129, 0.08)',
              border: '1px solid rgba(16, 185, 129, 0.22)',
              color: '#A7F3D0',
              fontSize: 12.2,
              display: 'flex',
              alignItems: 'center',
              gap: 7,
            }}
          >
            <CheckCircle2 size={14} style={{ flexShrink: 0 }} />
            <span>当前账号近期零作弊拦截记录，键盘节奏、答题耗时与自证状态均处于健康区间。</span>
          </div>
        )}
      </section>

      {/* Flagship v23: Executive X-Ray Anti-Memorization & True-Mastery Deep Audit Card */}
      <section
        id="parent-true-mastery-audit-card"
        className="panel"
        style={{
          background: '#10151E',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          padding: '20px 22px',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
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
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <IconShield size={17} color="#2DD48A" />
              <h3 style={{ fontSize: 16.5, color: '#F4F6FA' }}>
                防背答案 · 真懂核验深度体检报告
              </h3>
              <span
                className="tag"
                style={{
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  background: 'rgba(45, 212, 138, 0.14)',
                  border: '1px solid rgba(45, 212, 138, 0.36)',
                  color: '#2DD48A',
                }}
              >
                真懂认证率 {deepMasteryAudit.trueMasteryPct}%（共核验 {deepMasteryAudit.totalTracked} 项）
              </span>
              {deepMasteryAudit.fastGuessFlags > 0 && (
                <span
                  className="tag"
                  style={{
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    background: 'rgba(245, 158, 11, 0.14)',
                    border: '1px solid rgba(245, 158, 11, 0.38)',
                    color: '#FDE68A',
                  }}
                >
                  闪电秒选预警 {deepMasteryAudit.fastGuessFlags} 次
                </span>
              )}
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: '#9AA6B8' }}>
              通过作答耗时监测（防 &lt;1.5s 蒙选）、1 键「为什么选它」原理速证与同源换壳变式复测，透视孩子究竟是“真学会规则”还是“死记选项位置”。
            </p>
          </div>
        </div>

        {/* 3-Gate Stacked Mastery Bar (Lv.3 True Mastered vs Lv.2 Transfer vs Lv.1 Surface) */}
        {(() => {
          const denom = Math.max(
            1,
            deepMasteryAudit.lv3TrueMasteredCount +
              deepMasteryAudit.lv2TransferCount +
              deepMasteryAudit.lv1SurfaceCount
          );
          const pctLv3 = Math.round((deepMasteryAudit.lv3TrueMasteredCount / denom) * 100);
          const pctLv2 = Math.round((deepMasteryAudit.lv2TransferCount / denom) * 100);
          const pctLv1 = Math.max(0, 100 - pctLv3 - pctLv2);
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              <div
                style={{
                  height: 9,
                  borderRadius: 999,
                  background: '#080B10',
                  border: '1px solid rgba(255, 255, 255, 0.06)',
                  overflow: 'hidden',
                  display: 'flex',
                }}
              >
                {deepMasteryAudit.lv3TrueMasteredCount > 0 && (
                  <div style={{ width: `${pctLv3}%`, background: '#2DD48A', height: '100%' }} />
                )}
                {deepMasteryAudit.lv2TransferCount > 0 && (
                  <div style={{ width: `${pctLv2}%`, background: '#38BDF8', height: '100%' }} />
                )}
                {deepMasteryAudit.lv1SurfaceCount > 0 && (
                  <div style={{ width: `${pctLv1}%`, background: '#F59E0B', height: '100%' }} />
                )}
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
                  gap: 10,
                }}
              >
                <div
                  id="parent-audit-lv3-count"
                  className="panel-inset"
                  style={{
                    padding: '11px 14px',
                    background: '#0C1018',
                    border: '1px solid rgba(45, 212, 138, 0.3)',
                    borderRadius: 10,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#9AA6B8' }}>
                    <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#2DD48A' }} />
                    <span>真懂认证 Lv.3</span>
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 25, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: '#2DD48A', lineHeight: 1.15 }}>
                    {deepMasteryAudit.lv3TrueMasteredCount}
                    <span style={{ fontSize: 12, color: '#647287', fontWeight: 500 }}> 项</span>
                  </div>
                  <span style={{ fontSize: 11, color: '#647287' }}>跨题型 + 原理/换壳实证全通</span>
                </div>

                <div
                  id="parent-audit-lv2-count"
                  className="panel-inset"
                  style={{
                    padding: '11px 14px',
                    background: '#0C1018',
                    border: '1px solid rgba(56, 189, 248, 0.24)',
                    borderRadius: 10,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#9AA6B8' }}>
                    <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#38BDF8' }} />
                    <span>换壳迁移 Lv.2</span>
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 25, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: '#7DD3FC', lineHeight: 1.15 }}>
                    {deepMasteryAudit.lv2TransferCount}
                    <span style={{ fontSize: 12, color: '#647287', fontWeight: 500 }}> 项</span>
                  </div>
                  <span style={{ fontSize: 11, color: '#647287' }}>已过跨模态或换壳变式复验</span>
                </div>

                <div
                  id="parent-audit-lv1-count"
                  className="panel-inset"
                  style={{
                    padding: '11px 14px',
                    background: '#0C1018',
                    border: '1px solid rgba(245, 158, 11, 0.26)',
                    borderRadius: 10,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#9AA6B8' }}>
                    <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#F59E0B' }} />
                    <span>仅浅层记答案 Lv.1</span>
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 25, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: '#FDE68A', lineHeight: 1.15 }}>
                    {deepMasteryAudit.lv1SurfaceCount}
                    <span style={{ fontSize: 12, color: '#647287', fontWeight: 500 }}> 项</span>
                  </div>
                  <span style={{ fontSize: 11, color: '#647287' }}>单次选对，待原理与换壳二次验证</span>
                </div>
              </div>
            </div>
          );
        })()}

        {/* 3-Column X-Ray Verification Metrics */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))',
            gap: 10,
          }}
        >
          <div
            className="panel-inset"
            style={{
              padding: '11px 14px',
              background: '#0C1018',
              border: '1px solid rgba(255, 255, 255, 0.07)',
              borderRadius: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            <span style={{ fontSize: 12, color: '#9AA6B8' }}>原理速证正确率（为什么选它）</span>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 22, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: '#F4F6FA' }}>
              {deepMasteryAudit.reasoningAccuracyPct}%
              <span style={{ fontSize: 12, color: '#647287', fontWeight: 500 }}>
                {' '}· {deepMasteryAudit.reasoningPasses}/{deepMasteryAudit.reasoningTotal}
              </span>
            </div>
          </div>

          <div
            className="panel-inset"
            style={{
              padding: '11px 14px',
              background: '#0C1018',
              border: '1px solid rgba(255, 255, 255, 0.07)',
              borderRadius: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            <span style={{ fontSize: 12, color: '#9AA6B8' }}>换壳迁移通过率（新语境新词干）</span>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 22, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: '#7DD3FC' }}>
              {deepMasteryAudit.isomorphicTransferPct}%
              <span style={{ fontSize: 12, color: '#647287', fontWeight: 500 }}>
                {' '}· {deepMasteryAudit.isomorphicPasses}/{deepMasteryAudit.isomorphicTotal}
              </span>
            </div>
          </div>

          <div
            className="panel-inset"
            style={{
              padding: '11px 14px',
              background: '#0C1018',
              border:
                deepMasteryAudit.fastGuessFlags > 0
                  ? '1px solid rgba(245, 158, 11, 0.34)'
                  : '1px solid rgba(255, 255, 255, 0.07)',
              borderRadius: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            <span style={{ fontSize: 12, color: '#9AA6B8' }}>闪电秒选防蒙预警（&lt;1.5s）</span>
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 22,
                fontWeight: 700,
                fontVariantNumeric: 'tabular-nums',
                color: deepMasteryAudit.fastGuessFlags > 0 ? '#FDE68A' : '#2DD48A',
              }}
            >
              {deepMasteryAudit.fastGuessFlags}
              <span style={{ fontSize: 12, color: '#647287', fontWeight: 500 }}> 次</span>
            </div>
          </div>
        </div>

        {/* Flagged Fragile / Fake-Mastery Concepts List */}
        <div
          id="parent-fragile-concepts-list"
          style={{
            padding: '12px 14px',
            borderRadius: 10,
            background: '#0C1018',
            border:
              deepMasteryAudit.fragileConcepts.length > 0
                ? '1px solid rgba(251, 113, 133, 0.32)'
                : '1px solid rgba(45, 212, 138, 0.25)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
            <strong
              style={{
                fontSize: 12.6,
                color: deepMasteryAudit.fragileConcepts.length > 0 ? '#FDA4AF' : '#2DD48A',
              }}
            >
              {deepMasteryAudit.fragileConcepts.length > 0
                ? `表面选对但换壳/原理未过 · 假掌握预警清单（${deepMasteryAudit.fragileConcepts.length} 项）`
                : '假掌握风险清零：目前未发现“蒙对选项但原理不通”的脆弱知识点'}
            </strong>
            <span style={{ fontSize: 11, color: '#647287' }}>
              系统已自动安排同源换壳新题复测
            </span>
          </div>
          {deepMasteryAudit.fragileConcepts.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {deepMasteryAudit.fragileConcepts.slice(0, 6).map((fc) => (
                <div
                  key={fc.key}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 6,
                    padding: '7px 10px',
                    borderRadius: 8,
                    background: '#111827',
                    border: '1px solid rgba(251, 113, 133, 0.2)',
                    fontSize: 12,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong style={{ color: '#F4F6FA' }}>{fc.label}</strong>
                    <span style={{ color: '#FDA4AF' }}>{fc.reason}</span>
                  </div>
                  <span
                    className="tag"
                    style={{
                      fontSize: 10.5,
                      fontFamily: 'var(--font-mono)',
                      background: 'rgba(245, 158, 11, 0.14)',
                      color: '#FDE68A',
                    }}
                  >
                    当前 Lv.{fc.level}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Flagship v21: Five-Dimension Anti-Bias Learning Balance Radar & Tonight Double-Charge Priority Command */}
      <section
        id="parent-balance-radar-card"
        className="panel"
        style={{
          background: '#10151E',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          padding: '20px 22px',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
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
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <IconCrosshair size={17} color="#E2B86B" />
              <h3 style={{ fontSize: 16.5, color: '#F4F6FA' }}>
                五维学习均衡防偏科雷达 &amp; 今晚双倍配件指令
              </h3>
              <span
                className="tag"
                style={{
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  background:
                    synergyStatus.synergyMultiplier >= 2
                      ? 'rgba(45, 212, 138, 0.14)'
                      : synergyStatus.synergyMultiplier >= 1.5
                        ? 'rgba(226, 184, 107, 0.14)'
                        : 'rgba(148, 163, 184, 0.12)',
                  border:
                    synergyStatus.synergyMultiplier >= 2
                      ? '1px solid rgba(45, 212, 138, 0.38)'
                      : synergyStatus.synergyMultiplier >= 1.5
                        ? '1px solid rgba(226, 184, 107, 0.36)'
                        : '1px solid rgba(148, 163, 184, 0.28)',
                  color:
                    synergyStatus.synergyMultiplier >= 2
                      ? '#2DD48A'
                      : synergyStatus.synergyMultiplier >= 1.5
                        ? '#F0CF8E'
                        : '#CBD5E1',
                }}
              >
                今日全维协同 {synergyStatus.synergyMultiplier.toFixed(1)}×（已激活 {synergyStatus.activeDimensions.length}/5 维）
              </span>
              {fiveDimBalance.vocabOverReliance && (
                <span
                  id="parent-vocab-overreliance-badge"
                  className="tag"
                  style={{
                    fontSize: 11,
                    background: 'rgba(251, 113, 133, 0.14)',
                    border: '1px solid rgba(251, 113, 133, 0.44)',
                    color: '#FDA4AF',
                    fontWeight: 700,
                  }}
                >
                  偏科预警：词汇占比 ≥ 55%
                </span>
              )}
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: '#9AA6B8' }}>
              实时监测词汇、语法、听力、完阅、写作五维学习占比，防止孩子只刷单词不练语法/听力/写作；下方可一键下发「今晚双倍充能配件」，孩子在大厅点亮该配件将获得 2× 充能增速！
            </p>
          </div>
        </div>

        {/* 5 Horizontal Balance Percentage Bars */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
          {fiveDimBalance.shares.map((row) => {
            const isVocabWarn = row.id === 'vocab' && fiveDimBalance.vocabOverReliance;
            const fillCol = isVocabWarn
              ? '#FB7185'
              : row.id === 'vocab'
                ? '#94A3B8'
                : row.id === 'grammar'
                  ? '#E2B86B'
                  : row.id === 'listening'
                    ? '#38BDF8'
                    : row.id === 'reading'
                      ? '#2DD48A'
                      : '#C084FC';
            return (
              <div
                key={row.id}
                className="balance-bar-row"
                style={{
                  display: 'grid',
                  gridTemplateColumns: '64px minmax(0, 1fr) 98px',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <span style={{ fontSize: 12.5, fontWeight: 700, color: '#E2E8F0' }}>{row.label}</span>
                <div
                  style={{
                    height: 8,
                    borderRadius: 999,
                    background: '#080B10',
                    border: '1px solid rgba(255, 255, 255, 0.06)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${Math.max(row.count > 0 ? 4 : 0, row.pct)}%`,
                      height: '100%',
                      borderRadius: 999,
                      background: fillCol,
                      transition: 'width 0.3s ease',
                    }}
                  />
                </div>
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 12,
                    fontVariantNumeric: 'tabular-nums',
                    color: isVocabWarn ? '#FDA4AF' : '#CBD5E1',
                    textAlign: 'right',
                  }}
                >
                  {row.pct}% · {row.count}次
                </span>
              </div>
            );
          })}
        </div>

        {/* 4 One-Click Tonight Double-Charge Priority Slot Toggles */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
            <span style={{ fontSize: 12.5, fontWeight: 700, color: '#E2E8F0' }}>
              一键指定「今晚双倍充能配件」（点击切换开启/取消）
            </span>
            <span style={{ fontSize: 11.5, color: '#9AA6B8' }}>
              系统推荐优先补强：{LOADOUT_SLOT_META[fiveDimBalance.recommendedSlot].name}
            </span>
          </div>

          <div
            className="parent-priority-grid"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
              gap: 10,
            }}
          >
            {LOADOUT_SLOT_ORDER.map((slotId) => {
              const meta = LOADOUT_SLOT_META[slotId];
              const slotState = loadoutData.slots[slotId];
              const isPinned = synergyStatus.prioritySlot === slotId;
              const isRecommended = fiveDimBalance.recommendedSlot === slotId;
              const shortTitle =
                slotId === 'barrel_grammar'
                  ? '语法枪管'
                  : slotId === 'radar_listening'
                    ? '听力雷达'
                    : slotId === 'optic_reading'
                      ? '完阅瞄具'
                      : '写作核心';
              return (
                <button
                  key={slotId}
                  id={`btn-parent-priority-${slotId}`}
                  type="button"
                  onClick={() => handleTogglePrioritySlot(slotId)}
                  style={{
                    padding: '12px 13px',
                    borderRadius: 10,
                    background: isPinned ? 'rgba(226, 184, 107, 0.14)' : '#0C1018',
                    border: isPinned
                      ? '1.5px solid #E2B86B'
                      : '1px solid rgba(255, 255, 255, 0.08)',
                    textAlign: 'left',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 5,
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                    <strong style={{ fontSize: 13.5, color: isPinned ? '#F0CF8E' : '#F4F6FA' }}>
                      {shortTitle}
                    </strong>
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 11,
                        fontWeight: 700,
                        color: isPinned ? '#E2B86B' : '#94A3B8',
                      }}
                    >
                      Lv.{slotState.level}
                    </span>
                  </div>
                  <div style={{ fontSize: 11.5, color: '#9AA6B8' }}>{meta.skillLabel}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    {isPinned ? (
                      <span
                        className="tag"
                        style={{
                          fontSize: 10.5,
                          background: 'rgba(226, 184, 107, 0.2)',
                          border: '1px solid rgba(226, 184, 107, 0.5)',
                          color: '#F0CF8E',
                          fontWeight: 700,
                        }}
                      >
                        2× 今晚双倍已下发
                      </span>
                    ) : (
                      <span style={{ fontSize: 11, color: '#647287' }}>点击设为今晚双倍</span>
                    )}
                    {isRecommended && !isPinned && (
                      <span
                        className="tag"
                        style={{
                          fontSize: 10,
                          background: 'rgba(56, 189, 248, 0.14)',
                          border: '1px solid rgba(56, 189, 248, 0.36)',
                          color: '#7DD3FC',
                        }}
                      >
                        系统推荐
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {priorityToast && (
            <div style={{ fontSize: 12.2, color: '#2DD48A', fontWeight: 600 }}>{priorityToast}</div>
          )}
        </div>
      </section>

      {/* Flagship v21: Account Passcode Security & Full Disaster-Recovery Archive Vault */}
      <section
        id="parent-account-backup-card"
        className="panel"
        style={{
          background: '#10151E',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          padding: '20px 22px',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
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
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <IconShield size={17} color="#2DD48A" />
              <h3 style={{ fontSize: 16.5, color: '#F4F6FA' }}>
                账号安全密码与全量存档容灾备份
              </h3>
              <span
                className="tag"
                style={{
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  background: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  color: '#E2E8F0',
                }}
              >
                当前账号：{resolvedAccountId}
              </span>
              <span
                id="parent-cloud-sync-status"
                className="tag"
                style={{
                  fontSize: 11,
                  background: getCloudApiBase()
                    ? 'rgba(45, 212, 138, 0.14)'
                    : 'rgba(148, 163, 184, 0.14)',
                  border: getCloudApiBase()
                    ? '1px solid rgba(45, 212, 138, 0.36)'
                    : '1px solid rgba(148, 163, 184, 0.32)',
                  color: getCloudApiBase() ? '#6EE7B7' : '#CBD5E1',
                }}
              >
                {getCloudApiBase()
                  ? cloudSession?.lastSyncedAt
                    ? `阿里云已同步 · ${formatSyncTimeLabel(cloudSession.lastSyncedAt)}`
                    : '阿里云已绑定'
                  : '纯本地模式'}
              </span>
              <span
                id="parent-vault-passcode-status"
                className="tag"
                style={{
                  fontSize: 11,
                  background: accountHasPasscode
                    ? 'rgba(45, 212, 138, 0.14)'
                    : 'rgba(245, 158, 11, 0.14)',
                  border: accountHasPasscode
                    ? '1px solid rgba(45, 212, 138, 0.36)'
                    : '1px solid rgba(245, 158, 11, 0.38)',
                  color: accountHasPasscode ? '#2DD48A' : '#FDE68A',
                }}
              >
                {accountHasPasscode ? '已启用 SHA-256 加密密码' : '旧号未设密（建议补充安全密码）'}
              </span>
              <span
                className="tag"
                style={{
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  background: 'rgba(56, 189, 248, 0.12)',
                  border: '1px solid rgba(56, 189, 248, 0.32)',
                  color: '#7DD3FC',
                }}
              >
                IndexedDB 容灾双写 · {vaultKeyCount} 项记录
              </span>
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: '#9AA6B8' }}>
              全量打包词库、20 阶语法、100 分单元卷、听力热力图、王牌句型本、装备与星穹手账，支持 JSON 文件下载与跨设备同步码（APEX-SYNC-v1）一键迁移，防浏览器清缓存丢进度。
            </p>
          </div>
        </div>

        {/* Aliyun ECS Cloud Sync Configuration & Manual Sync Strip */}
        <div
          id="parent-cloud-ecs-panel"
          style={{
            padding: '12px 14px',
            borderRadius: 10,
            background: 'rgba(15, 23, 36, 0.72)',
            border: '1px solid rgba(45, 212, 138, 0.24)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <strong style={{ fontSize: 13, color: '#E2E8F0' }}>
              阿里云 ECS 云端自动同步（跨设备实时存档 + 断网本地兜底）
            </strong>
            {cloudSession?.lastRevision ? (
              <span style={{ fontSize: 11.5, fontFamily: 'var(--font-mono)', color: '#6EE7B7' }}>
                云端版本 #{cloudSession.lastRevision}
              </span>
            ) : null}
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              id="input-parent-cloud-api"
              type="url"
              className="tactical-input"
              style={{ flex: '1 1 240px', minWidth: 200 }}
              placeholder="填入阿里云 ECS 域名，例如 https://api.yourdomain.com"
              value={cloudApiInput}
              onChange={(e) => {
                setCloudApiInput(e.target.value);
                setCloudErr('');
                setCloudMsg('');
              }}
            />
            <button
              id="btn-parent-cloud-save"
              type="button"
              className="btn btn-primary btn-sm"
              disabled={cloudBusy}
              onClick={handleTestAndSaveCloudApi}
            >
              {cloudBusy ? '检测中...' : '测试并绑定'}
            </button>
            <button
              id="btn-parent-cloud-push"
              type="button"
              className="btn btn-outline-gold btn-sm"
              disabled={cloudBusy || !getCloudApiBase()}
              onClick={handleManualCloudPush}
            >
              立即上传云端
            </button>
            <button
              id="btn-parent-cloud-pull"
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={cloudBusy || !getCloudApiBase()}
              onClick={handleManualCloudPull}
            >
              从云端拉取
            </button>
          </div>

          {cloudErr && (
            <div style={{ fontSize: 12, color: 'var(--accent-crimson)', fontWeight: 600 }}>
              {cloudErr}
            </div>
          )}
          {cloudMsg && (
            <div style={{ fontSize: 12, color: '#2DD48A', fontWeight: 600 }}>
              {cloudMsg}
            </div>
          )}
        </div>

        {/* 1-Click Export / Copy Sync Code / Mirror Action Row */}
        <div
          className="vault-action-row"
          style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}
        >
          <button
            id="btn-export-backup-json"
            type="button"
            className="btn btn-primary btn-sm"
            style={{ minHeight: 40, padding: '6px 16px' }}
            onClick={handleExportVaultJson}
          >
            一键导出全量存档 (.json)
          </button>
          <button
            id="btn-copy-sync-code"
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ minHeight: 40, padding: '6px 16px' }}
            onClick={() => void handleCopySyncCode()}
          >
            复制跨设备同步码 (APEX-SYNC-v1)
          </button>
          <button
            id="btn-mirror-indexeddb"
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ minHeight: 40, padding: '6px 14px' }}
            onClick={() => void handleManualMirrorVault()}
          >
            立即写入 IndexedDB 保险箱
          </button>
        </div>

        {syncCodePreview && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span style={{ fontSize: 11.5, color: '#9AA6B8' }}>
              跨设备同步码（可发送给微信/备忘录，在新设备登录页一键粘贴恢复）：
            </span>
            <textarea
              readOnly
              value={syncCodePreview}
              rows={2}
              onFocus={(e) => e.currentTarget.select()}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '8px 10px',
                borderRadius: 8,
                background: '#080B10',
                border: '1px solid rgba(226, 184, 107, 0.34)',
                color: '#F0CF8E',
                fontFamily: 'var(--font-mono)',
                fontSize: 11.5,
                resize: 'none',
              }}
            />
          </div>
        )}

        {/* Two-Column Vault Sub-Grid: Import Restore + Set/Update Passcode */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))',
            gap: 12,
          }}
        >
          {/* Left: Import JSON or Sync Code Restore */}
          <div
            className="panel-inset"
            style={{
              padding: '13px 14px',
              background: '#0C1018',
              border: '1px solid rgba(255, 255, 255, 0.07)',
              borderRadius: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <strong style={{ fontSize: 13, color: '#F4F6FA' }}>
              从同步码或 JSON 文件恢复全量存档
            </strong>
            <textarea
              id="vault-import-textarea"
              value={vaultImportText}
              onChange={(e) => setVaultImportText(e.target.value)}
              rows={2}
              placeholder="粘贴 APEX-SYNC-v1:... 同步码或完整备份 JSON"
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '8px 10px',
                borderRadius: 8,
                background: '#080B10',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                color: '#E2E8F0',
                fontFamily: 'var(--font-mono)',
                fontSize: 12,
                resize: 'vertical',
              }}
            />
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <button
                id="btn-import-backup"
                type="button"
                className="btn btn-primary btn-sm"
                style={{ minHeight: 38, padding: '5px 14px' }}
                onClick={() => void handleImportVaultRestore()}
              >
                校验并恢复存档
              </button>
              <label
                htmlFor="vault-import-file-input"
                className="btn btn-secondary btn-sm"
                style={{
                  minHeight: 38,
                  padding: '5px 12px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  cursor: 'pointer',
                }}
              >
                选择 .json 文件
              </label>
              <input
                id="vault-import-file-input"
                type="file"
                accept=".json,application/json,text/plain"
                style={{ display: 'none' }}
                onChange={(e) => handleUploadVaultFile(e.target.files?.[0] ?? null)}
              />
              {vaultRestoreAccount && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ minHeight: 38, padding: '5px 12px', color: '#2DD48A' }}
                  onClick={() => window.location.reload()}
                >
                  立即刷新生效
                </button>
              )}
            </div>
          </div>

          {/* Right: Set or Update Account Passcode */}
          <div
            className="panel-inset"
            style={{
              padding: '13px 14px',
              background: '#0C1018',
              border: '1px solid rgba(255, 255, 255, 0.07)',
              borderRadius: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <strong style={{ fontSize: 13, color: '#F4F6FA' }}>
              {accountHasPasscode ? '修改当前账号登录安全密码' : '为当前账号设置登录安全密码'}
            </strong>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
              <input
                id="vault-new-passcode"
                type="password"
                value={newPasscode}
                onChange={(e) => setNewPasscode(e.target.value)}
                placeholder="新密码（4–16位）"
                maxLength={16}
                style={{
                  minHeight: 38,
                  padding: '6px 10px',
                  borderRadius: 8,
                  background: '#080B10',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  color: '#F4F6FA',
                  fontSize: 12.5,
                }}
              />
              <input
                id="vault-confirm-passcode"
                type="password"
                value={confirmPasscode}
                onChange={(e) => setConfirmPasscode(e.target.value)}
                placeholder="再次确认新密码"
                maxLength={16}
                style={{
                  minHeight: 38,
                  padding: '6px 10px',
                  borderRadius: 8,
                  background: '#080B10',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  color: '#F4F6FA',
                  fontSize: 12.5,
                }}
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 11.2, color: '#647287' }}>
                仅保存加盐 SHA-256 摘要，零明文存储
              </span>
              <button
                id="btn-update-account-passcode"
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ minHeight: 38, padding: '5px 14px' }}
                disabled={passcodeSaving}
                onClick={() => void handleSaveAccountPasscode()}
              >
                {passcodeSaving ? '加密保存中...' : accountHasPasscode ? '更新安全密码' : '启用安全密码'}
              </button>
            </div>
          </div>
        </div>

        {vaultStatusMsg && (
          <div style={{ fontSize: 12.4, color: '#2DD48A', fontWeight: 600 }}>{vaultStatusMsg}</div>
        )}
        {vaultErrorMsg && (
          <div style={{ fontSize: 12.4, color: '#FDA4AF', fontWeight: 600 }}>{vaultErrorMsg}</div>
        )}
      </section>

      {/* Flagship v13: 20-Stage Pre-8A & 8A Grammar Sprint Mastery Matrix (Apple Screen Time / Linear style) */}
      <section
        id="parent-grammar-sprint-card"
        className="panel"
        style={{
          background: '#10151E',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          padding: '20px 22px',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        {/* Header Row */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <IconBook size={17} color="#E2B86B" />
              <h3 style={{ fontSize: 16.5, color: '#F4F6FA' }}>
                八年级上及之前（20 阶）语法突击全通矩阵
              </h3>
              <span
                className="tag"
                style={{
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  background: grammarSummary.isAllPre8aAnd8aComplete
                    ? 'rgba(45, 212, 138, 0.12)'
                    : 'rgba(226, 184, 107, 0.11)',
                  border: grammarSummary.isAllPre8aAnd8aComplete
                    ? '1px solid rgba(45, 212, 138, 0.34)'
                    : '1px solid rgba(226, 184, 107, 0.3)',
                  color: grammarSummary.isAllPre8aAnd8aComplete ? '#2DD48A' : '#F0CF8E',
                }}
              >
                {grammarSummary.clearedCount} / {grammarSummary.totalModules} 阶 ({grammarSummary.percent}%)
              </span>
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: '#9AA6B8' }}>
              覆盖小学高段/七上（6 阶）+ 七年级下册（6 阶）+ 八年级上册 U1–U8（8 阶），共 160 道四选一核心语法精炼题。
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            {sprintToggleToast && (
              <span className="tag tag-emerald" style={{ fontSize: 11.5 }}>
                <IconCheck size={12} /> {sprintToggleToast}
              </span>
            )}
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 28,
                fontWeight: 700,
                fontVariantNumeric: 'tabular-nums',
                color: grammarSummary.isAllPre8aAnd8aComplete ? '#2DD48A' : '#F4F6FA',
                lineHeight: 1,
              }}
            >
              {grammarSummary.clearedCount}
              <span style={{ fontSize: 13.5, fontWeight: 500, color: '#647287' }}>
                /{grammarSummary.totalModules} 阶
              </span>
            </div>
          </div>
        </div>

        {/* Overall Slim Progress Bar */}
        <div className="progress-track" style={{ height: 6 }}>
          <div
            className={`progress-fill ${grammarSummary.isAllPre8aAnd8aComplete ? '' : 'progress-fill-amber'}`}
            style={{
              width: `${Math.max(grammarSummary.clearedCount > 0 ? 4 : 0, grammarSummary.percent)}%`,
              background: grammarSummary.isAllPre8aAnd8aComplete ? '#2DD48A' : '#E2B86B',
            }}
          />
        </div>

        {/* 3 Stage-Band Breakdown Cards (小学/七上 · 七下 · 八上 U1-U8) */}
        <div
          className="parent-grammar-bands"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))',
            gap: 10,
          }}
        >
          {grammarSummary.bands.map((b) => {
            const bandPct = Math.round((b.cleared / Math.max(1, b.total)) * 100);
            const bandDone = b.cleared >= b.total;
            const bandTitle =
              b.band === 'foundation_g7a'
                ? '小学 / 七上基础'
                : b.band === 'g7b'
                  ? '七年级下册'
                  : '八年级上册 U1–U8';
            return (
              <div
                key={b.band}
                className="panel-inset"
                style={{
                  padding: '12px 14px',
                  background: '#0C1018',
                  border: bandDone
                    ? '1px solid rgba(45, 212, 138, 0.28)'
                    : '1px solid rgba(255, 255, 255, 0.07)',
                  borderRadius: 10,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: '#9AA6B8' }}>
                    <span
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: '50%',
                        background: bandDone ? '#2DD48A' : '#E2B86B',
                      }}
                    />
                    {bandTitle}
                  </span>
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 12.5,
                      fontWeight: 700,
                      color: bandDone ? '#2DD48A' : '#F4F6FA',
                    }}
                  >
                    {b.cleared}/{b.total}
                  </span>
                </div>
                <div className="progress-track" style={{ height: 4 }}>
                  <div
                    className="progress-fill"
                    style={{
                      width: `${bandPct}%`,
                      background: bandDone ? '#2DD48A' : '#E2B86B',
                    }}
                  />
                </div>
                <div style={{ fontSize: 11, color: '#647287' }}>
                  {bandDone ? '本学段已全部达标' : `尚需攻克 ${b.total - b.cleared} 阶`}
                </div>
              </div>
            );
          })}
        </div>

        {/* 20-Cell Compact Status Matrix */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 8,
              fontSize: 11.5,
              color: '#9AA6B8',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#2DD48A' }} />
                已达标
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#FB7185' }} />
                薄弱待补齐
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#647287' }} />
                待攻克
              </span>
            </div>
            {grammarSummary.nextRecommendedModule && (
              <span style={{ fontFamily: 'var(--font-mono)', color: '#F0CF8E' }}>
                下一推荐：#{String(grammarSummary.nextRecommendedModule.order).padStart(2, '0')}{' '}
                {grammarSummary.nextRecommendedModule.title}
              </span>
            )}
          </div>

          <div className="parent-grammar-matrix">
            {ALL_GRAMMAR_MODULES.map((mod) => {
              const prog = grammarProgressMap[mod.id];
              const isCleared = Boolean(prog?.cleared);
              const isWeak =
                !isCleared &&
                (Boolean(prog && prog.attempts > 0) ||
                  grammarSummary.weakModuleIds.includes(mod.id));
              const dotColor = isCleared ? '#2DD48A' : isWeak ? '#FB7185' : '#647287';
              const borderColor = isCleared
                ? 'rgba(45, 212, 138, 0.3)'
                : isWeak
                  ? 'rgba(251, 113, 133, 0.36)'
                  : 'rgba(255, 255, 255, 0.07)';
              const statusLabel = isCleared
                ? `${prog?.bestAccuracy ?? 100}%`
                : isWeak
                  ? `${prog?.bestAccuracy ?? 0}%`
                  : '待练';

              return (
                <div
                  key={mod.id}
                  id={`parent-grammar-cell-${mod.order}`}
                  className={`parent-grammar-cell ${isCleared ? 'cleared' : isWeak ? 'weak' : ''}`}
                  title={`${mod.gradeLabel} · ${mod.title}｜${mod.formula}`}
                  style={{
                    padding: '9px 10px',
                    borderRadius: 8,
                    background: '#0C1018',
                    border: `1px solid ${borderColor}`,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'stretch',
                    textAlign: 'left',
                    gap: 4,
                    minWidth: 0,
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 6,
                      width: '100%',
                      minWidth: 0,
                      overflow: 'hidden',
                      fontFamily: 'var(--font-mono)',
                      fontSize: 10.5,
                    }}
                  >
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        color: '#9AA6B8',
                        flex: '1 1 auto',
                        minWidth: 0,
                        overflow: 'hidden',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      <span
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: '50%',
                          background: dotColor,
                          flexShrink: 0,
                        }}
                      />
                      <span
                        style={{
                          minWidth: 0,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {String(mod.order).padStart(2, '0')} · {mod.gradeLabel}
                      </span>
                    </span>
                    <span
                      style={{
                        color: isCleared ? '#2DD48A' : isWeak ? '#FB7185' : '#647287',
                        fontWeight: 700,
                        flexShrink: 0,
                      }}
                    >
                      {statusLabel}
                    </span>
                  </div>
                  <div
                    style={{
                      display: 'block',
                      width: '100%',
                      minWidth: 0,
                      fontSize: 12,
                      fontWeight: 600,
                      color: isCleared ? '#F4F6FA' : '#CBD4E1',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {mod.title}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Sprint Gate Enforcement Status + One-Tap Sprint Switch */}
        <div
          id="parent-grammar-sprint-gate-note"
          className="panel-inset"
          style={{
            padding: '12px 14px',
            background: '#0C1018',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            borderLeft:
              activeRegionProfile.studyMode === 'sprint'
                ? '2.5px solid #E2B86B'
                : '2.5px solid #38BDF8',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 9, flex: '1 1 280px', fontSize: 12.6, lineHeight: 1.55 }}>
            {activeRegionProfile.studyMode === 'sprint' ? (
              <IconFlame size={16} color="#E2B86B" />
            ) : (
              <IconShield size={16} color="#38BDF8" />
            )}
            <div>
              {activeRegionProfile.studyMode === 'sprint' ? (
                <>
                  <strong style={{ color: '#F4F6FA' }}>
                    当前为突击冲刺模式：已强制要求完成八上及之前全部 20 阶语法达标才解锁终局综合考核
                  </strong>
                  <span style={{ display: 'block', color: '#9AA6B8', marginTop: 2 }}>
                    {grammarSummary.isAllPre8aAnd8aComplete
                      ? '恭喜！孩子已完成全部 20 阶前置与八上语法达标，终局综合考核通道已全面开放。'
                      : `当前进度 ${grammarSummary.clearedCount}/${grammarSummary.totalModules} 阶，尚需完成剩余 ${grammarSummary.totalModules - grammarSummary.clearedCount} 阶（每关 8 题达到分数线即解锁）。`}
                  </span>
                </>
              ) : (
                <>
                  <strong style={{ color: '#F4F6FA' }}>
                    当前为日常稳步模式（未开启 20 阶语法全通硬门禁）
                  </strong>
                  <span style={{ display: 'block', color: '#9AA6B8', marginTop: 2 }}>
                    如需强化复习，一键切入突击冲刺模式后将自动强制要求八上及之前全部 20 阶语法达标才解锁终局综合考核。
                  </span>
                </>
              )}
            </div>
          </div>

          {activeRegionProfile.studyMode !== 'sprint' && (
            <button
              id="btn-parent-enable-grammar-sprint"
              type="button"
              className="btn btn-primary btn-sm"
              style={{ minHeight: 40, flexShrink: 0 }}
              onClick={handleEnableSprintMode}
            >
              <IconFlame size={14} /> 一键切入突击冲刺模式
            </button>
          )}
        </div>
      </section>

      {/* Flagship v15: 9-Unit 100-Point Full Exam Mission Scoreboard + Adjustable Hard Time Limit */}
      <section
        id="parent-unit-100-card"
        className="panel"
        style={{
          background: '#10151E',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          padding: '20px 22px',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 14,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <IconTrophy size={17} color="#E2B86B" />
              <h3 style={{ fontSize: 16.5, color: '#F4F6FA' }}>
                各单元 100 分全真试卷作战成绩单
              </h3>
              <span
                className="tag"
                style={{
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  background: 'rgba(226, 184, 107, 0.11)',
                  border: '1px solid rgba(226, 184, 107, 0.3)',
                  color: '#F0CF8E',
                }}
              >
                已达标 {unitMissionOverview.clearedUnits} / {unitMissionOverview.totalUnits} 单元
              </span>
              <span
                className="tag"
                style={{
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  background: 'rgba(255, 255, 255, 0.04)',
                  border: '1px solid rgba(255, 255, 255, 0.09)',
                  color: '#9AA6B8',
                }}
              >
                41 题 · 6 大板块 · 及格线 ≥{activeTournamentState.examConfig.passScoreThreshold}分
              </span>
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: '#9AA6B8' }}>
              每单元完整复刻北京海淀初二整套大卷体量（听力 18 + 单选 20 + 完形 16 + 双篇阅读 24 + 语篇构装 12 + 书面表达 10 = 100 分）。测验中听力严格对标正规考试限播 2 遍（1.0× 原速盲听），交卷复盘后开放无限次慢速反复精听与双语原文对照，重打自动换变式卷并洗牌选项。
            </p>
          </div>

          {/* Parent Adjustable Unit 100-Pt Hard Time Limit Segmented Control (45 / 60 / 90m) */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#9AA6B8' }}>
              <Clock size={13} color="#E2B86B" />
              <span>整单元限时（默认 60 分钟 · 90 分钟对标北京海淀全真大考）</span>
            </div>
            <div
              id="parent-unit-time-limit-control"
              className="parent-segmented"
              style={{
                display: 'inline-grid',
                gridTemplateColumns: `repeat(${UNIT_MISSION_TIME_LIMIT_OPTIONS.length}, minmax(0, 1fr))`,
                gap: 3,
                padding: 3,
                borderRadius: 9,
                background: '#080B10',
                border: '1px solid rgba(255, 255, 255, 0.07)',
              }}
            >
              {UNIT_MISSION_TIME_LIMIT_OPTIONS.map((mins) => {
                const minsVal = Number(mins);
                const active = unitMissionTimeMin === minsVal;
                const pillLabel =
                  minsVal === 60 ? '60分钟 · 默认' : minsVal === 90 ? '90分钟 · 全真' : `${minsVal}分钟`;
                return (
                  <button
                    key={mins}
                    id={`btn-unit-time-${mins}`}
                    type="button"
                    className={`parent-seg-btn ${active ? 'active' : ''}`}
                    style={{
                      minHeight: 34,
                      padding: '5px 10px',
                      borderRadius: 7,
                      border: active ? '1px solid rgba(226, 184, 107, 0.34)' : '1px solid transparent',
                      background: active ? '#20293A' : 'transparent',
                      color: active ? '#F0CF8E' : '#9AA6B8',
                      fontSize: 11.5,
                      fontWeight: active ? 700 : 500,
                      fontFamily: 'var(--font-mono)',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                    onClick={() => handleSelectUnitTimeLimit(mins)}
                  >
                    {pillLabel}
                  </button>
                );
              })}
            </div>
            {unitTimeToast && (
              <span className="tag tag-emerald" style={{ fontSize: 11 }}>
                <IconCheck size={11} /> {unitTimeToast}
              </span>
            )}
          </div>
        </div>

        {/* 9-Unit (G7 + U1..U8) 100-Point Full Paper Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(238px, 1fr))',
            gap: 10,
          }}
        >
          {UNIT_100_SECTORS.map((sec) => {
            const ov = unitMissionOverview.bySector[sec.id];
            const latest = ov?.latest;
            const passed = Boolean(ov?.passed);
            const attempted = (ov?.attempts ?? 0) > 0;
            const dotColor = passed ? '#2DD48A' : attempted ? '#E2B86B' : '#647287';

            return (
              <div
                key={sec.id}
                id={`parent-unit-100-cell-${sec.id}`}
                className="panel-inset"
                style={{
                  padding: '12px 13px',
                  background: '#0C1018',
                  border: passed
                    ? '1px solid rgba(45, 212, 138, 0.3)'
                    : attempted
                      ? '1px solid rgba(226, 184, 107, 0.28)'
                      : '1px solid rgba(255, 255, 255, 0.07)',
                  borderRadius: 10,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  minWidth: 0,
                  overflow: 'hidden',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, color: '#F4F6FA' }}>
                    <span style={{ width: 7, height: 7, borderRadius: '50%', background: dotColor, flexShrink: 0 }} />
                    {sec.label}
                  </span>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    {ov?.hasDraft && (
                      <span
                        className="tag"
                        style={{
                          fontSize: 10,
                          padding: '1px 6px',
                          background: 'rgba(56, 189, 248, 0.12)',
                          color: '#7DD3FC',
                          border: '1px solid rgba(56, 189, 248, 0.28)',
                        }}
                      >
                        有断点
                      </span>
                    )}
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 15,
                        fontWeight: 800,
                        fontVariantNumeric: 'tabular-nums',
                        color: passed ? '#2DD48A' : attempted ? '#F4F6FA' : '#647287',
                      }}
                    >
                      {attempted ? `${ov.bestScore}` : '--'}
                      <span style={{ fontSize: 10.5, fontWeight: 500, color: '#647287' }}>/100</span>
                    </span>
                  </div>
                </div>

                {latest ? (
                  <>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                        gap: 4,
                        fontFamily: 'var(--font-mono)',
                        fontSize: 10.5,
                      }}
                    >
                      {UNIT_100_SECTION_LABELS.map((item) => {
                        const s = latest.sectionScores[item.key];
                        const earned = s?.earned ?? 0;
                        const max = s?.max ?? item.max;
                        const ratio = max > 0 ? earned / max : 0;
                        return (
                          <div
                            key={item.key}
                            style={{
                              padding: '3px 5px',
                              borderRadius: 5,
                              background: '#10151E',
                              border: '1px solid rgba(255, 255, 255, 0.05)',
                              display: 'flex',
                              justifyContent: 'space-between',
                              gap: 2,
                              color: '#9AA6B8',
                            }}
                          >
                            <span>{item.short}</span>
                            <strong style={{ color: ratio >= 0.85 ? '#2DD48A' : ratio >= 0.65 ? '#F4F6FA' : '#FB7185' }}>
                              {earned}/{max}
                            </strong>
                          </div>
                        );
                      })}
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        fontSize: 11,
                        color: '#647287',
                        fontFamily: 'var(--font-mono)',
                      }}
                    >
                      <span>
                        共 {ov.attempts} 次 · 最近用时 {formatElapsedMinSec(latest.elapsedSec)}
                      </span>
                      <span style={{ color: latest.timedOut ? '#FB7185' : passed ? '#2DD48A' : '#E2B86B' }}>
                        {latest.timedOut ? '超时自动交卷' : passed ? '已达标' : '待冲高分'}
                      </span>
                    </div>
                  </>
                ) : (
                  <div style={{ fontSize: 11.5, color: '#647287', lineHeight: 1.5 }}>
                    尚未发起本单元 100 分完整试卷作战（41 题 · 限时 {unitMissionTimeMin} 分钟）
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Flagship v15: Listening & Speaking 4-Type Mastery + 320-Question Anti-Memorize Bank Telemetry */}
      <section
        id="parent-ls-antimem-card"
        className="panel"
        style={{
          background: '#10151E',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          padding: '20px 22px',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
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
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <IconHeadphones size={17} color="#38BDF8" />
              <h3 style={{ fontSize: 16.5, color: '#F4F6FA' }}>
                听说 4 题型完成度 &amp; 真题防背库统计
              </h3>
              <span
                className="tag"
                style={{
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  background: 'rgba(56, 189, 248, 0.1)',
                  border: '1px solid rgba(56, 189, 248, 0.28)',
                  color: '#7DD3FC',
                }}
              >
                320 题双卷语法真题池 · 动态洗牌防背题
              </span>
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: '#9AA6B8' }}>
              追踪北京英语听说机考 4 类听力 + 4 类口语任务及限时综合验收测（听力 12 分钟 / 口语 7 分钟，测验限播 2 遍，交卷复盘开放无限次慢速精听），并统计反背题引擎已覆盖的真题变式去重题数。
            </p>
          </div>
        </div>

        {/* Top 3 Unified Bone-White Summary KPIs */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
            gap: 10,
          }}
        >
          <div
            className="panel-inset"
            style={{
              padding: '13px 15px',
              background: '#0C1018',
              border: '1px solid rgba(255, 255, 255, 0.07)',
              borderRadius: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 5,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#9AA6B8' }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#38BDF8' }} />
              <span>完整听力训练与盲听验收测</span>
            </div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 28, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: '#F4F6FA', lineHeight: 1.1 }}>
              {lsSummary.listeningPacksCompleted}
              <span style={{ fontSize: 13, color: '#647287', fontWeight: 500 }}>/{lsSummary.listeningPacksTotal} 组</span>
            </div>
            <div style={{ fontSize: 11.5, color: lsSummary.passedListeningComprehensive ? '#2DD48A' : '#9AA6B8' }}>
              10 题综合盲听测：{lsSummary.passedListeningComprehensive ? '已达标' : '待达标'}（最高 {lsSummary.listeningComprehensiveBestPct}%）
            </div>
          </div>

          <div
            className="panel-inset"
            style={{
              padding: '13px 15px',
              background: '#0C1018',
              border: '1px solid rgba(255, 255, 255, 0.07)',
              borderRadius: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 5,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#9AA6B8' }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#E2B86B' }} />
              <span>口语 4 阶特训与综合口试</span>
            </div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 28, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: '#F4F6FA', lineHeight: 1.1 }}>
              {lsSummary.speakingTasksCompleted}
              <span style={{ fontSize: 13, color: '#647287', fontWeight: 500 }}>/{lsSummary.speakingTasksTotal} 项</span>
            </div>
            <div style={{ fontSize: 11.5, color: lsSummary.passedSpeakingComprehensive ? '#2DD48A' : '#9AA6B8' }}>
              4 环节综合口语测：{lsSummary.passedSpeakingComprehensive ? '已达标' : '待达标'}（最高 {lsSummary.speakingComprehensiveBestPct}%）
            </div>
          </div>

          <div
            className="panel-inset"
            style={{
              padding: '13px 15px',
              background: '#0C1018',
              border: '1px solid rgba(255, 255, 255, 0.07)',
              borderRadius: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 5,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#9AA6B8' }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#2DD48A' }} />
              <span>真题防背库已去重覆盖</span>
            </div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 28, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: '#F4F6FA', lineHeight: 1.1 }}>
              {antiMemStats.totalSeen}
              <span style={{ fontSize: 13, color: '#647287', fontWeight: 500 }}> 题</span>
            </div>
            <div style={{ fontSize: 11.5, color: '#9AA6B8' }}>
              320 题双卷语法真题池 · 已追踪 {antiMemStats.scopesTracked} 个专项池
            </div>
          </div>
        </div>

        {/* 2-Column 4-Type Listening & 4-Type Speaking Breakdown */}
        <div className="grid-2" style={{ gap: 12 }}>
          {/* Listening 4 Types */}
          <div
            className="panel-inset"
            style={{
              padding: '13px 15px',
              background: '#0C1018',
              border: '1px solid rgba(255, 255, 255, 0.07)',
              borderRadius: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 9,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 13, fontWeight: 700, color: '#F4F6FA' }}>
              <span>听力理解 4 大题型完成度</span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: '#7DD3FC' }}>
                综合进度 {lsSummary.overallListeningPct}%
              </span>
            </div>
            {LISTENING_TYPE_PARENT_LABELS.map((item) => {
              const m = lsSummary.listeningByType[item.key];
              const pct = Math.round(((m?.completed ?? 0) / Math.max(1, m?.total ?? 1)) * 100);
              return (
                <div key={item.key} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#CBD4E1' }}>
                    <span>{item.label}</span>
                    <span style={{ fontFamily: 'var(--font-mono)', color: '#9AA6B8' }}>
                      {m?.completed ?? 0}/{m?.total ?? 0} 组 · 均分 {m?.avgBestPct ?? 0}%
                    </span>
                  </div>
                  <div className="progress-track" style={{ height: 4 }}>
                    <div
                      className="progress-fill"
                      style={{
                        width: `${pct}%`,
                        background: pct >= 100 ? '#2DD48A' : '#38BDF8',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Speaking 4 Types */}
          <div
            className="panel-inset"
            style={{
              padding: '13px 15px',
              background: '#0C1018',
              border: '1px solid rgba(255, 255, 255, 0.07)',
              borderRadius: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 9,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 13, fontWeight: 700, color: '#F4F6FA' }}>
              <span>口语机考 4 大题型完成度</span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: '#F0CF8E' }}>
                综合进度 {lsSummary.overallSpeakingPct}%
              </span>
            </div>
            {SPEAKING_TYPE_PARENT_LABELS.map((item) => {
              const m = lsSummary.speakingByType[item.key];
              const pct = Math.round(((m?.completed ?? 0) / Math.max(1, m?.total ?? 1)) * 100);
              return (
                <div key={item.key} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#CBD4E1' }}>
                    <span>{item.label}</span>
                    <span style={{ fontFamily: 'var(--font-mono)', color: '#9AA6B8' }}>
                      {m?.completed ?? 0}/{m?.total ?? 0} 项 · 均分 {m?.avgBestPct ?? 0}%
                    </span>
                  </div>
                  <div className="progress-track" style={{ height: 4 }}>
                    <div
                      className="progress-fill"
                      style={{
                        width: `${pct}%`,
                        background: pct >= 100 ? '#2DD48A' : '#E2B86B',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Exam-Tournament Blueprint: Passing Score Bar, 3D Difficulty & Guarded Speaking Controls */}
      {(() => {
        const examConfig = activeTournamentState.examConfig;
        const clearedPhasesCount = tournamentEvaluations.filter((e) => e.completed).length;
        const overviewEval = tournamentEvaluations[0];
        const passedUnits = overviewEval?.passedUnitsCount ?? 0;
        const totalUnits = overviewEval?.totalUnitsCount ?? 8;
        const pendingWrongs = overviewEval?.pendingWrongCount ?? 0;
        const examSections = overviewEval?.examSections ?? [];

        return (
          <div
            id="parent-exam-controls"
            className="panel"
            style={{
              background: '#10151E',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              padding: '20px 22px',
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
            }}
          >
            {/* Section Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <Sliders size={17} color="#E2B86B" />
                  <h3 style={{ fontSize: 16.5, color: '#F4F6FA' }}>战考合一 · 过关标准、难度与口语调控</h3>
                  <span
                    className="tag"
                    style={{
                      fontSize: 11,
                      background: 'rgba(226, 184, 107, 0.11)',
                      border: '1px solid rgba(226, 184, 107, 0.3)',
                      color: '#F0CF8E',
                    }}
                  >
                    ≥{examConfig.passScoreThreshold}分过关
                  </span>
                  <span
                    className="tag"
                    style={{
                      fontSize: 11,
                      background: 'rgba(255, 255, 255, 0.04)',
                      border: '1px solid rgba(255, 255, 255, 0.09)',
                      color: '#CBD4E1',
                    }}
                  >
                    {activeDifficultyTuning.label}
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: 12.5, color: '#9AA6B8' }}>
                  家长可随时调节单元测试/阶段竞赛过关线、3D 战斗强度与考试题型融合（含可选口语）；未达标时下一阶段严格锁定，同时内置体验护栏防止破坏心流。
                </p>
              </div>
              {examConfigToast && (
                <span
                  id="parent-exam-config-toast"
                  className="tag tag-emerald"
                  style={{ fontSize: 11.5 }}
                >
                  <CheckCircle2 size={12} /> {examConfigToast}
                </span>
              )}
            </div>

            {/* Live Phase, Unit & 5-Section Final Exam Progress Summary */}
            <div
              id="parent-tournament-progress-summary"
              className="panel-inset"
              style={{
                padding: '13px 15px',
                background: '#0C1018',
                border: '1px solid rgba(255, 255, 255, 0.07)',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                  fontSize: 12.5,
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, color: '#F4F6FA' }}>
                  <IconTrophy size={15} color="#E2B86B" />
                  实时战考进度总览
                </span>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontFamily: 'var(--font-mono)', fontSize: 11.5, color: '#9AA6B8' }}>
                  <span>
                    已通关 <strong style={{ color: '#F4F6FA' }}>{clearedPhasesCount}/5</strong> 阶段
                  </span>
                  <span style={{ opacity: 0.35 }}>·</span>
                  <span>
                    单元测试过关 <strong style={{ color: '#F4F6FA' }}>{passedUnits}/{totalUnits}</strong>
                  </span>
                  <span style={{ opacity: 0.35 }}>·</span>
                  <span>
                    待清错题{' '}
                    <strong style={{ color: pendingWrongs > 0 ? '#FB7185' : '#2dd48a' }}>
                      {pendingWrongs} 题
                    </strong>
                  </span>
                </div>
              </div>

              {/* 5 Final-Exam Sections Readiness Strip (Clean Neutral Matte + Micro Status Dot) */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
                  gap: 8,
                }}
              >
                {examSections.map((sec) => (
                  <div
                    key={sec.key}
                    style={{
                      padding: '9px 11px',
                      borderRadius: 9,
                      background: '#10151E',
                      border: sec.passed
                        ? '1px solid rgba(45, 212, 138, 0.26)'
                        : '1px solid rgba(255, 255, 255, 0.07)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                      fontSize: 12,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 4,
                      }}
                    >
                      <strong style={{ color: '#F4F6FA', fontWeight: 600 }}>{sec.label}</strong>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          fontSize: 10.5,
                          color: sec.passed ? '#2dd48a' : '#9AA6B8',
                          fontWeight: 600,
                        }}
                      >
                        <span
                          style={{
                            width: 6,
                            height: 6,
                            borderRadius: '50%',
                            background: sec.passed ? '#2dd48a' : '#E2B86B',
                          }}
                        />
                        {sec.passed ? '已达标' : '待达标'}
                      </span>
                    </div>
                    <span style={{ fontSize: 11, color: '#647287', fontFamily: 'var(--font-mono)' }}>
                      {sec.score}/{sec.maxScore} 分（线 {sec.minPassScore}）
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Row 1: Passing Score Threshold & 3D Combat Difficulty — Apple/Linear Segmented Troughs */}
            <div className="grid-2" style={{ gap: 12 }}>
              {/* Pass Score Threshold */}
              <div
                id="parent-exam-pass-threshold"
                className="panel-inset"
                style={{
                  padding: '13px 15px',
                  background: '#0C1018',
                  border: '1px solid rgba(255, 255, 255, 0.07)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 9,
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 700, color: '#F4F6FA' }}>
                  ① 单元测试与阶段过关分数线
                </div>
                <div
                  className="parent-segmented"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                    gap: 3,
                    padding: 3,
                    borderRadius: 9,
                    background: '#080B10',
                    border: '1px solid rgba(255, 255, 255, 0.07)',
                  }}
                >
                  {PASS_SCORE_PILLS.map((opt) => {
                    const active = examConfig.passScoreThreshold === opt.value;
                    return (
                      <button
                        key={opt.value}
                        id={`btn-pass-score-${opt.value}`}
                        type="button"
                        className={`parent-seg-btn ${active ? 'active' : ''}`}
                        style={{
                          minHeight: 36,
                          padding: '6px 6px',
                          borderRadius: 7,
                          border: active ? '1px solid rgba(226, 184, 107, 0.34)' : '1px solid transparent',
                          background: active ? '#20293A' : 'transparent',
                          color: active ? '#F0CF8E' : '#9AA6B8',
                          fontSize: 11.5,
                          fontWeight: active ? 700 : 500,
                          boxShadow: active ? 'inset 0 1px 0 rgba(255,255,255,0.08)' : 'none',
                          cursor: 'pointer',
                        }}
                        onClick={() =>
                          handleUpdateExamConfig(
                            { passScoreThreshold: opt.value },
                            `过关分数线已设为 ${opt.value} 分`
                          )
                        }
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <span style={{ fontSize: 11.5, color: '#647287' }}>
                  同步控制每个单元 100 分过关标准与五大题型达标线（默认 90 分严格推荐）。
                </span>
              </div>

              {/* 3D Combat Difficulty */}
              <div
                id="parent-exam-difficulty"
                className="panel-inset"
                style={{
                  padding: '13px 15px',
                  background: '#0C1018',
                  border: '1px solid rgba(255, 255, 255, 0.07)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 9,
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 700, color: '#F4F6FA' }}>② 3D 战斗难度调节</div>
                <div
                  className="parent-segmented"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                    gap: 3,
                    padding: 3,
                    borderRadius: 9,
                    background: '#080B10',
                    border: '1px solid rgba(255, 255, 255, 0.07)',
                  }}
                >
                  {DIFFICULTY_PILLS.map((opt) => {
                    const active = examConfig.combatDifficulty === opt.value;
                    return (
                      <button
                        key={opt.value}
                        id={`btn-difficulty-${opt.value}`}
                        type="button"
                        className={`parent-seg-btn ${active ? 'active' : ''}`}
                        style={{
                          minHeight: 36,
                          padding: '6px 8px',
                          borderRadius: 7,
                          border: active ? '1px solid rgba(226, 184, 107, 0.34)' : '1px solid transparent',
                          background: active ? '#20293A' : 'transparent',
                          color: active ? '#F0CF8E' : '#9AA6B8',
                          fontSize: 12,
                          fontWeight: active ? 700 : 500,
                          boxShadow: active ? 'inset 0 1px 0 rgba(255,255,255,0.08)' : 'none',
                          cursor: 'pointer',
                        }}
                        onClick={() =>
                          handleUpdateExamConfig(
                            { combatDifficulty: opt.value },
                            `3D 战斗难度已切至「${opt.label}」`
                          )
                        }
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <span style={{ fontSize: 11.5, color: '#647287' }}>
                  {activeDifficultyTuning.desc}
                </span>
              </div>
            </div>

            {/* Row 2: Exam Content Fusion Switches (Final Exam Mix, Sentences, Optional Guarded Speaking) */}
            <div
              className="panel-inset"
              style={{
                padding: '13px 15px',
                background: '#0C1018',
                border: '1px solid rgba(255, 255, 255, 0.07)',
                display: 'flex',
                flexDirection: 'column',
                gap: 11,
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 700, color: '#F4F6FA' }}>
                ③ 考试内容融入实战开关（实时影响游戏题库组合）
              </div>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  cursor: 'pointer',
                  fontSize: 13,
                }}
              >
                <span>
                  <strong style={{ color: '#F4F6FA' }}>单元测试混入本区期末综合真题</strong>
                  <span style={{ display: 'block', fontSize: 11.5, color: '#647287' }}>
                    在单元测试战斗中自动穿插 30% 地区期末综合题，提前适应考场综合节奏。
                  </span>
                </span>
                <input
                  id="toggle-mix-final-exam"
                  type="checkbox"
                  checked={examConfig.mixFinalExamInUnitTests}
                  onChange={(e) =>
                    handleUpdateExamConfig(
                      { mixFinalExamInUnitTests: e.target.checked },
                      e.target.checked ? '已开启单元测试混入期末真题' : '已关闭单元测试期末混测'
                    )
                  }
                />
              </label>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  cursor: 'pointer',
                  fontSize: 13,
                  paddingTop: 9,
                  borderTop: '1px solid rgba(255, 255, 255, 0.06)',
                }}
              >
                <span>
                  <strong style={{ color: '#F4F6FA' }}>核心句型与情景对话融入实战</strong>
                  <span style={{ display: 'block', fontSize: 11.5, color: '#647287' }}>
                    以 4 选 1 形式将期末高频句型、中英互译与情景应答融入宝箱破解，零繁琐打字。
                  </span>
                </span>
                <input
                  id="toggle-include-sentences"
                  type="checkbox"
                  checked={examConfig.includeSentencesInGame}
                  onChange={(e) =>
                    handleUpdateExamConfig(
                      { includeSentencesInGame: e.target.checked },
                      e.target.checked ? '已开启核心句型融入实战' : '已关闭实战句型模块'
                    )
                  }
                />
              </label>

              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  paddingTop: 9,
                  borderTop: '1px solid rgba(255, 255, 255, 0.06)',
                }}
              >
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    cursor: 'pointer',
                    fontSize: 13,
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'flex-start', gap: 7 }}>
                    <Mic size={15} color="#38BDF8" style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>
                      <strong style={{ color: '#F4F6FA' }}>口语跟读/听说（备选 · 适应人机听说考/国际高中面试）</strong>
                      <span style={{ display: 'block', fontSize: 11.5, color: '#647287' }}>
                        若当地考试暂不考口语可保持关闭；开启后将作为战术无线电呼号穿插，且随时可切静音 4 选 1。
                      </span>
                    </span>
                  </span>
                  <input
                    id="toggle-include-speaking"
                    type="checkbox"
                    checked={examConfig.includeSpeakingOptional}
                    onChange={(e) =>
                      handleUpdateExamConfig(
                        { includeSpeakingOptional: e.target.checked },
                        e.target.checked
                          ? '已开启备选口语（护栏上限已自动生效）'
                          : '已关闭备选口语模块'
                      )
                    }
                  />
                </label>

                {examConfig.includeSpeakingOptional && (
                  <div
                    id="parent-speaking-cap-row"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      flexWrap: 'wrap',
                      padding: '8px 11px',
                      borderRadius: 8,
                      background: '#10151E',
                      border: '1px solid rgba(255, 255, 255, 0.08)',
                      fontSize: 12,
                    }}
                  >
                    <span style={{ color: '#9AA6B8' }}>
                      体验护栏上限（防止高频打断射击节奏）：
                    </span>
                    <div
                      className="parent-segmented"
                      style={{
                        display: 'inline-grid',
                        gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                        gap: 3,
                        padding: 3,
                        borderRadius: 8,
                        background: '#080B10',
                        border: '1px solid rgba(255, 255, 255, 0.07)',
                      }}
                    >
                      {([1, 2] as const).map((cap) => {
                        const active = examConfig.speakingCapPerMission === cap;
                        return (
                          <button
                            key={cap}
                            id={`btn-speaking-cap-${cap}`}
                            type="button"
                            className={`parent-seg-btn ${active ? 'active' : ''}`}
                            style={{
                              minHeight: 34,
                              padding: '4px 10px',
                              borderRadius: 6,
                              border: active ? '1px solid rgba(226, 184, 107, 0.34)' : '1px solid transparent',
                              background: active ? '#20293A' : 'transparent',
                              color: active ? '#F0CF8E' : '#9AA6B8',
                              fontSize: 11.5,
                              fontWeight: active ? 700 : 500,
                              cursor: 'pointer',
                            }}
                            onClick={() =>
                              handleUpdateExamConfig(
                                { speakingCapPerMission: cap },
                                `口语护栏已设为每局最多 ${cap} 次`
                              )
                            }
                          >
                            每局最多 {cap} 次
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Calm Matte Experience Balance Guardrail Summary */}
            <div
              id="parent-exam-guard-note"
              className="panel-inset"
              style={{
                padding: '11px 14px',
                background: '#0C1018',
                border: '1px solid rgba(255, 255, 255, 0.07)',
                borderLeft: '2.5px solid #2dd4bf',
                display: 'flex',
                alignItems: 'flex-start',
                gap: 9,
                fontSize: 12.5,
                lineHeight: 1.55,
              }}
            >
              <IconShield size={16} color="#2dd4bf" />
              <div>
                <strong style={{ color: '#F4F6FA' }}>游戏体验平衡护栏：</strong>
                <span style={{ color: '#9AA6B8' }}>
                  {examMixProfile.experienceGuardSummary}
                </span>
              </div>
            </div>
          </div>
        );
      })()}

      {/* K12 Full-Grade & Domestic Textbook Edition Control (Parent Authority) */}
      <ParentCurriculumPanel
        accountId={resolvedAccountId}
        settings={activeCurriculum}
        onUpdateSettings={handleUpdateCurriculum}
      />

      {/* Parent Custom Skins, Delta Gadgets & Optional Non-Forced Reward Drop Vault */}
      <ParentRewardVault
        accountId={resolvedAccountId}
        state={state}
        eco={activeEco}
        onUpdateEco={handleUpdateEco}
      />

      {/* Parent-Only WeChat Study Report, Eye-Care Cadence & Minor-Safe Value-Add Center */}
      <ParentMembershipPanel
        accountId={resolvedAccountId}
        state={state}
        eco={activeEco}
        curriculum={activeCurriculum}
        regionProfile={activeRegionProfile}
        gradeLabel={gradeLabel}
        onSubscriptionChange={onSubscriptionChange}
      />

      {/* 6-Dimension Haidian Ability Breakdown + Daily Active Logs */}
      <div className="grid-2">
        <div className="panel">
          <h3 style={{ fontSize: 16, marginBottom: 14 }}>海淀初二期末六维实战战力诊断</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {(Object.keys(DIM_LABELS) as SkillDimension[]).map((dim) => {
              const score = est.dims[dim];
              const raw = state.dimensionStats[dim];
              return (
                <div key={dim}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
                    <strong>{DIM_LABELS[dim]}</strong>
                    <span style={{ fontFamily: 'var(--font-mono)' }}>
                      {score}%{' '}
                      <span style={{ color: 'var(--text-muted)', fontSize: 11.5 }}>
                        ({raw.correct}/{raw.total} 题)
                      </span>
                    </span>
                  </div>
                  <div className="progress-track">
                    <div
                      className={`progress-fill ${
                        score >= 75 ? '' : score >= 60 ? 'progress-fill-amber' : 'progress-fill-crimson'
                      }`}
                      style={{ width: `${score}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="panel">
          <h3 style={{ fontSize: 16, marginBottom: 14 }}>每日真实专注打卡台账（无操作 45s 自动暂停）</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 260, overflowY: 'auto' }}>
            {logs.map((log) => {
              const mins = Math.round(log.activeSeconds / 60);
              const target = log.isWeekend ? state.weekendGoalMinutes : state.weekdayGoalMinutes;
              return (
                <div
                  key={log.date}
                  className="panel-inset"
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}
                >
                  <div>
                    <strong style={{ fontFamily: 'var(--font-mono)' }}>{log.date}</strong>{' '}
                    <span className="tag" style={{ marginLeft: 6 }}>
                      {log.isWeekend ? '周末' : '工作日'}
                    </span>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                      撤离 {log.raidsCompleted} 局 · 练词 {log.vocabPracticed} · 语法 {log.grammarAnswered} · 作文 {log.writingCompleted}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                    <strong style={{ color: mins >= target ? 'var(--accent-emerald)' : 'var(--accent-amber)' }}>
                      {mins}/{target}m
                    </strong>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Settings & Optional AI Essay Critique Configuration */}
      <div id="parent-settings-section" className="grid-2">
        <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h3 style={{ fontSize: 16 }}>训练计划与基础参数</h3>

          <div className="grid-2" style={{ gap: 10 }}>
            <div>
              <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                孩子特战代号
              </label>
              <input
                type="text"
                className="tactical-input"
                value={callsign}
                onChange={(e) => setCallsign(e.target.value)}
              />
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                家长后台 PIN 密码
              </label>
              <input
                type="text"
                className="tactical-input"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
              />
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                工作日每日目标（分钟）
              </label>
              <input
                type="number"
                className="tactical-input"
                value={weekdayGoal}
                onChange={(e) => setWeekdayGoal(Number(e.target.value))}
              />
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                周末每日目标（分钟）
              </label>
              <input
                type="number"
                className="tactical-input"
                value={weekendGoal}
                onChange={(e) => setWeekendGoal(Number(e.target.value))}
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 6 }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportSave}>
              <Download size={14} /> 备份存档 (JSON)
            </button>
            <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
              <Upload size={14} /> 导入存档同步设备
              <input type="file" accept=".json" hidden onChange={handleImportFile} />
            </label>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => {
                if (window.confirm('确定清空全部游戏与学习进度重新开始吗？')) {
                  onResetProgress();
                }
              }}
            >
              <RotateCcw size={14} /> 重置全部进度
            </button>
          </div>
        </div>

        <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h3 style={{ fontSize: 16, display: 'flex', alignItems: 'center', gap: 7 }}>
            <Bot size={17} color="var(--accent-cyan)" /> 可选：接入大模型 API 深度批改英文作文
          </h3>
          <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', margin: 0 }}>
            默认已内置零成本本地 15 分制智能评分器。如家长有 DeepSeek / OpenAI / 通义千问等兼容接口 Key，可填入此处开启「AI 国际高中教练逐句精批」（Key 仅存于本机浏览器）。
          </p>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13.5, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={aiCfg.enabled}
              onChange={(e) => setAiCfg({ ...aiCfg, enabled: e.target.checked })}
            />
            <span>启用写作工坊 AI 深度批改按钮</span>
          </label>

          <input
            type="text"
            className="tactical-input"
            placeholder="Base URL（例如 https://api.deepseek.com/v1）"
            value={aiCfg.baseUrl}
            onChange={(e) => setAiCfg({ ...aiCfg, baseUrl: e.target.value })}
          />
          <div className="grid-2" style={{ gap: 8 }}>
            <input
              type="password"
              className="tactical-input"
              placeholder="API Key (sk-...)"
              value={aiCfg.apiKey}
              onChange={(e) => setAiCfg({ ...aiCfg, apiKey: e.target.value })}
            />
            <input
              type="text"
              className="tactical-input"
              placeholder="模型名称（如 deepseek-chat）"
              value={aiCfg.model}
              onChange={(e) => setAiCfg({ ...aiCfg, model: e.target.value })}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4 }}>
            <button type="button" className="btn btn-primary" onClick={handleSaveSettings}>
              <Save size={15} /> 保存全部家长配置
            </button>
            {saveToast && <span style={{ color: 'var(--accent-emerald)', fontSize: 13 }}>{saveToast}</span>}
          </div>
        </div>
      </div>

      <div
        style={{
          fontSize: 11.5,
          color: 'var(--text-muted)',
          textAlign: 'center',
          padding: '6px 10px',
          lineHeight: 1.5,
        }}
      >
        独立同步学习辅助工具声明：本应用为独立研发的英语学习辅助工具，与各教材出版机构无官方授权或从属关系；全部词汇例句、情景对话与考情模拟题均为贴合新课标的原创及改编练习内容。
      </div>
    </div>
  );
}
