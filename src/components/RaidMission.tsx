import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Crosshair,
  Eye,
  Flame,
  Gamepad2,
  Heart,
  Lock,
  Package,
  PlaneTakeoff,
  Radar,
  Shield,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { buildSpellingChoiceOptions } from '../data/campaignSystem';
import { CLOZE_PASSAGES } from '../data/cloze';
import { COMBO_TITLES, MATERIAL_META, RARITY_META } from '../data/gameCatalog';
import { READING_PASSAGES } from '../data/reading';
import { SECTOR_MAP, SECTORS } from '../data/sectors';
import {
  getUnitMissionOverview,
  loadUnitMissionTimeLimitMin,
} from '../data/unitFullMissionEngine';
import { VOCAB_LIST } from '../data/vocab';
import {
  ALL_PARAMETRIC_MODULE_IDS,
  resolveModuleIdForUnit,
  synthesizeParametricGrammarBatch,
  type GrammarFormatMode,
} from '../engine/parametricGrammarEngine';
import { DeltaVoxel3D } from '../game3d/DeltaVoxel3D';
import type {
  GrammarQuestion,
  LootItem,
  MaterialType,
  PlayerState,
  SectorId,
  SkillDimension,
  VocabWord,
  WrongBounty,
} from '../types/game';
import {
  pickSmartVocabDistractors,
  recordConceptTransferPass,
  recordDynamicMutationServed,
  shuffleOptionsBalanced,
} from '../utils/antiMemorizeEngine';
import { SFX, speakEnglish, stopSpeech } from '../utils/sound';
import { IconCheck, IconCrate, IconCrosshair, IconLock, IconTrophy } from './UiIcons';
import {
  computeOperatorStats,
  getActiveAccountId,
  pickSmartVocab,
  rollExtractedMaterials,
  rollExtractionLoot,
} from '../utils/storage';

interface RaidGrammarItem extends GrammarQuestion {
  moduleId: string;
  ruleId: string;
  lexicalKey: string;
  formatMode: GrammarFormatMode;
  fingerprint: string;
}

interface RaidMissionProps {
  state: PlayerState;
  initialSector: SectorId;
  accountId?: string;
  passThresholdPct?: number;
  onOpenUnitFullMission?: (sectorId: SectorId) => void;
  onCompleteRaid: (payload: {
    sector: SectorId;
    extracted: boolean;
    securedLoot: LootItem[];
    materials: Partial<Record<MaterialType, number>>;
    coinsEarned: number;
    starsDelta: number;
    accuracyPct: number;
    xpEarned: number;
  }) => void;
  onRecordAnswer: (payload: {
    dimension: SkillDimension;
    correct: boolean;
    vocabId?: string;
    vocabMode?: 'recognition' | 'spelling';
    wrongBounty?: Omit<WrongBounty, 'id' | 'createdAt' | 'defeated'>;
  }) => void;
  onJumpToWriting: (sector: SectorId) => void;
}

type NodeStage = 0 | 1 | 2 | 3 | 4 | 5;

const NODE_DEFS: { stage: NodeStage; name: string; sub: string }[] = [
  { stage: 0, name: '空投侦察', sub: '声纹辨识' },
  { stage: 1, name: '武器箱解密', sub: '密钥校准' },
  { stage: 2, name: '火力哨站', sub: '精准破防' },
  { stage: 3, name: '加密电台', sub: '信号修复' },
  { stage: 4, name: '保险箱Boss', sub: '情报锁定' },
  { stage: 5, name: '直升机撤离', sub: '满载变现' },
];

