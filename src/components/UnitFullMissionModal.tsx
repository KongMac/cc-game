import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Clock,
  CloudRain,
  Compass,
  DoorOpen,
  EyeOff,
  Flag,
  Grid,
  MapPin,
  RotateCcw,
  Truck,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import {
  DELTA_WEATHERS,
  getDeltaVehicleSpec,
  type DeltaMapId,
  type DeltaVehicleId,
  type DeltaWeatherId,
} from '../data/battlefieldMaps';
import type { TacticalWeaponSpec } from '../data/gameCatalog';
import { getNextLockedSecretGem } from '../data/gemRewardEngine';
import { getListeningAudioEntry } from '../data/listeningAudioManifest';
import { SECTORS } from '../data/sectors';
import { loadUnitMissionTimeLimitMin } from '../data/unitMissionConfig';
import {
  clearUnitMissionDraft,
  generateUnitFullMission,
  getUnitMissionOverview,
  gradeUnitFullMission,
  loadUnitMissionDraft,
  saveUnitMissionDraft,
  type UnitFullMissionPaper,
  type UnitMissionDraft,
  type UnitMissionGradeResult,
  type UnitMissionQuestionItem,
  type UnitMissionSectionKey,
  type UnitMissionSectionSpec,
} from '../data/unitFullMissionEngine';
import {
  BATTLE_ROYALE_HOUSES,
  BATTLE_ROYALE_PRESETS,
  getBattleRoyalePreset,
  getDefaultBattleRoyalePresetForSector,
  type BattleRoyaleCombatStats,
  type BattleRoyalePresetId,
  type BattleRoyaleSectionProgress,
} from '../data/battleRoyaleUnitConfig';
import type { SectorId, WeaponSkinId, WrongBounty } from '../types/game';
import {
  recordListeningAttempt,
  type ListeningAnalyticsType,
} from '../utils/antiMemorizeEngine';
import { recordTrueMasteryEvidence } from '../utils/deepMasteryEngine';
import {
  isWeChatMpLearningMode,
  sanitizeTacticalCopyForMp,
} from '../utils/mpCompliance';
import {
  SFX,
  playListeningTrack,
  stopListeningLoop,
  stopSpeech,
} from '../utils/sound';
import {
  IconBolt,
  IconBook,
  IconCheck,
  IconChevronRight,
  IconCrate,
  IconCrosshair,
  IconFlame,
  IconHeadphones,
  IconKey,
  IconPen,
  IconShield,
  IconStarlight,
  IconTrophy,
} from './UiIcons';

const BattleRoyaleUnitMission3D = lazy(() =>
  import('../game3d/BattleRoyaleUnitMission3D').then((m) => ({
    default: m.BattleRoyaleUnitMission3D,
  }))
);

const DRIVABLE_BR_VEHICLES: DeltaVehicleId[] = [
  'armored_buggy',
  'snowmobile',
  'uaz_jeep',
  'main_tank',
];

export interface UnitFullMissionModalProps {
  open: boolean;
  accountId: string;
  initialSectorId?: SectorId;
  passThresholdPct: number;
  speechRate: number;
  timeLimitMinutes?: number;
  weapon?: TacticalWeaponSpec;
  skinId?: WeaponSkinId;
  initialMapId?: DeltaMapId;
  initialWeatherId?: DeltaWeatherId;
  initialVehicleId?: DeltaVehicleId;
  onClose: () => void;
  onCompleteMission: (result: UnitMissionGradeResult) => void;
  onRecordWrongBounties?: (
    bounties: Omit<WrongBounty, 'id' | 'createdAt' | 'defeated'>[]
  ) => void;
}

type ModalStage = 'lobby' | 'runner' | 'report';

const MAX_MISSION_AUDIO_PLAYS = 2;
const REVIEW_SPEED_OPTIONS = [0.8, 1.0, 1.15] as const;
const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

interface ParsedMissionTurn {
  speaker: 'M' | 'F' | 'N';
  label: string;
  text: string;
}

function parseMissionAudioTurns(itemId: string, audioTextEn: string): {
  turns: ParsedMissionTurn[];
  accent: 'US' | 'UK' | null;
  hasNeuralMp3: boolean;
} {
  const entry = getListeningAudioEntry(itemId);
  const accent: 'US' | 'UK' | null = entry ? entry.accent : null;
  const hasNeuralMp3 = Boolean(entry);

  // Parse inline speaker tags (Boy:/Girl:/Man:/Woman:/Mom:/Dad:/Teacher:/Guide:/M:/F:/W:)
  const speakerRe =
    /(?:^|\s)(Boy|Girl|Man|Woman|Mom|Mother|Dad|Father|Teacher|Guide|Student|Waiter|Clerk|Doctor|Host|Speaker|Announcer|Narrator|[MFW])\s*:/gi;
  const matches = Array.from(audioTextEn.matchAll(speakerRe));
  let parsedTurns: ParsedMissionTurn[] = [];

  if (matches.length >= 2) {
    for (let i = 0; i < matches.length; i += 1) {
      const start = (matches[i].index ?? 0) + matches[i][0].length;
      const end =
        i + 1 < matches.length
          ? (matches[i + 1].index ?? audioTextEn.length)
          : audioTextEn.length;
      const rawSpeaker = matches[i][1].toLowerCase();
      const text = audioTextEn.slice(start, end).trim();
      if (!text) continue;
      const speaker: 'M' | 'F' | 'N' =
        rawSpeaker === 'girl' ||
        rawSpeaker === 'woman' ||
        rawSpeaker === 'mom' ||
        rawSpeaker === 'mother' ||
        rawSpeaker === 'f' ||
        rawSpeaker === 'w'
          ? 'F'
          : rawSpeaker === 'boy' ||
              rawSpeaker === 'man' ||
              rawSpeaker === 'dad' ||
              rawSpeaker === 'father' ||
              rawSpeaker === 'm'
            ? 'M'
            : i % 2 === 0
              ? 'F'
              : 'M';
      parsedTurns.push({
        speaker,
        label: matches[i][1],
        text,
      });
    }
  }

  if (parsedTurns.length === 0) {
    // Sentence-split fallback so every sentence is clickable & loopable
    const sentences = audioTextEn
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    parsedTurns =
      sentences.length > 0
        ? sentences.map((s, idx) => ({
            speaker: idx % 2 === 0 ? 'F' : 'M',
            label: `句 ${idx + 1}`,
            text: s,
          }))
        : [{ speaker: 'N', label: '播报', text: audioTextEn }];
  }

  // Enrich parsed turns with manifest speaker tags when aligned
  if (entry && entry.turns.length > 0) {
    parsedTurns = parsedTurns.map((t, idx) => {
      const mTurn = entry.turns[idx];
      if (!mTurn) return t;
      return {
        ...t,
        speaker: mTurn.speaker,
        label:
          t.label.startsWith('句 ')
            ? mTurn.speaker === 'M'
              ? '男声'
              : mTurn.speaker === 'F'
                ? '女声'
                : '播报'
            : t.label,
      };
    });
  }

  return { turns: parsedTurns, accent, hasNeuralMp3 };
}

