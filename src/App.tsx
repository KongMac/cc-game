import { useCallback, useEffect, useRef, useState } from 'react';
import { BountyBoard } from './components/BountyBoard';
import { HaidianOpsLab, type HaidianOpsSubMode } from './components/HaidianOpsLab';
import { LoginGate } from './components/LoginGate';
import { MathPreview } from './components/MathPreview';
import { OpsHub } from './components/OpsHub';
import { ParentDashboard } from './components/ParentDashboard';
import { RaidMission } from './components/RaidMission';
import { TopHud } from './components/TopHud';
import { VocabArmory } from './components/VocabArmory';
import { VoxelBase } from './components/VoxelBase';
import { WordBreakthrough } from './components/WordBreakthrough';
import { WritingStudio } from './components/WritingStudio';
import { computeRangePowerTier, getSkinSpec } from './data/campaignSystem';
import { GEAR_CATALOG, LOOT_POOL } from './data/gameCatalog';
import type { RoamArenaResult } from './game3d/TacticalRoamArena3D';
import type {
  LootItem,
  MaterialType,
  NavTab,
  PlayerState,
  SectorId,
  SkillDimension,
  StageIndex,
  WeaponSkinId,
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
  // Default landing tab: Step 1 Word Breakthrough (5-word squads for Unit 1-8!)
  const [activeTab, setActiveTab] = useState<NavTab>('vocab');
  const [activeSector, setActiveSector] = useState<SectorId>('U1');
  const [opsSubView, setOpsSubView] = useState<'haidian' | 'grammar'>('haidian');
  const [opsInitialMode, setOpsInitialMode] = useState<HaidianOpsSubMode>('radio');
  const [opsLaunchKey, setOpsLaunchKey] = useState(0);
  const [bountySubView, setBountySubView] = useState<'bounty' | 'plan' | 'math' | 'base'>('bounty');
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
    setActiveTab('vocab');
    showToast(acc === 'test' ? '已进入测试账号 · 默认直达第一单元 5 词突围' : `欢迎归队，干员 ${acc.toUpperCase()}！先过单词关！`);
  };

  const handleLogout = () => {
    setActiveAccountId(null);
    setAccountId(null);
    setActiveTab('vocab');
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
    if (tab === 'hub') {
      setBountySubView('plan');
      setActiveTab('bounty');
    } else if (tab === 'base') {
      setBountySubView('base');
      setActiveTab('bounty');
    } else if (tab === 'math') {
      setBountySubView('math');
      setActiveTab('bounty');
    } else {
      if (tab === 'bounty') setBountySubView('bounty');
      setActiveTab(tab);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenSpecialOps = (opsMode: HaidianOpsSubMode, sector?: SectorId) => {
    if (sector) setActiveSector(sector);
    setOpsSubView('haidian');
    setOpsInitialMode(opsMode);
    setOpsLaunchKey((k) => k + 1);
    setActiveTab('ops');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCompleteWordSquad = (payload: {
    sector: SectorId;
    wordsCount: number;
    firstTryPct: number;
    isBoss: boolean;
    coinsEarned: number;
    starsDelta: number;
  }) => {
    const today = getTodayKey();
    setState((prev) => {
      let next = payload.starsDelta > 0 ? addRankStars(prev, payload.starsDelta) : prev;
      const log = next.dailyLogs[today] || createEmptyDailyLog(today);
      next = {
        ...next,
        xp: next.xp + payload.wordsCount * 28,
        havocCoins: next.havocCoins + payload.coinsEarned,
        materials: {
          ...next.materials,
          iron: next.materials.iron + 2,
          redstone: next.materials.redstone + (payload.firstTryPct >= 80 ? 2 : 1),
          diamond: next.materials.diamond + (payload.isBoss && payload.firstTryPct >= 80 ? 2 : 0),
        },
        dailyLogs: {
          ...next.dailyLogs,
          [today]: {
            ...log,
            phasesDone: { ...log.phasesDone, vocab: true },
          },
        },
      };
      return next;
    });
    showToast(
      `词汇突围结算：+${payload.coinsEarned.toLocaleString()} 哈夫币${
        payload.starsDelta > 0 ? ` & 排位 +${payload.starsDelta}★` : ''
      }`
    );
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
    const alreadyOwned = state.unlockedGear.includes(gearId) || gear.coinCost === 0;
    if (!alreadyOwned) {
      if (state.havocCoins < gear.coinCost) {
        showToast(`哈夫币不足：解锁「${gear.name}」需要 ${gear.coinCost.toLocaleString()} 币！`);
        return;
      }
      for (const [m, need] of Object.entries(gear.recipe) as [MaterialType, number][]) {
        if ((state.materials[m] || 0) < need) {
          showToast(`打造材料不足，请先通过实战获取战利品！`);
          return;
        }
      }
    }
    setState((prev) => {
      const owned = prev.unlockedGear.includes(gearId) || gear.coinCost === 0;
      if (owned) {
        return {
          ...prev,
          unlockedGear: prev.unlockedGear.includes(gearId)
            ? prev.unlockedGear
            : [...prev.unlockedGear, gearId],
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
    showToast(
      alreadyOwned
        ? `已切换主战装备「${gear.name}」，靶场与突围立即生效！`
        : `解锁并装备「${gear.name}」成功！专属音效与赏金加成已激活！`
    );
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

  const handleCompleteCampaignRun = (
    res: RoamArenaResult,
    sector: SectorId,
    stage: StageIndex
  ) => {
    const today = getTodayKey();
    setState((prev) => {
      const starsDelta = res.bossDefeated ? 2 : res.stageCleared ? 1 : 0;
      let next = starsDelta > 0 ? addRankStars(prev, starsDelta) : prev;
      const existing = next.campaignStages[res.stageKey];
      const log = next.dailyLogs[today] || createEmptyDailyLog(today);
      const historyItem = {
        id: `mh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        date: today,
        sector,
        stage,
        mode: 'roam',
        score: res.score,
        accuracy: res.firstTryPct,
        kills: res.enemiesDefeated,
        bossCleared: res.bossDefeated,
        coins: res.coinsEarned,
      };
      next = {
        ...next,
        xp: next.xp + res.cratesOpened * 35 + (res.bossDefeated ? 160 : 40),
        havocCoins: next.havocCoins + res.coinsEarned,
        materials: {
          ...next.materials,
          iron: next.materials.iron + Math.max(1, Math.floor(res.cratesOpened / 2)),
          redstone: next.materials.redstone + (res.stageCleared ? 2 : 1),
          diamond: next.materials.diamond + (res.bossDefeated ? 2 : 0),
        },
        campaignStages: {
          ...next.campaignStages,
          [res.stageKey]: {
            cleared: Boolean(existing?.cleared || res.stageCleared),
            bestAccuracy: Math.max(existing?.bestAccuracy || 0, res.firstTryPct),
            bestScore: Math.max(existing?.bestScore || 0, res.score),
            bossDefeated: Boolean(existing?.bossDefeated || res.bossDefeated),
            rewardClaimed: Boolean(existing?.rewardClaimed),
            updatedAt: Date.now(),
          },
        },
        missionHistory: [historyItem, ...(next.missionHistory || [])].slice(0, 30),
        dailyLogs: {
          ...next.dailyLogs,
          [today]: {
            ...log,
            raidsCompleted: log.raidsCompleted + (res.stageCleared ? 1 : 0),
            phasesDone: {
              ...log.phasesDone,
              vocab: true,
              grammar: stage >= 3 ? true : log.phasesDone.grammar,
              intel: stage >= 4 ? true : log.phasesDone.intel,
            },
          },
        },
      };
      return next;
    });
    showToast(
      res.medevacFailed
        ? `医疗紧急撤离！本局破解 ${res.cratesOpened} 箱，个人战绩已本地存档！`
        : res.bossDefeated
          ? `击杀战区 BOSS！已本地存档，可立即开启皮肤/装备考核领取奖励！`
          : `安全撤离！破解 ${res.cratesOpened}/${res.totalCrates} 箱 · +${res.coinsEarned.toLocaleString()} 哈夫币`
    );
  };

  const handleClaimSkinOrUpgrade = (payload: {
    stageKey?: string;
    skinId?: WeaponSkinId;
    weaponId?: string;
    nextWeaponLevel?: number;
  }) => {
    const skinSpec = payload.skinId ? getSkinSpec(payload.skinId) : null;
    setState((prev) => {
      const unlockedSkins =
        payload.skinId && !prev.unlockedSkins.includes(payload.skinId)
          ? [...prev.unlockedSkins, payload.skinId]
          : prev.unlockedSkins;
      const equippedSkin = payload.skinId ? payload.skinId : prev.equippedSkin;
      const weaponId = payload.weaponId || prev.equippedGear.weapon;
      const prevLv = prev.weaponLevels?.[weaponId] || 1;
      const nextLv = payload.nextWeaponLevel ? Math.max(prevLv, payload.nextWeaponLevel) : prevLv;
      const nextCampaign = { ...prev.campaignStages };
      if (payload.stageKey) {
        const cur = nextCampaign[payload.stageKey] || {
          cleared: true,
          bestAccuracy: 100,
          bestScore: 1000,
          bossDefeated: true,
          rewardClaimed: false,
          updatedAt: Date.now(),
        };
        nextCampaign[payload.stageKey] = {
          ...cur,
          rewardClaimed: true,
          updatedAt: Date.now(),
        };
      }
      return {
        ...prev,
        unlockedSkins,
        equippedSkin,
        weaponLevels: {
          ...(prev.weaponLevels || {}),
          [weaponId]: nextLv,
        },
        campaignStages: nextCampaign,
      };
    });
    const parts: string[] = [];
    if (skinSpec && skinSpec.id !== 'default') {
      parts.push(`3D 皮肤「${skinSpec.name}」(+${skinSpec.damageBonusPct}%伤害/+${skinSpec.armorBonus}护甲)`);
    }
    if (payload.nextWeaponLevel) {
      parts.push(`武器进阶 Lv.${payload.nextWeaponLevel}`);
    }
    showToast(`考核通过！已自动装备并存档：${parts.join(' + ') || '专属奖励'}！`);
  };

  const handleEquipSkin = (skinId: WeaponSkinId) => {
    const spec = getSkinSpec(skinId);
    setState((prev) => {
      if (skinId !== 'default' && !prev.unlockedSkins.includes(skinId)) return prev;
      return { ...prev, equippedSkin: skinId };
    });
    showToast(
      `已换装 3D 武器皮肤「${spec.name}」(${
        spec.damageBonusPct > 0
          ? `实战伤害 +${spec.damageBonusPct}% · 护甲 +${spec.armorBonus}`
          : '制式涂装'
      })`
    );
  };

  const handleRecordRangeScore = (payload: {
    score: number;
    sector: SectorId;
    accuracyPct: number;
    mode: string;
    kills: number;
    coins: number;
  }) => {
    const today = getTodayKey();
    const prevTier = computeRangePowerTier(state.rangeBestScore || 0);
    const nextBest = Math.max(state.rangeBestScore || 0, payload.score);
    const nextTier = computeRangePowerTier(nextBest);

    setState((prev) => {
      const historyItem = {
        id: `mh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        date: today,
        sector: payload.sector,
        mode: payload.mode,
        score: payload.score,
        accuracy: payload.accuracyPct,
        kills: payload.kills,
        coins: payload.coins,
      };
      return {
        ...prev,
        rangeBestScore: Math.max(prev.rangeBestScore || 0, payload.score),
        missionHistory: [historyItem, ...(prev.missionHistory || [])].slice(0, 30),
      };
    });

    if (nextTier.level > prevTier.level) {
      showToast(
        `靶场技能校准升级 → ${nextTier.label}！全武器实战伤害 +${nextTier.damageBonusPct}% · 护甲 +${nextTier.armorBonus}！`
      );
    }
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
        {activeTab === 'vocab' && (
          <WordBreakthrough
            state={state}
            initialSector={activeSector}
            onSelectSector={(sec) => setActiveSector(sec)}
            onBuyOrEquipWeapon={handleCraftOrEquipGear}
            onRecordAnswer={handleRecordAnswer}
            onCompleteSquad={handleCompleteWordSquad}
            onCompleteCampaignRun={handleCompleteCampaignRun}
            onClaimSkinOrUpgrade={handleClaimSkinOrUpgrade}
            onEquipSkin={handleEquipSkin}
            onRecordRangeScore={handleRecordRangeScore}
            onJumpToNextStage={(sec) => handleOpenSpecialOps('radio', sec)}
          />
        )}

        {activeTab === 'ops' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="panel" style={{ padding: '10px 14px', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: 12.5, color: 'var(--text-muted)', marginRight: 4 }}>实战模块：</span>
              <button
                id="ops-switch-haidian"
                type="button"
                className={`btn btn-sm ${opsSubView === 'haidian' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setOpsSubView('haidian')}
              >
                海淀听力 / 短文填空 / 信息匹配 / 阅读表达
              </button>
              <button
                id="ops-switch-grammar"
                type="button"
                className={`btn btn-sm ${opsSubView === 'grammar' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setOpsSubView('grammar')}
              >
                语法词形手打 / 病句排雷 / 词汇速查
              </button>
            </div>
            {opsSubView === 'haidian' ? (
              <HaidianOpsLab
                key={`${opsLaunchKey}-${activeSector}`}
                state={state}
                initialMode={opsInitialMode}
                initialSector={activeSector}
                onRecordAnswer={handleRecordAnswer}
              />
            ) : (
              <VocabArmory
                state={state}
                initialMode="browse"
                initialSector={activeSector}
                onRecordAnswer={handleRecordAnswer}
              />
            )}
          </div>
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

        {activeTab === 'writing' && (
          <WritingStudio
            key={activeSector}
            state={state}
            initialSector={activeSector}
            onSaveEssay={handleSaveEssay}
          />
        )}

        {activeTab === 'bounty' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="panel" style={{ padding: '10px 14px', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                type="button"
                className={`btn btn-sm ${bountySubView === 'bounty' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setBountySubView('bounty')}
              >
                错题黑名单 & 排位晋级
              </button>
              <button
                type="button"
                className={`btn btn-sm ${bountySubView === 'plan' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setBountySubView('plan')}
              >
                30 天冲刺计划
              </button>
              <button
                type="button"
                className={`btn btn-sm ${bountySubView === 'math' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setBountySubView('math')}
              >
                八上数学预览
              </button>
              <button
                type="button"
                className={`btn btn-sm ${bountySubView === 'base' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setBountySubView('base')}
              >
                战利品 & 奖励基地
              </button>
            </div>

            {bountySubView === 'bounty' && (
              <BountyBoard
                state={state}
                onDefeatBounty={handleDefeatBounty}
                onFinishPromoExam={handleFinishPromoExam}
              />
            )}
            {bountySubView === 'plan' && (
              <OpsHub
                state={state}
                onDeploySector={handleDeploySector}
                onNavigate={handleNavigate}
                onOpenSpecialOps={handleOpenSpecialOps}
              />
            )}
            {bountySubView === 'math' && (
              <MathPreview
                onEarnMathReward={(coins) => {
                  if (coins > 0) {
                    setState((prev) => ({ ...prev, havocCoins: prev.havocCoins + coins }));
                  }
                }}
              />
            )}
            {bountySubView === 'base' && (
              <VoxelBase
                state={state}
                onBuildOrUpgrade={handleBuildOrUpgrade}
                onCraftOrEquipGear={handleCraftOrEquipGear}
              />
            )}
          </div>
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
