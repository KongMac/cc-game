import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Atom,
  Award,
  BookOpen,
  Calculator,
  CheckCircle2,
  Clock,
  Coins,
  Compass,
  Landmark,
  Layers,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  XCircle,
} from 'lucide-react';
import {
  STEM_CONCEPT_CARDS,
  generateStemChallengeRun,
  type StemConceptCard,
  type StemDynamicQuestion,
} from '../data/stemMasteryEngine';
import {
  HUMANITIES_CONCEPT_CARDS,
  generateHumanitiesChallengeRun,
  type HumanitiesConceptCard,
  type HumanitiesDynamicQuestion,
} from '../data/humanitiesMasteryEngine';
import {
  loadMasteryCertRecord,
  recordMasteryAttempt,
  type MasteryCertCategory,
  type MasteryCertificationRecord,
} from '../utils/antiCheatMasteryEngine';
import { SFX } from '../utils/sound';

export type AcademySubject = 'math' | 'physics' | 'chinese' | 'history';
export type AcademyGradeBand = '7' | '8' | '9';
type AcademyMode = 'lessons' | 'challenge';

type UnifiedConceptCard = StemConceptCard | HumanitiesConceptCard;
type UnifiedDynamicQuestion = StemDynamicQuestion | HumanitiesDynamicQuestion;

export interface MathPreviewProps {
  onEarnMathReward: (coins: number, correct: boolean) => void;
  accountId?: string;
  onSubjectCertified90?: (subject: AcademySubject, score: number) => void;
}

interface SubjectMeta {
  id: AcademySubject;
  label: string;
  english: string;
  badgeTag: string;
  certCategory: MasteryCertCategory;
  unlockTarget: string;
  stage1Label: string;
  stage2Label: string;
  summary: string;
}

const SUBJECT_META: Record<AcademySubject, SubjectMeta> = {
  math: {
    id: 'math',
    label: '数学',
    english: 'MATH',
    badgeTag: '弹道几何与方程',
    certCategory: 'math_90',
    unlockTarget: '载具 / 星港基地',
    stage1Label: '原理锁定',
    stage2Label: '精准解算',
    summary: '勾股测距、一次函数航线、方程追及与韦达定理，每轮动态刷新参数。',
  },
  physics: {
    id: 'physics',
    label: '物理',
    english: 'PHYSICS',
    badgeTag: '力学电路与能量',
    certCategory: 'physics_90',
    unlockTarget: '高阶天气 / 极光站 / 直升机',
    stage1Label: '定律锁定',
    stage2Label: '精准解算',
    summary: '速度换算、接地压强、串并联欧姆定律与引擎功率，先锁定律再解数值。',
  },
  chinese: {
    id: 'chinese',
    label: '语文',
    english: 'CHINESE',
    badgeTag: '诗文意象与论证',
    certCategory: 'chinese_90',
    unlockTarget: '秘境雨林 / 绝地浓雾 / 典藏涂装',
    stage1Label: '要点锁定',
    stage2Label: '精准作答',
    summary: '古诗意象解码、文言实虚词辨析、修辞病句排雷与现代文论证逻辑。',
  },
  history: {
    id: 'history',
    label: '历史',
    english: 'HISTORY',
    badgeTag: '朝代脉络与史料',
    certCategory: 'history_90',
    unlockTarget: '赤沙古城 / 极寒冰原 / 经典载具',
    stage1Label: '背景锁定',
    stage2Label: '史实判断',
    summary: '古代制度变法、近代条约与救亡探索、世界工业革命及一手史料实证。',
  },
};

const SUBJECT_ORDER: AcademySubject[] = ['math', 'physics', 'chinese', 'history'];
const GRADE_OPTIONS: { id: AcademyGradeBand; label: string }[] = [
  { id: '7', label: '七年级' },
  { id: '8', label: '八年级' },
  { id: '9', label: '九年级' },
];

const FAST_GUESS_THRESHOLD_MS = 1800;
const STAGE1_POINTS = 8;
const STAGE2_POINTS = 12;
const COIN_REWARD_PER_QUESTION = 300;

function getSubjectIcon(subject: AcademySubject, size = 16) {
  if (subject === 'math') return <Calculator size={size} />;
  if (subject === 'physics') return <Atom size={size} />;
  if (subject === 'chinese') return <BookOpen size={size} />;
  return <Landmark size={size} />;
}

