import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  CheckSquare,
  Compass,
  Crosshair,
  Eye,
  Flame,
  Focus,
  Gem,
  Headphones,
  Keyboard,
  ListChecks,
  Lock,
  Plane,
  Radar,
  Rocket,
  RotateCcw,
  Shield,
  Shuffle,
  Sparkles,
  Square,
  Swords,
  Timer,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { RARITY_META, TACTICAL_WEAPONS, type TacticalWeaponSpec } from '../data/gameCatalog';
import { SECTOR_MAP, SECTORS } from '../data/sectors';
import { VOCAB_LIST } from '../data/vocab';
import {
  TacticalRange3D,
  type GameMode3D,
  type Range3DMode,
  type RangeShotEvent,
} from '../game3d/TacticalRange3D';
import { TacticalRoamArena3D, type RoamArenaResult } from '../game3d/TacticalRoamArena3D';
import type { PlayerState, SectorId, SkillDimension, VocabWord, WrongBounty } from '../types/game';
import { SFX, speakEnglish } from '../utils/sound';
import { splitSyllables } from '../utils/syllables';

interface WordBreakthroughProps {
  state: PlayerState;
  initialSector?: SectorId;
  onSelectSector?: (sector: SectorId) => void;
  onBuyOrEquipWeapon: (weaponId: string) => void;
  onRecordAnswer: (payload: {
    dimension: SkillDimension;
    correct: boolean;
    vocabId?: string;
    vocabMode?: 'recognition' | 'spelling';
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
  onJumpToNextStage: (sector: SectorId) => void;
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
    label: '自由探索摸金',
    shortLabel: '探索摸金',
    ctaLabel: '空降自由战场',
    accent: '#2dd48a',
    hint: '人物 3D 自由走动 · 击杀巡逻敌军 · 打开蓝/紫/金物资箱必须答题 · 直升机撤离！',
  },
  {
    id: 'range',
    label: '极速靶场',
    shortLabel: '极速靶场',
    ctaLabel: '进靶场开火',
    accent: '#e5a93c',
    hint: '室内 3D 实弹靶场 · 爆头 ×2 钢靶 + 重甲 Boss 盲拼',
  },
  {
    id: 'siege',
    label: '无人机围城',
    shortLabel: '无人机',
    ctaLabel: '开启守城拦截',
    accent: '#38bdf8',
    hint: '夜战防线守城 · 击坠俯冲无人机 + 盲拼击爆空中母舰',
  },
  {
    id: 'tower',
    label: '王者推塔',
    shortLabel: '王者推塔',
    ctaLabel: '开启中路推塔',
    accent: '#a855f7',
    hint: '清兵线充能大招 · [R] 天基轨道炮轰塌敌方防御塔',
  },
];

const VAULT_TIERS = [
  { tier: 0, relic: '黄金怀表', bonusCoins: 1200, mult: 1, tag: 'B1 浅层金库' },
  { tier: 1, relic: '曼德尔砖', bonusCoins: 2800, mult: 2, tag: 'B2 机密金库 ×2' },
  { tier: 2, relic: '非洲之心', bonusCoins: 6500, mult: 3, tag: 'B3 绝密主库 ×3' },
] as const;

interface DiffCell {
  char: string;
  ok: boolean;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildLetterDiff(attempt: string, target: string): {
  attemptCells: DiffCell[];
  targetCells: DiffCell[];
} {
  const a = attempt.trim().toLowerCase();
  const t = target.trim().toLowerCase();
  const maxLen = Math.max(a.length, t.length);
  const attemptCells: DiffCell[] = [];
  const targetCells: DiffCell[] = [];

  for (let i = 0; i < maxLen; i++) {
    const ac = a[i] ?? '·';
    const tc = t[i] ?? '';
    const match = ac === tc && tc !== '';
    if (i < a.length || a.length === 0) {
      attemptCells.push({ char: ac, ok: match });
    }
    if (tc) {
      targetCells.push({ char: tc, ok: match });
    }
  }
  return { attemptCells, targetCells };
}

function makeTilesForWord(word: string) {
  const extras = 'aeiourstnlc';
  const chars = word.toLowerCase().split('');
  const distractors: string[] = [];
  for (let i = 0; i < 3; i++) {
    distractors.push(extras[(word.length * 3 + i * 5) % extras.length]);
  }
  return shuffle([...chars, ...distractors]).map((ch, idx) => ({
    id: `${idx}-${ch}-${Math.random().toString(36).slice(2, 5)}`,
    ch,
    used: false,
  }));
}

function maskWordInSentence(sentence: string, word: string): string {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const reg = new RegExp(`\\b${escaped}[a-z]*\\b`, 'i');
  if (reg.test(sentence)) {
    return sentence.replace(reg, '________');
  }
  return `${sentence} (________)`;
}

export function WordBreakthrough({
  state,
  initialSector = 'U1',
  onSelectSector,
  onBuyOrEquipWeapon,
  onRecordAnswer,
  onCompleteSquad,
  onJumpToNextStage,
}: WordBreakthroughProps) {
  const [sector, setSector] = useState<SectorId>(initialSector);
  const [gameMode, setGameMode] = useState<PlayMode3D>('roam');
  const [phase, setPhase] = useState<SquadPhase>('map');
  const [squadTitle, setSquadTitle] = useState('随机 5 词速通小队');
  const [isBossRun, setIsBossRun] = useState(false);
  const [roamKills, setRoamKills] = useState(0);

  // 3D Armory / Word Picker Modal / ADS / Free-fire state
  const [showArsenal, setShowArsenal] = useState(false);
  const [showWordPicker, setShowWordPicker] = useState(false);
  const [previewWeaponId, setPreviewWeaponId] = useState<string>(state.equippedGear.weapon);
  const [adsActive, setAdsActive] = useState(false);
  const [lobbyHits, setLobbyHits] = useState(0);
  const [lobbyHeadshots, setLobbyHeadshots] = useState(0);

  // Real 3D Gameplay Systems: Armor, Tactical Skills (EMP & Bullet-Time), Headshots & Killstreaks
  const [operatorArmor, setOperatorArmor] = useState(3);
  const [empCharges, setEmpCharges] = useState(1);
  const [slowMoCharges, setSlowMoCharges] = useState(1);
  const [empDisabledIds, setEmpDisabledIds] = useState<string[]>([]);
  const [slowMoActive, setSlowMoActive] = useState(false);
  const [headshotCount, setHeadshotCount] = useState(0);
  const [killstreakBanner, setKillstreakBanner] = useState<null | {
    title: string;
    sub: string;
    tone: 'gold' | 'cyan' | 'danger';
  }>(null);

  // Mode 2: Drone Siege Base Defense HP
  const [baseHp, setBaseHp] = useState(100);

  // Mode 3: Delta Force Extraction Vault State (Risk vs Reward Loop)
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

  // Phase 2: 3D Live-Fire Target Elimination (alternates en->zh with audio & zh->en silent!)
  const [snipeQueue, setSnipeQueue] = useState<{ word: VocabWord; dir: 'en2zh' | 'zh2en' }[]>([]);
  const [snipeIdx, setSnipeIdx] = useState(0);
  const [snipeOptions, setSnipeOptions] = useState<VocabWord[]>([]);
  const [snipeFeedback, setSnipeFeedback] = useState<null | {
    ok: boolean;
    headshot?: boolean;
    chosenId: string;
    correctWord: VocabWord;
    coinsDelta?: number;
  }>(null);
  const [snipeTimeLeft, setSnipeTimeLeft] = useState(10);

  // Phase 3: 3D Armored Boss Core Blind Spelling
  const [spellQueue, setSpellQueue] = useState<VocabWord[]>([]);
  const [spellIdx, setSpellIdx] = useState(0);
  const [spellInput, setSpellInput] = useState('');
  const [showTilePad, setShowTilePad] = useState(false);
  const [tiles, setTiles] = useState<{ id: string; ch: string; used: boolean }[]>([]);
  const [showHintLevel, setShowHintLevel] = useState(0);
  const [repairState, setRepairState] = useState<null | { wrongAttempt: string; target: VocabWord; repairText: string }>(null);
  const [spellPassBanner, setSpellPassBanner] = useState<string | null>(null);

  // Phase 4: 50m 3D Sniper Scope Context Verification
  const [contextIdx, setContextIdx] = useState(0);
  const [contextOptions, setContextOptions] = useState<VocabWord[]>([]);
  const [contextFeedback, setContextFeedback] = useState<null | {
    ok: boolean;
    headshot?: boolean;
    chosenId: string;
    correctWord: VocabWord;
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

  const spellInputRef = useRef<HTMLInputElement | null>(null);
  const repairInputRef = useRef<HTMLInputElement | null>(null);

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

  const showCallout = useCallback(
    (title: string, sub: string, tone: 'gold' | 'cyan' | 'danger', ms = 1450) => {
      setKillstreakBanner({ title, sub, tone });
      if (streakTimerRef.current) window.clearTimeout(streakTimerRef.current);
      streakTimerRef.current = window.setTimeout(() => setKillstreakBanner(null), ms);
    },
    []
  );

  const triggerKillstreak = useCallback(
    (nextCombo: number, isHeadshot?: boolean) => {
      if (nextCombo >= 5) {
        showCallout('ACE · 超神清场!', '黄金超频 +50% 哈夫币', 'gold', 1350);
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
    [showCallout]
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
      });
    },
    []
  );

  const unitWords = useMemo(
    () => VOCAB_LIST.filter((w) => w.sector === sector),
    [sector]
  );

  const sectorInfo = SECTOR_MAP[sector];

  const unitClearedCount = useMemo(
    () => unitWords.filter((w) => (state.vocabMastery[w.id]?.spellingHits || 0) > 0).length,
    [unitWords, state.vocabMastery]
  );

  const selectedWordsList = useMemo(() => {
    const map = new Map(VOCAB_LIST.map((w) => [w.id, w]));
    return selectedIds.map((id) => map.get(id)).filter((w): w is VocabWord => Boolean(w));
  }, [selectedIds]);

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

  const buildFourOptions = useCallback((target: VocabWord, pool: VocabWord[]) => {
    const distractors = shuffle(
      pool.filter((w) => w.id !== target.id && w.word.toLowerCase() !== target.word.toLowerCase())
    ).slice(0, 3);
    const fallback =
      distractors.length < 3
        ? shuffle(VOCAB_LIST.filter((w) => w.id !== target.id)).slice(0, 3 - distractors.length)
        : [];
    return shuffle([target, ...distractors, ...fallback]).slice(0, 4);
  }, []);

  const enterSnipePhase = useCallback(
    (words: VocabWord[]) => {
      const q = shuffle(words).map((word, idx) => ({
        word,
        dir: (idx % 2 === 0 ? 'en2zh' : 'zh2en') as 'en2zh' | 'zh2en',
      }));
      setSnipeQueue(q);
      setSnipeIdx(0);
      setSnipeFeedback(null);
      setSnipeTimeLeft(10);
      setSnipeOptions(buildFourOptions(q[0].word, unitWords.length >= 4 ? unitWords : VOCAB_LIST));
      setPhase('snipe');
      setAdsActive(false);
      setEmpDisabledIds([]);
      setSlowMoActive(false);
      SFX.reloadWeapon();
      // Only speak English aloud when prompt shows English -> choose Chinese!
      if (q[0].dir === 'en2zh') {
        speakEnglish(q[0].word.word, state.speechRate);
      }
    },
    [buildFourOptions, unitWords, state.speechRate]
  );

  const enterSpellPhase = useCallback((words: VocabWord[]) => {
    const q = shuffle(words);
    setSpellQueue(q);
    setSpellIdx(0);
    setSpellInput('');
    setShowHintLevel(0);
    setRepairState(null);
    setSpellPassBanner(null);
    setEmpDisabledIds([]);
    setSlowMoActive(false);
    setTiles(makeTilesForWord(q[0].word));
    const isTouchMobile =
      typeof window !== 'undefined' &&
      (window.innerWidth <= 900 || window.matchMedia?.('(pointer: coarse)').matches);
    setShowTilePad(isTouchMobile);
    setPhase('spell');
    setAdsActive(false);
    SFX.reloadWeapon();
  }, []);

  const enterContextPhase = useCallback(
    (words: VocabWord[]) => {
      const q = shuffle(words);
      setSquadWords(q);
      setContextIdx(0);
      setContextFeedback(null);
      setEmpDisabledIds([]);
      setSlowMoActive(false);
      setEmpCharges((c) => Math.max(1, c));
      setSlowMoCharges((c) => Math.max(1, c));
      setContextOptions(buildFourOptions(q[0], unitWords.length >= 4 ? unitWords : VOCAB_LIST));
      setPhase('context');
      setAdsActive(true);
      SFX.reloadWeapon();
    },
    [buildFourOptions, unitWords]
  );

  const launchSquad = useCallback(
    (words: VocabWord[], title: string, boss = false, nextQueue: VocabWord[] = []) => {
      if (words.length === 0) return;
      SFX.click();
      SFX.reloadWeapon();
      setShowArsenal(false);
      setShowWordPicker(false);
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
      setEmpDisabledIds([]);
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
      setRoamKills(0);

      if (boss) {
        enterSpellPhase(words);
      } else if (gameMode === 'roam') {
        setPhase('roam_arena');
      } else {
        setBriefIdx(0);
        setPhase('brief');
        emitRangeShot(-1, true, { loadMag: true });
        speakEnglish(words[0].word, state.speechRate);
      }
    },
    [enterSpellPhase, emitRangeShot, gameMode, state.speechRate]
  );

  const handleCompleteRoam = useCallback(
    (res: RoamArenaResult) => {
      setSessionWordsCleared(res.wordsCleared);
      setMissedWordIds(res.missedIds);
      setTotalChecks(100);
      setFirstTryHits(res.firstTryPct);
      setHeadshotCount(res.headshots);
      setRoamKills(res.enemiesDefeated);
      setExtractionRelics(res.relics);
      setEarnedCoins(res.coinsEarned);
      onCompleteSquad({
        sector,
        wordsCount: res.wordsCleared.length,
        firstTryPct: res.firstTryPct,
        isBoss: false,
        coinsEarned: res.coinsEarned,
        starsDelta: res.extractedAtPad ? 2 : 1,
      });
      setPhase('summary');
    },
    [sector, onCompleteSquad]
  );

  const launchSelectedWords = (batched: boolean) => {
    if (selectedWordsList.length === 0) return;
    if (batched && selectedWordsList.length > 5) {
      const first5 = selectedWordsList.slice(0, 5);
      const rest = selectedWordsList.slice(5);
      launchSquad(
        first5,
        `${activeGameMeta.label} · 自选第 1 批（共 ${selectedWordsList.length} 词）`,
        false,
        rest
      );
    } else if (gameMode === 'roam' && selectedWordsList.length > 8) {
      const first8 = selectedWordsList.slice(0, 8);
      const rest = selectedWordsList.slice(8);
      launchSquad(
        first8,
        `${activeGameMeta.label} · 8箱突袭（共 ${selectedWordsList.length} 词）`,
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
    launchSquad(picked, `${sectorInfo.unitLabel} · 单元 Boss 盲拼总检`, true);
  };

  const finishSquad = useCallback(
    (finalHits: number, finalChecks: number, finalCoins: number, overrideReward?: number) => {
      const pct = finalChecks > 0 ? Math.round((finalHits / finalChecks) * 100) : 100;
      const bonusMul = 1 + equippedWeapon.coinBonusPct / 100;
      const baseBonus = Math.round((isBossRun ? 1800 : 750) * bonusMul);
      const modeBonus =
        gameMode === 'siege' && baseHp >= 80
          ? 500
          : gameMode === 'tower' && towerHpPct === 0
            ? 600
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

      setEarnedCoins(totalReward);
      setPhase('summary');
      setAdsActive(false);
      SFX.extractSuccess();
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
      onCompleteSquad,
      sector,
    ]
  );

  // Mode 3: Delta Force Extraction — Vault Breached Decision (Extract Safe vs Push Deeper!)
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
    setEmpDisabledIds([]);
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
  const currentSnipeDir = currentSnipeItem?.dir ?? 'zh2en';
  const currentContextWord = squadWords[contextIdx];
  const currentSpellWord = spellQueue[spellIdx];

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
            1800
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
    if (phase === 'snipe' && currentSnipeWord && !snipeFeedback) {
      const wrongWithIdx = snipeOptions
        .map((opt, idx) => ({ opt, idx }))
        .filter((x) => x.opt.id !== currentSnipeWord.id && !empDisabledIds.includes(x.opt.id));
      const toBlast = shuffle(wrongWithIdx).slice(0, 2);
      if (toBlast.length === 0) return;
      setEmpCharges((c) => c - 1);
      setEmpDisabledIds((prev) => [...prev, ...toBlast.map((x) => x.opt.id)]);
      setSnipeTimeLeft((t) => Math.min(10, t + 3.5));
      SFX.scanner();
      SFX.shieldBlock();
      emitRangeShot(-3, true, { empWave: true, empEliminatedLanes: toBlast.map((x) => x.idx) });
      showCallout('EMP 电磁排雷!', '当场炸毁 2 个干扰目标 · 倒计时 +3.5s', 'cyan', 1300);
    } else if (phase === 'context' && currentContextWord && !contextFeedback) {
      const wrongWithIdx = contextOptions
        .map((opt, idx) => ({ opt, idx }))
        .filter((x) => x.opt.id !== currentContextWord.id && !empDisabledIds.includes(x.opt.id));
      const toBlast = shuffle(wrongWithIdx).slice(0, 2);
      if (toBlast.length === 0) return;
      setEmpCharges((c) => c - 1);
      setEmpDisabledIds((prev) => [...prev, ...toBlast.map((x) => x.opt.id)]);
      SFX.scanner();
      SFX.shieldBlock();
      emitRangeShot(-3, true, { empWave: true, empEliminatedLanes: toBlast.map((x) => x.idx) });
      showCallout('EMP 电磁排雷!', '50M 阵地 2 个假目标已瘫痪', 'cyan', 1300);
    }
  }, [
    empCharges,
    phase,
    currentSnipeWord,
    snipeFeedback,
    snipeOptions,
    empDisabledIds,
    currentContextWord,
    contextFeedback,
    contextOptions,
    emitRangeShot,
    showCallout,
  ]);

  const activateSlowMoSkill = useCallback(() => {
    if (slowMoCharges <= 0 || slowMoActive) return;
    if (phase !== 'snipe' && phase !== 'context') return;
    setSlowMoCharges((c) => c - 1);
    setSlowMoActive(true);
    SFX.scanner();
    // Only replay slow English audio when the prompt itself is English (en2zh); NEVER leak zh2en/context answers!
    if (phase === 'snipe' && currentSnipeDir === 'en2zh' && currentSnipeWord) {
      speakEnglish(currentSnipeWord.word, 0.72);
      showCallout('子弹时间 · SLOW-MO!', '敌方减速 70% · 清晰慢速重播读音', 'cyan', 1300);
    } else {
      showCallout('子弹时间 · SLOW-MO!', '敌方与倒计时减速 70% · 冷静锁定目标', 'cyan', 1300);
    }
    if (slowMoTimerRef.current) window.clearTimeout(slowMoTimerRef.current);
    slowMoTimerRef.current = window.setTimeout(() => setSlowMoActive(false), 4800);
  }, [slowMoCharges, slowMoActive, phase, currentSnipeDir, currentSnipeWord, showCallout]);

  // Mode 4: MOBA Tower Clash — [R] Sky-Splitting 3D Orbital Ultimate!
  const activateOrbitalUlt = useCallback(() => {
    if (gameMode !== 'tower' || ultCharge < 100) return;
    if (phase !== 'snipe' && phase !== 'spell' && phase !== 'context') return;

    setUltCharge(0);
    setUltUsedCount((c) => c + 1);
    setTowerHpPct((hp) => Math.max(0, hp - 38));
    setEarnedCoins((c) => c + 400);

    let blastedLanes: number[] = [];
    if (phase === 'snipe' && currentSnipeWord && !snipeFeedback) {
      const wrongWithIdx = snipeOptions
        .map((opt, idx) => ({ opt, idx }))
        .filter((x) => x.opt.id !== currentSnipeWord.id && !empDisabledIds.includes(x.opt.id));
      const toBlast = shuffle(wrongWithIdx).slice(0, 2);
      if (toBlast.length > 0) {
        setEmpDisabledIds((prev) => [...prev, ...toBlast.map((x) => x.opt.id)]);
        blastedLanes = toBlast.map((x) => x.idx);
      }
      setSnipeTimeLeft((t) => Math.min(10, t + 3.5));
    } else if (phase === 'context' && currentContextWord && !contextFeedback) {
      const wrongWithIdx = contextOptions
        .map((opt, idx) => ({ opt, idx }))
        .filter((x) => x.opt.id !== currentContextWord.id && !empDisabledIds.includes(x.opt.id));
      const toBlast = shuffle(wrongWithIdx).slice(0, 2);
      if (toBlast.length > 0) {
        setEmpDisabledIds((prev) => [...prev, ...toBlast.map((x) => x.opt.id)]);
        blastedLanes = toBlast.map((x) => x.idx);
      }
    } else if (phase === 'spell') {
      setShowHintLevel(2);
    }

    SFX.weaponFire('railgun');
    SFX.extractSuccess();
    emitRangeShot(-4, true, { orbitalUlt: true, empEliminatedLanes: blastedLanes });
    showCallout(
      '天基轨道炮 · ORBITAL STRIKE!',
      '敌方防御塔重创 -38% · +400 哈夫币！',
      'gold',
      1750
    );
  }, [
    gameMode,
    ultCharge,
    phase,
    currentSnipeWord,
    snipeFeedback,
    snipeOptions,
    empDisabledIds,
    currentContextWord,
    contextFeedback,
    contextOptions,
    emitRangeShot,
    showCallout,
  ]);

  // ==================== PHASE 2: 3D SNIPE COUNTDOWN & ANSWER ====================
  useEffect(() => {
    if (phase !== 'snipe' || snipeFeedback) return;
    const step = slowMoActive ? 0.03 : 0.1;
    const timer = window.setInterval(() => {
      setSnipeTimeLeft((prev) => {
        const next = Math.max(0, Number((prev - step).toFixed(2)));
        if (next === 0 && prev > 0) {
          applyDamagePenalty(Math.floor(Math.random() * 4), true);
          return 7.5;
        }
        return next;
      });
    }, 100);
    return () => window.clearInterval(timer);
  }, [phase, snipeFeedback, snipeIdx, slowMoActive, applyDamagePenalty]);

  const handleSnipeChoice = useCallback(
    (chosen: VocabWord, laneIdx?: number, isHeadshot = false) => {
      if (!currentSnipeWord || !currentSnipeItem || snipeFeedback || empDisabledIds.includes(chosen.id)) return;
      const resolvedLane =
        typeof laneIdx === 'number'
          ? laneIdx
          : Math.max(0, snipeOptions.findIndex((o) => o.id === chosen.id));
      const correctLane = Math.max(
        0,
        snipeOptions.findIndex((o) => o.id === currentSnipeWord.id)
      );
      const ok = chosen.id === currentSnipeWord.id;
      const nextChecks = totalChecks + 1;
      const nextHits = firstTryHits + (ok ? 1 : 0);
      const nextCombo = ok ? combo + 1 : 0;
      const overdriveMul = nextCombo >= 3 ? 1.5 : 1;
      const headshotMul = ok && isHeadshot ? 2 : 1;
      const weaponMul = 1 + equippedWeapon.coinBonusPct / 100;
      const vaultMul = gameMode === 'extraction' ? VAULT_TIERS[Math.min(2, vaultTier)].mult : 1;
      const deltaCoins = ok
        ? Math.round((snipeTimeLeft >= 5 ? 160 : 120) * weaponMul * overdriveMul * headshotMul * vaultMul)
        : 0;

      setTotalChecks(nextChecks);
      setFirstTryHits(nextHits);
      setSnipeFeedback({
        ok,
        headshot: ok && isHeadshot,
        chosenId: chosen.id,
        correctWord: currentSnipeWord,
        coinsDelta: deltaCoins,
      });

      SFX.weaponFire(equippedWeapon.archetype);
      emitRangeShot(resolvedLane, ok, {
        headshot: ok && isHeadshot,
        overdrive: nextCombo >= 3,
        revealCorrectLane: ok ? undefined : correctLane,
      });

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
        // Reinforce pronunciation right AFTER answering zh->en!
        if (currentSnipeItem.dir === 'zh2en') {
          speakEnglish(currentSnipeWord.word, state.speechRate);
        }
      } else {
        setCombo(0);
        applyDamagePenalty(resolvedLane, false);
        setMissedWordIds((prev) =>
          prev.includes(currentSnipeWord.id) ? prev : [...prev, currentSnipeWord.id]
        );
        setSnipeQueue((prev) => [...prev, currentSnipeItem]);
        SFX.ricochet();
        SFX.damage();
        speakEnglish(currentSnipeWord.word, state.speechRate);
      }

      onRecordAnswer({
        dimension: 'vocab',
        correct: ok,
        vocabId: currentSnipeWord.id,
        vocabMode: 'recognition',
        coinsBonus: deltaCoins,
      });

      window.setTimeout(() => {
        const nextIdx = snipeIdx + 1;
        const nextLen = ok ? snipeQueue.length : snipeQueue.length + 1;
        if (nextIdx >= nextLen) {
          enterSpellPhase(squadWords);
        } else {
          const nextItem = ok ? snipeQueue[nextIdx] : snipeQueue[nextIdx] || currentSnipeItem;
          setSnipeIdx(nextIdx);
          setSnipeFeedback(null);
          setEmpDisabledIds([]);
          setSnipeTimeLeft(10);
          setSnipeOptions(buildFourOptions(nextItem.word, unitWords.length >= 4 ? unitWords : VOCAB_LIST));
          // Speak ONLY when next prompt is English -> choose Chinese!
          if (nextItem.dir === 'en2zh') {
            speakEnglish(nextItem.word.word, state.speechRate);
          }
        }
      }, ok ? 620 : 1250);
    },
    [
      currentSnipeWord,
      currentSnipeItem,
      snipeFeedback,
      empDisabledIds,
      snipeOptions,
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
      state.speechRate,
      onRecordAnswer,
      snipeIdx,
      snipeQueue,
      enterSpellPhase,
      squadWords,
      buildFourOptions,
      unitWords,
    ]
  );

