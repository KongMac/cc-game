import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Eye,
  Headphones,
  Keyboard,
  Mic,
  MicOff,
  Radio,
  ShieldCheck,
  Sparkles,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import type { UnifiedTacticalTask } from '../data/campaignSystem';
import {
  DEFAULT_PARENT_EXAM_CONFIG,
  getGamePlayMixProfile,
  loadTournamentState,
  type ParentExamConfig,
} from '../data/examTournamentEngine';
import {
  evaluateSpokenMatch,
  getSentenceExamTasks,
  getSpeakingCommandTasks,
  isSpeechRecognitionSupported,
  type SpeakingCommandItem,
} from '../data/sentenceSpeakingDeck';
import {
  resolveModuleIdForUnit,
  synthesizeParametricGrammarBatch,
} from '../engine/parametricGrammarEngine';
import type { SectorId, SkillDimension, WrongBounty } from '../types/game';
import {
  recordConceptTransferPass,
  recordDynamicMutationServed,
  shuffleOptionsBalanced,
} from '../utils/antiMemorizeEngine';
import { SFX, speakDialogue, speakEnglish, stopSpeech } from '../utils/sound';
import { getActiveAccountId } from '../utils/storage';
import { splitSyllables } from '../utils/syllables';

interface BrowserSpeechRecognitionResultEvent {
  results: {
    length: number;
    [index: number]: {
      length: number;
      [altIndex: number]: { transcript?: string };
    };
  };
}

