import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Bot,
  CheckCircle2,
  Layers,
  PenLine,
  Plus,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { SECTORS } from '../data/sectors';
import {
  getGuidedSentenceFrames,
  WRITING_MISSIONS,
  type GuidedSentenceFrame,
} from '../data/writing';
import type { PlayerState, SectorId } from '../types/game';
import {
  buildAuthorDefenseQuestions,
  createEmptyWritingTelemetry,
  evaluateWritingIntegrity,
  recordMasteryAttempt,
  type AuthorDefenseQuestion,
  type WritingIntegrityVerdict,
  type WritingTelemetrySnapshot,
} from '../utils/antiCheatMasteryEngine';
import {
  loadSentenceNotebook,
  type MasteredSentenceEntry,
} from '../utils/antiMemorizeEngine';
import { SFX, speakEnglish } from '../utils/sound';
import { getActiveAccountId } from '../utils/storage';
import {
  evaluateEssayLocally,
  requestAiEssayCritique,
  type WritingEvalReport,
} from '../utils/writingEvaluator';
import { IconBook, IconCheck, IconPen, IconStarlight } from './UiIcons';

interface WritingStudioProps {
  accountId?: string;
  state: PlayerState;
  initialSector: SectorId;
  onSaveEssay: (payload: {
    sector: SectorId;
    title: string;
    text: string;
    score: number;
  }) => void;
  onWritingCertified90?: (score: number) => void;
}

const PARAGRAPH_LABELS: Record<1 | 2 | 3, { title: string; accent: string }> = {
  1: { title: '第 1 段 · 开篇切入', accent: '#E2B86B' },
  2: { title: '第 2 段 · 核心展开', accent: '#2DD48A' },
  3: { title: '第 3 段 · 强势收尾', accent: '#38BDF8' },
};

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function isMobileViewportDefault(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(max-width: 768px)').matches;
}

function createInitialBranchMap(frames: GuidedSentenceFrame[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const frame of frames) {
    if (frame.branches[0]) {
      map[frame.id] = frame.branches[0].id;
    }
  }
  return map;
}

function assembleGuidedDraft(
  frames: GuidedSentenceFrame[],
  branchMap: Record<string, string>,
  upgradeMap: Record<string, boolean>
): string {
  const paragraphs: Record<1 | 2 | 3, string[]> = { 1: [], 2: [], 3: [] };
  for (const frame of frames) {
    const chosenId = branchMap[frame.id] || frame.branches[0]?.id;
    const branch = frame.branches.find((b) => b.id === chosenId) || frame.branches[0];
    if (!branch) continue;
    const useUpgraded = Boolean(upgradeMap[frame.id] && branch.upgradedEn);
    const text = (useUpgraded ? branch.upgradedEn : branch.en) || branch.en;
    paragraphs[frame.paragraph].push(text.trim());
  }
  return ([1, 2, 3] as const)
    .map((p) => paragraphs[p].join(' ').trim())
    .filter(Boolean)
    .join('\n\n');
}

