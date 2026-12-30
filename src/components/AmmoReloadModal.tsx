import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Crosshair,
  Headphones,
  Shield,
  Sparkles,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { buildSpellingChoiceOptions } from '../data/campaignSystem';
import { VOCAB_LIST } from '../data/vocab';
import type { SectorId, VocabModality, VocabWord } from '../types/game';
import {
  buildIsomorphicVocabRetest,
  buildTransferVocabQuestion,
  pickSmartVocabDistractors,
  recordConceptTransferPass,
  recordDynamicMutationServed,
  shuffleOptionsBalanced,
} from '../utils/antiMemorizeEngine';
import {
  buildReasoningProbe,
  evaluateAnswerAuthenticity,
  recordTrueMasteryEvidence,
  type DeepMasteryModality,
  type ReasoningProbeSpec,
} from '../utils/deepMasteryEngine';
import { isWeChatMpLearningMode } from '../utils/mpCompliance';
import { SFX, speakEnglish, speakWordEnZh, stopSpeech } from '../utils/sound';

export interface AmmoReloadResult {
  roundsLoaded: number;
  perfectOvercharge: boolean;
  correctCount: number;
  totalCount: number;
  bonusCoins: number;
  newlyMasteredWordIds: string[];
  wrongWordIds: string[];
}

export interface AmmoReloadModalProps {
  open: boolean;
  accountId: string;
  sectorId: SectorId;
  vocabPool: VocabWord[];
  speechRate: number;
  magCapacity?: number;
  isFirstUnlock?: boolean;
  onClose: () => void;
  onComplete: (result: AmmoReloadResult) => void;
}

interface ReloadRoundItem {
  id: string;
  roundIndex: number;
  badge: string;
  modality: VocabModality;
  word: VocabWord;
  prompt: string;
  subPrompt: string;
  options: string[];
  answerIndex: number;
  correctText: string;
  showSpeakerBeforeAnswer: boolean;
  blindAudio: boolean;
  fingerprint: string;
  isIsomorphicTwin?: boolean;
}

function toDeepMasteryModality(m: VocabModality, isTwin?: boolean): DeepMasteryModality {
  if (isTwin) return 'isomorphic_twin';
  if (m === 'en2zh' || m === 'zh2en' || m === 'audio_only' || m === 'context_cloze' || m === 'morph_form') {
    return m;
  }
  return 'context_cloze';
}

const UI_EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]|\uFE0F/gu;
function stripEmoji(raw: string): string {
  return raw.replace(UI_EMOJI_RE, '').replace(/\s+/g, ' ').trim();
}

function fisherYatesPick<T>(arr: readonly T[], count: number, seed: number): T[] {
  const copy = [...arr];
  let s = (Math.abs(Math.floor(seed)) || 1) >>> 0;
  const nextRand = () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy.slice(0, count);
}

