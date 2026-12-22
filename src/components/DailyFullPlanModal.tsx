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
import { isWeChatMpLearningMode, sanitizeTacticalCopyForMp } from '../utils/mpCompliance';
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
  {
    color: string;
    badge: string;
    label: string;
    subtitle: string;
    actionLabel: string;
    icon: typeof BookOpen;
  }
> = {
  vocab: {
    color: '#38bdf8',
    badge: '词弹',
    label: '词弹补给',
    subtitle: '进入 3D 靶场或苍穹突围，精准点射目标词弹充能武器库',
    actionLabel: '前往词弹靶场',
    icon: BookOpen,
  },
  grammar: {
    color: '#e5a93c',
    badge: '构装',
    label: '战术构装',
    subtitle: '破解星区战术构装密令，强化重装突破与高能爆发伤害',
    actionLabel: '前往构装特训',
    icon: Wrench,
  },
  listening: {
    color: '#2dd48a',
    badge: '声呐',
    label: '声呐侦听',
    subtitle: '监听前线英伦/星域语音讯号，一键锁定精准空投坐标',
    actionLabel: '前往声呐电台',
    icon: Headphones,
  },
  cloze: {
    color: '#fb923c',
    badge: '密文',
    label: '密文补全',
    subtitle: '根据战地上下文逻辑还原残缺加密情报，连击破盾加分',
    actionLabel: '前往密文破译',
    icon: Puzzle,
  },
  reading: {
    color: '#7dd3fc',
    badge: '解译',
    label: '情报解译',
    subtitle: '快速扫描战区档案核心线索，锁定敌方高价值金库动向',
    actionLabel: '前往情报解译',
    icon: FileText,
  },
  writing: {
    color: '#f43f5e',
    badge: '电报',
    label: '战地电报',
    subtitle: '拼装地道战地通讯电报，赢取全队士气与高阶星盾币奖励',
    actionLabel: '前往电报站',
    icon: PenTool,
  },
};

const STAGE_BAND_GAME_LABELS: Record<MatchedRegionCurriculum['stageBand'], string> = {
  primary: '初级探索星区',
  junior: '进阶突破星区',
  senior: '巅峰统帅星区',
};

function inferRepresentativeGrade(stageBand: MatchedRegionCurriculum['stageBand']): number {
  if (stageBand === 'primary') return 5;
  if (stageBand === 'senior') return 11;
  return 8;
}

function formatChildTierTag(gradeLabel: string, stageBand: MatchedRegionCurriculum['stageBand']): string {
  const cnDigits: Record<string, number> = {
    一: 1,
    二: 2,
    三: 3,
    四: 4,
    五: 5,
    六: 6,
    七: 7,
    八: 8,
    九: 9,
  };
  let level = inferRepresentativeGrade(stageBand);
  if (gradeLabel.includes('高一')) level = 10;
  else if (gradeLabel.includes('高二')) level = 11;
  else if (gradeLabel.includes('高三')) level = 12;
  else {
    const match = gradeLabel.match(/([一二三四五六七八九])年级/);
    if (match && cnDigits[match[1]]) level = cnDigits[match[1]];
  }
  const half = gradeLabel.includes('下') ? '下' : '上';
  return `Lv.${level}${half} 星区`;
}

