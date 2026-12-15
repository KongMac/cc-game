import { useState } from 'react';
import { ArrowRight, Calculator, CheckCircle2, Coins, Sparkles } from 'lucide-react';
import { MATH_PREVIEW_QUESTIONS } from '../data/mathPreview';
import { SFX } from '../utils/sound';

interface MathPreviewProps {
  onEarnMathReward: (coins: number, correct: boolean) => void;
}

export function MathPreview({ onEarnMathReward }: MathPreviewProps) {
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const q = MATH_PREVIEW_QUESTIONS[idx];

  const handlePick = (optIdx: number) => {
    if (picked !== null) return;
    const correct = optIdx === q.answerIndex;
    setPicked(optIdx);
    if (correct) {
      SFX.hit(score + 1);
      setScore((s) => s + 1);
      onEarnMathReward(600, true);
    } else {
      SFX.damage();
      onEarnMathReward(0, false);
    }
  };

  const nextQ = () => {
    SFX.click();
    if (idx + 1 < MATH_PREVIEW_QUESTIONS.length) {
      setIdx(idx + 1);
      setPicked(null);
    } else {
      SFX.extractSuccess();
      setFinished(true);
    }
  };

  const restart = () => {
    setIdx(0);
    setPicked(null);
    setScore(0);
    setFinished(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="panel">
        <div className="section-header">
          <div>
            <span className="tag tag-cyan">BALLISTIC CALIBRATION · 火炮弹道与坐标解算</span>
            <h1 style={{ fontSize: 24, marginTop: 6, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Calculator size={22} color="var(--accent-cyan)" /> 弹道解算室 · 精准解算直领哈夫币
            </h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, margin: '4px 0 0' }}>
              帮基地火炮解算三角定位、镜像坐标与能量方程——每校准 1 发坐标直接发放 +600 哈夫币，通用方块基地与军械锻造！
            </p>
          </div>
          <span className="tag tag-amber">
            <Coins size={13} /> 已校准 {score}/{MATH_PREVIEW_QUESTIONS.length}
          </span>
        </div>
      </div>

      {!finished ? (
        <div className="panel" style={{ maxWidth: 820, margin: '0 auto', width: '100%' }}>
          <div className="section-header">
            <span className="tag tag-emerald">{q.chapter}</span>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 13, color: 'var(--text-muted)' }}>
              坐标任务 {idx + 1} / {MATH_PREVIEW_QUESTIONS.length}
            </span>
          </div>

          <div className="panel-inset" style={{ fontSize: 17, fontWeight: 700, padding: '20px 18px' }}>
            {q.prompt}
          </div>

          <div className="option-grid">
            {q.options.map((opt, i) => {
              let cls = 'option-btn';
              if (picked !== null) {
                if (i === q.answerIndex) cls += ' correct';
                else if (i === picked) cls += ' wrong';
              }
              return (
                <button
                  key={opt}
                  type="button"
                  className={cls}
                  disabled={picked !== null}
                  onClick={() => handlePick(i)}
                >
                  <span className="option-key">{String.fromCharCode(65 + i)}</span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>

          {picked !== null && (
            <div className={`killcam-box ${picked === q.answerIndex ? '' : 'miss'}`}>
              <div style={{ fontWeight: 700 }}>
                {picked === q.answerIndex ? '弹道精准命中！+600 哈夫币已入库' : '弹道偏移 · 战术计算机已标出公式'}
              </div>
              <div className="formula-pill">解算公式：{q.formula}</div>
              <div style={{ fontSize: 13.5, marginTop: 6, color: 'var(--text-secondary)' }}>{q.explanation}</div>
              <div style={{ marginTop: 12 }}>
                <button type="button" className="btn btn-primary btn-sm" onClick={nextQ}>
                  <span>{idx + 1 < MATH_PREVIEW_QUESTIONS.length ? '解算下一坐标' : '查看弹道结算'}</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="panel" style={{ maxWidth: 680, margin: '0 auto', textAlign: 'center', padding: 28 }}>
          <CheckCircle2 size={46} color="var(--accent-emerald)" />
          <h2 style={{ fontSize: 26, marginTop: 10 }}>火炮弹道校准完毕！</h2>
          <p style={{ color: 'var(--text-secondary)' }}>
            精准命中 <strong>{score} / {MATH_PREVIEW_QUESTIONS.length}</strong> 发坐标，净赚{' '}
            <strong style={{ color: 'var(--accent-amber)' }}>+{(score * 600).toLocaleString()}</strong> 哈夫币！
          </p>
          <div className="panel-inset" style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 16 }}>
            <Sparkles size={14} style={{ verticalAlign: 'middle', marginRight: 5 }} />
            后续赛季将持续开放更多弹道战役地图与双语战备挑战！
          </div>
          <button type="button" className="btn btn-primary" onClick={restart}>
            再刷一轮弹道赏金
          </button>
        </div>
      )}
    </div>
  );
}
