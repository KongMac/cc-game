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
  tagClass: string;
  accentColor: string;
  certCategory: MasteryCertCategory;
  unlockTarget: string;
  stage1Title: string;
  stage2Title: string;
  summary: string;
}

const SUBJECT_META: Record<AcademySubject, SubjectMeta> = {
  math: {
    id: 'math',
    label: '数学',
    english: 'MATH',
    badgeTag: '弹道几何与方程',
    tagClass: 'tag-cyan',
    accentColor: 'var(--accent-cyan)',
    certCategory: 'math_90',
    unlockTarget: '载具 / 星港基地',
    stage1Title: '阶段一 · 原理锁定',
    stage2Title: '阶段二 · 精准解算',
    summary: '勾股测距、一次函数航线、方程追及与韦达定理，每轮动态刷新参数防死记硬背。',
  },
  physics: {
    id: 'physics',
    label: '物理',
    english: 'PHYSICS',
    badgeTag: '力学电路与能量',
    tagClass: 'tag-emerald',
    accentColor: 'var(--accent-emerald)',
    certCategory: 'physics_90',
    unlockTarget: '高阶天气 / 极光站 / 直升机',
    stage1Title: '阶段一 · 定律锁定',
    stage2Title: '阶段二 · 精准解算',
    summary: '速度换算、坦克接地压强、串并联欧姆定律与引擎功率，先锁定律再解数值。',
  },
  chinese: {
    id: 'chinese',
    label: '语文',
    english: 'CHINESE',
    badgeTag: '诗文意象与论证',
    tagClass: 'tag-amber',
    accentColor: 'var(--accent-amber)',
    certCategory: 'chinese_90',
    unlockTarget: '秘境雨林 / 绝地浓雾 / 典藏涂装',
    stage1Title: '阶段一 · 要点锁定',
    stage2Title: '阶段二 · 精准作答',
    summary: '古诗意象解码、文言实虚词辨析、修辞病句排雷与现代文论证逻辑。',
  },
  history: {
    id: 'history',
    label: '历史',
    english: 'HISTORY',
    badgeTag: '朝代脉络与史料',
    tagClass: 'tag-purple',
    accentColor: 'var(--accent-purple, #a78bfa)',
    certCategory: 'history_90',
    unlockTarget: '赤沙古城 / 极寒冰原 / 经典载具',
    stage1Title: '阶段一 · 背景锁定',
    stage2Title: '阶段二 · 史实判断',
    summary: '古代制度变法、近代条约与救亡探索、世界工业革命及一手史料因果实证。',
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
  const pool: UnifiedConceptCard[] =
    subject === 'math' || subject === 'physics'
      ? STEM_CONCEPT_CARDS.filter((c) => c.subject === subject)
      : HUMANITIES_CONCEPT_CARDS.filter((c) => c.subject === subject);

  return [...pool].sort((a, b) => {
    const aMatch = a.gradeBand === gradeBand ? 0 : 1;
    const bMatch = b.gradeBand === gradeBand ? 0 : 1;
    return aMatch - bMatch;
  });
}

export function MathPreview({
  onEarnMathReward,
  accountId = 'default',
  onSubjectCertified90,
}: MathPreviewProps) {
  const [subject, setSubject] = useState<AcademySubject>('math');
  const [gradeBand, setGradeBand] = useState<AcademyGradeBand>('8');
  const [mode, setMode] = useState<AcademyMode>('challenge');

  const [certRecord, setCertRecord] = useState<MasteryCertificationRecord>(() =>
    loadMasteryCertRecord(accountId)
  );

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

  const stageShownAtRef = useRef<number>(Date.now());
  const runRecordedRef = useRef<boolean>(false);

  useEffect(() => {
    setCertRecord(loadMasteryCertRecord(accountId));
  }, [accountId]);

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
      setEarnedCoins((c) => c + 600);
      onEarnMathReward(600, true);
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
      setCertRecord(result.record);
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top Academy Command Header */}
      <div className="panel">
        <div className="section-header" style={{ alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <span className={`tag ${meta.tagClass}`}>
              TACTICAL ACADEMY · 全学科防作弊演练室（数 / 理 / 语 / 史）
            </span>
            <h1 style={{ fontSize: 23, marginTop: 8, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ color: meta.accentColor, display: 'inline-flex' }}>
                {getSubjectIcon(subject, 22)}
              </span>
              四科战术学院 · {meta.label}精讲与双阶认证
            </h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, margin: '4px 0 0' }}>
              {meta.summary}
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
            <span className="tag tag-amber">
              <Award size={13} /> {meta.label} 90+ 认证：{activeStats.count} 次（最高 {activeStats.best} 分）
            </span>
            <span className="tag tag-emerald">
              <Sparkles size={13} /> 达标解锁：{meta.unlockTarget}
            </span>
          </div>
        </div>

        {/* 4-Subject Switcher */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))',
            gap: 10,
            marginTop: 14,
          }}
        >
          {SUBJECT_ORDER.map((subId) => {
            const item = SUBJECT_META[subId];
            const stats = getSubjectCertStats(certRecord, subId);
            const active = subject === subId;
            return (
              <button
                key={subId}
                type="button"
                className={`btn ${active ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => handleSwitchSubject(subId)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  gap: 4,
                  padding: '10px 12px',
                  textAlign: 'left',
                  height: 'auto',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 14 }}>
                    {getSubjectIcon(subId, 15)}
                    {item.label} ({item.english})
                  </span>
                  {stats.count > 0 && (
                    <span
                      style={{
                        fontSize: 11,
                        fontFamily: 'var(--font-mono)',
                        opacity: 0.95,
                      }}
                    >
                      90+ x{stats.count}
                    </span>
                  )}
                </div>
                <span style={{ fontSize: 11.5, opacity: active ? 0.92 : 0.72, lineHeight: 1.3 }}>
                  解锁：{item.unlockTarget}
                </span>
              </button>
            );
          })}
        </div>

        {/* Mode & Grade Bar */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            marginTop: 14,
            paddingTop: 12,
            borderTop: '1px solid rgba(148, 163, 184, 0.16)',
          }}
        >
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn btn-sm ${mode === 'lessons' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => handleSwitchMode('lessons')}
            >
              <Layers size={14} />
              <span>精讲微课</span>
            </button>
            <button
              type="button"
              className={`btn btn-sm ${mode === 'challenge' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => handleSwitchMode('challenge')}
            >
              <Target size={14} />
              <span>双阶防作弊演练</span>
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)', marginRight: 2 }}>年级阶梯：</span>
            {GRADE_OPTIONS.map((g) => (
              <button
                key={g.id}
                type="button"
                className={`btn btn-sm ${gradeBand === g.id ? 'btn-emerald' : 'btn-secondary'}`}
                onClick={() => handleSwitchGrade(g.id)}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* MODE 1: CONCEPT MICRO-LESSONS */}
      {mode === 'lessons' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
              gap: 14,
            }}
          >
            {conceptCards.map((card) => {
              const isGradeMatch = card.gradeBand === gradeBand;
              return (
                <div key={card.id} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                    <span className={`tag ${meta.tagClass}`}>{card.chapter}</span>
                    {isGradeMatch && <span className="tag tag-emerald">当前年级推荐</span>}
                  </div>
                  <h3 style={{ fontSize: 17, margin: 0 }}>{card.title}</h3>
                  <div className="formula-pill" style={{ marginTop: 0 }}>
                    核心法则：{card.formula}
                  </div>
                  <div className="panel-inset" style={{ fontSize: 13, color: 'var(--text-secondary)', padding: '10px 12px' }}>
                    <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 5 }}>
                      <Compass size={13} color={meta.accentColor} /> 战术类比
                    </div>
                    {card.tacticalAnalogy}
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--accent-amber)' }}>
                    <strong>避坑要点：</strong>
                    {card.keyTrap}
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    <strong>实战例析：</strong>
                    {card.workedExample}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="panel" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>微课复盘完毕？开启 {meta.label} 90+ 双阶认证演练</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                满分 100 分，达到 90 分且零极速盲选即可计入 90+ 真实力认证并解锁：{meta.unlockTarget}
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary"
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
        <div className="panel" style={{ maxWidth: 860, margin: '0 auto', width: '100%' }}>
          {/* Live Telemetry & Score Strip */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              marginBottom: 14,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className={`tag ${meta.tagClass}`}>{q.chapter}</span>
              <span className="tag tag-amber">{q.tacticalTag}</span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 13, color: 'var(--text-muted)' }}>
                任务 {idx + 1} / {questions.length}
              </span>
              <span className="tag tag-cyan" style={{ fontFamily: 'var(--font-mono)' }}>
                当前得分 {liveScore} / 100
              </span>
              <span className={`tag ${integrityClean ? 'tag-emerald' : 'tag-crimson'}`}>
                {integrityClean ? <ShieldCheck size={13} /> : <ShieldAlert size={13} />}
                {integrityClean ? '诚信监控正常' : `极速盲选 x${fastGuessCount}`}
              </span>
            </div>
          </div>

          {/* Anti-Cheat Fast-Guess Alert */}
          {lastFastWarning && (
            <div
              className="killcam-box miss"
              style={{
                marginBottom: 12,
                padding: '10px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 13,
              }}
            >
              <Clock size={16} />
              <span>{lastFastWarning}</span>
            </div>
          )}

          {/* Question Prompt */}
          <div className="panel-inset" style={{ fontSize: 16.5, fontWeight: 700, padding: '18px 16px', lineHeight: 1.6 }}>
            {q.prompt}
          </div>

          {/* 2-Stage Progress Indicator */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 14, marginBottom: 10, flexWrap: 'wrap' }}>
            <span className={`tag ${stage === 1 ? 'tag-amber' : 'tag-emerald'}`}>
              {meta.stage1Title}（+{STAGE1_POINTS} 分）
            </span>
            <ArrowRight size={14} color="var(--text-muted)" />
            <span className={`tag ${stage === 2 ? 'tag-cyan' : 'tag-purple'}`}>
              {meta.stage2Title}（+{STAGE2_POINTS} 分）
            </span>
            <span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 'auto' }}>
              防作弊保护：请独立阅读后再作答（低于 1.8 秒视为盲选）
            </span>
          </div>

          {/* STAGE 1: Principle / Law / Context Lock */}
          {stage === 1 && (
            <div>
              <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--accent-amber)', marginBottom: 10 }}>
                {q.formulaPrompt}
              </div>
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
                        <CheckCircle2 size={16} /> 原理锁定精准！获得 +{STAGE1_POINTS} 分，进入第二阶段精准作答
                      </>
                    ) : (
                      <>
                        <XCircle size={16} /> 原理偏差 · 战术电脑已高亮正确法则，请依据正确原理完成第二阶段
                      </>
                    )}
                  </div>
                  <div style={{ marginTop: 12 }}>
                    <button type="button" className="btn btn-primary btn-sm" onClick={handleAdvanceToStage2}>
                      <span>进入{meta.stage2Title}</span>
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STAGE 2: Final Answer */}
          {stage === 2 && (
            <div>
              <div className="formula-pill" style={{ marginBottom: 10 }}>
                已锁定原理：{q.formulaOptions[q.formulaAnswerIndex]}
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
                      ? `精准命中！+${STAGE2_POINTS} 分，+600 星盾币已入库`
                      : '解算偏移 · 战术解析已就绪'}
                  </div>
                  <div className="formula-pill">核心脉络：{q.formulaSummary}</div>
                  <div style={{ fontSize: 13.5, marginTop: 6, color: 'var(--text-secondary)' }}>
                    {q.explanation}
                  </div>
                  <div style={{ marginTop: 12 }}>
                    <button type="button" className="btn btn-primary btn-sm" onClick={handleNextQuestion}>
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
        <div className="panel" style={{ maxWidth: 720, margin: '0 auto', width: '100%', textAlign: 'center', padding: 28 }}>
          {certifiedThisRun ? (
            <ShieldCheck size={48} color="var(--accent-emerald)" />
          ) : liveScore >= 90 && !integrityClean ? (
            <ShieldAlert size={48} color="var(--accent-crimson, #f43f5e)" />
          ) : (
            <Award size={48} color="var(--accent-amber)" />
          )}

          <h2 style={{ fontSize: 25, marginTop: 10 }}>
            {certifiedThisRun
              ? `${meta.label} 90+ 真实力认证达成！`
              : liveScore >= 90 && !integrityClean
                ? '得分达标，但触发防作弊拦截'
                : `${meta.label}双阶演练完成`}
          </h2>

          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              gap: 10,
              flexWrap: 'wrap',
              margin: '14px 0',
            }}
          >
            <span className="tag tag-cyan" style={{ fontFamily: 'var(--font-mono)', fontSize: 13 }}>
              综合得分：{liveScore} / 100
            </span>
            <span className="tag tag-amber">
              <Coins size={13} /> 赏金：+{earnedCoins.toLocaleString()} 星盾币
            </span>
            <span className={`tag ${integrityClean ? 'tag-emerald' : 'tag-crimson'}`}>
              {integrityClean ? '诚信校验通过（0 盲选）' : `极速盲选标记：${fastGuessCount} 次`}
            </span>
          </div>

          <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, margin: '6px 0 14px' }}>
            阶段一原理锁定正确 <strong>{correctStep1Count} / {questions.length}</strong> 题，
            阶段二精准作答正确 <strong>{correctStep2Count} / {questions.length}</strong> 题。
          </p>

          {certifiedThisRun && (
            <div className="panel-inset" style={{ fontSize: 13.5, color: 'var(--accent-emerald)', marginBottom: 16 }}>
              <Sparkles size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              已授予 {meta.label} 90+ 认证宝石并同步解锁战区资产资格：<strong>{meta.unlockTarget}</strong>！
            </div>
          )}

          {liveScore >= 90 && !integrityClean && (
            <div className="panel-inset" style={{ fontSize: 13.5, color: 'var(--accent-amber)', marginBottom: 16 }}>
              <ShieldAlert size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              本次存在低于 1.8 秒的极速点击，系统已暂扣 90+ 认证资格。请放慢节奏独立审题，再刷一轮即可拿证！
            </div>
          )}

          {liveScore < 90 && (
            <div className="panel-inset" style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginBottom: 16 }}>
              距离 90+ 认证仅差 {90 - liveScore} 分！建议先查看「精讲微课」巩固避坑要点，再开启全新随机参数演练。
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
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
  );
}