function classifyMissionListeningType(
  item: UnitMissionQuestionItem,
  turnCount: number
): ListeningAnalyticsType {
  const combined = `${item.prompt} ${item.audioTextEn || ''}`;
  if (/\b(\d+[:.]\d+|\$\d+|yuan|how much|what time|how long|how many|o'clock|price|cost|change)\b/i.test(combined)) {
    return 'number_time_trap';
  }
  if (turnCount <= 2) return 'monologue';
  if (turnCount >= 4) return 'long_dialogue';
  return 'short_dialogue';
}

const PHASE_BRIEFING_ROWS: Array<{
  key: UnitMissionSectionKey;
  label: string;
  mpLabel: string;
  detail: string;
  recommendedMinutes: number;
  points: number;
}> = [
  { key: 'listening', label: '声呐截听', mpLabel: '声呐听辨', detail: '6 节点 × 3 · 限听 2 遍', recommendedMinutes: 15, points: 18 },
  { key: 'grammar', label: '语法破阵', mpLabel: '语法解码', detail: '10 节点 × 2', recommendedMinutes: 10, points: 20 },
  { key: 'cloze', label: '密文补全', mpLabel: '语境补全', detail: '8 节点 × 2', recommendedMinutes: 10, points: 16 },
  { key: 'reading', label: '情报研判', mpLabel: '双篇精读', detail: '8 节点 × 3', recommendedMinutes: 15, points: 24 },
  { key: 'syntax', label: '语篇构装', mpLabel: '语篇构装', detail: '4 节点 × 3', recommendedMinutes: 5, points: 12 },
  { key: 'writing', label: '战地电报', mpLabel: '核心表达', detail: '5 节点 × 2', recommendedMinutes: 5, points: 10 },
];

function formatCountdown(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const mm = Math.floor(safe / 60);
  const ss = safe % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

function renderSectionIcon(key: UnitMissionSectionKey, size = 14, color = 'currentColor') {
  switch (key) {
    case 'listening':
      return <IconHeadphones size={size} color={color} />;
    case 'grammar':
      return <IconBolt size={size} color={color} />;
    case 'cloze':
      return <IconCrate size={size} color={color} />;
    case 'reading':
      return <IconBook size={size} color={color} />;
    case 'syntax':
      return <IconShield size={size} color={color} />;
    case 'writing':
      return <IconPen size={size} color={color} />;
  }
}

function mapSectionToBountySource(
  section: UnitMissionSectionKey
): WrongBounty['sourceType'] {
  if (section === 'listening') return 'listening';
  if (section === 'cloze') return 'cloze';
  if (section === 'reading') return 'reading';
  if (section === 'writing') return 'vocab';
  return 'grammar';
}

interface PassageGroup {
  groupKey: string;
  passageTitle?: string;
  passageBody?: string;
  items: UnitMissionQuestionItem[];
}

function groupItemsByPassage(items: UnitMissionQuestionItem[]): PassageGroup[] {
  const groups: PassageGroup[] = [];
  for (const item of items) {
    const hasPassage = Boolean(item.passageBody && item.passageBody.trim());
    const key = hasPassage
      ? `${item.passageTitle || ''}::${item.passageBody}`
      : `solo::${item.id}`;
    const last = groups[groups.length - 1];
    if (hasPassage && last && last.groupKey === key) {
      last.items.push(item);
    } else {
      groups.push({
        groupKey: key,
        passageTitle: item.passageTitle,
        passageBody: item.passageBody,
        items: [item],
      });
    }
  }
  return groups;
}

export function UnitFullMissionModal(props: UnitFullMissionModalProps) {
  if (!props.open) return null;
  return (
    <UnitFullMissionModalInner
      key={`${props.accountId}:${props.initialSectorId || 'U1'}`}
      {...props}
    />
  );
}

function UnitFullMissionModalInner({
  open,
  accountId,
  initialSectorId = 'U1',
  passThresholdPct,
  speechRate,
  timeLimitMinutes,
  weapon,
  skinId,
  initialMapId,
  initialWeatherId,
  initialVehicleId,
  onClose,
  onCompleteMission,
  onRecordWrongBounties,
}: UnitFullMissionModalProps) {
  const mpLearning = isWeChatMpLearningMode();
  const safeText = useCallback(
    (raw: string) => (mpLearning ? sanitizeTacticalCopyForMp(raw) : raw),
    [mpLearning]
  );

  const resolvedTimeLimitMin = useMemo(() => {
    const raw =
      typeof timeLimitMinutes === 'number' && Number.isFinite(timeLimitMinutes)
        ? timeLimitMinutes
        : loadUnitMissionTimeLimitMin(accountId);
    return Math.max(5, Math.min(120, Math.round(raw)));
  }, [accountId, timeLimitMinutes]);
  const resolvedTimeLimitSec = resolvedTimeLimitMin * 60;

  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );
  const isMobile = viewportWidth < 900;
  const isCompactPhone = viewportWidth <= 430;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => () => stopSpeech(), []);

  const [stage, setStage] = useState<ModalStage>('lobby');
  const [selectedSector, setSelectedSector] = useState<SectorId>(initialSectorId);
  const [overviewNonce, setOverviewNonce] = useState(0);
  const [sessionNonce, setSessionNonce] = useState(1);

  // Battle Royale ("吃鸡搜房") campaign mode, theater preset, weather, vehicle & house overlay state
  const defaultPreset = useMemo(() => {
    if (initialMapId) {
      const matched = BATTLE_ROYALE_PRESETS.find((p) => p.mapId === initialMapId);
      if (matched) return matched;
    }
    return getDefaultBattleRoyalePresetForSector(initialSectorId);
  }, [initialMapId, initialSectorId]);

  const [missionMode, setMissionMode] = useState<'battle_royale' | 'paper'>('battle_royale');
  const [selectedPresetId, setSelectedPresetId] = useState<BattleRoyalePresetId>(defaultPreset.id);
  const [brMapId, setBrMapId] = useState<DeltaMapId>(initialMapId || defaultPreset.mapId);
  const [brWeatherId, setBrWeatherId] = useState<DeltaWeatherId>(
    initialWeatherId || defaultPreset.weatherId
  );
  const [brVehicleId, setBrVehicleId] = useState<DeltaVehicleId>(() => {
    if (
      initialVehicleId === 'armored_buggy' ||
      initialVehicleId === 'snowmobile' ||
      initialVehicleId === 'uaz_jeep' ||
      initialVehicleId === 'main_tank'
    ) {
      return initialVehicleId;
    }
    return defaultPreset.vehicleId;
  });
  const [houseExamOpen, setHouseExamOpen] = useState(false);
  const [brCombatStats, setBrCombatStats] = useState<BattleRoyaleCombatStats | null>(null);
  const manualPresetChosenRef = useRef(false);

  const applyBattleRoyalePreset = useCallback((presetId: BattleRoyalePresetId, isManual = true) => {
    const p = getBattleRoyalePreset(presetId);
    if (isManual) manualPresetChosenRef.current = true;
    setSelectedPresetId(p.id);
    setBrMapId(p.mapId);
    setBrWeatherId(p.weatherId);
    setBrVehicleId(p.vehicleId);
  }, []);

  // Active runner state
  const [paper, setPaper] = useState<UnitFullMissionPaper | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [flaggedIds, setFlaggedIds] = useState<string[]>([]);
  const [audioPlayCounts, setAudioPlayCounts] = useState<Record<string, number>>({});
  const [currentSectionIdx, setCurrentSectionIdx] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [gridDrawerOpen, setGridDrawerOpen] = useState(false);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [collapsedPassages, setCollapsedPassages] = useState<Record<string, boolean>>({});

  // Final debrief report state (unlimited replay + speed control!)
  const [gradeResult, setGradeResult] = useState<UnitMissionGradeResult | null>(null);
  const [reportFilter, setReportFilter] = useState<'wrong' | 'listening' | 'all'>('wrong');
  const [reviewListenSpeed, setReviewListenSpeed] = useState<number>(() =>
    speechRate <= 0.85 ? 0.8 : speechRate >= 1.08 ? 1.15 : 1.0
  );
  const [expandedReviewIds, setExpandedReviewIds] = useState<Record<string, boolean>>({});
  const [reviewPlayingItemId, setReviewPlayingItemId] = useState<string | null>(null);
  const [reviewActiveTurnIdx, setReviewActiveTurnIdx] = useState<number>(-1);
  const [reviewLoopTarget, setReviewLoopTarget] = useState<{ itemId: string; turnIdx: number } | null>(null);
  const [authenticityReport, setAuthenticityReport] = useState<{
    credibilityPct: number;
    fastGuessCount: number;
    totalChecked: number;
    variantLabel: string;
  } | null>(null);

  const itemResponseMsRef = useRef<Record<string, number>>({});
  const lastActionAtRef = useRef<number>(0);

  const nextLockedSecret = useMemo(() => {
    void overviewNonce;
    return getNextLockedSecretGem(accountId);
  }, [accountId, overviewNonce]);

  const chimeTimerRef = useRef<number | null>(null);
  const clearAllMissionAudio = useCallback(() => {
    if (chimeTimerRef.current !== null) {
      window.clearTimeout(chimeTimerRef.current);
      chimeTimerRef.current = null;
    }
    stopListeningLoop();
    stopSpeech();
    setReviewPlayingItemId(null);
    setReviewActiveTurnIdx(-1);
    setReviewLoopTarget(null);
  }, []);

  useEffect(() => () => clearAllMissionAudio(), [clearAllMissionAudio]);

  const runnerScrollRef = useRef<HTMLDivElement | null>(null);
  const autoSubmittedRef = useRef(false);
  const warnedCriticalRef = useRef(false);
  const answersRef = useRef(answers);
  const flaggedRef = useRef(flaggedIds);
  const audioPlayCountsRef = useRef(audioPlayCounts);
  const sectionIdxRef = useRef(currentSectionIdx);
  const elapsedRef = useRef(elapsedSec);
  const paperRef = useRef(paper);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);
  useEffect(() => {
    flaggedRef.current = flaggedIds;
  }, [flaggedIds]);
  useEffect(() => {
    audioPlayCountsRef.current = audioPlayCounts;
  }, [audioPlayCounts]);
  useEffect(() => {
    sectionIdxRef.current = currentSectionIdx;
  }, [currentSectionIdx]);
  useEffect(() => {
    elapsedRef.current = elapsedSec;
  }, [elapsedSec]);
  useEffect(() => {
    paperRef.current = paper;
  }, [paper]);

  const overview = useMemo(
    () => {
      void overviewNonce;
      return getUnitMissionOverview(accountId, passThresholdPct);
    },
    [accountId, passThresholdPct, overviewNonce]
  );

  const selectedDraft: UnitMissionDraft | null = useMemo(() => {
    void overviewNonce;
    return loadUnitMissionDraft(accountId, selectedSector);
  }, [accountId, selectedSector, overviewNonce]);

  const persistCurrentDraft = useCallback(
    (
      nextPaper: UnitFullMissionPaper | null,
      nextAnswers: Record<string, number>,
      nextFlagged: string[],
      nextSecIdx: number,
      nextElapsed: number,
      nextAudioCounts: Record<string, number> = audioPlayCountsRef.current
    ) => {
      if (!nextPaper) return;
      const draftPayload: UnitMissionDraft & { audioPlayCounts?: Record<string, number> } = {
        paper: nextPaper,
        answers: nextAnswers,
        flaggedIds: nextFlagged,
        audioPlayCounts: nextAudioCounts,
        currentSectionIdx: nextSecIdx,
        elapsedSec: nextElapsed,
        savedAt: Date.now(),
      };
      saveUnitMissionDraft(accountId, nextPaper.sectorId, draftPayload);
    },
    [accountId]
  );

  const finalizeAndGrade = useCallback(
    (
      activePaper: UnitFullMissionPaper,
      finalAnswers: Record<string, number>,
      finalElapsedSec: number,
      timedOut = false
    ) => {
      clearAllMissionAudio();
      const graded = gradeUnitFullMission(
        accountId,
        activePaper,
        finalAnswers,
        passThresholdPct,
        finalElapsedSec,
        timedOut
      );
      clearUnitMissionDraft(accountId, activePaper.sectorId);

      // Record Phase 1 listening items into Parent Listening Heatmap analytics
      const listeningSec = activePaper.sections.find((s) => s.key === 'listening');
      if (listeningSec) {
        for (const lItem of listeningSec.items) {
          const chosen = finalAnswers[lItem.id];
          const isCorrect = typeof chosen === 'number' && chosen === lItem.answerIndex;
          const parsed = lItem.audioTextEn
            ? parseMissionAudioTurns(lItem.id, lItem.audioTextEn)
            : { turns: [], accent: null, hasNeuralMp3: false };
          recordListeningAttempt(accountId, {
            taskType: classifyMissionListeningType(lItem, parsed.turns.length),
            correct: isCorrect,
            playsUsed: Math.max(1, audioPlayCountsRef.current[lItem.id] || 1),
            playbackRate: 1.0,
          });
        }
      }

      // v23 Anti-Memorization True Mastery Audit across all answered items
      let fastGuessCount = 0;
      let totalChecked = 0;
      for (const sec of activePaper.sections) {
        const isSpeedSensitive =
          sec.key === 'grammar' || sec.key === 'cloze' || sec.key === 'reading';
        for (const item of sec.items) {
          const chosen = finalAnswers[item.id];
          if (typeof chosen !== 'number') continue;
          totalChecked += 1;
          const isCorrect = chosen === item.answerIndex;
          const ms = itemResponseMsRef.current[item.id];
          const fastGuessFlag =
            isSpeedSensitive && typeof ms === 'number' && ms > 0 && ms < 1500;
          if (fastGuessFlag) fastGuessCount += 1;
          recordTrueMasteryEvidence(accountId, {
            conceptKey: `${activePaper.sectorId}:${sec.key}:${item.id}`,
            conceptLabel: `${activePaper.sectorId} · ${sec.titleChild} #${item.indexInPaper}`,
            modality: 'unit_exam',
            isCorrect,
            responseMs: ms,
            fastGuessFlag,
          });
        }
      }
      const fastRatio = totalChecked > 0 ? fastGuessCount / totalChecked : 0;
      const credibilityPct = Math.max(
        20,
        Math.min(100, Math.round((1 - fastRatio * 0.85) * 100))
      );
      setAuthenticityReport({
        credibilityPct,
        fastGuessCount,
        totalChecked,
        variantLabel: activePaper.variantLabel,
      });

      // Push wrong items to Shadow Bounty Board if callback provided
      if (onRecordWrongBounties && graded.wrongItems.length > 0) {
        const bounties: Omit<WrongBounty, 'id' | 'createdAt' | 'defeated'>[] =
          graded.wrongItems.map(({ item, chosenIndex }) => ({
            sourceType: mapSectionToBountySource(item.section),
            sector: activePaper.sectorId,
            prompt: item.prompt,
            correctAnswer: item.options[item.answerIndex] || '',
            userAnswer:
              chosenIndex >= 0 && item.options[chosenIndex]
                ? item.options[chosenIndex]
                : '未作答',
            ruleOrTip: item.ruleHint
              ? `${item.ruleHint} · ${item.explanation}`
              : item.explanation,
            options: [...item.options],
            rewardCoins: 60,
          }));
        onRecordWrongBounties(bounties);
      }

      setGradeResult(graded);
      setReportFilter(graded.wrongItems.length > 0 ? 'wrong' : 'listening');
      setExpandedReviewIds({});
      setConfirmSubmitOpen(false);
      setGridDrawerOpen(false);
      setStage('report');
      setOverviewNonce((n) => n + 1);
      if (graded.record.passed) {
        SFX.extractSuccess();
      } else {
        SFX.click();
      }
      onCompleteMission(graded);
    },
    [accountId, clearAllMissionAudio, passThresholdPct, onCompleteMission, onRecordWrongBounties]
  );

  // 1-second live tactical countdown + 5-second auto-draft checkpoint while in runner stage
  useEffect(() => {
    if (!open || stage !== 'runner' || !paper) return;
    autoSubmittedRef.current = false;
    warnedCriticalRef.current = false;

    const timer = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 1;
        const limit = paperRef.current?.timeLimitSec || resolvedTimeLimitSec;
        const left = Math.max(0, limit - next);
        if (left === 60 && !warnedCriticalRef.current) {
          warnedCriticalRef.current = true;
          SFX.radioBeep();
        }
        if (next % 5 === 0 && paperRef.current) {
          persistCurrentDraft(
            paperRef.current,
            answersRef.current,
            flaggedRef.current,
            sectionIdxRef.current,
            next,
            audioPlayCountsRef.current
          );
        }
        if (next >= limit && !autoSubmittedRef.current && paperRef.current) {
          autoSubmittedRef.current = true;
          const active = paperRef.current;
          window.setTimeout(() => {
            finalizeAndGrade(active, answersRef.current, limit, true);
          }, 0);
        }
        return Math.min(limit, next);
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [open, stage, paper, resolvedTimeLimitSec, persistCurrentDraft, finalizeAndGrade]);

  // Escape key closes modal safely (auto-saves draft including audioPlayCounts if running)
  const handleSafeClose = useCallback(() => {
    clearAllMissionAudio();
    if (stage === 'runner' && paperRef.current) {
      persistCurrentDraft(
        paperRef.current,
        answersRef.current,
        flaggedRef.current,
        sectionIdxRef.current,
        elapsedRef.current,
        audioPlayCountsRef.current
      );
    }
    onClose();
  }, [clearAllMissionAudio, stage, persistCurrentDraft, onClose]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmSubmitOpen) {
          setConfirmSubmitOpen(false);
        } else if (gridDrawerOpen) {
          setGridDrawerOpen(false);
        } else if (houseExamOpen) {
          clearAllMissionAudio();
          setHouseExamOpen(false);
        } else if (stage === 'runner' && missionMode === 'battle_royale') {
          // Esc exits pointer lock in 3D without closing the entire campaign modal
          return;
        } else {
          handleSafeClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, confirmSubmitOpen, gridDrawerOpen, houseExamOpen, stage, missionMode, clearAllMissionAudio, handleSafeClose]);

  const startFreshMission = useCallback(
    (sectorId: SectorId, nextNonce?: number) => {
      SFX.click();
      clearAllMissionAudio();
      itemResponseMsRef.current = {};
      lastActionAtRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
      setAuthenticityReport(null);
      const useNonce = nextNonce ?? sessionNonce + 1;
      setSessionNonce(useNonce);
      clearUnitMissionDraft(accountId, sectorId);
      const nextPaper = generateUnitFullMission(
        accountId,
        sectorId,
        useNonce,
        resolvedTimeLimitSec
      );
      setPaper(nextPaper);
      setAnswers({});
      setFlaggedIds([]);
      setAudioPlayCounts({});
      setCurrentSectionIdx(0);
      setElapsedSec(0);
      setCollapsedPassages({});
      setGridDrawerOpen(false);
      setConfirmSubmitOpen(false);
      setHouseExamOpen(false);
      setBrCombatStats(null);
      setGradeResult(null);
      setStage('runner');
      persistCurrentDraft(nextPaper, {}, [], 0, 0, {});
      setOverviewNonce((n) => n + 1);
      window.setTimeout(() => {
        runnerScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
      }, 0);
    },
    [accountId, clearAllMissionAudio, sessionNonce, resolvedTimeLimitSec, persistCurrentDraft]
  );

  const resumeSavedDraft = useCallback(
    (draft: UnitMissionDraft) => {
      SFX.click();
      stopSpeech();
      itemResponseMsRef.current = {};
      lastActionAtRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
      setAuthenticityReport(null);
      const savedCounts =
        (draft as UnitMissionDraft & { audioPlayCounts?: Record<string, number> })
          .audioPlayCounts || {};
      setPaper(draft.paper);
      setAnswers(draft.answers || {});
      setFlaggedIds(draft.flaggedIds || []);
      setAudioPlayCounts(savedCounts);
      setCurrentSectionIdx(
        Math.max(0, Math.min(draft.paper.sections.length - 1, draft.currentSectionIdx || 0))
      );
      setElapsedSec(draft.elapsedSec || 0);
      setCollapsedPassages({});
      setGridDrawerOpen(false);
      setConfirmSubmitOpen(false);
      setHouseExamOpen(false);
      setBrCombatStats(null);
      setGradeResult(null);
      setStage('runner');
      window.setTimeout(() => {
        runnerScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
      }, 0);
    },
    []
  );

  // Strict 2-play cap at 1.0x speed during active mission with warm Ding-Dong chime + Studio Neural MP3!
  const handlePlayMissionAudio = useCallback(
    (itemId: string, audioTextEn: string) => {
      const used = audioPlayCountsRef.current[itemId] || 0;
      if (used >= MAX_MISSION_AUDIO_PLAYS) {
        SFX.click();
        return;
      }
      const nextCounts = { ...audioPlayCountsRef.current, [itemId]: used + 1 };
      audioPlayCountsRef.current = nextCounts;
      setAudioPlayCounts(nextCounts);
      persistCurrentDraft(
        paperRef.current,
        answersRef.current,
        flaggedRef.current,
        sectionIdxRef.current,
        elapsedRef.current,
        nextCounts
      );
      clearAllMissionAudio();
      SFX.examChime();
      const parsed = parseMissionAudioTurns(itemId, audioTextEn);
      chimeTimerRef.current = window.setTimeout(() => {
        chimeTimerRef.current = null;
        playListeningTrack(itemId, parsed.turns, { rate: 1.0 });
      }, 420);
    },
    [clearAllMissionAudio, persistCurrentDraft]
  );

  const handlePlayReviewFull = useCallback(
    (itemId: string, audioTextEn: string) => {
      clearAllMissionAudio();
      const parsed = parseMissionAudioTurns(itemId, audioTextEn);
      setReviewPlayingItemId(itemId);
      setReviewActiveTurnIdx(0);
      playListeningTrack(itemId, parsed.turns, {
        rate: reviewListenSpeed,
        onTurnStart: (idx) => setReviewActiveTurnIdx(idx),
        onEnd: () => {
          setReviewPlayingItemId(null);
          setReviewActiveTurnIdx(-1);
        },
      });
    },
    [clearAllMissionAudio, reviewListenSpeed]
  );

  const handlePlayReviewSingleTurn = useCallback(
    (itemId: string, audioTextEn: string, turnIdx: number) => {
      clearAllMissionAudio();
      const parsed = parseMissionAudioTurns(itemId, audioTextEn);
      setReviewPlayingItemId(itemId);
      setReviewActiveTurnIdx(turnIdx);
      playListeningTrack(itemId, parsed.turns, {
        rate: reviewListenSpeed,
        startTurnIndex: turnIdx,
        stopAfterTurnIndex: turnIdx,
        onTurnStart: (idx) => setReviewActiveTurnIdx(idx),
        onEnd: () => {
          setReviewPlayingItemId(null);
          setReviewActiveTurnIdx(-1);
        },
      });
    },
    [clearAllMissionAudio, reviewListenSpeed]
  );

  const handleToggleReviewLoopTurn = useCallback(
    (itemId: string, audioTextEn: string, turnIdx: number) => {
      const isSame = reviewLoopTarget?.itemId === itemId && reviewLoopTarget?.turnIdx === turnIdx;
      clearAllMissionAudio();
      if (isSame) return;
      const parsed = parseMissionAudioTurns(itemId, audioTextEn);
      setReviewPlayingItemId(itemId);
      setReviewActiveTurnIdx(turnIdx);
      setReviewLoopTarget({ itemId, turnIdx });
      playListeningTrack(itemId, parsed.turns, {
        rate: reviewListenSpeed,
        loopTurnIndex: turnIdx,
        onTurnStart: (idx) => setReviewActiveTurnIdx(idx),
      });
    },
    [clearAllMissionAudio, reviewListenSpeed, reviewLoopTarget]
  );

  const handleSelectOption = useCallback(
    (itemId: string, optionIdx: number) => {
      SFX.click();
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (lastActionAtRef.current > 0 && itemResponseMsRef.current[itemId] === undefined) {
        const delta = Math.max(100, Math.round(now - lastActionAtRef.current));
        itemResponseMsRef.current[itemId] = delta;
      }
      lastActionAtRef.current = now;
      setAnswers((prev) => {
        const next = { ...prev, [itemId]: optionIdx };
        persistCurrentDraft(
          paperRef.current,
          next,
          flaggedRef.current,
          sectionIdxRef.current,
          elapsedRef.current
        );
        return next;
      });
    },
    [persistCurrentDraft]
  );

  const handleToggleFlag = useCallback(
    (itemId: string) => {
      SFX.click();
      setFlaggedIds((prev) => {
        const exists = prev.includes(itemId);
        const next = exists ? prev.filter((id) => id !== itemId) : [...prev, itemId];
        persistCurrentDraft(
          paperRef.current,
          answersRef.current,
          next,
          sectionIdxRef.current,
          elapsedRef.current
        );
        return next;
      });
    },
    [persistCurrentDraft]
  );

  const handleSwitchSection = useCallback(
    (nextIdx: number) => {
      if (!paperRef.current) return;
      const clamped = Math.max(0, Math.min(paperRef.current.sections.length - 1, nextIdx));
      SFX.click();
      clearAllMissionAudio();
      lastActionAtRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
      setCurrentSectionIdx(clamped);
      persistCurrentDraft(
        paperRef.current,
        answersRef.current,
        flaggedRef.current,
        clamped,
        elapsedRef.current
      );
      runnerScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [clearAllMissionAudio, persistCurrentDraft]
  );

  const handleJumpToQuestion = useCallback(
    (sectionIdx: number, indexInPaper: number) => {
      SFX.click();
      stopSpeech();
      setCurrentSectionIdx(sectionIdx);
      setGridDrawerOpen(false);
      if (missionMode === 'battle_royale') {
        setHouseExamOpen(true);
      }
      persistCurrentDraft(
        paperRef.current,
        answersRef.current,
        flaggedRef.current,
        sectionIdx,
        elapsedRef.current
      );
      window.setTimeout(() => {
        const el = document.getElementById(`mission-q-${indexInPaper}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else {
          runnerScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }, 45);
    },
    [missionMode, persistCurrentDraft]
  );

  const handlePauseAndReturnLobby = useCallback(() => {
    SFX.click();
    stopSpeech();
    if (paperRef.current) {
      persistCurrentDraft(
        paperRef.current,
        answersRef.current,
        flaggedRef.current,
        sectionIdxRef.current,
        elapsedRef.current,
        audioPlayCountsRef.current
      );
    }
    setGridDrawerOpen(false);
    setConfirmSubmitOpen(false);
    setHouseExamOpen(false);
    setStage('lobby');
    setOverviewNonce((n) => n + 1);
  }, [persistCurrentDraft]);

  const handleEnterHouseSection = useCallback(
    (sectionIdx: number) => {
      if (!paperRef.current) return;
      const clamped = Math.max(0, Math.min(paperRef.current.sections.length - 1, sectionIdx));
      clearAllMissionAudio();
      lastActionAtRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
      setCurrentSectionIdx(clamped);
      setHouseExamOpen(true);
      window.setTimeout(() => {
        runnerScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
      }, 20);
    },
    [clearAllMissionAudio]
  );

  const allPaperItems = useMemo(() => {
    if (!paper) return [];
    return paper.sections.flatMap((sec) => sec.items);
  }, [paper]);

  const answeredCount = useMemo(() => {
    return allPaperItems.reduce(
      (acc, item) => (typeof answers[item.id] === 'number' ? acc + 1 : acc),
      0
    );
  }, [allPaperItems, answers]);

  const sectionProgress = useMemo<BattleRoyaleSectionProgress[]>(() => {
    if (!paper) return [];
    return paper.sections.map((sec, idx) => {
      const answered = sec.items.reduce(
        (acc, it) => (typeof answers[it.id] === 'number' ? acc + 1 : acc),
        0
      );
      const total = sec.items.length;
      return {
        sectionIdx: idx,
        answered,
        total,
        cleared: total > 0 && answered >= total,
      };
    });
  }, [paper, answers]);

  const handleRequestBattleRoyaleExtract = useCallback(
    (stats: BattleRoyaleCombatStats) => {
      setBrCombatStats(stats);
      const activePaper = paperRef.current;
      if (!activePaper) return;
      const totalItems = activePaper.sections.reduce((sum, s) => sum + s.items.length, 0);
      const doneItems = Object.keys(answersRef.current).length;
      if (doneItems < totalItems) {
        setConfirmSubmitOpen(true);
      } else {
        finalizeAndGrade(activePaper, answersRef.current, elapsedRef.current);
      }
    },
    [finalizeAndGrade]
  );

  const totalQuestionCount = allPaperItems.length;
  const totalTimeLimitSec = paper ? Math.max(60, paper.timeLimitSec || resolvedTimeLimitSec) : resolvedTimeLimitSec;
  const remainingSec = paper ? Math.max(0, totalTimeLimitSec - elapsedSec) : resolvedTimeLimitSec;
  const remainingPct = Math.max(0, Math.min(100, (remainingSec / Math.max(1, totalTimeLimitSec)) * 100));
  const isTimeCritical = remainingSec <= 60 || remainingPct <= 10;
  const isTimeWarn = !isTimeCritical && (remainingSec <= 300 || remainingPct <= 25);
  const activeSection: UnitMissionSectionSpec | null =
    paper?.sections[currentSectionIdx] ?? null;

  const activeSectionGroups = useMemo(() => {
    if (!activeSection) return [];
    return groupItemsByPassage(activeSection.items);
  }, [activeSection]);

  const selectedSectorSpec = useMemo(
    () => SECTORS.find((s) => s.id === selectedSector) || SECTORS[0],
    [selectedSector]
  );

  const listeningReviewCount = useMemo(() => {
    if (!paper) return 0;
    return paper.sections
      .filter((s) => s.key === 'listening')
      .reduce((sum, s) => sum + s.items.length, 0);
  }, [paper]);

  const reviewRows = useMemo(() => {
    if (!paper || !gradeResult) return [];
    const rows: Array<{
      item: UnitMissionQuestionItem;
      sectionTitle: string;
      chosenIndex: number;
      isCorrect: boolean;
    }> = [];
    for (const sec of paper.sections) {
      for (const item of sec.items) {
        const chosen = typeof answers[item.id] === 'number' ? answers[item.id] : -1;
        const ok = chosen === item.answerIndex;
        if (
          reportFilter === 'all' ||
          (reportFilter === 'listening' && sec.key === 'listening') ||
          (reportFilter === 'wrong' && !ok)
        ) {
          rows.push({
            item,
            sectionTitle: safeText(sec.titleChild),
            chosenIndex: chosen,
            isCorrect: ok,
          });
        }
      }
    }
    return rows;
  }, [paper, gradeResult, answers, reportFilter, safeText]);

  const isBattleRoyaleFullscreen = stage === 'runner' && missionMode === 'battle_royale';
  const activeHouseSpec = BATTLE_ROYALE_HOUSES[currentSectionIdx] || BATTLE_ROYALE_HOUSES[0];

  if (!open) return null;

  return (
    <div
      id="unit-full-mission-modal"
      role="dialog"
      aria-modal="true"
      aria-label={safeText('全单元 100 分完整战役')}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 135,
        background: isBattleRoyaleFullscreen ? '#090D14' : 'rgba(6, 9, 14, 0.92)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: isBattleRoyaleFullscreen ? '0px' : isCompactPhone ? '6px' : '14px',
        boxSizing: 'border-box',
      }}
      onClick={isBattleRoyaleFullscreen ? undefined : handleSafeClose}
    >
      <div
        style={{
          width: isBattleRoyaleFullscreen ? '100%' : 'min(1240px, 100%)',
          height: isBattleRoyaleFullscreen
            ? '100dvh'
            : isCompactPhone
              ? 'calc(100dvh - 12px)'
              : 'min(94dvh, 920px)',
          maxWidth: '100%',
          background: '#090C11',
          border: isBattleRoyaleFullscreen ? 'none' : '1px solid rgba(255, 255, 255, 0.09)',
          borderRadius: isBattleRoyaleFullscreen ? '0px' : isCompactPhone ? '12px' : '14px',
          boxShadow: isBattleRoyaleFullscreen
            ? 'none'
            : '0 24px 64px rgba(0, 0, 0, 0.68), inset 0 1px 0 rgba(255, 255, 255, 0.07)',
          color: '#F4F6FA',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          position: 'relative',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* ==================== STAGE 1: 9-UNIT CAMPAIGN BRIEFING LOBBY ==================== */}
        {stage === 'lobby' && (
          <div
            id="unit-mission-lobby"
            style={{
              display: 'flex',
              flexDirection: 'column',
              height: '100%',
              minHeight: 0,
              overflow: 'hidden',
            }}
          >
            {/* Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                padding: isCompactPhone ? '12px 14px' : '16px 20px',
                background: '#10151E',
                borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                flexShrink: 0,
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <IconTrophy size={18} color="#E2B86B" />
                  <h2
                    style={{
                      margin: 0,
                      fontSize: isCompactPhone ? '15.5px' : '18px',
                      fontWeight: 800,
                      color: '#F4F6FA',
                      letterSpacing: '0.01em',
                    }}
                  >
                    {safeText('全单元 100 分完整战役')}
                  </h2>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      fontFamily: 'var(--font-mono)',
                      fontVariantNumeric: 'tabular-nums',
                      color: '#E2B86B',
                      background: 'rgba(226, 184, 107, 0.12)',
                      border: '1px solid rgba(226, 184, 107, 0.34)',
                      borderRadius: '6px',
                      padding: '2px 8px',
                    }}
                  >
                    已通关 {overview.clearedUnits}/{overview.totalUnits} · 达标线 {passThresholdPct}
                  </span>
                </div>
                <div style={{ fontSize: '12px', color: '#94A3B8', marginTop: '4px' }}>
                  {safeText(
                    `6 阶段 · 41 节点 · 标准行动时限 ${resolvedTimeLimitMin} 分钟 · 声呐限听 2 遍 · 复盘无限精听`
                  )}
                </div>
              </div>

              <button
                id="btn-close-unit-mission"
                type="button"
                onClick={handleSafeClose}
                aria-label="关闭完整战役面板"
                style={{
                  minWidth: '40px',
                  minHeight: '40px',
                  borderRadius: '10px',
                  background: '#161D2A',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  color: '#CBD5E1',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                <X size={17} />
              </button>
            </div>

            {/* Scrollable 9-Unit Grid + Selected Briefing */}
            <div
              style={{
                flex: 1,
                minHeight: 0,
                overflowY: 'auto',
                padding: isCompactPhone ? '12px' : '18px 20px',
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
              }}
            >
              {/* 9-Sector Card Matrix */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: isCompactPhone
                    ? 'repeat(2, minmax(0, 1fr))'
                    : isMobile
                      ? 'repeat(3, minmax(0, 1fr))'
                      : 'repeat(3, minmax(0, 1fr))',
                  gap: isCompactPhone ? '8px' : '10px',
                }}
              >
                {SECTORS.map((sec) => {
                  const stat = overview.bySector[sec.id];
                  const isSelected = sec.id === selectedSector;
                  const cleared = Boolean(stat?.passed);
                  const hasDraft = Boolean(stat?.hasDraft);
                  const bestScore = stat?.bestScore || 0;
                  const attempts = stat?.attempts || 0;

                  return (
                    <button
                      key={sec.id}
                      id={`unit-mission-sector-${sec.id}`}
                      type="button"
                      onClick={() => {
                        SFX.click();
                        setSelectedSector(sec.id);
                        if (!manualPresetChosenRef.current) {
                          applyBattleRoyalePreset(
                            getDefaultBattleRoyalePresetForSector(sec.id).id,
                            false
                          );
                        }
                      }}
                      style={{
                        textAlign: 'left',
                        minWidth: 0,
                        padding: isCompactPhone ? '10px 10px' : '12px 14px',
                        borderRadius: '10px',
                        background: isSelected ? '#161D2A' : '#10151E',
                        border: isSelected
                          ? '1.5px solid #E2B86B'
                          : '1px solid rgba(255, 255, 255, 0.08)',
                        boxShadow: isSelected
                          ? '0 0 0 1px rgba(226, 184, 107, 0.25), inset 0 1px 0 rgba(255, 255, 255, 0.08)'
                          : 'inset 0 1px 0 rgba(255, 255, 255, 0.04)',
                        color: '#F4F6FA',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '6px',
                          width: '100%',
                        }}
                      >
                        <span
                          style={{
                            fontFamily: 'var(--font-mono)',
                            fontSize: '12px',
                            fontWeight: 800,
                            color: isSelected ? '#E2B86B' : '#94A3B8',
                          }}
                        >
                          {sec.id}
                        </span>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            fontSize: '10.5px',
                            fontWeight: 700,
                            color: cleared
                              ? '#34D399'
                              : hasDraft
                                ? '#E2B86B'
                                : '#64748B',
                          }}
                        >
                          <span
                            aria-hidden="true"
                            style={{
                              width: '6px',
                              height: '6px',
                              borderRadius: '999px',
                              background: cleared
                                ? '#34D399'
                                : hasDraft
                                  ? '#E2B86B'
                                  : '#475569',
                            }}
                          />
                          {cleared ? '已达标' : hasDraft ? '可续战' : '待攻克'}
                        </span>
                      </div>

                      <div
                        style={{
                          fontSize: isCompactPhone ? '13px' : '14px',
                          fontWeight: 800,
                          color: '#F4F6FA',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {safeText(sec.unitLabel)}
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'baseline',
                          justifyContent: 'space-between',
                          gap: '6px',
                          marginTop: '2px',
                        }}
                      >
                        <span
                          style={{
                            fontFamily: 'var(--font-mono)',
                            fontVariantNumeric: 'tabular-nums',
                            fontSize: isCompactPhone ? '14px' : '16px',
                            fontWeight: 800,
                            color:
                              attempts === 0
                                ? '#64748B'
                                : cleared
                                  ? '#34D399'
                                  : '#F4F6FA',
                          }}
                        >
                          {attempts > 0 ? `${bestScore}/100` : '-- / 100'}
                        </span>
                        <span style={{ fontSize: '10.5px', color: '#64748B' }}>
                          {attempts > 0 ? `${attempts} 轮战绩` : '首通 +1 密匙'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Selected Sector 6-Phase Mission Briefing Panel */}
              <div
                style={{
                  background: '#10151E',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  borderRadius: '12px',
                  padding: isCompactPhone ? '14px' : '16px 18px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '8px',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: '11px',
                        fontWeight: 700,
                        color: '#E2B86B',
                        letterSpacing: '0.06em',
                        textTransform: 'uppercase',
                      }}
                    >
                      MISSION BRIEFING · {selectedSectorSpec.id}
                    </div>
                    <div style={{ fontSize: '16px', fontWeight: 800, color: '#F4F6FA', marginTop: '2px' }}>
                      {safeText(selectedSectorSpec.tacticalName)}
                    </div>
                  </div>
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '10px',
                      fontSize: '12px',
                      color: '#94A3B8',
                      fontFamily: 'var(--font-mono)',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Clock size={13} color="#E2B86B" /> {formatCountdown(resolvedTimeLimitSec)}
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <IconKey size={13} color="#E2B86B" /> 首通 +1 密匙
                    </span>
                  </div>
                </div>

                {/* 6-Stage Progression Flow Strip (1.Listening -> 2.Grammar -> 3.Cloze -> 4.Reading -> 5.Syntax -> 6.Writing) */}
                <div
                  id="unit-mission-exam-stepper-lobby"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    flexWrap: 'wrap',
                    padding: '9px 11px',
                    borderRadius: '9px',
                    background: '#090D14',
                    border: '1px solid rgba(226, 184, 107, 0.24)',
                  }}
                >
                  {PHASE_BRIEFING_ROWS.map((row, idx) => (
                    <div
                      key={`flow-${row.key}`}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        color: idx === 0 ? '#E2B86B' : '#CBD5E1',
                      }}
                    >
                      <span
                        style={{
                          padding: '2px 7px',
                          borderRadius: '6px',
                          background: idx === 0 ? 'rgba(226, 184, 107, 0.14)' : 'rgba(255, 255, 255, 0.04)',
                          border:
                            idx === 0
                              ? '1px solid rgba(226, 184, 107, 0.42)'
                              : '1px solid rgba(255, 255, 255, 0.07)',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {idx + 1}.{mpLearning ? row.mpLabel : row.label}({row.points}分{idx === 0 ? '·限2遍' : ''})
                      </span>
                      {idx < PHASE_BRIEFING_ROWS.length - 1 && (
                        <span style={{ color: '#475569', fontSize: '11px' }}>→</span>
                      )}
                    </div>
                  ))}
                </div>

                {/* High-Value Clear Reward Preview Banner + Next Hidden Secret Gem Teaser */}
                <div
                  id="unit-mission-reward-preview"
                  style={{
                    padding: '10px 13px',
                    borderRadius: '9px',
                    background: 'rgba(226, 184, 107, 0.1)',
                    border: '1px solid rgba(226, 184, 107, 0.34)',
                    borderLeft: '3px solid #E2B86B',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '8px',
                    }}
                  >
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '12.5px', fontWeight: 800, color: '#F0CF8E' }}>
                      <IconTrophy size={15} color="#E2B86B" />
                      <span>
                        达标 {passThresholdPct} 分必得：+500 {mpLearning ? '星辉积分' : '星币'} · 星穹密匙 ×2 · 单元收复王牌勋章 · 解锁下一战区
                      </span>
                    </div>
                    <span style={{ fontSize: '11px', color: '#CBD5E1', fontFamily: 'var(--font-mono)' }}>
                      按序自第 1 幕声呐截听开打
                    </span>
                  </div>
                  {nextLockedSecret && (
                    <div
                      id="unit-mission-secret-gem-teaser"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '6px',
                        paddingTop: '6px',
                        borderTop: '1px solid rgba(226, 184, 107, 0.2)',
                        fontSize: '12px',
                        color: '#7DD3FC',
                        fontWeight: 700,
                      }}
                    >
                      <span>
                        绝密棱晶解密进度：达标可推进解密「{mpLearning ? nextLockedSecret.spec.mpName : nextLockedSecret.spec.name}」· 需累计收复 {nextLockedSecret.neededClears} 个战区（当前 {nextLockedSecret.currentClears}/{nextLockedSecret.neededClears}）
                      </span>
                      <span
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: '11px',
                          color: '#F0CF8E',
                        }}
                      >
                        {nextLockedSecret.spec.rarityLabel}
                      </span>
                    </div>
                  )}
                </div>

                {/* 3D Battle Royale Mode / Weather / Drivable Vehicle Deployment Panel */}
                <div
                  id="unit-mission-battle-royale-config"
                  style={{
                    padding: isCompactPhone ? '11px' : '13px 14px',
                    borderRadius: '10px',
                    background: '#0B1018',
                    border: '1px solid rgba(56, 189, 248, 0.28)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '8px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                      <Compass size={15} color="#38BDF8" />
                      <strong style={{ fontSize: '13px', color: '#F4F6FA' }}>
                        吃鸡搜房战役部署 · 每进 1 栋 3D 房区即解锁对应单元阶段
                      </strong>
                    </div>

                    <div style={{ display: 'inline-flex', gap: '6px' }}>
                      <button
                        id="btn-mode-battle-royale"
                        type="button"
                        onClick={() => {
                          SFX.click();
                          setMissionMode('battle_royale');
                        }}
                        style={{
                          padding: '5px 10px',
                          borderRadius: '7px',
                          fontSize: '11.5px',
                          fontWeight: 800,
                          cursor: 'pointer',
                          background:
                            missionMode === 'battle_royale'
                              ? 'rgba(56, 189, 248, 0.2)'
                              : '#121926',
                          border:
                            missionMode === 'battle_royale'
                              ? '1px solid #38BDF8'
                              : '1px solid rgba(255, 255, 255, 0.08)',
                          color: missionMode === 'battle_royale' ? '#7DD3FC' : '#94A3B8',
                        }}
                      >
                        3D 吃鸡搜房战役（推荐）
                      </button>
                      <button
                        id="btn-mode-direct-paper"
                        type="button"
                        onClick={() => {
                          SFX.click();
                          setMissionMode('paper');
                        }}
                        style={{
                          padding: '5px 10px',
                          borderRadius: '7px',
                          fontSize: '11.5px',
                          fontWeight: 800,
                          cursor: 'pointer',
                          background:
                            missionMode === 'paper'
                              ? 'rgba(226, 184, 107, 0.18)'
                              : '#121926',
                          border:
                            missionMode === 'paper'
                              ? '1px solid #E2B86B'
                              : '1px solid rgba(255, 255, 255, 0.08)',
                          color: missionMode === 'paper' ? '#F0CF8E' : '#94A3B8',
                        }}
                      >
                        极速纯答卷模式
                      </button>
                    </div>
                  </div>

                  {missionMode === 'battle_royale' && (
                    <>
                      {/* 7 PUBG-Style Battle Royale Theater Cards (Desert / Snow / Island / Jungle / Arctic / Dam / Space) */}
                      <div
                        id="unit-mission-br-preset-grid"
                        style={{
                          display: 'grid',
                          gridTemplateColumns: isCompactPhone
                            ? 'repeat(2, minmax(0, 1fr))'
                            : 'repeat(4, minmax(0, 1fr))',
                          gap: '6px',
                        }}
                      >
                        {BATTLE_ROYALE_PRESETS.map((preset) => {
                          const active = selectedPresetId === preset.id;
                          return (
                            <button
                              key={preset.id}
                              id={`btn-br-preset-${preset.id}`}
                              type="button"
                              onClick={() => {
                                SFX.click();
                                applyBattleRoyalePreset(preset.id, true);
                              }}
                              style={{
                                textAlign: 'left',
                                padding: '7px 9px',
                                borderRadius: '8px',
                                background: active ? '#151E2E' : '#0E141F',
                                border: active
                                  ? `1.5px solid ${preset.accentHex}`
                                  : '1px solid rgba(255, 255, 255, 0.07)',
                                cursor: 'pointer',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '2px',
                                minWidth: 0,
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
                                <span
                                  style={{
                                    fontSize: '10px',
                                    fontWeight: 900,
                                    fontFamily: 'var(--font-mono)',
                                    color: preset.accentHex,
                                  }}
                                >
                                  {preset.modeBadge}
                                </span>
                                {active && (
                                  <span style={{ fontSize: '9.5px', fontWeight: 800, color: '#34D399' }}>
                                    已选
                                  </span>
                                )}
                              </div>
                              <div
                                style={{
                                  fontSize: '11.5px',
                                  fontWeight: 800,
                                  color: '#F4F6FA',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {preset.name}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Dynamic Weather (8) & Drivable Vehicle (4) Quick Strips */}
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '7px',
                          paddingTop: '4px',
                          borderTop: '1px solid rgba(255, 255, 255, 0.06)',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '5px' }}>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              fontSize: '11px',
                              fontWeight: 800,
                              color: '#94A3B8',
                              marginRight: '4px',
                            }}
                          >
                            <CloudRain size={12} color="#38BDF8" /> 动态天气：
                          </span>
                          {DELTA_WEATHERS.map((w) => {
                            const active = brWeatherId === w.id;
                            return (
                              <button
                                key={w.id}
                                id={`btn-br-weather-${w.id}`}
                                type="button"
                                onClick={() => {
                                  SFX.click();
                                  setBrWeatherId(w.id);
                                }}
                                style={{
                                  padding: '3px 8px',
                                  borderRadius: '6px',
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  background: active ? 'rgba(56, 189, 248, 0.18)' : '#111722',
                                  border: active
                                    ? '1px solid #38BDF8'
                                    : '1px solid rgba(255, 255, 255, 0.07)',
                                  color: active ? '#7DD3FC' : '#94A3B8',
                                }}
                              >
                                {w.name}
                              </button>
                            );
                          })}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '5px' }}>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              fontSize: '11px',
                              fontWeight: 800,
                              color: '#94A3B8',
                              marginRight: '4px',
                            }}
                          >
                            <Truck size={12} color="#F59E0B" /> 可驾驶载具：
                          </span>
                          {DRIVABLE_BR_VEHICLES.map((vid) => {
                            const vSpec = getDeltaVehicleSpec(vid);
                            const active = brVehicleId === vid;
                            return (
                              <button
                                key={vid}
                                id={`btn-br-vehicle-${vid}`}
                                type="button"
                                onClick={() => {
                                  SFX.click();
                                  setBrVehicleId(vid);
                                }}
                                style={{
                                  padding: '3px 9px',
                                  borderRadius: '6px',
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  background: active ? 'rgba(245, 158, 11, 0.18)' : '#111722',
                                  border: active
                                    ? `1px solid ${vSpec.accentHex}`
                                    : '1px solid rgba(255, 255, 255, 0.07)',
                                  color: active ? '#FDE68A' : '#94A3B8',
                                }}
                              >
                                {vSpec.name}
                              </button>
                            );
                          })}
                          <span
                            style={{
                              marginLeft: 'auto',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              fontSize: '11px',
                              fontWeight: 700,
                              color: '#6EE7B7',
                            }}
                          >
                            <Users size={12} /> 4 名友军 NPC 支援 · 5 类 11 名敌军 AI + 终圈首领
                          </span>
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* 6-House <=> 6-Phase Structure Chips */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: isCompactPhone
                      ? 'repeat(2, minmax(0, 1fr))'
                      : 'repeat(3, minmax(0, 1fr))',
                    gap: '8px',
                  }}
                >
                  {PHASE_BRIEFING_ROWS.map((row, idx) => {
                    const house = BATTLE_ROYALE_HOUSES[idx];
                    return (
                      <div
                        key={row.key}
                        style={{
                          padding: '8px 10px',
                          borderRadius: '8px',
                          background: '#0C1018',
                          border: '1px solid rgba(255, 255, 255, 0.07)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '6px',
                          minWidth: 0,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                          {renderSectionIcon(row.key, 13, house?.accentHex || '#E2B86B')}
                          <div style={{ minWidth: 0 }}>
                            <div
                              style={{
                                fontSize: '12px',
                                fontWeight: 700,
                                color: '#E2E8F0',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {missionMode === 'battle_royale' && house
                                ? `${house.code} ${house.shortName} · ${mpLearning ? row.mpLabel : row.label}`
                                : `第 ${idx + 1} 幕 · ${mpLearning ? row.mpLabel : row.label}`}
                            </div>
                            <div
                              style={{
                                fontSize: '10.5px',
                                color: missionMode === 'battle_royale' ? '#94A3B8' : '#64748B',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {missionMode === 'battle_royale' && house
                                ? `物资：${house.lootTitle}`
                                : `${row.detail} · 约 ${row.recommendedMinutes}m`}
                            </div>
                          </div>
                        </div>
                        <span
                          style={{
                            fontFamily: 'var(--font-mono)',
                            fontSize: '12px',
                            fontWeight: 800,
                            color: '#CBD5E1',
                            flexShrink: 0,
                          }}
                        >
                          {row.points}分
                        </span>
                      </div>
                    );
                  })}
                </div>

              </div>
            </div>

            {/* Pinned Primary Action Footer (Always visible without scrolling on desktop & mobile) */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '10px',
                padding: isCompactPhone ? '10px 12px' : '12px 20px',
                background: '#10151E',
                borderTop: '1px solid rgba(255, 255, 255, 0.09)',
                flexShrink: 0,
              }}
            >
              <div
                id="unit-mission-lobby-time-badge"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 11px',
                  borderRadius: '8px',
                  background: 'rgba(226, 184, 107, 0.12)',
                  border: '1px solid rgba(226, 184, 107, 0.36)',
                  color: '#E2B86B',
                  fontSize: '12px',
                  fontWeight: 800,
                  fontFamily: 'var(--font-mono)',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <Clock size={14} color="#E2B86B" />
                <span>限时 {resolvedTimeLimitMin} 分钟 · 到时自动锁定结算</span>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  flexWrap: 'wrap',
                  gap: '10px',
                  flex: isCompactPhone ? '1 1 100%' : undefined,
                }}
              >
                {selectedDraft ? (
                  <>
                    <button
                      id="btn-restart-fresh-unit-mission"
                      type="button"
                      className="btn btn-secondary"
                      style={{ minHeight: '44px' }}
                      onClick={() => startFreshMission(selectedSector)}
                    >
                      <RotateCcw size={14} />
                      <span>重开新变式战役</span>
                    </button>
                    <button
                      id="btn-start-unit-mission"
                      type="button"
                      className="btn btn-primary"
                      style={{
                        minHeight: '46px',
                        flex: isCompactPhone ? '1 1 100%' : undefined,
                        justifyContent: 'center',
                      }}
                      onClick={() => resumeSavedDraft(selectedDraft)}
                    >
                      <IconCrosshair size={16} color="#090C11" />
                      <span>
                        {missionMode === 'battle_royale' ? '重返 3D 吃鸡战区' : '继续上次行动'}（已答{' '}
                        {Object.keys(selectedDraft.answers || {}).length}/41 · 剩{' '}
                        {formatCountdown(
                          Math.max(
                            0,
                            (selectedDraft.paper.timeLimitSec || resolvedTimeLimitSec) -
                              (selectedDraft.elapsedSec || 0)
                          )
                        )}
                        ）
                      </span>
                    </button>
                  </>
                ) : (
                  <button
                    id="btn-start-unit-mission"
                    type="button"
                    className="btn btn-primary"
                    style={{
                      minHeight: '46px',
                      width: isCompactPhone ? '100%' : undefined,
                      justifyContent: 'center',
                      whiteSpace: isCompactPhone ? 'normal' : undefined,
                      textAlign: 'center',
                    }}
                    onClick={() => startFreshMission(selectedSector)}
                  >
                    <IconCrosshair size={16} color="#090C11" />
                    <span>
                      {missionMode === 'battle_royale'
                        ? isCompactPhone
                          ? safeText(`空降「${getBattleRoyalePreset(selectedPresetId).name}」搜 6 栋房区`)
                          : safeText(
                              `空降「${getBattleRoyalePreset(selectedPresetId).name}」搜 6 栋房区（41 题 · ${resolvedTimeLimitMin}m）`
                            )
                        : safeText(`发起 100 分完整战役（41 题 · 限时 ${resolvedTimeLimitMin} 分钟）`)}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== STAGE 2: 3D BATTLE ROYALE + 6-HOUSE MISSION RUNNER ==================== */}
        {stage === 'runner' && paper && activeSection && (
          <div
            id="unit-mission-runner"
            style={{
              display: 'flex',
              flexDirection: 'column',
              height: '100%',
              minHeight: 0,
              overflow: 'hidden',
              position: 'relative',
            }}
          >
            {/* Fullscreen 3D Battle Royale House-Looting World (persists state while player breaches houses!) */}
            {missionMode === 'battle_royale' && (
              <div style={{ position: 'absolute', inset: 0, zIndex: 1 }}>
                <Suspense
                  fallback={
                    <div
                      style={{
                        width: '100%',
                        height: '100%',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '10px',
                        background: '#090D14',
                        color: '#E2E8F0',
                        fontSize: '14px',
                        fontWeight: 800,
                      }}
                    >
                      <span>正在空降 3D 吃鸡战区（载具 / 6 栋房区 / 友军与敌军 NPC 装载中）...</span>
                    </div>
                  }
                >
                  <BattleRoyaleUnitMission3D
                    sectorId={paper.sectorId}
                    sectorTitle={safeText(paper.unitTitle)}
                    mapId={brMapId}
                    weatherId={brWeatherId}
                    vehicleId={brVehicleId}
                    weapon={weapon}
                    skinId={skinId}
                    paused={houseExamOpen || confirmSubmitOpen || gridDrawerOpen}
                    remainingSec={remainingSec}
                    totalAnswered={answeredCount}
                    totalItems={totalQuestionCount}
                    sectionProgress={sectionProgress}
                    onEnterHouseSection={handleEnterHouseSection}
                    onRequestExtract={handleRequestBattleRoyaleExtract}
                    onSwitchToDirectPaper={() => {
                      SFX.click();
                      setHouseExamOpen(false);
                      setMissionMode('paper');
                    }}
                    onOpenGridDrawer={() => {
                      SFX.click();
                      setGridDrawerOpen(true);
                    }}
                    onCloseMission={handlePauseAndReturnLobby}
                  />
                </Suspense>
              </div>
            )}

            {/* Exam Section Panel: full view in direct paper mode, or House Intel Breach Overlay when inside a 3D house */}
            {(missionMode === 'paper' || houseExamOpen) && (
              <div
                id={missionMode === 'battle_royale' ? 'battle-royale-house-exam-overlay' : undefined}
                style={
                  missionMode === 'battle_royale'
                    ? {
                        position: 'absolute',
                        inset: 0,
                        zIndex: 30,
                        background: 'rgba(6, 9, 14, 0.84)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: isCompactPhone ? '6px' : '16px',
                        boxSizing: 'border-box',
                      }
                    : {
                        display: 'flex',
                        flexDirection: 'column',
                        height: '100%',
                        minHeight: 0,
                        overflow: 'hidden',
                      }
                }
              >
                <div
                  style={
                    missionMode === 'battle_royale'
                      ? {
                          width: 'min(1120px, 100%)',
                          height: isCompactPhone ? 'calc(100dvh - 12px)' : 'min(94dvh, 880px)',
                          background: '#090C11',
                          border: `1.5px solid ${activeHouseSpec.accentHex}`,
                          borderRadius: isCompactPhone ? '12px' : '14px',
                          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.78)',
                          display: 'flex',
                          flexDirection: 'column',
                          minHeight: 0,
                          overflow: 'hidden',
                        }
                      : {
                          display: 'flex',
                          flexDirection: 'column',
                          height: '100%',
                          minHeight: 0,
                          overflow: 'hidden',
                        }
                  }
                >
                  {/* Battle Royale House Breach Header */}
                  {missionMode === 'battle_royale' && (
                    <div
                      id="battle-royale-house-banner"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '8px',
                        padding: isCompactPhone ? '9px 12px' : '10px 18px',
                        background: 'rgba(13, 21, 34, 0.96)',
                        borderBottom: `1px solid ${activeHouseSpec.accentHex}66`,
                        flexShrink: 0,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                        <DoorOpen size={16} color={activeHouseSpec.accentHex} />
                        <span
                          style={{
                            padding: '2px 7px',
                            borderRadius: '6px',
                            background: `${activeHouseSpec.accentHex}22`,
                            border: `1px solid ${activeHouseSpec.accentHex}66`,
                            color: activeHouseSpec.accentHex,
                            fontSize: '11px',
                            fontWeight: 900,
                            fontFamily: 'var(--font-mono)',
                          }}
                        >
                          {activeHouseSpec.code}
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: '13.5px', fontWeight: 900, color: '#F8FAFC' }}>
                            正在搜刮：{activeHouseSpec.name}（{activeHouseSpec.phaseLabel} · {activeHouseSpec.points}分）
                          </div>
                          <div style={{ fontSize: '11px', fontWeight: 700, color: '#6EE7B7' }}>
                            完成本房区全部节点可打包「{activeHouseSpec.lootTitle}」（{activeHouseSpec.lootBonusText}）
                          </div>
                        </div>
                      </div>
                      <button
                        id="btn-br-return-3d-top"
                        type="button"
                        onClick={() => {
                          SFX.click();
                          clearAllMissionAudio();
                          setHouseExamOpen(false);
                        }}
                        style={{
                          padding: '7px 14px',
                          borderRadius: '9px',
                          background: '#10B981',
                          border: 'none',
                          color: '#090D14',
                          fontSize: '12.5px',
                          fontWeight: 900,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                        }}
                      >
                        <MapPin size={14} />
                        <span>打包物资返回 3D 战场</span>
                      </button>
                    </div>
                  )}

            {/* Prominent Sticky Countdown Banner (.mission-timer-bar) */}
            <div
              id="unit-mission-timer-bar"
              className={`mission-timer-bar ${
                isTimeCritical ? 'is-critical' : isTimeWarn ? 'is-warn' : ''
              }`}
              role="timer"
              aria-live={isTimeCritical ? 'assertive' : 'off'}
              style={{
                position: 'sticky',
                top: 0,
                zIndex: 20,
                flexShrink: 0,
                padding: isCompactPhone ? '8px 12px 6px' : '9px 18px 7px',
                background: isTimeCritical
                  ? 'rgba(136, 19, 55, 0.38)'
                  : isTimeWarn
                    ? 'rgba(120, 53, 15, 0.36)'
                    : '#0D121B',
                borderBottom: isTimeCritical
                  ? '1px solid rgba(251, 113, 133, 0.62)'
                  : isTimeWarn
                    ? '1px solid rgba(245, 158, 11, 0.56)'
                    : '1px solid rgba(226, 184, 107, 0.28)',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                  <Clock
                    size={16}
                    color={isTimeCritical ? '#FB7185' : isTimeWarn ? '#FBBF24' : '#E2B86B'}
                  />
                  <span
                    id="unit-mission-timer"
                    className="mission-timer-readout"
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontVariantNumeric: 'tabular-nums',
                      fontSize: isCompactPhone ? '16px' : '18px',
                      fontWeight: 900,
                      letterSpacing: '0.02em',
                      color: isTimeCritical ? '#FDA4AF' : isTimeWarn ? '#FDE68A' : '#F4F6FA',
                    }}
                  >
                    剩余 {formatCountdown(remainingSec)}
                    <span
                      style={{
                        fontSize: '12px',
                        fontWeight: 600,
                        color: '#94A3B8',
                        marginLeft: '6px',
                      }}
                    >
                      / {formatCountdown(totalTimeLimitSec)}
                    </span>
                  </span>
                </div>

                <span
                  className="mission-timer-status"
                  style={{
                    fontSize: isCompactPhone ? '11.5px' : '12.5px',
                    fontWeight: 800,
                    color: isTimeCritical ? '#FDA4AF' : isTimeWarn ? '#FCD34D' : '#E2B86B',
                  }}
                >
                  {isTimeCritical
                    ? '最后 60 秒 · 到时自动锁定结算'
                    : isTimeWarn
                      ? `剩余不足 ${Math.max(1, Math.ceil(remainingSec / 60))} 分钟 · 请抓紧核对`
                      : '限时作战进行中 · 到时自动锁定结算'}
                </span>
              </div>

              <div
                className="mission-timer-progress"
                style={{
                  height: '4px',
                  borderRadius: '99px',
                  background: 'rgba(255, 255, 255, 0.08)',
                  overflow: 'hidden',
                }}
              >
                <div
                  className="mission-timer-progress-fill"
                  style={{
                    width: `${remainingPct}%`,
                    height: '100%',
                    borderRadius: '99px',
                    background: isTimeCritical
                      ? '#FB7185'
                      : isTimeWarn
                        ? '#F59E0B'
                        : '#E2B86B',
                    transition: 'width 0.8s linear',
                  }}
                />
              </div>
            </div>

            {/* Top Command Bar */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                padding: isCompactPhone ? '9px 12px' : '10px 18px',
                background: '#10151E',
                borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                flexShrink: 0,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: '12px',
                    fontWeight: 800,
                    color: '#E2B86B',
                    padding: '3px 7px',
                    borderRadius: '6px',
                    background: 'rgba(226, 184, 107, 0.12)',
                    border: '1px solid rgba(226, 184, 107, 0.34)',
                    flexShrink: 0,
                  }}
                >
                  {paper.sectorId}
                </span>
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: isCompactPhone ? '13.5px' : '15px',
                      fontWeight: 800,
                      color: '#F4F6FA',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {safeText(paper.unitTitle)}
                  </div>
                  <div style={{ fontSize: '11px', color: '#94A3B8' }}>
                    {safeText(paper.variantLabel)} · 已答 {answeredCount}/{totalQuestionCount}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                {/* 41-Question Tactical Grid Drawer Toggle */}
                <button
                  id="btn-toggle-mission-grid"
                  type="button"
                  onClick={() => {
                    SFX.click();
                    setGridDrawerOpen((v) => !v);
                  }}
                  style={{
                    minHeight: '38px',
                    padding: '0 10px',
                    borderRadius: '8px',
                    background: gridDrawerOpen ? 'rgba(226, 184, 107, 0.16)' : '#161D2A',
                    border: gridDrawerOpen
                      ? '1px solid #E2B86B'
                      : '1px solid rgba(255, 255, 255, 0.09)',
                    color: gridDrawerOpen ? '#E2B86B' : '#CBD5E1',
                    fontSize: '12px',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    cursor: 'pointer',
                  }}
                >
                  <Grid size={14} />
                  <span>{isCompactPhone ? `${answeredCount}/${totalQuestionCount}` : '41 题总览卡'}</span>
                </button>

                {/* Switch back to 3D Battle Royale when in direct paper mode */}
                {missionMode === 'paper' && (
                  <button
                    id="btn-paper-switch-to-br"
                    type="button"
                    onClick={() => {
                      SFX.click();
                      setHouseExamOpen(false);
                      setMissionMode('battle_royale');
                    }}
                    style={{
                      minHeight: '38px',
                      padding: '0 10px',
                      borderRadius: '8px',
                      background: 'rgba(56, 189, 248, 0.14)',
                      border: '1px solid rgba(56, 189, 248, 0.45)',
                      color: '#7DD3FC',
                      fontSize: '12px',
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                  >
                    <Compass size={13} />
                    <span>切回 3D 吃鸡战区</span>
                  </button>
                )}

                {/* Save & Pause */}
                <button
                  id="btn-pause-save-mission"
                  type="button"
                  onClick={handlePauseAndReturnLobby}
                  style={{
                    minHeight: '38px',
                    padding: '0 10px',
                    borderRadius: '8px',
                    background: '#161D2A',
                    border: '1px solid rgba(255, 255, 255, 0.09)',
                    color: '#94A3B8',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  暂存退出
                </button>
              </div>
            </div>

            {/* 6-Stage Final-Flow Progression Stepper (#unit-mission-exam-stepper) */}
            <div
              id="unit-mission-exam-stepper"
              className="v13-underline-tabs"
              role="tablist"
              aria-label="6 阶段战役进度条"
              style={{
                padding: isCompactPhone ? '0 10px' : '0 18px',
                background: '#0C1018',
                borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                overflowX: 'auto',
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              {paper.sections.map((sec, sIdx) => {
                const secDone = sec.items.filter((it) => typeof answers[it.id] === 'number').length;
                const allDone = secDone === sec.items.length && sec.items.length > 0;
                const active = sIdx === currentSectionIdx;
                const briefMeta = PHASE_BRIEFING_ROWS.find((r) => r.key === sec.key);
                const shortLabel = briefMeta
                  ? mpLearning
                    ? briefMeta.mpLabel
                    : briefMeta.label
                  : safeText(sec.titleChild);
                const pts = briefMeta?.points ?? sec.maxScore;
                return (
                  <div key={sec.key} style={{ display: 'inline-flex', alignItems: 'center', flexShrink: 0 }}>
                    <button
                      id={`btn-mission-phase-${sec.key}`}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={`v13-underline-tab ${active ? 'active' : ''}`}
                      onClick={() => handleSwitchSection(sIdx)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        whiteSpace: 'nowrap',
                        flexShrink: 0,
                        padding: isCompactPhone ? '10px 8px' : '11px 11px',
                        fontSize: isCompactPhone ? '11.8px' : '12.5px',
                        fontWeight: active ? 800 : 600,
                        color: active ? '#F4F6FA' : allDone ? '#A7F3D0' : '#94A3B8',
                        borderBottom: active
                          ? '2px solid #E2B86B'
                          : allDone
                            ? '2px solid rgba(52, 211, 153, 0.45)'
                            : '2px solid transparent',
                        background: 'transparent',
                        borderTop: 'none',
                        borderLeft: 'none',
                        borderRight: 'none',
                        cursor: 'pointer',
                      }}
                    >
                      {allDone ? (
                        <IconCheck size={13} color="#34D399" />
                      ) : (
                        renderSectionIcon(sec.key, 13, active ? '#E2B86B' : '#64748B')
                      )}
                      <span>
                        {sIdx + 1}.{shortLabel}
                      </span>
                      <span
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontVariantNumeric: 'tabular-nums',
                          fontSize: '10.8px',
                          color: allDone ? '#34D399' : active ? '#E2B86B' : '#64748B',
                        }}
                      >
                        ({pts}分{sIdx === 0 ? '·限2遍' : ''}) {secDone}/{sec.items.length}
                      </span>
                    </button>
                    {sIdx < paper.sections.length - 1 && (
                      <span aria-hidden="true" style={{ color: '#334155', fontSize: '11px', padding: '0 2px' }}>
                        →
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Phase 1 Strict 2-Play Blind Listening Status Bar */}
            {activeSection.key === 'listening' && (
              <div
                id="unit-mission-listening-rule-bar"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '8px',
                  padding: isCompactPhone ? '8px 12px' : '9px 18px',
                  background: '#10151E',
                  borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
                  flexShrink: 0,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span
                    style={{
                      padding: '4px 9px',
                      borderRadius: '7px',
                      background: 'rgba(226, 184, 107, 0.14)',
                      border: '1px solid rgba(226, 184, 107, 0.42)',
                      color: '#E2B86B',
                      fontSize: '12px',
                      fontWeight: 800,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                  >
                    <EyeOff size={13} />
                    <span>声呐限听 2 遍 · 1.0× 原速盲听</span>
                  </span>
                  <span style={{ fontSize: '11.5px', color: '#94A3B8' }}>
                    作答中严格隐藏原文并限播 2 遍（断点严守遍数），结算战报复盘后开放无限次调速精听与双语原文
                  </span>
                </div>
              </div>
            )}

            {/* Main Scrollable Stage Content */}
            <div
              ref={runnerScrollRef}
              style={{
                flex: 1,
                minHeight: 0,
                overflowY: 'auto',
                padding: isCompactPhone ? '12px' : '18px 20px',
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
              }}
            >
              {/* Phase Header Banner */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  flexWrap: 'wrap',
                  paddingBottom: '8px',
                  borderBottom: '1px solid rgba(255, 255, 255, 0.07)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {renderSectionIcon(activeSection.key, 16, '#E2B86B')}
                  <strong style={{ fontSize: '15px', color: '#F4F6FA' }}>
                    Phase {currentSectionIdx + 1} · {safeText(activeSection.titleChild)}
                  </strong>
                </div>
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: '12px',
                    color: '#94A3B8',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  共 {activeSection.items.length} 题 · 建议{' '}
                  {(activeSection as UnitMissionSectionSpec & { recommendedMinutes?: number })
                    .recommendedMinutes ??
                    PHASE_BRIEFING_ROWS.find((r) => r.key === activeSection.key)
                      ?.recommendedMinutes ??
                    10}{' '}
                  分钟 · 本阶段满分 {activeSection.maxScore}
                </span>
              </div>

              {/* Render Grouped Passages (Split-Pane on Desktop, Collapsible Accordion on Mobile) OR Single-Column Cards */}
              {activeSectionGroups.map((group, gIdx) => {
                const hasPassage = Boolean(group.passageBody && group.passageBody.trim());
                const isCollapsed = Boolean(collapsedPassages[group.groupKey]);

                const renderQuestionCard = (item: UnitMissionQuestionItem) => {
                  const chosen = answers[item.id];
                  const isFlagged = flaggedIds.includes(item.id);
                  const playsUsed = audioPlayCounts[item.id] || 0;
                  const playsLeft = Math.max(0, MAX_MISSION_AUDIO_PLAYS - playsUsed);
                  const audioLocked = playsLeft <= 0;
                  return (
                    <div
                      key={item.id}
                      id={`mission-q-${item.indexInPaper}`}
                      style={{
                        background: '#10151E',
                        border: isFlagged
                          ? '1px solid rgba(226, 184, 107, 0.45)'
                          : '1px solid rgba(255, 255, 255, 0.08)',
                        borderRadius: '11px',
                        padding: isCompactPhone ? '12px' : '14px 16px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px',
                        minWidth: 0,
                      }}
                    >
                      {/* Question Header Row */}
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '8px',
                          flexWrap: 'wrap',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                          <span
                            style={{
                              fontFamily: 'var(--font-mono)',
                              fontSize: '12px',
                              fontWeight: 800,
                              color: typeof chosen === 'number' ? '#34D399' : '#E2B86B',
                              background:
                                typeof chosen === 'number'
                                  ? 'rgba(52, 211, 153, 0.12)'
                                  : 'rgba(226, 184, 107, 0.12)',
                              padding: '2px 7px',
                              borderRadius: '6px',
                            }}
                          >
                            #{String(item.indexInPaper).padStart(2, '0')}
                          </span>
                          <span style={{ fontSize: '11.5px', color: '#94A3B8', fontFamily: 'var(--font-mono)' }}>
                            {item.points} 分
                          </span>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          {item.audioTextEn && (() => {
                            const neuralEntry = getListeningAudioEntry(item.id);
                            return (
                              <>
                                {neuralEntry && (
                                  <span className="listen-neural-badge">
                                    真人神经语音 · {neuralEntry.accent}
                                  </span>
                                )}
                                <button
                                  id={`btn-mission-audio-${item.indexInPaper}`}
                                  type="button"
                                  disabled={audioLocked}
                                  onClick={() => handlePlayMissionAudio(item.id, item.audioTextEn!)}
                                  style={{
                                    minHeight: '34px',
                                    padding: '0 10px',
                                    borderRadius: '7px',
                                    background: audioLocked
                                      ? '#161D2A'
                                      : 'rgba(56, 189, 248, 0.12)',
                                    border: audioLocked
                                      ? '1px solid rgba(255, 255, 255, 0.08)'
                                      : '1px solid rgba(56, 189, 248, 0.36)',
                                    color: audioLocked ? '#64748B' : '#7DD3FC',
                                    fontSize: '12px',
                                    fontWeight: 700,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '5px',
                                    cursor: audioLocked ? 'not-allowed' : 'pointer',
                                    opacity: audioLocked ? 0.72 : 1,
                                  }}
                                >
                                  <Volume2 size={13} />
                                  <span>
                                    {audioLocked
                                      ? '已听完 2 遍（结算复盘可无限回听）'
                                      : `播放声呐录音（剩余 ${playsLeft} / ${MAX_MISSION_AUDIO_PLAYS} 遍）`}
                                  </span>
                                </button>
                              </>
                            );
                          })()}

                          <button
                            type="button"
                            onClick={() => handleToggleFlag(item.id)}
                            aria-pressed={isFlagged}
                            style={{
                              minHeight: '34px',
                              padding: '0 9px',
                              borderRadius: '7px',
                              background: isFlagged ? 'rgba(226, 184, 107, 0.16)' : '#161D2A',
                              border: isFlagged
                                ? '1px solid rgba(226, 184, 107, 0.5)'
                                : '1px solid rgba(255, 255, 255, 0.08)',
                              color: isFlagged ? '#E2B86B' : '#94A3B8',
                              fontSize: '11.5px',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              cursor: 'pointer',
                            }}
                          >
                            <Flag size={12} />
                            <span>{isFlagged ? '已标存疑' : '存疑'}</span>
                          </button>
                        </div>
                      </div>

                      {/* Question Prompt */}
                      <div
                        style={{
                          fontSize: isCompactPhone ? '14.5px' : '15.5px',
                          fontWeight: 700,
                          lineHeight: 1.6,
                          color: '#F4F6FA',
                          whiteSpace: 'pre-line',
                        }}
                      >
                        {safeText(item.prompt)}
                      </div>

                      {/* 4-Choice Option Buttons with 28px .opt-keycap */}
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns:
                            isCompactPhone || item.options.some((o) => o.length > 34)
                              ? 'minmax(0, 1fr)'
                              : 'repeat(2, minmax(0, 1fr))',
                          gap: '8px',
                        }}
                      >
                        {item.options.map((optText, optIdx) => {
                          const isSelected = chosen === optIdx;
                          return (
                            <button
                              key={`${item.id}-opt-${optIdx}`}
                              id={`mission-q-${item.indexInPaper}-opt-${optIdx}`}
                              type="button"
                              className={`v13-option-btn ${isSelected ? 'selected' : ''}`}
                              onClick={() => handleSelectOption(item.id, optIdx)}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '10px',
                                minHeight: '46px',
                                padding: '9px 12px',
                                borderRadius: '9px',
                                textAlign: 'left',
                                background: isSelected
                                  ? 'rgba(226, 184, 107, 0.14)'
                                  : '#141B26',
                                border: isSelected
                                  ? '1.5px solid #E2B86B'
                                  : '1px solid rgba(255, 255, 255, 0.08)',
                                color: isSelected ? '#F8FAFC' : '#CBD5E1',
                                fontSize: '13.5px',
                                fontWeight: isSelected ? 700 : 600,
                                cursor: 'pointer',
                                minWidth: 0,
                              }}
                            >
                              <span
                                className="opt-keycap"
                                style={{
                                  width: '28px',
                                  height: '28px',
                                  borderRadius: '7px',
                                  background: isSelected ? '#E2B86B' : '#0C1018',
                                  color: isSelected ? '#090C11' : '#94A3B8',
                                  border: isSelected
                                    ? '1px solid #E2B86B'
                                    : '1px solid rgba(255, 255, 255, 0.1)',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontFamily: 'var(--font-mono)',
                                  fontSize: '12px',
                                  fontWeight: 800,
                                  flexShrink: 0,
                                }}
                              >
                                {OPTION_LETTERS[optIdx]}
                              </span>
                              <span style={{ lineHeight: 1.45, overflowWrap: 'anywhere' }}>
                                {optText}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                };

                if (!hasPassage) {
                  return (
                    <div
                      key={group.groupKey}
                      style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
                    >
                      {group.items.map(renderQuestionCard)}
                    </div>
                  );
                }

                // Passage-backed section (Phase 3 Cloze, Phase 4 Dual Reading A+B, Phase 5 Syntax)
                return (
                  <div
                    key={group.groupKey}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: isMobile
                        ? 'minmax(0, 1fr)'
                        : 'minmax(0, 0.96fr) minmax(0, 1.04fr)',
                      gap: '14px',
                      alignItems: 'start',
                    }}
                  >
                    {/* Passage Card (Sticky Left on Desktop, Collapsible Top Accordion on Mobile) */}
                    <div
                      style={{
                        background: '#10151E',
                        border: '1px solid rgba(255, 255, 255, 0.08)',
                        borderRadius: '11px',
                        padding: isCompactPhone ? '12px' : '15px 17px',
                        position: isMobile ? 'static' : 'sticky',
                        top: isMobile ? undefined : '0',
                        maxHeight: isMobile ? undefined : '62vh',
                        overflowY: isMobile ? undefined : 'auto',
                        minWidth: 0,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '8px',
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <span
                            style={{
                              fontSize: '10.5px',
                              fontWeight: 800,
                              color: '#E2B86B',
                              fontFamily: 'var(--font-mono)',
                              letterSpacing: '0.05em',
                            }}
                          >
                            INTEL DOSSIER {String.fromCharCode(65 + gIdx)}
                          </span>
                          <div
                            style={{
                              fontSize: '14.5px',
                              fontWeight: 800,
                              color: '#F4F6FA',
                              marginTop: '2px',
                            }}
                          >
                            {safeText(group.passageTitle || `语篇 ${String.fromCharCode(65 + gIdx)}`)}
                          </div>
                        </div>

                        {isMobile && (
                          <button
                            type="button"
                            onClick={() =>
                              setCollapsedPassages((prev) => ({
                                ...prev,
                                [group.groupKey]: !prev[group.groupKey],
                              }))
                            }
                            style={{
                              minHeight: '34px',
                              padding: '0 10px',
                              borderRadius: '7px',
                              background: '#161D2A',
                              border: '1px solid rgba(255, 255, 255, 0.1)',
                              color: '#CBD5E1',
                              fontSize: '11.5px',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              cursor: 'pointer',
                              flexShrink: 0,
                            }}
                          >
                            {isCollapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                            <span>{isCollapsed ? '展开原文' : '收起原文'}</span>
                          </button>
                        )}
                      </div>

                      {(!isMobile || !isCollapsed) && (
                        <div
                          style={{
                            marginTop: '10px',
                            paddingTop: '10px',
                            borderTop: '1px solid rgba(255, 255, 255, 0.07)',
                            fontSize: '14px',
                            lineHeight: 1.78,
                            color: '#E2E8F0',
                            whiteSpace: 'pre-line',
                          }}
                        >
                          {group.passageBody}
                        </div>
                      )}
                    </div>

                    {/* Questions belonging to this passage */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', minWidth: 0 }}>
                      {group.items.map(renderQuestionCard)}
                    </div>
                  </div>
                );
              })}

              {/* Crisp Section-Clear Auto-Advance Banner when ALL questions in current stage are answered */}
              {activeSection.items.length > 0 &&
                activeSection.items.every((it) => typeof answers[it.id] === 'number') && (() => {
                  const hasNext = currentSectionIdx + 1 < paper.sections.length;
                  const nextSec = hasNext ? paper.sections[currentSectionIdx + 1] : null;
                  const nextMeta = nextSec
                    ? PHASE_BRIEFING_ROWS.find((r) => r.key === nextSec.key)
                    : null;
                  const nextTitle = nextMeta
                    ? mpLearning
                      ? nextMeta.mpLabel
                      : nextMeta.label
                    : nextSec
                      ? safeText(nextSec.titleChild)
                      : '';
                  return (
                    <div
                      id="unit-mission-section-clear-banner"
                      style={{
                        padding: '13px 16px',
                        borderRadius: '11px',
                        background: 'rgba(45, 212, 138, 0.11)',
                        border: '1px solid rgba(45, 212, 138, 0.42)',
                        borderLeft: '4px solid #2DD48A',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '10px',
                      }}
                    >
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '13.5px', fontWeight: 800, color: '#A7F3D0' }}>
                        <IconCheck size={16} color="#2DD48A" />
                        <span>
                          {hasNext
                            ? `第 ${currentSectionIdx + 1} 幕已全部完成（${activeSection.items.length}/${activeSection.items.length}）！点击立即推进第 ${currentSectionIdx + 2} 幕：${nextTitle}`
                            : `本幕已完成！全部 6 幕进度 ${answeredCount}/${totalQuestionCount}，可立即提交结算！`}
                        </span>
                      </div>
                      {hasNext ? (
                        <button
                          id="btn-mission-auto-next-phase"
                          type="button"
                          className="btn btn-primary btn-sm"
                          style={{ minHeight: '40px', padding: '6px 16px', fontWeight: 800 }}
                          onClick={() => handleSwitchSection(currentSectionIdx + 1)}
                        >
                          立即进入第 {currentSectionIdx + 2} 幕 →
                        </button>
                      ) : (
                        <button
                          id="btn-mission-auto-submit-ready"
                          type="button"
                          className="btn btn-primary btn-sm"
                          style={{ minHeight: '40px', padding: '6px 16px', fontWeight: 800 }}
                          onClick={() => {
                            SFX.click();
                            setConfirmSubmitOpen(true);
                          }}
                        >
                          提交全部战果结算 →
                        </button>
                      )}
                    </div>
                  );
                })()}
            </div>

            {/* Bottom Sticky Action Footer */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                flexWrap: 'wrap',
                padding: isCompactPhone ? '10px 12px' : '12px 18px',
                background: '#10151E',
                borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                flexShrink: 0,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  id="btn-mission-prev-phase"
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={currentSectionIdx === 0}
                  onClick={() => handleSwitchSection(currentSectionIdx - 1)}
                  style={{ minHeight: '42px', opacity: currentSectionIdx === 0 ? 0.45 : 1 }}
                >
                  上一阶段
                </button>
                <button
                  id="btn-mission-next-phase"
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={currentSectionIdx >= paper.sections.length - 1}
                  onClick={() => handleSwitchSection(currentSectionIdx + 1)}
                  style={{
                    minHeight: '42px',
                    opacity: currentSectionIdx >= paper.sections.length - 1 ? 0.45 : 1,
                  }}
                >
                  <span>下一阶段</span>
                  <IconChevronRight size={14} />
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', flex: isCompactPhone ? '1 1 100%' : undefined, justifyContent: 'flex-end' }}>
                {missionMode === 'battle_royale' && (
                  <button
                    id="btn-br-return-3d-bottom"
                    type="button"
                    className="btn btn-secondary"
                    style={{
                      minHeight: '44px',
                      borderColor: 'rgba(16, 185, 129, 0.55)',
                      color: '#6EE7B7',
                    }}
                    onClick={() => {
                      SFX.click();
                      clearAllMissionAudio();
                      setHouseExamOpen(false);
                    }}
                  >
                    <MapPin size={15} />
                    <span>打包物资返回 3D 战场</span>
                  </button>
                )}
                <button
                  id="btn-submit-unit-mission"
                  type="button"
                  className="btn btn-primary"
                  style={{
                    minHeight: '44px',
                    flex: isCompactPhone ? '1 1 100%' : undefined,
                    justifyContent: 'center',
                  }}
                  onClick={() => {
                    SFX.click();
                    if (answeredCount < totalQuestionCount) {
                      setConfirmSubmitOpen(true);
                    } else {
                      finalizeAndGrade(paper, answers, elapsedSec);
                    }
                  }}
                >
                  <IconCheck size={15} color="#090C11" />
                  <span>结束行动并结算 100 分战报</span>
                </button>
              </div>
            </div>
                </div>
              </div>
            )}

            {/* 41-Question Tactical Overview Drawer Overlay */}
            {gridDrawerOpen && (
              <div
                id="unit-mission-grid-drawer"
                style={{
                  position: 'absolute',
                  inset: 0,
                  zIndex: 45,
                  background: 'rgba(6, 9, 14, 0.86)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '14px',
                }}
                onClick={() => setGridDrawerOpen(false)}
              >
                <div
                  style={{
                    width: 'min(640px, 100%)',
                    maxHeight: '84%',
                    background: '#10151E',
                    border: '1px solid rgba(255, 255, 255, 0.12)',
                    borderRadius: '12px',
                    padding: '16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                    overflowY: 'auto',
                  }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div>
                      <strong style={{ fontSize: '15px', color: '#F4F6FA' }}>
                        41 节点作战总览卡（已答 {answeredCount}/{totalQuestionCount}）
                      </strong>
                      <div style={{ display: 'flex', gap: '12px', fontSize: '11.5px', color: '#94A3B8', marginTop: '4px' }}>
                        <span style={{ color: '#34D399' }}>● 已作答</span>
                        <span style={{ color: '#E2B86B' }}>● 存疑标记</span>
                        <span style={{ color: '#64748B' }}>● 未作答</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setGridDrawerOpen(false)}
                      aria-label="关闭总览卡"
                      style={{
                        minWidth: '36px',
                        minHeight: '36px',
                        borderRadius: '8px',
                        background: '#161D2A',
                        border: '1px solid rgba(255, 255, 255, 0.1)',
                        color: '#CBD5E1',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <X size={16} />
                    </button>
                  </div>

                  {paper.sections.map((sec, sIdx) => (
                    <div key={sec.key} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <div style={{ fontSize: '12px', fontWeight: 700, color: '#CBD5E1' }}>
                        {BATTLE_ROYALE_HOUSES[sIdx] ? `${BATTLE_ROYALE_HOUSES[sIdx].code} ${BATTLE_ROYALE_HOUSES[sIdx].shortName} · ` : ''}P{sIdx + 1} · {safeText(sec.titleChild)}（{sec.maxScore} 分）
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {sec.items.map((item) => {
                          const isAns = typeof answers[item.id] === 'number';
                          const isFlg = flaggedIds.includes(item.id);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleJumpToQuestion(sIdx, item.indexInPaper)}
                              style={{
                                width: '38px',
                                height: '38px',
                                borderRadius: '8px',
                                fontFamily: 'var(--font-mono)',
                                fontSize: '12px',
                                fontWeight: 800,
                                cursor: 'pointer',
                                background: isFlg
                                  ? 'rgba(226, 184, 107, 0.2)'
                                  : isAns
                                    ? 'rgba(52, 211, 153, 0.16)'
                                    : '#161D2A',
                                border: isFlg
                                  ? '1.5px solid #E2B86B'
                                  : isAns
                                    ? '1px solid rgba(52, 211, 153, 0.45)'
                                    : '1px solid rgba(255, 255, 255, 0.08)',
                                color: isFlg ? '#E2B86B' : isAns ? '#34D399' : '#94A3B8',
                              }}
                            >
                              {item.indexInPaper}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Unanswered Confirmation Modal Overlay */}
            {confirmSubmitOpen && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  zIndex: 50,
                  background: 'rgba(6, 9, 14, 0.88)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '16px',
                }}
                onClick={() => setConfirmSubmitOpen(false)}
              >
                <div
                  style={{
                    width: 'min(420px, 100%)',
                    background: '#10151E',
                    border: '1px solid rgba(226, 184, 107, 0.42)',
                    borderRadius: '12px',
                    padding: '18px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                  }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#E2B86B' }}>
                    <AlertTriangle size={18} />
                    <strong style={{ fontSize: '15px', color: '#F4F6FA' }}>
                      仍有 {totalQuestionCount - answeredCount} 个节点尚未作答
                    </strong>
                  </div>
                  <div style={{ fontSize: '13px', color: '#94A3B8', lineHeight: 1.6 }}>
                    未作答节点将记 0 分。建议先打开「41 题总览卡」快速补齐，或直接结束行动并结算当前 100 分战报。
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ minHeight: '40px' }}
                      onClick={() => {
                        setConfirmSubmitOpen(false);
                        setGridDrawerOpen(true);
                      }}
                    >
                      打开总览卡补答
                    </button>
                    <button
                      id="btn-confirm-submit-unit-mission"
                      type="button"
                      className="btn btn-primary btn-sm"
                      style={{ minHeight: '40px' }}
                      onClick={() => finalizeAndGrade(paper, answers, elapsedSec)}
                    >
                      确认立即结算战报
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================== STAGE 3: 100-POINT AFTER-ACTION DEBRIEF REPORT ==================== */}
        {stage === 'report' && paper && gradeResult && (
          <div
            id="unit-mission-report"
            style={{
              display: 'flex',
              flexDirection: 'column',
              height: '100%',
              minHeight: 0,
              overflow: 'hidden',
            }}
          >
            {/* Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                padding: isCompactPhone ? '12px 14px' : '14px 20px',
                background: '#10151E',
                borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                flexShrink: 0,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                <IconTrophy
                  size={18}
                  color={gradeResult.record.passed ? '#34D399' : '#E2B86B'}
                />
                <div style={{ minWidth: 0 }}>
                  <strong style={{ fontSize: '15.5px', color: '#F4F6FA' }}>
                    {paper.sectorId} · {safeText(paper.unitTitle)} · 100 分战役战报
                  </strong>
                  <div style={{ fontSize: '11.5px', color: '#94A3B8', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span>
                      {safeText(paper.variantLabel)} · 用时 {formatCountdown(gradeResult.record.elapsedSec)} /{' '}
                      {formatCountdown(paper.timeLimitSec || resolvedTimeLimitSec)}
                    </span>
                    {(gradeResult.record.timedOut ||
                      gradeResult.record.elapsedSec >= (paper.timeLimitSec || resolvedTimeLimitSec)) && (
                      <span
                        id="unit-mission-timeout-pill"
                        style={{
                          fontSize: '10.5px',
                          fontWeight: 800,
                          padding: '1px 7px',
                          borderRadius: '5px',
                          background: 'rgba(251, 113, 133, 0.16)',
                          border: '1px solid rgba(251, 113, 133, 0.42)',
                          color: '#FDA4AF',
                        }}
                      >
                        倒计时归零 · 已自动锁定结算
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSafeClose}
                aria-label="关闭战报"
                style={{
                  minWidth: '38px',
                  minHeight: '38px',
                  borderRadius: '9px',
                  background: '#161D2A',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  color: '#CBD5E1',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Scrollable Report Body */}
            <div
              style={{
                flex: 1,
                minHeight: 0,
                overflowY: 'auto',
                padding: isCompactPhone ? '12px' : '18px 20px',
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
              }}
            >
              {/* Battle Royale Extraction Combat Summary Banner */}
              {brCombatStats && (
                <div
                  id="unit-mission-br-victory-banner"
                  style={{
                    background: 'rgba(6, 46, 36, 0.42)',
                    border: '1px solid rgba(52, 211, 153, 0.46)',
                    borderRadius: '12px',
                    padding: isCompactPhone ? '12px' : '14px 18px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '10px',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '14px', fontWeight: 900, color: '#6EE7B7' }}>
                      {gradeResult.record.passed
                        ? '大吉大利 · 黑鹰满载撤离成功！'
                        : '黑鹰撤离完成 · 战地复盘已生成'}
                    </div>
                    <div style={{ fontSize: '12px', color: '#CBD5E1', marginTop: '3px' }}>
                      战区：{brCombatStats.mapName} · {brCombatStats.weatherName} · 载具：{brCombatStats.vehicleName}
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', fontSize: '12px', fontWeight: 800, fontFamily: 'var(--font-mono)' }}>
                    <span style={{ padding: '4px 9px', borderRadius: '7px', background: 'rgba(16,185,129,0.18)', color: '#6EE7B7' }}>
                      搜刮房区 {brCombatStats.housesCleared}/6
                    </span>
                    <span style={{ padding: '4px 9px', borderRadius: '7px', background: 'rgba(245,158,11,0.18)', color: '#FDE68A' }}>
                      击倒敌军 {brCombatStats.kills}（爆头 {brCombatStats.headshots}）
                    </span>
                    <span style={{ padding: '4px 9px', borderRadius: '7px', background: 'rgba(56,189,248,0.18)', color: '#7DD3FC' }}>
                      友军联动 {brCombatStats.npcTalkedCount}/4 · 驾车 {brCombatStats.vehicleDrivenSec}s
                    </span>
                  </div>
                </div>
              )}

              {/* Hero Score + Reward Summary Card */}
              <div
                style={{
                  background: '#10151E',
                  border: gradeResult.record.passed
                    ? '1px solid rgba(52, 211, 153, 0.42)'
                    : '1px solid rgba(226, 184, 107, 0.42)',
                  borderRadius: '12px',
                  padding: isCompactPhone ? '16px 14px' : '20px 22px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '14px',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span
                      style={{
                        fontSize: '11.5px',
                        fontWeight: 800,
                        padding: '3px 9px',
                        borderRadius: '6px',
                        background: gradeResult.record.passed
                          ? 'rgba(52, 211, 153, 0.14)'
                          : 'rgba(226, 184, 107, 0.14)',
                        color: gradeResult.record.passed ? '#34D399' : '#E2B86B',
                        border: gradeResult.record.passed
                          ? '1px solid rgba(52, 211, 153, 0.36)'
                          : '1px solid rgba(226, 184, 107, 0.36)',
                      }}
                    >
                      {gradeResult.record.passed
                        ? `星域认证达标（≥${gradeResult.record.passThreshold}）`
                        : `距达标线差 ${Math.max(1, gradeResult.record.passThreshold - gradeResult.record.score)} 分`}
                    </span>
                    <span style={{ fontSize: '12px', color: '#94A3B8' }}>
                      失分节点 {gradeResult.record.wrongCount} / {totalQuestionCount}
                    </span>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'baseline',
                      gap: '8px',
                      marginTop: '6px',
                      fontFamily: 'var(--font-mono)',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    <span
                      id="unit-mission-final-score"
                      style={{
                        fontSize: isCompactPhone ? '38px' : '46px',
                        fontWeight: 900,
                        lineHeight: 1,
                        color: '#F4F6FA',
                      }}
                    >
                      {gradeResult.record.score}
                    </span>
                    <span style={{ fontSize: '18px', fontWeight: 700, color: '#64748B' }}>
                      / 100
                    </span>
                  </div>
                </div>

                {/* Reward Strip */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  <div
                    style={{
                      padding: '8px 12px',
                      borderRadius: '9px',
                      background: '#0C1018',
                      border: '1px solid rgba(255, 255, 255, 0.08)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontFamily: 'var(--font-mono)',
                      fontSize: '13px',
                      fontWeight: 800,
                      color: '#E2B86B',
                    }}
                  >
                    <IconStarlight size={14} color="#E2B86B" />
                    <span>+{gradeResult.coinsAwarded.toLocaleString()} 币</span>
                  </div>
                  <div
                    style={{
                      padding: '8px 12px',
                      borderRadius: '9px',
                      background: '#0C1018',
                      border: '1px solid rgba(255, 255, 255, 0.08)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontFamily: 'var(--font-mono)',
                      fontSize: '13px',
                      fontWeight: 800,
                      color: '#34D399',
                    }}
                  >
                    <IconFlame size={14} color="#34D399" />
                    <span>+{gradeResult.xpAwarded} XP</span>
                  </div>
                  {gradeResult.gachaKeysAwarded > 0 && (
                    <div
                      style={{
                        padding: '8px 12px',
                        borderRadius: '9px',
                        background: 'rgba(226, 184, 107, 0.14)',
                        border: '1px solid rgba(226, 184, 107, 0.45)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontFamily: 'var(--font-mono)',
                        fontSize: '13px',
                        fontWeight: 800,
                        color: '#E2B86B',
                      }}
                    >
                      <IconKey size={14} color="#E2B86B" />
                      <span>+{gradeResult.gachaKeysAwarded} 星穹密匙</span>
                    </div>
                  )}
                </div>
              </div>

              {/* 6-Phase Breakdown Bars */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: isCompactPhone
                    ? 'minmax(0, 1fr)'
                    : 'repeat(3, minmax(0, 1fr))',
                  gap: '10px',
                }}
              >
                {paper.sections.map((sec) => {
                  const sScore = gradeResult.record.sectionScores[sec.key] || {
                    earned: 0,
                    max: sec.maxScore,
                  };
                  const pct = sScore.max > 0 ? Math.round((sScore.earned / sScore.max) * 100) : 0;
                  return (
                    <div
                      key={sec.key}
                      style={{
                        padding: '11px 13px',
                        borderRadius: '10px',
                        background: '#10151E',
                        border: '1px solid rgba(255, 255, 255, 0.08)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '7px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            fontSize: '12.5px',
                            fontWeight: 700,
                            color: '#E2E8F0',
                          }}
                        >
                          {renderSectionIcon(sec.key, 13, '#E2B86B')}
                          <span>{safeText(sec.titleChild)}</span>
                        </span>
                        <span
                          style={{
                            fontFamily: 'var(--font-mono)',
                            fontVariantNumeric: 'tabular-nums',
                            fontSize: '12.5px',
                            fontWeight: 800,
                            color: pct >= passThresholdPct ? '#34D399' : '#F4F6FA',
                          }}
                        >
                          {sScore.earned}/{sScore.max}
                        </span>
                      </div>
                      <div
                        style={{
                          height: '5px',
                          borderRadius: '99px',
                          background: '#1E293B',
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            width: `${pct}%`,
                            height: '100%',
                            borderRadius: '99px',
                            background: pct >= passThresholdPct ? '#34D399' : '#E2B86B',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* v23 Anti-Memorization True Mastery Authenticity Audit Card */}
              {authenticityReport && (
                <div
                  id="unit-mission-authenticity-card"
                  style={{
                    padding: '13px 15px',
                    borderRadius: '11px',
                    background: '#10151E',
                    border:
                      authenticityReport.fastGuessCount > 0
                        ? '1px solid rgba(245, 158, 11, 0.42)'
                        : '1px solid rgba(45, 212, 138, 0.36)',
                    borderLeft:
                      authenticityReport.fastGuessCount > 0
                        ? '3.5px solid #F59E0B'
                        : '3.5px solid #2DD48A',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '8px',
                    }}
                  >
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                      <IconShield
                        size={15}
                        color={authenticityReport.fastGuessCount > 0 ? '#F59E0B' : '#2DD48A'}
                      />
                      <strong style={{ fontSize: '13.5px', color: '#F4F6FA' }}>
                        防背答案 · 真懂深度鉴定
                      </strong>
                      <span
                        className="tag"
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: '10.8px',
                          background: 'rgba(56, 189, 248, 0.12)',
                          border: '1px solid rgba(56, 189, 248, 0.32)',
                          color: '#7DD3FC',
                        }}
                      >
                        动态防背变式 {safeText(authenticityReport.variantLabel)}
                      </span>
                    </div>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', fontFamily: 'var(--font-mono)', fontSize: '12.5px', fontWeight: 800 }}>
                      <span style={{ color: authenticityReport.credibilityPct >= 85 ? '#2DD48A' : '#FDE68A' }}>
                        真懂可信度 {authenticityReport.credibilityPct}%
                      </span>
                      <span style={{ color: authenticityReport.fastGuessCount > 0 ? '#FDA4AF' : '#94A3B8' }}>
                        闪电秒选存疑 {authenticityReport.fastGuessCount} 题
                      </span>
                    </div>
                  </div>
                  <div style={{ fontSize: '12px', color: '#9AA6B8', lineHeight: 1.55 }}>
                    {authenticityReport.fastGuessCount === 0
                      ? `本轮已核验 ${authenticityReport.totalChecked} 个节点，作答节奏稳健且均为动态变式出题，全部纳入真懂等级证据档案！`
                      : `检测到 ${authenticityReport.fastGuessCount} 个语法/完阅节点作答耗时不足 1.5 秒，已标记至真懂体检档案并在下轮优先推送同源换壳新题复验。`}
                  </div>
                </div>
              )}

              {/* Expandable Question-by-Question Debrief */}
              <div
                id="unit-mission-wrong-review"
                style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '8px',
                  }}
                >
                  <strong style={{ fontSize: '14.5px', color: '#F4F6FA' }}>
                    逐题行动复盘与声呐无限精听
                  </strong>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                    <button
                      type="button"
                      onClick={() => setReportFilter('wrong')}
                      style={{
                        minHeight: '34px',
                        padding: '0 10px',
                        borderRadius: '7px',
                        fontSize: '12px',
                        fontWeight: 700,
                        background: reportFilter === 'wrong' ? '#E2B86B' : '#161D2A',
                        color: reportFilter === 'wrong' ? '#090C11' : '#94A3B8',
                        border: '1px solid rgba(255, 255, 255, 0.09)',
                        cursor: 'pointer',
                      }}
                    >
                      仅看失分项 ({gradeResult.wrongItems.length})
                    </button>
                    <button
                      id="btn-report-filter-listening"
                      type="button"
                      onClick={() => setReportFilter('listening')}
                      style={{
                        minHeight: '34px',
                        padding: '0 10px',
                        borderRadius: '7px',
                        fontSize: '12px',
                        fontWeight: 700,
                        background: reportFilter === 'listening' ? '#E2B86B' : '#161D2A',
                        color: reportFilter === 'listening' ? '#090C11' : '#94A3B8',
                        border: '1px solid rgba(255, 255, 255, 0.09)',
                        cursor: 'pointer',
                      }}
                    >
                      声呐无限精听 ({listeningReviewCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setReportFilter('all')}
                      style={{
                        minHeight: '34px',
                        padding: '0 10px',
                        borderRadius: '7px',
                        fontSize: '12px',
                        fontWeight: 700,
                        background: reportFilter === 'all' ? '#E2B86B' : '#161D2A',
                        color: reportFilter === 'all' ? '#090C11' : '#94A3B8',
                        border: '1px solid rgba(255, 255, 255, 0.09)',
                        cursor: 'pointer',
                      }}
                    >
                      全部 41 题解析
                    </button>

                    {/* Review Speed Selector (0.8x / 1.0x / 1.15x) */}
                    <div className="listen-speed-group" style={{ marginLeft: '4px' }}>
                      <span style={{ fontSize: '11px', color: '#94A3B8', marginRight: '4px' }}>精听语速</span>
                      {REVIEW_SPEED_OPTIONS.map((spd) => {
                        const active = Math.abs(reviewListenSpeed - spd) < 0.01;
                        const label = spd <= 0.85 ? '0.8× 拆听' : spd >= 1.1 ? '1.15× 提速' : '1.0× 标准';
                        return (
                          <button
                            key={spd}
                            type="button"
                            className={`listen-speed-btn ${active ? 'active' : ''}`.trim()}
                            onClick={() => {
                              SFX.click();
                              clearAllMissionAudio();
                              setReviewListenSpeed(spd);
                            }}
                            style={{
                              minHeight: '30px',
                              padding: '0 8px',
                              borderRadius: '6px',
                              fontFamily: 'var(--font-mono)',
                              fontSize: '11px',
                              fontWeight: 700,
                              background: active ? 'rgba(56, 189, 248, 0.2)' : '#161D2A',
                              color: active ? '#7DD3FC' : '#94A3B8',
                              border: active
                                ? '1px solid rgba(56, 189, 248, 0.5)'
                                : '1px solid rgba(255, 255, 255, 0.08)',
                              cursor: 'pointer',
                            }}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {reviewRows.length === 0 ? (
                  <div
                    style={{
                      padding: '18px',
                      borderRadius: '10px',
                      background: '#10151E',
                      border: '1px solid rgba(52, 211, 153, 0.34)',
                      textAlign: 'center',
                      fontSize: '13.5px',
                      fontWeight: 700,
                      color: '#34D399',
                    }}
                  >
                    全卷 41 个节点零失误达成满分 100！点击右侧可查看全部 41 题解析或声呐无限精听。
                  </div>
                ) : (
                  reviewRows.map(({ item, sectionTitle, chosenIndex, isCorrect }) => {
                    const isOpen =
                      expandedReviewIds[item.id] ??
                      (!isCorrect || reportFilter === 'listening');
                    const chosenLetter =
                      chosenIndex >= 0 ? OPTION_LETTERS[chosenIndex] : '未答';
                    const chosenText =
                      chosenIndex >= 0 ? item.options[chosenIndex] : '未作答';
                    const rightLetter = OPTION_LETTERS[item.answerIndex];
                    const rightText = item.options[item.answerIndex];

                    return (
                      <div
                        key={item.id}
                        style={{
                          background: '#10151E',
                          border: isCorrect
                            ? '1px solid rgba(52, 211, 153, 0.24)'
                            : '1px solid rgba(251, 113, 133, 0.34)',
                          borderRadius: '10px',
                          overflow: 'hidden',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedReviewIds((prev) => ({
                              ...prev,
                              [item.id]: !isOpen,
                            }))
                          }
                          style={{
                            width: '100%',
                            padding: '11px 14px',
                            background: 'transparent',
                            border: 'none',
                            color: '#F4F6FA',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '10px',
                            textAlign: 'left',
                            cursor: 'pointer',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                            <span
                              style={{
                                fontFamily: 'var(--font-mono)',
                                fontSize: '11.5px',
                                fontWeight: 800,
                                color: isCorrect ? '#34D399' : '#FB7185',
                                flexShrink: 0,
                              }}
                            >
                              #{String(item.indexInPaper).padStart(2, '0')}
                            </span>
                            <span
                              style={{
                                fontSize: '11px',
                                color: '#94A3B8',
                                flexShrink: 0,
                              }}
                            >
                              {sectionTitle}
                            </span>
                            <span
                              style={{
                                fontSize: '13px',
                                fontWeight: 700,
                                color: '#E2E8F0',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {safeText(item.prompt)}
                            </span>
                          </div>
                          {isOpen ? (
                            <ChevronUp size={15} color="#94A3B8" style={{ flexShrink: 0 }} />
                          ) : (
                            <ChevronDown size={15} color="#94A3B8" style={{ flexShrink: 0 }} />
                          )}
                        </button>

                        {isOpen && (
                          <div
                            style={{
                              padding: '0 14px 13px',
                              borderTop: '1px solid rgba(255, 255, 255, 0.06)',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '8px',
                              paddingTop: '10px',
                              fontSize: '13px',
                            }}
                          >
                            <div style={{ color: '#F4F6FA', lineHeight: 1.55 }}>
                              {safeText(item.prompt)}
                            </div>

                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', fontSize: '12.5px' }}>
                              <span
                                style={{
                                  padding: '3px 8px',
                                  borderRadius: '6px',
                                  background: isCorrect
                                    ? 'rgba(52, 211, 153, 0.14)'
                                    : 'rgba(251, 113, 133, 0.14)',
                                  color: isCorrect ? '#34D399' : '#FDA4AF',
                                  fontWeight: 700,
                                }}
                              >
                                你的选择：{chosenLetter} · {chosenText}
                              </span>
                              {!isCorrect && (
                                <span
                                  style={{
                                    padding: '3px 8px',
                                    borderRadius: '6px',
                                    background: 'rgba(52, 211, 153, 0.14)',
                                    color: '#34D399',
                                    fontWeight: 700,
                                  }}
                                >
                                  正确答案：{rightLetter} · {rightText}
                                </span>
                              )}
                            </div>

                            {item.ruleHint && (
                              <div style={{ fontSize: '12.5px', color: '#E2B86B', fontWeight: 700 }}>
                                核心口诀：{safeText(item.ruleHint)}
                              </div>
                            )}

                            <div style={{ fontSize: '12.8px', color: '#CBD5E1', lineHeight: 1.6 }}>
                              {safeText(item.explanation)}
                            </div>

                            {item.audioTextEn && (() => {
                              const parsedAudio = parseMissionAudioTurns(item.id, item.audioTextEn);
                              const isThisPlaying = reviewPlayingItemId === item.id;
                              const zhLines = item.audioTranscriptZh
                                ? item.audioTranscriptZh.split('\n').map((s) => s.trim()).filter(Boolean)
                                : [];

                              return (
                                <div
                                  style={{
                                    padding: '10px 12px',
                                    borderRadius: '10px',
                                    background: '#0C1018',
                                    border: '1px solid rgba(56, 189, 248, 0.24)',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '8px',
                                  }}
                                >
                                  <div
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      gap: '8px',
                                      flexWrap: 'wrap',
                                    }}
                                  >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                      <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#7DD3FC' }}>
                                        声呐逐句精听复盘（点击任意一句单句重播 · 支持 A-B 循环）
                                      </span>
                                      {parsedAudio.hasNeuralMp3 && (
                                        <span className="listen-neural-badge">
                                          真人神经语音 · {parsedAudio.accent || 'US'}
                                        </span>
                                      )}
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                      <button
                                        type="button"
                                        onClick={() => handlePlayReviewFull(item.id, item.audioTextEn!)}
                                        style={{
                                          minHeight: '32px',
                                          padding: '0 10px',
                                          borderRadius: '6px',
                                          background: 'rgba(56, 189, 248, 0.14)',
                                          border: '1px solid rgba(56, 189, 248, 0.35)',
                                          color: '#7DD3FC',
                                          fontSize: '11.5px',
                                          fontWeight: 700,
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '5px',
                                          cursor: 'pointer',
                                        }}
                                      >
                                        <Volume2 size={12} /> 整段精听 ({reviewListenSpeed}×)
                                      </button>
                                      {isThisPlaying && (
                                        <button
                                          type="button"
                                          onClick={clearAllMissionAudio}
                                          style={{
                                            minHeight: '32px',
                                            padding: '0 9px',
                                            borderRadius: '6px',
                                            background: 'rgba(245, 158, 11, 0.14)',
                                            border: '1px solid rgba(245, 158, 11, 0.38)',
                                            color: '#FDE68A',
                                            fontSize: '11.5px',
                                            fontWeight: 700,
                                            cursor: 'pointer',
                                          }}
                                        >
                                          停止
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                    {parsedAudio.turns.map((turn, tIdx) => {
                                      const isTurnPlaying = isThisPlaying && reviewActiveTurnIdx === tIdx;
                                      const isLooping =
                                        reviewLoopTarget?.itemId === item.id &&
                                        reviewLoopTarget?.turnIdx === tIdx;
                                      return (
                                        <div
                                          key={`${item.id}-turn-${tIdx}`}
                                          className={`listen-turn-row ${isTurnPlaying ? 'listen-turn-row--playing' : ''}`.trim()}
                                          onClick={() =>
                                            handlePlayReviewSingleTurn(item.id, item.audioTextEn!, tIdx)
                                          }
                                          role="button"
                                          tabIndex={0}
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                              e.preventDefault();
                                              handlePlayReviewSingleTurn(item.id, item.audioTextEn!, tIdx);
                                            }
                                          }}
                                        >
                                          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                              <span className="listen-turn-badge">{turn.label}</span>
                                              <span style={{ fontSize: '12.8px', color: '#E2E8F0', lineHeight: 1.5 }}>
                                                {turn.text}
                                              </span>
                                            </div>
                                            {zhLines[tIdx] && (
                                              <span style={{ fontSize: '11.8px', color: '#94A3B8', lineHeight: 1.45 }}>
                                                {zhLines[tIdx]}
                                              </span>
                                            )}
                                          </div>
                                          <button
                                            type="button"
                                            className={`btn-turn-loop ${isLooping ? 'active' : ''}`.trim()}
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleToggleReviewLoopTurn(item.id, item.audioTextEn!, tIdx);
                                            }}
                                          >
                                            <RotateCcw size={11} /> {isLooping ? '停止循环' : '单句循环'}
                                          </button>
                                        </div>
                                      );
                                    })}
                                  </div>

                                  {zhLines.length > parsedAudio.turns.length && (
                                    <div style={{ fontSize: '12px', color: '#94A3B8', lineHeight: 1.5 }}>
                                      {item.audioTranscriptZh}
                                    </div>
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Report Action Footer */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                flexWrap: 'wrap',
                padding: isCompactPhone ? '10px 12px' : '12px 20px',
                background: '#10151E',
                borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                flexShrink: 0,
              }}
            >
              <button
                id="btn-report-back-lobby"
                type="button"
                className="btn btn-secondary"
                style={{ minHeight: '44px' }}
                onClick={() => {
                  SFX.click();
                  setStage('lobby');
                  setOverviewNonce((n) => n + 1);
                }}
              >
                返回 9 单元简报大厅
              </button>

              <button
                id="btn-report-replay-variant"
                type="button"
                className="btn btn-primary"
                style={{
                  minHeight: '44px',
                  flex: isCompactPhone ? '1 1 100%' : undefined,
                  justifyContent: 'center',
                }}
                onClick={() => startFreshMission(paper.sectorId, sessionNonce + 1)}
              >
                <RotateCcw size={15} color="#090C11" />
                <span>换新变式再战一次</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default UnitFullMissionModal;
