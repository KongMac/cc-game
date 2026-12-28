import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  FileSearch,
  Headphones,
  Mic,
  MicOff,
  PackageCheck,
  Radio,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  buildGrammarBlankChoiceOptions,
  buildNoteBlankChoiceOptions,
} from '../data/campaignSystem';
import {
  evaluateHaidianAnswer,
  HAIDIAN_LISTENING_MISSIONS,
  INFO_MATCH_MISSIONS,
  PASSAGE_GRAMMAR_MISSIONS,
  READING_EXPR_MISSIONS,
} from '../data/haidianExam';
import { SECTORS } from '../data/sectors';
import type { PlayerState, SectorId, SkillDimension, WrongBounty } from '../types/game';
import { shuffleOptionsForQuestion } from '../utils/antiMemorizeEngine';
import { SFX, speakDialogue, stopSpeech } from '../utils/sound';
import { getActiveAccountId } from '../utils/storage';
import { ListeningSpeakingHub } from './ListeningSpeakingHub';
import { IconBook, IconChevronRight, IconHeadphones } from './UiIcons';

export type HaidianOpsSubMode = 'ls_hub' | 'radio' | 'dispatch' | 'chip' | 'brief';

interface HaidianOpsLabProps {
  state: PlayerState;
  initialMode?: HaidianOpsSubMode;
  initialSector?: SectorId;
  accountId?: string;
  speakingEnabled?: boolean;
  passThresholdPct?: number;
  onAwardKeys?: (amount: number, sourceLabel: string) => void;
  onOpenParent?: () => void;
  onOpenGrammarWorkshop?: () => void;
  onRecordAnswer: (payload: {
    dimension: SkillDimension;
    correct: boolean;
    vocabId?: string;
    vocabMode?: 'recognition' | 'spelling';
    wrongBounty?: Omit<WrongBounty, 'id' | 'createdAt' | 'defeated'>;
    coinsBonus?: number;
  }) => void;
}

interface SpeechRecLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function createSpeechRecognition(): SpeechRecLike | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecLike;
    webkitSpeechRecognition?: new () => SpeechRecLike;
  };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) return null;
  try {
    const rec = new Ctor();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    return rec;
  } catch {
    return null;
  }
}

