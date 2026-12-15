import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Check,
  Copy,
  Download,
  Lock,
  RotateCcw,
  Save,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { VOCAB_LIST } from '../data/vocab';
import type { AiSettings, PlayerState, SkillDimension } from '../types/game';
import {
  estimateExamScore,
  generateParentReportMarkdown,
  getTodayKey,
} from '../utils/storage';

interface ParentDashboardProps {
  state: PlayerState;
  onUpdateSettings: (patch: Partial<PlayerState>) => void;
  onImportState: (jsonStr: string) => boolean;
  onResetProgress: () => void;
}

const DIM_LABELS: Record<SkillDimension, string> = {
  listening: '听力理解与听说（海淀25分）',
  vocab: '词汇3阶默写与拼写',
  grammar: '初一/八上语法与短文填空',
  cloze: '完形填空语境推演（12分）',
  reading: '阅读选择/信息匹配/阅读表达（28分）',
  writing: '三段式书面表达（15分）',
};

export function ParentDashboard({
  state,
  onUpdateSettings,
  onImportState,
  onResetProgress,
}: ParentDashboardProps) {
  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinErr, setPinErr] = useState('');

  // Editable settings
  const [callsign, setCallsign] = useState(state.callsign);
  const [weekdayGoal, setWeekdayGoal] = useState(state.weekdayGoalMinutes);
  const [weekendGoal, setWeekendGoal] = useState(state.weekendGoalMinutes);
  const [newPin, setNewPin] = useState(state.parentPin);
  const [aiCfg, setAiCfg] = useState<AiSettings>(state.aiSettings);
  const [saveToast, setSaveToast] = useState('');
  const [copiedReport, setCopiedReport] = useState(false);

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
          输入管理员 PIN 密码进入战报统计、存档同步与 AI 接口配置（初始 PIN：0000）。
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Executive Telemetry Summary */}
      <div className="panel">
        <div className="section-header">
          <div>
            <span className="tag tag-emerald">
              <ShieldCheck size={12} /> 家长指挥官监控室 · 真实学习遥测（非挂机数据）
            </span>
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
              {est.spelledCount} <span style={{ fontSize: 14, color: 'var(--text-muted)' }}>/{VOCAB_LIST.length}</span>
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

        {fakeMasteryGap > 5 && (
          <div className="killcam-box miss" style={{ marginTop: 14 }}>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <AlertTriangle size={15} /> 教学诊断提醒：
            </strong>
            孩子目前有 {fakeMasteryGap} 个词停留在“看英文选中文”浅层认读，尚未通过「拼写锻造」。建议今晚优先安排 10 分钟词汇军械库拼写特训！
          </div>
        )}
      </div>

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
      <div className="grid-2">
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
    </div>
  );
}
