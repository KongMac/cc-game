import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  GraduationCap,
  Layers,
  Lock,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  GRADE_STAGE_GROUPS,
  TEXTBOOK_EDITIONS,
  applyChildUpgrade,
  applyParentCurriculumSetting,
  canChildChangeCurriculum,
  getActiveGrammarForCurriculum,
  getActiveVocabForCurriculum,
  getCurriculumFocusSummary,
  getCurriculumUnitLabel,
  getEditionMeta,
  getGradeLabel,
  gradeSemesterRank,
  type CurriculumSettings,
  type GradeStage,
  type TextbookEditionId,
} from '../data/k12Curriculum';
import type { SectorId } from '../types/game';

const PREVIEW_SECTORS: SectorId[] = ['U1', 'U2', 'U3', 'U4'];

type StageFilter = 'all' | GradeStage;

export interface CurriculumSelectorModalProps {
  accountId: string;
  settings: CurriculumSettings;
  onUpdateSettings: (next: CurriculumSettings) => void;
  onClose: () => void;
}

const STAGE_TIER_LABELS: Record<GradeStage, { short: string; full: string }> = {
  primary: { short: '初级星区 (Lv.1–6)', full: '初级探索星区 · Lv.1–Lv.6' },
  junior: { short: '进阶星区 (Lv.7–9)', full: '进阶突破星区 · Lv.7–Lv.9' },
  senior: { short: '巅峰星区 (Lv.10–12)', full: '巅峰统帅星区 · Lv.10–Lv.12' },
};

function formatStarSectorTier(grade: number, semester: 1 | 2, compact = false): string {
  const half = semester === 1 ? '上' : '下';
  return compact ? `Lv.${grade}${half}` : `Lv.${grade}${half} 星区`;
}

/**
 * Child-facing Star-Sector Rank & Upgrade Modal:
 * - Pure game language (zero textbook/exam/school labels)
 * - Allows upgrading UP to any higher sector tier ("⬆ 越级挑战")
 * - Visually locks & blocks ANY downward change (enforced both in UI and in applyChildUpgrade!)
 */