export function HaidianOpsLab({
  state,
  initialMode = 'ls_hub',
  initialSector = 'U1',
  accountId,
  speakingEnabled = true,
  passThresholdPct = 90,
  onAwardKeys,
  onOpenParent,
  onOpenGrammarWorkshop,
  onRecordAnswer,
}: HaidianOpsLabProps) {
  const [mode, setMode] = useState<HaidianOpsSubMode>(initialMode);
  const [sector, setSector] = useState<SectorId>(initialSector);
  const [shuffleSeed, setShuffleSeed] = useState(1);
  const resolvedAccountId = accountId || getActiveAccountId() || 'default';

  const handleJumpToGrammarWorkshop = () => {
    SFX.click();
    stopSpeech();
    if (onOpenGrammarWorkshop) {
      onOpenGrammarWorkshop();
      return;
    }
    const navBtn =
      (document.getElementById('nav-grammar') as HTMLButtonElement | null) ||
      (document.getElementById('mob-nav-grammar') as HTMLButtonElement | null);
    navBtn?.click();
  };

  // ==================== 1. RADIO INTERCEPT (Listening Full 3-Part Fused Op) ====================
  const radioMission = useMemo(() => {
    const base =
      HAIDIAN_LISTENING_MISSIONS.find((m) => m.sector === sector) || HAIDIAN_LISTENING_MISSIONS[0];
    return {
      ...base,
      choiceQuestions: base.choiceQuestions.map((cq, idx) =>
        shuffleOptionsForQuestion(
          {
            id: cq.id,
            prompt: cq.prompt,
            options: cq.options,
            answerIndex: cq.answerIndex,
            explanation: cq.tip,
          },
          shuffleSeed * 37 + idx * 13 + 5
        )
      ),
    };
  }, [sector, shuffleSeed]);
  const noteChoiceMap = useMemo(() => {
    const map: Record<string, { options: string[]; answerIndex: number }> = {};
    radioMission.noteBlanks.forEach((b, idx) => {
      const base = buildNoteBlankChoiceOptions(b);
      const sh = shuffleOptionsForQuestion(
        {
          id: `note-${b.id}`,
          prompt: b.labelZh,
          options: base.options,
          answerIndex: base.answerIndex,
          explanation: b.displayAnswer,
        },
        shuffleSeed * 43 + idx * 11 + 3
      );
      map[b.id] = { options: sh.options, answerIndex: sh.answerIndex };
    });
    return map;
  }, [radioMission, shuffleSeed]);
  const [radioRate, setRadioRate] = useState(state.speechRate || 0.9);
  const [radioPlaying, setRadioPlaying] = useState<null | 'dialogue' | 'monologue'>(null);
  const [radioTurnIdx, setRadioTurnIdx] = useState(-1);
  const [radioPass, setRadioPass] = useState<1 | 2>(1);
  const [dialoguePlays, setDialoguePlays] = useState(0);
  const [monoPlays, setMonoPlays] = useState(0);
  const [showDialogueScript, setShowDialogueScript] = useState(false);
  const [showMonoScript, setShowMonoScript] = useState(false);
  const [choicePicked, setChoicePicked] = useState<Record<string, number>>({});
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});
  const [noteResults, setNoteResults] = useState<Record<string, 'ok' | 'err'>>({});
  const [ansInputs, setAnsInputs] = useState<Record<string, string>>({});
  const [ansFeedback, setAnsFeedback] = useState<Record<string, { ok: boolean; msg: string }>>({});
  const [micActiveId, setMicActiveId] = useState<string | null>(null);

  // ==================== 2. SQUAD AIRDROP DISPATCH (Haidian Reading A Info Match) ====================
  const [matchIdx, setMatchIdx] = useState(0);
  const matchMission = INFO_MATCH_MISSIONS[matchIdx] || INFO_MATCH_MISSIONS[0];
  const [matchPicks, setMatchPicks] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const [matchSubmitted, setMatchSubmitted] = useState(false);

  // ==================== 3. CHIP DECODER (Haidian Passage Grammar Choice) ====================
  const [chipIdx, setChipIdx] = useState(0);
  const chipMission = PASSAGE_GRAMMAR_MISSIONS[chipIdx] || PASSAGE_GRAMMAR_MISSIONS[0];
  const [chipInputs, setChipInputs] = useState<Record<number, string>>({});
  const [chipStatus, setChipStatus] = useState<Record<number, 'ok' | 'err'>>({});
  const [activeChipBlank, setActiveChipBlank] = useState<number>(1);
  const chipCardRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const chipChoiceMap = useMemo(() => {
    const map: Record<number, { options: string[]; answerIndex: number }> = {};
    chipMission.blanks.forEach((b, idx) => {
      const base = buildGrammarBlankChoiceOptions(b);
      const sh = shuffleOptionsForQuestion(
        {
          id: `chip-${chipMission.id}-${b.index}`,
          prompt: b.baseWord || `blank-${b.index}`,
          options: base.options,
          answerIndex: base.answerIndex,
          explanation: b.formula,
        },
        shuffleSeed * 59 + idx * 17 + 9
      );
      map[b.index] = { options: sh.options, answerIndex: sh.answerIndex };
    });
    return map;
  }, [chipMission, shuffleSeed]);

  // ==================== 4. CLASSIFIED DEBRIEF (Haidian Reading Expression 10-pt) ====================
  const [briefIdx, setBriefIdx] = useState(0);
  const briefMission = READING_EXPR_MISSIONS[briefIdx] || READING_EXPR_MISSIONS[0];
  const [briefInputs, setBriefInputs] = useState<Record<string, string>>({});
  const [briefResults, setBriefResults] = useState<
    Record<string, { passed: boolean; earned: number; max: number; feedback: string }>
  >({});

  useEffect(() => () => stopSpeech(), []);

  const switchSector = (next: SectorId) => {
    SFX.click();
    stopSpeech();
    setRadioPlaying(null);
    setRadioTurnIdx(-1);
    setSector(next);
    setShuffleSeed((s) => s + 1);
    setDialoguePlays(0);
    setMonoPlays(0);
    setShowDialogueScript(false);
    setShowMonoScript(false);
  };

  const startVoiceReply = (fieldId: string, setter: (text: string) => void) => {
    const rec = createSpeechRecognition();
    if (!rec) {
      SFX.damage();
      setAnsFeedback((prev) => ({
        ...prev,
        [fieldId]: { ok: false, msg: '当前浏览器不支持免插件语音识别，可直接键盘输入英文答复塔台！' },
      }));
      return;
    }
    SFX.radioBeep();
    setMicActiveId(fieldId);
    rec.onresult = (ev) => {
      const heard = ev.results?.[0]?.[0]?.transcript || '';
      if (heard) {
        setter(heard);
        SFX.keyTap();
      }
      setMicActiveId(null);
    };
    rec.onerror = () => setMicActiveId(null);
    rec.onend = () => setMicActiveId(null);
    rec.start();
  };

  // Handler: Radio Listen & Choose
  const handleRadioChoice = (qId: string, optIdx: number, answerIndex: number, prompt: string, tip: string, options: string[]) => {
    if (choicePicked[qId] !== undefined) return;
    setChoicePicked((prev) => ({ ...prev, [qId]: optIdx }));
    const correct = optIdx === answerIndex;
    if (correct) SFX.hit(3);
    else SFX.damage();

    onRecordAnswer({
      dimension: 'listening',
      correct,
      coinsBonus: correct ? 800 : 0,
      wrongBounty: correct
        ? undefined
        : {
            sourceType: 'listening',
            sector,
            prompt: `加密频道截听：${prompt}`,
            correctAnswer: options[answerIndex],
            userAnswer: options[optIdx],
            ruleOrTip: tip,
            options,
            rewardCoins: 2400,
          },
    });
  };

  // Handler: Radio Listen & 4-Option Cipher Table
  const handleVerifyRadioNotes = () => {
    const nextRes: Record<string, 'ok' | 'err'> = {};
    let hitsCount = 0;
    for (const b of radioMission.noteBlanks) {
      const val = (noteInputs[b.id] || '').trim().toLowerCase();
      const choice = noteChoiceMap[b.id];
      const ok =
        b.acceptedAnswers.some((a) => a.toLowerCase() === val) ||
        (choice ? val === choice.options[choice.answerIndex].trim().toLowerCase() : false);
      nextRes[b.id] = ok ? 'ok' : 'err';
      if (ok) hitsCount += 1;
    }
    setNoteResults(nextRes);
    const allRight = hitsCount === radioMission.noteBlanks.length;
    if (allRight) {
      SFX.extractSuccess();
      onRecordAnswer({ dimension: 'listening', correct: true, coinsBonus: 1800 });
    } else {
      SFX.damage();
      const missed = radioMission.noteBlanks.find((b) => nextRes[b.id] !== 'ok');
      onRecordAnswer({
        dimension: 'listening',
        correct: false,
        wrongBounty: missed
          ? {
              sourceType: 'listening',
              sector,
              prompt: `听后声纹表选词（${missed.labelZh}）：${missed.prefix}___${missed.suffix}`,
              correctAnswer: missed.displayAnswer,
              userAnswer: (noteInputs[missed.id] || '').trim() || '(未选)',
              ruleOrTip: missed.tip,
              options: noteChoiceMap[missed.id]?.options,
              rewardCoins: 2200,
            }
          : undefined,
      });
    }
  };

  // Handler: Radio Tower Reply (Written or Spoken)
  const handleVerifyRadioReply = (qId: string, keywords: string[], prompt: string, sample: string, tip: string) => {
    const val = ansInputs[qId] || '';
    const res = evaluateHaidianAnswer(val, keywords, false);
    setAnsFeedback((prev) => ({ ...prev, [qId]: { ok: res.passed, msg: res.feedback } }));
    if (res.passed) {
      SFX.hit(4);
      onRecordAnswer({ dimension: 'listening', correct: true, coinsBonus: 1100 });
    } else {
      SFX.damage();
      onRecordAnswer({
        dimension: 'listening',
        correct: false,
        wrongBounty: {
          sourceType: 'listening',
          sector,
          prompt: `塔台无线电问答：${prompt}`,
          correctAnswer: sample,
          userAnswer: val.trim() || '(未答)',
          ruleOrTip: tip,
          rewardCoins: 2400,
        },
      });
    }
  };

  // Handler: Squad Supply Dispatch (Info Match)
  const handleVerifyDispatch = () => {
    setMatchSubmitted(true);
    let hitsCount = 0;
    for (const r of matchMission.requesters) {
      const ok = matchPicks[r.id] === r.answerCode;
      if (ok) hitsCount += 1;
      onRecordAnswer({
        dimension: 'reading',
        correct: ok,
        coinsBonus: ok ? 750 : 0,
        wrongBounty: ok
          ? undefined
          : {
              sourceType: 'reading',
              sector: matchMission.sector,
              prompt: `情报派单配对：${r.needEn}`,
              correctAnswer: `方案 ${r.answerCode}`,
              userAnswer: matchPicks[r.id] ? `方案 ${matchPicks[r.id]}` : '(未配对)',
              ruleOrTip: r.clueZh,
              rewardCoins: 2200,
            },
      });
    }
    if (hitsCount === matchMission.requesters.length) SFX.extractSuccess();
    else SFX.damage();
  };

  // Handler: Corrupted Chip Decoder (Passage Grammar Choice)
  const handleVerifyChip = () => {
    const nextStatus: Record<number, 'ok' | 'err'> = {};
    let okCount = 0;
    for (const b of chipMission.blanks) {
      const val = (chipInputs[b.index] || '').trim().toLowerCase();
      const choice = chipChoiceMap[b.index];
      const ok =
        b.acceptedAnswers.some((a) => a.toLowerCase() === val) ||
        (choice ? val === choice.options[choice.answerIndex].trim().toLowerCase() : false);
      nextStatus[b.index] = ok ? 'ok' : 'err';
      if (ok) okCount += 1;
    }
    setChipStatus(nextStatus);
    if (okCount === chipMission.blanks.length) {
      SFX.craft();
      onRecordAnswer({ dimension: 'grammar', correct: true, coinsBonus: 2200 });
    } else {
      SFX.damage();
      const firstWrong = chipMission.blanks.find((b) => nextStatus[b.index] !== 'ok');
      onRecordAnswer({
        dimension: 'grammar',
        correct: false,
        wrongBounty: firstWrong
          ? {
              sourceType: 'grammar',
              sector: chipMission.sector,
              prompt: `芯片电码修复《${chipMission.title}》第 ${firstWrong.index} 空${
                firstWrong.baseWord ? ` (${firstWrong.baseWord})` : ' (功能词)'
              }`,
              correctAnswer: firstWrong.displayAnswer,
              userAnswer: (chipInputs[firstWrong.index] || '').trim() || '(未选)',
              ruleOrTip: firstWrong.formula,
              options: chipChoiceMap[firstWrong.index]?.options,
              rewardCoins: 2400,
            }
          : undefined,
      });
    }
  };

  // Handler: Classified Debrief (Reading Expression 10-pt)
  const handleVerifyBrief = () => {
    const nextRes: Record<string, { passed: boolean; earned: number; max: number; feedback: string }> = {};
    let totalEarned = 0;
    for (const q of briefMission.questions) {
      const val = briefInputs[q.id] || '';
      const ev = evaluateHaidianAnswer(val, q.requiredKeywords, Boolean(q.isOpenEnded));
      const earned = Math.round(q.points * ev.scoreRatio);
      totalEarned += earned;
      nextRes[q.id] = { passed: ev.passed, earned, max: q.points, feedback: ev.feedback };
      onRecordAnswer({
        dimension: 'reading',
        correct: ev.passed,
        coinsBonus: ev.passed ? q.points * 450 : 0,
        wrongBounty: ev.passed
          ? undefined
          : {
              sourceType: 'reading',
              sector: briefMission.sector,
              prompt: `绝密档案问询《${briefMission.title}》：${q.prompt}`,
              correctAnswer: q.sampleAnswer,
              userAnswer: val.trim() || '(未答)',
              ruleOrTip: q.rubricZh,
              rewardCoins: 2600,
            },
      });
    }
    setBriefResults(nextRes);
    if (totalEarned >= 8) SFX.extractSuccess();
    else SFX.hit(2);
  };

  const dialogueReviewUnlocked = radioMission.choiceQuestions.every((cq) => choicePicked[cq.id] !== undefined);
  const dialoguePlaysLeft = Math.max(0, 2 - dialoguePlays);
  const monoReviewUnlocked = radioMission.noteBlanks.every((b) => noteResults[b.id] !== undefined);
  const monoPlaysLeft = Math.max(0, 2 - monoPlays);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Top Ops Switcher — Flagship v13 Flat Underline Tabs (ListeningSpeakingHub default #1!) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div className="v13-underline-tabs">
          <button
            id="ops-tab-ls-hub"
            type="button"
            className={`v13-underline-tab ${mode === 'ls_hub' ? 'active' : ''}`}
            onClick={() => {
              SFX.click();
              stopSpeech();
              setRadioPlaying(null);
              setMode('ls_hub');
            }}
          >
            <IconHeadphones size={14} /> 声呐听说实战
          </button>
          <button
            id="ops-tab-radio"
            type="button"
            className={`v13-underline-tab ${mode === 'radio' ? 'active' : ''}`}
            onClick={() => {
              SFX.click();
              stopSpeech();
              setRadioPlaying(null);
              setMode('radio');
            }}
          >
            <Radio size={14} /> 双角无线电
          </button>
          <button
            id="ops-tab-dispatch"
            type="button"
            className={`v13-underline-tab ${mode === 'dispatch' ? 'active' : ''}`}
            onClick={() => {
              SFX.click();
              stopSpeech();
              setMode('dispatch');
            }}
          >
            <PackageCheck size={14} /> 空投精准派单
          </button>
          <button
            id="ops-tab-chip"
            type="button"
            className={`v13-underline-tab ${mode === 'chip' ? 'active' : ''}`}
            onClick={() => {
              SFX.click();
              stopSpeech();
              setMode('chip');
            }}
          >
            <Cpu size={14} /> 战场芯片修复
          </button>
          <button
            id="ops-tab-brief"
            type="button"
            className={`v13-underline-tab ${mode === 'brief' ? 'active' : ''}`}
            onClick={() => {
              SFX.click();
              stopSpeech();
              setMode('brief');
            }}
          >
            <FileSearch size={14} /> 绝密档案审讯
          </button>
        </div>

        {mode === 'radio' && (
          <div className="v13-sector-strip">
            {SECTORS.map((sec) => (
              <button
                key={sec.id}
                type="button"
                className={`v13-sector-chip ${sector === sec.id ? 'active' : ''}`}
                onClick={() => switchSector(sec.id)}
              >
                {sec.unitLabel}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ==================== DEFAULT PRIMARY VIEW: COMPLETE LISTENING & SPEAKING HUB ==================== */}
      {mode === 'ls_hub' && (
        <ListeningSpeakingHub
          accountId={resolvedAccountId}
          speakingEnabled={speakingEnabled}
          passThresholdPct={passThresholdPct}
          speechRate={state.speechRate || 0.9}
          onRecordAnswer={onRecordAnswer}
          onAwardKeys={onAwardKeys}
          onNavigateParent={onOpenParent}
        />
      )}

      {/* ==================== MODE 1: ENCRYPTED RADIO INTERCEPT (Listening Full 3-Part) ==================== */}
      {mode === 'radio' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Part A: Multi-Speaker Dialogue Intercept + Choice + Tower Voice/Typed Reply */}
          <div className="panel">
            <div className="section-header" style={{ marginBottom: 10 }}>
              <div>
                <span className="tag" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.09)', color: '#9AA6B8' }}>
                  频段一 · 双角无线电截听与塔台应答（作答限听 2 遍 · 复盘无限精听）
                </span>
                <h3 style={{ fontSize: 18, marginTop: 6, color: '#F4F6FA' }}>
                  {radioMission.codename} — {radioMission.sceneTitle}
                </h3>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={!dialogueReviewUnlocked && dialoguePlaysLeft === 0}
                  onClick={() => {
                    if (!dialogueReviewUnlocked && dialoguePlaysLeft <= 0) return;
                    if (!dialogueReviewUnlocked) setDialoguePlays((p) => p + 1);
                    setRadioPlaying('dialogue');
                    speakDialogue(radioMission.dialogue, {
                      rate: dialogueReviewUnlocked ? radioRate : 1.0,
                      onTurnChange: (idx, pass) => {
                        setRadioTurnIdx(idx);
                        setRadioPass(pass);
                      },
                      onFinish: () => {
                        setRadioPlaying(null);
                        setRadioTurnIdx(-1);
                      },
                    });
                  }}
                >
                  <Headphones size={14} />{' '}
                  {radioPlaying === 'dialogue'
                    ? `截听中 (第${radioPass}遍)`
                    : dialogueReviewUnlocked
                      ? '复盘无限精听'
                      : dialoguePlaysLeft > 0
                        ? `播放声呐录音（剩余 ${dialoguePlaysLeft}/2 遍）`
                        : '已听完 2 遍（作答后无限回听）'}
                </button>
                {dialogueReviewUnlocked && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setRadioRate((r) => (r < 0.8 ? 0.9 : r < 0.98 ? 1.15 : 0.75))}
                  >
                    精听语速 {radioRate.toFixed(2)}x
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={!dialogueReviewUnlocked && !showDialogueScript}
                  onClick={() => setShowDialogueScript((v) => !v)}
                >
                  {dialogueReviewUnlocked
                    ? showDialogueScript
                      ? '隐藏破译文本'
                      : '核对双语原声稿'
                    : '作答后开放原文'}
                </button>
              </div>
            </div>

            {/* Live Radio Equalizer Status Bar */}
            <div className="panel-inset" style={{ marginBottom: 14, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div className={`radio-eq-bars ${radioPlaying === 'dialogue' ? 'active' : ''}`}>
                  <span /><span /><span /><span /><span />
                </div>
                <span style={{ fontSize: 13, color: radioPlaying === 'dialogue' ? 'var(--accent-cyan)' : 'var(--text-secondary)' }}>
                  {radioPlaying === 'dialogue'
                    ? `无线电信号接入中 · 第 ${radioPass} 遍 · 当前发言：${
                        radioMission.dialogue[radioTurnIdx]?.speaker === 'F' ? '女特工频段' : '男特工频段'
                      }`
                    : dialogueReviewUnlocked
                      ? '已解锁复盘精听模式：支持无限次反复听音、0.75× 慢速精听与原声稿核对！'
                      : '盲听挑战：标准 1.0× 原速限播 2 遍，抓关键时间、地点与数字陷阱后完成下方核验！'}
                </span>
              </div>
              {radioPlaying === 'dialogue' && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    stopSpeech();
                    setRadioPlaying(null);
                  }}
                >
                  静音暂停
                </button>
              )}
            </div>

            {showDialogueScript && dialogueReviewUnlocked && (
              <div className="panel-inset" style={{ marginBottom: 14, fontSize: 13.5, lineHeight: 1.7 }}>
                {radioMission.dialogue.map((turn, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: '3px 6px',
                      borderRadius: 5,
                      background: radioPlaying === 'dialogue' && radioTurnIdx === idx ? 'rgba(56,189,248,0.16)' : undefined,
                    }}
                  >
                    <strong style={{ color: turn.speaker === 'F' ? 'var(--accent-cyan)' : 'var(--accent-amber)' }}>
                      {turn.speaker === 'F' ? 'Woman: ' : 'Man: '}
                    </strong>
                    {turn.text}
                  </div>
                ))}
              </div>
            )}

            {/* Step 1: Radio Intel Target Choice (Flagship v13 A/B/C/D Keycap Cards!) */}
            <div className="grid-2" style={{ gap: 14, marginBottom: 16 }}>
              {radioMission.choiceQuestions.map((cq, qIdx) => {
                const picked = choicePicked[cq.id];
                return (
                  <div
                    key={cq.id}
                    style={{
                      padding: '14px',
                      borderRadius: 12,
                      background: 'rgba(255, 255, 255, 0.02)',
                      border: '1px solid rgba(255, 255, 255, 0.07)',
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: 14.5, marginBottom: 10, color: '#F4F6FA', lineHeight: 1.45 }}>
                      <span style={{ color: '#E2B86B', fontFamily: 'var(--font-mono)', marginRight: 6 }}>
                        0{qIdx + 1}
                      </span>
                      {cq.prompt}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {cq.options.map((opt, idx) => {
                        const isPicked = picked === idx;
                        const isRight = idx === cq.answerIndex;
                        let cls = 'v13-option-btn option-btn';
                        if (picked !== undefined) {
                          if (isRight) cls += ' correct';
                          else if (isPicked) cls += ' wrong';
                        }
                        const keyLetter = String.fromCharCode(65 + idx);
                        const cleanOptText = opt.replace(/^[A-D][.．、]\s*/i, '');
                        return (
                          <button
                            key={opt}
                            type="button"
                            className={cls}
                            disabled={picked !== undefined}
                            onClick={() => handleRadioChoice(cq.id, idx, cq.answerIndex, cq.prompt, cq.explanation, cq.options)}
                          >
                            <span className="opt-keycap option-key">{keyLetter}</span>
                            <span>{cleanOptText}</span>
                          </button>
                        );
                      })}
                    </div>
                    {picked !== undefined && (
                      <div className={`killcam-box ${picked === cq.answerIndex ? 'hit' : 'miss'}`} style={{ marginTop: 8, fontSize: 12.5 }}>
                        {picked !== cq.answerIndex && (
                          <div style={{ fontWeight: 700, color: '#fde68a', marginBottom: 4 }}>
                            弹道偏差 · 战术校准 · 正确答案：{cq.options[cq.answerIndex]}
                          </div>
                        )}
                        <div>{cq.explanation}</div>
                        {picked !== cq.answerIndex && dialogueReviewUnlocked && !showDialogueScript && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            style={{ marginTop: 6, padding: '3px 9px', fontSize: 11.5 }}
                            onClick={() => setShowDialogueScript(true)}
                          >
                            展开原声稿核对
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Step 2: Tower Radio Reply (Typed OR Mic Voice Reply!) */}
            <div style={{ fontWeight: 700, fontSize: 14.5, marginBottom: 8, color: 'var(--accent-amber)' }}>
              塔台语音/电报应答（直接手敲英文短语，或点麦克风开口说英文核验！）
            </div>
            <div className="grid-2" style={{ gap: 12 }}>
              {radioMission.answerQuestions.map((aq) => {
                const fb = ansFeedback[aq.id];
                const isListeningMic = micActiveId === aq.id;
                return (
                  <div key={aq.id} className="panel-inset">
                    <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 8 }}>{aq.prompt}</div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input
                        type="text"
                        className="tactical-input"
                        style={{ fontSize: 13.5, padding: '8px 10px' }}
                        placeholder="输入英文答复（或点右侧麦克风开口说）..."
                        value={ansInputs[aq.id] || ''}
                        onChange={(e) => {
                          SFX.keyTap();
                          setAnsInputs((prev) => ({ ...prev, [aq.id]: e.target.value }));
                        }}
                        onKeyDown={(e) =>
                          e.key === 'Enter' &&
                          handleVerifyRadioReply(aq.id, aq.requiredKeywords, aq.prompt, aq.sampleAnswer, aq.scoringTip)
                        }
                        autoComplete="off"
                        autoCorrect="off"
                        spellCheck={false}
                      />
                      <button
                        type="button"
                        className={`btn btn-sm ${isListeningMic ? 'btn-danger' : 'btn-secondary'}`}
                        title="用麦克风说英文自动填入"
                        onClick={() =>
                          startVoiceReply(aq.id, (txt) =>
                            setAnsInputs((prev) => ({ ...prev, [aq.id]: txt }))
                          )
                        }
                      >
                        {isListeningMic ? <MicOff size={15} /> : <Mic size={15} />}
                      </button>
                      <button
                        type="button"
                        className="btn btn-emerald btn-sm"
                        onClick={() =>
                          handleVerifyRadioReply(aq.id, aq.requiredKeywords, aq.prompt, aq.sampleAnswer, aq.scoringTip)
                        }
                      >
                        发送
                      </button>
                    </div>
                    {fb && (
                      <div className={`killcam-box ${fb.ok ? 'hit' : 'miss'}`} style={{ marginTop: 8, fontSize: 12.5 }}>
                        <div>{fb.msg}</div>
                        <div style={{ marginTop: 4, color: 'var(--text-secondary)' }}>
                          参考满分电报：<strong style={{ color: 'var(--accent-emerald)' }}>{aq.sampleAnswer}</strong> · {aq.scoringTip}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Part B: Monologue Broadcast Cipher Table (Listen & 4-Option Choice) */}
          <div className="panel">
            <div className="section-header" style={{ marginBottom: 10 }}>
              <div>
                <span className="tag tag-amber">频段二 · 广播独白 4 位暗号表（作答限听 2 遍 · 复盘无限精听）</span>
                <h3 style={{ fontSize: 17, marginTop: 6 }}>
                  {radioMission.monologueTitle.replace('每空仅填1词', '每空4选1').replace('填1词', '4选1')}
                </h3>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={!monoReviewUnlocked && monoPlaysLeft === 0}
                  onClick={() => {
                    if (!monoReviewUnlocked && monoPlaysLeft <= 0) return;
                    if (!monoReviewUnlocked) setMonoPlays((p) => p + 1);
                    setRadioPlaying('monologue');
                    speakDialogue(radioMission.monologueTurns, {
                      rate: monoReviewUnlocked ? radioRate : 1.0,
                      onFinish: () => setRadioPlaying(null),
                    });
                  }}
                >
                  <Volume2 size={14} />{' '}
                  {radioPlaying === 'monologue'
                    ? '独白播报中...'
                    : monoReviewUnlocked
                      ? '复盘无限精听广播'
                      : monoPlaysLeft > 0
                        ? `播放广播独白（剩余 ${monoPlaysLeft}/2 遍）`
                        : '已听完 2 遍（作答后无限回听）'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={!monoReviewUnlocked && !showMonoScript}
                  onClick={() => setShowMonoScript((v) => !v)}
                >
                  {monoReviewUnlocked
                    ? showMonoScript
                      ? '隐藏广播稿'
                      : '核对原声稿'
                    : '作答后开放原文'}
                </button>
              </div>
            </div>

            {showMonoScript && (
              <div className="panel-inset" style={{ marginBottom: 12, fontSize: 13.5, lineHeight: 1.7 }}>
                {radioMission.monologueTurns.map((t, i) => (
                  <div key={i}>{t.text}</div>
                ))}
              </div>
            )}

            <div className="grid-2" style={{ gap: 10, marginBottom: 12 }}>
              {radioMission.noteBlanks.map((b, idx) => {
                const st = noteResults[b.id];
                const choice = noteChoiceMap[b.id];
                const pickedVal = noteInputs[b.id] || '';
                return (
                  <div
                    key={b.id}
                    className="panel-inset"
                    style={{
                      borderColor:
                        st === 'ok' ? 'var(--accent-emerald)' : st === 'err' ? 'var(--accent-crimson)' : undefined,
                    }}
                  >
                    <div style={{ fontSize: 12, color: 'var(--accent-amber)', fontWeight: 700 }}>
                      槽位 #{idx + 1} · {b.labelZh} ({b.fieldEn})
                    </div>
                    <div style={{ fontSize: 14, margin: '6px 0 8px' }}>
                      {b.prefix}
                      <strong
                        style={{
                          color:
                            st === 'ok'
                              ? 'var(--accent-emerald)'
                              : st === 'err'
                                ? 'var(--accent-crimson)'
                                : pickedVal
                                  ? 'var(--accent-amber)'
                                  : 'var(--accent-cyan)',
                        }}
                      >
                        {' '}
                        [ {pickedVal || '_____'} ]{' '}
                      </strong>
                      {b.suffix}
                    </div>
                    <div className="chip-choice-grid">
                      {choice.options.map((opt, optIdx) => {
                        const isSelected = pickedVal === opt;
                        const isRight = optIdx === choice.answerIndex;
                        let cls = 'v13-option-btn option-btn';
                        if (st) {
                          if (isRight) cls += ' correct';
                          else if (isSelected) cls += ' wrong';
                        } else if (isSelected) {
                          cls += ' selected';
                        }
                        return (
                          <button
                            key={`${b.id}-${opt}-${optIdx}`}
                            type="button"
                            className={cls}
                            style={{
                              padding: '7px 10px',
                              fontSize: 13.5,
                              ...(!st && isSelected
                                ? {
                                    borderColor: 'var(--accent-amber)',
                                    background: 'rgba(229, 169, 60, 0.16)',
                                    color: '#fff6e0',
                                  }
                                : {}),
                            }}
                            onClick={() => {
                              SFX.click();
                              setNoteInputs((prev) => ({ ...prev, [b.id]: opt }));
                              if (st) {
                                setNoteResults((prev) => {
                                  const next = { ...prev };
                                  delete next[b.id];
                                  return next;
                                });
                              }
                            }}
                          >
                            <span className="opt-keycap option-key">{String.fromCharCode(65 + optIdx)}</span>
                            <span>{opt}</span>
                          </button>
                        );
                      })}
                    </div>
                    {st === 'ok' && (
                      <div style={{ fontSize: 12, color: 'var(--accent-emerald)', marginTop: 6 }}>
                        <CheckCircle2 size={12} style={{ display: 'inline', marginRight: 4 }} />
                        暗号锁定：{b.displayAnswer}
                      </div>
                    )}
                    {st === 'err' && (
                      <div className="killcam-box miss" style={{ marginTop: 8, padding: '8px 10px', fontSize: 12.5 }}>
                        <div style={{ fontWeight: 700, color: '#fde68a' }}>
                          密钥偏差 · 音节校准 · 正确词：{b.displayAnswer}
                        </div>
                        <div style={{ marginTop: 3, color: 'var(--text-secondary)' }}>
                          {b.tip}（点选正确选项即可完成校准）
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <button type="button" className="btn btn-emerald" onClick={handleVerifyRadioNotes}>
              核验 4 位声纹密码（全中 +1,800 星盾币）
            </button>
          </div>
        </div>
      )}

      {/* ==================== MODE 2: SQUAD SUPPLY DISPATCH (Info Match 6-pt) ==================== */}
      {mode === 'dispatch' && (
        <div className="panel">
          <div className="section-header" style={{ marginBottom: 12 }}>
            <div>
              <span className="tag tag-emerald">空投物资精准派单 · 3 分钟稳赚 2,250 星盾币</span>
              <h3 style={{ fontSize: 19, marginTop: 6 }}>{matchMission.codename}</h3>
              <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
                {matchMission.briefZh}
              </p>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {INFO_MATCH_MISSIONS.map((m, idx) => (
                <button
                  key={m.id}
                  type="button"
                  className={`btn btn-sm ${matchIdx === idx ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => {
                    SFX.click();
                    setMatchIdx(idx);
                    setMatchPicks({});
                    setMatchSubmitted(false);
                  }}
                >
                  订单 #{idx + 1}
                </button>
              ))}
            </div>
          </div>

          <div className="grid-2" style={{ gap: 16 }}>
            {/* Left: 3 Waiting Squad Agents */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent-amber)' }}>
                左侧：待派单干员需求（圈出核心需求词）
              </div>
              {matchMission.requesters.map((req) => {
                const picked = matchPicks[req.id];
                const isRight = matchSubmitted && picked === req.answerCode;
                const isWrong = matchSubmitted && picked !== req.answerCode;
                return (
                  <div
                    key={req.id}
                    className="panel-inset"
                    style={{
                      borderColor: isRight
                        ? 'var(--accent-emerald)'
                        : isWrong
                          ? 'var(--accent-crimson)'
                          : undefined,
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>{req.name}</div>
                    <p style={{ margin: '0 0 10px', fontSize: 13.5, lineHeight: 1.6 }}>{req.needEn}</p>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>派发方案：</span>
                      {(['A', 'B', 'C', 'D'] as const).map((code) => (
                        <button
                          key={code}
                          type="button"
                          className={`btn btn-sm ${picked === code ? 'btn-primary' : 'btn-secondary'}`}
                          onClick={() => {
                            SFX.click();
                            setMatchPicks((prev) => ({ ...prev, [req.id]: code }));
                          }}
                        >
                          方案 {code}
                        </button>
                      ))}
                    </div>
                    {matchSubmitted && (
                      <div className={`killcam-box ${isRight ? 'hit' : 'miss'}`} style={{ marginTop: 8, fontSize: 12.5 }}>
                        {isRight ? '精准派达！' : `偏航！应派发方案 ${req.answerCode}。`} {req.clueZh}
                      </div>
                    )}
                  </div>
                );
              })}

              <button
                type="button"
                className="btn btn-emerald"
                disabled={Object.keys(matchPicks).length < matchMission.requesters.length}
                onClick={handleVerifyDispatch}
              >
                <Sparkles size={15} /> 发射空投箱 · 核验派单结果！
              </button>
            </div>

            {/* Right: 4 Airdrop Supply Dossiers A/B/C/D */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent-cyan)' }}>
                右侧：A / B / C / D 四份可选战区方案（1 份多余干扰）
              </div>
              {matchMission.options.map((opt) => (
                <div key={opt.code} className="panel-inset">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <span className="tag tag-cyan" style={{ fontFamily: 'var(--font-mono)', fontWeight: 800 }}>
                      {opt.code}
                    </span>
                    <strong style={{ fontSize: 14.5 }}>{opt.title}</strong>
                  </div>
                  <p style={{ margin: '4px 0 6px', fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                    {opt.desc}
                  </p>
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    {opt.highlightTags.map((tag) => (
                      <span key={tag} className="tag" style={{ fontSize: 11 }}>
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODE 3: CORRUPTED CHIP DECODER (Passage Grammar Choice) ==================== */}
      {mode === 'chip' && (
        <div className="panel">
          <div className="section-header" style={{ marginBottom: 12 }}>
            <div>
              <span className="tag tag-amber">战场芯片电码修复 · 4 选 1 密文校准（+2,200 星盾币）</span>
              <h3 style={{ fontSize: 19, marginTop: 6 }}>{chipMission.codename}</h3>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
                {chipMission.title} — 点击文中空格或下方 4 选 1 卡片锁定正确信号词，激活全部芯片节点！
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {PASSAGE_GRAMMAR_MISSIONS.map((m, idx) => (
                <button
                  key={m.id}
                  type="button"
                  className={`btn btn-sm ${chipIdx === idx ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => {
                    SFX.click();
                    setChipIdx(idx);
                    setChipInputs({});
                    setChipStatus({});
                    setActiveChipBlank(1);
                  }}
                >
                  芯片 #{idx + 1}
                </button>
              ))}
            </div>
          </div>

          <div
            id="ops-chip-grammar-notice"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10,
              padding: '10px 13px',
              marginBottom: 14,
              borderRadius: 10,
              background: '#101622',
              border: '1px solid rgba(226, 184, 107, 0.28)',
              borderLeft: '3px solid #E2B86B',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0, flex: '1 1 240px' }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 13,
                  fontWeight: 800,
                  color: '#F4F6FA',
                }}
              >
                <IconBook size={14} color="#E2B86B" />
                <span>20 阶「语法构装」新版工坊已上线</span>
              </div>
              <div style={{ fontSize: 12.2, color: '#9AA6B8', lineHeight: 1.45 }}>
                体验全新 3 秒积木公式、动态词块拼句、两步互动病句手术与个人王牌句型本（本页语篇芯片修复仍可继续练）。
              </div>
            </div>
            <button
              id="btn-ops-chip-goto-grammar"
              type="button"
              className="btn btn-outline-gold btn-sm"
              style={{ minHeight: 34, padding: '5px 11px', fontSize: 12.2, whiteSpace: 'nowrap', flexShrink: 0 }}
              onClick={handleJumpToGrammarWorkshop}
            >
              <span>前往语法构装</span>
              <IconChevronRight size={13} />
            </button>
          </div>

          <div className="passage-box" style={{ fontSize: 15.5, lineHeight: 2.05, marginBottom: 14 }}>
            {chipMission.template.split(/(\{\{\d+\}\})/g).map((part, idx) => {
              const m = part.match(/^\{\{(\d+)\}\}$/);
              if (!m) return <span key={idx}>{part}</span>;
              const num = Number(m[1]);
              const st = chipStatus[num];
              const isActive = activeChipBlank === num;
              const pillCls = [
                'chip-blank-pill',
                isActive ? 'active' : '',
                st === 'ok' ? 'ok' : st === 'err' ? 'err' : chipInputs[num] ? 'filled' : '',
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <button
                  key={idx}
                  type="button"
                  className={pillCls}
                  onClick={() => {
                    SFX.click();
                    setActiveChipBlank(num);
                    chipCardRefs.current[num]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                  }}
                >
                  ({num}) {chipInputs[num] || '____'}
                </button>
              );
            })}
          </div>

          <div className="grid-2" style={{ gap: 10, marginBottom: 14 }}>
            {chipMission.blanks.map((b) => {
              const st = chipStatus[b.index];
              const isActive = activeChipBlank === b.index;
              const choice = chipChoiceMap[b.index];
              const pickedVal = chipInputs[b.index] || '';
              return (
                <div
                  key={b.index}
                  ref={(el) => {
                    chipCardRefs.current[b.index] = el;
                  }}
                  className="panel-inset"
                  style={{
                    borderColor:
                      st === 'ok'
                        ? 'var(--accent-emerald)'
                        : st === 'err'
                          ? 'var(--accent-crimson)'
                          : isActive
                            ? 'var(--accent-amber)'
                            : undefined,
                    boxShadow: isActive && !st ? '0 0 0 1px rgba(229, 169, 60, 0.35)' : undefined,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      marginBottom: 8,
                    }}
                  >
                    <strong style={{ fontSize: 13.5, color: isActive ? 'var(--accent-amber)' : 'var(--text-primary)' }}>
                      空 ({b.index}) {b.baseWord ? `(${b.baseWord})` : '(功能词)'}
                    </strong>
                    {st === 'ok' && (
                      <span style={{ fontSize: 11.5, color: 'var(--accent-emerald)', fontWeight: 700 }}>
                        <CheckCircle2 size={12} style={{ display: 'inline', marginRight: 3 }} />
                        已锁定
                      </span>
                    )}
                    {st === 'err' && (
                      <span style={{ fontSize: 11.5, color: 'var(--accent-crimson)', fontWeight: 700 }}>
                        正确：{b.displayAnswer}
                      </span>
                    )}
                  </div>
                  <div className="chip-choice-grid">
                    {choice.options.map((opt, optIdx) => {
                      const isSelected = pickedVal === opt;
                      const isRight = optIdx === choice.answerIndex;
                      let cls = 'v13-option-btn option-btn';
                      if (st) {
                        if (isRight) cls += ' correct';
                        else if (isSelected) cls += ' wrong';
                      } else if (isSelected) {
                        cls += ' selected';
                      }
                      return (
                        <button
                          key={`${b.index}-${opt}-${optIdx}`}
                          type="button"
                          className={cls}
                          style={{
                            padding: '7px 10px',
                            fontSize: 13.5,
                            ...(!st && isSelected
                              ? {
                                  borderColor: 'var(--accent-amber)',
                                  background: 'rgba(229, 169, 60, 0.16)',
                                  color: '#fff6e0',
                                }
                              : {}),
                          }}
                          onClick={() => {
                            SFX.click();
                            setActiveChipBlank(b.index);
                            setChipInputs((prev) => ({ ...prev, [b.index]: opt }));
                            if (st) {
                              setChipStatus((prev) => {
                                const next = { ...prev };
                                delete next[b.index];
                                return next;
                              });
                            }
                          }}
                        >
                          <span className="opt-keycap option-key">{String.fromCharCode(65 + optIdx)}</span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                  {st === 'err' && (
                    <div
                      style={{
                        marginTop: 7,
                        fontSize: 12,
                        color: '#fecdd3',
                        background: 'rgba(229, 72, 77, 0.14)',
                        border: '1px solid rgba(229, 72, 77, 0.35)',
                        borderRadius: 6,
                        padding: '5px 8px',
                        lineHeight: 1.45,
                      }}
                    >
                      <strong style={{ color: '#fda4af' }}>解析：</strong>
                      {b.formula}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {Object.keys(chipStatus).length > 0 && (
            <div className="grid-2" style={{ gap: 8, marginBottom: 14 }}>
              {chipMission.blanks.map((b) => {
                const st = chipStatus[b.index];
                if (!st) return null;
                return (
                  <div
                    key={b.index}
                    className={`killcam-box ${st === 'ok' ? 'hit' : 'miss'}`}
                    style={{ marginTop: 0, fontSize: 12.5 }}
                  >
                    <strong>
                      空 ({b.index}) {b.baseWord ? `(${b.baseWord})` : '(功能词)'} → {b.displayAnswer}：
                    </strong>
                    {b.formula}
                  </div>
                );
              })}
            </div>
          )}

          <button type="button" className="btn btn-emerald" onClick={handleVerifyChip}>
            <Cpu size={15} /> 通电检测 6 处芯片字节（全绿激活爆星盾币！）
          </button>
        </div>
      )}

      {/* ==================== MODE 4: CLASSIFIED DEBRIEF (Reading Expression 10-pt) ==================== */}
      {mode === 'brief' && (
        <div className="panel">
          <div className="section-header" style={{ marginBottom: 12 }}>
            <div>
              <span className="tag tag-crimson">绝密档案审讯 · 3 条核心情报 + 1 条指挥官决断（10 分全真标准）</span>
              <h3 style={{ fontSize: 19, marginTop: 6 }}>{briefMission.codename}</h3>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
                {briefMission.title}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {READING_EXPR_MISSIONS.map((m, idx) => (
                <button
                  key={m.id}
                  type="button"
                  className={`btn btn-sm ${briefIdx === idx ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => {
                    SFX.click();
                    setBriefIdx(idx);
                    setBriefInputs({});
                    setBriefResults({});
                  }}
                >
                  档案 #{idx + 1}
                </button>
              ))}
            </div>
          </div>

          <div className="passage-box" style={{ fontSize: 15, lineHeight: 1.85, marginBottom: 12 }}>
            {briefMission.paragraphs.map((p, idx) => (
              <p key={idx} style={{ margin: idx === 0 ? '0 0 10px' : '0 0 10px' }}>
                {p}
              </p>
            ))}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--border-subtle)' }}>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>战地生词注：</span>
              {briefMission.glossary.map((g) => (
                <span key={g.word} className="tag" style={{ fontSize: 11.5 }}>
                  {g.word} = {g.zh}
                </span>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 14 }}>
            {briefMission.questions.map((q) => {
              const res = briefResults[q.id];
              return (
                <div
                  key={q.id}
                  className="panel-inset"
                  style={{
                    borderColor: res
                      ? res.passed
                        ? 'var(--accent-emerald)'
                        : 'var(--accent-crimson)'
                      : undefined,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <strong style={{ fontSize: 14 }}>{q.prompt}</strong>
                    <span className={`tag ${q.isOpenEnded ? 'tag-amber' : 'tag-cyan'}`}>
                      {res ? `得分 ${res.earned}/${res.max}` : `${q.points} 分`}
                    </span>
                  </div>
                  {q.isOpenEnded ? (
                    <textarea
                      className="tactical-textarea"
                      rows={3}
                      placeholder="例：Yes, I would. Because breaking big tasks into small missions makes..."
                      value={briefInputs[q.id] || ''}
                      onChange={(e) => {
                        SFX.keyTap();
                        setBriefInputs((prev) => ({ ...prev, [q.id]: e.target.value }));
                      }}
                    />
                  ) : (
                    <input
                      type="text"
                      className="tactical-input"
                      placeholder="从上方绝密档案提炼英文作答..."
                      value={briefInputs[q.id] || ''}
                      onChange={(e) => {
                        SFX.keyTap();
                        setBriefInputs((prev) => ({ ...prev, [q.id]: e.target.value }));
                      }}
                    />
                  )}
                  {res && (
                    <div className={`killcam-box ${res.passed ? 'hit' : 'miss'}`} style={{ marginTop: 8, fontSize: 12.5 }}>
                      <div>{res.feedback}</div>
                      <div style={{ marginTop: 4, color: 'var(--text-secondary)' }}>
                        满分参考：<strong style={{ color: 'var(--accent-emerald)' }}>{q.sampleAnswer}</strong>
                      </div>
                      <div style={{ marginTop: 2, color: 'var(--text-muted)' }}>{q.rubricZh}</div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <button type="button" className="btn btn-primary" onClick={handleVerifyBrief}>
            <FileSearch size={15} /> 提交指挥官审讯报告 · 自动核定 10 分制并领赏金！
          </button>
        </div>
      )}
    </div>
  );
}

