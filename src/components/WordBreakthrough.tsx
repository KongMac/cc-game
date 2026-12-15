import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  CheckSquare,
  Crosshair,
  Eye,
  Flame,
  Focus,
  Headphones,
  Keyboard,
  ListChecks,
  Lock,
  RotateCcw,
  Shield,
  Shuffle,
  Sparkles,
  Square,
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
  type Range3DMode,
  type RangeShotEvent,
} from '../game3d/TacticalRange3D';
import type { PlayerState, SectorId, SkillDimension, VocabWord, WrongBounty } from '../types/game';
import { SFX, speakEnglish } from '../utils/sound';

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

type SquadPhase = 'map' | 'brief' | 'snipe' | 'spell' | 'context' | 'summary';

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

function splitSyllables(word: string): string[] {
  const clean = word.trim();
  if (clean.includes(' ')) return clean.split(' ');
  if (clean.includes('-')) return clean.split('-');
  if (clean.length <= 5) return [clean];
  const chunks = clean.match(/[^aeiouy]*[aeiouy]+(?:[^aeiouy](?![aeiouy]))*/gi);
  if (!chunks || chunks.length <= 1) return [clean];
  const merged: string[] = [];
  for (const c of chunks) {
    if (merged.length > 0 && c.length === 1) {
      merged[merged.length - 1] += c;
    } else {
      merged.push(c);
    }
  }
  return merged;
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
  const [phase, setPhase] = useState<SquadPhase>('map');
  const [squadTitle, setSquadTitle] = useState('随机 5 词速通小队');
  const [isBossRun, setIsBossRun] = useState(false);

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
    tone: 'gold' | 'cyan';
  }>(null);

  // Unit & cross-unit custom word selection
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pendingBatchWords, setPendingBatchWords] = useState<VocabWord[]>([]);

  // Active squad & 4-phase combat state
  const [squadWords, setSquadWords] = useState<VocabWord[]>([]);
  const [briefIdx, setBriefIdx] = useState(0);

  // Phase 2: 3D Live-Fire Target Elimination
  const [snipeQueue, setSnipeQueue] = useState<VocabWord[]>([]);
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

  const triggerKillstreak = useCallback((nextCombo: number, isHeadshot?: boolean) => {
    let banner: { title: string; sub: string; tone: 'gold' | 'cyan' } | null = null;
    if (nextCombo >= 5) {
      banner = { title: 'ACE · 超神清场!', sub: '黄金超频 +50% 哈夫币', tone: 'gold' };
    } else if (nextCombo === 4) {
      banner = { title: 'QUADRA KILL · 四连杀!', sub: '超频弹道全开', tone: 'gold' };
    } else if (nextCombo === 3) {
      banner = { title: 'TRIPLE KILL · 火力超频!', sub: '连杀激活 +50% 赏金加成', tone: 'gold' };
    } else if (nextCombo === 2) {
      banner = { title: 'DOUBLE KILL · 双杀!', sub: isHeadshot ? '爆头暴击 ×2' : '手感火热', tone: 'cyan' };
    } else if (isHeadshot) {
      banner = { title: 'HEADSHOT · 爆头双倍!', sub: '精准击中头部钢靶 ×2 赏金', tone: 'gold' };
    }
    if (!banner) return;
    setKillstreakBanner(banner);
    if (streakTimerRef.current) window.clearTimeout(streakTimerRef.current);
    streakTimerRef.current = window.setTimeout(() => setKillstreakBanner(null), 1350);
  }, []);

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
      const q = shuffle(words);
      setSnipeQueue(q);
      setSnipeIdx(0);
      setSnipeFeedback(null);
      setSnipeTimeLeft(10);
      setSnipeOptions(buildFourOptions(q[0], unitWords.length >= 4 ? unitWords : VOCAB_LIST));
      setPhase('snipe');
      setAdsActive(false);
      setEmpDisabledIds([]);
      setSlowMoActive(false);
      SFX.reloadWeapon();
      speakEnglish(q[0].word, state.speechRate);
    },
    [buildFourOptions, unitWords, state.speechRate]
  );

  const enterSpellPhase = useCallback(
    (words: VocabWord[]) => {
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
      setPhase('spell');
      setAdsActive(false);
      SFX.reloadWeapon();
      speakEnglish(q[0].word, state.speechRate);
    },
    [state.speechRate]
  );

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
      speakEnglish(q[0].example, state.speechRate);
    },
    [buildFourOptions, unitWords, state.speechRate]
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

      if (boss) {
        enterSpellPhase(words);
      } else {
        setBriefIdx(0);
        setPhase('brief');
        emitRangeShot(-1, true, { loadMag: true });
        speakEnglish(words[0].word, state.speechRate);
      }
    },
    [enterSpellPhase, emitRangeShot, state.speechRate]
  );

  const launchSelectedWords = (batched: boolean) => {
    if (selectedWordsList.length === 0) return;
    if (batched && selectedWordsList.length > 5) {
      const first5 = selectedWordsList.slice(0, 5);
      const rest = selectedWordsList.slice(5);
      launchSquad(
        first5,
        `自选作战（第 1 批 · 共 ${selectedWordsList.length} 词）`,
        false,
        rest
      );
    } else {
      launchSquad(
        selectedWordsList,
        `自选作战（全 ${selectedWordsList.length} 词）`,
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
    launchSquad(picked, `${sectorInfo.unitLabel} · 随机 5 词3D实弹突围`, false);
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
    (finalHits: number, finalChecks: number, finalCoins: number) => {
      const pct = finalChecks > 0 ? Math.round((finalHits / finalChecks) * 100) : 100;
      const bonusMul = 1 + equippedWeapon.coinBonusPct / 100;
      const bonus = Math.round((isBossRun ? 1800 : 750) * bonusMul);
      const totalReward = finalCoins + bonus;
      setEarnedCoins(totalReward);
      setPhase('summary');
      setAdsActive(false);
      SFX.extractSuccess();
      onCompleteSquad({
        sector,
        wordsCount: squadWords.length,
        firstTryPct: pct,
        isBoss: isBossRun,
        coinsEarned: totalReward,
        starsDelta: isBossRun ? (pct >= 80 ? 2 : 1) : pct >= 80 ? 1 : 0,
      });
    },
    [equippedWeapon.coinBonusPct, isBossRun, onCompleteSquad, sector, squadWords.length]
  );

  const currentSnipeWord = snipeQueue[snipeIdx];
  const currentContextWord = squadWords[contextIdx];

  // ==================== TACTICAL SKILLS: [Q] EMP & [E] BULLET-TIME ====================
  const takeArmorDamage = useCallback((enemyLane = 0) => {
    SFX.damage();
    emitRangeShot(-1, false, { enemyCounterLane: enemyLane });
    setOperatorArmor((prev) => (prev <= 1 ? 3 : prev - 1));
  }, [emitRangeShot]);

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
      setKillstreakBanner({ title: 'EMP 电磁排雷!', sub: '当场炸毁 2 个干扰靶 · 倒计时 +3.5s', tone: 'cyan' });
      if (streakTimerRef.current) window.clearTimeout(streakTimerRef.current);
      streakTimerRef.current = window.setTimeout(() => setKillstreakBanner(null), 1300);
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
      setKillstreakBanner({ title: 'EMP 电磁排雷!', sub: '50M 阵地 2 个假目标已瘫痪', tone: 'cyan' });
      if (streakTimerRef.current) window.clearTimeout(streakTimerRef.current);
      streakTimerRef.current = window.setTimeout(() => setKillstreakBanner(null), 1300);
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
  ]);

  const activateSlowMoSkill = useCallback(() => {
    if (slowMoCharges <= 0 || slowMoActive) return;
    if (phase !== 'snipe' && phase !== 'context') return;
    setSlowMoCharges((c) => c - 1);
    setSlowMoActive(true);
    SFX.scanner();
    const targetAudio =
      phase === 'snipe' ? currentSnipeWord?.word : currentContextWord?.example;
    if (targetAudio) speakEnglish(targetAudio, 0.72);
    setKillstreakBanner({ title: '子弹时间 · SLOW-MO!', sub: '敌靶减速 70% · 清晰慢速重播发音', tone: 'cyan' });
    if (streakTimerRef.current) window.clearTimeout(streakTimerRef.current);
    streakTimerRef.current = window.setTimeout(() => setKillstreakBanner(null), 1300);
    if (slowMoTimerRef.current) window.clearTimeout(slowMoTimerRef.current);
    slowMoTimerRef.current = window.setTimeout(() => setSlowMoActive(false), 4800);
  }, [slowMoCharges, slowMoActive, phase, currentSnipeWord, currentContextWord]);

  // ==================== PHASE 2: 3D SNIPE COUNTDOWN & ANSWER ====================
  useEffect(() => {
    if (phase !== 'snipe' || snipeFeedback) return;
    const step = slowMoActive ? 0.03 : 0.1;
    const timer = window.setInterval(() => {
      setSnipeTimeLeft((prev) => {
        const next = Math.max(0, Number((prev - step).toFixed(2)));
        if (next === 0 && prev > 0) {
          // Enemy shoots back when player hesitates too long!
          takeArmorDamage(Math.floor(Math.random() * 4));
          return 7.5;
        }
        return next;
      });
    }, 100);
    return () => window.clearInterval(timer);
  }, [phase, snipeFeedback, snipeIdx, slowMoActive, takeArmorDamage]);

  const handleSnipeChoice = useCallback(
    (chosen: VocabWord, laneIdx?: number, isHeadshot = false) => {
      if (!currentSnipeWord || snipeFeedback || empDisabledIds.includes(chosen.id)) return;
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
      const deltaCoins = ok
        ? Math.round((snipeTimeLeft >= 5 ? 160 : 120) * weaponMul * overdriveMul * headshotMul)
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
        if (isHeadshot) setHeadshotCount((h) => h + 1);
        SFX.hit(isHeadshot ? nextCombo + 3 : nextCombo);
        triggerKillstreak(nextCombo, isHeadshot);
      } else {
        setCombo(0);
        setOperatorArmor((prev) => (prev <= 1 ? 3 : prev - 1));
        setMissedWordIds((prev) =>
          prev.includes(currentSnipeWord.id) ? prev : [...prev, currentSnipeWord.id]
        );
        setSnipeQueue((prev) => [...prev, currentSnipeWord]);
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
          const nextWord = ok ? snipeQueue[nextIdx] : snipeQueue[nextIdx] || currentSnipeWord;
          setSnipeIdx(nextIdx);
          setSnipeFeedback(null);
          setEmpDisabledIds([]);
          setSnipeTimeLeft(10);
          setSnipeOptions(buildFourOptions(nextWord, unitWords.length >= 4 ? unitWords : VOCAB_LIST));
          speakEnglish(nextWord.word, state.speechRate);
        }
      }, ok ? 560 : 1250);
    },
    [
      currentSnipeWord,
      snipeFeedback,
      empDisabledIds,
      snipeOptions,
      totalChecks,
      firstTryHits,
      snipeTimeLeft,
      combo,
      equippedWeapon,
      emitRangeShot,
      triggerKillstreak,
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

  // ==================== PHASE 3: 3D ARMORED CORE BLIND SPELLING ====================
  const currentSpellWord = spellQueue[spellIdx];

  useEffect(() => {
    if (phase === 'spell') {
      const targetRef = repairState ? repairInputRef.current : spellInputRef.current;
      window.setTimeout(() => targetRef?.focus(), 60);
    }
  }, [phase, spellIdx, repairState]);

  const advanceSpell = useCallback(
    (wasMiss: boolean, currentChecks: number, currentHits: number, currentCoins: number) => {
      const nextIdx = spellIdx + 1;
      const totalLen = wasMiss ? spellQueue.length + 1 : spellQueue.length;
      if (nextIdx >= totalLen) {
        if (isBossRun) {
          finishSquad(currentHits, currentChecks, currentCoins);
        } else {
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
        speakEnglish(nextWord.word, state.speechRate);
      }
    },
    [
      spellIdx,
      spellQueue,
      isBossRun,
      finishSquad,
      enterContextPhase,
      squadWords,
      currentSpellWord,
      state.speechRate,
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
    const deltaCoins = ok ? Math.round((showHintLevel === 0 ? 220 : 140) * bonusMul) : 0;
    const nextCoins = earnedCoins + deltaCoins;

    setTotalChecks(nextChecks);
    setFirstTryHits(nextHits);

    SFX.weaponFire(equippedWeapon.archetype);
    emitRangeShot(-1, ok);

    if (ok) {
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      setEarnedCoins(nextCoins);
      SFX.hit(nextCombo + 1);
      setSpellPassBanner(`穿甲击爆！${currentSpellWord.word} (+${deltaCoins} 币)`);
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
    const deltaCoins = ok ? Math.round(180 * weaponMul * overdriveMul * headshotMul) : 0;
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
      if (isHeadshot) setHeadshotCount((h) => h + 1);
      SFX.hit(isHeadshot ? nextCombo + 4 : nextCombo + 2);
      triggerKillstreak(nextCombo, isHeadshot);
    } else {
      setCombo(0);
      setOperatorArmor((prev) => (prev <= 1 ? 3 : prev - 1));
      SFX.ricochet();
      SFX.damage();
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
        finishSquad(nextHits, nextChecks, nextCoins);
      } else {
        setContextIdx(nextIdx);
        setContextFeedback(null);
        setEmpDisabledIds([]);
        setContextOptions(
          buildFourOptions(squadWords[nextIdx], unitWords.length >= 4 ? unitWords : VOCAB_LIST)
        );
        speakEnglish(squadWords[nextIdx].example, state.speechRate);
      }
    }, ok ? 680 : 1250);
  };

  // Hotkeys: 1-4 shoot, Q = EMP Blast, E = Bullet Time, Space = Brief Next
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
    phase === 'map'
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
        word: opt.word,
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
  }, [phase, snipeOptions, snipeFeedback, contextOptions, contextFeedback, empDisabledIds]);

  const armorPct = useMemo(() => {
    if (phase !== 'spell' || !currentSpellWord) return 100;
    if (spellPassBanner) return 0;
    const len = Math.max(1, currentSpellWord.word.length);
    const activeLen = repairState ? repairState.repairText.length : spellInput.length;
    return Math.max(12, 100 - Math.round((activeLen / len) * 86));
  }, [phase, currentSpellWord, spellPassBanner, repairState, spellInput]);

  const phaseTitleMap: Record<SquadPhase, string> = {
    map: showArsenal ? '3D 军械改枪台 · 360° 实景检视' : '3D 实弹靶场 · 待命',
    brief: `1/4 · 3D 装弹建档 (${briefIdx + 1}/${squadWords.length})`,
    snipe: `2/4 · 3D 实弹清靶 (${snipeIdx + 1}/${snipeQueue.length})`,
    spell: `3/4 · 3D 重甲 Boss (${spellIdx + 1}/${spellQueue.length})`,
    context: `4/4 · 50M 狙击 (${contextIdx + 1}/${squadWords.length})`,
    summary: '3D 突围撤离完成',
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
      {/* ==================== PERSISTENT FULL-SIZE 3D WEBGL TACTICAL RANGE STAGE ==================== */}
      <section className={`range3d-stage-shell ${phase !== 'map' ? 'combat-tall' : ''}`}>
        <TacticalRange3D
          weapon={activeRangeWeapon}
          mode={range3DMode}
          targetLabels={active3DTargets}
          armorPct={armorPct}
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
            {phase !== 'map' && phase !== 'summary' && (
              <span
                className={`range3d-pill ${operatorArmor <= 1 ? 'danger' : 'emerald'}`}
                title="干员战术护甲（超时或打错目标会被敌方激光反击）"
              >
                <Shield size={13} /> {operatorArmor}/3
              </span>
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
                <Crosshair size={13} /> {showArsenal ? '返回靶场' : '3D 换枪'}
              </button>
            )}

            {phase !== 'map' && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setPhase('map');
                  setAdsActive(false);
                }}
              >
                <RotateCcw size={13} /> 撤出
              </button>
            )}
          </div>
        </div>

        {/* ULTRA-CLEAN LOBBY ACTION DOCK (ONLY 4 CONTROLS — ZERO CLUTTER!) */}
        {phase === 'map' && !showArsenal && (
          <div className="range3d-lobby-dock">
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
                {selectedIds.length > 0 ? `已选 ${selectedIds.length} 词 · 修改` : '选词 / 单元全选'}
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
                    ? `开始突围（已选 ${selectedIds.length} 词 · 5词/批）`
                    : `开始突围（已选 ${selectedIds.length} 词）`
                  : '随机 5 词开始突围'}
              </span>
            </button>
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
                <div style={{ fontSize: 12, color: '#cbd5e1' }}>{activeRangeWeapon.description}</div>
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
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontSize: 11.5, color: 'var(--accent-cyan)', fontFamily: 'var(--font-mono)' }}>
                    AP CARTRIDGE {briefIdx + 1}/{squadWords.length} · {squadTitle}
                  </div>
                  <div className="wb-syllable-word" style={{ justifyContent: 'flex-start', marginTop: 2 }}>
                    {splitSyllables(briefWord.word).map((chunk, i, arr) => (
                      <span key={`${chunk}-${i}`} className="wb-syllable-chunk">
                        <span>{chunk}</span>
                        {i < arr.length - 1 && <span className="wb-syllable-dot">·</span>}
                      </span>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => speakEnglish(briefWord.word, state.speechRate)}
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
                      <span>装弹完毕 · 进 3D 实弹清靶！</span>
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
                <span className="tag tag-amber">{currentSnipeWord.pos}</span>
                <strong style={{ fontSize: 20, color: '#f8fafc' }}>{currentSnipeWord.zh}</strong>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => speakEnglish(currentSnipeWord.word, state.speechRate)}
                >
                  <Headphones size={13} /> 听发音
                </button>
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
                      {snipeFeedback.headshot ? 'HEADSHOT 爆头双倍！' : '击倒目标！'}
                      <strong>{snipeFeedback.correctWord.word}</strong> ({snipeFeedback.correctWord.zh})
                      {snipeFeedback.coinsDelta ? ` +${snipeFeedback.coinsDelta} 币` : ''}
                    </span>
                  ) : (
                    <span>
                      遭敌方反击掉甲！正确目标已绿光锁定：<strong>{snipeFeedback.correctWord.word}</strong>（队尾复测）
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
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800 }}>{opt.word}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* ==================== PHASE 3 OVERLAY: 3D ARMORED CORE BLIND SPELLING ==================== */}
        {phase === 'spell' && currentSpellWord && (
          <>
            <div className="range3d-intel-banner">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
                <span className="tag tag-cyan">3D 重甲核心 · ARMOR {armorPct}%</span>
                <strong style={{ fontSize: 19, color: '#f8fafc' }}>
                  {currentSpellWord.pos} {currentSpellWord.zh}
                </strong>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => speakEnglish(currentSpellWord.word, state.speechRate)}
                >
                  <Volume2 size={13} /> 听读音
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
                      placeholder="盲拼敲下每个字母 = 实弹点射削甲（Enter 终结穿甲！）"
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
                      <Crosshair size={16} /> 穿甲击爆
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
                            fontFamily: 'var(--font-mono)',
                            fontSize: 16,
                            fontWeight: 800,
                            opacity: t.used ? 0.3 : 1,
                          }}
                          onClick={() => {
                            SFX.click();
                            emitRangeShot(-1, true, { micro: true });
                            setTiles((prev) => prev.map((x) => (x.id === t.id ? { ...x, used: true } : x)));
                            setSpellInput((prev) => prev + t.ch);
                          }}
                        >
                          {t.ch}
                        </button>
                      ))}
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
                <span className="tag tag-cyan">50M 狙击语境 ({contextIdx + 1}/{squadWords.length})</span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => speakEnglish(currentContextWord.example, state.speechRate)}
                >
                  <Headphones size={13} /> 重听电台句
                </button>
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

        {/* ==================== PHASE 5 OVERLAY: 3D EXTRACTION VICTORY ==================== */}
        {phase === 'summary' && (
          <div className="range3d-combat-bottom">
            <div className="range3d-brief-card" style={{ textAlign: 'center' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Award size={20} color="var(--accent-amber)" />
                <strong style={{ fontSize: 20 }}>3D 靶场清剿完成 · {squadTitle}</strong>
              </div>

              <div style={{ display: 'flex', justifyContent: 'center', gap: 18, marginTop: 8, flexWrap: 'wrap' }}>
                <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, color: 'var(--accent-emerald)' }}>
                  本轮攻克：{squadWords.length} 词
                </span>
                <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, color: 'var(--accent-cyan)' }}>
                  命中率：{firstTryPct}%
                </span>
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
                      <strong>{w.word}</strong> ({w.zh})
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
                      launchSquad(next5, `自选队列继续（剩 ${pendingBatchWords.length} 词）`, false, rest);
                    }}
                  >
                    <ArrowRight size={15} /> 继续下一批 5 词（剩 {pendingBatchWords.length} 词）
                  </button>
                ) : (
                  <button type="button" className="btn btn-primary" onClick={() => launchRandomFive(true)}>
                    <Shuffle size={15} /> 再抽 5 词继续 3D 突围
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-emerald"
                  onClick={() => onJumpToNextStage(sector)}
                >
                  <Zap size={15} /> 进入本单元听力 & 语法
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setPhase('map')}>
                  <RotateCcw size={14} /> 返回选词 & 换枪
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
                        <div className="wpicker-word">{w.word}</div>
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
    </div>
  );
}
