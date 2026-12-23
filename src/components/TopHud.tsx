import {
  Coins,
  LogOut,
  Settings,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getPlatformBadgeLabel, isWeChatMiniProgram } from '../platform/platformBridge';
import type { NavTab, PlayerState } from '../types/game';
import { isWeChatMpFreeReviewMode, isWeChatMpLearningMode } from '../utils/mpCompliance';
import { getTodayKey } from '../utils/storage';
import {
  IconBook,
  IconCrate,
  IconCrosshair,
  IconGlobe,
  IconHeadphones,
  IconPen,
  IconShield,
  IconStarlight,
  type UiIconProps,
} from './UiIcons';

interface TopHudProps {
  state: PlayerState;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onToggleSound: () => void;
  onLogout: () => void;
  isSessionActive: boolean;
  dailyDimCount?: number;
  dailyDimsDone?: boolean[];
  onOpenDailyPlan?: () => void;
  onOpenWarehouse?: () => void;
  warehousePendingCount?: number;
  onSwitchToStarlight?: () => void;
  onSwitchToGlobal?: () => void;
}

const SIX_SKILL_COLORS = [
  '#38bdf8', // 词弹
  '#e2b86b', // 构装
  '#2dd48a', // 声呐
  '#fb923c', // 密文
  '#7dd3fc', // 情报
  '#f43f5e', // 电报
] as const;

const RING_RADIUS = 13;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const RING_SEG_GAP = 2.6;
const RING_SEG_LEN = RING_CIRCUMFERENCE / 6 - RING_SEG_GAP;