export function WritingStudio({
  accountId,
  state,
  initialSector,
  onSaveEssay,
  onWritingCertified90,
}: WritingStudioProps) {
  const resolvedAccountId = accountId || getActiveAccountId() || 'default';
  const [sector, setSector] = useState<SectorId>(initialSector);
  const [subStage, setSubStage] = useState<'puzzle' | 'draft'>('puzzle');
  const [draftMode, setDraftMode] = useState<'guided' | 'free'>(() =>
    isMobileViewportDefault() ? 'guided' : 'free'
  );

  const mission = useMemo(
    () => WRITING_MISSIONS.find((m) => m.sector === sector) || WRITING_MISSIONS[0],
    [sector]
  );

  const guidedFrames = useMemo(
    () => getGuidedSentenceFrames(mission.sector),
    [mission.sector]
  );

  const [selectedBranches, setSelectedBranches] = useState<Record<string, string>>(() =>
    createInitialBranchMap(getGuidedSentenceFrames(initialSector))
  );
  const [upgradedFrames, setUpgradedFrames] = useState<Record<string, boolean>>({});
  const [insertedNotice, setInsertedNotice] = useState<string>('');

  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [shuffledChunks, setShuffledChunks] = useState<string[]>(() =>
    shuffle(mission.puzzles[0].chunks)
  );
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [puzzleStatus, setPuzzleStatus] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [puzzlesCleared, setPuzzlesCleared] = useState(0);

  const [draftText, setDraftText] = useState<string>(() =>
    isMobileViewportDefault()
      ? assembleGuidedDraft(
          getGuidedSentenceFrames(initialSector),
          createInitialBranchMap(getGuidedSentenceFrames(initialSector)),
          {}
        )
      : ''
  );
  const [evalResult, setEvalResult] = useState<WritingEvalReport | null>(null);
  const [showModel, setShowModel] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');

  // v24 Anti-Cheat Telemetry & 90+ Author-Defense state
  const telemetryRef = useRef<WritingTelemetrySnapshot>(createEmptyWritingTelemetry());
  const lastKeystrokeAtRef = useRef<number>(0);
  const [pasteWarningBanner, setPasteWarningBanner] = useState<string>('');
  const [integrityVerdict, setIntegrityVerdict] = useState<WritingIntegrityVerdict | null>(null);
  const [defenseQuestions, setDefenseQuestions] = useState<AuthorDefenseQuestion[]>([]);
  const [defenseChoices, setDefenseChoices] = useState<Record<string, number>>({});
  const [defenseStatus, setDefenseStatus] = useState<'idle' | 'passed' | 'failed'>('idle');
  const [certifiedScorePct, setCertifiedScorePct] = useState<number>(0);

  const resetAntiCheatSession = () => {
    telemetryRef.current = createEmptyWritingTelemetry();
    lastKeystrokeAtRef.current = 0;
    setPasteWarningBanner('');
    setIntegrityVerdict(null);
    setDefenseQuestions([]);
    setDefenseChoices({});
    setDefenseStatus('idle');
    setCertifiedScorePct(0);
  };

  const notebookEntries: MasteredSentenceEntry[] = useMemo(() => {
    void sector;
    void subStage;
    return loadSentenceNotebook(resolvedAccountId);
  }, [resolvedAccountId, sector, subStage]);

  const handleSelectSector = (nextSec: SectorId) => {
    SFX.click();
    const nextMission = WRITING_MISSIONS.find((m) => m.sector === nextSec) || WRITING_MISSIONS[0];
    const nextFrames = getGuidedSentenceFrames(nextMission.sector);
    const nextBranches = createInitialBranchMap(nextFrames);
    setSector(nextSec);
    setPuzzleIdx(0);
    setPuzzlesCleared(0);
    setSelectedIndices([]);
    setPuzzleStatus('idle');
    setShuffledChunks(shuffle(nextMission.puzzles[0].chunks));
    setSelectedBranches(nextBranches);
    setUpgradedFrames({});
    setDraftText(
      draftMode === 'guided' ? assembleGuidedDraft(nextFrames, nextBranches, {}) : ''
    );
    setEvalResult(null);
    setShowModel(false);
    setAiError('');
    setInsertedNotice('');
    resetAntiCheatSession();
  };

  const handleSwitchDraftMode = (nextMode: 'guided' | 'free') => {
    SFX.click();
    setDraftMode(nextMode);
    if (nextMode === 'guided') {
      const nextBranches =
        Object.keys(selectedBranches).length > 0
          ? selectedBranches
          : createInitialBranchMap(guidedFrames);
      setSelectedBranches(nextBranches);
      setDraftText(assembleGuidedDraft(guidedFrames, nextBranches, upgradedFrames));
      setEvalResult(null);
    }
    setIntegrityVerdict(null);
    setDefenseQuestions([]);
    setDefenseChoices({});
    setDefenseStatus('idle');
  };

  const handlePickGuidedBranch = (frameId: string, branchId: string) => {
    SFX.click();
    const nextBranches = { ...selectedBranches, [frameId]: branchId };
    const nextUpgrades = { ...upgradedFrames, [frameId]: false };
    setSelectedBranches(nextBranches);
    setUpgradedFrames(nextUpgrades);
    setDraftText(assembleGuidedDraft(guidedFrames, nextBranches, nextUpgrades));
    setEvalResult(null);
  };

  const handleToggleGuidedUpgrade = (frameId: string) => {
    SFX.click();
    const nextUpgrades = { ...upgradedFrames, [frameId]: !upgradedFrames[frameId] };
    setUpgradedFrames(nextUpgrades);
    setDraftText(assembleGuidedDraft(guidedFrames, selectedBranches, nextUpgrades));
    setEvalResult(null);
  };

  const handleSyncGuidedDraft = () => {
    SFX.click();
    setDraftText(assembleGuidedDraft(guidedFrames, selectedBranches, upgradedFrames));
    setEvalResult(null);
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

  const enterDraftStage = () => {
    setSubStage('draft');
    if (draftMode === 'guided' && !draftText.trim()) {
      setDraftText(assembleGuidedDraft(guidedFrames, selectedBranches, upgradedFrames));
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
      enterDraftStage();
    }
  };

  const insertText = (snippet: string, noticeLabel?: string) => {
    SFX.click();
    setDraftText((prev) => {
      if (!prev.trim()) return `${snippet} `;
      const needsSpace = !prev.endsWith(' ') && !prev.endsWith('\n');
      return `${prev}${needsSpace ? ' ' : ''}${snippet} `;
    });
    if (noticeLabel) {
      setInsertedNotice(`已插入：${noticeLabel}`);
      window.setTimeout(() => setInsertedNotice(''), 2200);
    }
  };

  const loadBlueprintTemplate = () => {
    SFX.click();
    setDraftText(
      `${mission.blueprint.openingStarter}\n\n${mission.blueprint.bodyStarter}\n\n${mission.blueprint.closingStarter}`
    );
    setEvalResult(null);
  };

  const handleTextareaPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    e.preventDefault();
    telemetryRef.current.pasteAttempts += 1;
    SFX.damage();
    setPasteWarningBanner('禁止直接粘贴，请自主逐字构思写作以通过 90+ 真实力认证');
  };

  const handleTextareaDrop = (e: React.DragEvent<HTMLTextAreaElement>) => {
    e.preventDefault();
    telemetryRef.current.dropAttempts += 1;
    SFX.damage();
    setPasteWarningBanner('禁止拖拽外部文本，请自主逐字构思写作以通过 90+ 真实力认证');
  };

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const now = Date.now();
    if (telemetryRef.current.keystrokes === 0) {
      telemetryRef.current.startedAt = now;
    } else if (lastKeystrokeAtRef.current > 0) {
      const gap = now - lastKeystrokeAtRef.current;
      if (gap > 0 && gap < 15000) {
        telemetryRef.current.activeTypingMs += gap;
      }
    }
    lastKeystrokeAtRef.current = now;
    if (e.key === 'Backspace' || e.key === 'Delete') {
      telemetryRef.current.backspaces += 1;
    } else if (e.key.length === 1 || e.key === 'Enter' || e.key === 'Tab') {
      telemetryRef.current.keystrokes += 1;
    }
  };

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const nextVal = e.target.value;
    const delta = nextVal.length - draftText.length;
    if (draftMode === 'free' && delta > 12) {
      telemetryRef.current.burstInsertCount += 1;
      telemetryRef.current.maxSingleDelta = Math.max(telemetryRef.current.maxSingleDelta, delta);
    }
    setDraftText(nextVal);
  };

  const handleLocalGrade = () => {
    if (!draftText.trim()) return;
    const res = evaluateEssayLocally(draftText, mission);
    const scorePct = Math.max(0, Math.min(100, Math.round((res.score / 15) * 100)));
    const verdict = evaluateWritingIntegrity(draftText, telemetryRef.current, draftMode);

    setEvalResult(res);
    setIntegrityVerdict(verdict);
    setAiError('');
    setDefenseChoices({});
    setDefenseStatus('idle');
    setCertifiedScorePct(scorePct);

    if (!verdict.passed) {
      setDefenseQuestions([]);
      recordMasteryAttempt(resolvedAccountId, {
        category: 'writing_90',
        score: scorePct,
        integrityPassed: false,
        pasteBlocked: telemetryRef.current.pasteAttempts + telemetryRef.current.dropAttempts,
        aiSuspectFlags: verdict.aiSuspectScore >= 40 ? 1 : 0,
        auditNote: verdict.flags.join('；') || verdict.summary,
      });
      SFX.damage();
    } else if (!res.spamDetected && scorePct >= 90) {
      const qs = buildAuthorDefenseQuestions(draftText, mission.targetKeywords);
      setDefenseQuestions(qs);
      SFX.extractSuccess();
    } else {
      setDefenseQuestions([]);
      recordMasteryAttempt(resolvedAccountId, {
        category: 'writing_90',
        score: scorePct,
        integrityPassed: true,
        aiSuspectFlags: verdict.aiSuspectScore >= 40 ? 1 : 0,
      });
      if (!res.spamDetected && res.score >= 10) SFX.extractSuccess();
      else SFX.hit(2);
    }

    onSaveEssay({
      sector,
      title: mission.title,
      text: draftText.trim(),
      score: res.score,
    });
  };

  const handleSubmitAuthorDefense = () => {
    if (defenseQuestions.length === 0) return;
    const allAnswered = defenseQuestions.every((q) => typeof defenseChoices[q.id] === 'number');
    if (!allAnswered) return;

    const allCorrect = defenseQuestions.every((q) => defenseChoices[q.id] === q.answerIndex);
    if (allCorrect) {
      setDefenseStatus('passed');
      recordMasteryAttempt(resolvedAccountId, {
        category: 'writing_90',
        score: certifiedScorePct,
        integrityPassed: true,
        authorDefensePassed: true,
      });
      SFX.extractSuccess();
      onWritingCertified90?.(certifiedScorePct);
    } else {
      setDefenseStatus('failed');
      recordMasteryAttempt(resolvedAccountId, {
        category: 'writing_90',
        score: certifiedScorePct,
        integrityPassed: true,
        authorDefensePassed: false,
        auditNote: '写作作者自证 2 问未通过，需复核句型理解',
      });
      SFX.damage();
    }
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

  const framesByParagraph = useMemo(() => {
    return ([1, 2, 3] as const).map((p) => ({
      paragraph: p,
      meta: PARAGRAPH_LABELS[p],
      frames: guidedFrames.filter((f) => f.paragraph === p),
    }));
  }, [guidedFrames]);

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
              onClick={enterDraftStage}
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
            padding: '13px 16px 13px 18px',
            borderRadius: 12,
            background:
              'linear-gradient(180deg, rgba(234, 180, 77, 0) 12%, rgba(234, 180, 77, 0.92) 26%, rgba(234, 180, 77, 0.92) 74%, rgba(234, 180, 77, 0) 88%) 0 50% / 3px 100% no-repeat, linear-gradient(180deg, #162032 0%, #111927 100%)',
            border: '1px solid rgba(196, 214, 240, 0.095)',
            boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.06)',
            fontSize: 13.8,
            color: '#C6D4E6',
            lineHeight: 1.58,
          }}
        >
          <strong style={{ color: '#F7D88B', marginRight: 7 }}>前线发报简报</strong>
          {mission.examPromptZh}
        </div>
      </div>

      {/* STAGE 1: SENTENCE BUILDER PUZZLES */}
      {subStage === 'puzzle' && currentPuzzle && (
        <div className="panel" style={{ padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <span
              className="tag"
              style={{
                background: 'rgba(234, 180, 77, 0.13)',
                border: '1px solid rgba(234, 180, 77, 0.24)',
                color: '#F7D88B',
              }}
            >
              热身组装 · 拼出 3 条王牌暗号 ({puzzleIdx + 1}/{mission.puzzles.length})
            </span>
            <span style={{ fontSize: 12.5, color: '#9EB1C9' }}>
              按顺序点击下方英文语块组装暗号
            </span>
          </div>

          <div style={{ fontSize: 18.5, fontWeight: 700, color: '#F2F6FC', lineHeight: 1.5 }}>
            {currentPuzzle.zhPrompt}
          </div>

          <div
            className="panel-inset"
            style={{
              minHeight: 76,
              padding: '14px 16px',
              display: 'flex',
              flexWrap: 'wrap',
              gap: 8,
              alignItems: 'center',
              borderStyle: selectedIndices.length === 0 ? 'dashed' : 'solid',
              borderColor:
                puzzleStatus === 'correct'
                  ? 'rgba(52, 211, 153, 0.56)'
                  : puzzleStatus === 'wrong'
                    ? 'rgba(245, 158, 75, 0.56)'
                    : 'rgba(196, 214, 240, 0.16)',
            }}
          >
            {selectedIndices.length === 0 ? (
              <span style={{ color: '#7F92AB', fontSize: 13.8 }}>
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
            <button type="button" className="btn btn-secondary" onClick={enterDraftStage}>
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

      {/* STAGE 2: GUIDED 5-SENTENCE BUILDER / FREE DRAFT + GOLDEN NOTEBOOK + LOCALIZED DIAGNOSTICS */}
      {subStage === 'draft' && (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Clean 2-Mode Toggle: Guided Block Builder vs Free Handwrite */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              <div
                role="tablist"
                aria-label="选择写作模式"
                style={{
                  display: 'inline-flex',
                  padding: 3,
                  borderRadius: 10,
                  background: '#0B0F16',
                  border: '1px solid rgba(255, 255, 255, 0.09)',
                  gap: 4,
                }}
              >
                <button
                  id="btn-writing-mode-guided"
                  type="button"
                  role="tab"
                  aria-selected={draftMode === 'guided'}
                  className={`btn btn-sm ${draftMode === 'guided' ? 'btn-outline-gold' : 'btn-secondary'}`}
                  style={{
                    minHeight: 36,
                    padding: '5px 12px',
                    borderColor: draftMode === 'guided' ? undefined : 'transparent',
                    background: draftMode === 'guided' ? undefined : 'transparent',
                  }}
                  onClick={() => handleSwitchDraftMode('guided')}
                >
                  <Layers size={14} /> 分句积木写作
                </button>
                <button
                  id="btn-writing-mode-free"
                  type="button"
                  role="tab"
                  aria-selected={draftMode === 'free'}
                  className={`btn btn-sm ${draftMode === 'free' ? 'btn-outline-gold' : 'btn-secondary'}`}
                  style={{
                    minHeight: 36,
                    padding: '5px 12px',
                    borderColor: draftMode === 'free' ? undefined : 'transparent',
                    background: draftMode === 'free' ? undefined : 'transparent',
                  }}
                  onClick={() => handleSwitchDraftMode('free')}
                >
                  <PenLine size={14} /> 自由手写模式
                </button>
              </div>

              {draftMode === 'guided' ? (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleSyncGuidedDraft}
                  title="用当前 5 句积木重新合成三段战报"
                >
                  <RotateCcw size={13} /> 重置为积木合成稿
                </button>
              ) : (
                <button
                  id="btn-load-blueprint"
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={loadBlueprintTemplate}
                >
                  <IconStarlight size={14} /> 一键载入战报骨架
                </button>
              )}
            </div>

            {/* MODE A: 5-Sentence Guided Paragraph Builder (#writing-guided-builder) */}
            {draftMode === 'guided' ? (
              <div
                id="writing-guided-builder"
                style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
              >
                <div style={{ fontSize: 12.5, color: '#9AA6B8', lineHeight: 1.5 }}>
                  无需手机长段手打：为三段 5 句分别挑选最贴合你的表达分支，点「进阶升级」一键换装高阶句式，实时合成为规范三段战报！
                </div>

                {framesByParagraph.map(({ paragraph, meta, frames }) => (
                  <div
                    key={`para-${paragraph}`}
                    style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
                  >
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 800,
                        color: meta.accent,
                        letterSpacing: '0.02em',
                      }}
                    >
                      {meta.title}
                    </div>

                    {frames.map((frame) => {
                      const activeBranchId =
                        selectedBranches[frame.id] || frame.branches[0]?.id;
                      const activeBranch =
                        frame.branches.find((b) => b.id === activeBranchId) ||
                        frame.branches[0];
                      const isUpgraded = Boolean(
                        upgradedFrames[frame.id] && activeBranch?.upgradedEn
                      );
                      const resolvedEn =
                        (isUpgraded ? activeBranch?.upgradedEn : activeBranch?.en) || '';

                      return (
                        <div key={frame.id} className="guided-writing-card">
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'flex-start',
                              gap: 8,
                              flexWrap: 'wrap',
                            }}
                          >
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div style={{ fontSize: 13.5, fontWeight: 700, color: '#F4F6FA' }}>
                                {frame.zhIntent}
                              </div>
                              <div
                                style={{
                                  fontSize: 11.5,
                                  color: '#9AA6B8',
                                  fontFamily: 'var(--font-mono)',
                                  marginTop: 2,
                                }}
                              >
                                骨架：{frame.skeleton}
                              </div>
                            </div>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              style={{ minHeight: 32, padding: '3px 8px' }}
                              onClick={() => speakEnglish(resolvedEn, state.speechRate)}
                              title="朗读当前装配句"
                            >
                              <Volume2 size={13} />
                            </button>
                          </div>

                          <div
                            style={{
                              display: 'flex',
                              flexWrap: 'wrap',
                              gap: 6,
                              marginTop: 8,
                            }}
                          >
                            {frame.branches.map((branch) => {
                              const active = branch.id === activeBranchId;
                              return (
                                <button
                                  key={branch.id}
                                  type="button"
                                  className={`guided-branch-chip ${active ? 'active' : ''}`}
                                  onClick={() => handlePickGuidedBranch(frame.id, branch.id)}
                                >
                                  {branch.label}
                                </button>
                              );
                            })}
                          </div>

                          {activeBranch && (
                            <div
                              style={{
                                marginTop: 8,
                                padding: '8px 10px',
                                borderRadius: 8,
                                background: '#0B0F16',
                                border: '1px solid rgba(255, 255, 255, 0.07)',
                                fontSize: 13.2,
                                color: isUpgraded ? '#F0CF8E' : '#E2E8F0',
                                lineHeight: 1.5,
                              }}
                            >
                              {resolvedEn}
                            </div>
                          )}

                          {activeBranch?.upgradeLabel && activeBranch?.upgradedEn && (
                            <div style={{ marginTop: 7, display: 'flex', justifyContent: 'flex-end' }}>
                              <button
                                type="button"
                                className={`btn btn-sm ${isUpgraded ? 'btn-outline-gold' : 'btn-secondary'}`}
                                style={{ minHeight: 32, padding: '3px 10px', fontSize: 11.5 }}
                                onClick={() => handleToggleGuidedUpgrade(frame.id)}
                              >
                                <Sparkles size={12} />
                                <span>
                                  {isUpgraded
                                    ? `已启用高阶表达 · ${activeBranch.upgradeLabel}`
                                    : `升级高阶表达：${activeBranch.upgradeLabel}`}
                                </span>
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            ) : (
              /* MODE B: FREE HANDWRITE SCAFFOLDING */
              <>
                <div
                  className="panel-inset"
                  style={{
                    fontSize: 12.5,
                    color: 'var(--text-secondary)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <div>
                    <strong style={{ color: 'var(--accent-amber)' }}>1. 开篇切入：</strong>
                    {mission.blueprint.openingHint}
                  </div>
                  <div>
                    <strong style={{ color: 'var(--accent-emerald)' }}>2. 核心展开：</strong>
                    {mission.blueprint.bodyHint}
                  </div>
                  <div>
                    <strong style={{ color: 'var(--accent-cyan)' }}>3. 强势收尾：</strong>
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
              </>
            )}

            {/* Live Synced Essay Editor (Always editable for final tweaks in both modes!) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  fontSize: 12,
                  color: '#9AA6B8',
                }}
              >
                <span>
                  {draftMode === 'guided'
                    ? '实时三段合成战报（可直接微调字词，或从右侧王牌句型本插入）'
                    : '战报正文编辑区'}
                </span>
                {insertedNotice && (
                  <span style={{ color: '#2DD48A', fontWeight: 700 }}>{insertedNotice}</span>
                )}
              </div>
              <textarea
                id="textarea-essay"
                className="tactical-textarea"
                style={draftMode === 'guided' ? { minHeight: 132 } : undefined}
                placeholder="输入你的英文前线战报，或切换到「分句积木写作」逐句拼装..."
                value={draftText}
                onPaste={handleTextareaPaste}
                onDrop={handleTextareaDrop}
                onKeyDown={handleTextareaKeyDown}
                onChange={handleTextareaChange}
              />
              {pasteWarningBanner && (
                <div
                  role="alert"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '9px 12px',
                    borderRadius: 9,
                    background: 'rgba(244, 63, 94, 0.12)',
                    border: '1px solid rgba(244, 63, 94, 0.36)',
                    color: '#FDA4AF',
                    fontSize: 12.5,
                    fontWeight: 700,
                    lineHeight: 1.45,
                  }}
                >
                  <ShieldAlert size={15} style={{ flexShrink: 0 }} />
                  <span>{pasteWarningBanner}</span>
                </div>
              )}
            </div>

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

          {/* RIGHT COLUMN: DIAGNOSTIC REPORT + GOLDEN SENTENCE NOTEBOOK + UPGRADES + MODEL */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Evaluation Report (with Anti-Spam Alert & Per-Sentence Localization!) */}
            {evalResult ? (
              <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>战报加密评级</div>
                    <div style={{ fontSize: 14.5, fontWeight: 700, color: 'var(--accent-amber)' }}>
                      {evalResult.bandLabel}
                    </div>
                  </div>
                  <div
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 34,
                      fontWeight: 700,
                      color:
                        !evalResult.spamDetected && evalResult.score >= 12
                          ? 'var(--accent-emerald)'
                          : 'var(--accent-amber)',
                    }}
                  >
                    {evalResult.score}
                    <span style={{ fontSize: 16, color: 'var(--text-muted)' }}>/15</span>
                  </div>
                </div>

                {/* v24 Writing Integrity Badge */}
                {integrityVerdict && (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 7,
                      padding: '10px 12px',
                      borderRadius: 10,
                      background: integrityVerdict.passed
                        ? 'rgba(16, 185, 129, 0.09)'
                        : 'rgba(244, 63, 94, 0.11)',
                      border: integrityVerdict.passed
                        ? '1px solid rgba(16, 185, 129, 0.28)'
                        : '1px solid rgba(244, 63, 94, 0.34)',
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
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          fontSize: 12.5,
                          fontWeight: 800,
                          color: integrityVerdict.passed ? '#34D399' : '#FDA4AF',
                        }}
                      >
                        {integrityVerdict.passed ? (
                          <ShieldCheck size={15} />
                        ) : (
                          <ShieldAlert size={15} />
                        )}
                        诚信度 {integrityVerdict.integrityScore}/100
                      </span>
                      <span
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: 11.5,
                          color: '#CBD5E1',
                        }}
                      >
                        换算分 {certifiedScorePct}/100 · AI 疑似度 {integrityVerdict.aiSuspectScore}%
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: '#CBD5E1', lineHeight: 1.45 }}>
                      {integrityVerdict.summary}
                    </div>
                    {integrityVerdict.flags.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {integrityVerdict.flags.map((flag, idx) => (
                          <span
                            key={`int-flag-${idx}`}
                            style={{
                              fontSize: 11,
                              fontWeight: 700,
                              padding: '3px 8px',
                              borderRadius: 999,
                              background: 'rgba(15, 23, 42, 0.85)',
                              border: '1px solid rgba(251, 113, 133, 0.35)',
                              color: '#FECDD3',
                            }}
                          >
                            {flag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* v24 90+ Author-Defense 2-Question Card (Zero backdrop-filter) */}
                {integrityVerdict?.passed &&
                  !evalResult.spamDetected &&
                  certifiedScorePct >= 90 &&
                  defenseQuestions.length > 0 && (
                    <div
                      id="writing-author-defense-card"
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 12,
                        padding: '14px 15px',
                        borderRadius: 12,
                        background: '#0F1724',
                        border:
                          defenseStatus === 'passed'
                            ? '1px solid rgba(45, 212, 138, 0.5)'
                            : '1px solid rgba(226, 184, 107, 0.42)',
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
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 7,
                            fontSize: 14,
                            fontWeight: 800,
                            color: defenseStatus === 'passed' ? '#34D399' : '#F0CF8E',
                          }}
                        >
                          <ShieldCheck size={16} />
                          <span>作者自证 2 问 · 90+ 真实力认证</span>
                        </div>
                        <span
                          style={{
                            fontSize: 11.5,
                            fontFamily: 'var(--font-mono)',
                            color: '#94A3B8',
                          }}
                        >
                          {defenseStatus === 'passed' ? '认证通过' : '答对 2 题点亮认证'}
                        </span>
                      </div>

                      {defenseStatus === 'passed' ? (
                        <div
                          style={{
                            padding: '10px 12px',
                            borderRadius: 9,
                            background: 'rgba(16, 185, 129, 0.14)',
                            border: '1px solid rgba(16, 185, 129, 0.38)',
                            color: '#6EE7B7',
                            fontSize: 13.5,
                            fontWeight: 800,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                          }}
                        >
                          <CheckCircle2 size={16} />
                          <span>90+ 真实力写作认证已点亮！</span>
                        </div>
                      ) : (
                        <>
                          {defenseQuestions.map((q, qIdx) => {
                            const picked = defenseChoices[q.id];
                            return (
                              <div
                                key={q.id}
                                style={{
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: 8,
                                  padding: '10px 12px',
                                  borderRadius: 10,
                                  background: '#0A0F18',
                                  border: '1px solid rgba(255, 255, 255, 0.08)',
                                }}
                              >
                                <div style={{ fontSize: 12.8, fontWeight: 700, color: '#F1F5F9', lineHeight: 1.45 }}>
                                  {qIdx + 1}. {q.prompt}
                                </div>
                                <div
                                  style={{
                                    fontSize: 12.2,
                                    color: '#CBD5E1',
                                    fontFamily: 'var(--font-mono)',
                                    padding: '7px 10px',
                                    borderRadius: 7,
                                    background: '#131B2B',
                                    borderLeft: '2px solid #E2B86B',
                                  }}
                                >
                                  “{q.excerpt}”
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                  {q.options.map((opt, optIdx) => {
                                    const isSelected = picked === optIdx;
                                    const showWrong =
                                      defenseStatus === 'failed' && isSelected && optIdx !== q.answerIndex;
                                    return (
                                      <button
                                        key={`${q.id}-opt-${optIdx}`}
                                        type="button"
                                        onClick={() => {
                                          SFX.click();
                                          setDefenseStatus('idle');
                                          setDefenseChoices((prev) => ({ ...prev, [q.id]: optIdx }));
                                        }}
                                        style={{
                                          textAlign: 'left',
                                          padding: '8px 11px',
                                          borderRadius: 8,
                                          fontSize: 12.5,
                                          cursor: 'pointer',
                                          color: showWrong
                                            ? '#FECDD3'
                                            : isSelected
                                              ? '#FEF08A'
                                              : '#CBD5E1',
                                          background: showWrong
                                            ? 'rgba(244, 63, 94, 0.18)'
                                            : isSelected
                                              ? 'rgba(226, 184, 107, 0.16)'
                                              : '#111827',
                                          border: showWrong
                                            ? '1px solid rgba(244, 63, 94, 0.5)'
                                            : isSelected
                                              ? '1px solid rgba(226, 184, 107, 0.65)'
                                              : '1px solid rgba(255, 255, 255, 0.08)',
                                        }}
                                      >
                                        {String.fromCharCode(65 + optIdx)}. {opt}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}

                          {defenseStatus === 'failed' && (
                            <div
                              role="alert"
                              style={{
                                padding: '8px 11px',
                                borderRadius: 8,
                                background: 'rgba(244, 63, 94, 0.12)',
                                border: '1px solid rgba(244, 63, 94, 0.34)',
                                color: '#FDA4AF',
                                fontSize: 12.2,
                                lineHeight: 1.45,
                              }}
                            >
                              自证回答存在偏差，请回看自己写的句子结构后再重新确认提交。
                            </div>
                          )}

                          <button
                            id="btn-submit-author-defense"
                            type="button"
                            className="btn btn-primary"
                            disabled={
                              !defenseQuestions.every((q) => typeof defenseChoices[q.id] === 'number')
                            }
                            onClick={handleSubmitAuthorDefense}
                          >
                            <ShieldCheck size={15} /> 提交作者自证 · 点亮 90+ 认证
                          </button>
                        </>
                      )}
                    </div>
                  )}

                {/* Anti-Keyword-Spam Alert */}
                {evalResult.spamDetected && (
                  <div className="writing-spam-alert" role="alert">
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        fontWeight: 800,
                        fontSize: 13.5,
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <AlertTriangle size={15} /> 检测到堆词 / 残句结构，已触发防刷分保护
                      </span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5 }}>
                        有效主谓句 {Math.round(evalResult.validClauseRatio * 100)}%
                      </span>
                    </div>
                    {evalResult.spamReason && (
                      <div style={{ fontSize: 12.5, lineHeight: 1.5, marginTop: 4 }}>
                        {evalResult.spamReason}
                      </div>
                    )}
                  </div>
                )}

                <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', margin: 0 }}>
                  {evalResult.praise}
                </p>

                <div className="panel-inset" style={{ fontSize: 13 }}>
                  <div style={{ marginBottom: 6 }}>
                    <strong style={{ color: 'var(--accent-emerald)' }}>
                      已装填核心信号词 ({evalResult.keywordsHit.length})：
                    </strong>
                    {evalResult.keywordsHit.length > 0 ? evalResult.keywordsHit.join(', ') : '暂无'}
                  </div>
                  <div>
                    <strong style={{ color: 'var(--accent-amber)' }}>可加分进阶词：</strong>
                    {evalResult.keywordsMissing.slice(0, 5).join(', ') || '全部命中！'}
                  </div>
                </div>

                {/* Per-Sentence Localized Diagnostics (28-rule engine!) */}
                {evalResult.sentenceIssues.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: '#F0CF8E' }}>
                      逐句精准定位（共发现 {evalResult.sentenceIssues.length} 处可立刻修复）：
                    </div>
                    {evalResult.sentenceIssues.map((iss, idx) => (
                      <div key={`si-${iss.sentenceIndex}-${idx}`} className="writing-sentence-issue">
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                            flexWrap: 'wrap',
                          }}
                        >
                          <span
                            className="tag tag-amber"
                            style={{ fontSize: 11, fontFamily: 'var(--font-mono)' }}
                          >
                            第 {iss.sentenceIndex + 1} 句
                          </span>
                          <span style={{ fontSize: 12, color: '#CBD4E1', fontWeight: 600 }}>
                            {iss.rule}
                          </span>
                        </div>
                        <div
                          style={{
                            marginTop: 6,
                            fontSize: 13,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            flexWrap: 'wrap',
                          }}
                        >
                          <span style={{ color: '#FB7185', textDecoration: 'line-through' }}>
                            {iss.badSnippet}
                          </span>
                          <span style={{ color: '#9AA6B8' }}>→</span>
                          <strong style={{ color: '#2DD48A' }}>{iss.suggestedFix}</strong>
                        </div>
                        <div
                          style={{
                            marginTop: 4,
                            fontSize: 11.5,
                            color: '#9AA6B8',
                            lineHeight: 1.45,
                          }}
                        >
                          原句：{iss.sentence}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : evalResult.grammarWarnings.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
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
                  <div className="killcam-box" style={{ marginTop: 0, padding: '9px 12px' }}>
                    信号清晰无干扰，28 项常见句法毛刺零触发，稳！
                  </div>
                )}

                {/* Real Matched Vocabulary Upgrade Hints */}
                {evalResult.upgradeHints.length > 0 && (
                  <div className="panel-inset" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#E2B86B' }}>
                      检测到可升级为高阶表达的词汇：
                    </div>
                    {evalResult.upgradeHints.map((u) => (
                      <div
                        key={u.basic}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          fontSize: 12.5,
                        }}
                      >
                        <div>
                          <span style={{ color: '#9AA6B8', textDecoration: 'line-through' }}>{u.basic}</span>
                          <span style={{ margin: '0 6px', color: '#E2B86B' }}>→</span>
                          <strong style={{ color: '#2DD48A' }}>{u.upgraded}</strong>
                        </div>
                        <span style={{ fontSize: 11.5, color: '#9AA6B8' }}>{u.zh}</span>
                      </div>
                    ))}
                  </div>
                )}

                {evalResult.aiCritique && (
                  <div className="panel-inset" style={{ whiteSpace: 'pre-wrap', fontSize: 13.5 }}>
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
                    <div
                      key={u.basic}
                      className="panel-inset"
                      style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}
                    >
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

            {/* GOLDEN SENTENCE NOTEBOOK (#writing-notebook-panel) */}
            <div id="writing-notebook-panel" className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <h3 style={{ fontSize: 15, margin: 0, display: 'inline-flex', alignItems: 'center', gap: 7, color: '#F4F6FA' }}>
                  <IconBook size={15} color="#E2B86B" /> 我的王牌句型本
                </h3>
                <span className="tag" style={{ fontSize: 11, fontFamily: 'var(--font-mono)' }}>
                  {notebookEntries.length} 句已收录
                </span>
              </div>

              {notebookEntries.length === 0 ? (
                <div className="panel-inset" style={{ fontSize: 12.5, color: '#9AA6B8', lineHeight: 1.55 }}>
                  在「语法构装」中亲手拼句或修复病句后，你造出的王牌句子会自动收入这里，写作时一键插入！
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7, maxHeight: 240, overflowY: 'auto' }}>
                  {notebookEntries.slice(0, 12).map((entry) => (
                    <div key={entry.id} className="notebook-sentence-chip">
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: '#F4F6FA', lineHeight: 1.45 }}>
                          {entry.en}
                        </div>
                        <div style={{ fontSize: 11.5, color: '#9AA6B8', marginTop: 2 }}>
                          {entry.ruleLabel}
                          {entry.zh ? ` · ${entry.zh}` : ''}
                        </div>
                      </div>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ minHeight: 32, padding: '3px 7px' }}
                          onClick={() => speakEnglish(entry.en, state.speechRate)}
                          title="听句型发音"
                          aria-label="听句型发音"
                        >
                          <Volume2 size={13} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-gold btn-sm"
                          style={{ minHeight: 32, padding: '3px 9px', fontSize: 11.5 }}
                          onClick={() => insertText(entry.en, entry.ruleLabel)}
                        >
                          <Plus size={12} /> 插入
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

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
