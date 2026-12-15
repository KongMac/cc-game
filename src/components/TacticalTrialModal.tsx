import { useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Eye,
  Headphones,
  Keyboard,
  Radio,
  ShieldCheck,
  Sparkles,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import type { UnifiedTacticalTask } from '../data/campaignSystem';
import type { SectorId, SkillDimension, WrongBounty } from '../types/game';
import { SFX, speakDialogue, speakEnglish, stopSpeech } from '../utils/sound';
import { splitSyllables } from '../utils/syllables';

interface TacticalTrialModalProps {
  mode: 'review' | 'claim' | 'rematch';
  title: string;
  subtitle: string;
  accentColor: string;
  sector: SectorId;
  tasks: UnifiedTacticalTask[];
  passMinCorrect: number;
  speechRate: number;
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

export function TacticalTrialModal({
  mode,
  title,
  subtitle,
  accentColor,
  sector,
  tasks,
  passMinCorrect,
  speechRate,
  onRecordAnswer,
  onPass,
  onClose,
}: TacticalTrialModalProps) {
  const [idx, setIdx] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [feedback, setFeedback] = useState<null | { ok: boolean; chosenIdx?: number; msg: string }>(null);
  const [spellInput, setSpellInput] = useState('');
  const [hintLevel, setHintLevel] = useState(0);
  const [tiles, setTiles] = useState<{ id: string; ch: string; used: boolean }[]>(() =>
    tasks[0]?.kind === 'spell' && tasks[0].spellTarget ? makeTiles(tasks[0].spellTarget) : []
  );
  const [showTilePad, setShowTilePad] = useState(true);
  const [finished, setFinished] = useState<null | { passed: boolean; hits: number }>(null);

  const task = tasks[idx];

  const resetForTaskIndex = (nextIdx: number) => {
    const nextTask = tasks[nextIdx];
    setFeedback(null);
    setSpellInput('');
    setHintLevel(0);
    if (nextTask?.kind === 'spell' && nextTask.spellTarget) {
      setTiles(makeTiles(nextTask.spellTarget));
      setShowTilePad(true);
    } else {
      setTiles([]);
    }
    setIdx(nextIdx);
  };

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

  if (!task) return null;

  const advance = (wasOk: boolean) => {
    const nextHits = correctCount + (wasOk ? 1 : 0);
    setCorrectCount(nextHits);

    window.setTimeout(() => {
      stopSpeech();
      if (idx + 1 >= tasks.length) {
        const passed = nextHits >= passMinCorrect;
        setFinished({ passed, hits: nextHits });
        if (passed) SFX.extractSuccess();
        else SFX.damage();
      } else {
        resetForTaskIndex(idx + 1);
      }
    }, wasOk ? 780 : 1350);
  };

  const handleOption = (optIdx: number) => {
    if (feedback || finished) return;
    const ok = optIdx === task.answerIndex;
    if (ok) {
      SFX.hit(3);
      if (task.kind === 'vocab_silent' && task.audioText) {
        speakEnglish(task.audioText, speechRate);
      }
      setFeedback({ ok: true, chosenIdx: optIdx, msg: `校验通过！${task.explanation}` });
    } else {
      SFX.ricochet();
      if (task.audioText) speakEnglish(task.audioText, speechRate);
      setFeedback({ ok: false, chosenIdx: optIdx, msg: `解析：${task.explanation}` });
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
            correctAnswer: task.options?.[task.answerIndex ?? 0] || '',
            userAnswer: task.options?.[optIdx] || '',
            ruleOrTip: task.explanation,
            options: task.options,
            rewardCoins: 1800,
          },
    });
    advance(ok);
  };

  const handleSpellSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (feedback || finished || !task.spellTarget) return;
    const clean = spellInput.trim().toLowerCase();
    if (!clean) return;
    const accepted = task.acceptedAnswers?.map((x) => x.toLowerCase()) || [task.spellTarget.toLowerCase()];
    const ok = accepted.includes(clean);
    if (ok) {
      SFX.hit(4);
      if (task.audioText) speakEnglish(task.audioText, speechRate);
      setFeedback({ ok: true, msg: `密钥拼写精准！${task.explanation}` });
    } else {
      SFX.ricochet();
      if (task.audioText) speakEnglish(task.audioText, speechRate);
      setFeedback({ ok: false, msg: `正确密钥：${task.spellTarget}（${task.explanation}）` });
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
          },
    });
    advance(ok);
  };

  return (
    <div className="roam3d-quiz-backdrop" onClick={onClose}>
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
                  ? '战前复盘 · 复习前一关'
                  : mode === 'rematch'
                    ? '再战考核 · 必须答完 3 题'
                    : '高阶装备考核'}
              </span>
              <strong style={{ fontSize: 15.5, color: '#f8fafc' }}>{title}</strong>
            </div>
            <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 2 }}>{subtitle}</div>
          </div>
          <button
            type="button"
            className="hud-icon-btn"
            onClick={() => {
              stopSpeech();
              onClose();
            }}
            aria-label="关闭考核弹窗"
          >
            <X size={15} />
          </button>
        </div>

        {/* Progress Bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12, color: '#cbd5e1' }}>
          <span>
            进度：{Math.min(idx + 1, tasks.length)} / {tasks.length}（需通过 ≥ {passMinCorrect} 项）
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
                    ? `战前复盘通过（${finished.hits}/${tasks.length}）· 满血满甲出击！`
                    : mode === 'rematch'
                      ? `再战 3 题考核全通（${finished.hits}/${tasks.length}）· 弹药满仓重返战场！`
                      : `考核认证通过（${finished.hits}/${tasks.length}）· 装备/皮肤已解锁！`}
                </strong>
                <button
                  id="btn-trial-confirm-pass"
                  type="button"
                  className="btn btn-primary"
                  onClick={() => onPass(finished.hits, tasks.length)}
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
                  差一点点（通过 {finished.hits}/{tasks.length}，需要 ≥ {passMinCorrect}）
                </strong>
                <div style={{ fontSize: 12.5, color: '#cbd5e1' }}>
                  {mode === 'rematch'
                    ? '再战前必须全通这 3 道题才能继续出击！错题已自动入黑名单，再来一次立刻过！'
                    : '越顶级的装备考验越严格！错题已收入「错题&战绩」黑名单，复盘一下再挑战一次！'}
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
                    重新考核
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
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

            {task.kind !== 'spell' ? (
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
                    <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 5, alignItems: 'center' }}>
                      {task.subPrompt && <span className="tag tag-amber">{task.subPrompt}</span>}
                      <strong style={{ fontSize: task.kind === 'vocab_silent' ? 20 : 16, color: '#f8fafc', whiteSpace: 'pre-line' }}>
                        {task.prompt}
                      </strong>
                    </div>
                  )}
                </div>

                {feedback && (
                  <div className={`range3d-killfeed ${feedback.ok ? 'ok' : 'miss'}`} style={{ width: '100%', justifyContent: 'center', textAlign: 'center' }}>
                    {feedback.ok && <CheckCircle2 size={15} />}
                    <span>{feedback.msg}</span>
                  </div>
                )}

                <div className="roam3d-quiz-grid">
                  {(task.options || []).map((optText, i) => {
                    const isRight = feedback && i === task.answerIndex;
                    const isWrong = feedback && !feedback.ok && feedback.chosenIdx === i;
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
                  {task.audioText && (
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
                    onClick={() => setHintLevel((v) => Math.min(2, v + 1))}
                  >
                    <Eye size={13} /> {hintLevel === 0 ? '首尾提示' : '音节提示'}
                  </button>
                </div>

                {hintLevel > 0 && task.spellTarget && (
                  <div style={{ fontSize: 12.5, fontFamily: 'var(--font-mono)', color: 'var(--accent-amber)', textAlign: 'center' }}>
                    {hintLevel === 1
                      ? `首尾：${task.spellTarget[0]} ${'_ '.repeat(Math.max(1, task.spellTarget.length - 2))}${task.spellTarget.slice(-1)} (${task.spellTarget.length}位)`
                      : `音节：${splitSyllables(task.spellTarget).map((c) => `${c[0]}${'·'.repeat(Math.max(0, c.length - 1))}`).join(' - ')}`}
                  </div>
                )}

                {feedback && (
                  <div className={`range3d-killfeed ${feedback.ok ? 'ok' : 'miss'}`} style={{ width: '100%', justifyContent: 'center' }}>
                    {feedback.ok && <CheckCircle2 size={15} />} {feedback.msg}
                  </div>
                )}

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
                        disabled={t.used}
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
