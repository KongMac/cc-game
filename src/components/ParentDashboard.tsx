import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Lock,
  Mic,
  RotateCcw,
  Save,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trophy,
  Upload,
} from 'lucide-react';
import { ParentCurriculumPanel } from './CurriculumSelectorModal';
import { ParentMembershipPanel } from './ParentMembershipPanel';
import { ParentRewardVault } from './ParentRewardVault';
import {
  evaluateTournamentPhases,
  getDifficultyTuning,
  getGamePlayMixProfile,
  loadTournamentState,
  updateParentExamConfig,
  type CombatDifficultyId,
  type ParentExamConfig,
  type PassScoreThreshold,
  type TournamentProgressState,
} from '../data/examTournamentEngine';
import {
  getActiveVocabForCurriculum,
  getEditionMeta,
  getGradeLabel,
  loadCurriculumSettings,
  saveCurriculumSettings,
  type CurriculumSettings,
} from '../data/k12Curriculum';
import {
  buildParentPraiseTip,
  computeParentReportStats,
  type ParentSubscriptionState,
} from '../data/monetizationCatalog';
import {
  loadRegionStudyProfile,
  type StudentRegionStudyProfile,
} from '../data/regionCurriculumMap';
import {
  loadEcosystemSave,
  saveEcosystemSave,
  type TacticalEcosystemSave,
} from '../data/tacticalEcosystem';
import type { AiSettings, PlayerState, SkillDimension } from '../types/game';
import {
  estimateExamScore,
  generateParentReportMarkdown,
  getActiveAccountId,
  getTodayKey,
} from '../utils/storage';

interface ParentDashboardProps {
  state: PlayerState;
  onUpdateSettings: (patch: Partial<PlayerState>) => void;
  onImportState: (jsonStr: string) => boolean;
  onResetProgress: () => void;
  accountId?: string;
  eco?: TacticalEcosystemSave;
  onUpdateEco?: (next: TacticalEcosystemSave) => void;
  curriculum?: CurriculumSettings;
  onUpdateCurriculum?: (next: CurriculumSettings) => void;
  regionProfile?: StudentRegionStudyProfile;
  onRegionProfileChange?: (next: StudentRegionStudyProfile) => void;
  onSubscriptionChange?: (sub: ParentSubscriptionState) => void;
  tournamentState?: TournamentProgressState;
  onTournamentConfigChange?: (cfg: ParentExamConfig) => void;
}

const DIM_LABELS: Record<SkillDimension, string> = {
  listening: '听力理解与听说（海淀25分）',
  vocab: '词汇3阶默写与拼写',
  grammar: '初一/八上语法与短文填空',
  cloze: '完形填空语境推演（12分）',
  reading: '阅读选择/信息匹配/阅读表达（28分）',
  writing: '三段式书面表达（15分）',
};

const PARENT_SECTION_ANCHORS: { id: string; label: string }[] = [
  { id: 'parent-overview-panel', label: '学情总览' },
  { id: 'parent-exam-controls', label: '战考标准与口语调控' },
  { id: 'parent-curriculum-panel', label: 'K12 年级与教材' },
  { id: 'parent-reward-vault', label: '家长奖励空投' },
  { id: 'parent-membership-panel', label: '微信战报 · 护眼与增值' },
  { id: 'parent-settings-section', label: '基础参数与 AI' },
];

const PASS_SCORE_PILLS: { value: PassScoreThreshold; label: string }[] = [
  { value: 70, label: '70分 基础' },
  { value: 80, label: '80分 良好' },
  { value: 90, label: '90分 严格推荐' },
  { value: 95, label: '95分 学霸' },
];

const DIFFICULTY_PILLS: { value: CombatDifficultyId; label: string }[] = [
  { value: 'relaxed', label: '轻松护航' },
  { value: 'standard', label: '标准战术' },
  { value: 'hardcore', label: '硬核摸金' },
];

