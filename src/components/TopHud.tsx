import { useEffect, useState } from 'react';
import {
  Coins,
  LogOut,
  Maximize2,
  Menu,
  Minimize2,
  Settings,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { getPlatformBadgeLabel, isWeChatMiniProgram } from '../platform/platformBridge';
import type { NavTab, PlayerState } from '../types/game';
import {
  isInFullscreen,
  subscribeFullscreenChange,
  toggleFullscreen,
} from '../utils/fullscreenHelper';
import { isWeChatMpFreeReviewMode, isWeChatMpLearningMode } from '../utils/mpCompliance';
import { getTodayKey } from '../utils/storage';
import {
  IconBook,
  IconCardDeck,
  IconCrate,
  IconCrosshair,
  IconDiamond,
  IconGlobe,
  IconHeadphones,
  IconKey,
  IconOrbCore,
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
  onOpenGacha?: () => void;
  gachaKeysCount?: number;
  gemCount?: number;
  onOpenGemVault?: () => void;
  onSwitchToStarlight?: () => void;
  onSwitchToGlobal?: () => void;
}

const SIX_SKILL_SLOTS = [0, 1, 2, 3, 4, 5] as const;

const RING_RADIUS = 13;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const RING_SEG_GAP = 2.6;
const RING_SEG_LEN = RING_CIRCUMFERENCE / 6 - RING_SEG_GAP;

function matchMediaSafe(query: string, fallback: boolean): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return fallback;
  }
  return window.matchMedia(query).matches;
}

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
  onOpenGacha,
  gachaKeysCount = 0,
  gemCount = 0,
  onOpenGemVault,
  onSwitchToStarlight,
  onSwitchToGlobal,
}: TopHudProps) {
  const pendingBounties = state.wrongBounties.filter((b) => !b.defeated).length;
  const inWeChatMp = isWeChatMiniProgram();
  const mpLearning = isWeChatMpLearningMode();
  const mpFreeReview = isWeChatMpFreeReviewMode();

  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => isInFullscreen());
  const [isWideDesktop, setIsWideDesktop] = useState<boolean>(() =>
    matchMediaSafe('(min-width: 1200px)', true)
  );
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    matchMediaSafe('(max-width: 768px)', false)
  );

  useEffect(() => subscribeFullscreenChange(setIsFullscreen), []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mqWide = window.matchMedia('(min-width: 1200px)');
    const mqMob = window.matchMedia('(max-width: 768px)');
    const sync = () => {
      setIsWideDesktop(mqWide.matches);
      setIsMobileViewport(mqMob.matches);
    };
    sync();
    mqWide.addEventListener('change', sync);
    mqMob.addEventListener('change', sync);
    return () => {
      mqWide.removeEventListener('change', sync);
      mqMob.removeEventListener('change', sync);
    };
  }, []);

  useEffect(() => {
    if (!moreMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [moreMenuOpen]);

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
        { id: 'grammar', label: '语法', shortLabel: '语法', icon: IconBook },
        { id: 'ops', label: '听力', shortLabel: '听力', icon: IconHeadphones },
        { id: 'raid', label: '阅读', shortLabel: '阅读', icon: IconStarlight },
        { id: 'writing', label: '表达', shortLabel: '表达', icon: IconPen },
        { id: 'bounty', label: '档案', shortLabel: '档案', icon: IconShield, badge: pendingBounties },
      ]
    : [
        { id: 'vocab', label: '3D 靶场', shortLabel: '靶场', icon: IconCrosshair },
        { id: 'grammar', label: '语法', shortLabel: '语法', icon: IconBook },
        { id: 'ops', label: '听力', shortLabel: '听力', icon: IconHeadphones },
        { id: 'raid', label: '阅读', shortLabel: '阅读', icon: IconStarlight },
        { id: 'writing', label: '写作', shortLabel: '写作', icon: IconPen },
        { id: 'bounty', label: '战绩', shortLabel: '战绩', icon: IconShield, badge: pendingBounties },
      ];

  const desktopNavItems = [
    ...navItems.slice(0, 5),
    { id: 'math' as NavTab, label: '数理文史', shortLabel: '全科', icon: IconOrbCore },
    navItems[5],
  ];

  const compactCoins =
    state.havocCoins >= 10000
      ? `${(state.havocCoins / 1000).toFixed(1)}k`
      : state.havocCoins.toLocaleString();

  const handleSelectNav = (tab: NavTab) => {
    setMoreMenuOpen(false);
    onSelectTab(tab);
  };

  // Single-row compact WeChat MP mode keeps the entire header cleanly on 1 line left of the native capsule
  const singleRowMpMobile = inWeChatMp && isMobileViewport;
  const hasMenuAlertDot = warehousePendingCount > 0 || gachaKeysCount > 0;

  return (
    <>
      <header className={`top-hud ${inWeChatMp ? 'is-wechat-mp is-single-row-mp' : ''}`}>
        <div
          className="top-hud-inner"
          style={
            singleRowMpMobile
              ? {
                  flexWrap: 'nowrap',
                  alignItems: 'center',
                  gap: 4,
                }
              : undefined
          }
        >
          <div
            className="top-hud-brand-row"
            style={
              singleRowMpMobile
                ? {
                    maxWidth: 'none',
                    minHeight: 34,
                    flexShrink: 0,
                  }
                : undefined
            }
          >
            <div
              className="brand-lockup"
              onClick={() => handleSelectNav('vocab')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && handleSelectNav('vocab')}
            >
              <img src="./assets/operator-avatar.jpg" alt="Operator Emblem" className="brand-emblem" />
              <div
                className="brand-text-wrap"
                style={singleRowMpMobile ? { display: 'none' } : undefined}
              >
                <div className="brand-title">{mpLearning ? '星能智域' : '苍穹行动 · 智域突围'}</div>
                <div className="brand-sub" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span>{mpLearning ? 'STARLEX STUDIO' : 'APEX NEXUS · 五科全境'}</span>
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
            {desktopNavItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  id={`nav-${item.id}`}
                  type="button"
                  className={`hud-nav-btn ${activeTab === item.id ? 'active' : ''}`}
                  onClick={() => handleSelectNav(item.id)}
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

          {/* v18 Minimalist Right Cluster: Desktop (>=1200px) shows Starlight + 0/6 Ring + Coins + [⚙ | ☰]; Mobile/MP (<1200px) shows ONLY 0/6 Ring + Coins + [⚙ | ☰] on 1 crisp row! */}
          <div
            className="hud-status-group"
            style={
              singleRowMpMobile
                ? {
                    flex: '1 1 auto',
                    width: 'auto',
                    justifyContent: 'flex-end',
                    marginRight: 'var(--wx-capsule-right)',
                    gap: 4,
                  }
                : undefined
            }
          >
            {isWideDesktop && onSwitchToStarlight && (
              <button
                id="btn-switch-to-starlight"
                type="button"
                className="universe-switcher-pill to-starlight"
                onClick={() => {
                  setMoreMenuOpen(false);
                  onSwitchToStarlight();
                }}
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
              onClick={() => {
                setMoreMenuOpen(false);
                if (onOpenDailyPlan) onOpenDailyPlan();
                else onSelectTab('vocab');
              }}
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
                  {SIX_SKILL_SLOTS.map((idx) => {
                    const done = resolvedDimsDone[idx];
                    const rot = -90 + idx * 60;
                    const arcColor = done
                      ? resolvedDimCount >= 6
                        ? '#E2A93B'
                        : '#2EC486'
                      : 'rgba(203, 213, 225, 0.18)';
                    return (
                      <circle
                        key={idx}
                        className="skill-ring-arc"
                        cx="17"
                        cy="17"
                        r={RING_RADIUS}
                        fill="none"
                        stroke={arcColor}
                        strokeWidth={done ? 3 : 2.4}
                        strokeLinecap="butt"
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
                    fill={resolvedDimCount >= 6 ? '#E2A93B' : '#CBD5E1'}
                    fontSize="9.5"
                    fontWeight="800"
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {resolvedDimCount}/6
                  </text>
                </svg>
              </span>
            </button>

            {onOpenGemVault && (
              <button
                id="btn-top-gem-vault"
                type="button"
                className="hud-stat-chip hud-gem-chip"
                onClick={() => {
                  setMoreMenuOpen(false);
                  onOpenGemVault();
                }}
                title={
                  mpLearning
                    ? `精工钛金棱镜宝石库（共 ${gemCount} 颗 · 语法/听力/阅读/写作专属掉落）`
                    : `精工钛金棱镜宝石库（共 ${gemCount} 颗 · 仅非单词项目掉落，可兑换顶级装备）`
                }
                aria-label={`打开精工宝石库，当前 ${gemCount} 颗`}
                style={
                  singleRowMpMobile
                    ? {
                        padding: '3px 6px',
                        minHeight: 30,
                        gap: 3,
                        fontSize: 11,
                        flexShrink: 0,
                      }
                    : undefined
                }
              >
                <IconDiamond size={12} color="#CBD5E1" />
                <span style={{ fontFamily: 'var(--font-mono)', fontVariantNumeric: 'tabular-nums' }}>
                  {gemCount}
                </span>
              </button>
            )}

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
              {!isMobileViewport && !inWeChatMp && (
                <button
                  id="btn-hud-fullscreen"
                  type="button"
                  className={`hud-fullscreen-btn ${isFullscreen ? 'is-active' : ''}`}
                  onClick={() => {
                    void toggleFullscreen();
                  }}
                  title={isFullscreen ? '退出全屏 (Esc)' : '一键全屏沉浸模式'}
                  aria-label={isFullscreen ? '退出全屏' : '进入全屏'}
                >
                  {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                </button>
              )}

              <button
                id="btn-parent-panel"
                type="button"
                className="hud-icon-btn"
                onClick={() => handleSelectNav('parent')}
                title="系统终端设置"
                aria-label="系统终端设置"
                style={
                  activeTab === 'parent'
                    ? { color: '#E2A93B', background: 'rgba(226, 169, 59, 0.14)' }
                    : undefined
                }
              >
                <Settings size={15} />
              </button>

              <button
                id="btn-hud-more"
                type="button"
                className={`hud-icon-btn hud-more-btn ${moreMenuOpen ? 'active' : ''}`}
                onClick={() => setMoreMenuOpen((v) => !v)}
                aria-expanded={moreMenuOpen}
                aria-haspopup="menu"
                aria-controls="hud-more-menu"
                title="更多功能与宇宙切换"
                aria-label="更多功能与宇宙切换"
                style={{
                  position: 'relative',
                  color: moreMenuOpen ? '#E2A93B' : undefined,
                  background: moreMenuOpen ? 'rgba(226, 169, 59, 0.14)' : undefined,
                }}
              >
                {moreMenuOpen ? <X size={15} /> : <Menu size={15} />}
                {!moreMenuOpen && hasMenuAlertDot && (
                  <span
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      top: 6,
                      right: 6,
                      width: 6,
                      height: 6,
                      borderRadius: 999,
                      background: '#E2A93B',
                      boxShadow: '0 0 0 1.5px #0b0f15',
                    }}
                  />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Sleek Matte Tungsten Dropdown Popover (Sibling of .top-hud-inner so never clipped by overflow-x:hidden; 0 backdrop-filter for 60fps mobile!) */}
        {moreMenuOpen && (
          <>
            <div
              className="hud-more-backdrop"
              onClick={() => setMoreMenuOpen(false)}
              aria-hidden="true"
              style={{
                position: 'fixed',
                inset: 0,
                zIndex: 138,
                background: 'transparent',
              }}
            />
            <div
              id="hud-more-menu"
              className="hud-more-menu"
              role="menu"
              aria-label="更多功能菜单"
              style={{
                position: 'fixed',
                top: singleRowMpMobile ? 'calc(max(6px, var(--wx-capsule-top)) + 48px)' : 58,
                right: 10,
                zIndex: 140,
                width: 'min(252px, calc(100vw - 20px))',
                padding: 6,
                borderRadius: 6,
                background: '#121720',
                border: '1px solid rgba(203, 213, 225, 0.16)',
                boxShadow: '0 18px 44px rgba(0, 0, 0, 0.76), inset 0 1px 0 rgba(255, 255, 255, 0.07)',
                display: 'flex',
                flexDirection: 'column',
                gap: 3,
              }}
            >
              {isMobileViewport && (
                <button
                  id="menu-btn-math-academy"
                  type="button"
                  role="menuitem"
                  className="hud-more-item"
                  onClick={() => handleSelectNav('math')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    width: '100%',
                    minHeight: 42,
                    padding: '8px 11px',
                    borderRadius: 5,
                    background: 'rgba(226, 169, 59, 0.10)',
                    border: '1px solid rgba(226, 169, 59, 0.28)',
                    color: '#F3E3B8',
                    fontSize: 13,
                    fontWeight: 700,
                    textAlign: 'left',
                    cursor: 'pointer',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <IconOrbCore size={15} color="#E2A93B" />
                    <span>全科进阶 · 数理文史</span>
                  </span>
                  <span style={{ fontSize: 10.5, color: '#E2A93B', fontFamily: 'var(--font-mono)' }}>
                    90+ 宝石
                  </span>
                </button>
              )}

              {!isWideDesktop && onSwitchToStarlight && (
                <button
                  id="btn-switch-to-starlight"
                  type="button"
                  role="menuitem"
                  className="hud-more-item"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    onSwitchToStarlight();
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    width: '100%',
                    minHeight: 42,
                    padding: '8px 11px',
                    borderRadius: 5,
                    background: 'rgba(244, 219, 198, 0.08)',
                    border: '1px solid rgba(244, 219, 198, 0.26)',
                    color: '#F3DEC8',
                    fontSize: 13,
                    fontWeight: 700,
                    textAlign: 'left',
                    cursor: 'pointer',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <IconStarlight size={15} color="#E8C6AB" />
                    <span>切换至星穹手账</span>
                  </span>
                  <span style={{ fontSize: 10.5, color: '#D6B69C', opacity: 0.9 }}>
                    {mpLearning ? '梦想馆' : '女生宇宙'}
                  </span>
                </button>
              )}

              {onOpenWarehouse && (
                <button
                  id="menu-btn-warehouse"
                  type="button"
                  role="menuitem"
                  className="hud-more-item"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    onOpenWarehouse();
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    width: '100%',
                    minHeight: 42,
                    padding: '8px 11px',
                    borderRadius: 8,
                    background: 'transparent',
                    border: '1px solid transparent',
                    color: '#edf2f8',
                    fontSize: 13,
                    fontWeight: 600,
                    textAlign: 'left',
                    cursor: 'pointer',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <IconCrate size={15} color="#E2A93B" />
                    <span>{mpLearning ? '星能储备库' : '战备仓库'}</span>
                  </span>
                  {warehousePendingCount > 0 && (
                    <span
                      style={{
                        minWidth: 20,
                        height: 20,
                        padding: '0 6px',
                        borderRadius: 4,
                        background: 'rgba(226, 169, 59, 0.16)',
                        border: '1px solid rgba(226, 169, 59, 0.40)',
                        color: '#E2A93B',
                        fontFamily: 'var(--font-mono)',
                        fontSize: 11,
                        fontWeight: 800,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {warehousePendingCount > 9 ? '9+' : warehousePendingCount}
                    </span>
                  )}
                </button>
              )}

              {onOpenGacha && (
                <button
                  id="menu-btn-gacha"
                  type="button"
                  role="menuitem"
                  className="hud-more-item"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    onOpenGacha();
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    width: '100%',
                    minHeight: 42,
                    padding: '8px 11px',
                    borderRadius: 5,
                    background: 'transparent',
                    border: '1px solid transparent',
                    color: '#edf2f8',
                    fontSize: 13,
                    fontWeight: 600,
                    textAlign: 'left',
                    cursor: 'pointer',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <IconCardDeck size={15} color="#cbd5e1" />
                    <span>{mpLearning ? '星穹典藏图鉴' : '王牌空投抽卡'}</span>
                  </span>
                  {gachaKeysCount > 0 && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 3,
                        padding: '2px 7px',
                        borderRadius: 4,
                        background: 'rgba(226, 169, 59, 0.15)',
                        color: '#E2A93B',
                        fontFamily: 'var(--font-mono)',
                        fontSize: 11,
                        fontWeight: 800,
                      }}
                    >
                      <IconKey size={11} />
                      <span>{gachaKeysCount}</span>
                    </span>
                  )}
                </button>
              )}

              {onSwitchToGlobal && !mpFreeReview && (
                <button
                  id="btn-switch-to-global"
                  type="button"
                  role="menuitem"
                  className="hud-more-item"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    onSwitchToGlobal();
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    width: '100%',
                    minHeight: 42,
                    padding: '8px 11px',
                    borderRadius: 5,
                    background: 'transparent',
                    border: '1px solid transparent',
                    color: '#edf2f8',
                    fontSize: 13,
                    fontWeight: 600,
                    textAlign: 'left',
                    cursor: 'pointer',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <IconGlobe size={15} color="#CBD5E1" />
                    <span>海外版 Global</span>
                  </span>
                  <span style={{ fontSize: 10.5, color: '#8A99AE', fontFamily: 'var(--font-mono)' }}>
                    EN/JA/KO
                  </span>
                </button>
              )}

              <button
                id="btn-sound-toggle"
                type="button"
                role="menuitem"
                className="hud-more-item"
                onClick={onToggleSound}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  width: '100%',
                  minHeight: 42,
                  padding: '8px 11px',
                  borderRadius: 5,
                  background: 'transparent',
                  border: '1px solid transparent',
                  color: '#edf2f8',
                  fontSize: 13,
                  fontWeight: 600,
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  {state.soundEnabled ? (
                    <Volume2 size={15} color="#2EC486" />
                  ) : (
                    <VolumeX size={15} color="#8A99AE" />
                  )}
                  <span>战场音效</span>
                </span>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: state.soundEnabled ? '#2EC486' : '#8A99AE',
                  }}
                >
                  {state.soundEnabled ? '已开启' : '已静音'}
                </span>
              </button>

              <div
                style={{
                  height: 1,
                  background: 'rgba(255, 255, 255, 0.08)',
                  margin: '2px 6px',
                }}
              />

              <button
                id="btn-switch-account"
                type="button"
                role="menuitem"
                className="hud-more-item"
                onClick={() => {
                  setMoreMenuOpen(false);
                  onLogout();
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  width: '100%',
                  minHeight: 42,
                  padding: '8px 11px',
                  borderRadius: 8,
                  background: 'transparent',
                  border: '1px solid transparent',
                  color: '#9aa6b8',
                  fontSize: 13,
                  fontWeight: 600,
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
              >
                <LogOut size={15} />
                <span>切换干员账号</span>
              </button>
            </div>
          </>
        )}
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
              onClick={() => handleSelectNav(item.id)}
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