function getSubjectCertStats(
  record: MasteryCertificationRecord,
  subject: AcademySubject
): { count: number; best: number } {
  if (subject === 'math') {
    return { count: record.math90Count, best: record.bestMathScore };
  }
  if (subject === 'physics') {
    return { count: record.physics90Count, best: record.bestPhysicsScore };
  }
  if (subject === 'chinese') {
    return { count: record.chinese90Count, best: record.bestChineseScore };
  }
  return { count: record.history90Count, best: record.bestHistoryScore };
}

function buildChallengeRun(
  subject: AcademySubject,
  gradeBand: AcademyGradeBand
): UnifiedDynamicQuestion[] {
  if (subject === 'math' || subject === 'physics') {
    return generateStemChallengeRun(subject, gradeBand);
  }
  return generateHumanitiesChallengeRun(subject, gradeBand);
}

function getConceptCardsForSubject(
  subject: AcademySubject,
  gradeBand: AcademyGradeBand
): UnifiedConceptCard[] {
  if (subject === 'math' || subject === 'physics') {
    return STEM_CONCEPT_CARDS.filter((c) => c.subject === subject && c.gradeBand === gradeBand);
  }
  return HUMANITIES_CONCEPT_CARDS.filter((c) => c.subject === subject && c.gradeBand === gradeBand);
}