interface BrowserSpeechRecognitionErrorEvent {
  error?: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: BrowserSpeechRecognitionResultEvent) => void) | null;
  onerror: ((ev: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

type EffectiveTrialTask = UnifiedTacticalTask & {
  examBadge?: string;
  sentenceTemplate?: string;
  speakingItem?: SpeakingCommandItem;
};

interface TacticalTrialModalProps {
  mode: 'review' | 'claim' | 'rematch';
  title: string;
  subtitle: string;
  accentColor: string;
  sector: SectorId;
  tasks: UnifiedTacticalTask[];
  passMinCorrect: number;
  speechRate: number;
  examConfig?: ParentExamConfig;
  gradeLevel?: number;
  onRecordAnswer: (payload: {
    dimension: SkillDimension;
    correct: boolean;
    vocabId?: string;
    vocabMode?: 'recognition' | 'spelling';
    wrongBounty?: Omit<WrongBounty, 'id' | 'createdAt' | 'defeated'>;
    coinsBonus?: number;
  }) => void;
  onPass: (correctCount: number, total: number) => void;
  onClose: () => void;
}

interface TrialFeedbackState {
  ok: boolean;
  chosenIdx?: number;
  correctAnswerText: string;
  ipa?: string;
  hint?: string;
  explanation: string;
  msg: string;
  nextHits: number;
}

function makeTiles(word: string) {
  const extras = 'aeiourstnlc';
  const chars = word.toLowerCase().split('');
  const distractors = [0, 1, 2].map((i) => extras[(word.length * 3 + i * 5) % extras.length]);
  const arr = [...chars, ...distractors];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.map((ch, idx) => ({
    id: `${idx}-${ch}-${Math.random().toString(36).slice(2, 5)}`,
    ch,
    used: false,
  }));
}

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function TacticalTrialModal({
  mode,
  title,
  subtitle,
  accentColor,
  sector,
  tasks,
  passMinCorrect,
  speechRate,
  examConfig,
  gradeLevel = 8,
  onRecordAnswer,
  onPass,
  onClose,
}: TacticalTrialModalProps) {
  const accountId = getActiveAccountId() || 'default';
  const resolvedExamConfig = useMemo<ParentExamConfig>(() => {
    if (examConfig) return examConfig;
    try {
      return loadTournamentState(accountId).examConfig || DEFAULT_PARENT_EXAM_CONFIG;
    } catch {
      return DEFAULT_PARENT_EXAM_CONFIG;
    }
  }, [accountId, examConfig]);

  const mixProfile = useMemo(() => getGamePlayMixProfile(resolvedExamConfig), [resolvedExamConfig]);

  // Balanced-shuffle ALL choice tasks + inject dynamic parametric grammar / shuffled speaking cards
  const effectiveTasks = useMemo<EffectiveTrialTask[]>(() => {
    const list: EffectiveTrialTask[] = tasks.map((t, i) => {
      if (t.options && t.options.length >= 2 && typeof t.answerIndex === 'number') {
        const sh = shuffleOptionsBalanced(t.options, t.answerIndex, `trial:${t.id}:${i}`);
        return { ...t, options: sh.options, answerIndex: sh.answerIndex };
      }
      return { ...t };
    });
    if (list.length < 2) return list;

    const usedSlots = new Set<number>([0]); // Keep Q1 as the primary focused task

    if (mixProfile.sentenceRatio > 0) {
      let targetSlot = list.findIndex((t, i) => i > 0 && t.kind !== 'spell');
      if (targetSlot < 0) targetSlot = list.length - 1;
      usedSlots.add(targetSlot);

      // Prefer dynamic parametric grammar synthesis for grade 7-8; fall back to balanced-shuffled sentence deck
      if (gradeLevel >= 7 && gradeLevel <= 9) {
        const modId = resolveModuleIdForUnit(sector);
        const [item] = synthesizeParametricGrammarBatch(modId, 1);
        const sh = shuffleOptionsBalanced(item.options, item.answerIndex, `trial-param:${item.ruleId}`);
        recordDynamicMutationServed(accountId, 1);
        list[targetSlot] = {
          id: `trial-pg-${item.id}`,
          kind: 'grammar',
          dimension: 'grammar',
          codename: `构装精炼 · ${item.ruleLabel}`,
          subPrompt: item.ruleLabel,
          prompt: item.prompt,
          options: sh.options,
          answerIndex: sh.answerIndex,
          explanation: item.explanation,
          hint: item.tacticalTip,
          silentBeforeAnswer: true,
          moduleId: item.moduleId,
          ruleId: item.ruleId,
          lexicalKey: item.lexicalKey,
          formatMode: item.formatMode,
          fingerprint: item.fingerprint,
        };
      } else {
        const sentItems = getSentenceExamTasks(gradeLevel, 1);
        if (sentItems.length > 0) {
          const s = sentItems[0];
          const sh = shuffleOptionsBalanced(s.options, s.answerIndex, `trial-sent:${s.id}`);
          list[targetSlot] = {
            id: `trial-${s.id}`,
            kind: 'grammar',
            dimension: 'grammar',
            codename: `战术暗号 · ${s.examTag}`,
            examBadge: s.examTag,
            subPrompt: s.examTag,
            prompt: s.prompt,
            sentenceTemplate: s.sentenceTemplate,
            options: sh.options,
            answerIndex: sh.answerIndex,
            explanation: s.explanation,
            audioText: s.speakText,
            hint: s.phoneticHint,
            silentBeforeAnswer: true,
          };
        }
      }
    }

    if (mixProfile.speakingMaxPerMission > 0) {
      const wantSpeak = Math.min(
        mixProfile.speakingMaxPerMission,
        list.length >= 5 ? 2 : 1
      );
      const speakItems = getSpeakingCommandTasks(gradeLevel, wantSpeak);
      let injected = 0;
      for (let i = list.length - 1; i >= 1 && injected < speakItems.length; i--) {
        if (usedSlots.has(i) && list.length > 2) continue;
        const sp = speakItems[injected++];
        usedSlots.add(i);
        const sh = shuffleOptionsBalanced(
          sp.fallbackOptions,
          sp.fallbackAnswerIndex,
          `trial-spk:${sp.id}`
        );
        list[i] = {
          id: `trial-${sp.id}`,
          kind: 'listening',
          dimension: 'listening',
          codename: `语音呼号 · ${sp.examTag}`,
          examBadge: sp.examTag,
          subPrompt: sp.examTag,
          prompt: sp.targetSentence,
          options: sh.options,
          answerIndex: sh.answerIndex,
          explanation: `${sp.targetSentence} — ${sp.chineseCue}（${sp.phoneticTips}）`,
          audioText: sp.targetSentence,
          hint: sp.phoneticTips,
          silentBeforeAnswer: false,
          speakingItem: sp,
        };
      }
    }

    return list;
  }, [accountId, tasks, mixProfile.sentenceRatio, mixProfile.speakingMaxPerMission, gradeLevel, sector]);

  const micSupported = useMemo(() => isSpeechRecognitionSupported(), []);
  const [idx, setIdx] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [feedback, setFeedback] = useState<TrialFeedbackState | null>(null);
  const [spellInput, setSpellInput] = useState('');
  const [hintLevel, setHintLevel] = useState(0);
  const [tiles, setTiles] = useState<{ id: string; ch: string; used: boolean }[]>(() =>
    effectiveTasks[0]?.kind === 'spell' && effectiveTasks[0].spellTarget
      ? makeTiles(effectiveTasks[0].spellTarget)
      : []
  );
  const [showTilePad, setShowTilePad] = useState(true);
  const [finished, setFinished] = useState<null | { passed: boolean; hits: number }>(null);
  const [speakingFallbackMode, setSpeakingFallbackMode] = useState(!micSupported);
  const [isListeningMic, setIsListeningMic] = useState(false);
  const [spokenTranscript, setSpokenTranscript] = useState('');
  const [spokenStatusNote, setSpokenStatusNote] = useState('');

  const advanceTimerRef = useRef<number | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const task = effectiveTasks[idx];

  const stopMicRecognition = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.abort();
      } catch {
        // Ignore browser abort race
      }
      recognitionRef.current = null;
    }
    setIsListeningMic(false);
  }, []);

  const clearAdvanceTimer = useCallback(() => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
  }, []);

  const handleClose = useCallback(() => {
    clearAdvanceTimer();
    stopMicRecognition();
    stopSpeech();
    onClose();
  }, [clearAdvanceTimer, stopMicRecognition, onClose]);

  const resetForTaskIndex = useCallback(
    (nextIdx: number) => {
      clearAdvanceTimer();
      stopMicRecognition();
      const nextTask = effectiveTasks[nextIdx];
      setFeedback(null);
      setSpellInput('');
      setHintLevel(0);
      setSpeakingFallbackMode(!micSupported);
      setSpokenTranscript('');
      setSpokenStatusNote('');
      if (nextTask?.kind === 'spell' && nextTask.spellTarget) {
        setTiles(makeTiles(nextTask.spellTarget));
        setShowTilePad(true);
      } else {
        setTiles([]);
      }
      setIdx(nextIdx);
    },
    [clearAdvanceTimer, stopMicRecognition, effectiveTasks, micSupported]
  );

  const proceedToNextStep = useCallback(
    (nextHits: number) => {
      clearAdvanceTimer();
      stopMicRecognition();
      stopSpeech();
      if (idx + 1 >= effectiveTasks.length) {
        const passed = nextHits >= passMinCorrect;
        setFeedback(null);
        setFinished({ passed, hits: nextHits });
        if (passed) SFX.extractSuccess();
        else SFX.damage();
      } else {
        resetForTaskIndex(idx + 1);
      }
    },
    [clearAdvanceTimer, stopMicRecognition, idx, passMinCorrect, resetForTaskIndex, effectiveTasks.length]
  );

  useEffect(() => {
    return () => {
      clearAdvanceTimer();
      stopMicRecognition();
      stopSpeech();
    };
  }, [clearAdvanceTimer, stopMicRecognition]);

  useEffect(() => {
    if (!task) return;
    stopSpeech();
    if (!task.silentBeforeAnswer) {
      if (task.kind === 'listening' && task.dialogueTurns && task.dialogueTurns.length > 0) {
        speakDialogue(task.dialogueTurns, { rate: speechRate });
      } else if (task.audioText) {
        speakEnglish(task.audioText, speechRate);
      }
    }
    return () => stopSpeech();
  }, [idx, task, speechRate]);

  // Desktop Space / Enter support to confirm wrong-answer explanation or skip correct-answer delay
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code !== 'Space' && e.code !== 'Enter') return;
      if (feedback && !finished) {
        e.preventDefault();
        SFX.click();
        proceedToNextStep(feedback.nextHits);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [feedback, finished, proceedToNextStep]);

  if (!task) return null;

  const scheduleCorrectAdvance = (nextHits: number) => {
    clearAdvanceTimer();
    advanceTimerRef.current = window.setTimeout(() => {
      proceedToNextStep(nextHits);
    }, 950);
  };

  const replayTaskAudio = (slow = false) => {
    const rate = slow ? Math.min(0.75, speechRate) : speechRate;
    if (task.kind === 'listening' && task.dialogueTurns && task.dialogueTurns.length > 0) {
      speakDialogue(task.dialogueTurns, { rate });
    } else if (task.audioText) {
      speakEnglish(task.audioText, rate);
    }
  };

  const startSpeakingMic = () => {
    if (!task.speakingItem || feedback || finished) return;
    if (isListeningMic) {
      stopMicRecognition();
      return;
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setSpokenStatusNote('当前设备不支持语音识别，已自动为您切换静音 4 选 1 模式！');
      setSpeakingFallbackMode(true);
      return;
    }
    stopSpeech();
    stopMicRecognition();
    const item = task.speakingItem;
    try {
      const rec = new Ctor();
      rec.lang = 'en-US';
      rec.continuous = false;
      rec.interimResults = false;
      rec.maxAlternatives = 2;
      recognitionRef.current = rec;
      setIsListeningMic(true);
      setSpokenStatusNote('正在聆听英文呼号... 请清晰读出上方暗号');

      rec.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript?.trim() || '';
        stopMicRecognition();
        if (!transcript) {
          setSpokenStatusNote('未捕捉到清晰语音，可重试或点击「静音 4 选 1」直接解码');
          return;
        }
        setSpokenTranscript(transcript);
        const match = evaluateSpokenMatch(transcript, item.targetSentence, item.keyWords);
        const nextHits = correctCount + (match.passed ? 1 : 0);
        setCorrectCount(nextHits);

        if (match.passed) {
          SFX.hit(4);
          setFeedback({
            ok: true,
            correctAnswerText: item.targetSentence,
            explanation: `${match.feedback}（匹配度 ${match.scorePct}%）`,
            msg: `语音呼号通过（${match.scorePct}%）！${match.feedback}`,
            nextHits,
          });
        } else {
          SFX.ricochet();
          speakEnglish(item.targetSentence, Math.min(0.75, speechRate));
          setFeedback({
            ok: false,
            correctAnswerText: item.targetSentence,
            hint: item.phoneticTips,
            explanation: `识别到「${transcript}」（匹配度 ${match.scorePct}%）。${match.feedback}`,
            msg: `弹道偏差 · 呼号校准 · 标准呼号：${item.targetSentence}`,
            nextHits,
          });
        }

        onRecordAnswer({
          dimension: 'listening',
          correct: match.passed,
          coinsBonus: match.passed ? 220 : 0,
          wrongBounty: match.passed
            ? undefined
            : {
                sourceType: 'listening',
                sector,
                prompt: `语音呼号：${item.chineseCue}`,
                correctAnswer: item.targetSentence,
                userAnswer: transcript,
                ruleOrTip: item.phoneticTips,
                options: [...item.fallbackOptions],
                rewardCoins: 800,
              },
        });

        if (match.passed) {
          scheduleCorrectAdvance(nextHits);
        }
      };

      rec.onerror = (ev) => {
        stopMicRecognition();
        const code = ev?.error || 'unknown';
        setSpokenStatusNote(
          code === 'not-allowed' || code === 'service-not-allowed'
            ? '未开启麦克风权限，已自动切换静音 4 选 1 模式，畅快闯关不卡关！'
            : '麦克风信号较弱或环境嘈杂，已为您切换静音 4 选 1 模式！'
        );
        setSpeakingFallbackMode(true);
      };

      rec.onend = () => {
        setIsListeningMic(false);
        recognitionRef.current = null;
      };

      rec.start();
    } catch {
      stopMicRecognition();
      setSpokenStatusNote('语音通道暂不可用，已自动切换静音 4 选 1 模式！');
      setSpeakingFallbackMode(true);
    }
  };

  const handleOption = (optIdx: number) => {
    if (feedback || finished) return;
    stopMicRecognition();
    const ok = optIdx === task.answerIndex;
    const nextHits = correctCount + (ok ? 1 : 0);
    setCorrectCount(nextHits);
    const correctAnswerText = task.options?.[task.answerIndex ?? 0] || '';
    const extraHint =
      task.hint && !task.explanation.includes(task.hint) ? task.hint : undefined;

    if (ok) {
      SFX.hit(3);
      if ((task.kind === 'vocab_silent' || task.sentenceTemplate) && task.audioText) {
        speakEnglish(task.audioText, speechRate);
      }
      const conceptId = task.ruleId || task.vocabId || task.id;
      const conceptType = task.dimension === 'vocab' ? 'vocab' : 'grammar';
      recordConceptTransferPass(accountId, {
        conceptId,
        conceptType,
        modalityOrFormat: task.formatMode || task.modality || task.kind,
        fingerprint: task.fingerprint || task.id,
        isIsomorphicRetest: Boolean(task.isIsomorphicRetest || mode === 'rematch'),
      });
      setFeedback({
        ok: true,
        chosenIdx: optIdx,
        correctAnswerText,
        ipa: task.ipa,
        explanation: task.explanation,
        msg: `校验通过！${task.explanation}`,
        nextHits,
      });
    } else {
      SFX.ricochet();
      if (task.audioText) speakEnglish(task.audioText, Math.min(0.75, speechRate));
      setFeedback({
        ok: false,
        chosenIdx: optIdx,
        correctAnswerText,
        ipa: task.ipa,
        hint: extraHint,
        explanation: task.explanation,
        msg: `弹道偏差 · 战术校准 · 正确答案：${correctAnswerText}`,
        nextHits,
      });
    }

    onRecordAnswer({
      dimension: task.dimension,
      correct: ok,
      vocabId: task.vocabId,
      vocabMode: 'recognition',
      coinsBonus: ok ? 180 : 0,
      wrongBounty: ok
        ? undefined
        : {
            sourceType: task.dimension === 'writing' ? 'grammar' : task.dimension,
            sector,
            prompt: task.passageExcerpt ? `${task.passageExcerpt} — ${task.prompt}` : task.prompt,
            correctAnswer: correctAnswerText,
            userAnswer: task.options?.[optIdx] || '',
            ruleOrTip: task.explanation,
            options: task.options,
            rewardCoins: 1800,
            moduleId: task.moduleId,
            ruleId: task.ruleId,
            lexicalKey: task.lexicalKey,
            formatMode: task.formatMode,
            wordId: task.vocabId,
            modality: task.modality,
          },
    });

    // Snappy auto-advance on CORRECT answers; NEVER auto-advance on WRONG answers!
    if (ok) {
      scheduleCorrectAdvance(nextHits);
    }
  };

  const handleSpellSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (feedback || finished || !task.spellTarget) return;
    const clean = spellInput.trim().toLowerCase();
    if (!clean) return;
    const accepted = task.acceptedAnswers?.map((x) => x.toLowerCase()) || [task.spellTarget.toLowerCase()];
    const ok = accepted.includes(clean);
    const nextHits = correctCount + (ok ? 1 : 0);
    setCorrectCount(nextHits);
    const extraHint =
      task.hint && !task.explanation.includes(task.hint) ? task.hint : undefined;

    if (ok) {
      SFX.hit(4);
      if (task.audioText) speakEnglish(task.audioText, speechRate);
      if (task.vocabId) {
        recordConceptTransferPass(accountId, {
          conceptId: task.vocabId,
          conceptType: 'vocab',
          modalityOrFormat: 'zh2en',
          fingerprint: task.fingerprint || `spell:${task.vocabId}`,
          isIsomorphicRetest: Boolean(task.isIsomorphicRetest || mode === 'rematch'),
        });
      }
      setFeedback({
        ok: true,
        correctAnswerText: task.spellTarget,
        ipa: task.ipa,
        explanation: task.explanation,
        msg: `密钥拼写精准！${task.explanation}`,
        nextHits,
      });
    } else {
      SFX.ricochet();
      if (task.audioText) speakEnglish(task.audioText, Math.min(0.75, speechRate));
      setFeedback({
        ok: false,
        correctAnswerText: task.spellTarget,
        ipa: task.ipa,
        hint: extraHint,
        explanation: task.explanation,
        msg: `密钥偏差 · 音节校准 · 正确密钥：${task.spellTarget}`,
        nextHits,
      });
    }

    onRecordAnswer({
      dimension: task.dimension,
      correct: ok,
      vocabId: task.vocabId,
      vocabMode: 'spelling',
      coinsBonus: ok ? 240 : 0,
      wrongBounty: ok
        ? undefined
        : {
            sourceType: task.dimension === 'writing' ? 'grammar' : task.dimension,
            sector,
            prompt: `${task.codename}：${task.prompt}`,
            correctAnswer: task.spellTarget,
            userAnswer: clean,
            ruleOrTip: task.explanation,
            rewardCoins: 2400,
            wordId: task.vocabId,
            modality: 'zh2en',
          },
    });

    if (ok) {
      scheduleCorrectAdvance(nextHits);
    }
  };

  const hasAudioReplay = Boolean(
    task.audioText || (task.kind === 'listening' && task.dialogueTurns && task.dialogueTurns.length > 0)
  );
  const isLastTask = idx + 1 >= effectiveTasks.length;

  const renderFeedbackPanel = () => {
    if (!feedback) return null;
    if (feedback.ok) {
      return (
        <div
          className="range3d-killfeed ok"
          style={{ width: '100%', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, textAlign: 'left', flex: '1 1 200px' }}>
            <CheckCircle2 size={15} style={{ flexShrink: 0 }} />
            <span>{feedback.msg}</span>
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ padding: '4px 10px', fontSize: 12 }}
            onClick={() => {
              SFX.click();
              proceedToNextStep(feedback.nextHits);
            }}
          >
            {isLastTask ? '查看结果 →' : '下一关 →'}
          </button>
        </div>
      );
    }

    return (
      <div
        className="range3d-killfeed miss quiz-hold-banner"
        style={{
          width: '100%',
          flexDirection: 'column',
          alignItems: 'stretch',
          textAlign: 'left',
          padding: '10px 12px',
          gap: 7,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
          <strong style={{ fontSize: 14, color: '#fef3c7' }}>
            {feedback.msg}
            {feedback.ipa && !feedback.explanation.includes(feedback.ipa) && (
              <span style={{ marginLeft: 6, fontFamily: 'var(--font-mono)', fontSize: 12.5, color: '#7dd3fc' }}>
                {feedback.ipa}
              </span>
            )}
          </strong>
          {hasAudioReplay && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ padding: '4px 9px', fontSize: 12, color: '#7dd3fc' }}
              onClick={() => replayTaskAudio(true)}
            >
              <Volume2 size={13} /> {task.kind === 'listening' && !task.speakingItem ? '0.75× 慢速重听电台' : '0.75× 慢速重听'}
            </button>
          )}
        </div>
        <div style={{ fontSize: 12.8, lineHeight: 1.5, color: '#f8fafc', fontWeight: 500 }}>
          情报解码：{feedback.explanation}
        </div>
        {feedback.hint && (
          <div style={{ fontSize: 12.2, lineHeight: 1.45, color: '#fde68a', fontWeight: 600 }}>
            暗号提示：{feedback.hint}
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 2 }}>
          <button
            id="btn-trial-continue"
            type="button"
            className="btn btn-primary btn-sm quiz-confirm-btn"
            style={{ width: '100%', justifyContent: 'center', fontWeight: 800, padding: '8px 12px' }}
            onClick={() => {
              SFX.click();
              proceedToNextStep(feedback.nextHits);
            }}
          >
            {isLastTask ? '校准完成 · 查看行动结果' : '校准完成 · 锁定下一目标'}
            <span className="roam3d-kbd-prefix" style={{ opacity: 0.85, fontSize: 11.5, marginLeft: 4 }}>
              (Space / Enter)
            </span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="roam3d-quiz-backdrop" onClick={handleClose}>
      <div
        className="roam3d-quiz-card"
        style={{ borderColor: accentColor }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="roam3d-quiz-head">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
              <span className="tag" style={{ background: `${accentColor}26`, color: accentColor }}>
                {mode === 'review'
                  ? '战前热身 · 巩固前哨情报'
                  : mode === 'rematch'
                    ? '紧急增援 · 连破 3 道暗号'
                    : '高阶装备解封行动'}
              </span>
              <strong style={{ fontSize: 15.5, color: '#f8fafc' }}>{title}</strong>
            </div>
            <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 2 }}>{subtitle}</div>
          </div>
          <button
            type="button"
            className="hud-icon-btn"
            onClick={handleClose}
            aria-label="关闭任务弹窗"
          >
            <X size={15} />
          </button>
        </div>

        {/* Progress Bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12, color: '#cbd5e1' }}>
          <span>
            进度：{Math.min(idx + 1, effectiveTasks.length)} / {effectiveTasks.length}（需通过 ≥ {passMinCorrect} 项）
          </span>
          <span style={{ fontFamily: 'var(--font-mono)', color: '#6ee7b7', fontWeight: 700 }}>
            已通过 {correctCount}
          </span>
        </div>

        {finished ? (
          <div style={{ textAlign: 'center', padding: '12px 4px', display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center' }}>
            {finished.passed ? (
              <>
                <Award size={36} color={accentColor} />
                <strong style={{ fontSize: 19, color: '#fde047' }}>
                  {mode === 'review'
                    ? `战前热身通过（${finished.hits}/${effectiveTasks.length}）· 满血满甲出击！`
                    : mode === 'rematch'
                      ? `紧急增援 3 连破译全通（${finished.hits}/${effectiveTasks.length}）· 弹药满仓重返战场！`
                      : `装备解封认证通过（${finished.hits}/${effectiveTasks.length}）· 装备/皮肤已就位！`}
                </strong>
                <button
                  id="btn-trial-confirm-pass"
                  type="button"
                  className="btn btn-primary"
                  onClick={() => onPass(finished.hits, effectiveTasks.length)}
                >
                  {mode === 'review' ? (
                    <>
                      <Zap size={16} /> 立即空降下一关战场！
                    </>
                  ) : mode === 'rematch' ? (
                    <>
                      <Zap size={16} /> 立即再战 · 重返战场！
                    </>
                  ) : (
                    <>
                      <Sparkles size={16} /> 立即领取并装备！
                    </>
                  )}
                </button>
              </>
            ) : (
              <>
                <ShieldCheck size={34} color="#fb7185" />
                <strong style={{ fontSize: 17, color: '#fda4af' }}>
                  差一点就通关了（通过 {finished.hits}/${effectiveTasks.length}，需要 ≥ {passMinCorrect}）
                </strong>
                <div style={{ fontSize: 12.5, color: '#cbd5e1' }}>
                  {mode === 'rematch'
                    ? '重返战场前需连破这 3 道暗号！遗漏目标已自动收录「暗影悬赏榜」，再来一局立刻过！'
                    : '越顶级的装备解封行动越硬核！遗漏目标已收录「暗影悬赏榜」，校准一下再冲一次！'}
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      setCorrectCount(0);
                      setFinished(null);
                      resetForTaskIndex(0);
                    }}
                  >
                    再次挑战
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={handleClose}>
                    返回整备
                  </button>
                </div>
              </>
            )}
          </div>
        ) : (
          <>
            {task.passageExcerpt && (
              <div className="roam3d-intel-excerpt">{task.passageExcerpt}</div>
            )}

            {task.speakingItem ? (
              /* OPTIONAL GUARDED SPEAKING CALLSIGN CARD (1-TAP SILENT 4-CHOICE FALLBACK!) */
              <>
                <div className="roam3d-quiz-prompt" style={{ gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
                    <span className="tag tag-cyan">语音呼号 · 声呐加密解码</span>
                    <span className="tag tag-amber">{task.speakingItem.examTag}</span>
                  </div>
                  <strong style={{ fontSize: 17, color: '#f8fafc', textAlign: 'center', lineHeight: 1.45 }}>
                    {task.speakingItem.targetSentence}
                  </strong>
                  <div style={{ fontSize: 13, color: '#cbd5e1', textAlign: 'center' }}>
                    中文语境：{task.speakingItem.chineseCue}
                  </div>
                  <div style={{ fontSize: 12, color: '#fde68a', textAlign: 'center' }}>
                    声呐提示：{task.speakingItem.phoneticTips}
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ color: '#7dd3fc' }}
                      onClick={() =>
                        speakEnglish(task.speakingItem!.targetSentence, Math.min(0.75, speechRate))
                      }
                    >
                      <Volume2 size={14} /> 0.75× 慢速听音
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => speakEnglish(task.speakingItem!.targetSentence, speechRate)}
                    >
                      <Headphones size={14} /> 标准示范
                    </button>
                  </div>
                </div>

                {renderFeedbackPanel()}

                {!speakingFallbackMode && micSupported ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
                    <button
                      id="btn-trial-speak-mic"
                      type="button"
                      disabled={Boolean(feedback)}
                      className={`btn ${isListeningMic ? 'btn-danger' : 'btn-emerald'}`}
                      style={{ width: '100%', justifyContent: 'center', minHeight: 46, fontWeight: 800 }}
                      onClick={startSpeakingMic}
                    >
                      <Mic size={16} />
                      <span>{isListeningMic ? '正在聆听英文呼号...（点击结束）' : '🎤 按住/点击发送语音呼号'}</span>
                    </button>
                    {spokenStatusNote && (
                      <div style={{ fontSize: 12, color: '#7dd3fc', textAlign: 'center' }}>{spokenStatusNote}</div>
                    )}
                    {spokenTranscript && !feedback && (
                      <div style={{ fontSize: 12, color: '#cbd5e1', textAlign: 'center' }}>
                        已识别：{spokenTranscript}
                      </div>
                    )}
                    <button
                      id="btn-trial-speaking-fallback"
                      type="button"
                      disabled={Boolean(feedback)}
                      className="btn btn-secondary btn-sm"
                      style={{ width: '100%', justifyContent: 'center' }}
                      onClick={() => {
                        stopMicRecognition();
                        setSpeakingFallbackMode(true);
                        setSpokenStatusNote('已切至静音 4 选 1 呼号解码（适合安静环境/无麦设备）');
                      }}
                    >
                      <MicOff size={14} /> 静音/环境嘈杂 · 切 4 选 1
                    </button>
                  </div>
                ) : (
                  <>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        flexWrap: 'wrap',
                        fontSize: 12,
                        color: '#94a3b8',
                      }}
                    >
                      <span>{spokenStatusNote || '静音 4 选 1 模式：选出最符合中文语境的英文呼号'}</span>
                      {micSupported && !feedback && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ padding: '3px 8px', fontSize: 11.5 }}
                          onClick={() => {
                            setSpeakingFallbackMode(false);
                            setSpokenStatusNote('');
                          }}
                        >
                          <Mic size={12} /> 切回语音呼号
                        </button>
                      )}
                    </div>
                    <div className="roam3d-quiz-grid">
                      {(task.options || []).map((optText, i) => {
                        const isRight = Boolean(feedback) && i === task.answerIndex;
                        const isWrong = Boolean(feedback) && !feedback?.ok && feedback?.chosenIdx === i;
                        return (
                          <button
                            key={`trial-opt-${i}`}
                            id={`trial-opt-${i}`}
                            type="button"
                            disabled={Boolean(feedback)}
                            className={`range3d-fire-btn ${isRight ? 'correct' : isWrong ? 'wrong' : ''}`}
                            onClick={() => handleOption(i)}
                          >
                            <span style={{ fontWeight: 800, lineHeight: 1.3 }}>{optText}</span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </>
            ) : task.kind !== 'spell' ? (
              <>
                <div className="roam3d-quiz-prompt">
                  {task.kind === 'vocab_audio' ? (
                    <>
                      <div className="wb-syllable-word" style={{ justifyContent: 'center' }}>
                        {task.prompt}
                      </div>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ fontFamily: 'var(--font-mono)', color: '#7dd3fc' }}
                        onClick={() => task.audioText && speakEnglish(task.audioText, speechRate)}
                      >
                        <Headphones size={14} /> {task.ipa}
                      </button>
                    </>
                  ) : task.kind === 'listening' ? (
                    <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() =>
                          task.dialogueTurns && speakDialogue(task.dialogueTurns, { rate: speechRate })
                        }
                      >
                        <Radio size={14} /> 播放电台语音（{task.subPrompt || '战地通联'}）
                      </button>
                      <strong style={{ fontSize: 16, color: '#f8fafc' }}>{task.prompt}</strong>
                    </div>
                  ) : (
                    <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
                        {task.examBadge && <span className="tag tag-cyan">实战暗号</span>}
                        {task.subPrompt && <span className="tag tag-amber">{task.subPrompt}</span>}
                      </div>
                      <strong style={{ fontSize: task.kind === 'vocab_silent' ? 20 : 15.5, color: '#f8fafc', whiteSpace: 'pre-line' }}>
                        {task.prompt}
                      </strong>
                      {task.sentenceTemplate && (
                        <div
                          className="panel-inset"
                          style={{
                            width: '100%',
                            padding: '10px 12px',
                            fontSize: 15,
                            fontWeight: 700,
                            color: '#e0f2fe',
                            whiteSpace: 'pre-line',
                          }}
                        >
                          {task.sentenceTemplate}
                        </div>
                      )}
                      {task.sentenceTemplate && task.audioText && Boolean(feedback) && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ color: '#7dd3fc' }}
                          onClick={() => speakEnglish(task.audioText!, speechRate)}
                        >
                          <Volume2 size={13} /> 听整句示范
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {renderFeedbackPanel()}

                <div className="roam3d-quiz-grid">
                  {(task.options || []).map((optText, i) => {
                    const isRight = Boolean(feedback) && i === task.answerIndex;
                    const isWrong = Boolean(feedback) && !feedback?.ok && feedback?.chosenIdx === i;
                    return (
                      <button
                        key={`trial-opt-${i}`}
                        id={`trial-opt-${i}`}
                        type="button"
                        disabled={Boolean(feedback)}
                        className={`range3d-fire-btn ${isRight ? 'correct' : isWrong ? 'wrong' : ''}`}
                        onClick={() => handleOption(i)}
                      >
                        <span style={{ fontWeight: 800, lineHeight: 1.3 }}>{optText}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <>
                <div className="roam3d-quiz-prompt">
                  {task.subPrompt && <span className="tag tag-amber">{task.subPrompt}</span>}
                  <strong style={{ fontSize: 19, color: '#f8fafc', textAlign: 'center' }}>{task.prompt}</strong>
                  {task.audioText && (!task.silentBeforeAnswer || Boolean(feedback)) && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ color: '#7dd3fc' }}
                      onClick={() => speakEnglish(task.audioText!, speechRate)}
                    >
                      <Volume2 size={13} /> 听读音
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={hintLevel >= 2 || Boolean(feedback)}
                    onClick={() => setHintLevel((v) => Math.min(2, v + 1))}
                  >
                    <Eye size={13} /> {hintLevel === 0 ? '首尾提示' : hintLevel === 1 ? '音节提示' : '已显示全部提示'}
                  </button>
                </div>

                {hintLevel > 0 && task.spellTarget && (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 3,
                      fontSize: 12.5,
                      fontFamily: 'var(--font-mono)',
                      color: 'var(--accent-amber)',
                      textAlign: 'center',
                      background: 'rgba(245, 158, 11, 0.1)',
                      border: '1px solid rgba(245, 158, 11, 0.35)',
                      borderRadius: 8,
                      padding: '6px 10px',
                    }}
                  >
                    <div>
                      首尾：{task.spellTarget[0]} {'_ '.repeat(Math.max(1, task.spellTarget.length - 2))}
                      {task.spellTarget.slice(-1)} ({task.spellTarget.length}位)
                    </div>
                    {hintLevel >= 2 && (
                      <div>
                        音节：
                        {splitSyllables(task.spellTarget)
                          .map((c) => `${c[0]}${'·'.repeat(Math.max(0, c.length - 1))}`)
                          .join(' - ')}
                      </div>
                    )}
                  </div>
                )}

                {renderFeedbackPanel()}

                <form onSubmit={handleSpellSubmit} style={{ display: 'flex', gap: 8 }}>
                  <input
                    type="text"
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    disabled={Boolean(feedback)}
                    className="tactical-input"
                    style={{ fontFamily: 'var(--font-mono)', fontSize: 16, fontWeight: 800 }}
                    placeholder="输入完整密钥..."
                    value={spellInput}
                    onChange={(e) => setSpellInput(e.target.value)}
                  />
                  <button type="submit" className="btn btn-primary" disabled={Boolean(feedback) || !spellInput.trim()}>
                    提交
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setShowTilePad((v) => !v)}
                  >
                    <Keyboard size={15} />
                  </button>
                </form>

                {showTilePad && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
                    {tiles.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        disabled={t.used || Boolean(feedback)}
                        className="btn btn-secondary btn-sm"
                        style={{ minWidth: 38, minHeight: 38, fontFamily: 'var(--font-mono)', fontSize: 16, fontWeight: 800, opacity: t.used ? 0.3 : 1 }}
                        onClick={() => {
                          SFX.keyTap();
                          setTiles((prev) => prev.map((x) => (x.id === t.id ? { ...x, used: true } : x)));
                          setSpellInput((prev) => prev + t.ch);
                        }}
                      >
                        {t.ch}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={Boolean(feedback)}
                      className="btn btn-secondary btn-sm"
                      style={{ minHeight: 38 }}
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
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
