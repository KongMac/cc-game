import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Crosshair,
  Eye,
  Flame,
  Headphones,
  Keyboard,
  RotateCcw,
  ShieldAlert,
  Shuffle,
  Sparkles,
  Target,
  Volume2,
  Zap,
} from 'lucide-react';
import { SECTOR_MAP, SECTORS } from '../data/sectors';
import { VOCAB_LIST } from '../data/vocab';
import type { PlayerState, SectorId, SkillDimension, VocabWord, WrongBounty } from '../types/game';
import { SFX, speakEnglish } from '../utils/sound';

interface WordBreakthroughProps {
  state: PlayerState;
  initialSector?: SectorId;
  onSelectSector?: (sector: SectorId) => void;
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

/** Visual English syllable splitter for rapid decoding of long Grade 8 words */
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

/** Character-by-character laser diff between user spelling and target word */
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
  return shuffle([
    ...chars,
    extras[Math.floor(Math.random() * extras.length)],
    extras[Math.floor(Math.random() * extras.length)],
  ]).map((char) => ({ char, used: false }));
}

export function WordBreakthrough({
  state,
  initialSector = 'U1',
  onSelectSector,
  onRecordAnswer,
  onCompleteSquad,
  onJumpToNextStage,
}: WordBreakthroughProps) {
  const [sector, setSector] = useState<SectorId>(initialSector);
  const [phase, setPhase] = useState<SquadPhase>('map');
  const [squadTitle, setSquadTitle] = useState('随机 5 词突围小队');
  const [isBossMode, setIsBossMode] = useState(false);

  // Custom pick up to 5 words from the unit word matrix
  const [customSelectedIds, setCustomSelectedIds] = useState<string[]>([]);

  // Active 5-word (or 10-word Boss) squad
  const [squadWords, setSquadWords] = useState<VocabWord[]>([]);
  const [missedIds, setMissedIds] = useState<string[]>([]);
  const [firstTryHits, setFirstTryHits] = useState(0);
  const [firstTryTotal, setFirstTryTotal] = useState(0);
  const [reactionTimes, setReactionTimes] = useState<number[]>([]);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);

  // Phase 1: Rapid Brief
  const [briefIdx, setBriefIdx] = useState(0);

  // Phase 2: Rapid Audio-Context Sniper (with comeback re-queue on miss)
  const [snipeQueue, setSnipeQueue] = useState<VocabWord[]>([]);
  const [snipeIdx, setSnipeIdx] = useState(0);
  const [snipeOptions, setSnipeOptions] = useState<VocabWord[]>([]);
  const [snipePickedId, setSnipePickedId] = useState<string | null>(null);
  const [snipeShowZh, setSnipeShowZh] = useState(false);
  const [snipeSpeedLabel, setSnipeSpeedLabel] = useState('');
  const [snipeTimeLeft, setSnipeTimeLeft] = useState(100);
  const questionStartRef = useRef<number>(0);

  // Phase 3: Precision Blind Spelling + Laser Letter Diff + Mandatory Repair & Comeback Re-test
  const [spellQueue, setSpellQueue] = useState<VocabWord[]>([]);
  const [spellIdx, setSpellIdx] = useState(0);
  const [spellBlind, setSpellBlind] = useState(false);
  const [spellInput, setSpellInput] = useState('');
  const [showTilePad, setShowTilePad] = useState(false);
  const [spellTiles, setSpellTiles] = useState<{ char: string; used: boolean }[]>([]);
  const [repairMode, setRepairMode] = useState(false);
  const [lastWrongAttempt, setLastWrongAttempt] = useState('');
  const [spellPassFlash, setSpellPassFlash] = useState<string>('');
  const [requeuedOnceIds, setRequeuedOnceIds] = useState<string[]>([]);

  // Phase 4: Haidian Spoken-Sentence Context Blind Check (3 high-value shots)
  const [ctxQueue, setCtxQueue] = useState<VocabWord[]>([]);
  const [ctxIdx, setCtxIdx] = useState(0);
  const [ctxInput, setCtxInput] = useState('');
  const [ctxRepair, setCtxRepair] = useState(false);
  const [ctxLastWrong, setCtxLastWrong] = useState('');
  const [ctxPassFlash, setCtxPassFlash] = useState('');

  // Summary data
  const [summaryStats, setSummaryStats] = useState<{
    firstTryPct: number;
    avgMs: number;
    coinsEarned: number;
    starsDelta: number;
    passedBoss: boolean;
  } | null>(null);

  const unitWords = useMemo(() => VOCAB_LIST.filter((w) => w.sector === sector), [sector]);
  const sectorInfo = SECTOR_MAP[sector];

  const unitSquads = useMemo(() => {
    const groups: { index: number; label: string; words: VocabWord[] }[] = [];
    for (let i = 0; i < unitWords.length; i += 5) {
      const slice = unitWords.slice(i, i + 5);
      groups.push({
        index: groups.length + 1,
        label: `第 ${groups.length + 1} 小队（${slice.length} 词）`,
        words: slice,
      });
    }
    return groups;
  }, [unitWords]);

  const unitClearedCount = useMemo(
    () => unitWords.filter((w) => (state.vocabMastery[w.id]?.spellingHits || 0) > 0).length,
    [state.vocabMastery, unitWords]
  );
  const unitPct = unitWords.length > 0 ? Math.round((unitClearedCount / unitWords.length) * 100) : 0;

  const totalAllCleared = useMemo(
    () => VOCAB_LIST.filter((w) => (state.vocabMastery[w.id]?.spellingHits || 0) > 0).length,
    [state.vocabMastery]
  );

  const buildOptionsForWord = useCallback(
    (target: VocabWord) => {
      const sameUnit = unitWords.filter((w) => w.id !== target.id && w.word !== target.word);
      const fallback = VOCAB_LIST.filter((w) => w.id !== target.id && w.word !== target.word);
      const pool = sameUnit.length >= 3 ? sameUnit : fallback;
      const distractors = shuffle(pool).slice(0, 3);
      return shuffle([target, ...distractors]);
    },
    [unitWords]
  );

  // ==================== START SQUAD / BOSS LAUNCHERS ====================
  const launchSquad = (words: VocabWord[], title: string, boss = false) => {
    if (words.length === 0) return;
    SFX.click();
    setSquadWords(words);
    setSquadTitle(title);
    setIsBossMode(boss);
    setMissedIds([]);
    setRequeuedOnceIds([]);
    setFirstTryHits(0);
    setFirstTryTotal(0);
    setReactionTimes([]);
    setCombo(0);
    setMaxCombo(0);
    setSummaryStats(null);

    if (boss) {
      // Boss mode: jump straight into 10-word pure blind spelling!
      const ordered = shuffle(words);
      setSpellQueue(ordered);
      setSpellIdx(0);
      setSpellBlind(true);
      setSpellInput('');
      setShowTilePad(false);
      setSpellTiles(makeTilesForWord(ordered[0].word));
      setRepairMode(false);
      setLastWrongAttempt('');
      setSpellPassFlash('');
      setPhase('spell');
      speakEnglish(ordered[0].word, state.speechRate);
      return;
    }

    setBriefIdx(0);
    setPhase('brief');
    speakEnglish(words[0].word, state.speechRate);
  };

  const launchRandomFive = (unmasteredOnly = true) => {
    const unmastered = unitWords.filter((w) => (state.vocabMastery[w.id]?.spellingHits || 0) === 0);
    const weak = unitWords.filter((w) => {
      const rec = state.vocabMastery[w.id];
      return rec && rec.spellingMisses > 0;
    });
    let picked: VocabWord[] = [];
    if (unmasteredOnly) {
      const priority = shuffle([...new Set([...weak, ...unmastered])]);
      picked = priority.slice(0, 5);
      if (picked.length < 5) {
        const rest = shuffle(unitWords.filter((w) => !picked.some((p) => p.id === w.id)));
        picked = [...picked, ...rest.slice(0, 5 - picked.length)];
      }
    } else {
      picked = shuffle(unitWords).slice(0, 5);
    }
    launchSquad(picked, `${sectorInfo.unitLabel} · 随机 5 词速通`, false);
  };

  const launchUnitBoss = () => {
    const bossPool = shuffle(unitWords).slice(0, Math.min(10, unitWords.length));
    launchSquad(bossPool, `${sectorInfo.unitLabel} · 10 词全盲总检 Boss`, true);
  };

  // ==================== PHASE TRANSITIONS ====================
  const enterSnipePhase = useCallback(() => {
    const q = shuffle(squadWords);
    setSnipeQueue(q);
    setSnipeIdx(0);
    setSnipeOptions(buildOptionsForWord(q[0]));
    setSnipePickedId(null);
    setSnipeShowZh(false);
    setSnipeSpeedLabel('');
    setSnipeTimeLeft(100);
    questionStartRef.current = performance.now();
    setPhase('snipe');
    speakEnglish(q[0].word, state.speechRate);
  }, [buildOptionsForWord, squadWords, state.speechRate]);

  const enterSpellPhase = useCallback(() => {
    const q = shuffle(squadWords);
    setSpellQueue(q);
    setSpellIdx(0);
    setSpellBlind(false);
    setSpellInput('');
    setShowTilePad(false);
    setSpellTiles(makeTilesForWord(q[0].word));
    setRepairMode(false);
    setLastWrongAttempt('');
    setSpellPassFlash('');
    setPhase('spell');
    speakEnglish(q[0].word, state.speechRate);
  }, [squadWords, state.speechRate]);

  const enterContextPhase = useCallback(
    (latestMissed: string[]) => {
      // Pick 3 words prioritizing any word missed in Phase 2/3!
      const missedObjs = squadWords.filter((w) => latestMissed.includes(w.id));
      const others = shuffle(squadWords.filter((w) => !latestMissed.includes(w.id)));
      const q = [...shuffle(missedObjs), ...others].slice(0, Math.min(3, squadWords.length));
      setCtxQueue(q);
      setCtxIdx(0);
      setCtxInput('');
      setCtxRepair(false);
      setCtxLastWrong('');
      setCtxPassFlash('');
      setPhase('context');
      speakEnglish(q[0].example, Math.max(0.84, state.speechRate - 0.04));
    },
    [squadWords, state.speechRate]
  );

  const finishSquad = useCallback(
    (hitsFinal: number, totalFinal: number) => {
      const pct = totalFinal > 0 ? Math.round((hitsFinal / totalFinal) * 100) : 100;
      const avgMs =
        reactionTimes.length > 0
          ? Math.round(reactionTimes.reduce((a, b) => a + b, 0) / reactionTimes.length)
          : 1200;
      const passedBoss = !isBossMode || pct >= 80;
      const coinsEarned = isBossMode
        ? passedBoss
          ? 4500
          : 1200
        : Math.round(1800 + pct * 14);
      const starsDelta = isBossMode ? (passedBoss ? 2 : 0) : pct >= 80 ? 1 : 0;

      if (passedBoss) SFX.extractSuccess();
      else SFX.damage();

      setSummaryStats({ firstTryPct: pct, avgMs, coinsEarned, starsDelta, passedBoss });
      setPhase('summary');
      onCompleteSquad({
        sector,
        wordsCount: squadWords.length,
        firstTryPct: pct,
        isBoss: isBossMode,
        coinsEarned,
        starsDelta,
      });
    },
    [isBossMode, onCompleteSquad, reactionTimes, sector, squadWords.length]
  );

  // ==================== PHASE 2 REACTION BAR TIMER ====================
  useEffect(() => {
    if (phase !== 'snipe' || snipePickedId !== null) return;
    const start = performance.now();
    questionStartRef.current = start;
    const LIMIT_MS = 7500;
    const timer = window.setInterval(() => {
      const pct = Math.max(0, 100 - ((performance.now() - start) / LIMIT_MS) * 100);
      setSnipeTimeLeft(pct);
    }, 60);
    return () => window.clearInterval(timer);
  }, [phase, snipeIdx, snipePickedId]);

  // ==================== PHASE 2 HANDLER: RAPID SNIPE ====================
  const handleSnipePick = useCallback(
    (opt: VocabWord) => {
      const cur = snipeQueue[snipeIdx];
      if (!cur || snipePickedId !== null) return;
      const elapsed = Math.max(180, Math.round(performance.now() - questionStartRef.current));
      setSnipePickedId(opt.id);
      const correct = opt.id === cur.id;

      if (correct) {
        const nextCombo = combo + 1;
        setCombo(nextCombo);
        setMaxCombo((m) => Math.max(m, nextCombo));
        setReactionTimes((prev) => [...prev, elapsed]);
        setSnipeSpeedLabel(
          elapsed < 1600
            ? `⚡ ${(elapsed / 1000).toFixed(2)}s 极速爆头!`
            : `✓ ${(elapsed / 1000).toFixed(2)}s 精准击破`
        );
        SFX.rifleShot(nextCombo >= 3);
        SFX.hit(nextCombo);
      } else {
        setCombo(0);
        setSnipeSpeedLabel(`✗ 误射假目标 — 本词已追加队尾复测`);
        SFX.ricochet();
        SFX.damage();
        setMissedIds((prev) => (prev.includes(cur.id) ? prev : [...prev, cur.id]));
        // Re-queue missed word at the end of Phase 2 so it MUST be hit cleanly!
        setSnipeQueue((prev) => [...prev, cur]);
        speakEnglish(cur.word, 0.78);
      }

      onRecordAnswer({
        dimension: 'vocab',
        correct,
        vocabId: cur.id,
        vocabMode: 'recognition',
        coinsBonus: correct ? 260 : 0,
      });

      window.setTimeout(() => {
        const nextIndex = snipeIdx + 1;
        setSnipeQueue((latestQ) => {
          if (nextIndex < latestQ.length) {
            setSnipeIdx(nextIndex);
            setSnipeOptions(buildOptionsForWord(latestQ[nextIndex]));
            setSnipePickedId(null);
            setSnipeShowZh(false);
            setSnipeSpeedLabel('');
            setSnipeTimeLeft(100);
            speakEnglish(latestQ[nextIndex].word, state.speechRate);
          } else {
            enterSpellPhase();
          }
          return latestQ;
        });
      }, correct ? 520 : 1250);
    },
    [buildOptionsForWord, combo, enterSpellPhase, onRecordAnswer, snipeIdx, snipePickedId, snipeQueue, state.speechRate]
  );

  // ==================== KEYBOARD SHORTCUTS (PC 1/2/3/4, Space, Enter, R) ====================
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase === 'brief') {
        if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          const next = briefIdx + 1;
          if (next < squadWords.length) {
            SFX.click();
            setBriefIdx(next);
            speakEnglish(squadWords[next].word, state.speechRate);
          } else {
            SFX.scanner();
            enterSnipePhase();
          }
        } else if (e.code === 'KeyR' && squadWords[briefIdx]) {
          speakEnglish(squadWords[briefIdx].word, state.speechRate);
        }
      } else if (phase === 'snipe' && snipePickedId === null) {
        if (['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(e.code)) {
          const idx = Number(e.code.replace('Digit', '')) - 1;
          if (snipeOptions[idx]) {
            e.preventDefault();
            handleSnipePick(snipeOptions[idx]);
          }
        } else if (e.code === 'KeyR' && snipeQueue[snipeIdx]) {
          speakEnglish(snipeQueue[snipeIdx].word, state.speechRate);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [briefIdx, enterSnipePhase, handleSnipePick, phase, snipeIdx, snipeOptions, snipePickedId, snipeQueue, squadWords, state.speechRate]);

  // ==================== PHASE 3 HANDLER: PRECISION BLIND SPELL + LASER DIFF ====================
  const advanceSpellQueue = (nextQueue: VocabWord[], nextHits: number, nextTotal: number, latestMissed: string[]) => {
    const nextIdx = spellIdx + 1;
    if (nextIdx < nextQueue.length) {
      setSpellIdx(nextIdx);
      setSpellInput('');
      setSpellTiles(makeTilesForWord(nextQueue[nextIdx].word));
      setRepairMode(false);
      setLastWrongAttempt('');
      setSpellPassFlash('');
      speakEnglish(nextQueue[nextIdx].word, state.speechRate);
    } else if (isBossMode) {
      finishSquad(nextHits, nextTotal);
    } else {
      enterContextPhase(latestMissed);
    }
  };

  const handleSpellSubmit = () => {
    const cur = spellQueue[spellIdx];
    if (!cur || !spellInput.trim() || spellPassFlash) return;
    const cleanAttempt = spellInput.trim().toLowerCase();
    const target = cur.word.trim().toLowerCase();
    const isMatch = cleanAttempt === target;

    if (repairMode) {
      if (isMatch) {
        SFX.heal();
        setSpellPassFlash(`✓ 肌肉记忆热修复完成（${cur.word}）· 本词稍后将在队尾回马枪复测！`);
        window.setTimeout(() => {
          advanceSpellQueue(spellQueue, firstTryHits, firstTryTotal, missedIds);
        }, 720);
      } else {
        SFX.damage();
        setLastWrongAttempt(spellInput.trim());
        setSpellInput('');
        setSpellTiles(makeTilesForWord(cur.word));
        speakEnglish(cur.word, 0.72);
      }
      return;
    }

    const nextTotal = firstTryTotal + 1;
    const nextHits = firstTryHits + (isMatch ? 1 : 0);
    setFirstTryTotal(nextTotal);
    setFirstTryHits(nextHits);

    onRecordAnswer({
      dimension: 'vocab',
      correct: isMatch,
      vocabId: cur.id,
      vocabMode: 'spelling',
      coinsBonus: isMatch ? 420 : 0,
      wrongBounty: isMatch
        ? undefined
        : {
            sourceType: 'vocab',
            sector,
            prompt: `5词突围默写：${cur.zh} (${cur.exampleBlank})`,
            correctAnswer: cur.word,
            userAnswer: spellInput.trim(),
            ruleOrTip: cur.tip,
            rewardCoins: 2400,
          },
    });

    if (isMatch) {
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      setMaxCombo((m) => Math.max(m, nextCombo));
      SFX.hit(nextCombo);
      setSpellPassFlash(`✓ 一次盲拼击穿：${cur.word}！`);
      window.setTimeout(() => {
        advanceSpellQueue(spellQueue, nextHits, nextTotal, missedIds);
      }, 520);
    } else {
      setCombo(0);
      SFX.damage();
      setRepairMode(true);
      setLastWrongAttempt(spellInput.trim());
      setSpellInput('');
      setSpellTiles(makeTilesForWord(cur.word));
      speakEnglish(cur.word, 0.72);

      const nextMissed = missedIds.includes(cur.id) ? missedIds : [...missedIds, cur.id];
      setMissedIds(nextMissed);

      // Schedule 1 comeback re-test at the end of the spelling queue (unless boss exam)
      if (!isBossMode && !requeuedOnceIds.includes(cur.id)) {
        setRequeuedOnceIds((prev) => [...prev, cur.id]);
        setSpellQueue((prev) => [...prev, cur]);
      }
    }
  };

  // ==================== PHASE 4 HANDLER: SPOKEN SENTENCE CONTEXT CHECK ====================
  const handleCtxSubmit = () => {
    const cur = ctxQueue[ctxIdx];
    if (!cur || !ctxInput.trim() || ctxPassFlash) return;
    const ok = ctxInput.trim().toLowerCase() === cur.word.trim().toLowerCase();

    if (ctxRepair) {
      if (ok) {
        SFX.heal();
        setCtxPassFlash(`✓ 语境词形纠正通过：${cur.word}`);
        window.setTimeout(() => {
          const next = ctxIdx + 1;
          if (next < ctxQueue.length) {
            setCtxIdx(next);
            setCtxInput('');
            setCtxRepair(false);
            setCtxLastWrong('');
            setCtxPassFlash('');
            speakEnglish(ctxQueue[next].example, Math.max(0.84, state.speechRate - 0.04));
          } else {
            finishSquad(firstTryHits, firstTryTotal);
          }
        }, 620);
      } else {
        SFX.damage();
        setCtxLastWrong(ctxInput.trim());
        setCtxInput('');
        speakEnglish(cur.word, 0.72);
      }
      return;
    }

    const nextTotal = firstTryTotal + 1;
    const nextHits = firstTryHits + (ok ? 1 : 0);
    setFirstTryTotal(nextTotal);
    setFirstTryHits(nextHits);

    onRecordAnswer({
      dimension: 'vocab',
      correct: ok,
      vocabId: cur.id,
      vocabMode: 'spelling',
      coinsBonus: ok ? 500 : 0,
    });

    if (ok) {
      SFX.hit(combo + 2);
      setCombo((c) => c + 1);
      setCtxPassFlash(`✓ 听句验收命中：${cur.example}`);
      window.setTimeout(() => {
        const next = ctxIdx + 1;
        if (next < ctxQueue.length) {
          setCtxIdx(next);
          setCtxInput('');
          setCtxRepair(false);
          setCtxLastWrong('');
          setCtxPassFlash('');
          speakEnglish(ctxQueue[next].example, Math.max(0.84, state.speechRate - 0.04));
        } else {
          finishSquad(nextHits, nextTotal);
        }
      }, 650);
    } else {
      SFX.damage();
      setCombo(0);
      setCtxRepair(true);
      setCtxLastWrong(ctxInput.trim());
      setCtxInput('');
      speakEnglish(cur.word, 0.72);
    }
  };

  // ==================== VIEW: PHASE 1 — RAPID BRIEF ====================
  if (phase === 'brief') {
    const cur = squadWords[briefIdx];
    if (!cur) return null;
    const syllables = splitSyllables(cur.word);
    return (
      <div className="panel wb-arena-card">
        <div className="wb-phase-rail">
          <span className="wb-phase-step active">1. 极速建档 ({briefIdx + 1}/{squadWords.length})</span>
          <span className="wb-phase-step">2. 听音点射</span>
          <span className="wb-phase-step">3. 逐字盲拼</span>
          <span className="wb-phase-step">4. 听句验收</span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ marginLeft: 'auto', padding: '4px 10px', fontSize: 12 }}
            onClick={() => setPhase('map')}
          >
            退出
          </button>
        </div>

        <div className="panel-inset" style={{ textAlign: 'center', padding: '22px 16px', marginTop: 14 }}>
          <div style={{ fontSize: 12, color: 'var(--accent-cyan)', fontFamily: 'var(--font-mono)', marginBottom: 8 }}>
            TARGET {briefIdx + 1}/{squadWords.length} · 音节结构拆解（看清拼写再点下一步）
          </div>

          <div className="wb-syllable-word">
            {syllables.map((syl, i) => (
              <span key={i} className="wb-syllable-chunk">
                {syl}
                {i < syllables.length - 1 ? <span className="wb-syllable-dot">·</span> : null}
              </span>
            ))}
          </div>

          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 14.5, color: 'var(--accent-amber)', marginTop: 6 }}>
            {cur.ipa} · {cur.pos}
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, marginTop: 8 }}>{cur.zh}</div>

          <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => speakEnglish(cur.word, state.speechRate)}
            >
              <Volume2 size={14} /> 标准发音 [R]
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => speakEnglish(cur.word, 0.7)}
            >
              <Volume2 size={14} /> 0.7x 慢速拆音
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => speakEnglish(cur.example, state.speechRate)}
            >
              <Headphones size={14} /> 听例句语流
            </button>
          </div>
        </div>

        <div className="panel-inset" style={{ marginTop: 12 }}>
          <div style={{ fontSize: 14.5, lineHeight: 1.65 }}>
            <strong style={{ color: 'var(--accent-emerald)' }}>海淀实战句：</strong>
            {cur.example}
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3 }}>{cur.exampleZh}</div>
          <div className="formula-pill" style={{ marginTop: 9 }}>
            秒记口诀：{cur.tip}
          </div>
          {cur.intlUpgrade && (
            <div style={{ fontSize: 12, color: 'var(--accent-cyan)', marginTop: 7 }}>
              国际高中高阶替换：<strong>{cur.intlUpgrade}</strong>
            </div>
          )}
        </div>

        <button
          id="btn-wb-brief-next"
          type="button"
          className="btn btn-primary btn-lg"
          style={{ width: '100%', marginTop: 16 }}
          onClick={() => {
            const next = briefIdx + 1;
            if (next < squadWords.length) {
              SFX.click();
              setBriefIdx(next);
              speakEnglish(squadWords[next].word, state.speechRate);
            } else {
              SFX.scanner();
              enterSnipePhase();
            }
          }}
        >
          <span>
            {briefIdx + 1 < squadWords.length
              ? `锁定目标，看第 ${briefIdx + 2} 个词 → [Space]`
              : '5 词建档完毕 · 立刻进入极速听音靶场！ →'}
          </span>
        </button>
      </div>
    );
  }

  // ==================== VIEW: PHASE 2 — RAPID AUDIO-CONTEXT SNIPER ====================
  if (phase === 'snipe') {
    const cur = snipeQueue[snipeIdx];
    if (!cur) return null;
    return (
      <div className="panel wb-arena-card">
        <div className="wb-phase-rail">
          <span className="wb-phase-step done">1. 建档 ✓</span>
          <span className="wb-phase-step active">
            2. 听音点射 ({Math.min(snipeIdx + 1, snipeQueue.length)}/{snipeQueue.length})
          </span>
          <span className="wb-phase-step">3. 逐字盲拼</span>
          <span className="wb-phase-step">4. 听句验收</span>
          <span className="tag tag-amber" style={{ marginLeft: 'auto' }}>
            <Flame size={12} /> {combo} 连杀
          </span>
        </div>

        {/* High-tension reaction bar */}
        <div className="progress-track" style={{ marginTop: 12, height: 6 }}>
          <div
            className={`progress-fill ${snipeTimeLeft < 30 ? 'progress-fill-crimson' : ''}`}
            style={{ width: `${snipeTimeLeft}%`, transition: 'width 60ms linear' }}
          />
        </div>

        <div className="panel-inset" style={{ textAlign: 'center', marginTop: 12, padding: '18px 14px' }}>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => speakEnglish(cur.word, state.speechRate)}
            >
              <Volume2 size={15} /> 重放目标音频 [R]
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setSnipeShowZh((v) => !v)}
            >
              <Eye size={14} /> {snipeShowZh ? cur.zh : '偷看中文线索'}
            </button>
          </div>

          <div style={{ fontSize: 16.5, fontWeight: 700, lineHeight: 1.55, color: '#f8fafc' }}>
            {cur.exampleBlank}
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>
            {snipeShowZh ? `中文线索：${cur.zh} (${cur.pos})` : `词性提示：${cur.pos} · 电脑可直接按 1 / 2 / 3 / 4 秒射！`}
          </div>
        </div>

        <div className="option-grid" style={{ marginTop: 14 }}>
          {snipeOptions.map((opt, idx) => {
            const isPicked = snipePickedId === opt.id;
            const isRight = opt.id === cur.id;
            let cls = 'option-btn wb-snipe-target';
            if (snipePickedId !== null) {
              if (isRight) cls += ' correct';
              else if (isPicked) cls += ' wrong';
            }
            return (
              <button
                key={opt.id}
                type="button"
                className={cls}
                disabled={snipePickedId !== null}
                onClick={() => handleSnipePick(opt)}
              >
                <span className="option-key">{idx + 1}</span>
                <div style={{ textAlign: 'left' }}>
                  <div style={{ fontSize: 17, fontWeight: 800, fontFamily: 'var(--font-mono)' }}>
                    {opt.word}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    {snipePickedId !== null ? opt.zh : opt.pos}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {snipeSpeedLabel && (
          <div
            className={`killcam-box ${snipePickedId === cur.id ? '' : 'miss'}`}
            style={{ marginTop: 12, textAlign: 'center', fontWeight: 700 }}
          >
            {snipeSpeedLabel}
            {snipePickedId !== cur.id && (
              <div style={{ fontSize: 12.5, fontWeight: 500, marginTop: 4 }}>
                正确目标：<strong>{cur.word}</strong> ({cur.zh}) · {cur.tip}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // ==================== VIEW: PHASE 3 — PRECISION BLIND SPELL + LASER DIFF ====================
  if (phase === 'spell') {
    const cur = spellQueue[spellIdx];
    if (!cur) return null;
    const diff = repairMode && lastWrongAttempt ? buildLetterDiff(lastWrongAttempt, cur.word) : null;
    const isComeback = spellIdx >= squadWords.length;

    return (
      <div className="panel wb-arena-card">
        <div className="wb-phase-rail">
          {!isBossMode && <span className="wb-phase-step done">1. 建档 ✓</span>}
          {!isBossMode && <span className="wb-phase-step done">2. 点射 ✓</span>}
          <span className="wb-phase-step active">
            {isBossMode ? '单元总检全盲默写' : '3. 逐字盲拼'} ({spellIdx + 1}/{spellQueue.length})
          </span>
          {!isBossMode && <span className="wb-phase-step">4. 听句验收</span>}
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ marginLeft: 'auto', padding: '4px 10px', fontSize: 12 }}
            onClick={() => setPhase('map')}
          >
            退出
          </button>
        </div>

        <div className="panel-inset" style={{ textAlign: 'center', marginTop: 14, padding: '18px 14px' }}>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
            {isComeback && <span className="tag tag-crimson">🔥 错词回马枪复测</span>}
            {!isBossMode && (
              <button
                type="button"
                className={`btn btn-sm ${spellBlind ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setSpellBlind((v) => !v)}
              >
                {spellBlind ? '当前：纯全盲无提示' : '切换为纯全盲'}
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => speakEnglish(cur.word, state.speechRate)}
            >
              <Volume2 size={14} /> 标准音
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => speakEnglish(cur.word, 0.7)}
            >
              <Volume2 size={14} /> 慢速拆音
            </button>
          </div>

          <div style={{ fontSize: 23, fontWeight: 800 }}>
            {cur.zh}{' '}
            <span style={{ fontSize: 13.5, color: 'var(--accent-amber)', fontFamily: 'var(--font-mono)' }}>
              {cur.pos} {!spellBlind ? cur.ipa : ''}
            </span>
          </div>
          <div style={{ fontSize: 14, color: 'var(--text-secondary)', marginTop: 6 }}>{cur.exampleBlank}</div>
        </div>

        {/* Laser Letter-by-Letter Diff when misspelled */}
        {diff && (
          <div className="killcam-box miss" style={{ marginTop: 12 }}>
            <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 8 }}>
              激光逐位纠错（看红格错在哪一位 → 亲手完整敲对一遍立刻解锁！）：
            </div>
            <div className="wb-diff-row">
              <span className="wb-diff-label">你拼的：</span>
              {diff.attemptCells.map((cell, i) => (
                <span key={i} className={`wb-diff-char ${cell.ok ? 'ok' : 'bad'}`}>
                  {cell.char}
                </span>
              ))}
            </div>
            <div className="wb-diff-row" style={{ marginTop: 6 }}>
              <span className="wb-diff-label">正确词：</span>
              {diff.targetCells.map((cell, i) => (
                <span key={i} className={`wb-diff-char ${cell.ok ? 'ok' : 'fix'}`}>
                  {cell.char}
                </span>
              ))}
            </div>
            <div className="formula-pill" style={{ marginTop: 8 }}>
              音节拆解：{splitSyllables(cur.word).join(' · ')} | {cur.tip}
            </div>
          </div>
        )}

        {/* Live character slot visualizer (shown in standard mode or during active repair) */}
        {(!spellBlind || repairMode) && (
          <div className="spelling-slots" style={{ margin: '14px 0 10px' }}>
            {cur.word.split('').map((ch, idx) => {
              const typed = spellInput[idx] || '';
              const hint =
                repairMode
                  ? ch
                  : idx === 0 || ch === '-' || ch === ' '
                    ? ch
                    : '';
              return (
                <div
                  key={idx}
                  className={`letter-slot ${typed ? 'filled' : ''}`}
                  style={{ opacity: !typed && repairMode ? 0.45 : 1 }}
                >
                  {typed || hint}
                </div>
              );
            })}
          </div>
        )}

        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <input
            id="input-wb-spell"
            type="text"
            className="tactical-input"
            style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, letterSpacing: '0.06em' }}
            placeholder={
              repairMode
                ? `亲手完整敲出 ${cur.word} 完成热修复...`
                : spellBlind
                  ? '全盲听写：直接敲完整单词后回车...'
                  : `首字母 ${cur.word[0]}，共 ${cur.word.length} 位，直接敲词后回车...`
            }
            value={spellInput}
            onChange={(e) => {
              SFX.keyTap();
              setSpellInput(e.target.value);
            }}
            onKeyDown={(e) => e.key === 'Enter' && handleSpellSubmit()}
            autoFocus
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
          />
          <button
            id="btn-wb-spell-submit"
            type="button"
            className={`btn ${repairMode ? 'btn-emerald' : 'btn-primary'}`}
            disabled={!spellInput.trim() || !!spellPassFlash}
            onClick={handleSpellSubmit}
          >
            {repairMode ? '修复' : '确认'}
          </button>
        </div>

        {/* Optional expandable mobile anti-typo tile pad */}
        {!isBossMode && (
          <div style={{ marginTop: 10 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ fontSize: 12 }}
              onClick={() => setShowTilePad((v) => !v)}
            >
              <Keyboard size={13} /> {showTilePad ? '收起字母块键盘' : '展开防错字母块（长词辅助）'}
            </button>
            {showTilePad && (
              <div className="letter-bank" style={{ marginTop: 8 }}>
                {spellTiles.map((tile, idx) => (
                  <button
                    key={`${tile.char}-${idx}`}
                    type="button"
                    className="letter-tile"
                    disabled={tile.used}
                    onClick={() => {
                      SFX.keyTap();
                      setSpellInput((prev) => prev + tile.char);
                      setSpellTiles((prev) =>
                        prev.map((t, i) => (i === idx ? { ...t, used: true } : t))
                      );
                    }}
                  >
                    {tile.char}
                  </button>
                ))}
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setSpellInput('');
                    setSpellTiles(makeTilesForWord(cur.word));
                  }}
                >
                  清空
                </button>
              </div>
            )}
          </div>
        )}

        {spellPassFlash && (
          <div className="killcam-box" style={{ marginTop: 12, fontWeight: 700, textAlign: 'center' }}>
            {spellPassFlash}
          </div>
        )}
      </div>
    );
  }

  // ==================== VIEW: PHASE 4 — SPOKEN SENTENCE CONTEXT CHECK ====================
  if (phase === 'context') {
    const cur = ctxQueue[ctxIdx];
    if (!cur) return null;
    const diff = ctxRepair && ctxLastWrong ? buildLetterDiff(ctxLastWrong, cur.word) : null;
    return (
      <div className="panel wb-arena-card">
        <div className="wb-phase-rail">
          <span className="wb-phase-step done">1. 建档 ✓</span>
          <span className="wb-phase-step done">2. 点射 ✓</span>
          <span className="wb-phase-step done">3. 盲拼 ✓</span>
          <span className="wb-phase-step active">
            4. 听句实战验收 ({ctxIdx + 1}/{ctxQueue.length})
          </span>
        </div>

        <div className="panel-inset" style={{ marginTop: 14, padding: '20px 16px', textAlign: 'center' }}>
          <span className="tag tag-cyan" style={{ marginBottom: 8 }}>
            <Headphones size={12} /> 听完整英语原句 → 填入句中缺词（海淀听力+填空双重落地）
          </span>
          <div style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.6, marginTop: 8 }}>
            {cur.exampleBlank}
          </div>
          <div style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 6 }}>
            句意：{cur.exampleZh}
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 12 }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => speakEnglish(cur.example, Math.max(0.84, state.speechRate - 0.04))}
            >
              <Volume2 size={14} /> 重听整句
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => speakEnglish(cur.word, 0.78)}
            >
              单听目标词
            </button>
          </div>
        </div>

        {diff && (
          <div className="killcam-box miss" style={{ marginTop: 12 }}>
            <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>
              对比纠正 → 亲手敲对完整单词锁定终检：
            </div>
            <div className="wb-diff-row">
              <span className="wb-diff-label">你拼的：</span>
              {diff.attemptCells.map((c, i) => (
                <span key={i} className={`wb-diff-char ${c.ok ? 'ok' : 'bad'}`}>
                  {c.char}
                </span>
              ))}
            </div>
            <div className="wb-diff-row" style={{ marginTop: 5 }}>
              <span className="wb-diff-label">正确词：</span>
              {diff.targetCells.map((c, i) => (
                <span key={i} className={`wb-diff-char ${c.ok ? 'ok' : 'fix'}`}>
                  {c.char}
                </span>
              ))}
            </div>
          </div>
        )}

        <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
          <input
            type="text"
            className="tactical-input"
            style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}
            placeholder={ctxRepair ? `敲入 ${cur.word} 完成纠正...` : '直接敲入句中缺失的英文单词...'}
            value={ctxInput}
            onChange={(e) => {
              SFX.keyTap();
              setCtxInput(e.target.value);
            }}
            onKeyDown={(e) => e.key === 'Enter' && handleCtxSubmit()}
            autoFocus
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
          />
          <button
            type="button"
            className={`btn ${ctxRepair ? 'btn-emerald' : 'btn-primary'}`}
            disabled={!ctxInput.trim() || !!ctxPassFlash}
            onClick={handleCtxSubmit}
          >
            {ctxRepair ? '纠正' : '验收'}
          </button>
        </div>

        {ctxPassFlash && (
          <div className="killcam-box" style={{ marginTop: 12, fontWeight: 700, textAlign: 'center' }}>
            {ctxPassFlash}
          </div>
        )}
      </div>
    );
  }

  // ==================== VIEW: SQUAD / BOSS SUMMARY ====================
  if (phase === 'summary' && summaryStats) {
    return (
      <div className="panel wb-arena-card" style={{ textAlign: 'center' }}>
        <span className={`tag ${summaryStats.passedBoss ? 'tag-emerald' : 'tag-crimson'}`} style={{ fontSize: 13 }}>
          <Award size={14} /> {summaryStats.passedBoss ? 'SQUAD CLEARED · 本轮突围通关' : 'BOSS RETRY · 差一点达标'}
        </span>
        <h1 style={{ fontSize: 26, margin: '10px 0 6px' }}>
          {squadTitle} — {summaryStats.passedBoss ? '全部击穿！' : '错词已录入复仇队列'}
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, margin: '0 0 16px' }}>
          {sectorInfo.unitLabel}（{sectorInfo.titleEn}）当前实拼总进度：
          <strong style={{ color: 'var(--accent-emerald)' }}>
            {' '}
            {unitClearedCount} / {unitWords.length} 词（{unitPct}%）
          </strong>
        </p>

        <div className="grid-4" style={{ marginBottom: 16 }}>
          <div className="panel-inset">
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>首次盲拼命中</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 22, fontWeight: 800, color: 'var(--accent-emerald)' }}>
              {summaryStats.firstTryPct}%
            </div>
          </div>
          <div className="panel-inset">
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>最高连击</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 22, fontWeight: 800, color: 'var(--accent-amber)' }}>
              {maxCombo} 杀
            </div>
          </div>
          <div className="panel-inset">
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>平均反应速度</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 22, fontWeight: 800, color: 'var(--accent-cyan)' }}>
              {(summaryStats.avgMs / 1000).toFixed(2)}s
            </div>
          </div>
          <div className="panel-inset">
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>结算奖励</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 20, fontWeight: 800, color: '#facc15' }}>
              +{summaryStats.coinsEarned.toLocaleString()}币
            </div>
          </div>
        </div>

        <div className="panel-inset" style={{ textAlign: 'left', marginBottom: 16 }}>
          <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--accent-amber)', marginBottom: 8 }}>
            本轮 {squadWords.length} 词战果核对：
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {squadWords.map((w) => {
              const hadMiss = missedIds.includes(w.id);
              return (
                <button
                  key={w.id}
                  type="button"
                  className={`tag ${hadMiss ? 'tag-amber' : 'tag-emerald'}`}
                  style={{ padding: '6px 10px', fontSize: 13 }}
                  onClick={() => speakEnglish(w.word, state.speechRate)}
                >
                  {hadMiss ? '↺ 复测通过 ' : '✓ 一次过 '}
                  <strong>{w.word}</strong> ({w.zh})
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => launchRandomFive(true)}
          >
            <Shuffle size={16} /> 再抽 5 词继续突围（3 分钟）
          </button>
          <button
            type="button"
            className="btn btn-emerald"
            onClick={() => onJumpToNextStage(sector)}
          >
            <ArrowRight size={16} /> 进入本单元听力 & 语法实战
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => setPhase('map')}>
            <RotateCcw size={15} /> 返回单元词汇地图
          </button>
        </div>
      </div>
    );
  }

  // ==================== VIEW: DEFAULT — UNIT WORD BREAKTHROUGH MAP ====================
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Step 1 Banner + Unit Selector */}
      <div className="panel">
        <div className="section-header" style={{ marginBottom: 10 }}>
          <div>
            <span className="tag tag-amber">
              <Target size={12} /> STEP 1 · 先过单词关 · 5 词小队 3 分钟极速闭环（零废操作）
            </span>
            <h1 style={{ fontSize: 24, marginTop: 6 }}>
              {sectorInfo.unitLabel}：{sectorInfo.titleEn}（{sectorInfo.titleZh}）
            </h1>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>全学期实拼总进度</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 19, fontWeight: 800, color: 'var(--accent-emerald)' }}>
              {totalAllCleared} / {VOCAB_LIST.length} 词
            </div>
          </div>
        </div>

        {/* Unit Selector Pills */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
          {SECTORS.map((sec) => {
            const list = VOCAB_LIST.filter((w) => w.sector === sec.id);
            const done = list.filter((w) => (state.vocabMastery[w.id]?.spellingHits || 0) > 0).length;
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
                  setCustomSelectedIds([]);
                  onSelectSector?.(sec.id);
                }}
              >
                <span>{sec.id === 'G7' ? '初一地基' : sec.id}</span>
                <span style={{ opacity: 0.8, fontFamily: 'var(--font-mono)', fontSize: 11 }}>
                  {done}/{list.length}
                </span>
              </button>
            );
          })}
        </div>

        {/* Unit Clearance Progress & Primary 5-Word Launchers */}
        <div className="panel-inset" style={{ marginBottom: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, flexWrap: 'wrap', gap: 6 }}>
            <strong style={{ fontSize: 14 }}>
              本单元实拼通关率：{unitClearedCount} / {unitWords.length} 词（{unitPct}%）
            </strong>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              每 5 词走完「建档 → 听音点射 → 逐字盲拼+红绿纠错 → 听句验收」即点亮通关 ✓
            </span>
          </div>
          <div className="progress-track" style={{ height: 9 }}>
            <div className="progress-fill" style={{ width: `${unitPct}%` }} />
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
            <button
              id="btn-wb-random-5"
              type="button"
              className="btn btn-primary btn-lg"
              onClick={() => launchRandomFive(true)}
            >
              <Shuffle size={18} />
              <span>随机抽 5 词突围（3 分钟速通）</span>
            </button>
            <button
              id="btn-wb-boss-10"
              type="button"
              className="btn btn-danger"
              onClick={launchUnitBoss}
            >
              <Crosshair size={16} />
              <span>单元 Boss 总检（10 词全盲）</span>
            </button>
            <button
              type="button"
              className="btn btn-emerald"
              onClick={() => onJumpToNextStage(sector)}
            >
              <Zap size={16} />
              <span>已背熟？进本单元听力 & 语法 →</span>
            </button>
          </div>
        </div>

        {/* Fixed 5-Word Squads for Systematic Unit Clearance */}
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent-amber)', marginBottom: 8 }}>
          按小队顺序清空 {sectorInfo.unitLabel}（每次只啃 5 个词，3~4 分钟一把，绝不卡壳）：
        </div>
        <div className="grid-4" style={{ gap: 10 }}>
          {unitSquads.map((sq) => {
            const done = sq.words.filter((w) => (state.vocabMastery[w.id]?.spellingHits || 0) > 0).length;
            const allDone = done === sq.words.length;
            return (
              <button
                key={sq.index}
                id={`btn-wb-squad-${sq.index}`}
                type="button"
                className={`sector-card ${allDone ? '' : 'featured'}`}
                style={
                  allDone
                    ? { borderColor: 'var(--accent-emerald)', background: 'rgba(45, 212, 138, 0.08)' }
                    : undefined
                }
                onClick={() => launchSquad(sq.words, `${sectorInfo.unitLabel} · ${sq.label}`, false)}
              >
                <div className="sector-code-row">
                  <span className="sector-code">SQUAD 0{sq.index}</span>
                  <span className={`tag ${allDone ? 'tag-emerald' : 'tag-amber'}`}>
                    {allDone ? '已全通 ✓' : `${done}/${sq.words.length} 已通`}
                  </span>
                </div>
                <div style={{ fontWeight: 700, fontSize: 14.5 }}>{sq.label}</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5, marginTop: 2 }}>
                  {sq.words.map((w) => w.word).join(' · ')}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Full Unit Word Matrix (Inspect / Audio / Custom-Pick Any 5 Words) */}
      <div className="panel">
        <div className="section-header" style={{ marginBottom: 10 }}>
          <div>
            <h2 style={{ fontSize: 17 }}>
              {sectorInfo.unitLabel} 全词清单（点击发音 · 可勾选任意词组成专属小队）
            </h2>
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>
              语法核心：{sectorInfo.grammarTopic}
            </div>
          </div>
          {customSelectedIds.length > 0 && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                const chosen = unitWords.filter((w) => customSelectedIds.includes(w.id));
                launchSquad(chosen, `${sectorInfo.unitLabel} · 自选 ${chosen.length} 词特训`, false);
              }}
            >
              <Sparkles size={14} /> 用勾选的 {customSelectedIds.length} 个词立刻开打！
            </button>
          )}
        </div>

        <div className="grid-3" style={{ gap: 9 }}>
          {unitWords.map((w) => {
            const rec = state.vocabMastery[w.id];
            const spelled = (rec?.spellingHits || 0) > 0;
            const recognized = (rec?.recognitionHits || 0) > 0;
            const weak = (rec?.spellingMisses || 0) > 0;
            const checked = customSelectedIds.includes(w.id);

            return (
              <div
                key={w.id}
                className="panel-inset"
                style={{
                  padding: '10px 12px',
                  borderColor: checked
                    ? 'var(--accent-amber)'
                    : spelled
                      ? 'rgba(45, 212, 138, 0.45)'
                      : weak
                        ? 'rgba(229, 72, 77, 0.5)'
                        : undefined,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <button
                    type="button"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      fontWeight: 800,
                      fontSize: 15.5,
                      fontFamily: 'var(--font-mono)',
                      color: '#f8fafc',
                    }}
                    onClick={() => speakEnglish(w.word, state.speechRate)}
                    title="点击听标准发音"
                  >
                    <Volume2 size={14} color="var(--accent-cyan)" />
                    <span>{w.word}</span>
                  </button>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    {spelled ? (
                      <span className="tag tag-emerald" style={{ fontSize: 10.5 }}>
                        <CheckCircle2 size={11} /> 已实拼
                      </span>
                    ) : weak ? (
                      <span className="tag tag-crimson" style={{ fontSize: 10.5 }}>
                        <ShieldAlert size={11} /> 易拼错
                      </span>
                    ) : recognized ? (
                      <span className="tag tag-cyan" style={{ fontSize: 10.5 }}>只认未拼</span>
                    ) : (
                      <span className="tag" style={{ fontSize: 10.5 }}>未攻克</span>
                    )}
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        setCustomSelectedIds((prev) =>
                          prev.includes(w.id) ? prev.filter((id) => id !== w.id) : [...prev, w.id].slice(0, 8)
                        );
                      }}
                      title="勾选加入自定义小队"
                      style={{ width: 16, height: 16, accentColor: 'var(--accent-amber)', cursor: 'pointer' }}
                    />
                  </div>
                </div>

                <div style={{ fontSize: 13, color: 'var(--text-primary)', marginTop: 4 }}>
                  <span style={{ color: 'var(--accent-amber)', fontFamily: 'var(--font-mono)', fontSize: 11.5 }}>
                    {w.pos}
                  </span>{' '}
                  {w.zh}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 3, lineHeight: 1.45 }}>
                  {w.tip}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