function sanitizeChildPlanCopy(raw: string): string {
  const base = raw
    .replace(/期末考试\s*\+?\s*国际高中突击|期末\s*\+?\s*国际高中突击|期末考试|期末/g, '赛季巅峰冲榜')
    .replace(/国际高中/g, '巅峰星区')
    .replace(/本地真题|过往真题|海淀真题|海淀卷|真题/g, '星域特训情报')
    .replace(/考前突击冲刺|考前突击|突击/g, '极速冲榜')
    .replace(/中考|高考|模拟考|考试|考纲|考情/g, '赛季闯关')
    .replace(/错题黑名单|历史错题|错题/g, '暗影悬赏')
    .replace(/人教版|外研版|译林版|沪教版|北师大版|冀教版|教材/g, '专属星域频道')
    .replace(/全科/g, '六维行动')
    .replace(/语法/g, '战术构装')
    .replace(/完形填空|完形/g, '密文补全')
    .replace(/阅读理解|阅读/g, '情报解译')
    .replace(/听力理解|听力/g, '声呐侦听')
    .replace(/作文|写作/g, '战地电报')
    .replace(/复习/g, '弹道复盘')
    .replace(/预习/g, '前哨侦察');
  if (!isWeChatMpLearningMode()) return base;
  return sanitizeTacticalCopyForMp(
    base
      .replace(/赛季巅峰冲榜|极速冲榜|冲榜/g, '高效词汇强化节奏')
      .replace(/赛季闯关/g, '词汇情景强化')
      .replace(/暗影悬赏/g, '难点词汇巩固')
  );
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
  const mpLearning = isWeChatMpLearningMode();
  const [goalDraft, setGoalDraft] = useState<string | null>(null);
  const [daysDraft, setDaysDraft] = useState<string | null>(null);
  const [showSampleExam, setShowSampleExam] = useState(false);
  const [sampleIndex, setSampleIndex] = useState(0);
  const [samplePicked, setSamplePicked] = useState<number | null>(null);

  const displayedGoal = goalDraft ?? sanitizeChildPlanCopy(profile.sprintGoalLabel);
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
  const childTierTag = formatChildTierTag(currentGradeLabel, matchedRegion.stageBand);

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
    const trimmedGoal = displayedGoal.trim() || '30天赛季巅峰冲榜';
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
                {isSprint ? '极速冲榜行动中心' : '今日星域巡航清单'}
              </span>
              <span className="tag tag-cyan" style={{ fontFamily: 'var(--font-mono)' }}>
                <ShieldCheck size={12} /> 专属星域情报已同步
              </span>
            </div>
            <h2 style={{ fontSize: 18, color: '#f8fafc', marginTop: 6 }}>
              今日星域行动清单 ({plan.completedCount}/{plan.totalCount})
            </h2>
          </div>
          <button
            id="btn-close-daily-full-plan"
            type="button"
            className="hud-icon-btn"
            style={{ minWidth: 42, minHeight: 42 }}
            onClick={() => {
              SFX.click();
              onClose();
            }}
            aria-label="关闭今日星域行动清单"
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
          {/* 1. Star-Sector Coordinates & Live Intel Challenge Banner */}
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
                <span className="tag tag-amber" style={{ fontFamily: 'var(--font-mono)' }}>
                  {childTierTag}
                </span>
                <span
                  className="tag"
                  style={{
                    background: 'rgba(255,255,255,0.06)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {STAGE_BAND_GAME_LABELS[matchedRegion.stageBand]}
                </span>
              </div>

              {activeSample && (
                <button
                  id="btn-toggle-local-exam-sample"
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ minHeight: 40, fontSize: 12, padding: '6px 11px' }}
                  onClick={() => {
                    SFX.click();
                    setShowSampleExam((prev) => !prev);
                  }}
                >
                  <Target size={13} />
                  <span>星域特训情报 ({sampleQuestions.length}关)</span>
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
                  当前行动频道
                </div>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: '#eef2f6' }}>
                  {childTierTag} · 专属星域频道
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
                  星域战备节奏
                </div>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--accent-amber)' }}>
                  {isSprint ? '极速冲榜 · 双倍战力推进' : '常规巡航 · 六维均衡养成'}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                  完成 6 项星域行动即可签收 +1,500 星盾币满勤空投
                </div>
              </div>
            </div>

            {/* Expandable Interactive Special Intel Challenge Drawer */}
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
                    <span className="tag tag-amber">特训情报解码</span>
                    <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>
                      {locationDisplay} · 专属关卡
                    </span>
                  </div>
                  {sampleQuestions.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ minHeight: 38, fontSize: 11.5, padding: '4px 10px' }}
                      onClick={() => {
                        SFX.click();
                        setSampleIndex((i) => (i + 1) % sampleQuestions.length);
                        setSamplePicked(null);
                      }}
                    >
                      换一道特训情报 ({(sampleIndex % sampleQuestions.length) + 1}/{sampleQuestions.length})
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
                      borderCol = 'rgba(245, 158, 11, 0.8)';
                      bg = 'rgba(245, 158, 11, 0.16)';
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
                            SFX.ricochet();
                          }
                        }}
                        style={{
                          textAlign: 'left',
                          padding: '9px 10px',
                          minHeight: 42,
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
                          : 'rgba(21, 32, 50, 0.94)',
                      border: `1px solid ${
                        samplePicked === activeSample.answerIndex
                          ? 'rgba(45, 212, 138, 0.4)'
                          : 'rgba(245, 158, 11, 0.48)'
                      }`,
                      borderLeft:
                        samplePicked === activeSample.answerIndex
                          ? undefined
                          : '3px solid #f59e0b',
                      fontSize: 12.2,
                      lineHeight: 1.5,
                      color: '#eef2f6',
                    }}
                  >
                    <div>
                      <strong>
                        {samplePicked === activeSample.answerIndex ? '精准破译！' : '弹道校准：'}
                      </strong>
                      {sanitizeChildPlanCopy(activeSample.explanation)}
                    </div>
                    <div style={{ color: '#fde68a', marginTop: 3 }}>
                      战术解码要点：{sanitizeChildPlanCopy(activeSample.examTip)}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 2. Cruise vs Blitz Mode Switcher */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: 10,
              }}
            >
              {/* Cruise Mode Card */}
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
                    <Compass size={16} /> {mpLearning ? '每日均衡记忆节奏' : '常规巡航模式'}
                  </span>
                  {!isSprint && <span className="tag tag-emerald">当前生效</span>}
                </div>
                <span style={{ fontSize: 12.2, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                  {mpLearning
                    ? '每天 25–35 分钟六维均衡记忆（词核 10 · 构装 5 · 声呐/密文/解译各 3 · 表达 1），轻松积累地道表达。'
                    : '每天 25–35 分钟六维均衡巡航（词弹 10 · 构装 5 · 声呐/密文/解译各 3 · 电报 1），稳步攀升星域段位。'}
                </span>
              </button>

              {/* Blitz Mode Card */}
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
                    <Flame size={16} /> {mpLearning ? '高效词汇强化节奏' : '极速冲榜模式'}
                  </span>
                  {isSprint && (
                    <span className="tag tag-amber">{mpLearning ? '高效强化中' : '极速冲榜中'}</span>
                  )}
                </div>
                <span style={{ fontSize: 12.2, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                  {mpLearning
                    ? '高效词汇强化：六维记忆加量（词核 20 · 构装 10 · 声呐/密文/解译各 6 · 表达 1）+ 优先巩固高频难点词！'
                    : '高能冲段加速：六维任务加倍（词弹 20 · 构装 10 · 声呐/密文/解译各 6 · 电报 1）+ 优先补齐前置能量与清零暗影悬赏！'}
                </span>
              </button>
            </div>

            {/* Blitz Countdown & Season Goal Editor */}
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
                      {mpLearning ? '阶段计划天数与词汇目标' : '赛季倒计时与冲榜目标'}
                    </strong>
                    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                      {SPRINT_DAY_PRESETS.map((d) => (
                        <button
                          key={d}
                          type="button"
                          className={`btn btn-sm ${
                            profile.sprintDaysLeft === d ? 'btn-primary' : 'btn-secondary'
                          }`}
                          style={{ minHeight: 38, padding: '4px 10px', fontSize: 11.5 }}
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
                      {mpLearning ? '计划天数' : '倒计时'}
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
                    placeholder={mpLearning ? '例如：30天高效词汇强化计划' : '例如：30天赛季巅峰冲榜'}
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
                    style={{ minHeight: 40 }}
                    onClick={handleCommitSprintConfig}
                  >
                    保存赛季目标
                  </button>
                  {pendingBounties > 0 && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      style={{ minHeight: 40 }}
                      onClick={() => handleJump('bounty')}
                    >
                      <Zap size={13} /> 清剿 {pendingBounties} 项暗影悬赏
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
                    {sanitizeChildPlanCopy(plan.sprintCatchupNote)}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 3. 6-Mission Daily Action Checklist */}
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
                  {mpLearning
                    ? '今日六维词汇记忆清单（词核 · 构装 · 声呐 · 密文 · 解译 · 表达）'
                    : '今日六维星域任务（词弹 · 构装 · 声呐 · 密文 · 解译 · 电报）'}
                </strong>
                <span
                  className={`tag ${plan.allDone ? 'tag-emerald' : 'tag-amber'}`}
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {plan.completedCount} / {plan.totalCount} 项完成 ({overallPct}%)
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
                {mpLearning ? `今日专注记忆 ${todayActiveMinutes} 分钟` : `今日在线行动 ${todayActiveMinutes} 分钟`}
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
                const cardLabel = mpLearning ? sanitizeTacticalCopyForMp(meta.label) : meta.label;
                const cardBadge = mpLearning ? sanitizeTacticalCopyForMp(meta.badge) : meta.badge;
                const cardSubtitle = mpLearning ? sanitizeTacticalCopyForMp(meta.subtitle) : meta.subtitle;
                const cardActionLabel = mpLearning ? sanitizeTacticalCopyForMp(meta.actionLabel) : meta.actionLabel;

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
                              {cardLabel}
                            </div>
                          </div>
                        </div>

                        {item.done ? (
                          <span className="tag tag-emerald" style={{ flexShrink: 0 }}>
                            <CheckCircle2 size={12} /> 已完成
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
                            {cardBadge}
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
                        {cardSubtitle}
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
                        style={{ width: '100%', minHeight: 40, justifyContent: 'center', fontSize: 12.2 }}
                        onClick={() => handleJump(item.targetTab)}
                      >
                        {item.done
                          ? mpLearning
                            ? '继续强化 →'
                            : '继续出击 →'
                          : mpLearning
                            ? `开始强化 · ${cardActionLabel} →`
                            : `出击行动 · ${cardActionLabel} →`}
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
                  ? '今日六维满勤空投已签收！'
                  : plan.allDone
                    ? '今日六维行动全部完成，空投已就绪！'
                    : `再完成 ${plan.totalCount - plan.completedCount} 项行动即可解锁今日满勤空投`}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                奖励内容：+1,500 星盾币 + 战术道具补给（解锁全部六维战力）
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
                  minHeight: 42,
                }}
                onClick={handleClaimClick}
              >
                <Sparkles size={16} /> 领取今日满勤空投（+1,500 币 + 战术道具补给）
              </button>
            ) : (
              <button
                id="btn-jump-next-pending-skill"
                type="button"
                className="btn btn-emerald"
                style={{ minHeight: 42 }}
                onClick={() => handleJump(firstPendingItem.targetTab)}
              >
                <Zap size={15} /> 执行下一项行动：{SKILL_META[firstPendingItem.id].actionLabel}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