function buildAmmoReloadSession(
  accountId: string,
  sectorId: SectorId,
  vocabPool: readonly VocabWord[],
  sessionSeed: number,
  mpLearning: boolean
): ReloadRoundItem[] {
  const effectiveFallback = vocabPool.length >= 4 ? vocabPool : VOCAB_LIST;
  const sectorMatches = vocabPool.filter((w) => w.sector === sectorId);
  const primaryPool =
    sectorMatches.length >= 3
      ? sectorMatches
      : vocabPool.length >= 3
        ? vocabPool
        : VOCAB_LIST;

  const pickedWords = fisherYatesPick(primaryPool, 3, sessionSeed);
  while (pickedWords.length < 3) {
    const nextFallback = VOCAB_LIST.find(
      (w) => !pickedWords.some((p) => p.id === w.id)
    );
    if (!nextFallback) break;
    pickedWords.push(nextFallback);
  }

  let prevAnswerSlot: number | undefined;
  const rounds: ReloadRoundItem[] = [];

  // Round 1: Listen / Meaning Precision Load (with speaker button)
  const w0 = pickedWords[0];
  if (w0) {
    const useAudioFirst = sessionSeed % 2 === 0;
    const q0 = buildTransferVocabQuestion(w0, primaryPool, {
      modality: useAudioFirst ? 'audio_only' : 'en2zh',
      avoidAnswerIndex: prevAnswerSlot,
      fallbackPool: effectiveFallback,
      accountId,
      seed: sessionSeed + 17,
    });
    prevAnswerSlot = q0.answerIndex;
    rounds.push({
      id: `ar-r1-${w0.id}-${sessionSeed}`,
      roundIndex: 0,
      badge: mpLearning ? '第 1 匣 · 听音辨义充能' : '第 1 发 · 听音词义压弹',
      modality: q0.modality,
      word: w0,
      prompt: q0.blindAudio
        ? '点击播音听清发音，选出唯一正确词义或拼写'
        : stripEmoji(q0.prompt),
      subPrompt: stripEmoji(
        q0.subPrompt || `${w0.pos} · 选准即装填 +2 ${mpLearning ? '能量' : '发弹药'}`
      ),
      options: q0.options,
      answerIndex: q0.answerIndex,
      correctText: q0.correctText,
      showSpeakerBeforeAnswer: true,
      blindAudio: Boolean(q0.blindAudio),
      fingerprint: q0.fingerprint,
    });
  }

  // Round 2: Contextual Blank Fill Load (silent before answer)
  const w1 = pickedWords[1] || pickedWords[0];
  if (w1) {
    const q1 = buildTransferVocabQuestion(w1, primaryPool, {
      modality: 'context_cloze',
      avoidAnswerIndex: prevAnswerSlot,
      fallbackPool: effectiveFallback,
      accountId,
      seed: sessionSeed + 41,
    });
    prevAnswerSlot = q1.answerIndex;
    rounds.push({
      id: `ar-r2-${w1.id}-${sessionSeed}`,
      roundIndex: 1,
      badge: mpLearning ? '第 2 匣 · 语境补词充能' : '第 2 发 · 语境补词压弹',
      modality: q1.modality,
      word: w1,
      prompt: stripEmoji(q1.prompt),
      subPrompt: stripEmoji(q1.subPrompt || '结合上下文语境补全核心词'),
      options: q1.options,
      answerIndex: q1.answerIndex,
      correctText: q1.correctText,
      showSpeakerBeforeAnswer: false,
      blindAudio: false,
      fingerprint: q1.fingerprint,
    });
  }

  // Round 3: Precision Spelling / Collocation Quick-Check Load (anti-repeat slot)
  const w2 = pickedWords[2] || pickedWords[0];
  if (w2) {
    const useMorph = sessionSeed % 3 === 0;
    if (useMorph) {
      const q2 = buildTransferVocabQuestion(w2, primaryPool, {
        modality: 'morph_form',
        avoidAnswerIndex: prevAnswerSlot,
        fallbackPool: effectiveFallback,
        accountId,
        seed: sessionSeed + 73,
      });
      rounds.push({
        id: `ar-r3-${w2.id}-${sessionSeed}`,
        roundIndex: 2,
        badge: mpLearning ? '第 3 匣 · 词形搭配充能' : '第 3 发 · 拼写搭配压弹',
        modality: q2.modality,
        word: w2,
        prompt: stripEmoji(q2.prompt),
        subPrompt: stripEmoji(q2.subPrompt || '选出符合搭配与词形的正确形式'),
        options: q2.options,
        answerIndex: q2.answerIndex,
        correctText: q2.correctText,
        showSpeakerBeforeAnswer: false,
        blindAudio: false,
        fingerprint: q2.fingerprint,
      });
    } else {
      const smartDistractors = pickSmartVocabDistractors(w2, primaryPool, 3, {
        modality: 'zh2en',
        fallbackPool: effectiveFallback,
        seed: sessionSeed + 89,
      });
      const spellRaw = buildSpellingChoiceOptions(
        w2.word,
        smartDistractors.length >= 3 ? [w2, ...smartDistractors] : [...effectiveFallback]
      );
      const balanced = shuffleOptionsBalanced(
        spellRaw.options,
        spellRaw.answerIndex,
        `ammo-spell:${w2.id}:${sessionSeed}`,
        { avoidAnswerIndex: prevAnswerSlot, seed: sessionSeed + 97 }
      );
      recordDynamicMutationServed(accountId, 1);
      rounds.push({
        id: `ar-r3-${w2.id}-${sessionSeed}`,
        roundIndex: 2,
        badge: mpLearning ? '第 3 匣 · 精准拼写充能' : '第 3 发 · 精准拼写压弹',
        modality: 'zh2en',
        word: w2,
        prompt: `${w2.pos} ${w2.zh}`,
        subPrompt: `静默辨形 · 选出唯一正确拼写（音标 ${w2.ipa}）`,
        options: balanced.options,
        answerIndex: balanced.answerIndex,
        correctText: w2.word,
        showSpeakerBeforeAnswer: false,
        blindAudio: false,
        fingerprint: `ammo:spell:${w2.id}:s${balanced.answerIndex}`,
      });
    }
  }

  return rounds;
}

