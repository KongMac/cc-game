import { useCallback, useEffect, useRef, useState } from 'react';
import { BountyBoard } from './components/BountyBoard';
import type { HaidianOpsSubMode } from './components/HaidianOpsLab';
import { LoginGate } from './components/LoginGate';
import { MathPreview } from './components/MathPreview';
import { OpsHub } from './components/OpsHub';
import { ParentDashboard } from './components/ParentDashboard';
import { RaidMission } from './components/RaidMission';
import { TopHud } from './components/TopHud';
import { VocabArmory } from './components/VocabArmory';
import { VoxelBase } from './components/VoxelBase';
import { WritingStudio } from './components/WritingStudio';
import { GEAR_CATALOG, LOOT_POOL } from './data/gameCatalog';
import type {
  LootItem,
  MaterialType,
  NavTab,
  PlayerState,
  SectorId,
  SkillDimension,
  WrongBounty,
} from './types/game';
import { setGlobalSoundEnabled } from './utils/sound';
import {
  addRankStars,
  createDemoTestState,
  createEmptyDailyLog,
  createInitialPlayerState,
  getActiveAccountId,
  getBuildingUpgradeCost,
  getTodayKey,
  loadPlayerState,
  recordDimensionHit,
  recordWrongBounty,
  savePlayerState,
  setActiveAccountId,
  updateVocabMastery,
} from './utils/storage';

function resolveInitialAccount(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const qAcc = params.get('account')?.trim().toLowerCase();
    if (qAcc) {
      setActiveAccountId(qAcc);
      return qAcc;
    }
  } catch {
    // ignore
  }
  return getActiveAccountId();
}

