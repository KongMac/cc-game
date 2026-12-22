import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Bot,
  CheckCircle2,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import { SECTORS } from '../data/sectors';
import { WRITING_MISSIONS } from '../data/writing';
import type { PlayerState, SectorId } from '../types/game';
import { SFX, speakEnglish } from '../utils/sound';
import {
  evaluateEssayLocally,
  requestAiEssayCritique,
  type WritingEvaluationResult,
} from '../utils/writingEvaluator';
import { IconCheck, IconPen, IconStarlight } from './UiIcons';

interface WritingStudioProps {
  state: PlayerState;
  initialSector: SectorId;
  onSaveEssay: (payload: {
    sector: SectorId;
    title: string;
    text: string;
    score: number;
  }) => void;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function WritingStudio({ state, initialSector, onSaveEssay }: WritingStudioProps) {
  const [sector, setSector] = useState<SectorId>(initialSector);
  const [subStage, setSubStage] = useState<'puzzle' | 'draft'>('puzzle');

  const mission = useMemo(
    () => WRITING_MISSIONS.find((m) => m.sector === sector) || WRITING_MISSIONS[0],
    [sector]
  );

  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [shuffledChunks, setShuffledChunks] = useState<string[]>(() =>
    shuffle(mission.puzzles[0].chunks)
  );
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [puzzleStatus, setPuzzleStatus] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [puzzlesCleared, setPuzzlesCleared] = useState(0);

  const [draftText, setDraftText] = useState('');
  const [evalResult, setEvalResult] = useState<WritingEvaluationResult | null>(null);
  const [showModel, setShowModel] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');

  const handleSelectSector = (nextSec: SectorId) => {
    SFX.click();
    const nextMission = WRITING_MISSIONS.find((m) => m.sector === nextSec) || WRITING_MISSIONS[0];
    setSector(nextSec);
    setPuzzleIdx(0);
    setPuzzlesCleared(0);
    setSelectedIndices([]);
    setPuzzleStatus('idle');
    setShuffledChunks(shuffle(nextMission.puzzles[0].chunks));
    setDraftText('');
    setEvalResult(null);
    setShowModel(false);
    setAiError('');
  };

  const currentPuzzle = mission.puzzles[puzzleIdx];

  const handleToggleChunk = (idx: number) => {
    if (puzzleStatus === 'correct') return;
    SFX.click();
    setPuzzleStatus('idle');
    if (selectedIndices.includes(idx)) {
      setSelectedIndices((prev) => prev.filter((i) => i !== idx));
    } else {
      setSelectedIndices((prev) => [...prev, idx]);
    }
  };

  const checkPuzzle = () => {
    const built = selectedIndices.map((i) => shuffledChunks[i]).join(' ');
    const target = currentPuzzle.correctOrder.join(' ');
    if (built === target) {
      SFX.hit(puzzleIdx + 2);
      setPuzzleStatus('correct');
      setPuzzlesCleared((c) => Math.max(c, puzzleIdx + 1));
      speakEnglish(target, state.speechRate);
    } else {
      SFX.damage();
      setPuzzleStatus('wrong');
    }
  };

  const nextPuzzle = () => {
    SFX.click();
    if (puzzleIdx + 1 < mission.puzzles.length) {
      const next = puzzleIdx + 1;
      setPuzzleIdx(next);
      setShuffledChunks(shuffle(mission.puzzles[next].chunks));
      setSelectedIndices([]);
      setPuzzleStatus('idle');
    } else {
      setSubStage('draft');
    }
  };

  const insertText = (snippet: string) => {
    SFX.click();
    setDraftText((prev) => {
      if (!prev.trim()) return snippet + ' ';
      const needsSpace = !prev.endsWith(' ') && !prev.endsWith('\n');
      return prev + (needsSpace ? ' ' : '') + snippet + ' ';
    });
  };

  const loadBlueprintTemplate = () => {
    SFX.click();
    setDraftText(
      `${mission.blueprint.openingStarter}\n\n${mission.blueprint.bodyStarter}\n\n${mission.blueprint.closingStarter}`
    );
  };

  const handleLocalGrade = () => {
    if (!draftText.trim()) return;
    const res = evaluateEssayLocally(draftText, mission);
    setEvalResult(res);
    setAiError('');
    if (res.score >= 10) SFX.extractSuccess();
    else SFX.hit(2);
    onSaveEssay({
      sector,
      title: mission.title,
      text: draftText.trim(),
      score: res.score,
    });
  };

  const handleAiGrade = async () => {
    if (!draftText.trim()) return;
    setAiLoading(true);
    setAiError('');
    try {
      const local = evalResult || evaluateEssayLocally(draftText, mission);
      const critique = await requestAiEssayCritique(draftText, mission, state.aiSettings);
      setEvalResult({ ...local, aiCritique: critique });
      SFX.extractSuccess();
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI 终端连接失败');
    } finally {
      setAiLoading(false);
    }
  };

  const liveWordCount = (draftText.trim().match(/[A-Za-z0-9'’-]+/g) || []).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Flat v13 Header: Borderless Underline Stage Tabs + Single-Row Horizontal Sector Strip */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            borderBottom: '1px solid rgba(255, 255, 255, 0.07)',
            paddingBottom: 6,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <IconPen size={20} color="var(--v13-gold, #E2B86B)" />
            <h1 style={{ fontSize: 20, margin: 0, color: '#F4F6FA', letterSpacing: '-0.01em' }}>
              战地电报站 · {mission.title}
            </h1>
          </div>

          <div className="v13-underline-tabs" style={{ borderBottom: 'none', paddingBottom: 0 }}>
            <button
              type="button"
              className={`v13-underline-tab ${subStage === 'puzzle' ? 'active' : ''}`}
              onClick={() => setSubStage('puzzle')}
            >
              阶段 1：指令块重组 ({puzzlesCleared}/3)
            </button>
            <button
              id="btn-writing-stage-draft"
              type="button"
              className={`v13-underline-tab ${subStage === 'draft' ? 'active' : ''}`}
              onClick={() => setSubStage('draft')}
            >
              阶段 2：战报合成台
            </button>
          </div>
        </div>

        <div className="v13-sector-strip">
          {SECTORS.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`v13-sector-chip ${sector === s.id ? 'active' : ''}`}
              onClick={() => handleSelectSector(s.id)}
            >
              <span>{s.unitLabel}</span>
              {state.sectorProgress[s.id]?.writingCleared && <IconCheck size={12} color="#2dd48a" />}
            </button>
          ))}
        </div>

        <div
          style={{
            padding: '12px 15px',
            borderRadius: 10,
            background: '#10151E',
            border: '1px solid rgba(255, 255, 255, 0.07)',
            borderLeft: '3px solid #E2B86B',
            fontSize: 13.8,
            color: '#CBD4E1',
            lineHeight: 1.55,
          }}
        >
          <strong style={{ color: '#E2B86B', marginRight: 6 }}>前线发报简报</strong>
          {mission.examPromptZh}
        </div>
      </div>

      {/* STAGE 1: SENTENCE BUILDER PUZZLES (Flat 2-Layer Surface, Generous Typography, Single Primary CTA) */}
      {subStage === 'puzzle' && currentPuzzle && (
        <div className="panel" style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <span
              className="tag"
              style={{
                background: 'rgba(226, 184, 107, 0.11)',
                border: '1px solid rgba(226, 184, 107, 0.28)',
                color: '#F0CF8E',
              }}
            >
              热身组装 · 拼出 3 条王牌暗号 ({puzzleIdx + 1}/{mission.puzzles.length})
            </span>
            <span style={{ fontSize: 12.5, color: '#9AA6B8' }}>
              按顺序点击下方英文语块组装暗号
            </span>
          </div>

          <div style={{ fontSize: 18, fontWeight: 700, color: '#F4F6FA', lineHeight: 1.5 }}>
            {currentPuzzle.zhPrompt}
          </div>

          <div
            className="panel-inset"
            style={{
              minHeight: 74,
              padding: '14px 16px',
              display: 'flex',
              flexWrap: 'wrap',
              gap: 8,
              alignItems: 'center',
              borderColor:
                puzzleStatus === 'correct'
                  ? 'var(--accent-emerald)'
                  : puzzleStatus === 'wrong'
                    ? 'var(--accent-amber)'
                    : 'rgba(255, 255, 255, 0.10)',
            }}
          >
            {selectedIndices.length === 0 ? (
              <span style={{ color: '#647287', fontSize: 13.8 }}>
                点击下方语块依次填入（点击已选语块可撤回）
              </span>
            ) : (
              selectedIndices.map((idx) => (
                <button
                  key={`sel-${idx}`}
                  type="button"
                  className="btn btn-outline-gold btn-sm"
                  style={{ minHeight: 38, padding: '6px 12px', fontSize: 14 }}
                  onClick={() => handleToggleChunk(idx)}
                >
                  {shuffledChunks[idx]}
                </button>
              ))
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 9 }}>
            {shuffledChunks.map((chunk, idx) => {
              const used = selectedIndices.includes(idx);
              return (
                <button
                  key={`chunk-${idx}`}
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ minHeight: 40, padding: '7px 14px', fontSize: 14, opacity: used ? 0.35 : 1 }}
                  disabled={used || puzzleStatus === 'correct'}
                  onClick={() => handleToggleChunk(idx)}
                >
                  {chunk}
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', paddingTop: 4 }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={selectedIndices.length !== shuffledChunks.length || puzzleStatus === 'correct'}
              onClick={checkPuzzle}
            >
              锁定指令语序
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setSelectedIndices([]);
                setPuzzleStatus('idle');
              }}
            >
              <RotateCcw size={14} /> 重排
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setSubStage('draft')}>
              直接进入战报合成台 →
            </button>
          </div>

          {puzzleStatus === 'wrong' && (
            <div className="killcam-box miss">
              <strong>语序微偏：</strong> {currentPuzzle.grammarHint}
            </div>
          )}

          {puzzleStatus === 'correct' && (
            <div className="killcam-box">
              <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                <CheckCircle2 size={16} /> 拼装精准！指令已录入战术词库
              </div>
              <div className="formula-pill">{currentPuzzle.grammarHint}</div>
              <div style={{ marginTop: 10, display: 'flex', gap: 10 }}>
                <button type="button" className="btn btn-primary btn-sm" onClick={nextPuzzle}>
                  {puzzleIdx + 1 < mission.puzzles.length ? '组装下一条 →' : '进入阶段 2：战报合成台 →'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => speakEnglish(currentPuzzle.correctOrder.join(' '), state.speechRate)}
                >
                  <Volume2 size={14} /> 听语音
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* STAGE 2: GUIDED BLUEPRINT & RATING */}
      {subStage === 'draft' && (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="section-header" style={{ marginBottom: 0 }}>
              <h3 style={{ fontSize: 16 }}>前线战报合成台（点下方芯片直接拼装）</h3>
              <button
                id="btn-load-blueprint"
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={loadBlueprintTemplate}
              >
                <IconStarlight size={14} /> 一键载入战报骨架
              </button>
            </div>

            <div className="panel-inset" style={{ fontSize: 12.5, color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div>
                <strong style={{ color: 'var(--accent-amber)' }}>① 开篇切入：</strong>
                {mission.blueprint.openingHint}
              </div>
              <div>
                <strong style={{ color: 'var(--accent-emerald)' }}>② 核心展开：</strong>
                {mission.blueprint.bodyHint}
              </div>
              <div>
                <strong style={{ color: 'var(--accent-cyan)' }}>③ 强势收尾：</strong>
                {mission.blueprint.closingHint}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>
                点击战术芯片一键装填表达（不卡壳）：
              </div>
              <div className="pill-bank">
                {mission.phrasePills.map((p) => (
                  <button
                    key={p.en}
                    type="button"
                    className="phrase-pill"
                    onClick={() => insertText(p.en)}
                  >
                    <span
                      style={{
                        color:
                          p.category === '高分加分'
                            ? 'var(--accent-amber)'
                            : p.category === '连接词'
                              ? 'var(--accent-cyan)'
                              : 'var(--accent-emerald)',
                        fontWeight: 700,
                      }}
                    >
                      {p.en}
                    </span>
                    <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>{p.zh}</span>
                  </button>
                ))}
              </div>
            </div>

            <textarea
              id="textarea-essay"
              className="tactical-textarea"
              placeholder="输入你的英文前线战报，或者先点右上角「一键载入战报骨架」再补充细节..."
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
            />

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 13 }}>
                信号长度：
                <strong
                  style={{
                    color: liveWordCount >= mission.minWords ? 'var(--accent-emerald)' : 'var(--accent-amber)',
                  }}
                >
                  {liveWordCount}
                </strong>{' '}
                / {mission.minWords}+ 词
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  id="btn-grade-essay"
                  type="button"
                  className="btn btn-primary"
                  disabled={liveWordCount < 10}
                  onClick={handleLocalGrade}
                >
                  <Award size={16} /> 发送战报 · 领取钻石奖励
                </button>
                {state.aiSettings.enabled && state.aiSettings.apiKey && (
                  <button
                    type="button"
                    className="btn btn-outline-gold"
                    disabled={aiLoading || liveWordCount < 10}
                    onClick={handleAiGrade}
                  >
                    <Bot size={16} /> {aiLoading ? 'AI 教官分析中...' : '召唤 AI 战术润色'}
                  </button>
                )}
              </div>
            </div>

            {aiError && (
              <div className="killcam-box miss" style={{ marginTop: 0 }}>
                {aiError}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {evalResult ? (
              <div className="panel">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>战报加密评级</div>
                    <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent-amber)' }}>
                      {evalResult.bandLabel}
                    </div>
                  </div>
                  <div
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 34,
                      fontWeight: 700,
                      color: evalResult.score >= 12 ? 'var(--accent-emerald)' : 'var(--accent-amber)',
                    }}
                  >
                    {evalResult.score}
                    <span style={{ fontSize: 16, color: 'var(--text-muted)' }}>/15</span>
                  </div>
                </div>

                <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', margin: '0 0 12px' }}>
                  {evalResult.praise}
                </p>

                <div className="panel-inset" style={{ marginBottom: 10, fontSize: 13 }}>
                  <div style={{ marginBottom: 6 }}>
                    <strong style={{ color: 'var(--accent-emerald)' }}>已装填核心信号词 ({evalResult.keywordsHit.length})：</strong>
                    {evalResult.keywordsHit.length > 0 ? evalResult.keywordsHit.join(', ') : '暂无'}
                  </div>
                  <div>
                    <strong style={{ color: 'var(--accent-amber)' }}>可加分进阶词：</strong>
                    {evalResult.keywordsMissing.slice(0, 5).join(', ') || '全部命中！'}
                  </div>
                </div>

                {evalResult.grammarWarnings.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
                    {evalResult.grammarWarnings.map((w, i) => (
                      <div key={i} className="killcam-box miss" style={{ marginTop: 0, padding: '9px 12px' }}>
                        <div style={{ fontWeight: 700, fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
                          <AlertTriangle size={14} /> {w.issue}
                        </div>
                        <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 3 }}>{w.fix}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="killcam-box" style={{ marginTop: 0, marginBottom: 12, padding: '9px 12px' }}>
                    信号清晰无干扰，没有常见编码毛刺，稳！
                  </div>
                )}

                {evalResult.aiCritique && (
                  <div className="panel-inset" style={{ whiteSpace: 'pre-wrap', fontSize: 13.5, marginBottom: 12 }}>
                    <strong style={{ color: 'var(--accent-cyan)', display: 'block', marginBottom: 6 }}>
                      AI 战术教官精修建议：
                    </strong>
                    {evalResult.aiCritique}
                  </div>
                )}
              </div>
            ) : (
              <div className="panel">
                <h3 style={{ fontSize: 16, marginBottom: 10 }}>王牌皮肤替换 · 词弹升级对照</h3>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: '0 0 12px' }}>
                  把普通白装词组升级为右侧“传说级表达”，战报评级立涨一档：
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {mission.intlUpgrades.map((u) => (
                    <div key={u.basic} className="panel-inset" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                      <div>
                        <span style={{ color: 'var(--text-muted)', textDecoration: 'line-through' }}>{u.basic}</span>
                        <span style={{ margin: '0 8px', color: 'var(--accent-amber)' }}>→</span>
                        <strong style={{ color: 'var(--accent-emerald)' }}>{u.upgraded}</strong>
                      </div>
                      <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{u.zh}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ fontSize: 15, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <BookOpen size={15} color="var(--accent-cyan)" /> S 级王牌范本参考
                </h3>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowModel((v) => !v)}
                >
                  {showModel ? '收起范本' : '查看并听范本'}
                </button>
              </div>
              {showModel && (
                <div style={{ marginTop: 12 }}>
                  <div className="passage-box" style={{ whiteSpace: 'pre-line', fontSize: 14.5 }}>
                    {mission.modelEssay}
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ marginTop: 10 }}
                    onClick={() => speakEnglish(mission.modelEssay, state.speechRate)}
                  >
                    <Volume2 size={14} /> 播放王牌范本语音
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
