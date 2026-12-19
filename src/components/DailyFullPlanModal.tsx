import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  FileText,
  Flame,
  Gift,
  Headphones,
  MapPin,
  PenTool,
  Puzzle,
  ShieldCheck,
  Sparkles,
  Target,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  computeDailyFullPlan,
  getLocalPastExamQuestions,
  type DailySkillTaskItem,
  type MatchedRegionCurriculum,
  type StudentRegionStudyProfile,
  type StudyMode,
} from '../data/regionCurriculumMap';
import type { NavTab, PlayerState } from '../types/game';
import { SFX } from '../utils/sound';

export interface DailyFullPlanModalProps {
  state: PlayerState;
  profile: StudentRegionStudyProfile;
  matchedRegion: MatchedRegionCurriculum;
  currentGradeLabel: string;
  todayKey: string;
  onUpdateProfile: (next: StudentRegionStudyProfile) => void;
  onJumpToTab: (tab: NavTab) => void;
  onClaimDailyFullReward: () => void;
  onClose: () => void;
}

const SPRINT_DAY_PRESETS = [15, 30, 45, 60] as const;

const SKILL_META: Record<
  DailySkillTaskItem['id'],
  { color: string; badge: string; icon: typeof BookOpen }
> = {
  vocab: { color: '#38bdf8', badge: '词汇', icon: BookOpen },
  grammar: { color: '#e5a93c', badge: '语法', icon: Wrench },
  listening: { color: '#2dd48a', badge: '听力', icon: Headphones },
  cloze: { color: '#fb923c', badge: '完形', icon: Puzzle },
  reading: { color: '#7dd3fc', badge: '阅读', icon: FileText },
  writing: { color: '#f43f5e', badge: '写作', icon: PenTool },
};

const STAGE_BAND_LABELS: Record<MatchedRegionCurriculum['stageBand'], string> = {
  primary: '小学阶段（1–6年级）',
  junior: '初中阶段（7–9年级）',
  senior: '高中阶段（10–12年级）',
};

function inferRepresentativeGrade(stageBand: MatchedRegionCurriculum['stageBand']): number {
  if (stageBand === 'primary') return 5;
  if (stageBand === 'senior') return 11;
  return 8;
}