  // ==================== PHASE 3: 3D ARMORED CORE / MOTHERSHIP / VAULT / TURRET BLIND SPELLING ====================
  useEffect(() => {
    if (phase === 'spell') {
      const isTouchMobile =
        window.innerWidth <= 900 || Boolean(window.matchMedia?.('(pointer: coarse)').matches);
      if (!isTouchMobile) {
        const targetRef = repairState ? repairInputRef.current : spellInputRef.current;
        window.setTimeout(() => targetRef?.focus(), 60);
      }
    }
  }, [phase, spellIdx, repairState]);

  const advanceSpell = useCallback(
    (wasMiss: boolean, currentChecks: number, currentHits: number, currentCoins: number) => {
      const nextIdx = spellIdx + 1;
      const totalLen = wasMiss ? spellQueue.length + 1 : spellQueue.length;
      if (nextIdx >= totalLen) {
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
            showCallout('金库密码门已爆破!', '清除 50M 追兵即可搜刮大红撤离！', 'gold', 1550);
          }
          enterContextPhase(squadWords);
        }
      } else {
        const nextWord = spellQueue[nextIdx] || currentSpellWord;
        setSpellIdx(nextIdx);
        setSpellInput('');
        setShowHintLevel(0);
        setRepairState(null);
        setSpellPassBanner(null);
        setTiles(makeTilesForWord(nextWord.word));
      }
    },
    [
      spellIdx,
      spellQueue,
      gameMode,
      isBossRun,
      enterExtractDecision,
      finishSquad,
      showCallout,
      enterContextPhase,
      squadWords,
      currentSpellWord,
    ]
  );

  const handleSpellSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!currentSpellWord || repairState || spellPassBanner) return;
    const clean = spellInput.trim().toLowerCase();
    if (!clean) return;

    const targetClean = currentSpellWord.word.trim().toLowerCase();
    const ok = clean === targetClean;
    const nextChecks = totalChecks + 1;
    const nextHits = firstTryHits + (ok ? 1 : 0);
    const bonusMul = 1 + equippedWeapon.coinBonusPct / 100;
    const vaultMul = gameMode === 'extraction' ? VAULT_TIERS[Math.min(2, vaultTier)].mult : 1;
    const deltaCoins = ok ? Math.round((showHintLevel === 0 ? 220 : 140) * bonusMul * vaultMul) : 0;
    const nextCoins = earnedCoins + deltaCoins;

    setTotalChecks(nextChecks);
    setFirstTryHits(nextHits);

    SFX.weaponFire(equippedWeapon.archetype);
    emitRangeShot(-1, ok);

    if (ok) {
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      setEarnedCoins(nextCoins);
      if (gameMode === 'extraction') {
        setExtractionBag((b) => b + deltaCoins);
      }
      if (gameMode === 'tower') {
        setTowerHpPct((hp) => Math.max(0, hp - 18));
        setUltCharge((u) => Math.min(100, u + 34));
      }
      SFX.hit(nextCombo + 1);
      const hitVerb =
        gameMode === 'siege'
          ? '母舰护盾击穿！'
          : gameMode === 'extraction'
            ? '金库锁芯破译！'
            : gameMode === 'tower'
              ? '敌塔重创 -18%！'
              : '穿甲击爆！';
      setSpellPassBanner(`${hitVerb} ${currentSpellWord.word} (+${deltaCoins} 币)`);
      onRecordAnswer({
        dimension: 'vocab',
        correct: true,
        vocabId: currentSpellWord.id,
        vocabMode: 'spelling',
        coinsBonus: deltaCoins,
      });
      window.setTimeout(() => {
        advanceSpell(false, nextChecks, nextHits, nextCoins);
      }, 650);
    } else {
      setCombo(0);
      applyDamagePenalty(0, false);
      setMissedWordIds((prev) =>
        prev.includes(currentSpellWord.id) ? prev : [...prev, currentSpellWord.id]
      );
      setSpellQueue((prev) => [...prev, currentSpellWord]);
      SFX.ricochet();
      speakEnglish(currentSpellWord.word, state.speechRate);
      onRecordAnswer({
        dimension: 'vocab',
        correct: false,
        vocabId: currentSpellWord.id,
        vocabMode: 'spelling',
        wrongBounty: {
          sourceType: 'vocab',
          sector: currentSpellWord.sector,
          prompt: `盲拼核心词：${currentSpellWord.zh} (${currentSpellWord.pos})`,
          userAnswer: clean,
          correctAnswer: currentSpellWord.word,
          ruleOrTip: `音节拆分：${splitSyllables(currentSpellWord.word).join(' · ')}｜常考：${currentSpellWord.tip}`,
          rewardCoins: 350,
        },
      });
      setRepairState({
        wrongAttempt: clean,
        target: currentSpellWord,
        repairText: '',
      });
    }
  };

  const handleRepairSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!repairState) return;
    if (repairState.repairText.trim().toLowerCase() === repairState.target.word.trim().toLowerCase()) {
      SFX.weaponFire(equippedWeapon.archetype);
      SFX.hit(2);
      emitRangeShot(-1, true);
      setSpellPassBanner(`修复击穿成功！稍后在队尾会再次突袭复测「${repairState.target.word}」`);
      setRepairState(null);
      window.setTimeout(() => {
        advanceSpell(true, totalChecks, firstTryHits, earnedCoins);
      }, 720);
    } else {
      SFX.ricochet();
      emitRangeShot(-1, false);
    }
  };

  // ==================== PHASE 4: 50M 3D SNIPER SCOPE CONTEXT ====================
  const handleContextChoice = (chosen: VocabWord, laneIdx?: number, isHeadshot = false) => {
    if (!currentContextWord || contextFeedback || empDisabledIds.includes(chosen.id)) return;
    const resolvedLane =
      typeof laneIdx === 'number'
        ? laneIdx
        : Math.max(0, contextOptions.findIndex((o) => o.id === chosen.id));
    const correctLane = Math.max(
      0,
      contextOptions.findIndex((o) => o.id === currentContextWord.id)
    );
    const ok = chosen.id === currentContextWord.id;
    const nextChecks = totalChecks + 1;
    const nextHits = firstTryHits + (ok ? 1 : 0);
    const nextCombo = ok ? combo + 1 : 0;
    const overdriveMul = nextCombo >= 3 ? 1.5 : 1;
    const headshotMul = ok && isHeadshot ? 2 : 1;
    const weaponMul = 1 + equippedWeapon.coinBonusPct / 100;
    const vaultMul = gameMode === 'extraction' ? VAULT_TIERS[Math.min(2, vaultTier)].mult : 1;
    const deltaCoins = ok ? Math.round(180 * weaponMul * overdriveMul * headshotMul * vaultMul) : 0;
    const nextCoins = earnedCoins + deltaCoins;

    setTotalChecks(nextChecks);
    setFirstTryHits(nextHits);
    setContextFeedback({
      ok,
      headshot: ok && isHeadshot,
      chosenId: chosen.id,
      correctWord: currentContextWord,
      coinsDelta: deltaCoins,
    });

    SFX.weaponFire(equippedWeapon.archetype);
    emitRangeShot(resolvedLane, ok, {
      headshot: ok && isHeadshot,
      overdrive: nextCombo >= 3,
      revealCorrectLane: ok ? undefined : correctLane,
    });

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
      speakEnglish(currentContextWord.example, state.speechRate);
    } else {
      setCombo(0);
      applyDamagePenalty(resolvedLane, false);
      SFX.ricochet();
      SFX.damage();
      speakEnglish(currentContextWord.example, state.speechRate);
    }

    onRecordAnswer({
      dimension: 'vocab',
      correct: ok,
      vocabId: currentContextWord.id,
      vocabMode: 'recognition',
      coinsBonus: deltaCoins,
    });

    window.setTimeout(() => {
      const nextIdx = contextIdx + 1;
      if (nextIdx >= squadWords.length) {
        if (gameMode === 'extraction') {
          enterExtractDecision(nextHits, nextChecks, nextCoins);
        } else {
          finishSquad(nextHits, nextChecks, nextCoins);
        }
      } else {
        setContextIdx(nextIdx);
        setContextFeedback(null);
        setEmpDisabledIds([]);
        setContextOptions(
          buildFourOptions(squadWords[nextIdx], unitWords.length >= 4 ? unitWords : VOCAB_LIST)
        );
      }
    }, ok ? 820 : 1350);
  };

  // Hotkeys: 1-4 shoot, Q = EMP Blast, E = Bullet Time, R = Orbital Ultimate, Space = Brief Next
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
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
      if (phase === 'snipe' && !snipeFeedback && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (snipeOptions[idx]) handleSnipeChoice(snipeOptions[idx], idx, false);
      }
      if (phase === 'context' && !contextFeedback && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (contextOptions[idx]) handleContextChoice(contextOptions[idx], idx, false);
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
    if (phase === 'snipe') {
      return snipeOptions.map((opt) => ({
        id: opt.id,
        word: currentSnipeDir === 'en2zh' ? opt.zh : opt.word,
        destroyed: Boolean(snipeFeedback?.ok && snipeFeedback.chosenId === opt.id),
        empDisabled: empDisabledIds.includes(opt.id),
      }));
    }
    if (phase === 'context') {
      return contextOptions.map((opt) => ({
        id: opt.id,
        word: opt.word,
        destroyed: Boolean(contextFeedback?.ok && contextFeedback.chosenId === opt.id),
        empDisabled: empDisabledIds.includes(opt.id),
      }));
    }
    return [];
  }, [phase, snipeOptions, currentSnipeDir, snipeFeedback, contextOptions, contextFeedback, empDisabledIds]);

  const armorPct = useMemo(() => {
    if (phase !== 'spell' || !currentSpellWord) return 100;
    if (spellPassBanner) return 0;
    const len = Math.max(1, currentSpellWord.word.length);
    const activeLen = repairState ? repairState.repairText.length : spellInput.length;
    return Math.max(12, 100 - Math.round((activeLen / len) * 86));
  }, [phase, currentSpellWord, spellPassBanner, repairState, spellInput]);

  const phaseTitleMap: Record<SquadPhase, string> = {
    map: showArsenal ? '3D 军械改枪台 · 360° 实景检视' : `${activeGameMeta.label} · 待命`,
    roam_arena: '3D 自由战场 · 击敌开箱摸金',
    brief: `1/4 · 3D 装弹建档 (${briefIdx + 1}/${squadWords.length})`,
    snipe:
      gameMode === 'siege'
        ? `2/4 · 拦截俯冲无人机 (${snipeIdx + 1}/${snipeQueue.length})`
        : gameMode === 'extraction'
          ? `2/4 · 金库伏击战 (${snipeIdx + 1}/${snipeQueue.length})`
          : gameMode === 'tower'
            ? `2/4 · 清剿机甲兵线 (${snipeIdx + 1}/${snipeQueue.length})`
            : `2/4 · 3D 实弹清靶 (${snipeIdx + 1}/${snipeQueue.length})`,
    spell:
      gameMode === 'siege'
        ? `3/4 · 击坠空中母舰 (${spellIdx + 1}/${spellQueue.length})`
        : gameMode === 'extraction'
          ? `3/4 · 破译金库密码门 (${spellIdx + 1}/${spellQueue.length})`
          : gameMode === 'tower'
            ? `3/4 · 强攻敌方防御塔 (${spellIdx + 1}/${spellQueue.length})`
            : `3/4 · 3D 重甲 Boss (${spellIdx + 1}/${spellQueue.length})`,
    context:
      gameMode === 'extraction'
        ? `4/4 · 50M 撤离掩护 (${contextIdx + 1}/${squadWords.length})`
        : gameMode === 'tower'
          ? `4/4 · 50M 推塔总攻 (${contextIdx + 1}/${squadWords.length})`
          : `4/4 · 50M 狙击 (${contextIdx + 1}/${squadWords.length})`,
    extract_decision: `${VAULT_TIERS[Math.min(2, vaultTier)].tag} · 金库已爆开！`,
    summary:
      gameMode === 'roam'
        ? '3D 自由战场安全撤离'
        : gameMode === 'siege'
          ? '基地防空守卫成功'
          : gameMode === 'extraction'
            ? '三角洲大红撤离成功'
            : gameMode === 'tower'
              ? '王者推塔 VICTORY'
              : '3D 靶场突围完成',
  };

  const previewOwned =
    state.unlockedGear.includes(activeRangeWeapon.id) || activeRangeWeapon.coinCost === 0;
  const previewEquipped = state.equippedGear.weapon === activeRangeWeapon.id;
  const previewCanAfford = state.havocCoins >= activeRangeWeapon.coinCost;

  const briefWord = squadWords[briefIdx];
  const spellDiff = repairState
    ? buildLetterDiff(repairState.wrongAttempt, repairState.target.word)
    : null;
  const firstTryPct = totalChecks > 0 ? Math.round((firstTryHits / totalChecks) * 100) : 100;
  const snipeUrgency = phase === 'snipe' ? Math.max(0, Math.min(1, 1 - snipeTimeLeft / 10)) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {phase === 'roam_arena' ? (
        <TacticalRoamArena3D
          weapon={equippedWeapon}
          sector={sector}
          squadWords={squadWords}
          squadTitle={squadTitle}
          speechRate={state.speechRate}
          onRecordAnswer={onRecordAnswer}
          onCompleteRoam={handleCompleteRoam}
          onAbort={() => setPhase('map')}
        />
      ) : (
        /* ==================== PERSISTENT FULL-SIZE 3D WEBGL MULTI-MODE STAGE ==================== */
        <section className={`range3d-stage-shell ${phase !== 'map' ? 'combat-tall' : ''}`}>
          <TacticalRange3D
            weapon={activeRangeWeapon}
            mode={range3DMode}
            gameMode={gameMode === 'roam' ? 'extraction' : gameMode}
            targetLabels={active3DTargets}
            armorPct={armorPct}
            vaultTier={vaultTier}
            vaultBreached={vaultBreached}
            towerHpPct={towerHpPct}
            urgency={snipeUrgency}
            slowMoActive={slowMoActive}
            overdriveActive={combo >= 3}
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
              if (phase === 'snipe' && snipeOptions[idx]) {
                handleSnipeChoice(snipeOptions[idx], idx, isHeadshot);
              } else if (phase === 'context' && contextOptions[idx]) {
                handleContextChoice(contextOptions[idx], idx, isHeadshot);
              }
            }}
          />

          {/* FLOATING KILLSTREAK / HEADSHOT / SKILL ANNOUNCER */}
          {killstreakBanner && (
            <div className={`range3d-streak-callout ${killstreakBanner.tone}`}>
              <div className="streak-title">{killstreakBanner.title}</div>
              <div className="streak-sub">{killstreakBanner.sub}</div>
            </div>
          )}

          {/* ULTRA-CLEAN TOP HUD */}
          <div className="range3d-hud-top">
            <div className="range3d-hud-cluster">
              <span
                className="range3d-pill"
                style={{
                  borderColor: activeRangeWeapon.accentColor,
                  color: RARITY_META[activeRangeWeapon.rarity].color,
                }}
              >
                <strong>{activeRangeWeapon.code}</strong>
              </span>
              <span className="range3d-pill muted">
                {phase === 'map' && !showArsenal
                  ? `${sector === 'G7' ? '初一地基' : sector} · ${unitClearedCount}/${unitWords.length} 已过`
                  : phaseTitleMap[phase]}
              </span>
              {phase !== 'map' && phase !== 'summary' && phase !== 'extract_decision' && (
                <span
                  className={`range3d-pill ${operatorArmor <= 1 ? 'danger' : 'emerald'}`}
                  title="干员战术护甲（超时或打错目标会被敌方激光反击）"
                >
                  <Shield size={13} /> {operatorArmor}/3
                </span>
              )}
              {phase !== 'map' && phase !== 'summary' && gameMode === 'siege' && (
                <span className={`range3d-pill ${baseHp <= 40 ? 'danger' : ''}`}>
                  <Radar size={13} /> 基地 {baseHp}%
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
                    <Swords size={13} /> {towerHpPct === 0 ? '敌塔已摧毁' : `敌塔 ${towerHpPct}%`}
                  </span>
                  <span className={`range3d-pill ${ultCharge >= 100 ? 'hot' : ''}`}>
                    <Rocket size={13} /> 大招 {ultCharge}%
                  </span>
                </>
              )}
              {combo >= 2 && (
                <span className="range3d-pill hot">
                  <Flame size={13} /> {combo >= 3 ? `${combo}连杀 · 超频` : `${combo} 连杀`}
                </span>
              )}
              {phase === 'map' && !showArsenal && lobbyHits > 0 && (
                <span className="range3d-pill emerald">
                  命中 ×{lobbyHits}
                  {lobbyHeadshots > 0 ? ` · 爆头 ×${lobbyHeadshots}` : ''}
                </span>
              )}
            </div>

            <div className="range3d-hud-cluster">
              {(phase === 'map' && !showArsenal) || phase === 'snipe' ? (
                <button
                  id="btn-toggle-ads"
                  type="button"
                  className={`btn btn-sm ${adsActive ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => {
                    SFX.click();
                    setAdsActive((v) => !v);
                  }}
                >
                  <Focus size={13} /> {adsActive ? '退出开镜' : '开镜'}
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
                    setPreviewWeaponId(equippedWeapon.id);
                    setShowArsenal((v) => !v);
                  }}
                >
                  <Crosshair size={13} /> {showArsenal ? '返回战场' : '3D 换枪'}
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
            </div>
          </div>

          {/* ULTRA-CLEAN LOBBY ACTION DOCK: 4 INSTANT 3D MODES + UNIT/WORD PICKER + LAUNCH */}
          {phase === 'map' && !showArsenal && (
            <div className="range3d-lobby-dock">
              <div className="range3d-mode-bar" role="tablist" aria-label="选择 3D 玩法模式">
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
                  return (
                    <button
                      key={m.id}
                      id={`btn-mode-${m.id}`}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={`range3d-mode-pill ${active ? 'active' : ''}`}
                      style={
                        active
                          ? { borderColor: m.accent, color: '#ffffff', boxShadow: `0 0 14px ${m.accent}44` }
                          : undefined
                      }
                      onClick={() => {
                        SFX.click();
                        setGameMode(m.id);
                        setVaultTier(0);
                        setVaultBreached(false);
                        setTowerHpPct(100);
                      }}
                    >
                      <ModeIcon size={14} style={active ? { color: m.accent } : undefined} />
                      <span className="mode-label-full">{m.label}</span>
                      <span className="mode-label-short">{m.shortLabel}</span>
                    </button>
                  );
                })}
              </div>

              <div className="range3d-mode-caption">{activeGameMeta.hint}</div>

              <div className="range3d-lobby-row">
                <select
                  id="wb-unit-select"
                  aria-label="选择单元"
                  className="range3d-unit-select"
                  value={sector}
                  onChange={(e) => {
                    const nextSec = e.target.value as SectorId;
                    SFX.click();
                    setSector(nextSec);
                    onSelectSector?.(nextSec);
                  }}
                >
                  {SECTORS.map((sec) => {
                    const list = VOCAB_LIST.filter((w) => w.sector === sec.id);
                    const done = list.filter((w) => (state.vocabMastery[w.id]?.spellingHits || 0) > 0).length;
                    return (
                      <option key={sec.id} value={sec.id}>
                        {sec.id === 'G7' ? '初一地基' : sec.id} · {sec.titleZh} ({done}/{list.length})
                      </option>
                    );
                  })}
                </select>

                <div className="range3d-lobby-actions">
                  <button
                    id="btn-open-word-picker"
                    type="button"
                    className={`btn btn-sm ${selectedIds.length > 0 ? 'btn-emerald' : 'btn-secondary'}`}
                    onClick={() => {
                      SFX.click();
                      setShowWordPicker(true);
                    }}
                  >
                    <ListChecks size={15} />
                    <span>
                      {selectedIds.length > 0 ? `已选 ${selectedIds.length} 词` : '选词 / 全选'}
                    </span>
                  </button>

                  <button
                    id="btn-wb-random-5"
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      if (selectedIds.length > 0) {
                        launchSelectedWords(selectedIds.length > 5);
                      } else {
                        launchRandomFive(true);
                      }
                    }}
                  >
                    <Crosshair size={16} />
                    <span>
                      {selectedIds.length > 0
                        ? selectedIds.length > 5
                          ? `${activeGameMeta.ctaLabel} (${selectedIds.length}词)`
                          : `${activeGameMeta.ctaLabel} (${selectedIds.length}词)`
                        : `${activeGameMeta.ctaLabel} · 5词`}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

        {/* ==================== 360° 3D GUNSMITH SHOWROOM BOTTOM CONSOLE ==================== */}
        {phase === 'map' && showArsenal && (
          <div className="range3d-armory-overlay">
            <div className="range3d-armory-detail">
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span
                    className="tag"
                    style={{
                      color: RARITY_META[activeRangeWeapon.rarity].color,
                      background: RARITY_META[activeRangeWeapon.rarity].bg,
                    }}
                  >
                    {RARITY_META[activeRangeWeapon.rarity].label} · {activeRangeWeapon.code}
                  </span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: '#cbd5e1' }}>
                    {activeRangeWeapon.caliber} · {activeRangeWeapon.fireMode}
                  </span>
                  {activeRangeWeapon.coinBonusPct > 0 && (
                    <span className="tag tag-emerald">赏金 +{activeRangeWeapon.coinBonusPct}%</span>
                  )}
                </div>
                <div style={{ fontSize: 18, fontWeight: 800, marginTop: 3 }}>
                  {activeRangeWeapon.name}
                </div>
                <div className="range3d-armory-desc" style={{ fontSize: 12, color: '#cbd5e1' }}>
                  {activeRangeWeapon.description}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <span style={{ fontSize: 12, color: 'var(--accent-amber)', fontFamily: 'var(--font-mono)' }}>
                  持有 {state.havocCoins.toLocaleString()} 币
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    SFX.weaponFire(activeRangeWeapon.archetype);
                    emitRangeShot(-2, true);
                  }}
                >
                  <Volume2 size={14} /> 3D 实弹试射
                </button>
                {previewEquipped ? (
                  <button type="button" className="btn btn-emerald btn-sm" disabled>
                    <Check size={14} /> 已装备出战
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
                    装备此 3D 主武器
                  </button>
                ) : (
                  <button
                    id="btn-armory-action"
                    type="button"
                    className={`btn btn-sm ${previewCanAfford ? 'btn-primary' : 'btn-secondary'}`}
                    disabled={!previewCanAfford}
                    onClick={() => {
                      SFX.craft();
                      SFX.reloadWeapon();
                      onBuyOrEquipWeapon(activeRangeWeapon.id);
                    }}
                  >
                    <Lock size={13} /> {activeRangeWeapon.coinCost.toLocaleString()} 币解锁并装备
                  </button>
                )}
              </div>
            </div>

            <div className="range3d-weapon-strip">
              {TACTICAL_WEAPONS.map((wp) => {
                const owned = state.unlockedGear.includes(wp.id) || wp.coinCost === 0;
                const equipped = state.equippedGear.weapon === wp.id;
                const active = activeRangeWeapon.id === wp.id;
                return (
                  <button
                    key={wp.id}
                    id={`arsenal-wp-${wp.id}`}
                    type="button"
                    className={`range3d-wp-tab ${active ? 'active' : ''}`}
                    style={active ? { borderColor: wp.accentColor } : undefined}
                    onClick={() => {
                      SFX.click();
                      setPreviewWeaponId(wp.id);
                    }}
                  >
                    <div className="wp-tab-top">
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, fontSize: 12 }}>
                        {wp.code}
                      </span>
                      <span
                        style={{
                          fontSize: 10.5,
                          color: equipped
                            ? 'var(--accent-emerald)'
                            : owned
                              ? '#cbd5e1'
                              : 'var(--accent-amber)',
                        }}
                      >
                        {equipped ? '已装备' : owned ? '已拥有' : `${(wp.coinCost / 1000).toFixed(1)}k币`}
                      </span>
                    </div>
                    <div style={{ fontSize: 11.5, color: '#e2e8f0', textAlign: 'left', marginTop: 2 }}>
                      {wp.name.split(' ')[0]}
                    </div>
                  </button>
                );
              })}
            </div>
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

        {/* ==================== PHASE 2 OVERLAY: 3D LIVE-FIRE TARGET ELIMINATION ==================== */}
        {phase === 'snipe' && currentSnipeWord && (
          <>
            <div className="range3d-intel-banner">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
                {currentSnipeDir === 'en2zh' ? (
                  <>
                    <span className="tag tag-cyan">英 → 中</span>
                    <strong style={{ fontSize: 22, color: '#f8fafc' }}>{currentSnipeWord.word}</strong>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ fontFamily: 'var(--font-mono)', color: '#7dd3fc' }}
                      onClick={() => speakEnglish(currentSnipeWord.word, state.speechRate)}
                    >
                      <Headphones size={13} /> {currentSnipeWord.ipa}
                    </button>
                  </>
                ) : (
                  <>
                    <span className="tag tag-amber">中 → 英</span>
                    <span className="tag tag-amber">{currentSnipeWord.pos}</span>
                    <strong style={{ fontSize: 20, color: '#f8fafc' }}>{currentSnipeWord.zh}</strong>
                  </>
                )}
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontWeight: 800,
                    fontSize: 13,
                    color: snipeTimeLeft <= 3 ? 'var(--accent-crimson)' : 'var(--accent-cyan)',
                  }}
                >
                  {snipeTimeLeft.toFixed(1)}s
                </span>
              </div>
              <div className="progress-track" style={{ height: 4, marginTop: 6 }}>
                <div
                  className="progress-fill"
                  style={{
                    width: `${(snipeTimeLeft / 10) * 100}%`,
                    background: snipeTimeLeft <= 3 ? 'var(--accent-crimson)' : 'var(--accent-amber)',
                  }}
                />
              </div>
            </div>

            <div className="range3d-combat-bottom">
              {snipeFeedback && (
                <div className={`range3d-killfeed ${snipeFeedback.ok ? 'ok' : 'miss'}`}>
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
                    <span>
                      遭敌方反击掉甲！正确目标已绿光锁定：<strong>{snipeFeedback.correctWord.word}</strong> {snipeFeedback.correctWord.ipa} ({snipeFeedback.correctWord.zh})（队尾复测）
                    </span>
                  )}
                </div>
              )}

              <div className="range3d-skills-row">
                <button
                  id="btn-skill-emp"
                  type="button"
                  className="range3d-skill-chip"
                  disabled={empCharges <= 0 || Boolean(snipeFeedback)}
                  onClick={activateEmpSkill}
                >
                  <Zap size={13} /> [Q] EMP 排雷 ({empCharges})
                </button>
                <button
                  id="btn-skill-slowmo"
                  type="button"
                  className={`range3d-skill-chip ${slowMoActive ? 'active' : ''}`}
                  disabled={slowMoCharges <= 0 || slowMoActive || Boolean(snipeFeedback)}
                  onClick={activateSlowMoSkill}
                >
                  <Timer size={13} /> [E] {slowMoActive ? '子弹时间生效中' : `子弹时间 (${slowMoCharges})`}
                </button>
                {gameMode === 'tower' && (
                  <button
                    id="btn-skill-ult"
                    type="button"
                    className={`range3d-skill-chip ${ultCharge >= 100 ? 'ult-ready' : ''}`}
                    disabled={ultCharge < 100}
                    onClick={activateOrbitalUlt}
                  >
                    <Rocket size={13} />{' '}
                    {ultCharge >= 100 ? '[R] 天基核爆大招 READY!' : `[R] 大招充能 ${ultCharge}%`}
                  </button>
                )}
              </div>

              <div className="range3d-quick-fire-bar">
                {snipeOptions.map((opt, idx) => {
                  const isChosen = snipeFeedback?.chosenId === opt.id;
                  const isRight = snipeFeedback && opt.id === currentSnipeWord.id;
                  const empOut = empDisabledIds.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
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
                      onClick={() => handleSnipeChoice(opt, idx, false)}
                    >
                      <span className="kbd-key">{idx + 1}</span>
                      <span
                        style={{
                          fontFamily:
                            currentSnipeDir === 'en2zh' ? 'var(--font-sans)' : 'var(--font-mono)',
                          fontWeight: 800,
                        }}
                      >
                        {currentSnipeDir === 'en2zh' ? opt.zh : opt.word}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* ==================== PHASE 3 OVERLAY: BOSS CORE / MOTHERSHIP / VAULT / TURRET BLIND SPELLING ==================== */}
        {phase === 'spell' && currentSpellWord && (
          <>
            <div className="range3d-intel-banner">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
                <span className="tag tag-cyan">
                  {gameMode === 'siege'
                    ? `3D 空中母舰 · 护盾 ${armorPct}%`
                    : gameMode === 'extraction'
                      ? `${VAULT_TIERS[Math.min(2, vaultTier)].tag} · 锁芯 ${armorPct}%`
                      : gameMode === 'tower'
                        ? `敌方激光防御塔 · HP ${towerHpPct}%`
                        : `3D 重甲核心 · ARMOR ${armorPct}%`}
                </span>
                <strong style={{ fontSize: 19, color: '#f8fafc' }}>
                  {currentSpellWord.pos} {currentSpellWord.zh}
                </strong>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ fontFamily: 'var(--font-mono)', color: '#7dd3fc' }}
                  onClick={() => speakEnglish(currentSpellWord.word, state.speechRate)}
                >
                  <Volume2 size={13} /> {currentSpellWord.ipa}
                </button>
                {!repairState && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setShowHintLevel((v) => Math.min(2, v + 1))}
                  >
                    <Eye size={13} /> {showHintLevel === 0 ? '首尾提示' : '音节提示'}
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
              {showHintLevel > 0 && !repairState && (
                <div style={{ fontSize: 12.5, fontFamily: 'var(--font-mono)', color: 'var(--accent-amber)', marginTop: 4 }}>
                  {showHintLevel === 1
                    ? `首尾字母：${currentSpellWord.word[0]} ${'_ '.repeat(Math.max(1, currentSpellWord.word.length - 2))}${currentSpellWord.word.slice(-1)} (${currentSpellWord.word.length}位)`
                    : `音节结构：${splitSyllables(currentSpellWord.word).map((c) => `${c[0]}${'·'.repeat(Math.max(0, c.length - 1))}`).join(' - ')}`}
                </div>
              )}
            </div>

            <div className="range3d-combat-bottom">
              {spellPassBanner && (
                <div className="range3d-killfeed ok">
                  <CheckCircle2 size={15} /> {spellPassBanner}
                </div>
              )}

              {repairState && spellDiff ? (
                <div className="range3d-repair-box">
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: '#fda4af', marginBottom: 6 }}>
                    装甲弹开！激光逐位红金纠错 → 完整敲对一遍立刻穿甲击爆：
                  </div>
                  <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginBottom: 8 }}>
                    <div className="wb-diff-row">
                      <span className="wb-diff-label">你拼的：</span>
                      {spellDiff.attemptCells.map((cell, i) => (
                        <span key={`a-${i}`} className={`wb-diff-char ${cell.ok ? 'ok' : 'bad'}`}>
                          {cell.char}
                        </span>
                      ))}
                    </div>
                    <div className="wb-diff-row">
                      <span className="wb-diff-label">正确词：</span>
                      {spellDiff.targetCells.map((cell, i) => (
                        <span key={`t-${i}`} className={`wb-diff-char ${cell.ok ? 'ok' : 'fix'}`}>
                          {cell.char}
                        </span>
                      ))}
                    </div>
                  </div>
                  <form onSubmit={handleRepairSubmit} style={{ display: 'flex', gap: 8 }}>
                    <input
                      ref={repairInputRef}
                      id="wb-repair-input"
                      type="text"
                      autoComplete="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      className="tactical-input"
                      style={{ fontFamily: 'var(--font-mono)', fontSize: 17, fontWeight: 800 }}
                      placeholder={`完整输入 ${repairState.target.word} 补枪击穿...`}
                      value={repairState.repairText}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val.length > repairState.repairText.length) {
                          SFX.click();
                          emitRangeShot(-1, true, { micro: true });
                        }
                        setRepairState({ ...repairState, repairText: val });
                      }}
                    />
                    <button id="btn-wb-repair-fire" type="submit" className="btn btn-emerald">
                      补枪击爆
                    </button>
                  </form>
                </div>
              ) : (
                <div className="range3d-spell-dock">
                  <form onSubmit={handleSpellSubmit} style={{ display: 'flex', gap: 8 }}>
                    <input
                      ref={spellInputRef}
                      id="wb-spell-input"
                      type="text"
                      autoComplete="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      disabled={Boolean(spellPassBanner)}
                      className="tactical-input"
                      style={{ fontFamily: 'var(--font-mono)', fontSize: 18, fontWeight: 800, letterSpacing: '0.06em' }}
                      placeholder="盲拼输入英文单词..."
                      value={spellInput}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val.length > spellInput.length) {
                          SFX.click();
                          emitRangeShot(-1, true, { micro: true });
                        }
                        setSpellInput(val);
                      }}
                    />
                    <button
                      id="btn-wb-spell-fire"
                      type="submit"
                      className="btn btn-primary"
                      disabled={Boolean(spellPassBanner) || !spellInput.trim()}
                    >
                      <Crosshair size={16} />{' '}
                      {gameMode === 'extraction' ? '破译爆破' : gameMode === 'tower' ? '轰击敌塔' : '穿甲击爆'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setShowTilePad((v) => !v)}
                      title="手机端字母按键辅助"
                    >
                      <Keyboard size={15} />
                    </button>
                  </form>

                  {showTilePad && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8, justifyContent: 'center' }}>
                      {tiles.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          disabled={t.used}
                          className="btn btn-secondary btn-sm"
                          style={{
                            minWidth: 38,
                            minHeight: 38,
                            fontFamily: 'var(--font-mono)',
                            fontSize: 16,
                            fontWeight: 800,
                            opacity: t.used ? 0.3 : 1,
                          }}
                          onClick={() => {
                            SFX.keyTap();
                            emitRangeShot(-1, true, { micro: true });
                            setTiles((prev) => prev.map((x) => (x.id === t.id ? { ...x, used: true } : x)));
                            setSpellInput((prev) => prev + t.ch);
                          }}
                        >
                          {t.ch}
                        </button>
                      ))}
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ minHeight: 38, fontWeight: 700 }}
                        onClick={() => {
                          if (!spellInput) return;
                          SFX.click();
                          const removed = spellInput.slice(-1).toLowerCase();
                          setSpellInput((prev) => prev.slice(0, -1));
                          setTiles((prev) => {
                            let freed = false;
                            return prev.map((x) => {
                              if (!freed && x.used && x.ch === removed) {
                                freed = true;
                                return { ...x, used: false };
                              }
                              return x;
                            });
                          });
                        }}
                      >
                        ⌫ 退格
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ minHeight: 38, fontWeight: 700 }}
                        onClick={() => {
                          SFX.click();
                          setSpellInput('');
                          setTiles((prev) => prev.map((x) => ({ ...x, used: false })));
                        }}
                      >
                        重拼
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {/* ==================== PHASE 4 OVERLAY: 50M 3D SNIPER SCOPE CONTEXT ==================== */}
        {phase === 'context' && currentContextWord && (
          <>
            <div className="range3d-intel-banner">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
                <span className="tag tag-cyan">50M 狙击语境填空 ({contextIdx + 1}/{squadWords.length})</span>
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
              <div style={{ fontSize: 16, fontWeight: 700, color: '#f8fafc', marginTop: 4 }}>
                {maskWordInSentence(currentContextWord.example, currentContextWord.word)}
              </div>
              <div style={{ fontSize: 12, color: '#cbd5e1', marginTop: 2 }}>
                {currentContextWord.exampleZh}
              </div>
            </div>

            <div className="range3d-combat-bottom">
              {contextFeedback && (
                <div className={`range3d-killfeed ${contextFeedback.ok ? 'ok' : 'miss'}`}>
                  {contextFeedback.ok ? (
                    <span>
                      {contextFeedback.headshot ? '50M 爆头双倍狙杀！' : '50M 一枪狙杀！'}
                      <strong>{contextFeedback.correctWord.word}</strong>
                      {contextFeedback.coinsDelta ? ` +${contextFeedback.coinsDelta} 币` : ''}
                    </span>
                  ) : (
                    <span>
                      弹道偏离！正确词：<strong>{contextFeedback.correctWord.word}</strong> ({contextFeedback.correctWord.zh})
                    </span>
                  )}
                </div>
              )}

              <div className="range3d-skills-row">
                <button
                  type="button"
                  className="range3d-skill-chip"
                  disabled={empCharges <= 0 || Boolean(contextFeedback)}
                  onClick={activateEmpSkill}
                >
                  <Zap size={13} /> [Q] EMP 排雷 ({empCharges})
                </button>
                <button
                  type="button"
                  className={`range3d-skill-chip ${slowMoActive ? 'active' : ''}`}
                  disabled={slowMoCharges <= 0 || slowMoActive || Boolean(contextFeedback)}
                  onClick={activateSlowMoSkill}
                >
                  <Timer size={13} /> [E] {slowMoActive ? '子弹时间中' : `子弹时间 (${slowMoCharges})`}
                </button>
                {gameMode === 'tower' && (
                  <button
                    id="btn-skill-ult-ctx"
                    type="button"
                    className={`range3d-skill-chip ${ultCharge >= 100 ? 'ult-ready' : ''}`}
                    disabled={ultCharge < 100}
                    onClick={activateOrbitalUlt}
                  >
                    <Rocket size={13} />{' '}
                    {ultCharge >= 100 ? '[R] 天基核爆大招 READY!' : `[R] 大招 ${ultCharge}%`}
                  </button>
                )}
              </div>

              <div className="range3d-quick-fire-bar">
                {contextOptions.map((opt, idx) => {
                  const isChosen = contextFeedback?.chosenId === opt.id;
                  const isRight = contextFeedback && opt.id === currentContextWord.id;
                  const empOut = empDisabledIds.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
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
                      onClick={() => handleContextChoice(opt, idx, false)}
                    >
                      <span className="kbd-key">{idx + 1}</span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800 }}>{opt.word}</span>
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
                  战术背包：+{extractionBag.toLocaleString()} 哈夫币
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

        {/* ==================== PHASE 5 OVERLAY: 3D EXTRACTION VICTORY ==================== */}
        {phase === 'summary' && (
          <div className="range3d-combat-bottom">
            <div className="range3d-brief-card" style={{ textAlign: 'center' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Award size={20} color="var(--accent-amber)" />
                <strong style={{ fontSize: 20 }}>
                  {phaseTitleMap.summary} · {squadTitle}
                </strong>
              </div>

              <div style={{ display: 'flex', justifyContent: 'center', gap: 16, marginTop: 8, flexWrap: 'wrap' }}>
                <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, color: 'var(--accent-emerald)' }}>
                  本轮攻克：{gameMode === 'roam' || gameMode === 'extraction' ? sessionWordsCleared.length : squadWords.length} 词
                </span>
                <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, color: 'var(--accent-cyan)' }}>
                  命中率：{firstTryPct}%
                </span>
                {gameMode === 'roam' && (
                  <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, color: '#fda4af' }}>
                    击毙敌军 ×{roamKills}
                  </span>
                )}
                {gameMode === 'siege' && (
                  <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, color: '#7dd3fc' }}>
                    基地耐久：{baseHp}%{baseHp >= 80 ? ' (完美守城 +500币)' : ''}
                  </span>
                )}
                {gameMode === 'tower' && (
                  <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, color: '#d8b4fe' }}>
                    {towerHpPct === 0 ? '敌塔摧毁 (+2星 +600币)' : `敌塔剩余 ${towerHpPct}%`}
                    {ultUsedCount > 0 ? ` · 轨道炮 ×${ultUsedCount}` : ''}
                  </span>
                )}
                {(gameMode === 'roam' || gameMode === 'extraction') && extractionRelics.length > 0 && (
                  <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, color: '#fde047' }}>
                    带出大红：{extractionRelics.join(' / ')}
                  </span>
                )}
                {headshotCount > 0 && (
                  <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, color: '#fde047' }}>
                    爆头暴击 ×{headshotCount}
                  </span>
                )}
                <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, color: 'var(--accent-amber)' }}>
                  +{earnedCoins.toLocaleString()} 哈夫币
                </span>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginTop: 10 }}>
                {(gameMode === 'roam' || gameMode === 'extraction' ? sessionWordsCleared : squadWords).map((w) => {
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

              <div style={{ display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                {pendingBatchWords.length > 0 ? (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      const next5 = pendingBatchWords.slice(0, 5);
                      const rest = pendingBatchWords.slice(5);
                      launchSquad(next5, `${activeGameMeta.label} · 队列继续（剩 ${pendingBatchWords.length} 词）`, false, rest);
                    }}
                  >
                    <ArrowRight size={15} /> 继续下一批 5 词（剩 {pendingBatchWords.length} 词）
                  </button>
                ) : (
                  <button type="button" className="btn btn-primary" onClick={() => launchRandomFive(true)}>
                    <Shuffle size={15} /> 再抽 5 词继续「{activeGameMeta.label}」
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-emerald"
                  onClick={() => onJumpToNextStage(sector)}
                >
                  <Zap size={15} /> 进入本单元听力 & 语法
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setPhase('map');
                    setVaultBreached(false);
                  }}
                >
                  <RotateCcw size={14} /> 切换玩法 / 选词换枪
                </button>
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
                    选单元与词 — {sectorInfo.unitLabel}（{sectorInfo.titleZh}）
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
                  const list = VOCAB_LIST.filter((w) => w.sector === sec.id);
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
                      <span>{sec.id === 'G7' ? '初一地基' : sec.id}</span>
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
                  10词盲拼总检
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
    </div>
  );
}