export function TopHud({
  state,
  activeTab,
  onSelectTab,
  onToggleSound,
  onLogout,
  isSessionActive,
  dailyDimCount,
  dailyDimsDone,
  onOpenDailyPlan,
  onOpenWarehouse,
  warehousePendingCount = 0,
  onSwitchToStarlight,
  onSwitchToGlobal,
}: TopHudProps) {
  const pendingBounties = state.wrongBounties.filter((b) => !b.defeated).length;
  const inWeChatMp = isWeChatMiniProgram();
  const mpLearning = isWeChatMpLearningMode();
  const mpFreeReview = isWeChatMpFreeReviewMode();

  const resolvedDimsDone: boolean[] = (() => {
    if (Array.isArray(dailyDimsDone) && dailyDimsDone.length === 6) {
      return dailyDimsDone;
    }
    if (typeof dailyDimCount === 'number') {
      const clamped = Math.max(0, Math.min(6, Math.round(dailyDimCount)));
      return Array.from({ length: 6 }, (_, i) => i < clamped);
    }
    const todayLog = state.dailyLogs[getTodayKey()];
    if (!todayLog) return [false, false, false, false, false, false];
    return [
      todayLog.vocabPracticed >= 10 || Boolean(todayLog.phasesDone?.vocab),
      todayLog.grammarAnswered >= 5 || Boolean(todayLog.phasesDone?.grammar),
      Boolean(todayLog.phasesDone?.intel),
      todayLog.raidsCompleted >= 1,
      todayLog.raidsCompleted >= 1 || Boolean(todayLog.phasesDone?.intel),
      todayLog.writingCompleted >= 1 || Boolean(todayLog.phasesDone?.writing),
    ];
  })();

  const resolvedDimCount =
    typeof dailyDimCount === 'number'
      ? Math.max(0, Math.min(6, Math.round(dailyDimCount)))
      : resolvedDimsDone.filter(Boolean).length;

  const navItems: {
    id: NavTab;
    label: string;
    shortLabel: string;
    icon: (props: UiIconProps) => React.JSX.Element;
    badge?: number;
  }[] = mpLearning
    ? [
        { id: 'vocab', label: '星能词阵', shortLabel: '词阵', icon: IconCrosshair },
        { id: 'grammar', label: '语法构装', shortLabel: '语法', icon: IconBook },
        { id: 'ops', label: '声呐破译', shortLabel: '声呐', icon: IconHeadphones },
        { id: 'raid', label: '密文解译', shortLabel: '解译', icon: IconStarlight },
        { id: 'writing', label: '情景表达', shortLabel: '表达', icon: IconPen },
        { id: 'bounty', label: '图鉴档案', shortLabel: '档案', icon: IconShield, badge: pendingBounties },
      ]
    : [
        { id: 'vocab', label: '3D 靶场', shortLabel: '靶场', icon: IconCrosshair },
        { id: 'grammar', label: '语法构装', shortLabel: '语法', icon: IconBook },
        { id: 'ops', label: '声呐破译', shortLabel: '声呐', icon: IconHeadphones },
        { id: 'raid', label: '密文突围', shortLabel: '破译', icon: IconStarlight },
        { id: 'writing', label: '战地电报', shortLabel: '电报', icon: IconPen },
        { id: 'bounty', label: '悬赏档案', shortLabel: '档案', icon: IconShield, badge: pendingBounties },
      ];

  const compactCoins =
    state.havocCoins >= 10000
      ? `${(state.havocCoins / 1000).toFixed(1)}k`
      : state.havocCoins.toLocaleString();

  return (
    <>
      <header className={`top-hud ${inWeChatMp ? 'is-wechat-mp' : ''}`}>
        <div className="top-hud-inner">
          <div className="top-hud-brand-row">
            <div
              className="brand-lockup"
              onClick={() => onSelectTab('vocab')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && onSelectTab('vocab')}
            >
              <img src="./assets/operator-avatar.jpg" alt="Operator Emblem" className="brand-emblem" />
              <div className="brand-text-wrap">
                <div className="brand-title">{mpLearning ? '星能词阵' : '苍穹 3D 靶场'}</div>
                <div className="brand-sub" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span>{mpLearning ? 'STARLEX STUDIO' : 'APEX LEXICON'}</span>
                  {mpLearning && <span className="mp-scifi-badge">星能工具</span>}
                  {inWeChatMp && !mpLearning && (
                    <span
                      style={{
                        fontSize: 9.5,
                        padding: '1px 5px',
                        borderRadius: 4,
                        color: '#34d399',
                        background: 'rgba(16, 185, 129, 0.16)',
                        border: '1px solid rgba(52, 211, 153, 0.35)',
                        fontWeight: 700,
                      }}
                    >
                      {getPlatformBadgeLabel()}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <nav className="hud-nav" aria-label="主导航">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  id={`nav-${item.id}`}
                  type="button"
                  className={`hud-nav-btn ${activeTab === item.id ? 'active' : ''}`}
                  onClick={() => onSelectTab(item.id)}
                >
                  <Icon size={15} />
                  <span className="hud-nav-label-full">{item.label}</span>
                  <span className="hud-nav-label-short">{item.shortLabel}</span>
                  {item.badge && item.badge > 0 ? (
                    <span className="hud-badge-count">{item.badge}</span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          <div className="hud-status-group">
            {onSwitchToStarlight && (
              <button
                id="btn-switch-to-starlight"
                type="button"
                className="universe-switcher-pill to-starlight"
                onClick={onSwitchToStarlight}
                title={
                  mpLearning
                    ? '切换到星穹手账 · 英语情景梦想馆（进度共享）'
                    : '一键切换到女生治愈宇宙：星穹手账 · 梦想咖啡与时尚学院（赛季进度完全共享）'
                }
                aria-label="切换至星穹手账"
              >
                <IconStarlight size={13} />
                <span className="hud-switcher-label-full">星穹手账</span>
                <span className="hud-switcher-label-short">手账</span>
              </button>
            )}

            <button
              id="btn-hud-daily-ring"
              type="button"
              className={`skill-ring-chip ${resolvedDimCount >= 6 ? 'all-done' : ''}`}
              onClick={() => (onOpenDailyPlan ? onOpenDailyPlan() : onSelectTab('vocab'))}
              title={
                mpLearning
                  ? `今日 6 维词阵进度：${resolvedDimCount}/6（词核·构装·声呐·密文·解译·表达）`
                  : `今日星域行动进度：${resolvedDimCount}/6（词弹·构装·声呐·密文·情报·电报）`
              }
              aria-label={`今日行动进度 ${resolvedDimCount}/6`}
              style={{ padding: '2px 4px', minHeight: 36 }}
            >
              <span className="skill-ring-mini" aria-hidden="true">
                <svg width="32" height="32" viewBox="0 0 34 34">
                  {SIX_SKILL_COLORS.map((color, idx) => {
                    const done = resolvedDimsDone[idx];
                    const rot = -90 + idx * 60;
                    return (
                      <circle
                        key={color}
                        className="skill-ring-arc"
                        cx="17"
                        cy="17"
                        r={RING_RADIUS}
                        fill="none"
                        stroke={done ? color : 'rgba(148, 163, 184, 0.24)'}
                        strokeWidth={done ? 3.2 : 2.6}
                        strokeLinecap="round"
                        strokeDasharray={`${RING_SEG_LEN} ${RING_CIRCUMFERENCE - RING_SEG_LEN}`}
                        transform={`rotate(${rot} 17 17)`}
                      />
                    );
                  })}
                  <text
                    x="17"
                    y="17.5"
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={resolvedDimCount >= 6 ? '#facc15' : '#e2e8f0'}
                    fontSize="9.5"
                    fontWeight="800"
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {resolvedDimCount}/6
                  </text>
                </svg>
              </span>
            </button>

            <div
              className="hud-stat-chip hud-coin-chip"
              title={
                mpLearning
                  ? '星能点（用于典藏铸造与基地解锁）'
                  : isSessionActive
                    ? '星盾币（实战中）'
                    : '星盾币'
              }
            >
              <Coins size={13} />
              <span className="hud-coin-full">{state.havocCoins.toLocaleString()}</span>
              <span className="hud-coin-short">{compactCoins}</span>
            </div>

            <span className="hud-v-divider" aria-hidden="true" />

            <div className="hud-icon-rail">
              {onOpenWarehouse && (
                <button
                  id="hud-btn-warehouse"
                  type="button"
                  className="hud-icon-btn"
                  onClick={onOpenWarehouse}
                  title={
                    mpLearning
                      ? '打开星能储备库（道具 / 技能 / 物资箱）'
                      : '打开战备仓库（战术道具 / 专属技能 / 战利品宝箱）'
                  }
                  aria-label="打开战备仓库"
                  style={{
                    position: 'relative',
                    color: warehousePendingCount > 0 ? '#E2B86B' : undefined,
                    borderColor:
                      warehousePendingCount > 0 ? 'rgba(226, 184, 107, 0.42)' : undefined,
                  }}
                >
                  <IconCrate size={15} />
                  {warehousePendingCount > 0 && (
                    <span
                      style={{
                        position: 'absolute',
                        top: -3,
                        right: -3,
                        minWidth: 15,
                        height: 15,
                        padding: '0 3px',
                        borderRadius: 999,
                        background: '#E2B86B',
                        color: '#090C11',
                        fontSize: 9.5,
                        fontWeight: 800,
                        fontFamily: 'var(--font-mono)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        lineHeight: 1,
                      }}
                    >
                      {warehousePendingCount > 9 ? '9+' : warehousePendingCount}
                    </span>
                  )}
                </button>
              )}

              {onSwitchToGlobal && !mpFreeReview && (
                <button
                  id="btn-switch-to-global"
                  type="button"
                  className="hud-icon-btn"
                  onClick={onSwitchToGlobal}
                  title="海外版 App · Global Edition (EN / 日本語 / 한국어 / 繁體中文)"
                  aria-label="切换至海外版 App"
                  style={{ color: '#38bdf8' }}
                >
                  <IconGlobe size={15} />
                </button>
              )}

              <button
                id="btn-sound-toggle"
                type="button"
                className="hud-icon-btn"
                onClick={onToggleSound}
                title={state.soundEnabled ? '关闭音效' : '开启音效'}
                aria-label={state.soundEnabled ? '关闭音效' : '开启音效'}
              >
                {state.soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
              </button>

              <button
                id="btn-parent-panel"
                type="button"
                className="hud-icon-btn"
                onClick={() => onSelectTab('parent')}
                title="系统终端设置"
                aria-label="系统终端设置"
                style={
                  activeTab === 'parent'
                    ? { borderColor: 'var(--accent-amber)', color: 'var(--accent-amber)' }
                    : undefined
                }
              >
                <Settings size={16} />
              </button>

              <button
                id="btn-switch-account"
                type="button"
                className="hud-icon-btn"
                onClick={onLogout}
                title="切换干员账号"
                aria-label="切换干员账号"
              >
                <LogOut size={15} />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Native Smartphone Fixed Bottom Tab Bar (outside header so position:fixed anchors cleanly to viewport) */}
      <nav className="mobile-bottom-nav" aria-label="移动端底部导航">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={`mob-${item.id}`}
              id={`mob-nav-${item.id}`}
              type="button"
              className={`mobile-nav-btn ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => onSelectTab(item.id)}
            >
              <Icon size={17} />
              <span>{item.shortLabel}</span>
              {item.badge && item.badge > 0 ? (
                <span className="mobile-nav-badge">{item.badge}</span>
              ) : null}
            </button>
          );
        })}
      </nav>
    </>
  );
}
