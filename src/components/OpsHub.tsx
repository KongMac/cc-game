import { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Crosshair,
  Flame,
  Hammer,
  PenTool,
  Radio,
  ShieldAlert,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react';
import { RANK_LADDER } from '../data/gameCatalog';
import { SECTOR_MAP, SECTORS, SPRINT_30_DAYS } from '../data/sectors';
import { VOCAB_LIST } from '../data/vocab';
import type { NavTab, PlayerState, SectorId } from '../types/game';
import { SFX } from '../utils/sound';
import {
  computeOperatorStats,
  getDaysLeftToExam,
  getSprintDay,
  getTodayKey,
  isTodayWeekend,
} from '../utils/storage';
import type { HaidianOpsSubMode } from './HaidianOpsLab';

interface OpsHubProps {
  state: PlayerState;
  onDeploySector: (sector: SectorId) => void;
  onNavigate: (tab: NavTab, sector?: SectorId) => void;
  onOpenSpecialOps: (mode: HaidianOpsSubMode, sector?: SectorId) => void;
}

export function OpsHub({ state, onDeploySector, onNavigate, onOpenSpecialOps }: OpsHubProps) {
  const sprintDay = getSprintDay(state);
  const daysLeft = getDaysLeftToExam(state);
  const [inspectDay, setInspectDay] = useState<number>(sprintDay);

  const todayPlan = SPRINT_30_DAYS[sprintDay - 1] || SPRINT_30_DAYS[0];
  const inspectedPlan = SPRINT_30_DAYS[inspectDay - 1] || todayPlan;

  const rank = RANK_LADDER[state.rankIndex] || RANK_LADDER[0];
  const stats = useMemo(() => computeOperatorStats(state), [state]);
  const todayLog = state.dailyLogs[getTodayKey()];
  const activeMinutes = Math.floor((todayLog?.activeSeconds || 0) / 60);
  const isWeekend = isTodayWeekend();
  const goalMinutes = isWeekend ? state.weekendGoalMinutes : state.weekdayGoalMinutes;
  const timePct = Math.min(100, Math.round(((todayLog?.activeSeconds || 0) / (goalMinutes * 60)) * 100));
  const pendingBounties = state.wrongBounties.filter((b) => !b.defeated).length;
  const mythicCount = Object.values(state.mythicStash).reduce((a, b) => a + b, 0);

  const contracts = [
    {
      key: 'vocab',
      title: '合约 01 · 声纹截听 & 密钥破译',
      reward: '+3,600 币',
      done: (todayLog?.vocabPracticed || 0) >= 6 || !!todayLog?.phasesDone.vocab,
      desc: '接听前线无线电频段或 3 阶手敲密钥，赢高额启动赏金',
      actionLabel: '接通无线电/靶场',
      onClick: () => onOpenSpecialOps('radio', todayPlan.primarySector),
    },
    {
      key: 'grammar',
      title: '合约 02 · 突破 3D 敌军火力点',
      reward: '+精炼铁锭',
      done: (todayLog?.grammarAnswered || 0) >= 4 || !!todayLog?.phasesDone.grammar,
      desc: `空降 ${SECTOR_MAP[todayPlan.primarySector].unitLabel} 3D 战场，听无线电+击破机甲波次`,
      actionLabel: '空降 3D 战场',
      onClick: () => onDeploySector(todayPlan.primarySector),
    },
    {
      key: 'intel',
      title: '合约 03 · 绝密摸金成功撤离',
      reward: '+排位星 & 钻石',
      done: (todayLog?.raidsCompleted || 0) >= 1 || !!todayLog?.phasesDone.intel,
      desc: '炸开声纹雷达塔与红光保险箱，冲进绿烟乘 3D 直升机撤离',
      actionLabel: '发起 3D 撤离',
      onClick: () => onDeploySector(todayPlan.primarySector),
    },
    {
      key: 'writing',
      title: '合约 04 · 发送 S 级前线电报',
      reward: '+金箔徽章概率',
      done: (todayLog?.writingCompleted || 0) >= 1 || !!todayLog?.phasesDone.writing,
      desc: '用战术词块组装 1 封前线加密战报，赢钻石材料',
      actionLabel: '进入电报室',
      onClick: () => onNavigate('writing', todayPlan.primarySector),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Hero Key Art Operations Center */}
      <section className="hero-ops">
        <img
          src="./assets/tactical-valley.jpg"
          alt="Delta Lexicon Tactical Extraction Valley"
          className="hero-ops-bg"
        />
        <div className="hero-ops-scrim" />

        <div className="hero-ops-content">
          <div style={{ flex: 1, minWidth: 280 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
              <span className="tag tag-amber">
                S1 赛季通行证 · 第 {sprintDay}/30 天
              </span>
              <span className="tag tag-crimson">赛季剩余 {daysLeft} 天</span>
              <span className="tag tag-cyan">
                {isWeekend ? '周末双倍赏金开放中' : '今日赏金合约已刷新'}
              </span>
            </div>

            <h1 className="hero-title">{todayPlan.focusTitle}</h1>
            <p className="hero-subtitle">
              今日高爆战区：
              <strong>
                {SECTOR_MAP[todayPlan.primarySector].unitLabel}（{SECTOR_MAP[todayPlan.primarySector].titleEn}）
              </strong>
              。空降 3D 战场听无线电狙击机甲、破解声纹雷达塔与黄金武器箱、摸出红色「大红」绝密件并升级你的 3D 方块基地！
            </p>

            <div className="hero-actions">
              <button
                id="btn-hero-launch-today"
                type="button"
                className="btn btn-primary btn-lg"
                onClick={() => {
                  SFX.click();
                  onDeploySector(todayPlan.primarySector);
                }}
              >
                <Crosshair size={18} />
                <span>空降 3D 战场（{SECTOR_MAP[todayPlan.primarySector].unitLabel}）· 立刻开打！</span>
              </button>
              <button
                id="btn-hero-radio-ops"
                type="button"
                className="btn btn-emerald"
                onClick={() => {
                  SFX.radioBeep();
                  onOpenSpecialOps('radio', todayPlan.primarySector);
                }}
              >
                <Radio size={16} /> 无线电截听 & 派单
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  SFX.click();
                  onNavigate('base');
                }}
              >
                <Hammer size={16} /> 3D 方块基地 ({state.baseGrid.length} 建筑)
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  SFX.click();
                  onNavigate('writing', todayPlan.primarySector);
                }}
              >
                <PenTool size={16} /> 加密电报室
              </button>
            </div>
          </div>

          {/* Operator Combat Card */}
          <div className="operator-card-mini">
            <div className="operator-header-row">
              <img src="./assets/operator-avatar.jpg" alt="Operator" className="operator-avatar-lg" />
              <div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)' }}>
                  特战干员 · {state.callsign}
                </div>
                <div style={{ fontWeight: 700, fontSize: 17, color: rank.color }}>
                  {rank.name} · {state.rankStars}★
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  大红藏品：<strong style={{ color: '#f43f5e' }}>{mythicCount} 件</strong> · 护甲{' '}
                  <strong style={{ color: 'var(--accent-emerald)' }}>{stats.maxHp} HP</strong>
                </div>
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 5 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Clock size={12} color="var(--accent-emerald)" /> 今日行动能量条
                </span>
                <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--accent-emerald)' }}>
                  {activeMinutes} / {goalMinutes}m ({timePct}%)
                </span>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${timePct}%` }} />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-secondary)' }}>
              <span>安全箱：{stats.safeBoxSlots} 格</span>
              <span style={{ color: pendingBounties > 0 ? 'var(--accent-crimson)' : 'var(--accent-emerald)' }}>
                黑名单追缉：{pendingBounties} 目标
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Today's 4 Bounty Contracts */}
      <section className="panel">
        <div className="section-header">
          <h2 className="section-title">
            <Target size={19} color="var(--accent-amber)" />
            今日赏金合约（任意顺序完成，解锁赛季大红爆率加成）
          </h2>
          {pendingBounties > 0 && (
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => onNavigate('bounty')}
            >
              <ShieldAlert size={14} /> 追缉 {pendingBounties} 个在逃目标（双倍赏金）
            </button>
          )}
        </div>

        <div className="grid-4">
          {contracts.map((p) => (
            <div key={p.key} className={`phase-card ${p.done ? 'done' : ''}`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className={`tag ${p.done ? 'tag-emerald' : 'tag-amber'}`}>{p.reward}</span>
                {p.done && <CheckCircle2 size={16} color="var(--accent-emerald)" />}
              </div>
              <strong style={{ fontSize: 14.5 }}>{p.title}</strong>
              <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', margin: '0 0 8px' }}>{p.desc}</p>
              <button
                type="button"
                className={`btn btn-sm ${p.done ? 'btn-secondary' : 'btn-primary'}`}
                style={{ marginTop: 'auto' }}
                onClick={() => {
                  SFX.click();
                  p.onClick();
                }}
              >
                {p.done ? '已达成 · 继续刷金' : p.actionLabel}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* 9 Tactical Extraction Sectors */}
      <section className="panel">
        <div className="section-header">
          <div>
            <h2 className="section-title">
              <Flame size={19} color="var(--accent-crimson)" />
              全战区战术地图（点击任意战区空降摸金）
            </h2>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: '4px 0 0' }}>
              难度越高，产出高纯钻石、下界合金与绝密「大红」的概率越高！
            </p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate('bounty')}>
            <Trophy size={14} /> 发起王者排位晋级战
          </button>
        </div>

        <div className="grid-3">
          {SECTORS.map((sec) => {
            const prog = state.sectorProgress[sec.id];
            const secWords = VOCAB_LIST.filter((w) => w.sector === sec.id);
            const unlockedKeys = secWords.filter(
              (w) => (state.vocabMastery[w.id]?.spellingHits || 0) > 0
            ).length;
            const explorePct = Math.round((unlockedKeys / Math.max(1, secWords.length)) * 100);
            const isTodayHot = sec.id === todayPlan.primarySector;
            const tierBadge =
              sec.difficulty === 3 ? '绝密红区' : sec.difficulty === 2 ? '高危橙区' : '常规蓝区';
            const tierCls =
              sec.difficulty === 3 ? 'tag-crimson' : sec.difficulty === 2 ? 'tag-amber' : 'tag-cyan';

            return (
              <div
                key={sec.id}
                className={`sector-card ${isTodayHot ? 'featured' : ''}`}
                onClick={() => {
                  SFX.click();
                  onDeploySector(sec.id);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && onDeploySector(sec.id)}
              >
                <div className="sector-code-row">
                  <span className="sector-code">
                    {sec.code} · {sec.unitLabel}
                  </span>
                  <div style={{ display: 'flex', gap: 5 }}>
                    {isTodayHot && <span className="tag tag-emerald">高爆热点</span>}
                    <span className={`tag ${tierCls}`}>{tierBadge}</span>
                  </div>
                </div>

                <div>
                  <div style={{ fontWeight: 700, fontSize: 16, color: '#fff' }}>{sec.titleEn}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--accent-amber)' }}>{sec.titleZh}</div>
                </div>

                <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                  {sec.grammarTopic}
                </div>

                <div style={{ marginTop: 'auto', paddingTop: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginBottom: 4 }}>
                    <span style={{ color: 'var(--text-muted)' }}>
                      密钥探索：{unlockedKeys}/{secWords.length}
                    </span>
                    <span style={{ color: 'var(--accent-emerald)', fontFamily: 'var(--font-mono)' }}>
                      成功撤离 {prog.raidsCleared} 次
                    </span>
                  </div>
                  <div className="progress-track">
                    <div
                      className={`progress-fill ${explorePct >= 70 ? '' : 'progress-fill-amber'}`}
                      style={{ width: `${Math.max(explorePct, prog.raidsCleared > 0 ? 15 : 0)}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 30-Day Season Battle Pass Calendar */}
      <section className="panel">
        <div className="section-header">
          <h2 className="section-title">
            <Calendar size={19} color="var(--accent-cyan)" />
            S1 赛季 30 天通行证路线（点击任意天数查看高爆战区）
          </h2>
          <span className="tag tag-emerald">
            <Sparkles size={12} /> 每日打卡解锁稀有方块与大红爆率
          </span>
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
          {SPRINT_30_DAYS.map((d) => {
            const isToday = d.day === sprintDay;
            const isInspected = d.day === inspectDay;
            const isPast = d.day < sprintDay;
            return (
              <button
                key={d.day}
                type="button"
                className={`btn btn-sm ${isInspected ? 'btn-primary' : isToday ? 'btn-emerald' : 'btn-secondary'}`}
                style={{
                  minWidth: 46,
                  padding: '5px 8px',
                  opacity: isPast && !isInspected ? 0.65 : 1,
                }}
                onClick={() => setInspectDay(d.day)}
              >
                D{d.day}
              </button>
            );
          })}
        </div>

        <div className="panel-inset" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4 }}>
              <span className="tag tag-amber">Season Day {inspectedPlan.day}</span>
              <span className="tag tag-cyan">主战区：{SECTOR_MAP[inspectedPlan.primarySector].unitLabel}</span>
              <span className="tag">联动：{SECTOR_MAP[inspectedPlan.reviewSector].unitLabel}</span>
            </div>
            <div style={{ fontWeight: 700, fontSize: 16 }}>{inspectedPlan.focusTitle}</div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
              <strong>日常合约：</strong>
              {inspectedPlan.weekdayMission}
            </div>
            <div style={{ fontSize: 13, color: 'var(--accent-emerald)', marginTop: 2 }}>
              <strong>周末特别悬赏：</strong>
              {inspectedPlan.weekendBonus}
            </div>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onDeploySector(inspectedPlan.primarySector)}
          >
            空降 Day {inspectedPlan.day} 战区 →
          </button>
        </div>
      </section>
    </div>
  );
}