export function AmmoReloadModal({
  open,
  accountId,
  sectorId,
  vocabPool,
  speechRate,
  magCapacity = 6,
  isFirstUnlock = false,
  onClose,
  onComplete,
}: AmmoReloadModalProps) {
  const mpLearning = isWeChatMpLearningMode();
  const safeCapacity = Math.max(3, Math.min(12, Math.floor(magCapacity)));
  const [sessionSeed, setSessionSeed] = useState<number>(() => Date.now());
  const [roundIdx, setRoundIdx] = useState(0);
  const [roundsLoaded, setRoundsLoaded] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [masteredIds, setMasteredIds] = useState<string[]>([]);
  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const [justSlammedCount, setJustSlammedCount] = useState(0);
  const [extraTwinRounds, setExtraTwinRounds] = useState<ReloadRoundItem[]>([]);
  const [feedback, setFeedback] = useState<null | {
    ok: boolean;
    chosenIdx: number;
    correctIdx: number;
    word: VocabWord;
    correctText: string;
    addedRounds: number;
  }>(null);
  const [activeProbe, setActiveProbe] = useState<null | {
    probe: ReasoningProbeSpec;
    round: ReloadRoundItem;
    responseMs: number;
    flaggedFastGuess: boolean;
    chosenIdx: number | null;
    passed: boolean | null;
    twinAppended?: boolean;
    pendingNextLoaded: number;
    pendingNextCorrect: number;
    pendingNextMastered: string[];
    pendingNextWrong: string[];
  }>(null);
  const [finalResult, setFinalResult] = useState<AmmoReloadResult | null>(null);

  const advanceTimerRef = useRef<number | null>(null);
  const prevOpenRef = useRef(false);
  const questionStartedAtRef = useRef<number>(0);

  const clearAdvanceTimer = useCallback(() => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
  }, []);

  // Fresh drill state every time modal transitions closed -> open
  useEffect(() => {
    if (open && !prevOpenRef.current) {
      clearAdvanceTimer();
      setSessionSeed(Date.now());
      setRoundIdx(0);
      setRoundsLoaded(0);
      setCorrectCount(0);
      setMasteredIds([]);
      setWrongIds([]);
      setJustSlammedCount(0);
      setExtraTwinRounds([]);
      setFeedback(null);
      setActiveProbe(null);
      setFinalResult(null);
      questionStartedAtRef.current =
        typeof performance !== 'undefined' ? performance.now() : Date.now();
    } else if (!open && prevOpenRef.current) {
      clearAdvanceTimer();
      stopSpeech();
    }
    prevOpenRef.current = open;
  }, [open, clearAdvanceTimer]);

  useEffect(() => {
    return () => {
      clearAdvanceTimer();
      stopSpeech();
    };
  }, [clearAdvanceTimer]);

  const baseRounds = useMemo(() => {
    if (!open) return [];
    return buildAmmoReloadSession(accountId, sectorId, vocabPool, sessionSeed, mpLearning);
  }, [open, accountId, sectorId, vocabPool, sessionSeed, mpLearning]);

  const rounds = useMemo(
    () => (extraTwinRounds.length > 0 ? [...baseRounds, ...extraTwinRounds] : baseRounds),
    [baseRounds, extraTwinRounds]
  );

  const currentRound = rounds[roundIdx];

  // Auto-speak Round 1 when speaker cue is active
  useEffect(() => {
    if (!open || finalResult || !currentRound) return;
    if (currentRound.showSpeakerBeforeAnswer) {
      const t = window.setTimeout(() => {
        speakEnglish(currentRound.word.word, speechRate);
      }, 160);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [open, finalResult, currentRound, speechRate]);

  const finalizeReload = useCallback(
    (
      nextLoaded: number,
      nextCorrect: number,
      nextMastered: string[],
      nextWrong: string[],
      totalOverride?: number
    ) => {
      const total = Math.max(1, totalOverride ?? rounds.length);
      const perfect = nextCorrect >= total;
      const finalLoaded = perfect ? safeCapacity : Math.min(safeCapacity, Math.max(1, nextLoaded));
      const bonusCoins = perfect ? 60 : nextCorrect * 15;
      const result: AmmoReloadResult = {
        roundsLoaded: finalLoaded,
        perfectOvercharge: perfect,
        correctCount: nextCorrect,
        totalCount: total,
        bonusCoins,
        newlyMasteredWordIds: nextMastered,
        wrongWordIds: nextWrong,
      };
      setRoundsLoaded(finalLoaded);
      setFinalResult(result);
      if (perfect) {
        SFX.activeReloadSuccess();
      } else {
        SFX.reloadWeapon();
      }
    },
    [rounds.length, safeCapacity]
  );

  const advanceToNext = useCallback(
    (
      nextLoaded: number,
      nextCorrect: number,
      nextMastered: string[],
      nextWrong: string[],
      totalOverride?: number
    ) => {
      clearAdvanceTimer();
      stopSpeech();
      const effectiveLen = totalOverride ?? rounds.length;
      const nextIdx = roundIdx + 1;
      if (nextIdx >= effectiveLen) {
        finalizeReload(nextLoaded, nextCorrect, nextMastered, nextWrong, effectiveLen);
        return;
      }
      setRoundIdx(nextIdx);
      setFeedback(null);
      setActiveProbe(null);
      setJustSlammedCount(0);
      questionStartedAtRef.current =
        typeof performance !== 'undefined' ? performance.now() : Date.now();
    },
    [clearAdvanceTimer, roundIdx, rounds.length, finalizeReload]
  );

  const handleSelectProbeOption = useCallback(
    (pIdx: number) => {
      if (!activeProbe || activeProbe.chosenIdx !== null) return;
      const passed = pIdx === activeProbe.probe.correctIndex;
      const deepMod = toDeepMasteryModality(
        activeProbe.round.modality,
        activeProbe.round.isIsomorphicTwin
      );
      recordTrueMasteryEvidence(accountId, {
        conceptKey: `vocab:${activeProbe.round.word.id}`,
        conceptLabel: `${activeProbe.round.word.word} (${activeProbe.round.word.zh})`,
        modality: deepMod,
        isCorrect: true,
        responseMs: activeProbe.responseMs,
        reasoningPassed: passed,
        isIsomorphicTwin: activeProbe.round.isIsomorphicTwin,
        fastGuessFlag: !passed || activeProbe.flaggedFastGuess,
      });

      let twinAppended = false;
      let nextTotal = rounds.length;
      if (passed) {
        SFX.hit(5);
      } else {
        SFX.ricochet();
        if (extraTwinRounds.length < 1) {
          const pool = vocabPool.length >= 4 ? vocabPool : VOCAB_LIST;
          const twinQ = buildIsomorphicVocabRetest(
            activeProbe.round.word,
            pool,
            activeProbe.round.modality,
            {
              missedAnswerIndex: activeProbe.round.answerIndex,
              fallbackPool: VOCAB_LIST,
              accountId,
            }
          );
          const twinItem: ReloadRoundItem = {
            id: `ar-twin-${activeProbe.round.word.id}-${Date.now()}`,
            roundIndex: rounds.length,
            badge: mpLearning ? '换壳实证匣 · 真掌握验证' : '换壳实证弹 · 真掌握验证',
            modality: twinQ.modality,
            word: activeProbe.round.word,
            prompt: twinQ.blindAudio
              ? '听清发音，选出唯一正确词义或拼写'
              : stripEmoji(twinQ.prompt),
            subPrompt: stripEmoji(twinQ.subPrompt || '换壳变式验证：确认真正理解词义与用法'),
            options: [...twinQ.options],
            answerIndex: twinQ.answerIndex,
            correctText: twinQ.correctText,
            showSpeakerBeforeAnswer: Boolean(!twinQ.silentBeforeAnswer),
            blindAudio: Boolean(twinQ.blindAudio),
            fingerprint: twinQ.fingerprint,
            isIsomorphicTwin: true,
          };
          setExtraTwinRounds((prev) => [...prev, twinItem]);
          twinAppended = true;
          nextTotal = rounds.length + 1;
        }
      }

      setActiveProbe((prev) =>
        prev
          ? {
              ...prev,
              chosenIdx: pIdx,
              passed,
              twinAppended,
            }
          : null
      );

      clearAdvanceTimer();
      advanceTimerRef.current = window.setTimeout(() => {
        advanceToNext(
          activeProbe.pendingNextLoaded,
          activeProbe.pendingNextCorrect,
          activeProbe.pendingNextMastered,
          activeProbe.pendingNextWrong,
          nextTotal
        );
      }, passed ? 700 : 1200);
    },
    [
      activeProbe,
      accountId,
      rounds.length,
      extraTwinRounds.length,
      vocabPool,
      mpLearning,
      clearAdvanceTimer,
      advanceToNext,
    ]
  );

  const handleSelectOption = useCallback(
    (idx: number) => {
      if (!currentRound || feedback || finalResult) return;
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const responseMs = Math.max(120, Math.round(now - questionStartedAtRef.current));
      const ok = idx === currentRound.answerIndex;
      const addedRounds = ok ? 2 : 1;
      const nextLoaded = Math.min(safeCapacity, roundsLoaded + addedRounds);
      const nextCorrect = correctCount + (ok ? 1 : 0);
      const nextMastered = ok
        ? masteredIds.includes(currentRound.word.id)
          ? masteredIds
          : [...masteredIds, currentRound.word.id]
        : masteredIds;
      const nextWrong = !ok
        ? wrongIds.includes(currentRound.word.id)
          ? wrongIds
          : [...wrongIds, currentRound.word.id]
        : wrongIds;

      const deepMod = toDeepMasteryModality(currentRound.modality, currentRound.isIsomorphicTwin);
      const verdict = evaluateAnswerAuthenticity({
        accountId,
        conceptKey: `vocab:${currentRound.word.id}`,
        conceptLabel: `${currentRound.word.word} (${currentRound.word.zh})`,
        promptLength: currentRound.prompt.length,
        responseMs,
        chosenIndex: idx,
        isCorrect: ok,
        modality: deepMod,
      });

      setRoundsLoaded(nextLoaded);
      setCorrectCount(nextCorrect);
      setMasteredIds(nextMastered);
      setWrongIds(nextWrong);
      setJustSlammedCount(addedRounds);
      setFeedback({
        ok,
        chosenIdx: idx,
        correctIdx: currentRound.answerIndex,
        word: currentRound.word,
        correctText: currentRound.correctText,
        addedRounds,
      });

      if (ok) {
        SFX.reloadWeapon();
        recordConceptTransferPass(accountId, {
          conceptId: currentRound.word.id,
          conceptType: 'vocab',
          modalityOrFormat: currentRound.modality,
          fingerprint: currentRound.fingerprint,
          isIsomorphicRetest: currentRound.isIsomorphicTwin,
        });
      } else {
        SFX.ricochet();
      }

      speakWordEnZh(currentRound.word.word, currentRound.word.zh, {
        rate: speechRate,
      });

      // Trigger 1-tap Reasoning Probe when fast-guess / position-spam authenticity radar fires!
      if (ok && verdict.requireReasoningProbe && !currentRound.isIsomorphicTwin) {
        const probe = buildReasoningProbe({
          conceptKey: `vocab:${currentRound.word.id}`,
          conceptLabel: `${currentRound.word.word} (${currentRound.word.zh})`,
          ruleHint: `${currentRound.word.pos} ${currentRound.word.zh} ${currentRound.word.tip}`,
          correctAnswer: currentRound.word.word,
          category: 'vocab',
          seed: (Date.now() & 0xffff) + roundIdx * 23,
        });
        clearAdvanceTimer();
        setActiveProbe({
          probe,
          round: currentRound,
          responseMs,
          flaggedFastGuess: verdict.flag === 'fast_guess',
          chosenIdx: null,
          passed: null,
          pendingNextLoaded: nextLoaded,
          pendingNextCorrect: nextCorrect,
          pendingNextMastered: nextMastered,
          pendingNextWrong: nextWrong,
        });
        return;
      }

      recordTrueMasteryEvidence(accountId, {
        conceptKey: `vocab:${currentRound.word.id}`,
        conceptLabel: `${currentRound.word.word} (${currentRound.word.zh})`,
        modality: deepMod,
        isCorrect: ok,
        responseMs,
        isIsomorphicTwin: currentRound.isIsomorphicTwin,
        fastGuessFlag: verdict.flag === 'fast_guess',
      });

      clearAdvanceTimer();
      advanceTimerRef.current = window.setTimeout(
        () => advanceToNext(nextLoaded, nextCorrect, nextMastered, nextWrong),
        ok ? 800 : 950
      );
    },
    [
      currentRound,
      feedback,
      finalResult,
      safeCapacity,
      roundsLoaded,
      correctCount,
      masteredIds,
      wrongIds,
      accountId,
      speechRate,
      roundIdx,
      clearAdvanceTimer,
      advanceToNext,
    ]
  );

  // Keyboard shortcuts: 1-4 answer, Escape close, Enter/Space finish
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        stopSpeech();
        onClose();
        return;
      }
      if (finalResult && (e.key === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        stopSpeech();
        onComplete(finalResult);
        return;
      }
      if (!feedback && !finalResult && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (currentRound && idx < currentRound.options.length) {
          e.preventDefault();
          handleSelectOption(idx);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, finalResult, feedback, currentRound, handleSelectOption, onClose, onComplete]);

  if (!open) return null;

  const isPerfectSoFar =
    finalResult ? finalResult.perfectOvercharge : roundsLoaded >= safeCapacity && wrongIds.length === 0;
  const cartridgeIndices = Array.from({ length: safeCapacity }, (_, i) => i);

  return (
    <div
      className="ops-prep-backdrop"
      onClick={() => {
        stopSpeech();
        onClose();
      }}
    >
      <div
        id="ammo-reload-modal"
        className="wpicker-modal ammo-reload-modal"
        style={{
          maxWidth: 560,
          background: '#111620',
          border: isPerfectSoFar
            ? '1px solid rgba(226, 184, 107, 0.62)'
            : '1px solid rgba(226, 184, 107, 0.28)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="wpicker-header">
          <div>
            <strong
              style={{
                fontSize: 15.5,
                color: '#f8fafc',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
              }}
            >
              <Zap size={15} style={{ color: '#E2B86B' }} />
              <span>{mpLearning ? '能源晶匣快速充能' : '战术弹匣压弹装填'}</span>
            </strong>
            <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
              {finalResult
                ? finalResult.perfectOvercharge
                  ? mpLearning
                    ? '3/3 全对达成 · 满能超频晶匣已就绪'
                    : '3/3 全对达成 · 金色穿甲满匣已压满'
                  : mpLearning
                    ? `充能完毕 · 已装入 ${finalResult.roundsLoaded}/${safeCapacity} 格星能`
                    : `压弹完毕 · 已装填 ${finalResult.roundsLoaded}/${safeCapacity} 发实弹`
                : `第 ${roundIdx + 1} / ${rounds.length || 3} 轮 · 答对 +2 ${
                    mpLearning ? '格星能' : '发实弹'
                  } · 3/3 全对触发${mpLearning ? '星能过载' : '穿甲金弹'}`}
            </div>
          </div>
          <button
            id="btn-close-ammo-reload"
            type="button"
            className="hud-icon-btn"
            onClick={() => {
              stopSpeech();
              onClose();
            }}
            aria-label="关闭装填面板"
          >
            <X size={16} />
          </button>
        </div>

        {/* 6-Round Visual Brass Cartridge Rail */}
        <div style={{ padding: '0 16px' }}>
          <div
            id="ammo-reload-rail"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              padding: '10px 12px',
              borderRadius: 10,
              background: '#0d1117',
              border: '1px solid rgba(255, 255, 255, 0.08)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1 }}>
              {cartridgeIndices.map((slot) => {
                const filled = slot < roundsLoaded;
                const isNewlySlammed =
                  filled && justSlammedCount > 0 && slot >= roundsLoaded - justSlammedCount;
                const goldOvercharge = filled && (isPerfectSoFar || Boolean(finalResult?.perfectOvercharge));
                return (
                  <div
                    key={slot}
                    className={`ammo-cartridge-slot ${filled ? 'is-loaded' : ''} ${
                      goldOvercharge ? 'is-gold' : ''
                    }`}
                    style={{
                      flex: '1 1 0%',
                      height: 22,
                      borderRadius: '4px 9px 9px 4px',
                      position: 'relative',
                      background: !filled
                        ? 'rgba(255, 255, 255, 0.045)'
                        : goldOvercharge
                          ? 'linear-gradient(90deg, #b88933 0%, #f3d28c 55%, #e2b86b 100%)'
                          : 'linear-gradient(90deg, #8b6a2c 0%, #d4a652 65%, #e2b86b 100%)',
                      border: filled
                        ? '1px solid rgba(243, 210, 140, 0.72)'
                        : '1px solid rgba(255, 255, 255, 0.12)',
                      boxShadow: goldOvercharge
                        ? '0 0 10px rgba(226, 184, 107, 0.42)'
                        : isNewlySlammed
                          ? '0 0 8px rgba(212, 166, 82, 0.35)'
                          : 'none',
                      transform: isNewlySlammed ? 'scale(1.06)' : 'scale(1)',
                      transition: 'transform 160ms ease, background 180ms ease, box-shadow 180ms ease',
                    }}
                    aria-label={filled ? `已装填槽位 ${slot + 1}` : `空槽位 ${slot + 1}`}
                  />
                );
              })}
            </div>
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontWeight: 900,
                fontSize: 13,
                color: isPerfectSoFar ? '#f3d28c' : '#E2B86B',
                whiteSpace: 'nowrap',
              }}
            >
              {roundsLoaded}/{safeCapacity}
              {isPerfectSoFar ? (mpLearning ? ' 超频' : ' 金弹') : ''}
            </div>
          </div>

          {isFirstUnlock && !finalResult && (
            <div
              style={{
                marginTop: 8,
                padding: '7px 10px',
                borderRadius: 8,
                background: 'rgba(226, 184, 107, 0.10)',
                border: '1px solid rgba(226, 184, 107, 0.28)',
                fontSize: 12,
                color: '#f3d28c',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Sparkles size={13} style={{ flexShrink: 0 }} />
              <span>
                {mpLearning
                  ? '首次完成晶匣充能：立即解锁「快速充能 · 超频晶匣」特技（满匣 +25% 共振）！'
                  : '首次完成压弹装填：立即解锁「快速压弹 · 穿甲金弹匣」特技（满匣 +25% 伤害）！'}
              </span>
            </div>
          )}
        </div>

        {/* Body */}
        <div
          style={{
            padding: '14px 16px 18px',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            overflowY: 'auto',
            maxHeight: '78vh',
          }}
        >
          {finalResult ? (
            <div
              id="ammo-reload-complete-card"
              style={{
                padding: '16px 14px',
                borderRadius: 10,
                background: '#161c28',
                border: finalResult.perfectOvercharge
                  ? '1px solid rgba(226, 184, 107, 0.52)'
                  : '1px solid rgba(255, 255, 255, 0.12)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 10,
                textAlign: 'center',
              }}
            >
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                <CheckCircle2
                  size={20}
                  style={{ color: finalResult.perfectOvercharge ? '#E2B86B' : '#34d399' }}
                />
                <strong
                  style={{
                    fontSize: 17.5,
                    color: finalResult.perfectOvercharge ? '#E2B86B' : '#f8fafc',
                  }}
                >
                  {finalResult.perfectOvercharge
                    ? mpLearning
                      ? '星能超频满匣（+25% 共振 + +60 星币）'
                      : '金色穿甲满匣（+25% 伤害 + +60 星币）'
                    : mpLearning
                      ? `晶匣充能完毕 · ${finalResult.roundsLoaded}/${safeCapacity} 格就绪`
                      : `弹匣压弹完毕 · ${finalResult.roundsLoaded}/${safeCapacity} 发就绪`}
                </strong>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                <span className="tag tag-emerald">
                  命中 {finalResult.correctCount}/{finalResult.totalCount}
                </span>
                <span
                  className="tag"
                  style={{
                    background: 'rgba(226, 184, 107, 0.16)',
                    color: '#f3d28c',
                  }}
                >
                  {mpLearning ? '装填能量' : '装填弹药'} +{finalResult.roundsLoaded}
                </span>
                {finalResult.bonusCoins > 0 && (
                  <span className="tag tag-cyan">星币奖励 +{finalResult.bonusCoins}</span>
                )}
              </div>

              {finalResult.perfectOvercharge && (
                <div style={{ fontSize: 12.5, color: '#cbd5e1', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Shield size={13} style={{ color: '#E2B86B' }} />
                  <span>
                    {mpLearning
                      ? '本次满能晶匣已激活超频增益，靶场直击目标即享额外星力加成'
                      : '本次穿甲金弹已压入弹匣，靶场直击目标即享 +25% 伤害与双倍爽感'}
                  </span>
                </div>
              )}

              <button
                id="btn-ammo-reload-finish"
                type="button"
                className="btn btn-primary"
                style={{ minHeight: 42, padding: '0 20px', marginTop: 4 }}
                onClick={() => {
                  SFX.click();
                  stopSpeech();
                  onComplete(finalResult);
                }}
              >
                <Crosshair size={15} />
                <span>{mpLearning ? '充能归位 · 立即继续' : '装匣归位 · 立即开火'}</span>
                <ArrowRight size={14} />
              </button>
            </div>
          ) : currentRound ? (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span
                  className="tag"
                  style={{
                    color: '#E2B86B',
                    background: 'rgba(226, 184, 107, 0.12)',
                    border: '1px solid rgba(226, 184, 107, 0.3)',
                  }}
                >
                  {currentRound.badge}
                </span>
                {currentRound.showSpeakerBeforeAnswer && (
                  <button
                    id="btn-ammo-replay-word"
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => speakEnglish(currentRound.word.word, speechRate)}
                  >
                    {currentRound.blindAudio ? <Volume2 size={13} /> : <Headphones size={13} />}
                    <span>重播发音</span>
                  </button>
                )}
              </div>

              {/* Prompt Card */}
              <div
                className="panel-inset"
                style={{
                  padding: '14px 15px',
                  background: '#161c28',
                  borderColor: 'rgba(255, 255, 255, 0.09)',
                }}
              >
                <div
                  style={{
                    fontSize: currentRound.prompt.length > 52 ? 16 : currentRound.prompt.length > 30 ? 17.5 : 19.5,
                    fontWeight: 800,
                    color: '#f8fafc',
                    lineHeight: 1.55,
                    whiteSpace: 'normal',
                    overflow: 'visible',
                    textOverflow: 'clip',
                    overflowWrap: 'break-word',
                  }}
                >
                  {currentRound.prompt.split(/(_{3,})/g).map((segment, segIdx) =>
                    /^_{3,}$/.test(segment) ? (
                      <span
                        key={segIdx}
                        className="range-blank-slot"
                        style={{
                          display: 'inline-block',
                          padding: '1px 10px',
                          margin: '0 3px',
                          borderRadius: 4,
                          borderBottom: '2px solid #E2A93B',
                          background: 'rgba(226, 169, 59, 0.16)',
                          color: '#FDE68A',
                          fontFamily: 'var(--font-mono)',
                          fontWeight: 800,
                          letterSpacing: '0.06em',
                          verticalAlign: 'baseline',
                        }}
                      >
                        ____
                      </span>
                    ) : (
                      <span key={segIdx}>{segment}</span>
                    )
                  )}
                </div>
                <div
                  style={{
                    fontSize: 13,
                    color: '#CBD5E1',
                    lineHeight: 1.5,
                    marginTop: 7,
                    whiteSpace: 'normal',
                    overflow: 'visible',
                    textOverflow: 'clip',
                    overflowWrap: 'break-word',
                  }}
                >
                  {currentRound.subPrompt}
                </div>
              </div>

              {/* 4 Balanced Zero-Typing Options */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
                {currentRound.options.map((optText, idx) => {
                  const isRight = Boolean(feedback && idx === feedback.correctIdx);
                  const isWrong = Boolean(
                    feedback && !feedback.ok && feedback.chosenIdx === idx
                  );
                  const isCjk = /[\u4e00-\u9fff]/.test(optText);
                  return (
                    <button
                      key={`${currentRound.id}-opt-${idx}`}
                      id={`btn-ammo-opt-${idx}`}
                      type="button"
                      disabled={Boolean(feedback)}
                      className={`btn btn-sm ${isRight ? 'btn-emerald' : 'btn-secondary'}`}
                      style={{
                        minHeight: 46,
                        justifyContent: 'flex-start',
                        textAlign: 'left',
                        whiteSpace: 'normal',
                        padding: '8px 11px',
                        fontFamily: isCjk ? 'var(--font-sans)' : 'var(--font-mono)',
                        fontWeight: 800,
                        borderColor: isWrong ? '#fb7185' : undefined,
                      }}
                      onClick={() => handleSelectOption(idx)}
                    >
                      <span
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: 11,
                          opacity: 0.65,
                          marginRight: 7,
                        }}
                      >
                        {idx + 1}
                      </span>
                      <span>{optText}</span>
                    </button>
                  );
                })}
              </div>

              {/* Instant Cartridge Feedback Bar + Inline 1-Tap Reasoning Probe */}
              {feedback && (
                <div
                  className="panel-inset"
                  style={{
                    padding: '10px 12px',
                    background: feedback.ok
                      ? 'rgba(52, 211, 153, 0.12)'
                      : 'rgba(244, 63, 94, 0.12)',
                    borderColor: feedback.ok
                      ? 'rgba(52, 211, 153, 0.42)'
                      : 'rgba(244, 63, 94, 0.42)',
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
                      gap: 8,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div
                      style={{
                        fontSize: 12.5,
                        fontWeight: 700,
                        color: feedback.ok ? '#6ee7b7' : '#fda4af',
                      }}
                    >
                      {feedback.ok
                        ? `压弹成功 +${feedback.addedRounds}！${feedback.word.word} · ${feedback.word.zh}`
                        : `正确：${feedback.word.word} · ${feedback.word.zh}（已装填 +1 备用${
                            mpLearning ? '能量' : '弹'
                          }）`}
                    </div>
                    {(!activeProbe || activeProbe.chosenIdx !== null) && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ minHeight: 30, padding: '2px 9px', fontSize: 11.5 }}
                        onClick={() =>
                          advanceToNext(roundsLoaded, correctCount, masteredIds, wrongIds)
                        }
                      >
                        下一发
                      </button>
                    )}
                  </div>

                  {activeProbe && (
                    <div
                      id="reasoning-probe-card"
                      style={{
                        padding: '9px 11px',
                        borderRadius: 9,
                        background: '#0F1522',
                        border:
                          activeProbe.passed === true
                            ? '1px solid rgba(226, 184, 107, 0.58)'
                            : activeProbe.passed === false
                              ? '1px solid rgba(244, 63, 94, 0.48)'
                              : '1px solid rgba(103, 232, 249, 0.36)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 7,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 6,
                          flexWrap: 'wrap',
                        }}
                      >
                        <strong style={{ fontSize: 12, color: '#7DD3FC', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <Shield size={12} />
                          <span>
                            {activeProbe.flaggedFastGuess
                              ? '闪电秒选核验 · 为什么选它？'
                              : '真懂原理速证 · 为什么选它？'}
                          </span>
                        </strong>
                        {activeProbe.passed === true && (
                          <span
                            id="reasoning-probe-verified"
                            className="tag"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              background: 'rgba(226, 184, 107, 0.18)',
                              color: '#E2B86B',
                              border: '1px solid rgba(226, 184, 107, 0.48)',
                              fontWeight: 800,
                            }}
                          >
                            <CheckCircle2 size={11} />
                            <span>真懂认证 Lv.3</span>
                          </span>
                        )}
                      </div>

                      <div style={{ fontSize: 12, color: '#F8FAFC', fontWeight: 700 }}>
                        {activeProbe.probe.questionPrompt}
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                        {activeProbe.probe.options.map((optText, pIdx) => {
                          const answered = activeProbe.chosenIdx !== null;
                          const isCorrectOpt = answered && pIdx === activeProbe.probe.correctIndex;
                          const isWrongPicked =
                            answered &&
                            activeProbe.chosenIdx === pIdx &&
                            pIdx !== activeProbe.probe.correctIndex;
                          return (
                            <button
                              key={`${activeProbe.probe.id}-${pIdx}`}
                              id={`btn-ammo-probe-opt-${pIdx}`}
                              type="button"
                              disabled={answered}
                              className={`btn btn-sm ${
                                isCorrectOpt ? 'btn-emerald' : 'btn-secondary'
                              }`}
                              style={{
                                justifyContent: 'flex-start',
                                textAlign: 'left',
                                whiteSpace: 'normal',
                                lineHeight: 1.35,
                                padding: '6px 10px',
                                borderColor: isWrongPicked ? '#FB7185' : undefined,
                              }}
                              onClick={() => handleSelectProbeOption(pIdx)}
                            >
                              <span style={{ fontFamily: 'var(--font-mono)', opacity: 0.72, marginRight: 6 }}>
                                {pIdx + 1}.
                              </span>
                              <span>{optText}</span>
                            </button>
                          );
                        })}
                      </div>

                      {activeProbe.passed === false && (
                        <div style={{ fontSize: 11.5, color: '#FDE68A', lineHeight: 1.4 }}>
                          原理提示：{activeProbe.probe.explanation}
                          {activeProbe.twinAppended
                            ? '（已自动追加 1 道换壳实证弹验证真掌握）'
                            : ''}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default AmmoReloadModal;