export function DailyFullPlanModal({
  state,
  profile,
  matchedRegion,
  currentGradeLabel,
  todayKey,
  onUpdateProfile,
  onJumpToTab,
  onClaimDailyFullReward,
  onClose,
}: DailyFullPlanModalProps) {
  const [goalDraft, setGoalDraft] = useState<string | null>(null);
  const [daysDraft, setDaysDraft] = useState<string | null>(null);
  const [showSampleExam, setShowSampleExam] = useState(false);
  const [sampleIndex, setSampleIndex] = useState(0);
  const [samplePicked, setSamplePicked] = useState<number | null>(null);

  const displayedGoal = goalDraft ?? profile.sprintGoalLabel;
  const displayedDays = daysDraft ?? String(profile.sprintDaysLeft);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const plan = useMemo(
    () => computeDailyFullPlan(state, profile, todayKey),
    [state, profile, todayKey]
  );

  const sampleQuestions = useMemo(
    () => getLocalPastExamQuestions(matchedRegion, inferRepresentativeGrade(matchedRegion.stageBand)),
    [matchedRegion]
  );

  const activeSample = sampleQuestions[sampleIndex % Math.max(1, sampleQuestions.length)];

  const todayActiveMinutes = Math.floor((state.dailyLogs[todayKey]?.activeSeconds ?? 0) / 60);
  const pendingBounties = useMemo(
    () => (state.wrongBounties || []).filter((b) => !b.defeated).length,
    [state.wrongBounties]
  );
  const overallPct = Math.round((plan.completedCount / Math.max(1, plan.totalCount)) * 100);
  const firstPendingItem = plan.items.find((item) => !item.done) ?? plan.items[0];
  const isSprint = profile.studyMode === 'sprint';

  const handleSwitchMode = (nextMode: StudyMode) => {
    if (nextMode === profile.studyMode) return;
    SFX.click();
    onUpdateProfile({
      ...profile,
      studyMode: nextMode,
    });
  };

  const handleSetSprintDays = (days: number) => {
    const clamped = Math.max(1, Math.min(180, Math.round(days)));
    SFX.click();
    setDaysDraft(null);
    onUpdateProfile({
      ...profile,
      studyMode: 'sprint',
      sprintDaysLeft: clamped,
    });
  };

  const handleCommitSprintConfig = () => {
    const parsed = Number.parseInt(displayedDays, 10);
    const clamped = Number.isFinite(parsed)
      ? Math.max(1, Math.min(180, parsed))
      : profile.sprintDaysLeft;
    const trimmedGoal = displayedGoal.trim() || '期末 + 国际高中突击';
    setDaysDraft(null);
    setGoalDraft(null);
    if (clamped !== profile.sprintDaysLeft || trimmedGoal !== profile.sprintGoalLabel) {
      SFX.click();
      onUpdateProfile({
        ...profile,
        sprintDaysLeft: clamped,
        sprintGoalLabel: trimmedGoal,
      });
    }
  };

  const handleJump = (tab: NavTab) => {
    SFX.click();
    onJumpToTab(tab);
    onClose();
  };

  const handleClaimClick = () => {
    if (!plan.allDone || plan.rewardClaimedToday) return;
    SFX.pickup('legendary');
    onClaimDailyFullReward();
  };

  const locationDisplay = matchedRegion.districtName.includes('其他区县')
    ? `${matchedRegion.province === matchedRegion.cityName ? '' : `${matchedRegion.province} · `}${matchedRegion.cityName}`
    : `${matchedRegion.province === matchedRegion.cityName ? '' : `${matchedRegion.province} · `}${matchedRegion.cityName} · ${matchedRegion.districtName}`;

  return (
    <div className="wpicker-backdrop" onClick={onClose}>
      <div
        id="daily-full-plan-modal"
        className="wpicker-modal"
        style={{
          width: 'min(920px, 100%)',
          maxHeight: 'min(92dvh, 860px)',
          borderColor: isSprint
            ? 'rgba(229, 169, 60, 0.58)'
            : 'rgba(45, 212, 138, 0.52)',
          padding: '16px 18px',
          gap: 12,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="wpicker-header">
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
              <span className={`tag ${isSprint ? 'tag-amber' : 'tag-emerald'}`}>
                {isSprint ? <Flame size={12} /> : <Compass size={12} />}
                {isSprint ? '考前突击冲刺司令部' : '每日全科稳步作战表'}
              </span>
              <span className="tag tag-cyan" style={{ fontFamily: 'var(--font-mono)' }}>
                <ShieldCheck size={12} /> 已锁定本地区专属教材与过往真题库
              </span>
            </div>
            <h2 style={{ fontSize: 18, color: '#f8fafc', marginTop: 6 }}>
              每日六维全科英语计划 · 区域教材与真题精准对齐
            </h2>
          </div>
          <button
            id="btn-close-daily-full-plan"
            type="button"
            className="hud-icon-btn"
            onClick={() => {
              SFX.click();
              onClose();
            }}
            aria-label="关闭每日全科计划"
          >
            <X size={16} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div
          style={{
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            paddingRight: 2,
          }}
        >
          {/* 1. Region + Auto-Matched Official Textbook & Local Past-Exam Blueprint Banner */}
          <div
            className="panel-inset"
            style={{
              padding: '12px 14px',
              display: 'flex',
              flexDirection: 'column',
              gap: 9,
              borderColor: 'rgba(56, 189, 248, 0.36)',
              background:
                'linear-gradient(135deg, rgba(14, 34, 52, 0.72) 0%, rgba(14, 18, 23, 0.96) 100%)',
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
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    fontSize: 14,
                    fontWeight: 800,
                    color: '#f8fafc',
                  }}
                >
                  <MapPin size={15} color="var(--accent-cyan)" />
                  {locationDisplay}
                </span>
                <span className="tag tag-amber">{currentGradeLabel}</span>
                <span
                  className="tag"
                  style={{
                    background: 'rgba(255,255,255,0.06)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {STAGE_BAND_LABELS[matchedRegion.stageBand]}
                </span>
              </div>

              {activeSample && (
                <button
                  id="btn-toggle-local-exam-sample"
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: 12, padding: '5px 10px' }}
                  onClick={() => {
                    SFX.click();
                    setShowSampleExam((prev) => !prev);
                  }}
                >
                  <Target size={13} />
                  <span>本地区真题样题 ({sampleQuestions.length}题)</span>
                  {showSampleExam ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                </button>
              )}
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: 8,
              }}
            >
              <div
                style={{
                  padding: '8px 10px',
                  borderRadius: 8,
                  background: 'rgba(11, 14, 17, 0.62)',
                  border: '1px solid var(--border-hairline)',
                }}
              >
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 2 }}>
                  自动匹配官方同步教材
                </div>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: '#eef2f6' }}>
                  {matchedRegion.editionDisplayName}
                </div>
              </div>
              <div
                style={{
                  padding: '8px 10px',
                  borderRadius: 8,
                  background: 'rgba(11, 14, 17, 0.62)',
                  border: '1px solid var(--border-hairline)',
                }}
              >
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 2 }}>
                  专属过往真题库与考纲
                </div>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--accent-amber)' }}>
                  {matchedRegion.pastExamTag}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                  {matchedRegion.examProfileName}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {matchedRegion.examHighlights.map((hl) => (
                <span
                  key={hl}
                  className="tag"
                  style={{
                    background: 'rgba(56, 189, 248, 0.1)',
                    border: '1px solid rgba(56, 189, 248, 0.24)',
                    color: '#bae6fd',
                    fontSize: 11.5,
                    fontWeight: 500,
                  }}
                >
                  {hl}
                </span>
              ))}
            </div>

            {/* Expandable Interactive Local Past-Exam Sample Drawer */}
            {showSampleExam && activeSample && (
              <div
                style={{
                  marginTop: 4,
                  padding: '10px 12px',
                  borderRadius: 9,
                  background: 'rgba(9, 13, 19, 0.9)',
                  border: '1px solid rgba(229, 169, 60, 0.35)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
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
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span className="tag tag-amber">{activeSample.skillTag}</span>
                    <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>
                      {activeSample.yearSource}
                    </span>
                  </div>
                  {sampleQuestions.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ fontSize: 11.5, padding: '3px 9px' }}
                      onClick={() => {
                        SFX.click();
                        setSampleIndex((i) => (i + 1) % sampleQuestions.length);
                        setSamplePicked(null);
                      }}
                    >
                      换一道本地真题 ({(sampleIndex % sampleQuestions.length) + 1}/{sampleQuestions.length})
                    </button>
                  )}
                </div>

                <div
                  style={{
                    fontSize: 13.2,
                    color: '#f8fafc',
                    lineHeight: 1.55,
                    whiteSpace: 'pre-line',
                    fontWeight: 600,
                  }}
                >
                  {activeSample.prompt}
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                    gap: 6,
                  }}
                >
                  {activeSample.options.map((opt, idx) => {
                    const isSelected = samplePicked === idx;
                    const isCorrectOpt = idx === activeSample.answerIndex;
                    const showResult = samplePicked !== null;
                    let borderCol = 'var(--border-strong)';
                    let bg = 'rgba(26, 33, 42, 0.85)';
                    if (showResult && isCorrectOpt) {
                      borderCol = 'rgba(45, 212, 138, 0.8)';
                      bg = 'rgba(16, 185, 129, 0.18)';
                    } else if (showResult && isSelected && !isCorrectOpt) {
                      borderCol = 'rgba(229, 72, 77, 0.8)';
                      bg = 'rgba(229, 72, 77, 0.18)';
                    }

                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          setSamplePicked(idx);
                          if (idx === activeSample.answerIndex) {
                            SFX.hit(1);
                          } else {
                            SFX.damage();
                          }
                        }}
                        style={{
                          textAlign: 'left',
                          padding: '7px 10px',
                          borderRadius: 7,
                          border: `1px solid ${borderCol}`,
                          background: bg,
                          color: '#eef2f6',
                          fontSize: 12.8,
                          fontWeight: 600,
                        }}
                      >
                        {String.fromCharCode(65 + idx)}. {opt}
                      </button>
                    );
                  })}
                </div>

                {samplePicked !== null && (
                  <div
                    style={{
                      padding: '8px 10px',
                      borderRadius: 7,
                      background:
                        samplePicked === activeSample.answerIndex
                          ? 'rgba(45, 212, 138, 0.12)'
                          : 'rgba(229, 72, 77, 0.12)',
                      border: `1px solid ${
                        samplePicked === activeSample.answerIndex
                          ? 'rgba(45, 212, 138, 0.4)'
                          : 'rgba(229, 72, 77, 0.45)'
                      }`,
                      fontSize: 12.2,
                      lineHeight: 1.5,
                      color: '#eef2f6',
                    }}
                  >
                    <div>
                      <strong>
                        {samplePicked === activeSample.answerIndex ? '答对了！' : '注意复盘：'}
                      </strong>
                      {activeSample.explanation}
                    </div>
                    <div style={{ color: '#fde68a', marginTop: 3 }}>
                      本地考情要点：{activeSample.examTip}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 2. Daily vs Sprint Mode Switcher + Sprint Config */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: 10,
              }}
            >
              {/* Daily Mode Card */}
              <button
                id="mode-card-daily"
                type="button"
                onClick={() => handleSwitchMode('daily')}
                style={{
                  textAlign: 'left',
                  padding: '12px 14px',
                  borderRadius: 10,
                  border: !isSprint
                    ? '1.5px solid rgba(45, 212, 138, 0.8)'
                    : '1px solid var(--border-strong)',
                  background: !isSprint
                    ? 'linear-gradient(135deg, rgba(16, 84, 58, 0.42), rgba(14, 18, 23, 0.94))'
                    : 'rgba(19, 24, 30, 0.82)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 5,
                  transition: 'border-color 0.15s ease',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      fontWeight: 800,
                      fontSize: 14.5,
                      color: !isSprint ? '#2dd48a' : '#eef2f6',
                    }}
                  >
                    <Compass size={16} /> 日常稳步模式
                  </span>
                  {!isSprint && <span className="tag tag-emerald">当前生效</span>}
                </div>
                <span style={{ fontSize: 12.2, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                  每天 25–35 分钟全科均衡推进（词 10 · 语法 5 · 听/完/阅各 3 · 写 1），稳扎稳打养成英语习惯。
                </span>
              </button>

              {/* Sprint Mode Card */}
              <button
                id="mode-card-sprint"
                type="button"
                onClick={() => handleSwitchMode('sprint')}
                style={{
                  textAlign: 'left',
                  padding: '12px 14px',
                  borderRadius: 10,
                  border: isSprint
                    ? '1.5px solid rgba(229, 169, 60, 0.85)'
                    : '1px solid var(--border-strong)',
                  background: isSprint
                    ? 'linear-gradient(135deg, rgba(120, 66, 12, 0.45), rgba(14, 18, 23, 0.94))'
                    : 'rgba(19, 24, 30, 0.82)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 5,
                  transition: 'border-color 0.15s ease',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      fontWeight: 800,
                      fontSize: 14.5,
                      color: isSprint ? '#e5a93c' : '#eef2f6',
                    }}
                  >
                    <Flame size={16} /> 考前突击冲刺模式
                  </span>
                  {isSprint && <span className="tag tag-amber">突击冲刺中</span>}
                </div>
                <span style={{ fontSize: 12.2, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                  针对期末/中考/国际高中考前抢分：六维题量加倍（词 20 · 语法 10 · 听/完/阅各 6 · 写 1）+ 优先跨年级补漏与错题清零！
                </span>
              </button>
            </div>

            {/* Sprint Countdown & Goal Editor */}
            {isSprint && (
              <div
                className="panel-inset"
                style={{
                  padding: '11px 13px',
                  borderColor: 'rgba(229, 169, 60, 0.42)',
                  background:
                    'linear-gradient(135deg, rgba(84, 46, 10, 0.34), rgba(14, 18, 23, 0.95))',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 9,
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
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                    <CalendarClock size={15} color="var(--accent-amber)" />
                    <strong style={{ fontSize: 13.5, color: '#fde68a' }}>
                      突击倒计时与冲刺目标配置
                    </strong>
                    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                      {SPRINT_DAY_PRESETS.map((d) => (
                        <button
                          key={d}
                          type="button"
                          className={`btn btn-sm ${
                            profile.sprintDaysLeft === d ? 'btn-primary' : 'btn-secondary'
                          }`}
                          style={{ padding: '3px 8px', fontSize: 11.5 }}
                          onClick={() => handleSetSprintDays(d)}
                        >
                          {d}天
                        </button>
                      ))}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <label
                      htmlFor="sprint-days-input"
                      style={{ fontSize: 12, color: 'var(--text-secondary)' }}
                    >
                      倒计时
                    </label>
                    <input
                      id="sprint-days-input"
                      type="number"
                      min={1}
                      max={180}
                      value={displayedDays}
                      onChange={(e) => setDaysDraft(e.target.value)}
                      onBlur={handleCommitSprintConfig}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleCommitSprintConfig();
                      }}
                      style={{
                        width: 64,
                        padding: '4px 8px',
                        borderRadius: 6,
                        background: 'var(--bg-base)',
                        border: '1px solid var(--border-strong)',
                        fontFamily: 'var(--font-mono)',
                        fontSize: 12.5,
                        color: '#f8fafc',
                      }}
                    />
                    <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>天</span>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <input
                    id="sprint-goal-input"
                    type="text"
                    value={displayedGoal}
                    maxLength={40}
                    onChange={(e) => setGoalDraft(e.target.value)}
                    onBlur={handleCommitSprintConfig}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleCommitSprintConfig();
                    }}
                    placeholder="例如：30天期末考试 + 国际高中突击"
                    style={{
                      flex: '1 1 220px',
                      minWidth: 0,
                      padding: '6px 10px',
                      borderRadius: 7,
                      background: 'var(--bg-base)',
                      border: '1px solid var(--border-strong)',
                      fontSize: 13,
                      color: '#eef2f6',
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handleCommitSprintConfig}
                  >
                    保存突击目标
                  </button>
                  {pendingBounties > 0 && (
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => handleJump('bounty')}
                    >
                      <Zap size={13} /> 清剿 {pendingBounties} 道黑名单错题
                    </button>
                  )}
                </div>

                {plan.sprintCatchupNote && (
                  <div
                    style={{
                      fontSize: 12.2,
                      color: '#fef3c7',
                      lineHeight: 1.5,
                      padding: '7px 10px',
                      borderRadius: 7,
                      background: 'rgba(11, 14, 17, 0.52)',
                      borderLeft: '3px solid var(--accent-amber)',
                    }}
                  >
                    {plan.sprintCatchupNote}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 3. 6-Skill Full Daily Checklist */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <strong style={{ fontSize: 14.5, color: '#f8fafc' }}>
                  今日英语六维全科清单（听 · 说 · 读 · 写 · 词 · 语法全覆盖）
                </strong>
                <span
                  className={`tag ${plan.allDone ? 'tag-emerald' : 'tag-amber'}`}
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {plan.completedCount} / {plan.totalCount} 项达标 ({overallPct}%)
                </span>
              </div>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  fontFamily: 'var(--font-mono)',
                }}
              >
                <Clock size={13} color="var(--accent-cyan)" />
                今日有效专注 {todayActiveMinutes} 分钟
              </span>
            </div>

            <div className="progress-track" style={{ height: 8 }}>
              <div
                className={`progress-fill ${plan.allDone ? '' : 'progress-fill-amber'}`}
                style={{ width: `${Math.max(4, overallPct)}%` }}
              />
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(255px, 1fr))',
                gap: 9,
              }}
            >
              {plan.items.map((item) => {
                const meta = SKILL_META[item.id];
                const Icon = meta.icon;
                const pct = Math.min(100, Math.round((item.current / Math.max(1, item.target)) * 100));

                return (
                  <div
                    key={item.id}
                    id={`daily-skill-card-${item.id}`}
                    className="panel-inset"
                    style={{
                      padding: '11px 12px',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 8,
                      borderColor: item.done
                        ? 'rgba(45, 212, 138, 0.52)'
                        : 'var(--border-hairline)',
                      background: item.done
                        ? 'linear-gradient(135deg, rgba(16, 78, 54, 0.3), rgba(14, 18, 23, 0.94))'
                        : 'rgba(17, 22, 29, 0.88)',
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 6,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                          <span
                            style={{
                              width: 28,
                              height: 28,
                              borderRadius: 7,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              background: `${meta.color}20`,
                              border: `1px solid ${meta.color}55`,
                              color: meta.color,
                              flexShrink: 0,
                            }}
                          >
                            <Icon size={15} />
                          </span>
                          <div style={{ minWidth: 0 }}>
                            <div
                              style={{
                                fontSize: 13.5,
                                fontWeight: 800,
                                color: '#f8fafc',
                                lineHeight: 1.25,
                              }}
                            >
                              {item.label}
                            </div>
                          </div>
                        </div>

                        {item.done ? (
                          <span className="tag tag-emerald" style={{ flexShrink: 0 }}>
                            <CheckCircle2 size={12} /> 已达标
                          </span>
                        ) : (
                          <span
                            className="tag"
                            style={{
                              flexShrink: 0,
                              background: `${meta.color}1e`,
                              color: meta.color,
                              fontFamily: 'var(--font-mono)',
                            }}
                          >
                            {meta.badge}
                          </span>
                        )}
                      </div>

                      <div
                        style={{
                          fontSize: 12,
                          color: 'var(--text-secondary)',
                          lineHeight: 1.45,
                        }}
                      >
                        {item.subtitle}
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                      <div>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            fontSize: 11.8,
                            marginBottom: 4,
                            fontFamily: 'var(--font-mono)',
                          }}
                        >
                          <span style={{ color: 'var(--text-muted)' }}>今日进度</span>
                          <span
                            style={{
                              fontWeight: 800,
                              color: item.done ? 'var(--accent-emerald)' : meta.color,
                            }}
                          >
                            {item.current} / {item.target} ({pct}%)
                          </span>
                        </div>
                        <div className="progress-track" style={{ height: 7 }}>
                          <div
                            className={`progress-fill ${item.done ? '' : 'progress-fill-amber'}`}
                            style={{
                              width: `${pct}%`,
                              background: item.done ? undefined : meta.color,
                            }}
                          />
                        </div>
                      </div>

                      <button
                        id={`btn-daily-jump-${item.id}`}
                        type="button"
                        className={`btn btn-sm ${item.done ? 'btn-secondary' : 'btn-primary'}`}
                        style={{ width: '100%', justifyContent: 'center', fontSize: 12.2 }}
                        onClick={() => handleJump(item.targetTab)}
                      >
                        {item.done ? '继续巩固 →' : `立即去练 · ${item.actionLabel} →`}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* 4. Bottom Full-Attendance Airdrop CTA */}
        <div
          style={{
            flexShrink: 0,
            paddingTop: 10,
            borderTop: '1px solid var(--border-hairline)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0, flex: '1 1 240px' }}>
            <span
              style={{
                width: 34,
                height: 34,
                borderRadius: 9,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: plan.allDone
                  ? 'rgba(250, 204, 21, 0.2)'
                  : 'rgba(229, 169, 60, 0.12)',
                border: '1px solid rgba(229, 169, 60, 0.45)',
                color: 'var(--accent-amber)',
                flexShrink: 0,
              }}
            >
              {plan.rewardClaimedToday ? <Award size={18} color="var(--accent-emerald)" /> : <Gift size={18} />}
            </span>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 13.5, fontWeight: 800, color: '#f8fafc' }}>
                {plan.rewardClaimedToday
                  ? '今日六维全科满勤空投已签收！'
                  : plan.allDone
                    ? '今日六维全科全部达标，空投已就绪！'
                    : `再完成 ${plan.totalCount - plan.completedCount} 项即可解锁今日全科满勤空投`}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                奖励内容：+1,500 星盾币 + 战术道具补给（保持六维均衡提分）
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            {plan.rewardClaimedToday ? (
              <span
                className="tag tag-emerald"
                style={{ padding: '8px 14px', fontSize: 13, fontWeight: 800 }}
              >
                <CheckCircle2 size={15} /> 今日满勤空投已领取
              </span>
            ) : plan.allDone ? (
              <button
                id="btn-claim-daily-full-reward"
                type="button"
                className="btn btn-primary"
                style={{
                  background: 'linear-gradient(135deg, #facc15 0%, #f59e0b 55%, #fb923c 100%)',
                  color: '#0b0e11',
                  fontWeight: 900,
                  boxShadow: '0 0 24px rgba(250, 204, 21, 0.55)',
                  padding: '10px 16px',
                }}
                onClick={handleClaimClick}
              >
                <Sparkles size={16} /> 领取今日全科满勤空投（+1,500 币 + 战术道具补给）
              </button>
            ) : (
              <button
                id="btn-jump-next-pending-skill"
                type="button"
                className="btn btn-emerald"
                onClick={() => handleJump(firstPendingItem.targetTab)}
              >
                <Zap size={15} /> 去攻克下一项：{firstPendingItem.actionLabel}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
