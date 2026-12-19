import { useMemo, useState } from 'react';
import { ArrowUpCircle, Check, Coins, Hammer, Lock, Shield, Sparkles, Trophy } from 'lucide-react';
import {
  BASE_BUILDINGS,
  evaluateGearUnlock,
  GEAR_CATALOG,
  getPlayerProgressionStats,
  LOOT_POOL,
  MATERIAL_META,
  RANK_LADDER,
  RARITY_META,
} from '../data/gameCatalog';
import { VoxelBase3D } from '../game3d/VoxelBase3D';
import type { MaterialType, PlayerState } from '../types/game';
import { SFX } from '../utils/sound';
import { computeOperatorStats, getBuildingUpgradeCost } from '../utils/storage';

interface VoxelBaseProps {
  state: PlayerState;
  onBuildOrUpgrade: (tileIndex: number, buildingId: string) => void;
  onCraftOrEquipGear: (gearId: string) => void;
}

const TOTAL_TILES = 24; // 6 x 4 tactical voxel outpost grid

export function VoxelBase({ state, onBuildOrUpgrade, onCraftOrEquipGear }: VoxelBaseProps) {
  const [selectedTile, setSelectedTile] = useState<number>(8);
  const [subTab, setSubTab] = useState<'base' | 'armory' | 'vault'>('base');
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');

  const stats = useMemo(() => computeOperatorStats(state), [state]);
  const placedMap = useMemo(
    () => Object.fromEntries(state.baseGrid.map((b) => [b.tileIndex, b])),
    [state.baseGrid]
  );

  const selectedPlaced = placedMap[selectedTile];
  const selectedBuildingDef = selectedPlaced
    ? BASE_BUILDINGS.find((b) => b.id === selectedPlaced.buildingId)
    : null;

  const canAfford = (materials: Partial<Record<MaterialType, number>>, coins: number) => {
    if (state.havocCoins < coins) return false;
    return (Object.entries(materials) as [MaterialType, number][]).every(
      ([mat, need]) => (state.materials[mat] || 0) >= need
    );
  };

  const mythicItems = LOOT_POOL.filter((item) => item.isMythicCollectible);
  const totalMythicCollected = Object.values(state.mythicStash).reduce((a, b) => a + b, 0);
  const mythicVaultValue = mythicItems.reduce(
    (sum, item) => sum + (state.mythicStash[item.id] || 0) * item.value,
    0
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Material Inventory Bar (Voxel style) */}
      <div className="panel">
        <div className="section-header">
          <div>
            <span className="tag tag-emerald">3D 体素战术基地 × 苍穹军械锻造 × 绝密收藏馆</span>
            <h1 style={{ fontSize: 24, marginTop: 6, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Hammer size={22} color="var(--accent-emerald)" /> 3D 方块战术基地 · 用战利品实时搭建堡垒
            </h1>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn btn-sm ${subTab === 'base' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setSubTab('base')}
            >
              3D 基地建造
            </button>
            <button
              id="btn-voxel-armory"
              type="button"
              className={`btn btn-sm ${subTab === 'armory' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setSubTab('armory')}
            >
              3×3 军械合成台
            </button>
            <button
              id="btn-voxel-vault"
              type="button"
              className={`btn btn-sm ${subTab === 'vault' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setSubTab('vault')}
            >
              大红收藏馆 ({totalMythicCollected})
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 8 }}>
          {(Object.keys(MATERIAL_META) as MaterialType[]).map((mat) => (
            <div
              key={mat}
              className="panel-inset"
              style={{
                padding: '7px 12px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                fontSize: 13,
              }}
            >
              <span>{MATERIAL_META[mat].emoji}</span>
              <span style={{ color: MATERIAL_META[mat].color, fontWeight: 700 }}>
                {MATERIAL_META[mat].short}
              </span>
              <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                ×{state.materials[mat] || 0}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* TAB 1: VOXEL BASE BUILDER (Real 3D Default + 2D Toggle) */}
      {subTab === 'base' && (
        <div className="combat-arena voxel-base-layout">
          <div className="panel">
            <div className="section-header">
              <h3 style={{ fontSize: 16 }}>
                {viewMode === '3d' ? '3D 体素浮空基地（拖拽旋转 · 点击地皮建造）' : '2D 俯视网格视图'}
              </h3>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <button
                  type="button"
                  className={`btn btn-sm ${viewMode === '3d' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setViewMode('3d')}
                >
                  3D 立体视角
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${viewMode === '2d' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setViewMode('2d')}
                >
                  2D 平面图
                </button>
              </div>
            </div>

            {viewMode === '3d' ? (
              <VoxelBase3D
                baseGrid={state.baseGrid}
                selectedTile={selectedTile}
                onSelectTile={(idx) => {
                  SFX.click();
                  setSelectedTile(idx);
                }}
              />
            ) : (
              <div className="voxel-grid">
                {Array.from({ length: TOTAL_TILES }).map((_, idx) => {
                  const placed = placedMap[idx];
                  const def = placed ? BASE_BUILDINGS.find((b) => b.id === placed.buildingId) : null;
                  const isSel = selectedTile === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      className={`voxel-tile ${isSel ? 'selected' : ''} ${placed ? 'occupied' : ''}`}
                      onClick={() => {
                        SFX.click();
                        setSelectedTile(idx);
                      }}
                    >
                      {placed && def ? (
                        <>
                          <span className="voxel-lvl-badge">Lv.{placed.level}</span>
                          <span style={{ fontSize: 26 }}>{def.icon}</span>
                          <span style={{ fontSize: 11, fontWeight: 700, color: def.color }}>
                            {def.name.slice(0, 4)}
                          </span>
                        </>
                      ) : (
                        <span style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                          +{idx + 1}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="grid-4" style={{ marginTop: 14 }}>
              <div className="panel-inset">
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>当前护甲上限</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--accent-emerald)' }}>
                  {stats.maxHp} HP
                </div>
              </div>
              <div className="panel-inset">
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>雷达扫描次数</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--accent-cyan)' }}>
                  {stats.scannerCharges} 次/局
                </div>
              </div>
              <div className="panel-inset">
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>大红爆率加成</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#f43f5e' }}>
                  +{stats.lootLuck}%
                </div>
              </div>
              <div className="panel-inset">
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>安全箱格数</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--accent-amber)' }}>
                  {stats.safeBoxSlots} 格
                </div>
              </div>
            </div>
          </div>

          {/* Right Inspector: Upgrade or Place */}
          <div className="panel">
            <h3 style={{ fontSize: 16, marginBottom: 12 }}>
              地块 #{selectedTile + 1} · {selectedBuildingDef ? '升级现有建筑' : '建造新方块设施'}
            </h3>

            {selectedPlaced && selectedBuildingDef ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="panel-inset">
                  <div style={{ fontSize: 32 }}>{selectedBuildingDef.icon}</div>
                  <div style={{ fontWeight: 700, fontSize: 17, color: selectedBuildingDef.color, marginTop: 4 }}>
                    {selectedBuildingDef.name} (Lv.{selectedPlaced.level}/{selectedBuildingDef.maxLevel})
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
                    {selectedBuildingDef.description}
                  </div>
                  <div className="tag tag-emerald" style={{ marginTop: 8 }}>
                    {selectedBuildingDef.buffLabel}
                  </div>
                </div>

                {selectedPlaced.level < selectedBuildingDef.maxLevel ? (
                  (() => {
                    const cost = getBuildingUpgradeCost(
                      selectedBuildingDef.id,
                      selectedPlaced.level + 1
                    );
                    const ok = canAfford(cost.materials, cost.coins);
                    return (
                      <div className="panel-inset">
                        <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 6 }}>
                          升至 Lv.{selectedPlaced.level + 1} 所需材料：
                        </div>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                          <span className="tag tag-amber">
                            <Coins size={12} /> {cost.coins.toLocaleString()}
                          </span>
                          {(Object.entries(cost.materials) as [MaterialType, number][]).map(([m, n]) => (
                            <span key={m} className="tag">
                              {MATERIAL_META[m].emoji} {MATERIAL_META[m].short} ×{n}
                            </span>
                          ))}
                        </div>
                        <button
                          type="button"
                          className="btn btn-primary"
                          style={{ width: '100%' }}
                          disabled={!ok}
                          onClick={() => {
                            SFX.craft();
                            onBuildOrUpgrade(selectedTile, selectedBuildingDef.id);
                          }}
                        >
                          <ArrowUpCircle size={16} /> {ok ? '立即升级方块建筑' : '材料不足，去撤离行动刷方块！'}
                        </button>
                      </div>
                    );
                  })()
                ) : (
                  <div className="tag tag-amber">该建筑已达满级巅峰！</div>
                )}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 460, overflowY: 'auto' }}>
                {BASE_BUILDINGS.map((b) => {
                  const cost = getBuildingUpgradeCost(b.id, 1);
                  const ok = canAfford(cost.materials, cost.coins);
                  return (
                    <div key={b.id} className="panel-inset" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ color: b.color }}>
                          {b.icon} {b.name}
                        </strong>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--accent-amber)' }}>
                          {cost.coins.toLocaleString()} 币
                        </span>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--accent-emerald)' }}>{b.buffLabel}</div>
                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                        {(Object.entries(cost.materials) as [MaterialType, number][]).map(([m, n]) => (
                          <span key={m} className="tag" style={{ fontSize: 11 }}>
                            {MATERIAL_META[m].emoji} {MATERIAL_META[m].short} ×{n}
                          </span>
                        ))}
                      </div>
                      <button
                        type="button"
                        className="btn btn-emerald btn-sm"
                        disabled={!ok}
                        onClick={() => {
                          SFX.craft();
                          onBuildOrUpgrade(selectedTile, b.id);
                        }}
                      >
                        {ok ? `在此地块建造 ${b.name}` : '材料或星盾币不足'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: 3x3 GEAR CRAFTING ARMORY */}
      {subTab === 'armory' && (() => {
        const progStats = getPlayerProgressionStats(state);
        const curRank = RANK_LADDER[state.rankIndex] || RANK_LADDER[0];
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="panel-inset" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', fontSize: 12.5 }}>
              <span style={{ color: 'var(--text-secondary)' }}>
                <strong style={{ color: 'var(--accent-amber)' }}>干员军械资格进度：</strong>
                高阶主枪需同时达成学习里程碑 + 打造材料 + 星盾币
              </span>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <span className="tag tag-cyan">已掌握 {progStats.wordsMastered} 词</span>
                <span className="tag tag-emerald">已通关 {progStats.totalStagesCleared} 关</span>
                <span className="tag tag-crimson">击杀 BOSS {progStats.bossDefeatedCount} 次</span>
                <span className="tag" style={{ color: curRank.color }}>段位 {curRank.name}</span>
              </div>
            </div>

            <div className="grid-3">
              {GEAR_CATALOG.map((gear) => {
                const unlock = evaluateGearUnlock(state, gear.id);
                const owned = unlock.owned;
                const equipped = Object.values(state.equippedGear).includes(gear.id);
                const rm = RARITY_META[gear.rarity];
                return (
                  <div key={gear.id} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="tag" style={{ background: rm.bg, color: rm.color }}>
                        {rm.label}
                      </span>
                      <span className="tag">{gear.slot === 'weapon' ? '主武器' : gear.slot === 'armor' ? '防弹护甲' : '战术挂件'}</span>
                    </div>
                    <h3 style={{ fontSize: 17, color: rm.color }}>{gear.name}</h3>
                    <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>{gear.description}</p>

                    <div className="panel-inset" style={{ fontSize: 12.5, display: 'flex', flexDirection: 'column', gap: 3 }}>
                      {gear.hpBonus > 0 && <div>• 最大生命 +{gear.hpBonus} HP</div>}
                      {gear.scannerBonus > 0 && <div>• 局内透视雷达 +{gear.scannerBonus} 次</div>}
                      {gear.lootLuckBonus > 0 && <div>• 大红爆率 +{gear.lootLuckBonus}%</div>}
                      {gear.coinBonusPct > 0 && <div>• 星盾币收益 +{gear.coinBonusPct}%</div>}
                      {gear.safeBoxBonus > 0 && <div>• 安全箱扩容 +{gear.safeBoxBonus} 格</div>}
                      {gear.hpBonus === 0 && gear.scannerBonus === 0 && gear.lootLuckBonus === 0 && (
                        <div>• 标准新兵初始配装</div>
                      )}
                    </div>

                    {!owned && unlock.checks.length > 0 && (
                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                        {unlock.checks.map((chk) => (
                          <span
                            key={chk.key}
                            className={`tag ${chk.met ? 'tag-emerald' : chk.key === 'coins' ? 'tag-amber' : ''}`}
                            style={
                              chk.met
                                ? { fontSize: 11 }
                                : {
                                    fontSize: 11,
                                    color: chk.key === 'coins' ? '#fde047' : '#fda4af',
                                    background: chk.key === 'coins' ? 'rgba(245,158,11,0.14)' : 'rgba(244,63,94,0.14)',
                                    border: `1px solid ${chk.key === 'coins' ? 'rgba(245,158,11,0.35)' : 'rgba(244,63,94,0.35)'}`,
                                  }
                            }
                            title={chk.detail}
                          >
                            {chk.met ? '✓ ' : ''}
                            {chk.label}
                          </span>
                        ))}
                      </div>
                    )}

                    <div style={{ marginTop: 'auto', paddingTop: 6 }}>
                      {equipped ? (
                        <button type="button" className="btn btn-secondary" style={{ width: '100%' }} disabled>
                          <Check size={15} /> 已装备上阵
                        </button>
                      ) : owned ? (
                        <button
                          type="button"
                          className="btn btn-emerald"
                          style={{ width: '100%' }}
                          onClick={() => {
                            SFX.click();
                            onCraftOrEquipGear(gear.id);
                          }}
                        >
                          <Shield size={15} /> 立即装备
                        </button>
                      ) : (
                        <button
                          type="button"
                          className={`btn ${unlock.canUnlock ? 'btn-primary' : 'btn-secondary'}`}
                          style={{ width: '100%' }}
                          disabled={!unlock.canUnlock}
                          title={unlock.summaryText}
                          onClick={() => {
                            SFX.craft();
                            onCraftOrEquipGear(gear.id);
                          }}
                        >
                          {unlock.canUnlock ? (
                            <>
                              <Hammer size={15} /> 工作台锻造并装备
                            </>
                          ) : (
                            <>
                              <Lock size={14} /> 尚差 {unlock.missingChecks.length} 项解锁条件
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* TAB 3: MYTHIC RED LOOT VAULT ("大红收藏馆") */}
      {subTab === 'vault' && (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          <div className="panel" style={{ textAlign: 'center' }}>
            <img
              src="./assets/mythic-relic.jpg"
              alt="Mythic Red Intel Relic"
              style={{
                width: '100%',
                maxWidth: 320,
                borderRadius: 12,
                border: '1px solid var(--border-strong)',
                marginBottom: 14,
              }}
            />
            <h2 style={{ fontSize: 22, color: '#f43f5e' }}>绝密大红藏品室</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: 13.5, margin: '6px 0 14px' }}>
              只有高连击撤离、通关阅读 Boss 或拿到写作一档高分，才有机会爆出绝密金色/红色大红！
            </p>
            <div className="panel-inset" style={{ display: 'flex', justifyContent: 'space-around' }}>
              <div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>已收藏绝密件</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 22, fontWeight: 700, color: '#f43f5e' }}>
                  {totalMythicCollected} 件
                </div>
              </div>
              <div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>藏馆总资产估值</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 22, fontWeight: 700, color: 'var(--accent-amber)' }}>
                  {mythicVaultValue.toLocaleString()}
                </div>
              </div>
            </div>
          </div>

          <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h3 style={{ fontSize: 16, display: 'flex', alignItems: 'center', gap: 7 }}>
              <Trophy size={17} color="#facc15" /> 传说 & 大红图鉴清单
            </h3>
            {mythicItems.map((item) => {
              const count = state.mythicStash[item.id] || 0;
              const rm = RARITY_META[item.rarity];
              return (
                <div
                  key={item.id}
                  className="panel-inset"
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    opacity: count > 0 ? 1 : 0.6,
                    borderColor: count > 0 ? rm.color : 'var(--border-hairline)',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 20 }}>{item.icon}</span>
                      <strong style={{ color: rm.color }}>{item.name}</strong>
                      <span className="tag" style={{ background: rm.bg, color: rm.color }}>
                        {rm.label}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>{item.lore}</div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--accent-amber)' }}>
                      {item.value.toLocaleString()}
                    </div>
                    <div style={{ fontSize: 12, color: count > 0 ? 'var(--accent-emerald)' : 'var(--text-muted)' }}>
                      {count > 0 ? `已入库 ×${count}` : '未解锁'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

void Sparkles;
