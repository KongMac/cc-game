import { useEffect, useMemo, useState, type ComponentType } from 'react';
import {
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  MapPin,
  X,
} from 'lucide-react';
import {
  IconBolt,
  IconBook,
  IconCheck,
  IconChevronRight,
  IconCrate,
  IconCrosshair,
  IconFlame,
  IconHeadphones,
  IconPen,
  IconPostcard,
  IconShield,
  IconStarlight,
  IconTrophy,
  type UiIconProps,
} from './UiIcons';
import { getSprintGrammarSummary } from '../data/grammarMasteryEngine';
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
import { getActiveAccountId } from '../utils/storage';

export interface DailyFullPlanModalProps {
  accountId?: string;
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
    dotColor: string;
    badge: string;
    label: string;
    subtitle: string;
    actionLabel: string;
    icon: ComponentType<UiIconProps>;
  }
> = {
  vocab: {
    dotColor: '#38BDF8',
    badge: '词弹',
    label: '词弹补给',
    subtitle: '进入 3D 靶场或苍穹突围，精准点射目标词弹充能武器库',
    actionLabel: '前往词弹靶场',
    icon: IconBook,
  },
  grammar: {
    dotColor: '#E2B86B',
    badge: '构装',
    label: '战术构装',
    subtitle: '破解星区战术构装密令，强化重装突破与高能爆发伤害',
    actionLabel: '前往构装特训',
    icon: IconBolt,
  },
  listening: {
    dotColor: '#2DD48A',
    badge: '声呐',
    label: '声呐侦听',
    subtitle: '监听前线英伦/星域语音讯号，一键锁定精准空投坐标',
    actionLabel: '前往声呐电台',
    icon: IconHeadphones,
  },
  cloze: {
    dotColor: '#E2B86B',
    badge: '密文',
    label: '密文补全',
    subtitle: '根据战地上下文逻辑还原残缺加密情报，连击破盾加分',
    actionLabel: '前往密文破译',
    icon: IconCrate,
  },
  reading: {
    dotColor: '#38BDF8',
    badge: '解译',
    label: '情报解译',
    subtitle: '快速扫描战区档案核心线索，锁定敌方高价值金库动向',
    actionLabel: '前往情报解译',
    icon: IconPostcard,
  },
  writing: {
    dotColor: '#CBD4E1',
    badge: '电报',
    label: '战地电报',
    subtitle: '拼装地道战地通讯电报，赢取全队士气与高阶星盾币奖励',
    actionLabel: '前往电报站',
    icon: IconPen,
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
  accountId,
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
  const resolvedAccountId = accountId || getActiveAccountId() || 'default';
  const grammarSummary = useMemo(
    () => getSprintGrammarSummary(resolvedAccountId),
    [resolvedAccountId]
  );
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
    const trimmedGoal = displayedGoal.trim() || (mpLearning ? '30天高效词汇强化计划' : '30天赛季巅峰冲榜');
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

  const nextActionLabel = mpLearning
    ? sanitizeTacticalCopyForMp(SKILL_META[firstPendingItem.id].actionLabel)
    : SKILL_META[firstPendingItem.id].actionLabel;

  return (
    <div className="wpicker-backdrop" onClick={onClose}>
      <div
        id="daily-full-plan-modal"
        className="wpicker-modal"
        style={{
          width: 'min(920px, 100%)',
          maxHeight: 'min(92dvh, 860px)',
          background: '#0D1119',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          padding: '18px 20px',
          gap: 14,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header (90/8/2 Matte Restraint) */}
        <div className="wpicker-header">
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
              <span
                className="tag"
                style={{
                  background: 'rgba(226, 184, 107, 0.11)',
                  border: '1px solid rgba(226, 184, 107, 0.28)',
                  color: '#F0CF8E',
                }}
              >
                {isSprint ? <IconFlame size={12} /> : <Compass size={12} />}
                {isSprint
                  ? mpLearning
                    ? '高效词汇强化节奏'
                    : '极速冲榜行动中心'
                  : mpLearning
                    ? '每日均衡记忆节奏'
                    : '今日星域巡航清单'}
              </span>
              <span
                className="tag"
                style={{
                  fontFamily: 'var(--font-mono)',
                  background: 'rgba(255, 255, 255, 0.04)',
                  border: '1px solid rgba(255, 255, 255, 0.09)',
                  color: '#9AA6B8',
                }}
              >
                <IconShield size={12} color="#38BDF8" /> 专属星域情报已同步
              </span>
            </div>
            <h2 style={{ fontSize: 19, color: '#F4F6FA', marginTop: 6 }}>
              {mpLearning ? '今日情景词汇记忆清单' : '今日星域行动清单'} ({plan.completedCount}/{plan.totalCount})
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
            gap: 14,
            paddingRight: 2,
          }}
        >
          {/* 0. Sprint Mode Mandatory 20-Stage Pre-8A & 8A Grammar Gate */}
          {isSprint && (
            <div
              id="daily-sprint-grammar-gate"
              className="panel-inset"
              style={{
                padding: '13px 15px',
                display: 'flex',
                flexDirection: 'column',
                gap: 9,
                background: '#10151E',
                border: grammarSummary.isAllPre8aAnd8aComplete
                  ? '1px solid rgba(45, 212, 138, 0.36)'
                  : '1px solid rgba(226, 184, 107, 0.36)',
                borderLeft: grammarSummary.isAllPre8aAnd8aComplete
                  ? '3px solid #2DD48A'
                  : '3px solid #E2B86B',
                borderRadius: 12,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <IconBook
                    size={15}
                    color={grammarSummary.isAllPre8aAnd8aComplete ? '#2DD48A' : '#E2B86B'}
                  />
                  <strong style={{ fontSize: 13.8, color: '#F4F6FA' }}>
                    突击全通前置：八上及之前 20 阶语法已完成 {grammarSummary.clearedCount} /{' '}
                    {grammarSummary.totalModules}
                  </strong>
                  <span
                    className={`tag ${grammarSummary.isAllPre8aAnd8aComplete ? 'tag-emerald' : 'tag-amber'}`}
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {grammarSummary.percent}%
                  </span>
                </div>
                <button
                  id="btn-daily-jump-grammar-sprint"
                  type="button"
                  className="btn btn-outline-gold btn-sm"
                  style={{ minHeight: 38, padding: '5px 12px', fontSize: 12 }}
                  onClick={() => handleJump('grammar')}
                >
                  <IconBook size={13} />
                  <span>
                    {grammarSummary.isAllPre8aAnd8aComplete
                      ? '进入语法构装巩固'
                      : '前往语法构装补齐'}
                  </span>
                  <IconChevronRight size={13} />
                </button>
              </div>
              <div className="progress-track" style={{ height: 6 }}>
                <div
                  className={`progress-fill ${grammarSummary.isAllPre8aAnd8aComplete ? '' : 'progress-fill-amber'}`}
                  style={{
                    width: `${Math.max(4, grammarSummary.percent)}%`,
                    background: grammarSummary.isAllPre8aAnd8aComplete ? '#2DD48A' : '#E2B86B',
                  }}
                />
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                {grammarSummary.bands.map((b) => (
                  <span
                    key={b.band}
                    className="tag"
                    style={{
                      fontSize: 11,
                      fontFamily: 'var(--font-mono)',
                      background: 'rgba(255, 255, 255, 0.04)',
                      border: '1px solid rgba(255, 255, 255, 0.09)',
                      color: b.cleared >= b.total ? '#2DD48A' : '#CBD4E1',
                    }}
                  >
                    {b.label} {b.cleared}/{b.total}
                  </span>
                ))}
                {!grammarSummary.isAllPre8aAnd8aComplete && grammarSummary.nextRecommendedModule && (
                  <span style={{ fontSize: 11.5, color: '#9AA6B8' }}>
                    下一推荐：{grammarSummary.nextRecommendedModule.gradeLabel} ·{' '}
                    {grammarSummary.nextRecommendedModule.title}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* 1. Star-Sector Coordinates & Live Intel Challenge Banner (Calm Matte Surface) */}
          <div
            className="panel-inset"
            style={{
              padding: '13px 15px',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              background: '#10151E',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: 12,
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
                    fontWeight: 700,
                    color: '#F4F6FA',
                  }}
                >
                  <MapPin size={14} color="#E2B86B" />
                  {locationDisplay}
                </span>
                <span
                  className="tag"
                  style={{
                    fontFamily: 'var(--font-mono)',
                    background: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid rgba(255, 255, 255, 0.09)',
                    color: '#F4F6FA',
                  }}
                >
                  {childTierTag}
                </span>
                <span
                  style={{
                    fontSize: 12,
                    color: '#647287',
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
                  style={{ minHeight: 40, fontSize: 12, padding: '6px 12px' }}
                  onClick={() => {
                    SFX.click();
                    setShowSampleExam((prev) => !prev);
                  }}
                >
                  <IconCrosshair size={13} />
                  <span>星域特训情报 ({sampleQuestions.length}关)</span>
                  {showSampleExam ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                </button>
              )}
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: 9,
              }}
            >
              <div
                style={{
                  padding: '9px 12px',
                  borderRadius: 9,
                  background: '#0C1018',
                  border: '1px solid rgba(255, 255, 255, 0.06)',
                }}
              >
                <div style={{ fontSize: 11.5, color: '#647287', marginBottom: 2 }}>当前行动频道</div>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: '#F4F6FA' }}>
                  {childTierTag} · 专属星域频道
                </div>
              </div>
              <div
                style={{
                  padding: '9px 12px',
                  borderRadius: 9,
                  background: '#0C1018',
                  border: '1px solid rgba(255, 255, 255, 0.06)',
                }}
              >
                <div style={{ fontSize: 11.5, color: '#647287', marginBottom: 2 }}>
                  {mpLearning ? '今日记忆节奏' : '星域战备节奏'}
                </div>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: '#F0CF8E' }}>
                  {isSprint
                    ? mpLearning
                      ? '高效强化 · 双倍词量巩固'
                      : '极速冲榜 · 双倍战力推进'
                    : mpLearning
                      ? '均衡记忆 · 六维稳步积累'
                      : '常规巡航 · 六维均衡养成'}
                </div>
                <div style={{ fontSize: 11.5, color: '#9AA6B8', marginTop: 2 }}>
                  {mpLearning
                    ? '完成 6 项情景词汇任务即可领取 +1,500 星能点满勤奖励'
                    : '完成 6 项星域行动即可签收 +1,500 星盾币满勤空投'}
                </div>
              </div>
            </div>

            {/* Expandable Interactive Special Intel Challenge Drawer (with A/B/C/D Keycaps) */}
            {showSampleExam && activeSample && (
              <div
                style={{
                  marginTop: 4,
                  padding: '12px 14px',
                  borderRadius: 10,
                  background: '#0C1018',
                  border: '1px solid rgba(255, 255, 255, 0.09)',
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
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span
                      className="tag"
                      style={{
                        background: 'rgba(226, 184, 107, 0.12)',
                        color: '#F0CF8E',
                        border: '1px solid rgba(226, 184, 107, 0.28)',
                      }}
                    >
                      特训情报解码
                    </span>
                    <span style={{ fontSize: 12, color: '#9AA6B8', fontWeight: 600 }}>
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
                    fontSize: 13.8,
                    color: '#F4F6FA',
                    lineHeight: 1.6,
                    whiteSpace: 'pre-line',
                    fontWeight: 600,
                  }}
                >
                  {activeSample.prompt}
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                    gap: 8,
                  }}
                >
                  {activeSample.options.map((opt, idx) => {
                    const isSelected = samplePicked === idx;
                    const isCorrectOpt = idx === activeSample.answerIndex;
                    const showResult = samplePicked !== null;
                    let borderCol = 'rgba(255, 255, 255, 0.09)';
                    let bg = '#131924';
                    if (showResult && isCorrectOpt) {
                      borderCol = 'rgba(45, 212, 138, 0.72)';
                      bg = 'rgba(45, 212, 138, 0.12)';
                    } else if (showResult && isSelected && !isCorrectOpt) {
                      borderCol = 'rgba(226, 184, 107, 0.72)';
                      bg = 'rgba(226, 184, 107, 0.12)';
                    }

                    return (
                      <button
                        key={opt}
                        type="button"
                        className="v13-option-btn"
                        onClick={() => {
                          setSamplePicked(idx);
                          if (idx === activeSample.answerIndex) {
                            SFX.hit(1);
                          } else {
                            SFX.ricochet();
                          }
                        }}
                        style={{
                          padding: '9px 11px',
                          minHeight: 44,
                          borderColor: borderCol,
                          background: bg,
                          fontSize: 13,
                        }}
                      >
                        <span className="opt-keycap">{String.fromCharCode(65 + idx)}</span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>

                {samplePicked !== null && (
                  <div
                    style={{
                      padding: '9px 12px',
                      borderRadius: 8,
                      background: '#10151E',
                      border: '1px solid rgba(255, 255, 255, 0.08)',
                      borderLeft:
                        samplePicked === activeSample.answerIndex
                          ? '2.5px solid #2dd48a'
                          : '2.5px solid #E2B86B',
                      fontSize: 12.2,
                      lineHeight: 1.55,
                      color: '#CBD4E1',
                    }}
                  >
                    <div>
                      <strong style={{ color: '#F4F6FA' }}>
                        {samplePicked === activeSample.answerIndex ? '精准破译：' : '弹道校准：'}
                      </strong>
                      {sanitizeChildPlanCopy(activeSample.explanation)}
                    </div>
                    <div style={{ color: '#F0CF8E', marginTop: 3 }}>
                      战术解码要点：{sanitizeChildPlanCopy(activeSample.examTip)}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 2. Cruise vs Blitz Mode Switcher (Restrained 90/8/2 Carbon + Gold Active Rim) */}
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
                  padding: '13px 15px',
                  borderRadius: 10,
                  border: !isSprint
                    ? '1px solid rgba(226, 184, 107, 0.55)'
                    : '1px solid rgba(255, 255, 255, 0.08)',
                  background: !isSprint ? '#161D2A' : '#10151E',
                  boxShadow: !isSprint ? 'inset 0 1px 0 rgba(255, 245, 215, 0.14)' : 'none',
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
                      gap: 7,
                      fontWeight: 700,
                      fontSize: 14.5,
                      color: !isSprint ? '#F0CF8E' : '#F4F6FA',
                    }}
                  >
                    <Compass size={15} /> {mpLearning ? '每日均衡记忆节奏' : '常规巡航模式'}
                  </span>
                  {!isSprint && (
                    <span
                      className="tag"
                      style={{
                        background: 'rgba(226, 184, 107, 0.12)',
                        color: '#F0CF8E',
                        border: '1px solid rgba(226, 184, 107, 0.3)',
                      }}
                    >
                      当前生效
                    </span>
                  )}
                </div>
                <span style={{ fontSize: 12.2, color: '#9AA6B8', lineHeight: 1.5 }}>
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
                  padding: '13px 15px',
                  borderRadius: 10,
                  border: isSprint
                    ? '1px solid rgba(226, 184, 107, 0.55)'
                    : '1px solid rgba(255, 255, 255, 0.08)',
                  background: isSprint ? '#161D2A' : '#10151E',
                  boxShadow: isSprint ? 'inset 0 1px 0 rgba(255, 245, 215, 0.14)' : 'none',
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
                      gap: 7,
                      fontWeight: 700,
                      fontSize: 14.5,
                      color: isSprint ? '#F0CF8E' : '#F4F6FA',
                    }}
                  >
                    <IconFlame size={15} /> {mpLearning ? '高效词汇强化节奏' : '极速冲榜模式'}
                  </span>
                  {isSprint && (
                    <span
                      className="tag"
                      style={{
                        background: 'rgba(226, 184, 107, 0.12)',
                        color: '#F0CF8E',
                        border: '1px solid rgba(226, 184, 107, 0.3)',
                      }}
                    >
                      {mpLearning ? '高效强化中' : '极速冲榜中'}
                    </span>
                  )}
                </div>
                <span style={{ fontSize: 12.2, color: '#9AA6B8', lineHeight: 1.5 }}>
                  {mpLearning
                    ? '高效词汇强化：六维记忆加量（词核 20 · 构装 10 · 声呐/密文/解译各 6 · 表达 1）+ 优先巩固高频难点词！'
                    : '高能冲段加速：六维任务加倍（词弹 20 · 构装 10 · 声呐/密文/解译各 6 · 电报 1）+ 优先补齐前置能量与清零暗影悬赏！'}
                </span>
              </button>
            </div>

            {/* Blitz Countdown & Season Goal Editor (Neutral Carbon + Segmented Days) */}
            {isSprint && (
              <div
                className="panel-inset"
                style={{
                  padding: '12px 14px',
                  background: '#10151E',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  borderRadius: 10,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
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
                    <CalendarClock size={15} color="#E2B86B" />
                    <strong style={{ fontSize: 13.5, color: '#F4F6FA' }}>
                      {mpLearning ? '阶段计划天数与词汇目标' : '赛季倒计时与冲榜目标'}
                    </strong>
                    <div
                      className="parent-segmented"
                      style={{
                        display: 'inline-flex',
                        gap: 2,
                        padding: 2,
                        borderRadius: 8,
                        background: '#080B10',
                        border: '1px solid rgba(255, 255, 255, 0.07)',
                      }}
                    >
                      {SPRINT_DAY_PRESETS.map((d) => {
                        const active = profile.sprintDaysLeft === d;
                        return (
                          <button
                            key={d}
                            type="button"
                            style={{
                              minHeight: 34,
                              padding: '4px 10px',
                              borderRadius: 6,
                              border: active ? '1px solid rgba(226, 184, 107, 0.32)' : '1px solid transparent',
                              background: active ? '#20293A' : 'transparent',
                              color: active ? '#F0CF8E' : '#9AA6B8',
                              fontSize: 11.5,
                              fontWeight: active ? 700 : 500,
                              cursor: 'pointer',
                            }}
                            onClick={() => handleSetSprintDays(d)}
                          >
                            {d}天
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <label htmlFor="sprint-days-input" style={{ fontSize: 12, color: '#9AA6B8' }}>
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
                        padding: '5px 8px',
                        borderRadius: 7,
                        background: '#0C1018',
                        border: '1px solid rgba(255, 255, 255, 0.1)',
                        fontFamily: 'var(--font-mono)',
                        fontSize: 12.5,
                        color: '#F4F6FA',
                      }}
                    />
                    <span style={{ fontSize: 12, color: '#9AA6B8' }}>天</span>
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
                      padding: '7px 10px',
                      borderRadius: 8,
                      background: '#0C1018',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                      fontSize: 13,
                      color: '#F4F6FA',
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ minHeight: 40 }}
                    onClick={handleCommitSprintConfig}
                  >
                    {mpLearning ? '保存计划目标' : '保存赛季目标'}
                  </button>
                  {pendingBounties > 0 && (
                    <button
                      type="button"
                      className="btn btn-outline-gold btn-sm"
                      style={{ minHeight: 40 }}
                      onClick={() => handleJump('bounty')}
                    >
                      <IconBolt size={13} />
                      {mpLearning ? `巩固 ${pendingBounties} 项难点词` : `清剿 ${pendingBounties} 项暗影悬赏`}
                    </button>
                  )}
                </div>

                {plan.sprintCatchupNote && (
                  <div
                    style={{
                      fontSize: 12.2,
                      color: '#CBD4E1',
                      lineHeight: 1.55,
                      padding: '8px 11px',
                      borderRadius: 8,
                      background: '#0C1018',
                      borderLeft: '2.5px solid #E2B86B',
                    }}
                  >
                    {sanitizeChildPlanCopy(plan.sprintCatchupNote)}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 3. 6-Mission Daily Action Checklist (90/8/2 Neutral Cards + Matte Graphite Jump Buttons) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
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
                <strong style={{ fontSize: 14.5, color: '#F4F6FA' }}>
                  {mpLearning
                    ? '今日六维词汇记忆清单（词核 · 构装 · 声呐 · 密文 · 解译 · 表达）'
                    : '今日六维星域任务（词弹 · 构装 · 声呐 · 密文 · 解译 · 电报）'}
                </strong>
                <span
                  className="tag"
                  style={{
                    fontFamily: 'var(--font-mono)',
                    background: plan.allDone ? 'rgba(45, 212, 138, 0.12)' : 'rgba(255, 255, 255, 0.05)',
                    border: plan.allDone
                      ? '1px solid rgba(45, 212, 138, 0.32)'
                      : '1px solid rgba(255, 255, 255, 0.09)',
                    color: plan.allDone ? '#2dd48a' : '#CBD4E1',
                  }}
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
                  color: '#9AA6B8',
                  fontFamily: 'var(--font-mono)',
                }}
              >
                <Clock size={13} color="#647287" />
                {mpLearning ? `今日专注记忆 ${todayActiveMinutes} 分钟` : `今日在线行动 ${todayActiveMinutes} 分钟`}
              </span>
            </div>

            <div className="progress-track" style={{ height: 6 }}>
              <div
                className={`progress-fill ${plan.allDone ? '' : 'progress-fill-amber'}`}
                style={{ width: `${Math.max(4, overallPct)}%` }}
              />
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(255px, 1fr))',
                gap: 10,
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
                      padding: '13px 14px',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 10,
                      borderRadius: 11,
                      border: item.done
                        ? '1px solid rgba(45, 212, 138, 0.34)'
                        : '1px solid rgba(255, 255, 255, 0.08)',
                      background: '#10151E',
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 6,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                          <span
                            style={{
                              width: 30,
                              height: 30,
                              borderRadius: 8,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              background: '#161D2A',
                              border: '1px solid rgba(255, 255, 255, 0.09)',
                              color: item.done ? '#2DD48A' : '#E2B86B',
                              flexShrink: 0,
                            }}
                          >
                            <Icon size={15} />
                          </span>
                          <div style={{ minWidth: 0 }}>
                            <div
                              style={{
                                fontSize: 13.8,
                                fontWeight: 700,
                                color: '#F4F6FA',
                                lineHeight: 1.25,
                              }}
                            >
                              {cardLabel}
                            </div>
                          </div>
                        </div>

                        {item.done ? (
                          <span
                            className="tag"
                            style={{
                              flexShrink: 0,
                              background: 'rgba(45, 212, 138, 0.12)',
                              color: '#2DD48A',
                              border: '1px solid rgba(45, 212, 138, 0.3)',
                            }}
                          >
                            <IconCheck size={11} /> 已完成
                          </span>
                        ) : (
                          <span
                            className="tag"
                            style={{
                              flexShrink: 0,
                              background: 'rgba(255, 255, 255, 0.04)',
                              border: '1px solid rgba(255, 255, 255, 0.08)',
                              color: '#9AA6B8',
                              fontFamily: 'var(--font-mono)',
                              gap: 5,
                            }}
                          >
                            <span
                              style={{
                                width: 6,
                                height: 6,
                                borderRadius: '50%',
                                background: meta.dotColor,
                              }}
                            />
                            {cardBadge}
                          </span>
                        )}
                      </div>

                      <div
                        style={{
                          fontSize: 12,
                          color: '#9AA6B8',
                          lineHeight: 1.5,
                        }}
                      >
                        {cardSubtitle}
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            fontSize: 11.5,
                            marginBottom: 4,
                            fontFamily: 'var(--font-mono)',
                          }}
                        >
                          <span style={{ color: '#647287' }}>今日进度</span>
                          <span
                            style={{
                              fontWeight: 700,
                              color: item.done ? '#2DD48A' : '#CBD4E1',
                            }}
                          >
                            {item.current} / {item.target} ({pct}%)
                          </span>
                        </div>
                        <div className="progress-track" style={{ height: 5 }}>
                          <div
                            className={`progress-fill ${item.done ? '' : 'progress-fill-amber'}`}
                            style={{
                              width: `${pct}%`,
                              background: item.done ? '#2DD48A' : '#E2B86B',
                            }}
                          />
                        </div>
                      </div>

                      {/* All 6 card actions unified to calm matte graphite .btn-secondary */}
                      <button
                        id={`btn-daily-jump-${item.id}`}
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ width: '100%', minHeight: 40, justifyContent: 'space-between', fontSize: 12.2, padding: '6px 12px' }}
                        onClick={() => handleJump(item.id === 'grammar' ? 'grammar' : item.targetTab)}
                      >
                        <span>
                          {item.done
                            ? mpLearning
                              ? '继续强化'
                              : '继续出击'
                            : cardActionLabel}
                        </span>
                        <IconChevronRight size={14} color={item.done ? '#647287' : '#E2B86B'} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* 4. Bottom Full-Attendance CTA — The SINGLE Champagne-Gold Primary Action in Modal */}
        <div
          style={{
            flexShrink: 0,
            paddingTop: 12,
            borderTop: '1px solid rgba(255, 255, 255, 0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: '1 1 240px' }}>
            <span
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: plan.allDone ? 'rgba(226, 184, 107, 0.14)' : '#161D2A',
                border: plan.allDone
                  ? '1px solid rgba(226, 184, 107, 0.36)'
                  : '1px solid rgba(255, 255, 255, 0.09)',
                color: plan.rewardClaimedToday ? '#2DD48A' : '#E2B86B',
                flexShrink: 0,
              }}
            >
              {plan.rewardClaimedToday ? <IconTrophy size={18} /> : <IconCrate size={18} />}
            </span>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 13.5, fontWeight: 700, color: '#F4F6FA' }}>
                {plan.rewardClaimedToday
                  ? mpLearning
                    ? '今日六维满勤奖励已签收'
                    : '今日六维满勤空投已签收'
                  : plan.allDone
                    ? mpLearning
                      ? '今日六维词汇任务全部达标，奖励已就绪'
                      : '今日六维行动全部完成，空投已就绪'
                    : `再完成 ${plan.totalCount - plan.completedCount} 项行动即可解锁今日满勤奖励`}
              </div>
              <div style={{ fontSize: 12, color: '#9AA6B8' }}>
                {mpLearning
                  ? '奖励内容：+1,500 星能点 + 能量补给包'
                  : '奖励内容：+1,500 星盾币 + 战术道具补给（解锁全部六维战力）'}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            {plan.rewardClaimedToday ? (
              <span
                className="tag tag-emerald"
                style={{ padding: '8px 14px', fontSize: 13, fontWeight: 700 }}
              >
                <IconCheck size={14} /> 今日满勤已领取
              </span>
            ) : plan.allDone ? (
              <button
                id="btn-claim-daily-full-reward"
                type="button"
                className="btn btn-primary"
                style={{ padding: '10px 18px', minHeight: 44 }}
                onClick={handleClaimClick}
              >
                <IconStarlight size={15} />
                {mpLearning
                  ? '领取今日满勤奖励（+1,500 星能点）'
                  : '领取今日满勤空投（+1,500 币 + 道具补给）'}
              </button>
            ) : (
              <button
                id="btn-jump-next-pending-skill"
                type="button"
                className="btn btn-primary"
                style={{ padding: '10px 18px', minHeight: 44 }}
                onClick={() =>
                  handleJump(
                    firstPendingItem.id === 'grammar' ? 'grammar' : firstPendingItem.targetTab
                  )
                }
              >
                <IconBolt size={15} /> 执行下一项：{nextActionLabel}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
