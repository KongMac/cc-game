import { useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2, Flame, ShieldAlert, Swords, Trophy, Volume2 } from 'lucide-react';
import { RANK_LADDER } from '../data/gameCatalog';
import { GRAMMAR_QUESTIONS } from '../data/grammar';
import { VOCAB_LIST } from '../data/vocab';
import type { GrammarQuestion, PlayerState, WrongBounty } from '../types/game';
import { SFX, speakEnglish, stopSpeech } from '../utils/sound';

interface BountyBoardProps {
  state: PlayerState;
  onDefeatBounty: (bountyId: string, rewardCoins: number) => void;
  onFinishPromoExam: (passed: boolean, correctCount: number, total: number) => void;
}

export function BountyBoard({ state, onDefeatBounty, onFinishPromoExam }: BountyBoardProps) {
  const [mode, setMode] = useState<'board' | 'revenge' | 'promo'>('board');
  const activeBounties = useMemo(
    () => state.wrongBounties.filter((b) => !b.defeated),
    [state.wrongBounties]
  );

  const [targetBounty, setTargetBounty] = useState<WrongBounty | null>(null);
  const [revengeInput, setRevengeInput] = useState('');
  const [revengeMsg, setRevengeMsg] = useState('');
  const [revengeWrongOpts, setRevengeWrongOpts] = useState<string[]>([]);
  const [revengeCleared, setRevengeCleared] = useState(false);

  const [promoQs, setPromoQs] = useState<GrammarQuestion[]>([]);
  const [promoIdx, setPromoIdx] = useState(0);
  const [promoHits, setPromoHits] = useState(0);
  const [promoPicked, setPromoPicked] = useState<number | null>(null);
  const [promoDone, setPromoDone] = useState(false);

  const currentRank = RANK_LADDER[state.rankIndex] || RANK_LADDER[0];
  const nextRank = RANK_LADDER[Math.min(RANK_LADDER.length - 1, state.rankIndex + 1)];

  useEffect(() => () => stopSpeech(), []);

  const startRevenge = (b: WrongBounty) => {
    SFX.click();
    stopSpeech();
    setTargetBounty(b);
    setRevengeInput('');
    setRevengeMsg('');
    setRevengeWrongOpts([]);
    setRevengeCleared(false);
    setMode('revenge');
  };

  const checkRevengeOption = (opt: string) => {
    if (!targetBounty || revengeCleared) return;
    if (opt.trim().toLowerCase() === targetBounty.correctAnswer.trim().toLowerCase()) {
      SFX.extractSuccess();
      onDefeatBounty(targetBounty.id, targetBounty.rewardCoins);
      setRevengeCleared(true);
      setRevengeMsg(`目标已击溃！赏金 +${targetBounty.rewardCoins.toLocaleString()} 星盾币已打入账户！`);
      if (/[a-zA-Z]{2,}/.test(targetBounty.correctAnswer) && !/[\u4e00-\u9fff]/.test(targetBounty.correctAnswer)) {
        speakEnglish(targetBounty.correctAnswer, state.speechRate);
      }
    } else {
      SFX.damage();
      setRevengeWrongOpts((prev) => (prev.includes(opt) ? prev : [...prev, opt]));
      setRevengeMsg(`弹道偏差 · 战术校准：先读下方战术口诀再重新锁定：${targetBounty.ruleOrTip}`);
    }
  };

  const startPromoExam = () => {
    SFX.click();
    stopSpeech();
    const gPool = [...GRAMMAR_QUESTIONS].sort(() => Math.random() - 0.5).slice(0, 5);
    const vPool: GrammarQuestion[] = [...VOCAB_LIST]
      .sort(() => Math.random() - 0.5)
      .slice(0, 3)
      .map((w) => {
        const distractors = VOCAB_LIST.filter((x) => x.id !== w.id)
          .sort(() => Math.random() - 0.5)
          .slice(0, 3)
          .map((x) => x.word);
        const options = [w.word, ...distractors].sort(() => Math.random() - 0.5);
        return {
          id: `pv-${w.id}`,
          sector: w.sector,
          tag: `高频信号补全 · ${w.sector}`,
          prompt: `根据情报释义锁定缺失信号词（${w.zh}）：\n${w.exampleBlank}`,
          options,
          answerIndex: options.indexOf(w.word),
          formula: w.tip,
          explanation: `完整情报：${w.example} (${w.exampleZh})`,
        };
      });

    setPromoQs([...gPool, ...vPool].sort(() => Math.random() - 0.5));
    setPromoIdx(0);
    setPromoHits(0);
    setPromoPicked(null);
    setPromoDone(false);
    setMode('promo');
  };

  const pickPromoOption = (idx: number) => {
    if (promoPicked !== null) return;
    const q = promoQs[promoIdx];
    const correct = idx === q.answerIndex;
    setPromoPicked(idx);
    if (correct) {
      SFX.hit(promoHits + 1);
      setPromoHits((h) => h + 1);
    } else {
      SFX.damage();
      if (q.id.startsWith('pv-') && q.options[q.answerIndex]) {
        speakEnglish(q.options[q.answerIndex], Math.min(0.75, state.speechRate));
      }
    }
  };

  const nextPromoQ = () => {
    stopSpeech();
    if (promoIdx + 1 < promoQs.length) {
      setPromoIdx(promoIdx + 1);
      setPromoPicked(null);
    } else {
      const passed = promoHits >= 6;
      if (passed) SFX.extractSuccess();
      setPromoDone(true);
      onFinishPromoExam(passed, promoHits, promoQs.length);
    }
  };

  // Desktop Space / Enter shortcut to continue after reviewing feedback (never hijacks text inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code !== 'Space' && e.code !== 'Enter') return;
      if (mode === 'promo' && !promoDone && promoPicked !== null) {
        e.preventDefault();
        nextPromoQ();
      } else if (mode === 'revenge' && revengeCleared) {
        e.preventDefault();
        stopSpeech();
        setMode('board');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (mode === 'revenge' && targetBounty) {
    const isCleared = revengeCleared;
    const canSpeakAnswer =
      isCleared &&
      /[a-zA-Z]{2,}/.test(targetBounty.correctAnswer) &&
      !/[\u4e00-\u9fff]/.test(targetBounty.correctAnswer);
    return (
      <div className="panel" style={{ maxWidth: 740, margin: '0 auto' }}>
        <div className="section-header">
          <span className="tag tag-crimson">暗影悬赏追缉行动 · 赏金 +{targetBounty.rewardCoins.toLocaleString()} 币</span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              stopSpeech();
              setMode('board');
            }}
          >
            返回追缉榜
          </button>
        </div>

        <div className="panel-inset" style={{ fontSize: 16.5, fontWeight: 700, whiteSpace: 'pre-line', marginBottom: 14 }}>
          {targetBounty.prompt}
        </div>

        <div className="formula-pill" style={{ marginBottom: 14 }}>
          战术提示：{targetBounty.ruleOrTip}
        </div>

        {targetBounty.options && targetBounty.options.length > 0 ? (
          <div className="option-grid">
            {targetBounty.options.map((opt, i) => {
              const isCorrectOpt =
                opt.trim().toLowerCase() === targetBounty.correctAnswer.trim().toLowerCase();
              const isWrongPicked = revengeWrongOpts.includes(opt);
              let cls = 'v13-option-btn option-btn';
              if (isCleared && isCorrectOpt) cls += ' correct';
              else if (isWrongPicked) cls += ' wrong';
              return (
                <button
                  key={opt}
                  type="button"
                  className={cls}
                  disabled={isCleared || isWrongPicked}
                  onClick={() => checkRevengeOption(opt)}
                >
                  <span className="opt-keycap option-key">{String.fromCharCode(65 + i)}</span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div style={{ display: 'flex', gap: 10 }}>
            <input
              type="text"
              className="tactical-input"
              placeholder="输入正确密钥完成追缉..."
              value={revengeInput}
              disabled={isCleared}
              onChange={(e) => setRevengeInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && checkRevengeOption(revengeInput)}
            />
            <button
              type="button"
              className="btn btn-primary"
              disabled={isCleared || !revengeInput.trim()}
              onClick={() => checkRevengeOption(revengeInput)}
            >
              锁定击溃
            </button>
          </div>
        )}

        {revengeMsg && (
          <div className={`killcam-box ${isCleared ? '' : 'miss'}`}>
            <div style={{ fontWeight: 700 }}>{revengeMsg}</div>
            {isCleared && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 10 }}>
                {canSpeakAnswer && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => speakEnglish(targetBounty.correctAnswer, Math.min(0.75, state.speechRate))}
                  >
                    <Volume2 size={14} /> 0.75× 慢速重听
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    stopSpeech();
                    setMode('board');
                  }}
                >
                  校准完成 · 锁定下一目标 →
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  if (mode === 'promo') {
    const q = promoQs[promoIdx];
    const isPromoWrong = q && promoPicked !== null && promoPicked !== q.answerIndex;
    const isVocabPromo = Boolean(q && q.id.startsWith('pv-'));
    return (
      <div className="panel" style={{ maxWidth: 780, margin: '0 auto' }}>
        {!promoDone && q ? (
          <>
            <div className="section-header">
              <div>
                <span className="tag tag-amber">荣耀排位晋级战 · 8 回合决胜（胜 6 回合连升 2 星 + 星钛合金）</span>
                <h2 style={{ fontSize: 20, marginTop: 6 }}>
                  Round {promoIdx + 1} / {promoQs.length} · {q.tag}
                </h2>
              </div>
              <span className="tag tag-emerald">当前击杀：{promoHits}</span>
            </div>

            <div className="panel-inset" style={{ fontSize: 16, fontWeight: 600, whiteSpace: 'pre-line' }}>
              {q.prompt}
            </div>

            <div className="option-grid">
              {q.options.map((opt, idx) => {
                let cls = 'v13-option-btn option-btn';
                if (promoPicked !== null) {
                  if (idx === q.answerIndex) cls += ' correct';
                  else if (idx === promoPicked) cls += ' wrong';
                }
                return (
                  <button
                    key={opt}
                    type="button"
                    className={cls}
                    disabled={promoPicked !== null}
                    onClick={() => pickPromoOption(idx)}
                  >
                    <span className="opt-keycap option-key">{String.fromCharCode(65 + idx)}</span>
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>

            {promoPicked !== null && (
              <div className={`killcam-box ${isPromoWrong ? 'miss' : ''}`}>
                <div style={{ fontWeight: 700, color: isPromoWrong ? '#fde68a' : 'var(--accent-emerald)' }}>
                  {isPromoWrong
                    ? `弹道偏差 · 战术校准 · 正确答案：${q.options[q.answerIndex]}`
                    : `命中目标！正确答案：${q.options[q.answerIndex]}`}
                </div>
                <div className="formula-pill">{q.formula}</div>
                <div style={{ fontSize: 13.5, marginTop: 6, color: 'var(--text-secondary)' }}>{q.explanation}</div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 10 }}>
                  {isVocabPromo && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() =>
                        speakEnglish(
                          q.options[q.answerIndex],
                          isPromoWrong ? Math.min(0.75, state.speechRate) : state.speechRate
                        )
                      }
                    >
                      <Volume2 size={14} /> {isPromoWrong ? '0.75× 慢速重听' : '重听发音'}
                    </button>
                  )}
                  <button type="button" className="btn btn-primary btn-sm" onClick={nextPromoQ}>
                    {isPromoWrong
                      ? promoIdx + 1 < promoQs.length
                        ? '校准完成 · 锁定下一目标 →'
                        : '校准完成 · 查看排位结算'
                      : promoIdx + 1 < promoQs.length
                        ? '下一回合 →'
                        : '查看排位结算'}
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div style={{ textAlign: 'center', padding: '18px 8px' }}>
            <Trophy size={48} color={promoHits >= 6 ? '#E2B86B' : '#9AA6B8'} />
            <h2 style={{ fontSize: 28, marginTop: 10 }}>
              {promoHits >= 6 ? 'MVP 晋级成功！排位 +2 星，星钛合金 ×1 + 5,000 币！' : '惜败一局！调整状态再来一把！'}
            </h2>
            <p style={{ color: 'var(--text-secondary)' }}>
              本局排位战命中 <strong>{promoHits} / {promoQs.length}</strong> 回合（胜利线 6 回合）
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 14 }}>
              <button type="button" className="btn btn-primary" onClick={startPromoExam}>
                再来一局排位
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setMode('board')}>
                返回大厅
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="panel">
        <div className="section-header">
          <div>
            <span className="tag tag-amber">HONOR RANK ARENA · 荣耀排位晋级战</span>
            <h1 style={{ fontSize: 24, marginTop: 6, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Trophy size={22} color={currentRank.color} /> 当前段位：{currentRank.name} ({state.rankStars}/
              {currentRank.starsRequired} 星)
            </h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, margin: '4px 0 0' }}>
              距离晋级 <strong style={{ color: nextRank.color }}>{nextRank.name}</strong> 还差{' '}
              {Math.max(1, currentRank.starsRequired - state.rankStars)} 颗星！赢下 8 回合极限排位赛立送 2 星 + 稀有星钛合金！
            </p>
          </div>
          <button id="btn-start-promo-exam" type="button" className="btn btn-primary btn-lg" onClick={startPromoExam}>
            <Swords size={18} /> 开启 8 回合排位晋级战
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4, marginTop: 10 }}>
          {RANK_LADDER.map((tier, idx) => {
            const reached = idx <= state.rankIndex;
            const current = idx === state.rankIndex;
            return (
              <div
                key={tier.enName}
                className="panel-inset"
                style={{
                  minWidth: 125,
                  textAlign: 'center',
                  borderColor: current ? 'var(--v13-gold, #E2B86B)' : 'rgba(255, 255, 255, 0.08)',
                  background: current ? 'rgba(226, 184, 107, 0.09)' : 'rgba(255, 255, 255, 0.025)',
                  opacity: reached ? 1 : 0.45,
                }}
              >
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: current ? '#E2B86B' : '#9AA6B8' }}>{tier.enName}</div>
                <div style={{ fontWeight: 700, fontSize: 14, color: current ? '#F4F6FA' : '#CBD4E1' }}>{tier.name}</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  {current ? `${state.rankStars} 星冲分中` : reached ? '已登顶' : '待解锁'}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="panel">
        <div className="section-header">
          <div>
            <h2 style={{ fontSize: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldAlert size={20} color="var(--accent-crimson)" /> 暗影悬赏追缉令 ({activeBounties.length})
            </h2>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: '4px 0 0' }}>
              之前在行动中逃脱的棘手目标都在这里——单挑拿下即可夺回双倍星盾币！
            </p>
          </div>
          <span className="tag tag-emerald">
            <Award size={13} /> 累计已追缉击溃：{state.wrongBounties.filter((b) => b.defeated).length} 个
          </span>
        </div>

        {activeBounties.length === 0 ? (
          <div className="panel-inset" style={{ textAlign: 'center', padding: '32px 16px' }}>
            <CheckCircle2 size={36} color="var(--accent-emerald)" />
            <div style={{ fontWeight: 700, fontSize: 16, marginTop: 8 }}>当前暗影悬赏已全部清空！</div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
              去「撤离行动」挑战更高难度的橙区/红区地图，或者直接打一把排位冲刺下一段位！
            </div>
          </div>
        ) : (
          <div className="grid-2">
            {activeBounties.map((b) => (
              <div key={b.id} className="panel-inset" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="tag tag-crimson">
                    {b.sector} · {b.sourceType.toUpperCase()}
                  </span>
                  <span className="tag tag-amber">
                    <Flame size={12} /> 赏金 +{b.rewardCoins.toLocaleString()} 币
                  </span>
                </div>
                <div style={{ fontSize: 14, fontWeight: 600, whiteSpace: 'pre-line' }}>{b.prompt}</div>
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>上次失手记录：{b.userAnswer}</div>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  style={{ marginTop: 'auto' }}
                  onClick={() => startRevenge(b)}
                >
                  锁定目标 · 夺回赏金
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