export function MathPreview({
  onEarnMathReward,
  accountId = 'default',
  onSubjectCertified90,
}: MathPreviewProps) {
  const [subject, setSubject] = useState<AcademySubject>('math');
  const [gradeBand, setGradeBand] = useState<AcademyGradeBand>('8');
  const [mode, setMode] = useState<AcademyMode>('challenge');
  const [certVersion, setCertVersion] = useState(0);

  const certRecord = useMemo(() => {
    void certVersion;
    return loadMasteryCertRecord(accountId);
  }, [accountId, certVersion]);

  // Challenge state
  const [questions, setQuestions] = useState<UnifiedDynamicQuestion[]>(() =>
    buildChallengeRun('math', '8')
  );
  const [idx, setIdx] = useState(0);
  const [stage, setStage] = useState<1 | 2>(1);
  const [stage1Picked, setStage1Picked] = useState<number | null>(null);
  const [stage2Picked, setStage2Picked] = useState<number | null>(null);
  const [liveScore, setLiveScore] = useState(0);
  const [correctStep1Count, setCorrectStep1Count] = useState(0);
  const [correctStep2Count, setCorrectStep2Count] = useState(0);
  const [earnedCoins, setEarnedCoins] = useState(0);
  const [fastGuessCount, setFastGuessCount] = useState(0);
  const [lastFastWarning, setLastFastWarning] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [certifiedThisRun, setCertifiedThisRun] = useState(false);

  const stageShownAtRef = useRef<number>(0);
  const runRecordedRef = useRef<boolean>(false);

  useEffect(() => {
    stageShownAtRef.current = Date.now();
  }, []);

  const resetChallenge = (nextSubject: AcademySubject, nextGrade: AcademyGradeBand) => {
    const fresh = buildChallengeRun(nextSubject, nextGrade);
    setQuestions(fresh);
    setIdx(0);
    setStage(1);
    setStage1Picked(null);
    setStage2Picked(null);
    setLiveScore(0);
    setCorrectStep1Count(0);
    setCorrectStep2Count(0);
    setEarnedCoins(0);
    setFastGuessCount(0);
    setLastFastWarning(null);
    setFinished(false);
    setCertifiedThisRun(false);
    runRecordedRef.current = false;
    stageShownAtRef.current = Date.now();
  };

  const handleSwitchSubject = (nextSubject: AcademySubject) => {
    SFX.click();
    setSubject(nextSubject);
    resetChallenge(nextSubject, gradeBand);
  };

  const handleSwitchGrade = (nextGrade: AcademyGradeBand) => {
    SFX.click();
    setGradeBand(nextGrade);
    resetChallenge(subject, nextGrade);
  };

  const handleSwitchMode = (nextMode: AcademyMode) => {
    SFX.click();
    setMode(nextMode);
    if (nextMode === 'challenge') {
      stageShownAtRef.current = Date.now();
    }
  };

  const meta = SUBJECT_META[subject];
  const activeStats = getSubjectCertStats(certRecord, subject);
  const conceptCards = useMemo(
    () => getConceptCardsForSubject(subject, gradeBand),
    [subject, gradeBand]
  );

  const q = questions[idx];

  const handlePickStage1 = (optIdx: number) => {
    if (!q || stage !== 1 || stage1Picked !== null) return;
    const elapsedMs = Date.now() - stageShownAtRef.current;
    const isFast = elapsedMs < FAST_GUESS_THRESHOLD_MS;

    if (isFast) {
      setFastGuessCount((c) => c + 1);
      setLastFastWarning(
        `检测到极速点击（${(elapsedMs / 1000).toFixed(1)}s < 1.8s），已记入防作弊诚信审计，请认真审题`
      );
    } else {
      setLastFastWarning(null);
    }

    const correct = optIdx === q.formulaAnswerIndex;
    setStage1Picked(optIdx);
    if (correct) {
      SFX.hit(correctStep1Count + 1);
      setCorrectStep1Count((c) => c + 1);
      setLiveScore((s) => Math.min(100, s + STAGE1_POINTS));
    } else {
      SFX.damage();
    }
  };

  const handleAdvanceToStage2 = () => {
    SFX.click();
    setStage(2);
    stageShownAtRef.current = Date.now();
  };

  const handlePickStage2 = (optIdx: number) => {
    if (!q || stage !== 2 || stage2Picked !== null) return;
    const elapsedMs = Date.now() - stageShownAtRef.current;
    const isFast = elapsedMs < FAST_GUESS_THRESHOLD_MS;

    if (isFast) {
      setFastGuessCount((c) => c + 1);
      setLastFastWarning(
        `检测到极速点击（${(elapsedMs / 1000).toFixed(1)}s < 1.8s），已记入防作弊诚信审计，请认真审题`
      );
    } else {
      setLastFastWarning(null);
    }

    const correct = optIdx === q.answerIndex;
    setStage2Picked(optIdx);
    if (correct) {
      SFX.hit(correctStep2Count + 1);
      setCorrectStep2Count((c) => c + 1);
      setLiveScore((s) => Math.min(100, s + STAGE2_POINTS));
      setEarnedCoins((c) => c + COIN_REWARD_PER_QUESTION);
      onEarnMathReward(COIN_REWARD_PER_QUESTION, true);
    } else {
      SFX.damage();
      onEarnMathReward(0, false);
    }
  };

  const handleNextQuestion = () => {
    SFX.click();
    if (idx + 1 < questions.length) {
      setIdx((prev) => prev + 1);
      setStage(1);
      setStage1Picked(null);
      setStage2Picked(null);
      setLastFastWarning(null);
      stageShownAtRef.current = Date.now();
      return;
    }

    // Finalize run & record anti-cheat mastery certification
    if (!runRecordedRef.current) {
      runRecordedRef.current = true;
      const finalScore = Math.max(0, Math.min(100, liveScore));
      const integrityPassed = fastGuessCount === 0;
      const result = recordMasteryAttempt(accountId, {
        category: meta.certCategory,
        score: finalScore,
        integrityPassed,
        fastGuessFlags: fastGuessCount,
        auditNote: !integrityPassed
          ? `${meta.label}双阶演练触发 ${fastGuessCount} 次极速盲选（<1.8s）`
          : undefined,
      });
      setCertVersion((v) => v + 1);
      setCertifiedThisRun(result.certified90);
      if (result.certified90) {
        SFX.extractSuccess();
        onSubjectCertified90?.(subject, finalScore);
      } else {
        SFX.click();
      }
    }
    setFinished(true);
  };

  const integrityClean = fastGuessCount === 0;

  return (
    <div className="academy-container">
      {/* Compact Architectural Command Header (Zero Biscuit Pill Spam) */}
      <div className="academy-command-header">
        <div className="academy-header-top">
          <div className="academy-title-group">
            <div className="academy-kicker">
              APEX ACADEMY // {meta.english} · {meta.badgeTag}
            </div>
            <h1 className="academy-headline">
              <span className="academy-headline-icon">{getSubjectIcon(subject, 20)}</span>
              <span>四科战术学院 · {meta.label}</span>
            </h1>
            <p className="academy-summary">{meta.summary}</p>
          </div>

          <div className="academy-controls-cluster">
            <div className="academy-segmented" role="tablist" aria-label="演练模式">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'challenge'}
                className={`academy-seg-btn ${mode === 'challenge' ? 'active' : ''}`}
                onClick={() => handleSwitchMode('challenge')}
              >
                <Target size={13} />
                <span>双阶演练</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'lessons'}
                className={`academy-seg-btn ${mode === 'lessons' ? 'active' : ''}`}
                onClick={() => handleSwitchMode('lessons')}
              >
                <Layers size={13} />
                <span>精讲微课</span>
              </button>
            </div>

            <div className="academy-grade-rail" role="group" aria-label="年级阶梯">
              {GRADE_OPTIONS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className={`academy-grade-btn ${gradeBand === g.id ? 'active' : ''}`}
                  onClick={() => handleSwitchGrade(g.id)}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 4-Subject Machined Tab Strip */}
        <div className="academy-subject-rail" role="tablist" aria-label="四科切换">
          {SUBJECT_ORDER.map((subId) => {
            const item = SUBJECT_META[subId];
            const stats = getSubjectCertStats(certRecord, subId);
            const active = subject === subId;
            return (
              <button
                key={subId}
                type="button"
                role="tab"
                aria-selected={active}
                className={`academy-subject-tab ${active ? 'active' : ''}`}
                onClick={() => handleSwitchSubject(subId)}
              >
                <div className="academy-subject-tab-row">
                  <span className="academy-subject-name">
                    {getSubjectIcon(subId, 15)}
                    <span>{item.label}</span>
                    <span className="academy-subject-en">{item.english}</span>
                  </span>
                  {stats.count > 0 ? (
                    <span className="academy-subject-cert">90+ ×{stats.count}</span>
                  ) : (
                    <span className="academy-subject-best">
                      {stats.best > 0 ? `${stats.best}分` : '待认证'}
                    </span>
                  )}
                </div>
                <span className="academy-subject-unlock">{item.unlockTarget}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* PC 2-Column Command Workspace (Wide Left Mission Terminal + Compact Right Live Telemetry Sidebar) */}
      <div className="desktop-academy-grid">
        <div className="academy-main-stage">
          {/* MODE 1: CONCEPT MICRO-LESSONS */}
          {mode === 'lessons' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="academy-lessons-grid">
                {conceptCards.map((card) => {
                  const isGradeMatch = card.gradeBand === gradeBand;
                  return (
                    <div key={card.id} className="academy-lesson-card">
                      <div className="academy-lesson-meta">
                        <span className="academy-meta-code">{card.chapter}</span>
                        {isGradeMatch && (
                          <span className="academy-verified-label">当前年级核心</span>
                        )}
                      </div>
                      <h3 className="academy-lesson-title">{card.title}</h3>
                      <div className="academy-formula-rail">
                        <span className="academy-formula-key">核心法则</span>
                        <span>{card.formula}</span>
                      </div>
                      <div className="academy-lesson-block">
                        <div className="academy-lesson-subhead">
                          <Compass size={13} color="#E2A93B" />
                          <span>战术类比</span>
                        </div>
                        <div>{card.tacticalAnalogy}</div>
                      </div>
                      <div className="academy-lesson-trap">
                        <strong>避坑要点：</strong>
                        {card.keyTrap}
                      </div>
                      <div className="academy-lesson-example">
                        <strong>实战例析：</strong>
                        {card.workedExample}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="academy-launch-strip">
                <div>
                  <div style={{ fontWeight: 700, fontSize: 15, color: '#EEF2F7' }}>
                    微课复盘完毕 · 开启 {meta.label} 90+ 双阶认证演练
                  </div>
                  <div style={{ fontSize: 12.5, color: '#9AA9BC', marginTop: 2 }}>
                    满分 100 分，达到 90 分且零盲选拦截即可授予 90+ 认证并解锁：{meta.unlockTarget}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-deploy-aaa"
                  onClick={() => {
                    resetChallenge(subject, gradeBand);
                    handleSwitchMode('challenge');
                  }}
                >
                  <span>立即进入双阶演练</span>
                  <ArrowRight size={15} />
                </button>
              </div>
            </div>
          )}

          {/* MODE 2: 2-STEP ANTI-CHEAT CHALLENGE */}
          {mode === 'challenge' && !finished && q && (
            <div className="academy-terminal-card">
              {/* Top Mission Context Strip */}
              <div className="academy-mission-bar">
                <div className="academy-mission-meta">
                  <span className="academy-meta-code">{q.chapter}</span>
                  <span className="academy-meta-sep">/</span>
                  <span className="academy-meta-tag">{q.tacticalTag}</span>
                </div>
                <div className="academy-mission-counter">
                  TASK <strong>{String(idx + 1).padStart(2, '0')}</strong> / {String(questions.length).padStart(2, '0')}
                </div>
              </div>

              {/* Refined Steel/Gold Stepped Progress Indicator + In-World Integrity Readout */}
              <div className="academy-stepper-row">
                <div className="academy-stepper" role="list" aria-label="双阶解题进度">
                  <div
                    role="listitem"
                    className={`academy-step-node ${
                      stage === 1 ? 'is-active' : 'is-done'
                    }`}
                  >
                    <span className="academy-step-num">01</span>
                    <span className="academy-step-text">{meta.stage1Label}</span>
                    <span className="academy-step-pts">+{STAGE1_POINTS}</span>
                  </div>
                  <span className="academy-step-line" aria-hidden="true" />
                  <div
                    role="listitem"
                    className={`academy-step-node ${
                      stage === 2
                        ? stage2Picked !== null
                          ? 'is-done'
                          : 'is-active'
                        : 'is-pending'
                    }`}
                  >
                    <span className="academy-step-num">02</span>
                    <span className="academy-step-text">{meta.stage2Label}</span>
                    <span className="academy-step-pts">+{STAGE2_POINTS}</span>
                  </div>
                </div>

                <div
                  className={`academy-integrity-readout ${
                    integrityClean ? 'is-clean' : 'is-flagged'
                  }`}
                >
                  <span className="academy-status-dot" aria-hidden="true" />
                  <span>
                    {integrityClean
                      ? '独立研判 · 1.8s 盲选拦截已就绪'
                      : `盲选拦截已触发 ×${fastGuessCount}`}
                  </span>
                </div>
              </div>

              {/* Anti-Cheat Fast-Guess Alert */}
              {lastFastWarning && (
                <div className="killcam-box miss academy-fast-alert">
                  <Clock size={15} style={{ flexShrink: 0 }} />
                  <span>{lastFastWarning}</span>
                </div>
              )}

              {/* High-Contrast Question Readout Plate */}
              <div className="academy-prompt-plate">{q.prompt}</div>

              {/* STAGE 1: Principle / Law / Context Lock */}
              {stage === 1 && (
                <div className="academy-stage-body">
                  <div className="academy-stage-prompt">{q.formulaPrompt}</div>
                  <div className="option-grid">
                    {q.formulaOptions.map((opt, i) => {
                      let cls = 'option-btn';
                      if (stage1Picked !== null) {
                        if (i === q.formulaAnswerIndex) cls += ' correct';
                        else if (i === stage1Picked) cls += ' wrong';
                      }
                      return (
                        <button
                          key={`${q.id}-s1-${i}`}
                          type="button"
                          className={cls}
                          disabled={stage1Picked !== null}
                          onClick={() => handlePickStage1(i)}
                        >
                          <span className="option-key">{String.fromCharCode(65 + i)}</span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>

                  {stage1Picked !== null && (
                    <div className={`killcam-box ${stage1Picked === q.formulaAnswerIndex ? '' : 'miss'}`}>
                      <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                        {stage1Picked === q.formulaAnswerIndex ? (
                          <>
                            <CheckCircle2 size={16} /> 原理锁定精准 · +{STAGE1_POINTS} 分，进入 02 {meta.stage2Label}
                          </>
                        ) : (
                          <>
                            <XCircle size={16} /> 原理偏差 · 战术终端已标出正确法则，请据此完成 02 {meta.stage2Label}
                          </>
                        )}
                      </div>
                      <div style={{ marginTop: 12 }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm btn-deploy-aaa"
                          onClick={handleAdvanceToStage2}
                        >
                          <span>进入 02 {meta.stage2Label}</span>
                          <ArrowRight size={14} />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* STAGE 2: Final Answer */}
              {stage === 2 && (
                <div className="academy-stage-body">
                  <div className="academy-formula-rail">
                    <span className="academy-formula-key">已锁定法则</span>
                    <span>{q.formulaOptions[q.formulaAnswerIndex]}</span>
                  </div>
                  <div className="option-grid">
                    {q.options.map((opt, i) => {
                      let cls = 'option-btn';
                      if (stage2Picked !== null) {
                        if (i === q.answerIndex) cls += ' correct';
                        else if (i === stage2Picked) cls += ' wrong';
                      }
                      return (
                        <button
                          key={`${q.id}-s2-${i}`}
                          type="button"
                          className={cls}
                          disabled={stage2Picked !== null}
                          onClick={() => handlePickStage2(i)}
                        >
                          <span className="option-key">{String.fromCharCode(65 + i)}</span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>

                  {stage2Picked !== null && (
                    <div className={`killcam-box ${stage2Picked === q.answerIndex ? '' : 'miss'}`}>
                      <div style={{ fontWeight: 700 }}>
                        {stage2Picked === q.answerIndex
                          ? `精准命中 · +${STAGE2_POINTS} 分，+${COIN_REWARD_PER_QUESTION} 星盾币已入库`
                          : '解算偏移 · 战术解析已就绪'}
                      </div>
                      <div className="academy-formula-rail" style={{ marginTop: 8 }}>
                        <span className="academy-formula-key">核心脉络</span>
                        <span>{q.formulaSummary}</span>
                      </div>
                      <div style={{ fontSize: 13.5, marginTop: 8, color: '#CBD5E1', lineHeight: 1.55 }}>
                        {q.explanation}
                      </div>
                      <div style={{ marginTop: 12 }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm btn-deploy-aaa"
                          onClick={handleNextQuestion}
                        >
                          <span>{idx + 1 < questions.length ? '进入下一任务' : '查看认证结算'}</span>
                          <ArrowRight size={14} />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* MODE 2: RUN SUMMARY & 90+ CERTIFICATION VERDICT */}
          {mode === 'challenge' && finished && (
            <div className="academy-terminal-card academy-summary-card">
              <div className="academy-summary-icon">
                {certifiedThisRun ? (
                  <ShieldCheck size={42} color="#2EC486" />
                ) : liveScore >= 90 && !integrityClean ? (
                  <ShieldAlert size={42} color="#E5485D" />
                ) : (
                  <Award size={42} color="#E2A93B" />
                )}
              </div>

              <h2 className="academy-summary-title">
                {certifiedThisRun
                  ? `${meta.label} 90+ 真实力认证达成`
                  : liveScore >= 90 && !integrityClean
                    ? '得分达标，但触发盲选拦截'
                    : `${meta.label}双阶演练结算`}
              </h2>

              <div className="academy-summary-metrics">
                <div className="academy-metric-box">
                  <span className="academy-metric-label">综合得分</span>
                  <strong className="academy-metric-val">{liveScore} / 100</strong>
                </div>
                <div className="academy-metric-box">
                  <span className="academy-metric-label">战备赏金</span>
                  <strong className="academy-metric-val is-gold">
                    +{earnedCoins.toLocaleString()}
                  </strong>
                </div>
                <div className="academy-metric-box">
                  <span className="academy-metric-label">研判审计</span>
                  <strong className={`academy-metric-val ${integrityClean ? 'is-emerald' : 'is-crimson'}`}>
                    {integrityClean ? '通过 · 0 盲选' : `拦截 ×${fastGuessCount}`}
                  </strong>
                </div>
              </div>

              <p style={{ color: '#9AA9BC', fontSize: 13.5, margin: '4px 0 14px' }}>
                01 {meta.stage1Label}命中 <strong style={{ color: '#EEF2F7' }}>{correctStep1Count} / {questions.length}</strong> 题 ·
                02 {meta.stage2Label}命中 <strong style={{ color: '#EEF2F7' }}>{correctStep2Count} / {questions.length}</strong> 题
              </p>

              {certifiedThisRun && (
                <div className="academy-verdict-box is-emerald">
                  <Sparkles size={14} style={{ flexShrink: 0 }} />
                  <span>
                    已授予 {meta.label} 90+ 认证宝石并同步解锁战区资产资格：<strong>{meta.unlockTarget}</strong>
                  </span>
                </div>
              )}

              {liveScore >= 90 && !integrityClean && (
                <div className="academy-verdict-box is-gold">
                  <ShieldAlert size={14} style={{ flexShrink: 0 }} />
                  <span>
                    本轮存在低于 1.8 秒的极速点击，系统已暂扣 90+ 认证资格。放慢节奏独立研判，再刷一轮即可拿证。
                  </span>
                </div>
              )}

              {liveScore < 90 && (
                <div className="academy-verdict-box">
                  <span>
                    距离 90+ 认证仅差 {90 - liveScore} 分。建议先复盘「精讲微课」避坑要点，再开启新一轮随机参数演练。
                  </span>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
                <button
                  type="button"
                  className="btn btn-primary btn-deploy-aaa"
                  onClick={() => resetChallenge(subject, gradeBand)}
                >
                  <RotateCcw size={15} />
                  <span>再刷一轮随机演练</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => handleSwitchMode('lessons')}
                >
                  <Layers size={15} />
                  <span>返回精讲微课</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* COMPACT RIGHT COLUMN: LIVE TELEMETRY & 90+ UNLOCK SIDEBAR */}
        <aside className="academy-telemetry-sidebar" aria-label="实时战况与认证解锁">
          {/* Live Telemetry Card */}
          <div className="academy-side-card">
            <div className="academy-side-head">
              <span className="academy-side-kicker">LIVE TELEMETRY · 实时战况</span>
              <span className={`academy-side-status ${integrityClean ? 'is-clean' : 'is-flagged'}`}>
                {integrityClean ? (
                  <>
                    <ShieldCheck size={12} /> 研判正常
                  </>
                ) : (
                  <>
                    <ShieldAlert size={12} /> 盲选 ×{fastGuessCount}
                  </>
                )}
              </span>
            </div>

            <div className="academy-score-hero">
              <div className="academy-score-row">
                <span className="academy-score-num">{liveScore}</span>
                <span className="academy-score-max">/ 100</span>
                <span className="academy-score-target">认证线 90</span>
              </div>
              <div className="academy-score-track" aria-hidden="true">
                <div
                  className={`academy-score-fill ${liveScore >= 90 ? 'is-cert' : ''}`}
                  style={{ width: `${Math.min(100, liveScore)}%` }}
                />
                <span className="academy-score-mark90" />
              </div>
            </div>

            <div className="academy-stat-list">
              <div className="academy-stat-row">
                <span>当前进度</span>
                <strong>
                  {Math.min(idx + 1, questions.length)} / {questions.length} 题
                </strong>
              </div>
              <div className="academy-stat-row">
                <span>01 {meta.stage1Label}</span>
                <strong>
                  {correctStep1Count} / {questions.length}
                </strong>
              </div>
              <div className="academy-stat-row">
                <span>02 {meta.stage2Label}</span>
                <strong>
                  {correctStep2Count} / {questions.length}
                </strong>
              </div>
              <div className="academy-stat-row">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Coins size={12} color="#E2A93B" /> 本轮星盾币
                </span>
                <strong style={{ color: '#E2A93B' }}>+{earnedCoins.toLocaleString()}</strong>
              </div>
            </div>
          </div>

          {/* 90+ Certification & World-Asset Unlock Card */}
          <div className="academy-side-card">
            <div className="academy-side-head">
              <span className="academy-side-kicker">CLEARANCE · 90+ 认证解锁</span>
              <Award size={14} color="#E2A93B" />
            </div>

            <div className="academy-unlock-focus">
              <div className="academy-unlock-label">
                {meta.label}达标解锁资产
              </div>
              <div className="academy-unlock-val">{meta.unlockTarget}</div>
              <div className="academy-unlock-meta">
                已获 90+ 认证 <strong>{activeStats.count}</strong> 次 · 个人最高{' '}
                <strong>{activeStats.best}</strong> 分
              </div>
            </div>

            <div className="academy-cert-matrix">
              {SUBJECT_ORDER.map((subId) => {
                const item = SUBJECT_META[subId];
                const stats = getSubjectCertStats(certRecord, subId);
                const passed = stats.count > 0;
                return (
                  <div
                    key={subId}
                    className={`academy-cert-row ${subId === subject ? 'is-current' : ''}`}
                  >
                    <span className="academy-cert-name">
                      <span
                        className={`academy-cert-dot ${passed ? 'is-passed' : ''}`}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </span>
                    <span className={`academy-cert-val ${passed ? 'is-passed' : ''}`}>
                      {passed ? `90+ ×${stats.count}` : stats.best > 0 ? `最高 ${stats.best}` : '未认证'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