export function RaidMission({
  state,
  initialSector,
  accountId,
  passThresholdPct = 90,
  onOpenUnitFullMission,
  onCompleteRaid,
  onRecordAnswer,
  onJumpToWriting,
}: RaidMissionProps) {
  const [selectedSector, setSelectedSector] = useState<SectorId>(initialSector);
  const [playMode, setPlayMode] = useState<'3d' | '2d'>('2d');
  const [phase, setPhase] = useState<'briefing' | 'active' | 'summary'>('briefing');
  const [raidSeed, setRaidSeed] = useState(1);

  const resolvedAccountId = accountId || getActiveAccountId() || 'default';
  const unitOverview = useMemo(
    () => getUnitMissionOverview(resolvedAccountId, passThresholdPct),
    [resolvedAccountId, passThresholdPct]
  );
  const unitTimeLimitMin = useMemo(() => loadUnitMissionTimeLimitMin(), []);

  const handleLaunchUnitFullMission = (sectorId: SectorId) => {
    SFX.click();
    stopSpeech();
    if (onOpenUnitFullMission) {
      onOpenUnitFullMission(sectorId);
    } else if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('apex-open-unit-mission', { detail: { sectorId } }));
    }
  };

  const stats = useMemo(() => computeOperatorStats(state), [state]);
  const sectorInfo = SECTOR_MAP[selectedSector];

  // Raid runtime state
  const [stage, setStage] = useState<NodeStage>(0);
  const [hp, setHp] = useState(stats.maxHp);
  const [pendingMia, setPendingMia] = useState(false);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [hits, setHits] = useState(0);
  const [totalQs, setTotalQs] = useState(0);

  // Active Skills
  const [scannerLeft, setScannerLeft] = useState(stats.scannerCharges);
  const [scannerActive, setScannerActive] = useState(false);
  const [shieldActive, setShieldActive] = useState(false);
  const [shieldUsed, setShieldUsed] = useState(false);
  const [overdriveLeft, setOverdriveLeft] = useState(0);
  const [overdriveUsed, setOverdriveUsed] = useState(false);

  // Backpack Loot
  const [backpack, setBackpack] = useState<LootItem[]>([]);
  const [lastDrop, setLastDrop] = useState<LootItem | null>(null);

  // Stage-specific drill state
  const [reconWords, setReconWords] = useState<VocabWord[]>([]);
  const [reconIdx, setReconIdx] = useState(0);
  const [reconOptions, setReconOptions] = useState<string[]>([]);
  const [reconFeedback, setReconFeedback] = useState<{
    correct: boolean;
    chosen: string;
    answer: string;
    tip: string;
  } | null>(null);

  const [spellWords, setSpellWords] = useState<VocabWord[]>([]);
  const [spellIdx, setSpellIdx] = useState(0);
  const [spellChoice, setSpellChoice] = useState<{ options: string[]; answerIndex: number }>({
    options: [],
    answerIndex: 0,
  });
  const [spellFeedback, setSpellFeedback] = useState<{
    correct: boolean;
    chosenIdx: number;
    answerIdx: number;
    answer: string;
    tip: string;
  } | null>(null);

  const [grammarIdx, setGrammarIdx] = useState(0);
  const [grammarFeedback, setGrammarFeedback] = useState<{
    correct: boolean;
    chosenIdx: number;
    answerIdx: number;
    formula: string;
    explanation: string;
  } | null>(null);

  const [clozeActiveBlank, setClozeActiveBlank] = useState(1);
  const [clozeAnswers, setClozeAnswers] = useState<Record<number, { chosen: number; correct: boolean }>>({});
  const clozeTimerRef = useRef<number | null>(null);

  const [readingIdx, setReadingIdx] = useState(0);
  const [lockedSentence, setLockedSentence] = useState<number | null>(null);
  const [readingFeedback, setReadingFeedback] = useState<{
    correct: boolean;
    chosenIdx: number;
    answerIdx: number;
    evidenceIdx: number;
    explanation: string;
  } | null>(null);

  // Summary data
  const [summaryData, setSummaryData] = useState<{
    extracted: boolean;
    securedLoot: LootItem[];
    lostLoot: LootItem[];
    materials: Partial<Record<MaterialType, number>>;
    coinsEarned: number;
    starsDelta: number;
    accuracyPct: number;
  } | null>(null);

  const clearClozeTimer = useCallback(() => {
    if (clozeTimerRef.current !== null) {
      window.clearTimeout(clozeTimerRef.current);
      clozeTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearClozeTimer();
      stopSpeech();
    };
  }, [clearClozeTimer]);

  const sectorGrammar = useMemo<RaidGrammarItem[]>(() => {
    const primaryMod = resolveModuleIdForUnit(selectedSector);
    const primaryBatch = synthesizeParametricGrammarBatch(primaryMod, 4, {
      seed: raidSeed * 97 + primaryMod.length * 13,
    });
    const foundationMods = ALL_PARAMETRIC_MODULE_IDS.slice(0, 12);
    const reviewMod = foundationMods[(raidSeed + selectedSector.charCodeAt(selectedSector.length - 1)) % foundationMods.length];
    const reviewBatch =
      selectedSector === 'G7'
        ? []
        : synthesizeParametricGrammarBatch(reviewMod, 1, {
            seed: raidSeed * 131 + 19,
          });
    return [...primaryBatch, ...reviewBatch].map((item, idx) => {
      const sh = shuffleOptionsBalanced(item.options, item.answerIndex, `raid-g:${item.ruleId}:${raidSeed}:${idx}`, {
        seed: raidSeed * 41 + idx * 17 + 3,
      });
      return {
        id: item.id,
        sector: selectedSector,
        tag: item.ruleLabel,
        prompt: item.prompt,
        options: sh.options,
        answerIndex: sh.answerIndex,
        formula: item.tacticalTip,
        explanation: item.explanation,
        moduleId: item.moduleId,
        ruleId: item.ruleId,
        lexicalKey: item.lexicalKey,
        formatMode: item.formatMode,
        fingerprint: item.fingerprint,
      };
    });
  }, [selectedSector, raidSeed]);

  const sectorCloze = useMemo(() => {
    const base = CLOZE_PASSAGES.find((c) => c.sector === selectedSector) || CLOZE_PASSAGES[0];
    return {
      ...base,
      blanks: base.blanks.map((b, idx) => {
        const sh = shuffleOptionsBalanced(b.options, b.answerIndex, `raid-cl:${base.id}:${b.index}:${raidSeed}`, {
          seed: raidSeed * 53 + idx * 19 + 7,
        });
        return {
          ...b,
          options: sh.options,
          answerIndex: sh.answerIndex,
        };
      }),
    };
  }, [selectedSector, raidSeed]);

  const sectorReading = useMemo(() => {
    const base = READING_PASSAGES.find((r) => r.sector === selectedSector) || READING_PASSAGES[0];
    return {
      ...base,
      questions: base.questions.map((q, idx) => {
        const sh = shuffleOptionsBalanced(q.options, q.answerIndex, `raid-rd:${base.id}:${q.id}:${raidSeed}`, {
          seed: raidSeed * 67 + idx * 23 + 11,
        });
        return {
          ...q,
          options: sh.options,
          answerIndex: sh.answerIndex,
        };
      }),
    };
  }, [selectedSector, raidSeed]);

  const buildReconOptions = (target: VocabWord) => {
    const sectorPool = VOCAB_LIST.filter((w) => w.sector === selectedSector);
    const distractors = pickSmartVocabDistractors(
      target,
      sectorPool.length >= 6 ? sectorPool : VOCAB_LIST,
      3,
      { modality: 'en2zh', fallbackPool: VOCAB_LIST }
    ).map((w) => w.zh);
    return shuffleOptionsBalanced([target.zh, ...distractors], 0, `raid-recon:${target.id}`).options;
  };

  const startRaid = (mode: '3d' | '2d' = playMode) => {
    SFX.click();
    clearClozeTimer();
    stopSpeech();
    setRaidSeed((s) => s + 1);
    recordDynamicMutationServed(resolvedAccountId, 5);
    setPlayMode(mode);
    setSummaryData(null);
    setPendingMia(false);
    if (mode === '3d') {
      setPhase('active');
      return;
    }

    const picked = pickSmartVocab(state, selectedSector, 8);
    const rWords = picked.slice(0, 4);
    const sWords = picked.slice(4, 7).length >= 3 ? picked.slice(4, 7) : picked.slice(0, 3);

    setReconWords(rWords);
    setReconIdx(0);
    setReconOptions(buildReconOptions(rWords[0]));
    setReconFeedback(null);

    setSpellWords(sWords);
    setSpellIdx(0);
    setSpellChoice(buildSpellingChoiceOptions(sWords[0].word, VOCAB_LIST));
    setSpellFeedback(null);

    setGrammarIdx(0);
    setGrammarFeedback(null);
    setClozeActiveBlank(1);
    setClozeAnswers({});
    setReadingIdx(0);
    setLockedSentence(null);
    setReadingFeedback(null);

    setStage(0);
    setHp(stats.maxHp);
    setCombo(0);
    setMaxCombo(0);
    setHits(0);
    setTotalQs(0);
    setScannerLeft(stats.scannerCharges);
    setScannerActive(false);
    setShieldActive(false);
    setShieldUsed(false);
    setOverdriveLeft(0);
    setOverdriveUsed(false);
    setBackpack([]);
    setLastDrop(null);
    setPhase('active');

    speakEnglish(rWords[0].word, state.speechRate);
  };

  const triggerOutcome = (
    correct: boolean,
    dimension: SkillDimension,
    isBossNode = false,
    vocabMeta?: { id: string; mode: 'recognition' | 'spelling' },
    bountyMeta?: Omit<WrongBounty, 'id' | 'createdAt' | 'defeated'>
  ) => {
    setTotalQs((t) => t + 1);

    onRecordAnswer({
      dimension,
      correct,
      vocabId: vocabMeta?.id,
      vocabMode: vocabMeta?.mode,
      wrongBounty: correct ? undefined : bountyMeta,
    });

    if (correct) {
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      setMaxCombo((m) => Math.max(m, nextCombo));
      setHits((h) => h + 1);
      SFX.hit(nextCombo);

      // Loot roll on hits!
      if (isBossNode || nextCombo % 2 === 1 || overdriveLeft > 0) {
        const drop = rollExtractionLoot(nextCombo, stats.lootLuck, isBossNode, overdriveLeft > 0);
        setBackpack((prev) => [...prev, drop]);
        setLastDrop(drop);
        SFX.loot(drop.rarity);
      }
      if (overdriveLeft > 0) setOverdriveLeft((v) => v - 1);
    } else {
      if (shieldActive) {
        setShieldActive(false);
        SFX.shieldBlock();
      } else {
        setCombo(0);
        SFX.damage();
        const nextHp = Math.max(0, hp - 22);
        setHp(nextHp);
        // Never boot the student away in 650ms before reading the wrong-answer explanation!
        // Hold on the explanation until they tap "我记住了，查看撤离结算".
        if (nextHp <= 0) {
          setPendingMia(true);
        }
      }
    }
  };

  const finalizeExtraction = (extracted: boolean) => {
    clearClozeTimer();
    stopSpeech();
    setPendingMia(false);
    const sorted = [...backpack].sort((a, b) => b.value - a.value);
    const securedLoot = extracted ? sorted : sorted.slice(0, stats.safeBoxSlots);
    const lostLoot = extracted ? [] : sorted.slice(stats.safeBoxSlots);

    const acc = totalQs > 0 ? Math.round((hits / totalQs) * 100) : 70;
    const rawLootValue = securedLoot.reduce((sum, item) => sum + item.value, 0);
    const coinMultiplier = 1 + stats.coinBonusPct / 100;
    const coinsEarned = Math.round((rawLootValue * 0.35 + (extracted ? 2500 : 600)) * coinMultiplier);
    const materials = extracted ? rollExtractedMaterials(acc, stage >= 4) : { stone: 2, iron: 1 };
    const starsDelta = extracted ? (acc >= 80 ? 2 : 1) : 0;
    const xpEarned = Math.round((hits * 25 + (extracted ? 120 : 30)) * (1 + stats.xpBonusPct / 100));

    if (extracted) SFX.extractSuccess();
    else SFX.damage();

    setSummaryData({
      extracted,
      securedLoot,
      lostLoot,
      materials,
      coinsEarned,
      starsDelta,
      accuracyPct: acc,
    });
    setPhase('summary');
    onCompleteRaid({
      sector: selectedSector,
      extracted,
      securedLoot,
      materials,
      coinsEarned,
      starsDelta,
      accuracyPct: acc,
      xpEarned,
    });
  };

  // ==================== Stage 0: Vocab Recon ====================
  const currentRecon = reconWords[reconIdx];
  const handleReconChoice = (opt: string) => {
    if (!currentRecon || reconFeedback || pendingMia) return;
    const correct = opt === currentRecon.zh;
    setReconFeedback({ correct, chosen: opt, answer: currentRecon.zh, tip: currentRecon.tip });
    if (correct) {
      recordConceptTransferPass(resolvedAccountId, {
        conceptId: currentRecon.id,
        conceptType: 'vocab',
        modalityOrFormat: 'en2zh',
        fingerprint: `raid-recon:${currentRecon.id}:${raidSeed}`,
      });
    } else {
      speakEnglish(currentRecon.word, Math.min(0.75, state.speechRate));
    }
    triggerOutcome(
      correct,
      'vocab',
      false,
      { id: currentRecon.id, mode: 'recognition' },
      {
        sourceType: 'vocab',
        sector: selectedSector,
        prompt: `单词词义：${currentRecon.word} ${currentRecon.ipa} (${currentRecon.example})`,
        correctAnswer: currentRecon.zh,
        userAnswer: opt,
        ruleOrTip: currentRecon.tip,
        options: reconOptions,
        rewardCoins: 1800,
        wordId: currentRecon.id,
        modality: 'en2zh',
      }
    );
  };

  const nextRecon = () => {
    SFX.click();
    stopSpeech();
    if (pendingMia) {
      finalizeExtraction(false);
      return;
    }
    setScannerActive(false);
    if (reconIdx + 1 < reconWords.length) {
      const nextWord = reconWords[reconIdx + 1];
      setReconIdx(reconIdx + 1);
      setReconOptions(buildReconOptions(nextWord));
      setReconFeedback(null);
      speakEnglish(nextWord.word, state.speechRate);
    } else {
      setStage(1);
    }
  };

  // ==================== Stage 1: Spelling Choice (Silent Before Answer) ====================
  const currentSpell = spellWords[spellIdx];
  const handleSpellChoice = (optIdx: number) => {
    if (!currentSpell || spellFeedback || pendingMia) return;
    const correct = optIdx === spellChoice.answerIndex;
    const chosenWord = spellChoice.options[optIdx] || '';
    setSpellFeedback({
      correct,
      chosenIdx: optIdx,
      answerIdx: spellChoice.answerIndex,
      answer: currentSpell.word,
      tip: currentSpell.tip,
    });
    if (correct) {
      recordConceptTransferPass(resolvedAccountId, {
        conceptId: currentSpell.id,
        conceptType: 'vocab',
        modalityOrFormat: 'zh2en',
        fingerprint: `raid-spell:${currentSpell.id}:${raidSeed}`,
      });
    }
    // Speak English aloud ONLY after answering (0.75x slow calibration on wrong answer!)
    speakEnglish(currentSpell.word, correct ? state.speechRate : Math.min(0.75, state.speechRate));
    triggerOutcome(
      correct,
      'vocab',
      false,
      { id: currentSpell.id, mode: 'spelling' },
      {
        sourceType: 'vocab',
        sector: selectedSector,
        prompt: `拼写辨识：${currentSpell.zh} (${currentSpell.exampleBlank})`,
        correctAnswer: currentSpell.word,
        userAnswer: chosenWord,
        ruleOrTip: currentSpell.tip,
        options: spellChoice.options,
        rewardCoins: 2400,
        wordId: currentSpell.id,
        modality: 'zh2en',
      }
    );
  };

  const nextSpelling = () => {
    SFX.click();
    stopSpeech();
    if (pendingMia) {
      finalizeExtraction(false);
      return;
    }
    setScannerActive(false);
    if (spellIdx + 1 < spellWords.length) {
      const nextW = spellWords[spellIdx + 1];
      setSpellIdx(spellIdx + 1);
      setSpellChoice(buildSpellingChoiceOptions(nextW.word, VOCAB_LIST));
      setSpellFeedback(null);
    } else {
      setStage(2);
    }
  };

  // ==================== Stage 2: Grammar Tactical Strike ====================
  const currentGrammar = sectorGrammar[grammarIdx];
  const handleGrammarChoice = (optIdx: number) => {
    if (!currentGrammar || grammarFeedback || pendingMia) return;
    const correct = optIdx === currentGrammar.answerIndex;
    setGrammarFeedback({
      correct,
      chosenIdx: optIdx,
      answerIdx: currentGrammar.answerIndex,
      formula: currentGrammar.formula,
      explanation: currentGrammar.explanation,
    });
    if (correct) {
      recordConceptTransferPass(resolvedAccountId, {
        conceptId: currentGrammar.ruleId,
        conceptType: 'grammar',
        modalityOrFormat: currentGrammar.formatMode,
        fingerprint: currentGrammar.fingerprint,
      });
    }
    triggerOutcome(correct, 'grammar', false, undefined, {
      sourceType: 'grammar',
      sector: currentGrammar.sector,
      prompt: currentGrammar.prompt,
      correctAnswer: currentGrammar.options[currentGrammar.answerIndex],
      userAnswer: currentGrammar.options[optIdx],
      ruleOrTip: currentGrammar.formula,
      options: currentGrammar.options,
      rewardCoins: 2200,
      moduleId: currentGrammar.moduleId,
      ruleId: currentGrammar.ruleId,
      lexicalKey: currentGrammar.lexicalKey,
      formatMode: currentGrammar.formatMode,
    });
  };

  const nextGrammar = () => {
    SFX.click();
    if (pendingMia) {
      finalizeExtraction(false);
      return;
    }
    setScannerActive(false);
    if (grammarIdx + 1 < sectorGrammar.length) {
      setGrammarIdx(grammarIdx + 1);
      setGrammarFeedback(null);
    } else {
      setStage(3);
    }
  };

  // ==================== Stage 3: Cloze Decoder ====================
  const currentClozeBlank = sectorCloze.blanks.find((b) => b.index === clozeActiveBlank);
  const allClozeAnswered = Object.keys(clozeAnswers).length >= sectorCloze.blanks.length;
  const nextUnsolvedClozeBlank = useMemo(() => {
    return (
      sectorCloze.blanks.find((b) => b.index > clozeActiveBlank && !clozeAnswers[b.index]) ||
      sectorCloze.blanks.find((b) => b.index !== clozeActiveBlank && !clozeAnswers[b.index]) ||
      null
    );
  }, [sectorCloze.blanks, clozeActiveBlank, clozeAnswers]);

  const advanceClozeBlank = () => {
    SFX.click();
    clearClozeTimer();
    if (pendingMia) {
      finalizeExtraction(false);
      return;
    }
    setScannerActive(false);
    if (nextUnsolvedClozeBlank) {
      setClozeActiveBlank(nextUnsolvedClozeBlank.index);
    } else if (allClozeAnswered) {
      setStage(4);
    }
  };

  const handleClozeChoice = (optIdx: number) => {
    if (!currentClozeBlank || clozeAnswers[currentClozeBlank.index] || pendingMia) return;
    clearClozeTimer();
    const correct = optIdx === currentClozeBlank.answerIndex;
    const nextAnswers = { ...clozeAnswers, [currentClozeBlank.index]: { chosen: optIdx, correct } };
    setClozeAnswers(nextAnswers);
    triggerOutcome(correct, 'cloze', false, undefined, {
      sourceType: 'cloze',
      sector: selectedSector,
      prompt: `密文补全《${sectorCloze.title}》第 ${currentClozeBlank.index} 空 (线索：${currentClozeBlank.clueText})`,
      correctAnswer: currentClozeBlank.options[currentClozeBlank.answerIndex],
      userAnswer: currentClozeBlank.options[optIdx],
      ruleOrTip: currentClozeBlank.explanation,
      options: currentClozeBlank.options,
      rewardCoins: 2500,
    });

    // Only auto-advance on CORRECT answers (950ms, cancelable). NEVER auto-advance on WRONG answers!
    if (correct) {
      const nextBlank =
        sectorCloze.blanks.find((b) => b.index > currentClozeBlank.index && !nextAnswers[b.index]) ||
        sectorCloze.blanks.find((b) => !nextAnswers[b.index]);
      if (nextBlank) {
        clozeTimerRef.current = window.setTimeout(() => {
          clozeTimerRef.current = null;
          setScannerActive(false);
          setClozeActiveBlank(nextBlank.index);
        }, 950);
      }
    }
  };

  // ==================== Stage 4: Reading Boss (Evidence Lock-On) ====================
  const currentReadingQ = sectorReading.questions[readingIdx];
  const handleReadingChoice = (optIdx: number) => {
    if (!currentReadingQ || readingFeedback || pendingMia) return;
    const correct = optIdx === currentReadingQ.answerIndex;
    setReadingFeedback({
      correct,
      chosenIdx: optIdx,
      answerIdx: currentReadingQ.answerIndex,
      evidenceIdx: currentReadingQ.evidenceSentenceIndex,
      explanation: currentReadingQ.explanation,
    });
    triggerOutcome(correct, 'reading', true, undefined, {
      sourceType: 'reading',
      sector: selectedSector,
      prompt: `情报解译《${sectorReading.title}》：${currentReadingQ.prompt}`,
      correctAnswer: currentReadingQ.options[currentReadingQ.answerIndex],
      userAnswer: currentReadingQ.options[optIdx],
      ruleOrTip: currentReadingQ.explanation,
      options: currentReadingQ.options,
      rewardCoins: 3000,
    });
  };

  const nextReadingQ = () => {
    SFX.click();
    if (pendingMia) {
      finalizeExtraction(false);
      return;
    }
    setScannerActive(false);
    if (readingIdx + 1 < sectorReading.questions.length) {
      setReadingIdx(readingIdx + 1);
      setReadingFeedback(null);
      setLockedSentence(null);
    } else {
      setStage(5);
    }
  };

  // Desktop Space / Enter support to confirm feedback and continue smoothly
  useEffect(() => {
    if (phase !== 'active' || playMode !== '2d') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code !== 'Space' && e.code !== 'Enter') return;
      if (stage === 0 && reconFeedback) {
        e.preventDefault();
        nextRecon();
      } else if (stage === 1 && spellFeedback) {
        e.preventDefault();
        nextSpelling();
      } else if (stage === 2 && grammarFeedback) {
        e.preventDefault();
        nextGrammar();
      } else if (stage === 3 && currentClozeBlank && clozeAnswers[currentClozeBlank.index]) {
        e.preventDefault();
        advanceClozeBlank();
      } else if (stage === 4 && readingFeedback) {
        e.preventDefault();
        nextReadingQ();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Operator Skills
  const activateScanner = () => {
    if (scannerLeft <= 0 || scannerActive) return;
    SFX.scanner();
    setScannerLeft((n) => n - 1);
    setScannerActive(true);
  };

  const activateShield = () => {
    if (shieldUsed || shieldActive) return;
    SFX.shieldBlock();
    setShieldUsed(true);
    setShieldActive(true);
  };

  const activateOverdrive = () => {
    if (overdriveUsed) return;
    SFX.craft();
    setOverdriveUsed(true);
    setOverdriveLeft(3);
  };

  // Helper to get active combo title
  const comboBanner = useMemo(() => {
    if (combo >= 7) return COMBO_TITLES[7];
    if (combo >= 5) return COMBO_TITLES[5];
    if (combo >= 4) return COMBO_TITLES[4];
    if (combo >= 3) return COMBO_TITLES[3];
    if (combo >= 2) return COMBO_TITLES[2];
    if (combo === 1) return COMBO_TITLES[1];
    return null;
  }, [combo]);

  // Helper to render Cloze passage with clickable blanks & scanner clue highlight
  const renderClozeText = () => {
    const parts = sectorCloze.template.split(/(\{\{\d+\}\})/g);
    const activeClue = scannerActive && currentClozeBlank ? currentClozeBlank.clueText : '';

    return parts.map((part, idx) => {
      const m = part.match(/^\{\{(\d+)\}\}$/);
      if (m) {
        const blankNum = Number(m[1]);
        const blankObj = sectorCloze.blanks.find((b) => b.index === blankNum);
        const solved = clozeAnswers[blankNum];
        const isCurrent = blankNum === clozeActiveBlank;
        const displayWord =
          solved && blankObj ? blankObj.options[blankObj.answerIndex] : `___ (${blankNum})`;

        return (
          <button
            key={`blank-${blankNum}`}
            type="button"
            disabled={pendingMia}
            className={`cloze-blank-chip ${isCurrent ? 'active' : ''} ${solved ? 'solved' : ''}`}
            onClick={() => {
              clearClozeTimer();
              if (blankNum !== clozeActiveBlank) {
                setScannerActive(false);
                setClozeActiveBlank(blankNum);
              }
            }}
          >
            {displayWord}
          </button>
        );
      }

      if (activeClue && part.includes(activeClue)) {
        const [before, ...rest] = part.split(activeClue);
        return (
          <span key={idx}>
            {before}
            <mark className="clue-highlight">{activeClue}</mark>
            {rest.join(activeClue)}
          </span>
        );
      }
      return <span key={idx}>{part}</span>;
    });
  };

  // ==================== BRIEFING VIEW ====================
  if (phase === 'briefing') {
    const activeUnitStat = unitOverview.bySector[selectedSector];
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Prominent 100-Point Full-Unit 6-Phase Mission Banner (#raid-unit-100-banner) */}
        <section
          id="raid-unit-100-banner"
          style={{
            padding: '20px 22px 20px 24px',
            borderRadius: 16,
            background:
              'linear-gradient(180deg, rgba(234, 180, 77, 0) 10%, rgba(234, 180, 77, 0.94) 24%, rgba(234, 180, 77, 0.94) 76%, rgba(234, 180, 77, 0) 90%) 0 50% / 3px 100% no-repeat, linear-gradient(168deg, #182336 0%, #111927 100%)',
            border: '1px solid rgba(196, 214, 240, 0.12)',
            boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 16px 38px rgba(2, 6, 14, 0.42)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: '1 1 320px', minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span
                className="tag"
                style={{
                  background: 'rgba(234, 180, 77, 0.14)',
                  border: '1px solid rgba(234, 180, 77, 0.24)',
                  color: '#F7D88B',
                  fontWeight: 800,
                }}
              >
                <IconTrophy size={12} /> 3D 吃鸡搜房 · 整单元 100 分完整战役（6 栋房区 41 关）
              </span>
              <span
                className="tag"
                style={{
                  fontFamily: 'var(--font-mono)',
                  background: 'rgba(196, 214, 240, 0.06)',
                  border: '1px solid rgba(196, 214, 240, 0.09)',
                  color: '#C6D4E6',
                }}
              >
                <Clock size={11} /> 沙漠/雪地/海岛/雨林 · 驾车搜房 · 友军/敌军 NPC · 限时 {unitTimeLimitMin} 分钟
              </span>
              {activeUnitStat?.passed && (
                <span className="tag tag-emerald">
                  <IconCheck size={11} /> 已达标 ({activeUnitStat.bestScore}/100)
                </span>
              )}
              {activeUnitStat?.hasDraft && (
                <span
                  className="tag"
                  style={{
                    background: 'rgba(92, 164, 246, 0.14)',
                    border: '1px solid rgba(92, 164, 246, 0.26)',
                    color: '#93C5FD',
                  }}
                >
                  发现未完断点 · 可继续上次行动
                </span>
              )}
            </div>
            <h2 style={{ fontSize: 19.5, margin: 0, color: '#F2F6FC', letterSpacing: '-0.01em' }}>
              {sectorInfo.unitLabel} · {sectorInfo.tacticalName}（3D 吃鸡搜房 · 100 分完整行动）
            </h2>
            <div style={{ fontSize: 13, color: '#A8B9CF', lineHeight: 1.54 }}>
              空降沙漠/雪地/海岛/雨林战区驾驶载具搜刮 6 栋房区，每进 1 栋房即解锁对应单元考区：1号房声呐截听(18) + 2号房语法破阵(20) + 3号房密文补全(16) + 4号房情报研判双篇(24) + 5号房语篇构装(12) + 6号房战地电报(10)，4 名友军 NPC 支援 + 终圈黑鹰撤离！当前已通关{' '}
              <strong style={{ color: '#F7D88B', fontFamily: 'var(--font-mono)' }}>
                {unitOverview.clearedUnits}/{unitOverview.totalUnits}
              </strong>{' '}
              个单元，本单元最高{' '}
              <strong style={{ color: '#F2F6FC', fontFamily: 'var(--font-mono)' }}>
                {activeUnitStat?.bestScore || 0}/100
              </strong>
              。
            </div>
          </div>

          <button
            id="btn-launch-unit-full-mission"
            type="button"
            className="btn btn-primary btn-lg"
            style={{ minHeight: 48, flexShrink: 0 }}
            onClick={() => handleLaunchUnitFullMission(selectedSector)}
          >
            <IconCrosshair size={17} />
            <span>
              {activeUnitStat?.hasDraft
                ? `重返 3D 吃鸡战役（${sectorInfo.unitLabel}）`
                : `发起 3D 吃鸡单元战役（${unitTimeLimitMin} 分钟）`}
            </span>
          </button>
        </section>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
            borderBottom: '1px solid rgba(196, 214, 240, 0.085)',
            paddingBottom: 14,
          }}
        >
          <div>
            <span
              className="tag"
              style={{
                background: 'rgba(196, 214, 240, 0.06)',
                border: '1px solid rgba(196, 214, 240, 0.09)',
                color: '#A8B9CF',
                marginBottom: 6,
              }}
            >
              战前整备 · APEX EXTRACTION BRIEFING
            </span>
            <h1 style={{ fontSize: 22, marginTop: 4, color: '#F2F6FC', letterSpacing: '-0.01em' }}>
              选择突围战区并检查战术配装
            </h1>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              id="btn-deploy-raid"
              type="button"
              className="btn btn-outline-gold"
              onClick={() => startRaid('2d')}
            >
              <Crosshair size={17} />
              <span>极速实战突围（{sectorInfo.unitLabel}）</span>
            </button>
            <button
              id="btn-deploy-raid-3d"
              type="button"
              className="btn btn-secondary"
              onClick={() => startRaid('3d')}
            >
              <Gamepad2 size={16} />
              <span>3D 自由沙盒（休闲）</span>
            </button>
          </div>
        </div>

        <div className="grid-3" style={{ gap: 12 }}>
          {SECTORS.map((sec) => {
            const prog = state.sectorProgress[sec.id];
            const active = sec.id === selectedSector;
            const tierStyle =
              sec.difficulty === 3
                ? {
                    background: 'rgba(240, 92, 114, 0.14)',
                    border: '1px solid rgba(240, 92, 114, 0.28)',
                    color: '#FDA4AF',
                  }
                : sec.difficulty === 2
                  ? {
                      background: 'rgba(245, 158, 75, 0.14)',
                      border: '1px solid rgba(245, 158, 75, 0.28)',
                      color: '#FDBA74',
                    }
                  : {
                      background: 'rgba(92, 164, 246, 0.14)',
                      border: '1px solid rgba(92, 164, 246, 0.26)',
                      color: '#93C5FD',
                    };
            return (
              <button
                key={sec.id}
                id={`select-sector-${sec.id}`}
                type="button"
                className={`sector-card ${active ? 'featured' : ''}`}
                style={
                  active
                    ? {
                        borderColor: 'rgba(234, 180, 77, 0.34)',
                        background:
                          'linear-gradient(180deg, rgba(234, 180, 77, 0) 10%, rgba(234, 180, 77, 0.94) 24%, rgba(234, 180, 77, 0.94) 76%, rgba(234, 180, 77, 0) 90%) 0 50% / 3px 100% no-repeat, linear-gradient(180deg, #1E2A40 0%, #162033 100%)',
                        boxShadow: 'inset 0 1px 0 rgba(247, 216, 139, 0.20), 0 12px 28px rgba(2, 6, 14, 0.38)',
                      }
                    : {
                        borderColor: 'rgba(196, 214, 240, 0.095)',
                        background: 'linear-gradient(180deg, #162031 0%, #111927 100%)',
                        boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.06)',
                      }
                }
                onClick={() => {
                  SFX.click();
                  setSelectedSector(sec.id);
                }}
              >
                <div className="sector-code-row">
                  <span className="sector-code" style={{ color: active ? '#F7D88B' : '#9EB1C9' }}>
                    {sec.code} · {sec.unitLabel}
                  </span>
                  <span className="tag" style={tierStyle}>
                    {sec.difficulty === 3 ? '绝密红区' : sec.difficulty === 2 ? '高危橙区' : '常规蓝区'}
                  </span>
                </div>
                <div style={{ fontWeight: 700, fontSize: 15.5, color: active ? '#F6F9FF' : '#DCE6F3' }}>
                  {sec.titleEn}
                </div>
                <div style={{ fontSize: 12.5, color: '#9EB1C9' }}>{sec.grammarTopic}</div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 11.5,
                    color: '#7E91AA',
                    marginTop: 6,
                    fontFamily: 'var(--font-mono)',
                  }}
                >
                  <span>已撤离：{prog.raidsCleared} 次</span>
                  <span style={{ color: active ? '#F7D88B' : '#A8B9CF' }}>最高命中：{prog.bestScore}%</span>
                </div>
              </button>
            );
          })}
        </div>

        <div className="grid-2">
          <div className="panel">
            <h3 style={{ fontSize: 16, marginBottom: 10 }}>当前选定战区情报：{sectorInfo.tacticalName}</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: 14, margin: '0 0 12px' }}>
              {sectorInfo.description}
            </p>
            <div className="panel-inset" style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
              <div>
                <strong style={{ color: 'var(--accent-amber)' }}>极速无废操作路线（约 8 分钟打穿星区）：</strong>
                词弹热身 → 密锁破译 → 构装哨站 → <strong>密文补全（带雷达线索高亮）</strong> → <strong>情报解译（点击原文锁定证据句）</strong> → 结算撤离！
              </div>
              <div>
                <strong style={{ color: 'var(--accent-emerald)' }}>摸金撤离规则：</strong>
                连击越高爆率越高！脱靶目标自动录入「暗影悬赏榜」，随时 1v1 靶向清零。
              </div>
            </div>
          </div>

          <div className="panel">
            <h3 style={{ fontSize: 16, marginBottom: 10 }}>当前干员战力（由方块基地 + 锻造装备提供）</h3>
            <div className="grid-2" style={{ gap: 10 }}>
              <div className="panel-inset">
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>护甲生命上限</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 20, fontWeight: 700, color: '#F4F6FA' }}>
                  {stats.maxHp} HP
                </div>
              </div>
              <div className="panel-inset">
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>语义透视雷达</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 20, fontWeight: 700, color: '#F4F6FA' }}>
                  {stats.scannerCharges} 次/局
                </div>
              </div>
              <div className="panel-inset">
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>安全箱无损保护</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 20, fontWeight: 700, color: '#E2B86B' }}>
                  {stats.safeBoxSlots} 格
                </div>
              </div>
              <div className="panel-inset">
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>大红爆率加成</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 20, fontWeight: 700, color: '#F4F6FA' }}>
                  +{stats.lootLuck}%
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== SUMMARY VIEW ====================
  if (phase === 'summary' && summaryData) {
    const totalStashVal = summaryData.securedLoot.reduce((s, i) => s + i.value, 0);
    return (
      <div className="panel" style={{ width: '100%' }}>
        <div style={{ textAlign: 'center', marginBottom: 22 }}>
          <div
            className={`tag ${summaryData.extracted ? 'tag-emerald' : 'tag-crimson'}`}
            style={{ fontSize: 13, padding: '5px 14px', marginBottom: 10 }}
          >
            {summaryData.extracted ? 'EXTRACTION SUCCESSFUL · 直升机成功撤离' : 'MIA · 安全箱紧急保底撤离'}
          </div>
          <h1 style={{ fontSize: 30, marginBottom: 6 }}>
            {summaryData.extracted ? '满载而归！战利品已全部变现入库' : '护甲击穿！安全箱已保住最高价值核心'}
          </h1>
          <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
            本次行动战区：{sectorInfo.unitLabel} · {sectorInfo.titleEn} | 最高连杀 {maxCombo} 连击 | 命中率{' '}
            <strong style={{ color: 'var(--accent-amber)' }}>{summaryData.accuracyPct}%</strong>
          </p>
        </div>

        <div className="grid-4" style={{ marginBottom: 18 }}>
          <div className="panel-inset" style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>撤离总估值</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 20, fontWeight: 700, color: '#F4F6FA' }}>
              {totalStashVal.toLocaleString()}
            </div>
          </div>
          <div className="panel-inset" style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>入账星盾币</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 20, fontWeight: 700, color: '#E2B86B' }}>
              +{summaryData.coinsEarned.toLocaleString()}
            </div>
          </div>
          <div className="panel-inset" style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>排位星星</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 20, fontWeight: 700, color: '#E2B86B' }}>
              +{summaryData.starsDelta} 星
            </div>
          </div>
          <div className="panel-inset" style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>带出物资数</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 20, fontWeight: 700, color: '#F4F6FA' }}>
              {summaryData.securedLoot.length} 件
            </div>
          </div>
        </div>

        <div className="grid-2" style={{ marginBottom: 20 }}>
          <div className="panel-inset">
            <h3 style={{ fontSize: 14, marginBottom: 10 }}>带出战利品清单</h3>
            {summaryData.securedLoot.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>本次暂无高阶物资带出，下局连击必出大红！</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {summaryData.securedLoot.map((item, i) => {
                  const rm = RARITY_META[item.rarity];
                  return (
                    <div key={`${item.id}-${i}`} className="loot-chip" style={{ background: rm.bg }}>
                      <span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <IconCrate size={13} color={rm.color} />
                          <strong style={{ color: rm.color }}>{item.name}</strong>
                        </span>
                      </span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: rm.color }}>
                        {item.value.toLocaleString()}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="panel-inset">
            <h3 style={{ fontSize: 14, marginBottom: 10 }}>带出方块建筑材料（可去方块基地建塔）</h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {(Object.entries(summaryData.materials) as [MaterialType, number][])
                .filter(([, count]) => count > 0)
                .map(([mat, count]) => (
                  <div
                    key={mat}
                    className="tag"
                    style={{ padding: '6px 10px', fontSize: 13, color: MATERIAL_META[mat].color }}
                  >
                    {MATERIAL_META[mat].emoji} {MATERIAL_META[mat].name} ×{count}
                  </div>
                ))}
            </div>
            {summaryData.lostLoot.length > 0 && (
              <div style={{ marginTop: 12, fontSize: 12.5, color: 'var(--accent-crimson)' }}>
                遗落物资 {summaryData.lostLoot.length} 件：去「追缉&排位」干掉黑名单目标即可双倍拿回赏金！
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" onClick={() => onJumpToWriting(selectedSector)}>
            <Sparkles size={16} />
            <span>顺手发一封前线电报（赢钻石 + 皇家金箔徽章！）</span>
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => setPhase('briefing')}>
            换张地图再来一局
          </button>
        </div>
      </div>
    );
  }

  // ==================== 3D FIRST-PERSON VOXEL EXTRACTION ARENA ====================
  if (phase === 'active' && playMode === '3d') {
    return (
      <DeltaVoxel3D
        state={state}
        sector={selectedSector}
        onRecordAnswer={onRecordAnswer}
        onExitToBriefing={() => setPhase('briefing')}
        onCompleteRaid={(payload) => {
          setSummaryData({
            extracted: payload.extracted,
            securedLoot: payload.securedLoot,
            lostLoot: [],
            materials: payload.materials,
            coinsEarned: payload.coinsEarned,
            starsDelta: payload.starsDelta,
            accuracyPct: payload.accuracyPct,
          });
          setPhase('summary');
          onCompleteRaid(payload);
        }}
      />
    );
  }

  // ==================== ACTIVE COMBAT RAID (2D QUICK MODE) ====================
  return (
    <div>
      {/* Top Raid Combat HUD */}
      <div className="raid-hud-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--accent-amber)' }}>
              {sectorInfo.code} · {sectorInfo.unitLabel}
            </div>
            <div style={{ fontWeight: 700, fontSize: 15 }}>{sectorInfo.tacticalName}</div>
          </div>

          <div className="hp-bar-wrap">
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--accent-emerald)' }}>
                <Heart size={13} /> 干员护甲生命
              </span>
              <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                {hp}/{stats.maxHp}
              </span>
            </div>
            <div className="progress-track">
              <div
                className={`progress-fill ${hp < 35 ? 'progress-fill-crimson' : ''}`}
                style={{ width: `${Math.round((hp / stats.maxHp) * 100)}%` }}
              />
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="tag tag-amber">
            <Flame size={13} /> 连击 {combo}
          </span>
          <span className="tag tag-cyan">
            命中 {hits}/{totalQs}
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => finalizeExtraction(true)}
            title="随时可提前撤离，带出当前背包里的所有战利品"
          >
            <PlaneTakeoff size={14} /> 提前撤离
          </button>
        </div>
      </div>

      {/* 6-Node Tactical Sector Progression Rail */}
      <div className="raid-nodes-rail">
        {NODE_DEFS.map((node) => {
          const isCurrent = node.stage === stage;
          const isCleared = node.stage < stage;
          return (
            <div
              key={node.stage}
              className={`raid-node-pill ${isCurrent ? 'current' : ''} ${isCleared ? 'cleared' : ''}`}
            >
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, fontWeight: 700 }}>
                0{node.stage + 1}
              </span>
              <strong style={{ fontSize: 12.5 }}>{node.name}</strong>
              <span style={{ fontSize: 11 }}>{node.sub}</span>
            </div>
          );
        })}
      </div>

      {/* Main Arena + Tactical Backpack Sidebar */}
      <div className="combat-arena">
        <div className="panel">
          {comboBanner && (
            <div className="combo-banner" style={{ borderLeftColor: comboBanner.color }}>
              <div>
                <strong style={{ fontFamily: 'var(--font-hud)', color: comboBanner.color, fontSize: 15 }}>
                  {comboBanner.en} · {comboBanner.zh}
                </strong>
                <span style={{ marginLeft: 10, fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  连击加成中！高阶物资爆率 +{combo * 4}%
                </span>
              </div>
              {lastDrop && (
                <span
                  className="tag"
                  style={{ color: RARITY_META[lastDrop.rarity].color, background: RARITY_META[lastDrop.rarity].bg }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <IconCrate size={12} /> 刚摸到：{lastDrop.name}
                  </span>
                </span>
              )}
            </div>
          )}

          {/* ---------- STAGE 0: VOCAB RECON ---------- */}
          {stage === 0 && currentRecon && (
            <div>
              <div className="section-header">
                <span className="tag tag-cyan">
                  节点 01 · 空投声纹辨识 ({reconIdx + 1}/{reconWords.length})
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => speakEnglish(currentRecon.word, state.speechRate)}
                >
                  <Volume2 size={14} /> 播放声纹
                </button>
              </div>

              <div className="panel-inset" style={{ textAlign: 'center', padding: '22px 16px' }}>
                <div style={{ fontFamily: 'var(--font-hud)', fontSize: 34, fontWeight: 700, letterSpacing: '0.03em' }}>
                  {currentRecon.word}
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 14, color: 'var(--accent-amber)', marginTop: 4 }}>
                  {currentRecon.ipa} · {currentRecon.pos}
                </div>
                <div style={{ marginTop: 12, fontSize: 14.5, color: 'var(--text-secondary)' }}>
                  截获信号：“{currentRecon.example}”
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ marginTop: 10 }}
                  onClick={() => speakEnglish(currentRecon.example, state.speechRate)}
                >
                  <Volume2 size={13} /> 听完整电文
                </button>
              </div>

              <div className="option-grid">
                {reconOptions.map((opt, idx) => {
                  const isCorrect = opt === currentRecon.zh;
                  const eliminated =
                    scannerActive && !isCorrect && idx % 2 === 0 && !reconFeedback;
                  let cls = 'v13-option-btn option-btn';
                  if (reconFeedback) {
                    if (isCorrect) cls += ' correct';
                    else if (reconFeedback.chosen === opt) cls += ' wrong';
                  } else if (eliminated) {
                    cls += ' eliminated';
                  }

                  return (
                    <button
                      key={opt}
                      type="button"
                      className={cls}
                      disabled={!!reconFeedback}
                      onClick={() => handleReconChoice(opt)}
                    >
                      <span className="opt-keycap option-key">{String.fromCharCode(65 + idx)}</span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>

              {reconFeedback && (
                <div className={`killcam-box ${reconFeedback.correct ? '' : 'miss'}`}>
                  <div style={{ fontWeight: 700 }}>
                    {reconFeedback.correct
                      ? '命中目标！空投箱已解锁'
                      : `弹道偏差 · 战术校准 · 正确含义：${reconFeedback.answer}（${currentRecon.word} ${currentRecon.ipa}）`}
                  </div>
                  <div style={{ fontSize: 13.5, marginTop: 4, color: 'var(--text-secondary)' }}>
                    译文：{currentRecon.exampleZh}
                  </div>
                  <div className="formula-pill">战术备忘：{reconFeedback.tip}</div>
                  <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    {!reconFeedback.correct && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => speakEnglish(currentRecon.word, Math.min(0.75, state.speechRate))}
                      >
                        <Volume2 size={14} /> 0.75× 慢速重听
                      </button>
                    )}
                    <button type="button" className="btn btn-primary btn-sm" onClick={nextRecon}>
                      <span>
                        {pendingMia
                          ? '校准完成 · 查看撤离结算'
                          : reconFeedback.correct
                            ? reconIdx + 1 < reconWords.length
                              ? '下一个目标'
                              : '突入节点 02：武器箱解密'
                            : reconIdx + 1 < reconWords.length
                              ? '校准完成 · 锁定下一目标'
                              : '校准完成 · 突入节点 02'}
                      </span>
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ---------- STAGE 1: SPELLING CHOICE ---------- */}
          {stage === 1 && currentSpell && (
            <div>
              <div className="section-header">
                <span className="tag tag-amber">
                  节点 02 · 武器箱密钥校准 ({spellIdx + 1}/{spellWords.length})
                </span>
                {spellFeedback ? (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => speakEnglish(currentSpell.word, 0.75)}
                    >
                      <Volume2 size={14} /> 0.75× 慢速拆音
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => speakEnglish(currentSpell.word, state.speechRate)}
                    >
                      <Volume2 size={14} /> 标准声纹
                    </button>
                  </div>
                ) : (
                  <span className="tag tag-cyan">静默校验 · 选定后解锁声纹</span>
                )}
              </div>

              <div className="panel-inset" style={{ textAlign: 'center', padding: '20px 16px' }}>
                <div style={{ fontSize: 22, fontWeight: 700, color: '#fff' }}>
                  {currentSpell.zh}{' '}
                  <span style={{ fontSize: 14, color: 'var(--accent-amber)', fontFamily: 'var(--font-mono)' }}>
                    ({currentSpell.pos} {currentSpell.ipa})
                  </span>
                </div>
                <div style={{ marginTop: 8, fontSize: 14.5, color: 'var(--text-secondary)' }}>
                  残缺密文：{currentSpell.exampleBlank}
                </div>
                {scannerActive && (
                  <div className="formula-pill" style={{ marginTop: 10 }}>
                    雷达破译：首字母「{currentSpell.word[0]}」，尾字母「
                    {currentSpell.word[currentSpell.word.length - 1]}」，共 {currentSpell.word.length} 位
                  </div>
                )}
              </div>

              <div className="option-grid">
                {spellChoice.options.map((opt, idx) => {
                  const isAns = idx === spellChoice.answerIndex;
                  const eliminated =
                    scannerActive &&
                    !isAns &&
                    idx === (spellChoice.answerIndex + 1) % spellChoice.options.length &&
                    !spellFeedback;
                  let cls = 'v13-option-btn option-btn';
                  if (spellFeedback) {
                    if (isAns) cls += ' correct';
                    else if (spellFeedback.chosenIdx === idx) cls += ' wrong';
                  } else if (eliminated) {
                    cls += ' eliminated';
                  }

                  return (
                    <button
                      key={`${opt}-${idx}`}
                      type="button"
                      className={cls}
                      disabled={!!spellFeedback}
                      onClick={() => handleSpellChoice(idx)}
                    >
                      <span className="opt-keycap option-key">{String.fromCharCode(65 + idx)}</span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: 16 }}>
                        {opt}
                      </span>
                    </button>
                  );
                })}
              </div>

              {spellFeedback && (
                <div className={`killcam-box ${spellFeedback.correct ? '' : 'miss'}`}>
                  <div style={{ fontWeight: 700 }}>
                    {spellFeedback.correct
                      ? `武器箱解锁成功！密钥已录入：${spellFeedback.answer}`
                      : `密钥偏差 · 音节校准 · 正确密码：${spellFeedback.answer} ${currentSpell.ipa}（已收录暗影悬赏榜）`}
                  </div>
                  <div style={{ fontSize: 13.5, marginTop: 4, color: 'var(--text-secondary)' }}>
                    完整例句：{currentSpell.example}
                  </div>
                  <div className="formula-pill">速记暗号：{spellFeedback.tip}</div>
                  <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    {!spellFeedback.correct && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => speakEnglish(currentSpell.word, 0.75)}
                      >
                        <Volume2 size={14} /> 0.75× 慢速重听
                      </button>
                    )}
                    <button type="button" className="btn btn-primary btn-sm" onClick={nextSpelling}>
                      <span>
                        {pendingMia
                          ? '校准完成 · 查看撤离结算'
                          : spellFeedback.correct
                            ? spellIdx + 1 < spellWords.length
                              ? '开启下一只武器箱'
                              : '突入节点 03：火力哨站'
                            : spellIdx + 1 < spellWords.length
                              ? '校准完成 · 锁定下一目标'
                              : '校准完成 · 突入节点 03'}
                      </span>
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ---------- STAGE 2: GRAMMAR TACTICAL STRIKE ---------- */}
          {stage === 2 && currentGrammar && (
            <div>
              <div className="section-header">
                <span className="tag tag-emerald">
                  节点 03 · 火力哨站破防 ({grammarIdx + 1}/{sectorGrammar.length})
                </span>
                <span className={`tag ${currentGrammar.isG7Gap ? 'tag-cyan' : 'tag-amber'}`}>
                  {currentGrammar.isG7Gap ? '突发遭遇战' : currentGrammar.tag}
                </span>
              </div>

              <div className="panel-inset" style={{ fontSize: 16.5, fontWeight: 600, whiteSpace: 'pre-line' }}>
                {currentGrammar.prompt}
                {scannerActive && (
                  <div className="formula-pill" style={{ display: 'block', marginTop: 10 }}>
                    雷达透视法则：{currentGrammar.formula}
                  </div>
                )}
              </div>

              <div className="option-grid">
                {currentGrammar.options.map((opt, idx) => {
                  const isAns = idx === currentGrammar.answerIndex;
                  const eliminated =
                    scannerActive && !isAns && idx === (currentGrammar.answerIndex + 1) % 4 && !grammarFeedback;
                  let cls = 'v13-option-btn option-btn';
                  if (grammarFeedback) {
                    if (isAns) cls += ' correct';
                    else if (grammarFeedback.chosenIdx === idx) cls += ' wrong';
                  } else if (eliminated) {
                    cls += ' eliminated';
                  }

                  return (
                    <button
                      key={opt}
                      type="button"
                      className={cls}
                      disabled={!!grammarFeedback}
                      onClick={() => handleGrammarChoice(idx)}
                    >
                      <span className="opt-keycap option-key">{String.fromCharCode(65 + idx)}</span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>

              {grammarFeedback && (
                <div className={`killcam-box ${grammarFeedback.correct ? '' : 'miss'}`}>
                  <div style={{ fontWeight: 700 }}>
                    {grammarFeedback.correct
                      ? '精准爆头！哨站防线已击穿'
                      : `弹道偏差 · 战术校准 · 正确答案：${currentGrammar.options[currentGrammar.answerIndex]}`}
                  </div>
                  <div className="formula-pill">速胜口诀：{grammarFeedback.formula}</div>
                  <div style={{ fontSize: 13.5, marginTop: 6, color: 'var(--text-secondary)' }}>
                    {grammarFeedback.explanation}
                  </div>
                  <div style={{ marginTop: 12 }}>
                    <button type="button" className="btn btn-primary btn-sm" onClick={nextGrammar}>
                      <span>
                        {pendingMia
                          ? '校准完成 · 查看撤离结算'
                          : grammarFeedback.correct
                            ? grammarIdx + 1 < sectorGrammar.length
                              ? '锁定下一哨站'
                              : '突入节点 04：加密电台'
                            : grammarIdx + 1 < sectorGrammar.length
                              ? '校准完成 · 锁定下一目标'
                              : '校准完成 · 突入节点 04'}
                      </span>
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ---------- STAGE 3: CLOZE DECODER ---------- */}
          {stage === 3 && (
            <div>
              <div className="section-header">
                <div>
                  <span className="tag tag-cyan">节点 04 · 加密电台（信号修复）</span>
                  <h3 style={{ fontSize: 17, marginTop: 5 }}>{sectorCloze.title}</h3>
                </div>
                <span className="tag tag-amber">
                  已修复 {Object.keys(clozeAnswers).length}/{sectorCloze.blanks.length} 处信号
                </span>
              </div>

              <div className="passage-box">{renderClozeText()}</div>

              {currentClozeBlank && (
                <div style={{ marginTop: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                    <strong style={{ fontSize: 14, color: 'var(--accent-amber)' }}>
                      当前修复第 {currentClozeBlank.index} 处断码（点击文中编号可切换）
                    </strong>
                    {scannerActive && (
                      <span className="tag tag-cyan">雷达已高亮关键线索：“{currentClozeBlank.clueText}”</span>
                    )}
                  </div>

                  <div className="option-grid">
                    {currentClozeBlank.options.map((opt, idx) => {
                      const res = clozeAnswers[currentClozeBlank.index];
                      const isAns = idx === currentClozeBlank.answerIndex;
                      let cls = 'v13-option-btn option-btn';
                      if (res) {
                        if (isAns) cls += ' correct';
                        else if (res.chosen === idx) cls += ' wrong';
                      }
                      return (
                        <button
                          key={opt}
                          type="button"
                          className={cls}
                          disabled={!!res || pendingMia}
                          onClick={() => handleClozeChoice(idx)}
                        >
                          <span className="opt-keycap option-key">{String.fromCharCode(65 + idx)}</span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>

                  {clozeAnswers[currentClozeBlank.index] && (
                    <div
                      className={`killcam-box ${clozeAnswers[currentClozeBlank.index].correct ? '' : 'miss'}`}
                    >
                      <div style={{ fontWeight: 700, marginBottom: 4 }}>
                        {clozeAnswers[currentClozeBlank.index].correct
                          ? `信号锁定！第 ${currentClozeBlank.index} 空答案：${currentClozeBlank.options[currentClozeBlank.answerIndex]}`
                          : `密钥偏差 · 音节校准 · 第 ${currentClozeBlank.index} 空正确答案：${currentClozeBlank.options[currentClozeBlank.answerIndex]}`}
                      </div>
                      {!clozeAnswers[currentClozeBlank.index].correct && (
                        <div className="formula-pill" style={{ marginBottom: 6 }}>
                          关键线索：{currentClozeBlank.clueText}
                        </div>
                      )}
                      <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                        <strong>电台解码：</strong>
                        {currentClozeBlank.explanation}
                      </div>
                      {(pendingMia || nextUnsolvedClozeBlank || allClozeAnswered) && (
                        <div style={{ marginTop: 12 }}>
                          <button
                            id="btn-raid-cloze-continue"
                            type="button"
                            className={`btn btn-sm ${clozeAnswers[currentClozeBlank.index].correct ? 'btn-secondary' : 'btn-primary'}`}
                            onClick={advanceClozeBlank}
                          >
                            <span>
                              {pendingMia
                                ? '校准完成 · 查看撤离结算'
                                : nextUnsolvedClozeBlank
                                  ? clozeAnswers[currentClozeBlank.index].correct
                                    ? `修复第 ${nextUnsolvedClozeBlank.index} 处断码`
                                    : `校准完成 · 修复第 ${nextUnsolvedClozeBlank.index} 处断码`
                                  : clozeAnswers[currentClozeBlank.index].correct
                                    ? '突入绝密保险箱 Boss'
                                    : '校准完成 · 突入绝密保险箱 Boss'}
                            </span>
                            <ArrowRight size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {allClozeAnswered && !pendingMia && (
                <div style={{ marginTop: 16, textAlign: 'right' }}>
                  <button
                    type="button"
                    className="btn btn-emerald"
                    onClick={() => {
                      SFX.click();
                      clearClozeTimer();
                      setStage(4);
                      setScannerActive(false);
                    }}
                  >
                    <span>电台信号已全部接通 → 突入绝密保险箱 Boss！</span>
                    <ArrowRight size={15} />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ---------- STAGE 4: READING BOSS (EVIDENCE LOCK-ON) ---------- */}
          {stage === 4 && currentReadingQ && (
            <div>
              <div className="section-header">
                <div>
                  <span className="tag tag-crimson">
                    节点 05 · 绝密保险箱 BOSS（密码锁 {readingIdx + 1}/{sectorReading.questions.length}）
                  </span>
                  <h3 style={{ fontSize: 17, marginTop: 5 }}>{sectorReading.title}</h3>
                </div>
                <span className="tag tag-amber">大红高爆区</span>
              </div>

              <div style={{ fontSize: 12.5, color: 'var(--accent-amber)', marginBottom: 8 }}>
                特工破译技巧：点击情报里找到的「关键句」高亮标记，再用下方选项解锁保险箱！
              </div>

              <div className="passage-box">
                {sectorReading.sentences.map((sent, idx) => {
                  const isEvidenceReveal =
                    (readingFeedback && readingFeedback.evidenceIdx === idx) ||
                    (scannerActive && currentReadingQ.evidenceSentenceIndex === idx);
                  const isUserLocked = lockedSentence === idx;
                  return (
                    <span
                      key={idx}
                      className={`reading-sentence ${isEvidenceReveal ? 'evidence-confirmed' : isUserLocked ? 'locked-user' : ''}`}
                      onClick={() => setLockedSentence(idx)}
                      title="点击锁定此句为证据句"
                    >
                      <sup style={{ color: 'var(--text-muted)', marginRight: 3 }}>{idx + 1}</sup>
                      {sent}{' '}
                    </span>
                  );
                })}
              </div>

              {sectorReading.vocabGlossary.length > 0 && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                  {sectorReading.vocabGlossary.map((g) => (
                    <span key={g.word} className="tag">
                      生词雷达：{g.word} = {g.zh}
                    </span>
                  ))}
                </div>
              )}

              <div className="panel-inset" style={{ marginTop: 14, fontWeight: 600, fontSize: 15 }}>
                Q{readingIdx + 1}. {currentReadingQ.prompt}
              </div>

              <div className="option-grid">
                {currentReadingQ.options.map((opt, idx) => {
                  const isAns = idx === currentReadingQ.answerIndex;
                  let cls = 'v13-option-btn option-btn';
                  if (readingFeedback) {
                    if (isAns) cls += ' correct';
                    else if (readingFeedback.chosenIdx === idx) cls += ' wrong';
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      className={cls}
                      disabled={!!readingFeedback}
                      onClick={() => handleReadingChoice(idx)}
                    >
                      <span className="opt-keycap option-key">{String.fromCharCode(65 + idx)}</span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>

              {readingFeedback && (
                <div className={`killcam-box ${readingFeedback.correct ? '' : 'miss'}`}>
                  <div style={{ fontWeight: 700 }}>
                    {readingFeedback.correct
                      ? '保险箱破译成功！高价值战利品掉落！'
                      : `弹道偏差 · 战术校准 · 正确答案：${currentReadingQ.options[currentReadingQ.answerIndex]}（系统已用绿线标出原文第 ${readingFeedback.evidenceIdx + 1} 句核心证据）`}
                  </div>
                  <div style={{ fontSize: 13.5, marginTop: 4, color: 'var(--text-secondary)' }}>
                    {readingFeedback.explanation}
                  </div>
                  <div style={{ marginTop: 12 }}>
                    <button type="button" className="btn btn-primary btn-sm" onClick={nextReadingQ}>
                      <span>
                        {pendingMia
                          ? '校准完成 · 查看撤离结算'
                          : readingFeedback.correct
                            ? readingIdx + 1 < sectorReading.questions.length
                              ? '下一道情报题'
                              : '抵达撤离点！准备直升机起飞'
                            : readingIdx + 1 < sectorReading.questions.length
                              ? '校准完成 · 锁定下一目标'
                              : '校准完成 · 准备直升机起飞'}
                      </span>
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ---------- STAGE 5: EXTRACTION ZONE ---------- */}
          {stage === 5 && (
            <div style={{ textAlign: 'center', padding: '20px 10px' }}>
              <span className="tag tag-emerald" style={{ fontSize: 13, padding: '5px 14px' }}>
                GREEN FLARE DEPLOYED · 撤离绿烟已升起
              </span>
              <h2 style={{ fontSize: 26, margin: '12px 0 8px' }}>直升机已抵达！立即安全撤离变现？</h2>
              <p style={{ color: 'var(--text-secondary)', maxWidth: 540, margin: '0 auto 20px' }}>
                你已成功打穿 <strong>{sectorInfo.unitLabel}</strong> 全部 5 道英语防线！当前战术背包共装载{' '}
                <strong style={{ color: 'var(--accent-amber)' }}>{backpack.length} 件战利品</strong>，现在即可安全撤离入账星盾币、钻石方块材料与排位星星。
              </p>
              <button
                id="btn-confirm-extract"
                type="button"
                className="btn btn-emerald btn-lg"
                onClick={() => finalizeExtraction(true)}
              >
                <PlaneTakeoff size={18} />
                <span>确认登机！安全撤离并结算大红战利品</span>
              </button>
            </div>
          )}

          {/* Operator Tactical Skills Bar (available during stages 0..4) */}
          {stage < 5 && (
            <div className="skill-bar">
              <button
                type="button"
                className={`skill-btn ${scannerActive ? 'active-buff' : ''}`}
                disabled={scannerLeft <= 0 || scannerActive}
                onClick={activateScanner}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 700, fontSize: 13, color: 'var(--accent-cyan)' }}>
                  <Radar size={14} /> 语义透视雷达 ({scannerLeft})
                </span>
                <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                  排错项 / 提示线索 / 锁证据句
                </span>
              </button>

              <button
                type="button"
                className={`skill-btn ${shieldActive ? 'active-buff' : ''}`}
                disabled={shieldUsed}
                onClick={activateShield}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 700, fontSize: 13, color: 'var(--accent-emerald)' }}>
                  <Shield size={14} /> 时态护盾 {shieldActive ? '已激活' : shieldUsed ? '(已用)' : '(1次)'}
                </span>
                <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                  抵消下一次失误扣血并保连击
                </span>
              </button>

              <button
                type="button"
                className={`skill-btn ${overdriveLeft > 0 ? 'active-buff' : ''}`}
                disabled={overdriveUsed}
                onClick={activateOverdrive}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 700, fontSize: 13, color: 'var(--accent-amber)' }}>
                  <Eye size={14} /> 摸金超频 {overdriveLeft > 0 ? `(${overdriveLeft}题)` : overdriveUsed ? '(已用)' : '(1次)'}
                </span>
                <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                  未来3题必掉高阶金/大红件
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Right Sidebar: Delta Tactical Backpack & Safe Box */}
        <aside className="panel" style={{ padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <h3 style={{ fontSize: 15, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Package size={16} color="var(--accent-amber)" /> 战术背包
            </h3>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--accent-amber)' }}>
              估值 {backpack.reduce((s, i) => s + i.value, 0).toLocaleString()}
            </span>
          </div>

          <div
            className="panel-inset"
            style={{
              fontSize: 12,
              color: 'var(--text-secondary)',
              marginBottom: 12,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Lock size={13} color="var(--accent-emerald)" />
            <span>
              安全箱自动保护价值最高的 <strong style={{ color: '#fff' }}>{stats.safeBoxSlots}</strong> 件物品
            </span>
          </div>

          {backpack.length === 0 ? (
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', textAlign: 'center', padding: '24px 10px' }}>
              连击破防即可从物资箱摸出白/绿/蓝/橙/金/大红绝密件！
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7, maxHeight: 360, overflowY: 'auto' }}>
              {[...backpack]
                .sort((a, b) => b.value - a.value)
                .map((item, idx) => {
                  const rm = RARITY_META[item.rarity];
                  const isSafe = idx < stats.safeBoxSlots;
                  return (
                    <div
                      key={`${item.id}-${idx}`}
                      className="loot-chip"
                      style={{
                        background: rm.bg,
                        borderColor: isSafe ? 'rgba(45,212,138,0.45)' : 'var(--border-hairline)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                        <IconCrate size={14} color={rm.color} />
                        <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          <div style={{ fontWeight: 700, fontSize: 12.5, color: rm.color }}>{item.name}</div>
                          <div style={{ fontSize: 10.5, color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                            {isSafe ? (
                              <>
                                <IconLock size={10} /> 安全箱保护中
                              </>
                            ) : (
                              rm.label
                            )}
                          </div>
                        </div>
                      </div>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, color: rm.color }}>
                        {(item.value / 1000).toFixed(1)}k
                      </span>
                    </div>
                  );
                })}
            </div>
          )}

          {hp <= 44 && (
            <div
              style={{
                marginTop: 12,
                padding: 10,
                borderRadius: 8,
                background: 'rgba(229,72,77,0.12)',
                fontSize: 12,
                color: '#ffb4b8',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <AlertTriangle size={14} /> 护甲偏低！善用「时态护盾」或「提前撤离」锁住收益。
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