export function CurriculumSelectorModal({
  accountId,
  settings,
  onUpdateSettings,
  onClose,
}: CurriculumSelectorModalProps) {
  const [stageFilter, setStageFilter] = useState<StageFilter>('all');
  const [selectedTarget, setSelectedTarget] = useState<{ grade: number; semester: 1 | 2 } | null>(
    null
  );
  const [lockNotice, setLockNotice] = useState<string>('');
  const [upgradeSuccessMsg, setUpgradeSuccessMsg] = useState<string>('');

  const currentRank = gradeSemesterRank(settings.currentGrade, settings.currentSemester);
  const floorRank = gradeSemesterRank(settings.parentFloorGrade, settings.parentFloorSemester);
  const isAtTopGrade = settings.currentGrade === 12 && settings.currentSemester === 2;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const previewSettings = useMemo<CurriculumSettings>(() => {
    if (!selectedTarget) return settings;
    return {
      ...settings,
      currentGrade: selectedTarget.grade,
      currentSemester: selectedTarget.semester,
    };
  }, [selectedTarget, settings]);

  const previewVocab = useMemo(
    () => getActiveVocabForCurriculum(previewSettings),
    [previewSettings]
  );
  const previewGrammar = useMemo(
    () => getActiveGrammarForCurriculum(previewSettings),
    [previewSettings]
  );

  const visibleGroups =
    stageFilter === 'all'
      ? GRADE_STAGE_GROUPS
      : GRADE_STAGE_GROUPS.filter((g) => g.stage === stageFilter);

  const handleSelectSemester = (grade: number, semester: 1 | 2) => {
    setUpgradeSuccessMsg('');
    const check = canChildChangeCurriculum(settings, grade, semester);
    if (!check.allowed) {
      setSelectedTarget(null);
      const targetRank = gradeSemesterRank(grade, semester);
      if (targetRank === currentRank) {
        setLockNotice(
          `当前正在征战「${formatStarSectorTier(settings.currentGrade, settings.currentSemester)}」——点击任意更高星区即可立即越级挑战（+25% 越级荣誉币）！`
        );
      } else {
        setLockNotice(
          `荣誉防线：已锁定当前星区起跑线（${formatStarSectorTier(settings.currentGrade, settings.currentSemester)}），向上越级挑战随时开放（+25% 越级荣誉币）；如需回调起跑线请由家长在「家长端」协助设定。`
        );
      }
      return;
    }
    setLockNotice('');
    setSelectedTarget({ grade, semester });
  };

  const handleConfirmUpgrade = () => {
    if (!selectedTarget) return;
    const res = applyChildUpgrade(
      accountId,
      settings,
      selectedTarget.grade,
      selectedTarget.semester
    );
    if (!res.ok) {
      setLockNotice(
        `荣誉防线：已锁定当前星区起跑线，向上越级挑战随时开放（+25% 越级荣誉币）。`
      );
      return;
    }
    onUpdateSettings(res.settings);
    setLockNotice('');
    setUpgradeSuccessMsg(
      `已升阶征战「${formatStarSectorTier(res.settings.currentGrade, res.settings.currentSemester)}」（+25% 越级荣誉币）！专属词弹与构装密令已实时同步。`
    );
    setSelectedTarget(null);
  };

  return (
    <div
      className="wpicker-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="星域等级与战区选择"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="k12-curriculum-modal"
        className="wpicker-modal k12-modal"
        style={{
          width: 'min(940px, 100%)',
          maxHeight: 'min(90dvh, 840px)',
          borderColor: 'rgba(56, 189, 248, 0.45)',
        }}
      >
        {/* Header */}
        <div className="wpicker-header">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <GraduationCap size={20} color="#38bdf8" />
              <h3 style={{ fontSize: 17, color: 'var(--text-primary)' }}>
                星域等级与战区选择 · 向上越级挑战
              </h3>
              <span className="tag tag-cyan" style={{ fontSize: 11 }}>
                专属星域频道
              </span>
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                flexWrap: 'wrap',
                fontSize: 12.5,
                color: 'var(--text-secondary)',
              }}
            >
              <span>
                当前战区：
                <strong style={{ color: '#e5a93c', fontFamily: 'var(--font-mono)' }}>
                  {formatStarSectorTier(settings.currentGrade, settings.currentSemester)}
                </strong>
              </span>
              <span style={{ opacity: 0.45 }}>|</span>
              <span>
                荣誉起跑线：
                <strong style={{ color: '#2dd48a', fontFamily: 'var(--font-mono)' }}>
                  {formatStarSectorTier(settings.parentFloorGrade, settings.parentFloorSemester)}
                </strong>
              </span>
              {currentRank > floorRank && (
                <span className="tag tag-emerald" style={{ fontSize: 10.5 }}>
                  <Sparkles size={11} /> 已越级挑战 · +25% 荣誉币
                </span>
              )}
            </div>
          </div>

          <button
            id="btn-close-k12-modal"
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onClose}
            aria-label="关闭窗口"
            style={{ minWidth: 40, minHeight: 40, padding: '6px 9px' }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Empowering Honor-Line Banner (Child Audience) */}
        <div
          className="panel-inset"
          style={{
            padding: '8px 12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
            borderColor: 'rgba(245, 158, 11, 0.35)',
            background: 'rgba(245, 158, 11, 0.09)',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5 }}>
            <ShieldCheck size={16} color="#f59e0b" style={{ flexShrink: 0 }} />
            <span>
              <strong style={{ color: '#fde68a' }}>荣誉防线：</strong>
              已锁定当前星区起跑线，
              <strong style={{ color: '#2dd48a' }}>随时向上挑战更高星区（+25% 越级荣誉币）</strong>
              ；如需调整起跑线，可请家长在「家长端」协助设定。
            </span>
          </div>
        </div>

        {/* Stage Filter Tabs */}
        <div
          className="wpicker-units"
          style={{ justifyContent: 'space-between', alignItems: 'center' }}
        >
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn btn-sm ${stageFilter === 'all' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ minHeight: 40 }}
              onClick={() => setStageFilter('all')}
            >
              <Layers size={13} />
              全部星区 (Lv.1–12)
            </button>
            {GRADE_STAGE_GROUPS.map((grp) => {
              const isSelected = grp.stage === stageFilter;
              return (
                <button
                  key={grp.stage}
                  type="button"
                  className={`btn btn-sm ${isSelected ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ minHeight: 40 }}
                  onClick={() => setStageFilter(grp.stage)}
                >
                  {STAGE_TIER_LABELS[grp.stage].short}
                </button>
              );
            })}
          </div>
          {isAtTopGrade && (
            <span className="tag tag-amber" style={{ fontSize: 11 }}>
              已达巅峰星区：Lv.12下 终极战区
            </span>
          )}
        </div>

        {/* Scrollable Body */}
        <div
          style={{
            flex: 1,
            minHeight: 160,
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            paddingRight: 2,
          }}
        >
          {/* Calm Tactical Amber Honor-Line Notice */}
          {lockNotice && (
            <div
              id="k12-lock-notice"
              className="panel-inset"
              style={{
                padding: '9px 12px',
                borderColor: 'rgba(245, 158, 11, 0.5)',
                borderLeft: '3px solid #f59e0b',
                background: 'rgba(21, 32, 50, 0.92)',
                color: '#fde68a',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 12.5,
              }}
            >
              <ShieldAlert size={16} color="#f59e0b" style={{ flexShrink: 0 }} />
              <span>{lockNotice}</span>
            </div>
          )}

          {upgradeSuccessMsg && (
            <div
              id="k12-upgrade-success"
              className="panel-inset"
              style={{
                padding: '9px 12px',
                borderColor: 'rgba(45, 212, 138, 0.5)',
                background: 'rgba(45, 212, 138, 0.14)',
                color: '#bbf7d0',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 12.5,
              }}
            >
              <CheckCircle2 size={16} color="#2dd48a" style={{ flexShrink: 0 }} />
              <span>{upgradeSuccessMsg}</span>
            </div>
          )}

          {/* All 24 Star-Sector Tier Cards grouped by stage using .k12-grade-grid & .k12-grade-btn */}
          {visibleGroups.map((grp) => (
            <div key={grp.stage} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 12,
                  fontWeight: 700,
                  color: grp.badgeColor,
                }}
              >
                <span>{STAGE_TIER_LABELS[grp.stage].full}</span>
              </div>
              <div className="k12-grade-grid">
                {grp.grades.flatMap((grade) =>
                  ([1, 2] as const).map((sem) => {
                    const rank = gradeSemesterRank(grade, sem);
                    const isCurrent = rank === currentRank;
                    const isLower = rank < currentRank || rank < floorRank;
                    const isHigher = rank > currentRank && rank >= floorRank;
                    const isPicked =
                      selectedTarget?.grade === grade && selectedTarget?.semester === sem;
                    const statusClass = isCurrent ? 'current' : isHigher ? 'upgrade' : 'locked';

                    return (
                      <button
                        key={`${grade}-${sem}`}
                        id={`k12-grade-${grade}-${sem}`}
                        data-grade={grade}
                        data-semester={sem}
                        type="button"
                        className={`k12-grade-btn ${statusClass}`}
                        onClick={() => handleSelectSemester(grade, sem)}
                        style={
                          isPicked
                            ? {
                                borderColor: '#2dd48a',
                                boxShadow: '0 0 0 2px rgba(45, 212, 138, 0.35)',
                                background: 'rgba(16, 78, 60, 0.94)',
                              }
                            : undefined
                        }
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 4,
                            fontWeight: 700,
                            fontFamily: 'var(--font-mono)',
                          }}
                        >
                          <span>{formatStarSectorTier(grade, sem)}</span>
                          {isCurrent && <Check size={12} color="#38bdf8" />}
                          {isHigher && (
                            <ArrowUpRight size={12} color={isPicked ? '#86efac' : '#2dd48a'} />
                          )}
                          {isLower && <Lock size={11} color="#94a3b8" />}
                        </div>
                        <span
                          style={{
                            fontSize: 10.5,
                            fontWeight: 600,
                            opacity: isLower ? 0.88 : 1,
                          }}
                        >
                          {isCurrent
                            ? '当前战区'
                            : isPicked
                              ? '已选待确认'
                              : isHigher
                                ? '⬆ 越级挑战'
                                : '🔒 荣誉防线'}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          ))}

          {/* Live Star-Sector Intel Preview Box */}
          <div
            className="panel-inset"
            style={{
              padding: '11px 13px',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              borderColor: selectedTarget
                ? 'rgba(45, 212, 138, 0.45)'
                : 'rgba(255, 255, 255, 0.09)',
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
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 13 }}>
                <BookOpen size={15} color="#38bdf8" />
                <strong>
                  {selectedTarget
                    ? `目标星区预览：${formatStarSectorTier(selectedTarget.grade, selectedTarget.semester)}`
                    : `当前星区情报：${formatStarSectorTier(settings.currentGrade, settings.currentSemester)}`}
                </strong>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <span className="tag tag-emerald" style={{ fontSize: 11 }}>
                  词弹库 {previewVocab.length} 枚
                </span>
                <span className="tag tag-cyan" style={{ fontSize: 11 }}>
                  战术构装 {previewGrammar.length} 组
                </span>
              </div>
            </div>

            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              本星区部署 {previewVocab.length} 枚专属词弹与 {previewGrammar.length} 组构装密令，越级闯关享 +25% 荣誉星盾币加成！
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {previewVocab.slice(0, 6).map((w) => (
                <span
                  key={w.id}
                  style={{
                    fontSize: 11.5,
                    padding: '3px 8px',
                    borderRadius: 6,
                    background: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                  }}
                >
                  <strong style={{ color: '#f8fafc' }}>{w.word}</strong>{' '}
                  <span style={{ color: 'var(--text-secondary)' }}>{w.zh}</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Footer CTA */}
        <div
          className="wpicker-footer"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
            paddingTop: 6,
            borderTop: '1px solid var(--border-hairline)',
          }}
        >
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            {selectedTarget
              ? `提示：升阶至 ${formatStarSectorTier(selectedTarget.grade, selectedTarget.semester)} 后，如需回调低星区须请家长在家长端协助。`
              : '点击上方任意「⬆ 越级挑战」更高星区，可先预览词弹再确认升阶。'}
          </span>

          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-secondary btn-sm" style={{ minHeight: 40 }} onClick={onClose}>
              关闭
            </button>
            <button
              id="btn-k12-confirm-upgrade"
              type="button"
              className="btn btn-emerald btn-sm"
              style={{ minHeight: 40 }}
              disabled={!selectedTarget}
              onClick={handleConfirmUpgrade}
            >
              <ArrowUpRight size={14} />
              {selectedTarget
                ? `确认升阶至 ${formatStarSectorTier(selectedTarget.grade, selectedTarget.semester, true)}`
                : '请选择更高星区'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export interface ParentCurriculumPanelProps {
  accountId: string;
  settings: CurriculumSettings;
  onUpdateSettings: (next: CurriculumSettings) => void;
}

/**
 * Parent-facing K12 Curriculum Authority Panel (ready for ParentDashboard.tsx):
 * - Freely selects ANY domestic textbook edition (6 editions)
 * - Freely selects ANY starting grade (1–12) and semester (1 | 2), moving UP or DOWN
 * - Sets both parentFloor and active current grade-semester on save
 */
export function ParentCurriculumPanel({
  accountId,
  settings,
  onUpdateSettings,
}: ParentCurriculumPanelProps) {
  const settingsKey = `${settings.edition}-${settings.currentGrade}-${settings.currentSemester}-${settings.updatedAt}`;
  const [draftOverride, setDraftOverride] = useState<{
    key: string;
    edition: TextbookEditionId;
    grade: number;
    semester: 1 | 2;
    stageFilter: StageFilter;
  } | null>(null);
  const [toast, setToast] = useState<string>('');

  const activeDraft =
    draftOverride && draftOverride.key === settingsKey
      ? draftOverride
      : {
          key: settingsKey,
          edition: settings.edition,
          grade: settings.currentGrade,
          semester: settings.currentSemester,
          stageFilter: 'all' as StageFilter,
        };

  const draftEdition = activeDraft.edition;
  const draftGrade = activeDraft.grade;
  const draftSemester = activeDraft.semester;
  const stageFilter = activeDraft.stageFilter;

  const updateDraft = (
    patch: Partial<{
      edition: TextbookEditionId;
      grade: number;
      semester: 1 | 2;
      stageFilter: StageFilter;
    }>
  ) => {
    setDraftOverride({
      ...activeDraft,
      ...patch,
      key: settingsKey,
    });
  };

  const draftSettings = useMemo<CurriculumSettings>(
    () => ({
      edition: draftEdition,
      parentFloorGrade: draftGrade,
      parentFloorSemester: draftSemester,
      currentGrade: draftGrade,
      currentSemester: draftSemester,
      updatedBy: 'parent',
      updatedAt: settings.updatedAt,
    }),
    [draftEdition, draftGrade, draftSemester, settings.updatedAt]
  );

  const previewVocab = useMemo(() => getActiveVocabForCurriculum(draftSettings), [draftSettings]);
  const previewGrammar = useMemo(() => getActiveGrammarForCurriculum(draftSettings), [draftSettings]);
  const previewFocus = useMemo(() => getCurriculumFocusSummary(draftSettings), [draftSettings]);
  const draftEditionMeta = useMemo(() => getEditionMeta(draftEdition), [draftEdition]);

  const hasUnsavedChanges =
    draftEdition !== settings.edition ||
    draftGrade !== settings.currentGrade ||
    draftSemester !== settings.currentSemester ||
    draftGrade !== settings.parentFloorGrade ||
    draftSemester !== settings.parentFloorSemester;

  const childUpgradedBeyondFloor =
    gradeSemesterRank(settings.currentGrade, settings.currentSemester) >
    gradeSemesterRank(settings.parentFloorGrade, settings.parentFloorSemester);

  const visibleGroups =
    stageFilter === 'all'
      ? GRADE_STAGE_GROUPS
      : GRADE_STAGE_GROUPS.filter((g) => g.stage === stageFilter);

  const handleSave = () => {
    const next = applyParentCurriculumSetting(accountId, settings, {
      edition: draftEdition,
      grade: draftGrade,
      semester: draftSemester,
    });
    setDraftOverride(null);
    onUpdateSettings(next);
    setToast(
      `已保存：${getEditionMeta(next.edition).shortName} · ${getGradeLabel(next.currentGrade, next.currentSemester)}（家长起点已锁定）`
    );
    window.setTimeout(() => setToast(''), 3200);
  };

  return (
    <div
      id="parent-curriculum-panel"
      className="panel"
      style={{
        padding: '16px 18px',
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <GraduationCap size={20} color="#e5a93c" />
            <h3 style={{ fontSize: 16 }}>K12 英语年级、学期与国内教材版本设定（家长专属权限）</h3>
            <span className="tag tag-amber" style={{ fontSize: 11 }}>
              小学一年级 – 高中三年级
            </span>
            <span className="tag tag-emerald" style={{ fontSize: 11 }}>
              <ShieldCheck size={11} /> 底线锁已开启：只升不降，杜绝偷降刷分
            </span>
          </div>
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-secondary)' }}>
            底线锁已开启：只升不降，杜绝偷降刷分。家长可随时自由上调或回调起始年级与学期，并自由切换国内 6 大主流教材版本；孩子端仅可向上越级挑战。
          </p>
        </div>

        <button
          id="btn-parent-save-curriculum"
          type="button"
          className="btn btn-primary btn-sm"
          onClick={handleSave}
          style={{ flexShrink: 0 }}
        >
          <Save size={14} />
          {hasUnsavedChanges ? '保存并同步课程' : '已同步生效'}
        </button>
      </div>

      {/* Child upgrade status callout */}
      {childUpgradedBeyondFloor && (
        <div
          className="panel-inset"
          style={{
            padding: '9px 12px',
            borderColor: 'rgba(45, 212, 138, 0.4)',
            background: 'rgba(45, 212, 138, 0.1)',
            fontSize: 12.5,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <Sparkles size={15} color="#2dd48a" style={{ flexShrink: 0 }} />
          <span>
            孩子当前已主动向上挑战至{' '}
            <strong style={{ color: '#86efac' }}>
              {getGradeLabel(settings.currentGrade, settings.currentSemester)}
            </strong>{' '}
            （家长原设定起点为 {getGradeLabel(settings.parentFloorGrade, settings.parentFloorSemester)}
            ）。如需回调或调整，直接选择目标年级并保存即可。
          </span>
        </div>
      )}

      {toast && (
        <div
          id="parent-curriculum-toast"
          className="panel-inset"
          style={{
            padding: '9px 12px',
            borderColor: 'rgba(45, 212, 138, 0.55)',
            background: 'rgba(45, 212, 138, 0.16)',
            color: '#bbf7d0',
            fontSize: 12.5,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <CheckCircle2 size={15} color="#2dd48a" />
          <span>{toast}</span>
        </div>
      )}

      {/* Step 1: Textbook Editions */}
      <div id="parent-k12-edition" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
          ① 选择国内教材版本（6 大主流版本）
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))',
            gap: 8,
          }}
        >
          {TEXTBOOK_EDITIONS.map((ed) => {
            const selected = ed.id === draftEdition;
            return (
              <button
                key={ed.id}
                id={`parent-edition-${ed.id}`}
                data-edition={ed.id}
                type="button"
                onClick={() => updateDraft({ edition: ed.id })}
                className="panel-inset"
                style={{
                  padding: '10px 12px',
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                  border: selected
                    ? `1.5px solid ${ed.accentColor}`
                    : '1px solid var(--border-hairline)',
                  background: selected ? `${ed.accentColor}1c` : 'var(--bg-inset)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 6,
                  }}
                >
                  <strong
                    style={{ fontSize: 13, color: selected ? ed.accentColor : 'var(--text-primary)' }}
                  >
                    {ed.name}
                  </strong>
                  {selected && <Check size={14} color={ed.accentColor} />}
                </div>
                <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                  {ed.publisher} · {ed.regions}
                </span>
                <span style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.4 }}>
                  {ed.highlights}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 2: Grade (1-12) & Semester (1 | 2) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
            ② 选择起始年级与学期（支持自由上调或回调低年级）
          </div>
          <div id="parent-k12-semester" style={{ display: 'flex', gap: 6 }}>
            {([1, 2] as const).map((sem) => (
              <button
                key={sem}
                id={`parent-semester-${sem}`}
                data-semester={sem}
                type="button"
                className={`btn btn-sm ${draftSemester === sem ? 'btn-emerald' : 'btn-secondary'}`}
                onClick={() => updateDraft({ semester: sem })}
              >
                {sem === 1 ? '上册（第一学期）' : '下册（第二学期）'}
              </button>
            ))}
          </div>
        </div>

        {/* Stage Filter Pills */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`btn btn-sm ${stageFilter === 'all' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => updateDraft({ stageFilter: 'all' })}
          >
            全部 1–12 年级
          </button>
          {GRADE_STAGE_GROUPS.map((grp) => (
            <button
              key={grp.stage}
              type="button"
              className={`btn btn-sm ${stageFilter === grp.stage ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => updateDraft({ stageFilter: grp.stage })}
            >
              {grp.shortLabel}
            </button>
          ))}
        </div>

        {/* Grade Buttons (all 12 immediately accessible by default) */}
        <div id="parent-k12-grade" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {visibleGroups.map((grp) => (
            <div key={grp.stage} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <span style={{ fontSize: 11.5, fontWeight: 700, color: grp.badgeColor }}>
                {grp.label}
              </span>
              <div className="k12-grade-grid">
                {grp.grades.map((g) => {
                  const isSelected = g === draftGrade;
                  return (
                    <button
                      key={g}
                      id={`parent-grade-${g}`}
                      data-grade={g}
                      type="button"
                      className={`k12-grade-btn ${isSelected ? 'current' : ''}`}
                      onClick={() => updateDraft({ grade: g })}
                      style={
                        isSelected
                          ? {
                              borderColor: draftEditionMeta.accentColor,
                              background: `${draftEditionMeta.accentColor}26`,
                            }
                          : undefined
                      }
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontWeight: 700 }}>
                        <span>{getGradeLabel(g, draftSemester, true)}</span>
                        {isSelected && <Check size={13} color={draftEditionMeta.accentColor} />}
                      </div>
                      <span style={{ fontSize: 10.5, color: 'var(--text-secondary)' }}>
                        {isSelected ? '已选起始学段' : '点击设定'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Step 3: Live Curriculum Preview */}
      <div
        className="panel-inset"
        style={{
          padding: '12px 14px',
          display: 'flex',
          flexDirection: 'column',
          gap: 9,
          borderColor: `${draftEditionMeta.accentColor}44`,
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
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 13 }}>
            <BookOpen size={15} color={draftEditionMeta.accentColor} />
            <strong>
              实时课程预览：{draftEditionMeta.shortName} · {getGradeLabel(draftGrade, draftSemester)}
            </strong>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span className="tag tag-emerald" style={{ fontSize: 11 }}>
              同步词库 {previewVocab.length} 词
            </span>
            <span className="tag tag-cyan" style={{ fontSize: 11 }}>
              语法考点 {previewGrammar.length} 题
            </span>
          </div>
        </div>

        <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{previewFocus}</div>

        {/* Unit Titles Preview */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {PREVIEW_SECTORS.map((sec) => (
            <span key={sec} className="tag tag-amber" style={{ fontSize: 11 }}>
              {getCurriculumUnitLabel(draftSettings, sec)}
            </span>
          ))}
        </div>

        {/* Sample Words Preview */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {previewVocab.slice(0, 8).map((w) => (
            <span
              key={w.id}
              style={{
                fontSize: 11.5,
                padding: '3px 8px',
                borderRadius: 6,
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
              }}
            >
              <strong style={{ color: '#f8fafc' }}>{w.word}</strong>{' '}
              <span style={{ color: 'var(--text-muted)', fontSize: 10.5 }}>{w.ipa}</span>{' '}
              <span style={{ color: 'var(--text-secondary)' }}>{w.zh}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
