import { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Flame, Headphones, Keyboard, Search, Sparkles, Volume2 } from 'lucide-react';
import { SECTORS } from '../data/sectors';
import { VOCAB_LIST } from '../data/vocab';
import type { PlayerState, SectorId, SkillDimension, VocabWord, WrongBounty } from '../types/game';
import { SFX, speakEnglish } from '../utils/sound';
import { pickSmartVocab } from '../utils/storage';

interface VocabArmoryProps {
  state: PlayerState;
  onRecordAnswer: (payload: {
    dimension: SkillDimension;
    correct: boolean;
    vocabId?: string;
    vocabMode?: 'recognition' | 'spelling';
    wrongBounty?: Omit<WrongBounty, 'id' | 'createdAt' | 'defeated'>;
    coinsBonus?: number;
  }) => void;
}

export function VocabArmory({ state, onRecordAnswer }: VocabArmoryProps) {
  const [sectorFilter, setSectorFilter] = useState<SectorId | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unspelled' | 'weak'>('all');
  const [query, setQuery] = useState('');

  const [drillMode, setDrillMode] = useState<'browse' | 'spelling' | 'listening'>('browse');
  const [drillQueue, setDrillQueue] = useState<VocabWord[]>([]);
  const [drillIdx, setDrillIdx] = useState(0);
  const [drillInput, setDrillInput] = useState('');
  const [drillResult, setDrillResult] = useState<{ correct: boolean; answer: string } | null>(null);
  const [drillOptions, setDrillOptions] = useState<VocabWord[]>([]);
  const [drillScore, setDrillScore] = useState(0);

  const filteredWords = useMemo(() => {
    return VOCAB_LIST.filter((w) => {
      if (sectorFilter !== 'ALL' && w.sector !== sectorFilter) return false;
      const rec = state.vocabMastery[w.id];
      if (statusFilter === 'unspelled' && rec && rec.spellingHits > 0) return false;
      if (statusFilter === 'weak' && (!rec || rec.spellingMisses + rec.recognitionMisses === 0)) {
        return false;
      }
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        if (!w.word.toLowerCase().includes(q) && !w.zh.includes(q)) return false;
      }
      return true;
    });
  }, [sectorFilter, statusFilter, query, state.vocabMastery]);

  const totalSpelled = Object.values(state.vocabMastery).filter((m) => m.spellingHits > 0).length;
  const totalRecognized = Object.values(state.vocabMastery).filter(
    (m) => m.recognitionHits > 0 || m.spellingHits > 0
  ).length;

  const startBlitz = (mode: 'spelling' | 'listening') => {
    SFX.click();
    const list = pickSmartVocab(state, sectorFilter, 8);
    if (list.length === 0) return;
    setDrillQueue(list);
    setDrillIdx(0);
    setDrillInput('');
    setDrillResult(null);
    setDrillScore(0);
    setDrillMode(mode);

    if (mode === 'listening') {
      const others = VOCAB_LIST.filter((w) => w.id !== list[0].id)
        .sort(() => Math.random() - 0.5)
        .slice(0, 3);
      setDrillOptions([list[0], ...others].sort(() => Math.random() - 0.5));
    }
    speakEnglish(list[0].word, state.speechRate);
  };

  const currentDrill = drillQueue[drillIdx];

  const submitSpelling = () => {
    if (!currentDrill || drillResult || !drillInput.trim()) return;
    const correct = drillInput.trim().toLowerCase() === currentDrill.word.toLowerCase();
    setDrillResult({ correct, answer: currentDrill.word });
    if (correct) {
      SFX.hit(drillScore + 1);
      setDrillScore((s) => s + 1);
    } else {
      SFX.damage();
    }
    onRecordAnswer({
      dimension: 'vocab',
      correct,
      vocabId: currentDrill.id,
      vocabMode: 'spelling',
      coinsBonus: correct ? 450 : 0,
      wrongBounty: correct
        ? undefined
        : {
            sourceType: 'vocab',
            sector: currentDrill.sector,
            prompt: `武器箱密钥校准：${currentDrill.zh} (${currentDrill.exampleBlank})`,
            correctAnswer: currentDrill.word,
            userAnswer: drillInput.trim(),
            ruleOrTip: currentDrill.tip,
            rewardCoins: 2000,
          },
    });
  };

  const submitListening = (choice: VocabWord) => {
    if (!currentDrill || drillResult) return;
    const correct = choice.id === currentDrill.id;
    setDrillResult({ correct, answer: `${currentDrill.word} (${currentDrill.zh})` });
    if (correct) {
      SFX.hit(drillScore + 1);
      setDrillScore((s) => s + 1);
    } else {
      SFX.damage();
    }
    onRecordAnswer({
      dimension: 'vocab',
      correct,
      vocabId: currentDrill.id,
      vocabMode: 'recognition',
      coinsBonus: correct ? 250 : 0,
    });
  };

  const nextDrillWord = () => {
    SFX.click();
    if (drillIdx + 1 < drillQueue.length) {
      const nextW = drillQueue[drillIdx + 1];
      setDrillIdx(drillIdx + 1);
      setDrillInput('');
      setDrillResult(null);
      if (drillMode === 'listening') {
        const others = VOCAB_LIST.filter((w) => w.id !== nextW.id)
          .sort(() => Math.random() - 0.5)
          .slice(0, 3);
        setDrillOptions([nextW, ...others].sort(() => Math.random() - 0.5));
      }
      speakEnglish(nextW.word, state.speechRate);
    } else {
      SFX.extractSuccess();
      setDrillMode('browse');
    }
  };

  if (drillMode !== 'browse' && currentDrill) {
    return (
      <div className="panel" style={{ maxWidth: 740, margin: '0 auto' }}>
        <div className="section-header">
          <div>
            <span className="tag tag-amber">
              {drillMode === 'spelling' ? '军械箱密钥校准' : '声纹盲听狙击'} (
              {drillIdx + 1}/{drillQueue.length})
            </span>
            <h2 style={{ fontSize: 22, marginTop: 6 }}>
              {drillMode === 'spelling' ? '听声纹 + 看情报，键入完整密钥解锁赏金' : '纯声纹锁定目标信号，命中即爆币'}
            </h2>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDrillMode('browse')}>
            返回密钥库
          </button>
        </div>

        <div className="panel-inset" style={{ textAlign: 'center', padding: '24px 18px', marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginBottom: 14 }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => speakEnglish(currentDrill.word, state.speechRate)}
            >
              <Volume2 size={15} /> 标准声纹
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => speakEnglish(currentDrill.word, 0.7)}
            >
              <Headphones size={15} /> 慢速拆解 (0.7x)
            </button>
          </div>

          {drillMode === 'spelling' ? (
            <>
              <div style={{ fontSize: 24, fontWeight: 700, color: '#fff' }}>
                {currentDrill.zh}{' '}
                <span style={{ fontSize: 14, color: 'var(--accent-amber)', fontFamily: 'var(--font-mono)' }}>
                  {currentDrill.pos} {currentDrill.ipa}
                </span>
              </div>
              <div style={{ marginTop: 8, color: 'var(--text-secondary)', fontSize: 14.5 }}>
                {currentDrill.exampleBlank}
              </div>
              <div style={{ marginTop: 4, color: 'var(--text-muted)', fontSize: 13 }}>
                信号线索：首字母「{currentDrill.word[0]}」，共 {currentDrill.word.length} 位
              </div>
            </>
          ) : (
            <div style={{ fontSize: 14.5, color: 'var(--text-secondary)' }}>
              点击上方播放无线电信号，锁定对应暗号（情报译文：{currentDrill.exampleZh}）
            </div>
          )}
        </div>

        {drillMode === 'spelling' ? (
          <div>
            <div style={{ display: 'flex', gap: 10, maxWidth: 460, margin: '0 auto' }}>
              <input
                type="text"
                className="tactical-input"
                placeholder="键入密钥后按回车解锁..."
                value={drillInput}
                disabled={!!drillResult}
                onChange={(e) => setDrillInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    if (drillResult) nextDrillWord();
                    else submitSpelling();
                  }
                }}
                autoFocus
                autoComplete="off"
                spellCheck={false}
              />
              {!drillResult && (
                <button type="button" className="btn btn-primary" onClick={submitSpelling}>
                  解锁
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="option-grid">
            {drillOptions.map((opt, idx) => {
              const isAns = opt.id === currentDrill.id;
              let cls = 'option-btn';
              if (drillResult && isAns) cls += ' correct';
              return (
                <button
                  key={opt.id}
                  type="button"
                  className={cls}
                  disabled={!!drillResult}
                  onClick={() => submitListening(opt)}
                >
                  <span className="option-key">{String.fromCharCode(65 + idx)}</span>
                  <div>
                    <div style={{ fontWeight: 700 }}>{opt.word}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{opt.zh}</div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {drillResult && (
          <div className={`killcam-box ${drillResult.correct ? '' : 'miss'}`}>
            <div style={{ fontWeight: 700 }}>
              {drillResult.correct
                ? `密钥解锁成功！+450 哈夫币 (${currentDrill.word})`
                : `校验偏差！标准密钥：${currentDrill.word} (${currentDrill.zh})`}
            </div>
            <div style={{ fontSize: 13.5, marginTop: 4, color: 'var(--text-secondary)' }}>
              实战句：{currentDrill.example}
            </div>
            <div className="formula-pill">战术速记：{currentDrill.tip}</div>
            <div style={{ marginTop: 12 }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={nextDrillWord}>
                {drillIdx + 1 < drillQueue.length ? '校准下一把 →' : `完成本轮刷金（命中 ${drillScore}/${drillQueue.length}）`}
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
            <span className="tag tag-amber">ARMORY CIPHER VAULT · 战区暗号与密钥库</span>
            <h1 style={{ fontSize: 24, marginTop: 6, display: 'flex', alignItems: 'center', gap: 8 }}>
              <BookOpen size={22} color="var(--accent-amber)" /> 军械密钥库 · 解锁密钥秒赚哈夫币
            </h1>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button id="btn-vocab-spelling-blitz" type="button" className="btn btn-primary" onClick={() => startBlitz('spelling')}>
              <Keyboard size={16} /> 密钥拼写校准 (8把 · 高额币)
            </button>
            <button id="btn-vocab-listening-blitz" type="button" className="btn btn-emerald" onClick={() => startBlitz('listening')}>
              <Headphones size={16} /> 声纹盲听狙击 (8目标)
            </button>
          </div>
        </div>

        <div className="grid-3" style={{ marginTop: 12 }}>
          <div className="panel-inset">
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>全战区信号密钥总数</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 22, fontWeight: 700 }}>
              {VOCAB_LIST.length} 把
            </div>
          </div>
          <div className="panel-inset">
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>已侦察识别</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 22, fontWeight: 700, color: 'var(--accent-cyan)' }}>
              {totalRecognized} / {VOCAB_LIST.length}
            </div>
          </div>
          <div className="panel-inset">
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>已满级校准（可开绝密箱）</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 22, fontWeight: 700, color: 'var(--accent-emerald)' }}>
              {totalSpelled} / {VOCAB_LIST.length}
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="panel" style={{ padding: 14 }}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn btn-sm ${sectorFilter === 'ALL' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setSectorFilter('ALL')}
            >
              全部战区 ({VOCAB_LIST.length})
            </button>
            {SECTORS.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`btn btn-sm ${sectorFilter === s.id ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setSectorFilter(s.id)}
              >
                {s.unitLabel}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn btn-sm ${statusFilter === 'unspelled' ? 'btn-emerald' : 'btn-secondary'}`}
              onClick={() => setStatusFilter(statusFilter === 'unspelled' ? 'all' : 'unspelled')}
            >
              <Flame size={13} /> 仅看待解锁密钥
            </button>
            <button
              type="button"
              className={`btn btn-sm ${statusFilter === 'weak' ? 'btn-danger' : 'btn-secondary'}`}
              onClick={() => setStatusFilter(statusFilter === 'weak' ? 'all' : 'weak')}
            >
              干扰项回顾
            </button>
            <div style={{ position: 'relative', width: 200 }}>
              <Search
                size={14}
                style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
              />
              <input
                type="text"
                className="tactical-input"
                style={{ paddingLeft: 32, paddingTop: 6, paddingBottom: 6, fontSize: 13 }}
                placeholder="搜暗号或释义..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Word Cards Grid */}
      <div className="grid-3">
        {filteredWords.map((w) => {
          const rec = state.vocabMastery[w.id];
          const spelled = (rec?.spellingHits || 0) > 0;
          const level = rec?.level || 0;
          return (
            <div key={w.id} className="panel" style={{ padding: 15, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <strong style={{ fontSize: 19, fontFamily: 'var(--font-hud)', color: '#fff' }}>{w.word}</strong>
                    <span className="tag" style={{ fontSize: 10.5 }}>
                      {w.sector}
                    </span>
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--accent-amber)' }}>
                    {w.ipa} · {w.pos}
                  </div>
                </div>
                <button
                  type="button"
                  className="hud-icon-btn"
                  onClick={() => speakEnglish(w.word, state.speechRate)}
                  title="播放声纹"
                >
                  <Volume2 size={15} />
                </button>
              </div>

              <div style={{ fontWeight: 700, fontSize: 15 }}>{w.zh}</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{w.example}</div>
              <div
                style={{
                  fontSize: 12,
                  color: '#c9d6e4',
                  background: 'rgba(255,255,255,0.04)',
                  padding: '6px 9px',
                  borderRadius: 6,
                }}
              >
                {w.tip}
              </div>

              {w.intlUpgrade && (
                <div style={{ fontSize: 11.5, color: 'var(--accent-cyan)', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Sparkles size={12} /> 王牌进阶替词：{w.intlUpgrade}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: 6 }}>
                <span className={`tag ${spelled ? 'tag-emerald' : 'tag-amber'}`}>
                  {spelled ? (
                    <>
                      <CheckCircle2 size={11} /> 已校准 Lv.{level}
                    </>
                  ) : (
                    '待校准'
                  )}
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => speakEnglish(w.example, state.speechRate)}
                >
                  听例句
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
