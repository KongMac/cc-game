import {
  Coins,
  Crosshair,
  Headphones,
  LogOut,
  PenTool,
  Settings,
  ShieldAlert,
  Target,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { NavTab, PlayerState } from '../types/game';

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
  const pendingBounties = state.wrongBounties.filter((b) => !b.defeated).length;

  const navItems: {
    id: NavTab;
    label: string;
    shortLabel: string;
    icon: typeof Target;
    badge?: number;
  }[] = [
    { id: 'vocab', label: '3D 靶场', shortLabel: '靶场', icon: Target },
    { id: 'ops', label: '听力&语法', shortLabel: '听语', icon: Headphones },
    { id: 'raid', label: '完形&阅读', shortLabel: '完阅', icon: Crosshair },
    { id: 'writing', label: '作文电报', shortLabel: '作文', icon: PenTool },
    { id: 'bounty', label: '错题&战绩', shortLabel: '战绩', icon: ShieldAlert, badge: pendingBounties },
  ];

  return (
    <>
      <header className="top-hud">
        <div className="top-hud-inner">
          <div
            className="brand-lockup"
            onClick={() => onSelectTab('vocab')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && onSelectTab('vocab')}
          >
            <img src="./assets/operator-avatar.jpg" alt="Operator Emblem" className="brand-emblem" />
            <div>
              <div className="brand-title">三角洲 3D 靶场</div>
              <div className="brand-sub">DELTA LEXICON</div>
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
              className="hud-stat-chip hud-coin-chip"
              title={isSessionActive ? '哈夫币（实战中）' : '哈夫币'}
            >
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
