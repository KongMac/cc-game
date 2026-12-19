import { useMemo, useState } from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  Coins,
  Gift,
  Package,
  Pause,
  Play,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { WEAPON_SKINS, getSkinSpec } from '../data/campaignSystem';
import {
  PRESET_PARENT_DROPS,
  TACTICAL_GADGETS,
  evaluateParentDropProgress,
  type ParentRewardDrop,
  type TacticalEcosystemSave,
  type TacticalGadgetId,
} from '../data/tacticalEcosystem';
import type { PlayerState, WeaponSkinId } from '../types/game';
import { SFX } from '../utils/sound';

export interface ParentRewardVaultProps {
  accountId: string;
  state: PlayerState;
  eco: TacticalEcosystemSave;
  onUpdateEco: (next: TacticalEcosystemSave) => void;
}

type RewardKind = ParentRewardDrop['rewardKind'];
type ConditionKind = ParentRewardDrop['conditionKind'];

const REWARD_KIND_META: Record<RewardKind, { label: string; badgeClass: string; desc: string }> = {
  skin: {
    label: '武器皮肤',
    badgeClass: 'tag-amber',
    desc: '达成目标后孩子立即解锁高阶枪械涂装',
  },
  gadget_pack: {
    label: '苍穹战术道具礼包',
    badgeClass: 'tag-cyan',
    desc: '达成目标后空投全模式可用的战术装备补给',
  },
  custom_perk: {
    label: '现实心愿奖励',
    badgeClass: 'tag-purple',
    desc: '由家长自定义家庭心愿、零花钱或额外游戏激励',
  },
};

const CONDITION_META: Record<
  ConditionKind,
  { label: string; unit: string; defaultTarget: number; min: number; max: number; presets: number[] }
> = {
  words_mastered: {
    label: '掌握单词数',
    unit: '词',
    defaultTarget: 20,
    min: 1,
    max: 500,
    presets: [10, 20, 40, 80],
  },
  stages_cleared: {
    label: '通关战区关卡数',
    unit: '关',
    defaultTarget: 3,
    min: 1,
    max: 45,
    presets: [2, 3, 5, 10],
  },
  study_cycles: {
    label: '完成三步学习闭环次数',
    unit: '次',
    defaultTarget: 3,
    min: 1,
    max: 100,
    presets: [1, 3, 5, 10],
  },
  accuracy_pct: {
    label: '答题正确率%',
    unit: '%',
    defaultTarget: 85,
    min: 50,
    max: 100,
    presets: [75, 85, 90, 95],
  },
};

const DROPPABLE_SKINS = WEAPON_SKINS.filter((s) => s.id !== 'default');

const CUSTOM_SKIN_SWATCHES = [
  { hex: '', label: '默认原色' },
  { hex: '#f59e0b', label: '熔金流光' },
  { hex: '#38bdf8', label: '极光冰蓝' },
  { hex: '#2dd48a', label: '霓虹翠绿' },
  { hex: '#fb7185', label: '赤焰大红' },
  { hex: '#c084fc', label: '量子紫电' },
];

const OPTIONAL_NOTE_SUGGESTIONS = [
  '达成后家长奖励 ¥10 零花钱或自选皮肤',
  '达成后家长奖励 ¥20 皮肤心愿基金（自愿不强制）',
  '达成后周末自选一次大餐或心仪文具/模型',
];

function buildConditionLabel(kind: ConditionKind, target: number): string {
  switch (kind) {
    case 'words_mastered':
      return `累计掌握 ${target} 个核心单词`;
    case 'stages_cleared':
      return `累计通关 ${target} 个战区关卡`;
    case 'study_cycles':
      return `完成 ${target} 次三步学习闭环（复习+预习+总结）`;
    case 'accuracy_pct':
      return `综合答题正确率达到 ${target}%`;
  }
}