export function ParentDashboard({
  state,
  onUpdateSettings,
  onImportState,
  onResetProgress,
  accountId,
  eco,
  onUpdateEco,
  curriculum,
  onUpdateCurriculum,
  regionProfile,
  onSubscriptionChange,
  tournamentState,
  onTournamentConfigChange,
}: ParentDashboardProps) {
  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinErr, setPinErr] = useState('');

  const resolvedAccountId = accountId || getActiveAccountId() || 'default';

  const [localEcoEntry, setLocalEcoEntry] = useState<{
    accountId: string;
    value: TacticalEcosystemSave;
  }>(() => ({
    accountId: resolvedAccountId,
    value: loadEcosystemSave(resolvedAccountId),
  }));

  const [localCurriculumEntry, setLocalCurriculumEntry] = useState<{
    accountId: string;
    value: CurriculumSettings;
  }>(() => ({
    accountId: resolvedAccountId,
    value: loadCurriculumSettings(resolvedAccountId),
  }));

  const [localTournamentEntry, setLocalTournamentEntry] = useState<{
    accountId: string;
    value: TournamentProgressState;
  }>(() => ({
    accountId: resolvedAccountId,
    value: loadTournamentState(resolvedAccountId),
  }));

  const [examConfigToast, setExamConfigToast] = useState('');

  const activeEco =
    eco ??
    (localEcoEntry.accountId === resolvedAccountId
      ? localEcoEntry.value
      : loadEcosystemSave(resolvedAccountId));

  const activeCurriculum =
    curriculum ??
    (localCurriculumEntry.accountId === resolvedAccountId
      ? localCurriculumEntry.value
      : loadCurriculumSettings(resolvedAccountId));

  const activeTournamentState =
    tournamentState ??
    (localTournamentEntry.accountId === resolvedAccountId
      ? localTournamentEntry.value
      : loadTournamentState(resolvedAccountId));

  const activeRegionProfile = useMemo(
    () => regionProfile ?? loadRegionStudyProfile(resolvedAccountId),
    [regionProfile, resolvedAccountId]
  );

  const gradeLabel = useMemo(
    () =>
      getGradeLabel(activeCurriculum.currentGrade, activeCurriculum.currentSemester) || '八年级上册',
    [activeCurriculum.currentGrade, activeCurriculum.currentSemester]
  );

  const handleUpdateEco = (next: TacticalEcosystemSave) => {
    saveEcosystemSave(resolvedAccountId, next);
    setLocalEcoEntry({ accountId: resolvedAccountId, value: next });
    onUpdateEco?.(next);
  };

  const handleUpdateCurriculum = (next: CurriculumSettings) => {
    saveCurriculumSettings(resolvedAccountId, next);
    setLocalCurriculumEntry({ accountId: resolvedAccountId, value: next });
    onUpdateCurriculum?.(next);
  };

  const handleUpdateExamConfig = (patch: Partial<ParentExamConfig>, toastText: string) => {
    const updated = updateParentExamConfig(resolvedAccountId, patch);
    setLocalTournamentEntry({ accountId: resolvedAccountId, value: updated });
    onTournamentConfigChange?.(updated.examConfig);
    setExamConfigToast(toastText);
    window.setTimeout(() => setExamConfigToast(''), 2600);
  };

  // Editable settings
  const [callsign, setCallsign] = useState(state.callsign);
  const [weekdayGoal, setWeekdayGoal] = useState(state.weekdayGoalMinutes);
  const [weekendGoal, setWeekendGoal] = useState(state.weekendGoalMinutes);
  const [newPin, setNewPin] = useState(state.parentPin);
  const [aiCfg, setAiCfg] = useState<AiSettings>(state.aiSettings);
  const [saveToast, setSaveToast] = useState('');
  const [copiedReport, setCopiedReport] = useState(false);

  const activeVocab = useMemo(
    () => getActiveVocabForCurriculum(activeCurriculum),
    [activeCurriculum]
  );
  const tournamentEvaluations = useMemo(
    () =>
      evaluateTournamentPhases(
        state,
        activeTournamentState,
        undefined,
        `${activeRegionProfile.cityName} · ${activeRegionProfile.districtName}`
      ),
    [state, activeTournamentState, activeRegionProfile.cityName, activeRegionProfile.districtName]
  );
  const examMixProfile = useMemo(
    () => getGamePlayMixProfile(activeTournamentState.examConfig),
    [activeTournamentState.examConfig]
  );
  const activeDifficultyTuning = useMemo(
    () => getDifficultyTuning(activeTournamentState.examConfig.combatDifficulty),
    [activeTournamentState.examConfig.combatDifficulty]
  );
  const praiseTip = useMemo(
    () =>
      buildParentPraiseTip(
        computeParentReportStats(state, activeEco, activeRegionProfile, gradeLabel)
      ),
    [state, activeEco, activeRegionProfile, gradeLabel]
  );
  const est = useMemo(() => estimateExamScore(state), [state]);
  const logs = useMemo(
    () => Object.values(state.dailyLogs).sort((a, b) => b.date.localeCompare(a.date)),
    [state.dailyLogs]
  );

  const totalFocusMins = Math.round(
    logs.reduce((acc, l) => acc + l.activeSeconds, 0) / 60
  );
  const todayMins = Math.round((state.dailyLogs[getTodayKey()]?.activeSeconds || 0) / 60);
  const pendingBounties = state.wrongBounties.filter((b) => !b.defeated);

  const handleUnlock = () => {
    if (pinInput.trim() === state.parentPin) {
      setUnlocked(true);
      setPinErr('');
    } else {
      setPinErr('指挥官密码不正确（默认初始密码为 0000）');
    }
  };

  const handleSaveSettings = () => {
    onUpdateSettings({
      callsign: callsign.trim() || 'ALPHA-08',
      weekdayGoalMinutes: Math.max(15, Math.min(240, Number(weekdayGoal) || 60)),
      weekendGoalMinutes: Math.max(30, Math.min(360, Number(weekendGoal) || 120)),
      parentPin: newPin.trim() || '0000',
      aiSettings: aiCfg,
    });
    setSaveToast('设置已保存生效！');
    setTimeout(() => setSaveToast(''), 2500);
  };

  const handleCopyReport = async () => {
    const md = generateParentReportMarkdown(state);
    try {
      await navigator.clipboard.writeText(md);
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 2400);
    } catch {
      // Fallback download
      handleDownloadReport();
    }
  };

  const handleDownloadReport = () => {
    const md = generateParentReportMarkdown(state);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `delta-lexicon-report-${getTodayKey()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportSave = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `delta-lexicon-backup-${getTodayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImportState(String(reader.result || ''));
      setSaveToast(ok ? '存档导入成功！电脑/iPad 进度已同步！' : '存档文件格式无效');
    };
    reader.readAsText(file);
  };

  if (!unlocked) {
    return (
      <div className="panel" style={{ maxWidth: 440, margin: '48px auto', textAlign: 'center', padding: 28 }}>
        <Lock size={38} color="var(--accent-amber)" />
        <h1 style={{ fontSize: 22, marginTop: 10 }}>系统终端配置</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, margin: '6px 0 18px' }}>
          输入管理员 PIN 密码进入战报统计、K12 年级教材设定、家长奖励投放、存档同步与 AI 配置（初始 PIN：0000）。
        </p>
        <input
          id="input-parent-pin"
          type="password"
          className="tactical-input"
          style={{ textAlign: 'center', fontFamily: 'var(--font-mono)', fontSize: 18, letterSpacing: '0.25em' }}
          placeholder="输入 PIN"
          value={pinInput}
          onChange={(e) => setPinInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleUnlock()}
          autoFocus
        />
        {pinErr && <div style={{ color: 'var(--accent-crimson)', fontSize: 12.5, marginTop: 8 }}>{pinErr}</div>}
        <button
          id="btn-unlock-parent"
          type="button"
          className="btn btn-primary"
          style={{ width: '100%', marginTop: 14 }}
          onClick={handleUnlock}
        >
          验证进入终端
        </button>
      </div>
    );
  }

  const fakeMasteryGap = Math.max(0, est.recognizedCount - est.spelledCount);
  const currentEditionMeta = getEditionMeta(activeCurriculum.edition);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="parent-surface" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Calm Section Quick-Jump Bar */}
      <div
        className="panel-inset"
        style={{
          padding: '8px 12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          {PARENT_SECTION_ANCHORS.map((sec) => (
            <button
              key={sec.id}
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => scrollToSection(sec.id)}
              style={{ fontSize: 12, padding: '5px 10px' }}
            >
              {sec.label}
            </button>
          ))}
        </div>
        <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
          {activeRegionProfile.cityName} · {activeRegionProfile.districtName} ·{' '}
          {activeRegionProfile.studyMode === 'sprint'
            ? `考前突击（剩余 ${activeRegionProfile.sprintDaysLeft} 天）`
            : '日常稳步模式'}
        </span>
      </div>

      {/* Executive Telemetry Summary */}
      <div id="parent-overview-panel" className="panel">
        <div className="section-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="tag tag-emerald">
                <ShieldCheck size={12} /> 家长指挥官监控室 · 真实学习遥测（非挂机数据）
              </span>
              <span className="tag tag-cyan">
                {currentEditionMeta.shortName} · {gradeLabel}
              </span>
            </div>
            <h1 style={{ fontSize: 24, marginTop: 6 }}>孩子 30 天期末冲刺学情总览</h1>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleCopyReport}>
              {copiedReport ? <Check size={14} /> : <Copy size={14} />}
              <span>{copiedReport ? '已复制今日错题战报' : '复制早背晚默战报'}</span>
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleDownloadReport}>
              <Download size={14} /> 导出 Markdown 纸条
            </button>
          </div>
        </div>

        <div className="grid-4" style={{ marginTop: 10 }}>
          <div className="panel-inset">
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>预估百分制期末成绩</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 28, fontWeight: 700, color: 'var(--accent-emerald)' }}>
              {est.projected} <span style={{ fontSize: 14, color: 'var(--text-muted)' }}>/100</span>
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>基线 50 分 → 目标 75–85+</div>
          </div>

          <div className="panel-inset">
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>今日真实有效专注</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 28, fontWeight: 700, color: 'var(--accent-amber)' }}>
              {todayMins} <span style={{ fontSize: 14, color: 'var(--text-muted)' }}>分钟</span>
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>累计总专注：{totalFocusMins} 分钟</div>
          </div>

          <div className="panel-inset">
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>单词“真掌握”实拼率</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 28, fontWeight: 700, color: 'var(--accent-cyan)' }}>
              {est.spelledCount}{' '}
              <span style={{ fontSize: 14, color: 'var(--text-muted)' }}>/{activeVocab.length}</span>
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
              浅层认读 {est.recognizedCount} 词（待转实拼：{fakeMasteryGap}）
            </div>
          </div>

          <div className="panel-inset">
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>待清零高危错题</div>
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 28,
                fontWeight: 700,
                color: pendingBounties.length > 0 ? 'var(--accent-crimson)' : 'var(--accent-emerald)',
              }}
            >
              {pendingBounties.length}
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
              已完成实战作文：{state.savedEssays.length} 篇
            </div>
          </div>
        </div>

        {/* Calm Warm-Teal Growth-Mindset Parent Praise Script */}
        <div
          id="parent-praise-tip-card"
          className="panel-inset"
          style={{
            marginTop: 14,
            padding: '11px 14px',
            borderColor: 'rgba(45, 212, 191, 0.36)',
            borderLeft: '3px solid #2dd4bf',
            background: 'rgba(45, 212, 191, 0.08)',
            display: 'flex',
            alignItems: 'flex-start',
            gap: 9,
          }}
        >
          <Sparkles size={16} color="#2dd4bf" style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ fontSize: 13, lineHeight: 1.55 }}>
            <strong style={{ color: '#5eead4' }}>今日 1 句高情商夸奖建议：</strong>
            <span style={{ color: 'var(--text-primary)' }}>{praiseTip}</span>
          </div>
        </div>

        {fakeMasteryGap > 5 && (
          <div
            className="panel-inset"
            style={{
              marginTop: 12,
              padding: '10px 14px',
              borderColor: 'rgba(245, 158, 11, 0.38)',
              borderLeft: '3px solid #f59e0b',
              background: 'rgba(245, 158, 11, 0.09)',
              fontSize: 13,
            }}
          >
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#fde68a' }}>
              <AlertTriangle size={15} /> 教学诊断提醒：
            </strong>
            <span style={{ color: 'var(--text-primary)' }}>
              孩子目前有 {fakeMasteryGap} 个词停留在“看英文选中文”浅层认读，尚未通过「拼写锻造」。建议今晚优先安排 10 分钟词汇军械库拼写特训！
            </span>
          </div>
        )}
      </div>

      {/* Exam-Tournament Blueprint: Passing Score Bar, 3D Difficulty & Guarded Speaking Controls */}
      {(() => {
        const examConfig = activeTournamentState.examConfig;
        const clearedPhasesCount = tournamentEvaluations.filter((e) => e.completed).length;
        const overviewEval = tournamentEvaluations[0];
        const passedUnits = overviewEval?.passedUnitsCount ?? 0;
        const totalUnits = overviewEval?.totalUnitsCount ?? 8;
        const pendingWrongs = overviewEval?.pendingWrongCount ?? 0;
        const examSections = overviewEval?.examSections ?? [];

        return (
          <div
            id="parent-exam-controls"
            className="panel"
            style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            {/* Section Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <Sliders size={18} color="#38bdf8" />
                  <h3 style={{ fontSize: 16 }}>战考合一 · 过关标准、难度与口语调控</h3>
                  <span className="tag tag-amber" style={{ fontSize: 11 }}>
                    ≥{examConfig.passScoreThreshold}分过关
                  </span>
                  <span className="tag tag-cyan" style={{ fontSize: 11 }}>
                    {activeDifficultyTuning.label}
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  家长可随时调节单元测试/阶段竞赛过关线、3D 战斗强度与考试题型融合（含可选口语）；未达标时下一阶段严格锁定，同时内置体验护栏防止破坏射击心流。
                </p>
              </div>
              {examConfigToast && (
                <span
                  id="parent-exam-config-toast"
                  className="tag tag-emerald"
                  style={{ fontSize: 11.5 }}
                >
                  <CheckCircle2 size={12} /> {examConfigToast}
                </span>
              )}
            </div>

            {/* Live Phase, Unit & 5-Section Final Exam Progress Summary */}
            <div
              id="parent-tournament-progress-summary"
              className="panel-inset"
              style={{
                padding: '11px 13px',
                display: 'flex',
                flexDirection: 'column',
                gap: 9,
                borderColor: 'rgba(56, 189, 248, 0.28)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                  fontSize: 12.5,
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
                  <Trophy size={15} color="#e5a93c" />
                  实时战考进度总览
                </span>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontFamily: 'var(--font-mono)' }}>
                  <span className="tag tag-emerald" style={{ fontSize: 11 }}>
                    已通关 {clearedPhasesCount}/5 阶段
                  </span>
                  <span className="tag tag-cyan" style={{ fontSize: 11 }}>
                    单元测试过关 {passedUnits}/{totalUnits}
                  </span>
                  <span
                    className={`tag ${pendingWrongs > 0 ? 'tag-amber' : 'tag-emerald'}`}
                    style={{ fontSize: 11 }}
                  >
                    待清错题 {pendingWrongs} 题
                  </span>
                </div>
              </div>

              {/* 5 Final-Exam Sections Readiness Strip */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                  gap: 7,
                }}
              >
                {examSections.map((sec) => (
                  <div
                    key={sec.key}
                    style={{
                      padding: '7px 9px',
                      borderRadius: 8,
                      background: sec.passed
                        ? 'rgba(45, 212, 138, 0.1)'
                        : 'rgba(15, 23, 36, 0.65)',
                      border: sec.passed
                        ? '1px solid rgba(45, 212, 138, 0.35)'
                        : '1px solid var(--border-hairline)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 2,
                      fontSize: 12,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 4,
                      }}
                    >
                      <strong>{sec.label}</strong>
                      <span
                        style={{
                          fontSize: 10.5,
                          color: sec.passed ? '#2dd48a' : '#f59e0b',
                          fontWeight: 700,
                        }}
                      >
                        {sec.passed ? '已达标' : '待达标'}
                      </span>
                    </div>
                    <span style={{ fontSize: 11, color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
                      {sec.score}/{sec.maxScore} 分（线 {sec.minPassScore}）
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Row 1: Passing Score Threshold & 3D Combat Difficulty */}
            <div className="grid-2" style={{ gap: 12 }}>
              {/* Pass Score Threshold */}
              <div
                id="parent-exam-pass-threshold"
                className="panel-inset"
                style={{ padding: '11px 13px', display: 'flex', flexDirection: 'column', gap: 8 }}
              >
                <div style={{ fontSize: 13, fontWeight: 700 }}>
                  ① 单元测试与阶段过关分数线
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {PASS_SCORE_PILLS.map((opt) => {
                    const active = examConfig.passScoreThreshold === opt.value;
                    return (
                      <button
                        key={opt.value}
                        id={`btn-pass-score-${opt.value}`}
                        type="button"
                        className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() =>
                          handleUpdateExamConfig(
                            { passScoreThreshold: opt.value },
                            `过关分数线已设为 ${opt.value} 分`
                          )
                        }
                      >
                        {active && <Check size={13} />}
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                  同步控制每个单元 100 分过关标准与五大题型达标线（默认 90 分严格推荐）。
                </span>
              </div>

              {/* 3D Combat Difficulty */}
              <div
                id="parent-exam-difficulty"
                className="panel-inset"
                style={{ padding: '11px 13px', display: 'flex', flexDirection: 'column', gap: 8 }}
              >
                <div style={{ fontSize: 13, fontWeight: 700 }}>② 3D 战斗难度调节</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {DIFFICULTY_PILLS.map((opt) => {
                    const active = examConfig.combatDifficulty === opt.value;
                    return (
                      <button
                        key={opt.value}
                        id={`btn-difficulty-${opt.value}`}
                        type="button"
                        className={`btn btn-sm ${active ? 'btn-emerald' : 'btn-secondary'}`}
                        onClick={() =>
                          handleUpdateExamConfig(
                            { combatDifficulty: opt.value },
                            `3D 战斗难度已切至「${opt.label}」`
                          )
                        }
                      >
                        {active && <Check size={13} />}
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                  {activeDifficultyTuning.desc}
                </span>
              </div>
            </div>

            {/* Row 2: Exam Content Fusion Switches (Final Exam Mix, Sentences, Optional Guarded Speaking) */}
            <div
              className="panel-inset"
              style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 10 }}
            >
              <div style={{ fontSize: 13, fontWeight: 700 }}>
                ③ 考试内容融入实战开关（实时影响游戏题库组合）
              </div>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  cursor: 'pointer',
                  fontSize: 13,
                }}
              >
                <span>
                  <strong>单元测试混入本区期末综合真题</strong>
                  <span style={{ display: 'block', fontSize: 11.5, color: 'var(--text-muted)' }}>
                    在单元测试战斗中自动穿插 30% 地区期末综合题，提前适应考场综合节奏。
                  </span>
                </span>
                <input
                  id="toggle-mix-final-exam"
                  type="checkbox"
                  checked={examConfig.mixFinalExamInUnitTests}
                  onChange={(e) =>
                    handleUpdateExamConfig(
                      { mixFinalExamInUnitTests: e.target.checked },
                      e.target.checked ? '已开启单元测试混入期末真题' : '已关闭单元测试期末混测'
                    )
                  }
                />
              </label>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  cursor: 'pointer',
                  fontSize: 13,
                  paddingTop: 8,
                  borderTop: '1px solid var(--border-hairline)',
                }}
              >
                <span>
                  <strong>核心句型与情景对话融入实战</strong>
                  <span style={{ display: 'block', fontSize: 11.5, color: 'var(--text-muted)' }}>
                    以 4 选 1 形式将期末高频句型、中英互译与情景应答融入宝箱破解，零繁琐打字。
                  </span>
                </span>
                <input
                  id="toggle-include-sentences"
                  type="checkbox"
                  checked={examConfig.includeSentencesInGame}
                  onChange={(e) =>
                    handleUpdateExamConfig(
                      { includeSentencesInGame: e.target.checked },
                      e.target.checked ? '已开启核心句型融入实战' : '已关闭实战句型模块'
                    )
                  }
                />
              </label>

              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  paddingTop: 8,
                  borderTop: '1px solid var(--border-hairline)',
                }}
              >
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    cursor: 'pointer',
                    fontSize: 13,
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'flex-start', gap: 7 }}>
                    <Mic size={15} color="#38bdf8" style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>
                      <strong>口语跟读/听说（备选 · 适应人机听说考/国际高中面试）</strong>
                      <span style={{ display: 'block', fontSize: 11.5, color: 'var(--text-muted)' }}>
                        若当地考试暂不考口语可保持关闭；开启后将作为战术无线电呼号穿插，且随时可切静音 4 选 1。
                      </span>
                    </span>
                  </span>
                  <input
                    id="toggle-include-speaking"
                    type="checkbox"
                    checked={examConfig.includeSpeakingOptional}
                    onChange={(e) =>
                      handleUpdateExamConfig(
                        { includeSpeakingOptional: e.target.checked },
                        e.target.checked
                          ? '已开启备选口语（护栏上限已自动生效）'
                          : '已关闭备选口语模块'
                      )
                    }
                  />
                </label>

                {examConfig.includeSpeakingOptional && (
                  <div
                    id="parent-speaking-cap-row"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      flexWrap: 'wrap',
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: 'rgba(56, 189, 248, 0.08)',
                      border: '1px solid rgba(56, 189, 248, 0.25)',
                      fontSize: 12,
                    }}
                  >
                    <span style={{ color: 'var(--text-secondary)' }}>
                      体验护栏上限（防止高频打断射击节奏）：
                    </span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {([1, 2] as const).map((cap) => {
                        const active = examConfig.speakingCapPerMission === cap;
                        return (
                          <button
                            key={cap}
                            id={`btn-speaking-cap-${cap}`}
                            type="button"
                            className={`btn btn-sm ${active ? 'btn-emerald' : 'btn-secondary'}`}
                            onClick={() =>
                              handleUpdateExamConfig(
                                { speakingCapPerMission: cap },
                                `口语护栏已设为每局最多 ${cap} 次`
                              )
                            }
                          >
                            {active && <Check size={12} />}
                            每局最多 {cap} 次
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Calm Emerald/Teal Experience Balance Guardrail Summary */}
            <div
              id="parent-exam-guard-note"
              className="panel-inset"
              style={{
                padding: '10px 13px',
                borderColor: 'rgba(45, 212, 191, 0.36)',
                borderLeft: '3px solid #2dd4bf',
                background: 'rgba(45, 212, 191, 0.08)',
                display: 'flex',
                alignItems: 'flex-start',
                gap: 8,
                fontSize: 12.5,
                lineHeight: 1.55,
              }}
            >
              <ShieldCheck size={16} color="#2dd4bf" style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <strong style={{ color: '#5eead4' }}>游戏体验平衡护栏：</strong>
                <span style={{ color: 'var(--text-primary)' }}>
                  {examMixProfile.experienceGuardSummary}
                </span>
              </div>
            </div>
          </div>
        );
      })()}

      {/* K12 Full-Grade & Domestic Textbook Edition Control (Parent Authority) */}
      <ParentCurriculumPanel
        accountId={resolvedAccountId}
        settings={activeCurriculum}
        onUpdateSettings={handleUpdateCurriculum}
      />

      {/* Parent Custom Skins, Delta Gadgets & Optional Non-Forced Reward Drop Vault */}
      <ParentRewardVault
        accountId={resolvedAccountId}
        state={state}
        eco={activeEco}
        onUpdateEco={handleUpdateEco}
      />

      {/* Parent-Only WeChat Study Report, Eye-Care Cadence & Minor-Safe Value-Add Center */}
      <ParentMembershipPanel
        accountId={resolvedAccountId}
        state={state}
        eco={activeEco}
        curriculum={activeCurriculum}
        regionProfile={activeRegionProfile}
        gradeLabel={gradeLabel}
        onSubscriptionChange={onSubscriptionChange}
      />

      {/* 6-Dimension Haidian Ability Breakdown + Daily Active Logs */}
      <div className="grid-2">
        <div className="panel">
          <h3 style={{ fontSize: 16, marginBottom: 14 }}>海淀初二期末六维实战战力诊断</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {(Object.keys(DIM_LABELS) as SkillDimension[]).map((dim) => {
              const score = est.dims[dim];
              const raw = state.dimensionStats[dim];
              return (
                <div key={dim}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
                    <strong>{DIM_LABELS[dim]}</strong>
                    <span style={{ fontFamily: 'var(--font-mono)' }}>
                      {score}%{' '}
                      <span style={{ color: 'var(--text-muted)', fontSize: 11.5 }}>
                        ({raw.correct}/{raw.total} 题)
                      </span>
                    </span>
                  </div>
                  <div className="progress-track">
                    <div
                      className={`progress-fill ${
                        score >= 75 ? '' : score >= 60 ? 'progress-fill-amber' : 'progress-fill-crimson'
                      }`}
                      style={{ width: `${score}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="panel">
          <h3 style={{ fontSize: 16, marginBottom: 14 }}>每日真实专注打卡台账（无操作 45s 自动暂停）</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 260, overflowY: 'auto' }}>
            {logs.map((log) => {
              const mins = Math.round(log.activeSeconds / 60);
              const target = log.isWeekend ? state.weekendGoalMinutes : state.weekdayGoalMinutes;
              return (
                <div
                  key={log.date}
                  className="panel-inset"
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}
                >
                  <div>
                    <strong style={{ fontFamily: 'var(--font-mono)' }}>{log.date}</strong>{' '}
                    <span className="tag" style={{ marginLeft: 6 }}>
                      {log.isWeekend ? '周末' : '工作日'}
                    </span>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                      撤离 {log.raidsCompleted} 局 · 练词 {log.vocabPracticed} · 语法 {log.grammarAnswered} · 作文 {log.writingCompleted}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                    <strong style={{ color: mins >= target ? 'var(--accent-emerald)' : 'var(--accent-amber)' }}>
                      {mins}/{target}m
                    </strong>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Settings & Optional AI Essay Critique Configuration */}
      <div id="parent-settings-section" className="grid-2">
        <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h3 style={{ fontSize: 16 }}>训练计划与基础参数</h3>

          <div className="grid-2" style={{ gap: 10 }}>
            <div>
              <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                孩子特战代号
              </label>
              <input
                type="text"
                className="tactical-input"
                value={callsign}
                onChange={(e) => setCallsign(e.target.value)}
              />
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                家长后台 PIN 密码
              </label>
              <input
                type="text"
                className="tactical-input"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
              />
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                工作日每日目标（分钟）
              </label>
              <input
                type="number"
                className="tactical-input"
                value={weekdayGoal}
                onChange={(e) => setWeekdayGoal(Number(e.target.value))}
              />
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                周末每日目标（分钟）
              </label>
              <input
                type="number"
                className="tactical-input"
                value={weekendGoal}
                onChange={(e) => setWeekendGoal(Number(e.target.value))}
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 6 }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportSave}>
              <Download size={14} /> 备份存档 (JSON)
            </button>
            <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
              <Upload size={14} /> 导入存档同步设备
              <input type="file" accept=".json" hidden onChange={handleImportFile} />
            </label>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => {
                if (window.confirm('确定清空全部游戏与学习进度重新开始吗？')) {
                  onResetProgress();
                }
              }}
            >
              <RotateCcw size={14} /> 重置全部进度
            </button>
          </div>
        </div>

        <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h3 style={{ fontSize: 16, display: 'flex', alignItems: 'center', gap: 7 }}>
            <Bot size={17} color="var(--accent-cyan)" /> 可选：接入大模型 API 深度批改英文作文
          </h3>
          <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', margin: 0 }}>
            默认已内置零成本本地 15 分制智能评分器。如家长有 DeepSeek / OpenAI / 通义千问等兼容接口 Key，可填入此处开启「AI 国际高中教练逐句精批」（Key 仅存于本机浏览器）。
          </p>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13.5, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={aiCfg.enabled}
              onChange={(e) => setAiCfg({ ...aiCfg, enabled: e.target.checked })}
            />
            <span>启用写作工坊 AI 深度批改按钮</span>
          </label>

          <input
            type="text"
            className="tactical-input"
            placeholder="Base URL（例如 https://api.deepseek.com/v1）"
            value={aiCfg.baseUrl}
            onChange={(e) => setAiCfg({ ...aiCfg, baseUrl: e.target.value })}
          />
          <div className="grid-2" style={{ gap: 8 }}>
            <input
              type="password"
              className="tactical-input"
              placeholder="API Key (sk-...)"
              value={aiCfg.apiKey}
              onChange={(e) => setAiCfg({ ...aiCfg, apiKey: e.target.value })}
            />
            <input
              type="text"
              className="tactical-input"
              placeholder="模型名称（如 deepseek-chat）"
              value={aiCfg.model}
              onChange={(e) => setAiCfg({ ...aiCfg, model: e.target.value })}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4 }}>
            <button type="button" className="btn btn-primary" onClick={handleSaveSettings}>
              <Save size={15} /> 保存全部家长配置
            </button>
            {saveToast && <span style={{ color: 'var(--accent-emerald)', fontSize: 13 }}>{saveToast}</span>}
          </div>
        </div>
      </div>

      <div
        style={{
          fontSize: 11.5,
          color: 'var(--text-muted)',
          textAlign: 'center',
          padding: '6px 10px',
          lineHeight: 1.5,
        }}
      >
        独立同步学习辅助工具声明：本应用为独立研发的英语学习辅助工具，与各教材出版机构无官方授权或从属关系；全部词汇例句、情景对话与考情模拟题均为贴合新课标的原创及改编练习内容。
      </div>
    </div>
  );
}