export function App() {
  const [accountId, setAccountId] = useState<string | null>(() => resolveInitialAccount());
  const [state, setState] = useState<PlayerState>(() =>
    accountId ? loadPlayerState(accountId) : createInitialPlayerState()
  );
  const [activeTab, setActiveTab] = useState<NavTab>('hub');
  const [activeSector, setActiveSector] = useState<SectorId>('U1');
  const [armoryLaunch, setArmoryLaunch] = useState<{
    key: number;
    mode: 'browse' | 'ops';
    opsMode: HaidianOpsSubMode;
  }>({ key: 0, mode: 'browse', opsMode: 'radio' });
  const [toast, setToast] = useState<string>('');
  const [isSessionActive, setIsSessionActive] = useState(true);
  const lastActivityRef = useRef<number>(0);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 3400);
  }, []);

  const handleLogin = (acc: string) => {
    setActiveAccountId(acc);
    setAccountId(acc);
    setState(loadPlayerState(acc));
    setActiveTab('hub');
    showToast(acc === 'test' ? '已接入测试演示账号（预置第 5 天完整战绩）' : `欢迎归队，干员 ${acc.toUpperCase()}！`);
  };

  const handleLogout = () => {
    setActiveAccountId(null);
    setAccountId(null);
    setActiveTab('hub');
  };

  // Sync sound setting & persist per-account state
  useEffect(() => {
    setGlobalSoundEnabled(state.soundEnabled);
    if (accountId) {
      savePlayerState(accountId, state);
    }
  }, [accountId, state]);

  // Anti-AFK real active learning timer (ticks only while logged in, interacting within 45s & tab visible)
  useEffect(() => {
    if (!accountId) return;
    lastActivityRef.current = Date.now();
    const bump = () => {
      lastActivityRef.current = Date.now();
      setIsSessionActive(true);
    };
    const events: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, bump, { passive: true }));

    const timer = window.setInterval(() => {
      const hidden = document.visibilityState !== 'visible';
      const idle = Date.now() - lastActivityRef.current > 45_000;
      if (hidden || idle) {
        setIsSessionActive(false);
        return;
      }
      setIsSessionActive(true);
      if (activeTab === 'parent') return;

      const today = getTodayKey();
      setState((prev) => {
        const cur = prev.dailyLogs[today] || createEmptyDailyLog(today);
        return {
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [today]: {
              ...cur,
              activeSeconds: cur.activeSeconds + 1,
            },
          },
        };
      });
    }, 1000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, bump));
      window.clearInterval(timer);
    };
  }, [accountId, activeTab]);

  const handleDeploySector = (sector: SectorId) => {
    setActiveSector(sector);
    setActiveTab('raid');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigate = (tab: NavTab, sector?: SectorId) => {
    if (sector) setActiveSector(sector);
    if (tab === 'vocab') {
      setArmoryLaunch((prev) => ({ key: prev.key + 1, mode: 'browse', opsMode: 'radio' }));
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenSpecialOps = (opsMode: HaidianOpsSubMode, sector?: SectorId) => {
    if (sector) setActiveSector(sector);
    setArmoryLaunch((prev) => ({ key: prev.key + 1, mode: 'ops', opsMode }));
    setActiveTab('vocab');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRecordAnswer = (payload: {
    dimension: SkillDimension;
    correct: boolean;
    vocabId?: string;
    vocabMode?: 'recognition' | 'spelling';
    wrongBounty?: Omit<WrongBounty, 'id' | 'createdAt' | 'defeated'>;
    coinsBonus?: number;
  }) => {
    const today = getTodayKey();
    setState((prev) => {
      let next = recordDimensionHit(prev, payload.dimension, payload.correct);
      if (payload.vocabId && payload.vocabMode) {
        next = updateVocabMastery(next, payload.vocabId, payload.vocabMode, payload.correct);
      }
      if (!payload.correct && payload.wrongBounty) {
        next = recordWrongBounty(next, payload.wrongBounty);
      }
      if (payload.coinsBonus && payload.coinsBonus > 0) {
        next = { ...next, havocCoins: next.havocCoins + payload.coinsBonus };
      }

      const log = next.dailyLogs[today] || createEmptyDailyLog(today);
      next = {
        ...next,
        dailyLogs: {
          ...next.dailyLogs,
          [today]: {
            ...log,
            vocabPracticed: log.vocabPracticed + (payload.dimension === 'vocab' ? 1 : 0),
            grammarAnswered: log.grammarAnswered + (payload.dimension === 'grammar' ? 1 : 0),
          },
        },
      };
      return next;
    });
  };

  const handleCompleteRaid = (payload: {
    sector: SectorId;
    extracted: boolean;
    securedLoot: LootItem[];
    materials: Partial<Record<MaterialType, number>>;
    coinsEarned: number;
    starsDelta: number;
    accuracyPct: number;
    xpEarned: number;
  }) => {
    const today = getTodayKey();
    setState((prev) => {
      let next = addRankStars(prev, payload.starsDelta);
      const nextMaterials = { ...next.materials };
      (Object.entries(payload.materials) as [MaterialType, number][]).forEach(([k, v]) => {
        if (v > 0) nextMaterials[k] = (nextMaterials[k] || 0) + v;
      });

      const nextMythic = { ...next.mythicStash };
      for (const item of payload.securedLoot) {
        if (item.isMythicCollectible) {
          nextMythic[item.id] = (nextMythic[item.id] || 0) + 1;
        }
      }

      const prevSec = next.sectorProgress[payload.sector];
      const log = next.dailyLogs[today] || createEmptyDailyLog(today);

      next = {
        ...next,
        xp: next.xp + payload.xpEarned,
        havocCoins: next.havocCoins + payload.coinsEarned,
        materials: nextMaterials,
        mythicStash: nextMythic,
        sectorProgress: {
          ...next.sectorProgress,
          [payload.sector]: {
            ...prevSec,
            raidsCleared: prevSec.raidsCleared + (payload.extracted ? 1 : 0),
            bestScore: Math.max(prevSec.bestScore, payload.accuracyPct),
          },
        },
        dailyLogs: {
          ...next.dailyLogs,
          [today]: {
            ...log,
            raidsCompleted: log.raidsCompleted + (payload.extracted ? 1 : 0),
            phasesDone: {
              ...log.phasesDone,
              vocab: true,
              grammar: true,
              intel: payload.extracted || log.phasesDone.intel,
            },
          },
        },
      };
      return next;
    });

    showToast(
      payload.extracted
        ? `成功撤离！入账 +${payload.coinsEarned.toLocaleString()} 哈夫币 & 排位 +${payload.starsDelta}★`
        : `安全箱保底撤离！逃脱目标已录入黑名单追缉令`
    );
  };

  const handleSaveEssay = (payload: {
    sector: SectorId;
    title: string;
    text: string;
    score: number;
  }) => {
    const today = getTodayKey();
    const rewardCoins = payload.score * 650;
    const bonusMythic = payload.score >= 12 ? LOOT_POOL.find((i) => i.id === 'lt-l2') : null;

    setState((prev) => {
      let next = payload.score >= 10 ? addRankStars(prev, 1) : prev;
      const log = next.dailyLogs[today] || createEmptyDailyLog(today);
      const nextMythic = { ...next.mythicStash };
      if (bonusMythic) {
        nextMythic[bonusMythic.id] = (nextMythic[bonusMythic.id] || 0) + 1;
      }

      next = {
        ...next,
        havocCoins: next.havocCoins + rewardCoins,
        materials: {
          ...next.materials,
          diamond: next.materials.diamond + (payload.score >= 11 ? 2 : 1),
          lapis: next.materials.lapis + 2,
        },
        mythicStash: nextMythic,
        dimensionStats: {
          ...next.dimensionStats,
          writing: {
            correct: next.dimensionStats.writing.correct + (payload.score >= 9 ? 1 : 0),
            total: next.dimensionStats.writing.total + 1,
          },
        },
        sectorProgress: {
          ...next.sectorProgress,
          [payload.sector]: {
            ...next.sectorProgress[payload.sector],
            writingCleared: true,
          },
        },
        savedEssays: [
          {
            id: `es-${Date.now()}`,
            sector: payload.sector,
            title: payload.title,
            text: payload.text,
            score: payload.score,
            createdAt: Date.now(),
          },
          ...next.savedEssays,
        ].slice(0, 30),
        dailyLogs: {
          ...next.dailyLogs,
          [today]: {
            ...log,
            writingCompleted: log.writingCompleted + 1,
            phasesDone: { ...log.phasesDone, writing: true },
          },
        },
      };
      return next;
    });

    showToast(
      `前线战报已发送（评定 ${payload.score}/15）！空投 +${rewardCoins.toLocaleString()} 哈夫币 & 高纯钻石${
        bonusMythic ? ' + 皇家金箔徽章！' : ''
      }`
    );
  };

  const handleBuildOrUpgrade = (tileIndex: number, buildingId: string) => {
    setState((prev) => {
      const existing = prev.baseGrid.find((b) => b.tileIndex === tileIndex);
      const targetLevel = existing ? existing.level + 1 : 1;
      const cost = getBuildingUpgradeCost(buildingId, targetLevel);

      if (prev.havocCoins < cost.coins) return prev;
      for (const [m, need] of Object.entries(cost.materials) as [MaterialType, number][]) {
        if ((prev.materials[m] || 0) < need) return prev;
      }

      const nextMaterials = { ...prev.materials };
      for (const [m, need] of Object.entries(cost.materials) as [MaterialType, number][]) {
        nextMaterials[m] = (nextMaterials[m] || 0) - need;
      }

      const nextGrid = existing
        ? prev.baseGrid.map((b) =>
            b.tileIndex === tileIndex ? { ...b, level: targetLevel } : b
          )
        : [...prev.baseGrid, { tileIndex, buildingId, level: 1 }];

      return {
        ...prev,
        havocCoins: prev.havocCoins - cost.coins,
        materials: nextMaterials,
        baseGrid: nextGrid,
      };
    });
    showToast('方块战术基地建设完成！干员局内战力已实时提升！');
  };

  const handleCraftOrEquipGear = (gearId: string) => {
    const gear = GEAR_CATALOG.find((g) => g.id === gearId);
    if (!gear) return;
    setState((prev) => {
      const owned = prev.unlockedGear.includes(gearId);
      if (owned) {
        return {
          ...prev,
          equippedGear: { ...prev.equippedGear, [gear.slot]: gearId },
        };
      }
      if (prev.havocCoins < gear.coinCost) return prev;
      for (const [m, need] of Object.entries(gear.recipe) as [MaterialType, number][]) {
        if ((prev.materials[m] || 0) < need) return prev;
      }
      const nextMaterials = { ...prev.materials };
      for (const [m, need] of Object.entries(gear.recipe) as [MaterialType, number][]) {
        nextMaterials[m] = (nextMaterials[m] || 0) - need;
      }
      return {
        ...prev,
        havocCoins: prev.havocCoins - gear.coinCost,
        materials: nextMaterials,
        unlockedGear: [...prev.unlockedGear, gearId],
        equippedGear: { ...prev.equippedGear, [gear.slot]: gearId },
      };
    });
    showToast(`已装备「${gear.name}」，下局撤离立刻生效！`);
  };

  const handleDefeatBounty = (bountyId: string, rewardCoins: number) => {
    setState((prev) => ({
      ...prev,
      havocCoins: prev.havocCoins + rewardCoins,
      wrongBounties: prev.wrongBounties.map((b) =>
        b.id === bountyId ? { ...b, defeated: true } : b
      ),
    }));
    showToast(`悬赏击杀！追回 +${rewardCoins.toLocaleString()} 哈夫币！`);
  };

  const handleFinishPromoExam = (passed: boolean) => {
    if (!passed) return;
    setState((prev) => {
      const promoted = addRankStars(prev, 2);
      return {
        ...promoted,
        havocCoins: promoted.havocCoins + 5000,
        materials: {
          ...promoted.materials,
          diamond: promoted.materials.diamond + 2,
          netherite: promoted.materials.netherite + 1,
        },
      };
    });
    showToast('排位晋级赛胜利！排位 +2★，奖励下界合金 ×1 + 5,000 哈夫币！');
  };

  const handleImportState = (jsonStr: string) => {
    try {
      const parsed = JSON.parse(jsonStr) as PlayerState;
      if (!parsed || typeof parsed.havocCoins !== 'number') return false;
      setState(parsed);
      return true;
    } catch {
      return false;
    }
  };

  if (!accountId) {
    return <LoginGate onLogin={handleLogin} />;
  }

  return (
    <div className="app-shell">
      <TopHud
        state={state}
        activeTab={activeTab}
        onSelectTab={(t) => setActiveTab(t)}
        onToggleSound={() => setState((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))}
        onLogout={handleLogout}
        isSessionActive={isSessionActive}
      />

      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: 22,
            right: 22,
            zIndex: 100,
            background: '#17212b',
            border: '1px solid var(--accent-amber)',
            color: '#fff',
            padding: '11px 16px',
            borderRadius: 10,
            boxShadow: '0 10px 28px rgba(0,0,0,0.6)',
            fontWeight: 600,
            fontSize: 13.5,
            maxWidth: 380,
          }}
        >
          {toast}
        </div>
      )}

      <main className="main-content">
        {activeTab === 'hub' && (
          <OpsHub
            state={state}
            onDeploySector={handleDeploySector}
            onNavigate={handleNavigate}
            onOpenSpecialOps={handleOpenSpecialOps}
          />
        )}

        {activeTab === 'raid' && (
          <RaidMission
            key={activeSector}
            state={state}
            initialSector={activeSector}
            onCompleteRaid={handleCompleteRaid}
            onRecordAnswer={handleRecordAnswer}
            onJumpToWriting={(sec) => handleNavigate('writing', sec)}
          />
        )}

        {activeTab === 'vocab' && (
          <VocabArmory
            key={`${armoryLaunch.key}-${activeSector}`}
            state={state}
            initialMode={armoryLaunch.mode}
            initialOpsMode={armoryLaunch.opsMode}
            initialSector={activeSector}
            onRecordAnswer={handleRecordAnswer}
          />
        )}

        {activeTab === 'writing' && (
          <WritingStudio
            key={activeSector}
            state={state}
            initialSector={activeSector}
            onSaveEssay={handleSaveEssay}
          />
        )}

        {activeTab === 'base' && (
          <VoxelBase
            state={state}
            onBuildOrUpgrade={handleBuildOrUpgrade}
            onCraftOrEquipGear={handleCraftOrEquipGear}
          />
        )}

        {activeTab === 'bounty' && (
          <BountyBoard
            state={state}
            onDefeatBounty={handleDefeatBounty}
            onFinishPromoExam={handleFinishPromoExam}
          />
        )}

        {activeTab === 'math' && (
          <MathPreview
            onEarnMathReward={(coins) => {
              if (coins > 0) {
                setState((prev) => ({ ...prev, havocCoins: prev.havocCoins + coins }));
              }
            }}
          />
        )}

        {activeTab === 'parent' && (
          <ParentDashboard
            state={state}
            onUpdateSettings={(patch) => setState((prev) => ({ ...prev, ...patch }))}
            onImportState={handleImportState}
            onResetProgress={() => {
              const fresh =
                accountId === 'test'
                  ? createDemoTestState()
                  : createInitialPlayerState(accountId.toUpperCase());
              setState(fresh);
              showToast('已重置当前账号的游戏与学习存档');
            }}
          />
        )}
      </main>
    </div>
  );
}

export default App;