function formatClaimDate(ts: number): string {
  try {
    const d = new Date(ts);
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${m}-${day} ${hh}:${mm}`;
  } catch {
    return '已领取';
  }
}

function makeEmptyGadgetPack(): Record<TacticalGadgetId, number> {
  return {
    frag_grenade: 2,
    smoke_grenade: 2,
    recon_arrow: 0,
    combat_stim: 0,
    emp_c4: 0,
  };
}

export function ParentRewardVault({
  accountId,
  state,
  eco,
  onUpdateEco,
}: ParentRewardVaultProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [rewardKind, setRewardKind] = useState<RewardKind>('skin');
  const [skinId, setSkinId] = useState<WeaponSkinId>('gold');
  const [customSkinHex, setCustomSkinHex] = useState('');
  const [gadgetQuantities, setGadgetQuantities] = useState<Record<TacticalGadgetId, number>>(
    () => makeEmptyGadgetPack()
  );
  const [coinsBonus, setCoinsBonus] = useState(1500);
  const [conditionKind, setConditionKind] = useState<ConditionKind>('words_mastered');
  const [conditionTarget, setConditionTarget] = useState(20);
  const [isOptionalPaid, setIsOptionalPaid] = useState(false);
  const [optionalPriceNote, setOptionalPriceNote] = useState('');
  const [formError, setFormError] = useState('');
  const [toast, setToast] = useState('');

  const gadgetMap = useMemo(() => {
    const map = new Map<TacticalGadgetId, (typeof TACTICAL_GADGETS)[number]>();
    for (const g of TACTICAL_GADGETS) {
      map.set(g.id, g);
    }
    return map;
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 2600);
  };

  const dropStats = useMemo(() => {
    let active = 0;
    let ready = 0;
    let claimed = 0;
    for (const drop of eco.parentDrops) {
      if (drop.claimedAt) {
        claimed += 1;
      } else if (drop.enabled) {
        active += 1;
        if (evaluateParentDropProgress(drop, eco, state).unlocked) {
          ready += 1;
        }
      }
    }
    return { active, ready, claimed };
  }, [eco, state]);

  const handleConditionKindChange = (nextKind: ConditionKind) => {
    setConditionKind(nextKind);
    setConditionTarget(CONDITION_META[nextKind].defaultTarget);
  };

  const handleAdjustGadget = (id: TacticalGadgetId, delta: number) => {
    SFX.click();
    setGadgetQuantities((prev) => ({
      ...prev,
      [id]: Math.max(0, Math.min(6, (prev[id] || 0) + delta)),
    }));
  };

  const handleDeployPreset = (preset: ParentRewardDrop) => {
    SFX.craft();
    const freshDrop: ParentRewardDrop = {
      ...preset,
      gadgetPack: preset.gadgetPack ? { ...preset.gadgetPack } : undefined,
      id: `parent_drop_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: Date.now(),
      claimedAt: undefined,
      enabled: true,
    };
    onUpdateEco({
      ...eco,
      parentDrops: [freshDrop, ...eco.parentDrops],
    });
    showToast(`已投放模板奖励「${freshDrop.title}」至孩子端空投箱！`);
  };

  const handleCreateCustomDrop = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setFormError('请填写奖励标题（例如：掌握 20 词解锁皇家暗金皮肤）');
      return;
    }

    const meta = CONDITION_META[conditionKind];
    const safeTarget = Math.max(meta.min, Math.min(meta.max, Math.round(Number(conditionTarget) || meta.defaultTarget)));

    let cleanGadgetPack: Partial<Record<TacticalGadgetId, number>> | undefined;
    if (rewardKind === 'gadget_pack') {
      const entries = (Object.entries(gadgetQuantities) as [TacticalGadgetId, number][]).filter(
        ([, qty]) => qty > 0
      );
      if (entries.length === 0) {
        setFormError('请至少选择 1 种苍穹战术道具数量');
        return;
      }
      cleanGadgetPack = Object.fromEntries(entries);
    }

    setFormError('');
    SFX.craft();

    const safeCoins = Math.max(0, Math.min(50000, Math.round(Number(coinsBonus) || 0)));
    const newDrop: ParentRewardDrop = {
      id: `parent_drop_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: cleanTitle,
      description:
        description.trim() ||
        (rewardKind === 'skin'
          ? `达成学习目标后立即解锁「${getSkinSpec(skinId).name}」涂装！`
          : rewardKind === 'gadget_pack'
            ? '达成学习目标后在战术道具舱领取全套苍穹补给礼包！'
            : '达成学习目标后向家长出示领取凭证，兑现专属心愿奖励！'),
      rewardKind,
      skinId: rewardKind === 'skin' ? skinId : undefined,
      customSkinHex: rewardKind === 'skin' && customSkinHex ? customSkinHex : undefined,
      gadgetPack: cleanGadgetPack,
      coinsBonus: safeCoins > 0 ? safeCoins : undefined,
      isOptionalPaid,
      optionalPriceNote: isOptionalPaid
        ? optionalPriceNote.trim() || '达成后家长奖励 ¥10 零花钱或自选皮肤（不强制）'
        : undefined,
      conditionKind,
      conditionTarget: safeTarget,
      conditionLabel: buildConditionLabel(conditionKind, safeTarget),
      createdAt: Date.now(),
      enabled: true,
    };

    onUpdateEco({
      ...eco,
      parentDrops: [newDrop, ...eco.parentDrops],
    });

    setTitle('');
    setDescription('');
    setOptionalPriceNote('');
    showToast(`自定义奖励「${newDrop.title}」已投放生效！`);
  };

  const handleToggleDrop = (dropId: string) => {
    SFX.click();
    onUpdateEco({
      ...eco,
      parentDrops: eco.parentDrops.map((d) =>
        d.id === dropId ? { ...d, enabled: !d.enabled } : d
      ),
    });
  };

  const handleDeleteDrop = (dropId: string) => {
    SFX.click();
    onUpdateEco({
      ...eco,
      parentDrops: eco.parentDrops.filter((d) => d.id !== dropId),
    });
    showToast('已移除该条空投奖励');
  };

  const handleRedrop = (drop: ParentRewardDrop) => {
    SFX.craft();
    const cloned: ParentRewardDrop = {
      ...drop,
      gadgetPack: drop.gadgetPack ? { ...drop.gadgetPack } : undefined,
      id: `parent_drop_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: Date.now(),
      claimedAt: undefined,
      enabled: true,
    };
    onUpdateEco({
      ...eco,
      parentDrops: [cloned, ...eco.parentDrops],
    });
    showToast(`已再次投放「${cloned.title}」`);
  };

  const renderRewardPayloadPills = (drop: ParentRewardDrop) => {
    const skinSpec = drop.skinId ? getSkinSpec(drop.skinId) : null;
    const gadgetEntries = drop.gadgetPack
      ? (Object.entries(drop.gadgetPack) as [TacticalGadgetId, number][]).filter(([, n]) => n > 0)
      : [];

    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
        {skinSpec && (
          <span
            className="tag"
            style={{
              background: `${drop.customSkinHex || skinSpec.color}22`,
              color: drop.customSkinHex || skinSpec.color,
              border: `1px solid ${drop.customSkinHex || skinSpec.color}66`,
            }}
          >
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: drop.customSkinHex || skinSpec.color,
                display: 'inline-block',
              }}
            />
            涂装：{skinSpec.name}
            {drop.customSkinHex ? '（家长定制色）' : ''}
          </span>
        )}
        {gadgetEntries.map(([gId, qty]) => {
          const spec = gadgetMap.get(gId);
          return (
            <span
              key={gId}
              className="tag"
              style={{
                background: `${spec?.color || '#38bdf8'}20`,
                color: spec?.color || '#7dd3fc',
                border: `1px solid ${spec?.color || '#38bdf8'}50`,
              }}
            >
              {spec?.name || gId} ×{qty}
            </span>
          );
        })}
        {drop.coinsBonus && drop.coinsBonus > 0 ? (
          <span className="tag tag-amber">
            <Coins size={11} /> +{drop.coinsBonus.toLocaleString()} 星盾币
          </span>
        ) : null}
      </div>
    );
  };

  const activeConditionMeta = CONDITION_META[conditionKind];

  return (
    <div id="parent-reward-vault" className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Top Banner */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          padding: '14px 16px',
          borderRadius: 12,
          background:
            'linear-gradient(135deg, rgba(229, 169, 60, 0.14) 0%, rgba(45, 212, 138, 0.1) 60%, rgba(14, 18, 23, 0.92) 100%)',
          border: '1px solid rgba(229, 169, 60, 0.42)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="tag tag-amber">
              <Gift size={12} /> 家长专属奖励投放中心
            </span>
            <span className="tag tag-emerald">
              <ShieldCheck size={12} /> 绝无强制付费 · 全部支持学习免费解锁
            </span>
          </div>
          <span className="tag" style={{ fontFamily: 'var(--font-mono)' }}>
            生效档案：{accountId || state.callsign}
          </span>
        </div>

        <h2 style={{ fontSize: 18.5, color: '#f8fafc', lineHeight: 1.4 }}>
          家长专属奖励投放中心 — 支持投放皮肤、苍穹战术道具礼包或学习达标激励（付费项完全由家长自愿设定，系统绝不强制付费）
        </h2>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, fontSize: 12.5, color: 'var(--text-secondary)' }}>
          <span>
            已解锁苍穹道具：<strong style={{ color: 'var(--accent-cyan)', fontFamily: 'var(--font-mono)' }}>{eco.unlockedGadgets.length}/{TACTICAL_GADGETS.length}</strong>
          </span>
          <span>·</span>
          <span>
            三步学习闭环：<strong style={{ color: 'var(--accent-emerald)', fontFamily: 'var(--font-mono)' }}>{eco.studyCyclesCompleted} 次</strong>
          </span>
          <span>·</span>
          <span>
            进行中空投：<strong style={{ color: 'var(--accent-amber)', fontFamily: 'var(--font-mono)' }}>{dropStats.active} 项</strong>
            {dropStats.ready > 0 && (
              <span style={{ color: '#fde047', marginLeft: 4 }}>（{dropStats.ready} 项已达标待领）</span>
            )}
          </span>
          <span>·</span>
          <span>
            孩子已领：<strong style={{ color: '#a7f3d0', fontFamily: 'var(--font-mono)' }}>{dropStats.claimed} 项</strong>
          </span>
        </div>

        {toast && (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '7px 12px',
              borderRadius: 8,
              background: 'rgba(6, 78, 59, 0.85)',
              border: '1px solid rgba(45, 212, 138, 0.65)',
              color: '#a7f3d0',
              fontSize: 12.5,
              fontWeight: 700,
              alignSelf: 'flex-start',
            }}
          >
            <Check size={14} /> {toast}
          </div>
        )}
      </div>

      {/* Section 1: One-Click Preset Drops */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <h3 style={{ fontSize: 15.5, display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            <Sparkles size={16} color="var(--accent-amber)" /> 一键投放精选空投模板
          </h3>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            点击即可立即推送到孩子端「家长空投奖励箱」，随时可暂停或删除
          </span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
            gap: 12,
          }}
        >
          {PRESET_PARENT_DROPS.map((preset) => {
            const alreadyActive = eco.parentDrops.some(
              (d) => d.title === preset.title && d.enabled && !d.claimedAt
            );
            const kindMeta = REWARD_KIND_META[preset.rewardKind];

            return (
              <div
                key={preset.id}
                className="panel-inset"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 10,
                  borderColor: preset.isOptionalPaid
                    ? 'rgba(229, 169, 60, 0.38)'
                    : 'rgba(45, 212, 138, 0.28)',
                }}
              >
                <div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 7 }}>
                    <span className={`tag ${kindMeta.badgeClass}`}>{kindMeta.label}</span>
                    {preset.isOptionalPaid ? (
                      <span className="tag tag-amber">家长自设可选激励 · 不强制</span>
                    ) : (
                      <span className="tag tag-emerald">学习达标免费领</span>
                    )}
                  </div>
                  <div style={{ fontSize: 14.5, fontWeight: 800, color: '#f8fafc' }}>{preset.title}</div>
                  <div style={{ fontSize: 12.2, color: 'var(--text-secondary)', marginTop: 3, lineHeight: 1.45 }}>
                    {preset.description}
                  </div>

                  {renderRewardPayloadPills(preset)}

                  {preset.isOptionalPaid && preset.optionalPriceNote && (
                    <div
                      style={{
                        marginTop: 7,
                        padding: '5px 8px',
                        borderRadius: 6,
                        background: 'rgba(229, 169, 60, 0.1)',
                        border: '1px dashed rgba(229, 169, 60, 0.4)',
                        fontSize: 11.5,
                        color: '#fde68a',
                      }}
                    >
                      {preset.optionalPriceNote}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 7, paddingTop: 6, borderTop: '1px solid var(--border-hairline)' }}>
                  <div style={{ fontSize: 11.8, color: 'var(--text-muted)' }}>
                    达标条件：<strong style={{ color: '#e2e8f0' }}>{preset.conditionLabel}</strong>
                  </div>
                  <button
                    type="button"
                    className={`btn btn-sm ${alreadyActive ? 'btn-secondary' : 'btn-primary'}`}
                    style={{ width: '100%' }}
                    onClick={() => handleDeployPreset(preset)}
                  >
                    <Plus size={14} />
                    <span>{alreadyActive ? '已投放中 · 再投一份' : '一键投放给孩子'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Section 2: Custom Drop Form */}
      <form
        onSubmit={handleCreateCustomDrop}
        className="panel-inset"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          borderColor: 'rgba(56, 189, 248, 0.32)',
          padding: 16,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <h3 style={{ fontSize: 15.5, display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            <Package size={16} color="var(--accent-cyan)" /> 自定义创建家长空投奖励
          </h3>
          <span className="tag tag-cyan">实时同步至孩子端道具舱</span>
        </div>

        {/* Row 1: Title & Description */}
        <div className="grid-2" style={{ gap: 12 }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>
              奖励标题 *
            </label>
            <input
              type="text"
              className="tactical-input"
              placeholder="例如：本周词汇突破 · 暗金涂装空投"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={48}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>
              奖励说明（给孩子的鼓励寄语）
            </label>
            <input
              type="text"
              className="tactical-input"
              placeholder="例如：稳扎稳打记牢生词，达标立刻领奖励！"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={100}
            />
          </div>
        </div>

        {/* Row 2: Reward Type Selector */}
        <div>
          <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>
            选择奖励类型
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {(['skin', 'gadget_pack', 'custom_perk'] as RewardKind[]).map((kind) => {
              const active = rewardKind === kind;
              return (
                <button
                  key={kind}
                  type="button"
                  className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => {
                    SFX.click();
                    setRewardKind(kind);
                    setFormError('');
                  }}
                >
                  {REWARD_KIND_META[kind].label}
                </button>
              );
            })}
          </div>
          <div style={{ fontSize: 11.8, color: 'var(--text-muted)', marginTop: 4 }}>
            {REWARD_KIND_META[rewardKind].desc}
          </div>
        </div>

        {/* Row 3: Dynamic Reward Payload */}
        {rewardKind === 'skin' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <label style={{ fontSize: 12, color: 'var(--text-muted)' }}>选择要投放的高阶武器皮肤</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: 8 }}>
              {DROPPABLE_SKINS.map((spec) => {
                const selected = skinId === spec.id;
                const alreadyOwned = state.unlockedSkins.includes(spec.id);
                return (
                  <button
                    key={spec.id}
                    type="button"
                    onClick={() => {
                      SFX.click();
                      setSkinId(spec.id);
                    }}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      gap: 4,
                      padding: '10px 12px',
                      borderRadius: 9,
                      textAlign: 'left',
                      background: selected ? `${spec.color}22` : 'rgba(15, 23, 38, 0.72)',
                      border: selected ? `1.5px solid ${spec.color}` : '1px solid var(--border-hairline)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, width: '100%', justifyContent: 'space-between' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: 13.5, color: spec.color }}>
                        <span style={{ width: 10, height: 10, borderRadius: '50%', background: spec.color }} />
                        {spec.name}
                      </span>
                      {alreadyOwned && <span className="tag" style={{ fontSize: 10 }}>孩子已有</span>}
                    </div>
                    <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                      {spec.tierLabel} · 伤害+{spec.damageBonusPct}% · 护甲+{spec.armorBonus}
                    </span>
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>可选徽章强调色：</span>
              {CUSTOM_SKIN_SWATCHES.map((sw) => {
                const active = customSkinHex === sw.hex;
                return (
                  <button
                    key={sw.label}
                    type="button"
                    className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ padding: '4px 9px', fontSize: 11.5 }}
                    onClick={() => setCustomSkinHex(sw.hex)}
                  >
                    {sw.hex && (
                      <span
                        style={{
                          width: 9,
                          height: 9,
                          borderRadius: '50%',
                          background: sw.hex,
                          border: '1px solid rgba(255,255,255,0.45)',
                        }}
                      />
                    )}
                    {sw.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {rewardKind === 'gadget_pack' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              配置苍穹战术道具礼包数量（每种 0~6 个，达标后同步解锁对应道具）
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))', gap: 8 }}>
              {TACTICAL_GADGETS.map((g) => {
                const qty = gadgetQuantities[g.id] || 0;
                return (
                  <div
                    key={g.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: '8px 10px',
                      borderRadius: 9,
                      background: qty > 0 ? `${g.color}16` : 'rgba(15, 23, 38, 0.7)',
                      border: `1px solid ${qty > 0 ? `${g.color}66` : 'var(--border-hairline)'}`,
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: g.color }}>
                        {g.name}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        键位 [{g.hotkey}] · 当前库存 ×{eco.gadgetStock[g.id] ?? 0}
                      </div>
                    </div>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '2px 8px', minWidth: 28 }}
                        onClick={() => handleAdjustGadget(g.id, -1)}
                        disabled={qty <= 0}
                      >
                        -
                      </button>
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, minWidth: 18, textAlign: 'center' }}>
                        {qty}
                      </span>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '2px 8px', minWidth: 28 }}
                        onClick={() => handleAdjustGadget(g.id, 1)}
                        disabled={qty >= 6}
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Optional In-game Coins Bonus */}
        <div className="grid-2" style={{ gap: 12 }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>
              学习达标条件类型
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {(Object.keys(CONDITION_META) as ConditionKind[]).map((ck) => (
                <button
                  key={ck}
                  type="button"
                  className={`btn btn-sm ${conditionKind === ck ? 'btn-emerald' : 'btn-secondary'}`}
                  onClick={() => {
                    SFX.click();
                    handleConditionKindChange(ck);
                  }}
                >
                  {CONDITION_META[ck].label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>
                目标值（{activeConditionMeta.unit}）
              </label>
              <input
                type="number"
                className="tactical-input"
                min={activeConditionMeta.min}
                max={activeConditionMeta.max}
                value={conditionTarget}
                onChange={(e) => setConditionTarget(Number(e.target.value))}
              />
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 5 }}>
                {activeConditionMeta.presets.map((val) => (
                  <button
                    key={val}
                    type="button"
                    className="tag"
                    style={{
                      cursor: 'pointer',
                      border: conditionTarget === val ? '1px solid var(--accent-emerald)' : '1px solid transparent',
                      color: conditionTarget === val ? 'var(--accent-emerald)' : 'var(--text-secondary)',
                    }}
                    onClick={() => setConditionTarget(val)}
                  >
                    {val}{activeConditionMeta.unit}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>
                附赠星盾币（可选，0 为不附赠）
              </label>
              <input
                type="number"
                className="tactical-input"
                min={0}
                max={50000}
                step={500}
                value={coinsBonus}
                onChange={(e) => setCoinsBonus(Number(e.target.value))}
              />
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 5 }}>
                {[0, 1500, 3000, 6000].map((c) => (
                  <button
                    key={c}
                    type="button"
                    className="tag"
                    style={{
                      cursor: 'pointer',
                      border: coinsBonus === c ? '1px solid var(--accent-amber)' : '1px solid transparent',
                      color: coinsBonus === c ? 'var(--accent-amber)' : 'var(--text-secondary)',
                    }}
                    onClick={() => setCoinsBonus(c)}
                  >
                    {c === 0 ? '无' : `+${c}`}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Live condition preview */}
        <div
          style={{
            fontSize: 12.5,
            color: '#cbd5e1',
            padding: '8px 12px',
            borderRadius: 8,
            background: 'rgba(15, 23, 38, 0.72)',
            border: '1px solid var(--border-hairline)',
          }}
        >
          预览达标条件：<strong style={{ color: 'var(--accent-emerald)' }}>{buildConditionLabel(conditionKind, Math.max(activeConditionMeta.min, Number(conditionTarget) || activeConditionMeta.defaultTarget))}</strong>
        </div>

        {/* Optional Paid / Allowance Toggle */}
        <div
          style={{
            padding: '12px 14px',
            borderRadius: 10,
            background: isOptionalPaid ? 'rgba(229, 169, 60, 0.1)' : 'rgba(255, 255, 255, 0.03)',
            border: `1px solid ${isOptionalPaid ? 'rgba(229, 169, 60, 0.45)' : 'var(--border-hairline)'}`,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              cursor: 'pointer',
              fontSize: 13.5,
              fontWeight: 700,
              color: isOptionalPaid ? '#fde68a' : '#e2e8f0',
            }}
          >
            <input
              type="checkbox"
              checked={isOptionalPaid}
              onChange={(e) => {
                SFX.click();
                setIsOptionalPaid(e.target.checked);
              }}
              style={{ width: 16, height: 16, accentColor: '#e5a93c', cursor: 'pointer' }}
            />
            <span>可选付费/零花钱激励（不强制）</span>
            <span className="tag" style={{ fontSize: 11 }}>
              完全由家长线下自愿兑现 · 系统零扣费
            </span>
          </label>

          {isOptionalPaid && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <input
                type="text"
                className="tactical-input"
                placeholder="例如：达成后家长奖励 ¥10 零花钱或自选皮肤"
                value={optionalPriceNote}
                onChange={(e) => setOptionalPriceNote(e.target.value)}
                maxLength={80}
              />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {OPTIONAL_NOTE_SUGGESTIONS.map((sugg) => (
                  <button
                    key={sugg}
                    type="button"
                    className="tag tag-amber"
                    style={{ cursor: 'pointer' }}
                    onClick={() => setOptionalPriceNote(sugg)}
                  >
                    + {sugg}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {formError && (
          <div style={{ color: 'var(--accent-crimson)', fontSize: 12.5, fontWeight: 700 }}>{formError}</div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
          <button type="submit" className="btn btn-primary">
            <Gift size={15} /> 投放自定义空投奖励
          </button>
        </div>
      </form>

      {/* Section 3: Active Drops List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <h3 style={{ fontSize: 15.5, display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            <Award size={16} color="var(--accent-emerald)" /> 已投放奖励与孩子实时进度（{eco.parentDrops.length}）
          </h3>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            孩子在 3D 战场「战术道具舱 → 家长空投奖励箱」实时看到以下进度
          </span>
        </div>

        {eco.parentDrops.length === 0 ? (
          <div
            className="panel-inset"
            style={{ textAlign: 'center', padding: '24px 16px', color: 'var(--text-secondary)', fontSize: 13.5 }}
          >
            当前尚未投放任何家长奖励。点击上方「一键投放精选空投模板」或填写自定义表单，给孩子设置第一个学习冲刺惊喜吧！
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {eco.parentDrops.map((drop) => {
              const progress = evaluateParentDropProgress(drop, eco, state);
              const kindMeta = REWARD_KIND_META[drop.rewardKind];
              const isClaimed = Boolean(drop.claimedAt);

              return (
                <div
                  key={drop.id}
                  className="panel-inset"
                  style={{
                    opacity: !drop.enabled && !isClaimed ? 0.66 : 1,
                    borderColor: isClaimed
                      ? 'rgba(45, 212, 138, 0.45)'
                      : progress.unlocked && drop.enabled
                        ? 'rgba(250, 204, 21, 0.65)'
                        : 'var(--border-hairline)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
                    <div style={{ flex: '1 1 260px', minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 5 }}>
                        <span className={`tag ${kindMeta.badgeClass}`}>{kindMeta.label}</span>
                        {drop.isOptionalPaid ? (
                          <span className="tag tag-amber">家长自设可选激励 · 不强制</span>
                        ) : (
                          <span className="tag tag-emerald">学习达标免费领</span>
                        )}
                        {isClaimed ? (
                          <span className="tag tag-emerald">
                            <CheckCircle2 size={11} /> 已领取（{formatClaimDate(drop.claimedAt!)}）
                          </span>
                        ) : !drop.enabled ? (
                          <span className="tag">已暂停</span>
                        ) : progress.unlocked ? (
                          <span
                            className="tag"
                            style={{ background: 'rgba(250, 204, 21, 0.22)', color: '#fde047' }}
                          >
                            已达标 · 等待孩子领取！
                          </span>
                        ) : (
                          <span className="tag tag-cyan">冲刺中</span>
                        )}
                      </div>

                      <div style={{ fontSize: 15, fontWeight: 800, color: '#f8fafc' }}>{drop.title}</div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                        {drop.description}
                      </div>

                      {renderRewardPayloadPills(drop)}

                      {drop.isOptionalPaid && drop.optionalPriceNote && (
                        <div
                          style={{
                            marginTop: 7,
                            padding: '5px 9px',
                            borderRadius: 6,
                            background: 'rgba(229, 169, 60, 0.1)',
                            border: '1px dashed rgba(229, 169, 60, 0.42)',
                            fontSize: 12,
                            color: '#fde68a',
                          }}
                        >
                          家长可选激励说明：{drop.optionalPriceNote}
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', flexShrink: 0 }}>
                      {isClaimed ? (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleRedrop(drop)}
                        >
                          <Plus size={13} /> 再投一份
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleToggleDrop(drop.id)}
                        >
                          {drop.enabled ? <Pause size={13} /> : <Play size={13} />}
                          <span>{drop.enabled ? '暂停' : '启用'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDeleteDrop(drop.id)}
                        aria-label={`删除奖励 ${drop.title}`}
                      >
                        <Trash2 size={13} /> 删除
                      </button>
                    </div>
                  </div>

                  {/* Live Child Progress Bar */}
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: 12,
                        marginBottom: 5,
                        gap: 8,
                        flexWrap: 'wrap',
                      }}
                    >
                      <span style={{ color: 'var(--text-secondary)' }}>{drop.conditionLabel}</span>
                      <span
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontWeight: 800,
                          color: progress.unlocked ? 'var(--accent-emerald)' : 'var(--accent-amber)',
                        }}
                      >
                        {progress.current} / {progress.target} ({progress.pct}%)
                      </span>
                    </div>
                    <div className="progress-track">
                      <div
                        className={`progress-fill ${progress.unlocked ? '' : 'progress-fill-amber'}`}
                        style={{ width: `${Math.min(100, Math.max(0, progress.pct))}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
