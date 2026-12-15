import {
  BookOpen,
  Calculator,
  Clock,
  Coins,
  Crosshair,
  Hammer,
  LogOut,
  PenTool,
  Settings,
  ShieldAlert,
  Target,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { RANK_LADDER } from '../data/gameCatalog';
import type { NavTab, PlayerState } from '../types/game';
import { getTodayKey, isTodayWeekend } from '../utils/storage';

interface TopHudProps {
  state: PlayerState;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onToggleSound: () => void;
  onLogout: () => void;
  isSessionActive: boolean;
}

export function TopHud({
  state,
  activeTab,
  onSelectTab,
  onToggleSound,
  onLogout,
  isSessionActive,
}: TopHudProps) {
  const rank = RANK_LADDER[state.rankIndex] || RANK_LADDER[0];
  const todayLog = state.dailyLogs[getTodayKey()];
  const activeMinutes = Math.floor((todayLog?.activeSeconds || 0) / 60);
  const activeSecondsRem = (todayLog?.activeSeconds || 0) % 60;
  const goalMinutes = isTodayWeekend() ? state.weekendGoalMinutes : state.weekdayGoalMinutes;
  const pendingBounties = state.wrongBounties.filter((b) => !b.defeated).length;

  const navItems: {
    id: NavTab;
    label: string;
    shortLabel: string;
    icon: typeof Target;
    badge?: number;
  }[] = [
    { id: 'hub', label: '指挥大厅', shortLabel: '大厅', icon: Target },
    { id: 'raid', label: '3D 摸金战场', shortLabel: '3D战', icon: Crosshair },
    { id: 'vocab', label: '靶场&情报', shortLabel: '情报', icon: BookOpen },
    { id: 'writing', label: '加密电报室', shortLabel: '电报', icon: PenTool },
    { id: 'base', label: '3D 方块基地', shortLabel: '基地', icon: Hammer },
    { id: 'bounty', label: '追缉&排位', shortLabel: '排位', icon: ShieldAlert, badge: pendingBounties },
    { id: 'math', label: '弹道解算', shortLabel: '数学', icon: Calculator },
  ];

  return (
    <>
      <header className="top-hud">
        <div className="top-hud-inner">
          <div
            className="brand-lockup"
            onClick={() => onSelectTab('hub')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && onSelectTab('hub')}
          >
            <img src="./assets/operator-avatar.jpg" alt="Operator Emblem" className="brand-emblem" />
            <div>
              <div className="brand-title">三角洲：词境突围</div>
              <div className="brand-sub">DELTA LEXICON · {state.callsign}</div>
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
                  <span>{item.label}</span>
                  {item.badge && item.badge > 0 ? (
                    <span className="hud-badge-count">{item.badge}</span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          <div className="hud-status-group">
            <div
              className={`hud-stat-chip hud-timer-chip ${isSessionActive ? '' : 'paused'}`}
              title={
                isSessionActive
                  ? `今日行动续航计时（达成 ${goalMinutes}m 满额领赛季宝箱）`
                  : '暂离待机中'
              }
            >
              <Clock size={14} />
              <span>
                {String(activeMinutes).padStart(2, '0')}:{String(activeSecondsRem).padStart(2, '0')}/
                {goalMinutes}m
              </span>
            </div>

            <div
              className="hud-stat-chip hud-rank-chip"
              style={{ color: rank.color }}
              title={`排位段位：${rank.name} ${state.rankStars}星`}
            >
              <span>
                {rank.name} {state.rankStars}★
              </span>
            </div>

            <div className="hud-stat-chip hud-coin-chip" title="哈夫币">
              <Coins size={14} />
              <span>{state.havocCoins.toLocaleString()}</span>
            </div>

            <button
              id="btn-sound-toggle"
              type="button"
              className="hud-icon-btn"
              onClick={onToggleSound}
              title={state.soundEnabled ? '关闭音效' : '开启音效'}
            >
              {state.soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>

            <button
              id="btn-parent-panel"
              type="button"
              className="hud-icon-btn"
              onClick={() => onSelectTab('parent')}
              title="系统终端设置"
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
            >
              <LogOut size={15} />
            </button>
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
