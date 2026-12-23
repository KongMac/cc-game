import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowUpCircle, X } from 'lucide-react';
import {
  DAILY_GACHA_KEY_CAP,
  DETERMINISTIC_FORGE_COSTS,
  GACHA_EX_PITY_THRESHOLD,
  GACHA_KEY_SHARDS_PER_KEY,
  GACHA_SHARDS_PER_KEY,
  GACHA_SR_PITY_THRESHOLD,
  GACHA_SSR_PITY_THRESHOLD,
  GACHA_UR_PITY_THRESHOLD,
  craftKeyFromKeyShards,
  loadGachaState,
  type TacticalGachaState,
} from '../data/tacticalGachaCards';
import {
  WAREHOUSE_CHESTS,
  WAREHOUSE_GADGETS,
  WAREHOUSE_MAX_EQUIPPED_GADGETS,
  WAREHOUSE_MAX_EQUIPPED_SKILLS,
  WAREHOUSE_SCARCITY_GUIDE,
  WAREHOUSE_SKILLS,
  getSkillUpgradeCost,
  getWarehousePendingCount,
  loadWarehouseState,
  openWarehouseChest,
  toggleEquipGadget,
  toggleEquipSkill,
  upgradeWarehouseSkill,
  type WarehouseChestOpenResult,
  type WarehouseChestTier,
  type WarehouseRarity,
  type WarehouseState,
} from '../data/tacticalWarehouse';
import {
  applyMpCopySanitization,
  isWeChatMpLearningMode,
} from '../utils/mpCompliance';
import { SFX } from '../utils/sound';
import {
  IconBolt,
  IconCardDeck,
  IconCheck,
  IconCrate,
  IconCrosshair,
  IconCrown,
  IconDiamond,
  IconKey,
  IconLock,
  IconOrbCore,
  IconShield,
  IconStarlight,
  IconTrophy,
} from './UiIcons';

export interface TacticalWarehouseModalProps {
  open: boolean;
  accountId: string;
  coins: number;
  onClose: () => void;
  onSpendCoins?: (amount: number, reason?: string) => void;
  onEarnCoins?: (amount: number, reason?: string) => void;
  onOpenGacha?: () => void;
  onWarehouseChanged?: (next: WarehouseState, gachaState: TacticalGachaState) => void;
  mpLearningMode?: boolean;
}

type WarehouseTab = 'chests' | 'gadgets' | 'skills' | 'guide';

const RARITY_STYLES: Record<
  WarehouseRarity,
  { label: string; color: string; bg: string; border: string }
> = {
  common: {
    label: '常规',
    color: '#CBD5E1',
    bg: 'rgba(148, 163, 184, 0.12)',
    border: 'rgba(148, 163, 184, 0.30)',
  },
  rare: {
    label: '精锐',
    color: '#7DD3FC',
    bg: 'rgba(56, 189, 248, 0.12)',
    border: 'rgba(56, 189, 248, 0.34)',
  },
  epic: {
    label: '高阶',
    color: '#E2B86B',
    bg: 'rgba(226, 184, 107, 0.14)',
    border: 'rgba(226, 184, 107, 0.38)',
  },
  legendary: {
    label: '典藏',
    color: '#FDA4AF',
    bg: 'rgba(244, 63, 94, 0.14)',
    border: 'rgba(244, 63, 94, 0.38)',
  },
};

function GadgetGlyph({ id, size = 16, color }: { id: string; size?: number; color?: string }) {
  if (id.includes('smoke')) return <IconShield size={size} color={color} />;
  if (id.includes('recon')) return <IconCrosshair size={size} color={color} />;
  if (id.includes('med')) return <IconStarlight size={size} color={color} />;
  if (id.includes('emp')) return <IconBolt size={size} color={color} />;
  if (id.includes('crystal')) return <IconDiamond size={size} color={color} />;
  return <IconOrbCore size={size} color={color} />;
}

function SkillGlyph({ id, size = 16, color }: { id: string; size?: number; color?: string }) {
  if (id.includes('bullet')) return <IconCrosshair size={size} color={color} />;
  if (id.includes('weakpoint')) return <IconStarlight size={size} color={color} />;
  if (id.includes('rapid')) return <IconBolt size={size} color={color} />;
  if (id.includes('shield')) return <IconShield size={size} color={color} />;
  if (id.includes('emp')) return <IconOrbCore size={size} color={color} />;
  return <IconCrown size={size} color={color} />;
}

function ChestGlyph({
  tier,
  size = 18,
  color,
}: {
  tier: WarehouseChestTier;
  size?: number;
  color?: string;
}) {
  if (tier === 'crimson_mythic') return <IconCrown size={size} color={color} />;
  if (tier === 'gold_vault') return <IconDiamond size={size} color={color} />;
  if (tier === 'silver_elite') return <IconTrophy size={size} color={color} />;
  return <IconCrate size={size} color={color} />;
}

export function TacticalWarehouseModal(props: TacticalWarehouseModalProps) {
  if (!props.open) return null;
  return <TacticalWarehouseModalBody key={props.accountId} {...props} />;
}

function TacticalWarehouseModalBody({
  accountId,
  coins,
  onClose,
  onSpendCoins,
  onEarnCoins,
  onOpenGacha,
  onWarehouseChanged,
  mpLearningMode,
}: TacticalWarehouseModalProps) {
  const mpMode = mpLearningMode ?? isWeChatMpLearningMode();
  const [activeTab, setActiveTab] = useState<WarehouseTab>('chests');
  const [warehouse, setWarehouse] = useState<WarehouseState>(() => loadWarehouseState(accountId));
  const [gachaState, setGachaState] = useState<TacticalGachaState>(() => loadGachaState(accountId));
  const [lastOpenResult, setLastOpenResult] = useState<WarehouseChestOpenResult | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: 'gold' | 'info' | 'warn' } | null>(
    null
  );

  const sanitize = useCallback(
    (text: string): string => {
      if (!mpMode) return text;
      return applyMpCopySanitization(text)
        .replace(/手雷|破片/g, '脉冲')
        .replace(/弹药|子弹/g, '星能')
        .replace(/抽卡|盲盒|卡池/g, '成就铸造');
    },
    [mpMode]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const pendingChests = useMemo(() => getWarehousePendingCount(warehouse), [warehouse]);
  const keyShards = gachaState.keyShards ?? 0;
  const canCraftKey = keyShards >= GACHA_KEY_SHARDS_PER_KEY;
  const keyShardPct = Math.min(100, Math.round((keyShards / GACHA_KEY_SHARDS_PER_KEY) * 100));

  const notifyParent = useCallback(
    (nextWh: WarehouseState, nextGacha: TacticalGachaState) => {
      onWarehouseChanged?.(nextWh, nextGacha);
    },
    [onWarehouseChanged]
  );

  const handleCraftKey = useCallback(() => {
    const res = craftKeyFromKeyShards(accountId);
    if (!res.ok) {
      SFX.click();
      setNotice({
        text: sanitize(res.reason || `密匙碎片满 ${GACHA_KEY_SHARDS_PER_KEY} 枚方可合成 1 把完整密匙。`),
        tone: 'warn',
      });
      return;
    }
    SFX.pickup('legendary');
    setGachaState(res.nextState);
    setNotice({
      text: sanitize('合成成功！已消耗 100 枚密匙碎片，获得 1 把完整星穹密匙。'),
      tone: 'gold',
    });
    notifyParent(warehouse, res.nextState);
  }, [accountId, notifyParent, sanitize, warehouse]);

  const handleOpenChest = useCallback(
    (tier: WarehouseChestTier) => {
      const result = openWarehouseChest(accountId, tier, { deterministicOnly: mpMode });
      if (!result.ok) {
        SFX.click();
        setNotice({
          text: sanitize(result.reason || '当前暂无可开启宝箱。'),
          tone: 'warn',
        });
        return;
      }
      SFX.pickup(
        tier === 'crimson_mythic'
          ? 'mythic'
          : tier === 'gold_vault'
            ? 'legendary'
            : tier === 'silver_elite'
              ? 'epic'
              : 'rare'
      );
      const refreshedGacha = loadGachaState(accountId);
      setWarehouse(result.nextState);
      setGachaState(refreshedGacha);
      setLastOpenResult(result);
      setNotice(null);
      if (result.coinsGained > 0) {
        const spec = WAREHOUSE_CHESTS.find((c) => c.tier === tier);
        onEarnCoins?.(
          result.coinsGained,
          `开启${spec ? (mpMode ? spec.mpName : spec.name) : '战备宝箱'}`
        );
      }
      notifyParent(result.nextState, refreshedGacha);
    },
    [accountId, mpMode, notifyParent, onEarnCoins, sanitize]
  );

  const handleToggleGadget = useCallback(
    (gadgetId: string) => {
      const res = toggleEquipGadget(accountId, gadgetId);
      if (!res.ok) {
        SFX.click();
        setNotice({ text: sanitize(res.reason || '无法变更道具装配状态。'), tone: 'warn' });
        return;
      }
      SFX.click();
      setWarehouse(res.nextState);
      const equippedNow = res.nextState.equippedGadgetIds.includes(gadgetId);
      const spec = WAREHOUSE_GADGETS.find((g) => g.id === gadgetId);
      setNotice({
        text: sanitize(
          `${equippedNow ? '已装配出战' : '已卸下槽位'}：${spec ? (mpMode ? spec.mpName : spec.name) : gadgetId}`
        ),
        tone: 'info',
      });
      notifyParent(res.nextState, gachaState);
    },
    [accountId, gachaState, mpMode, notifyParent, sanitize]
  );

  const handleToggleSkill = useCallback(
    (skillId: string) => {
      const res = toggleEquipSkill(accountId, skillId);
      if (!res.ok) {
        SFX.click();
        setNotice({ text: sanitize(res.reason || '无法变更技能装配状态。'), tone: 'warn' });
        return;
      }
      SFX.click();
      setWarehouse(res.nextState);
      const equippedNow = res.nextState.equippedSkillIds.includes(skillId);
      const spec = WAREHOUSE_SKILLS.find((s) => s.id === skillId);
      setNotice({
        text: sanitize(
          `${equippedNow ? '已装配出战技能' : '已卸下技能槽位'}：${spec ? (mpMode ? spec.mpName : spec.name) : skillId}`
        ),
        tone: 'info',
      });
      notifyParent(res.nextState, gachaState);
    },
    [accountId, gachaState, mpMode, notifyParent, sanitize]
  );

  const handleUpgradeSkill = useCallback(
    (skillId: string) => {
      const res = upgradeWarehouseSkill(accountId, skillId, coins);
      if (!res.ok) {
        SFX.click();
        setNotice({ text: sanitize(res.reason || '升级条件尚未满足。'), tone: 'warn' });
        return;
      }
      SFX.pickup('epic');
      setWarehouse(res.nextState);
      const spec = WAREHOUSE_SKILLS.find((s) => s.id === skillId);
      const label = spec ? (mpMode ? spec.mpName : spec.name) : skillId;
      if (res.coinsSpent > 0) {
        onSpendCoins?.(res.coinsSpent, `升级技能 ${label} Lv.${res.newLevel}`);
      }
      setNotice({
        text: sanitize(
          `技能进阶成功！「${label}」升至 Lv.${res.newLevel}（消耗 ${res.coresSpent} 技能核 · ${res.coinsSpent.toLocaleString()} 星盾币）。`
        ),
        tone: 'gold',
      });
      notifyParent(res.nextState, gachaState);
    },
    [accountId, coins, gachaState, mpMode, notifyParent, onSpendCoins, sanitize]
  );

  const unlockedSkillName = (skillId: string | null) => {
    if (!skillId) return null;
    const spec = WAREHOUSE_SKILLS.find((s) => s.id === skillId);
    if (!spec) return null;
    return mpMode ? spec.mpName : spec.name;
  };

  return (
    <div
      id="tactical-warehouse-modal"
      className="wpicker-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={mpMode ? '星穹物资仓库' : '战备仓库'}
      onClick={onClose}
    >
      <div
        className="wpicker-modal"
        style={{
          width: 'min(960px, 100%)',
          maxHeight: 'min(93dvh, 860px)',
          background: 'linear-gradient(170deg, #10151E 0%, #090C11 100%)',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 28px 72px rgba(0, 0, 0, 0.84)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxSizing: 'border-box',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="wpicker-header"
          style={{
            borderBottom: '1px solid rgba(255, 255, 255, 0.07)',
            paddingBottom: 10,
            flexShrink: 0,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span
                className="tag"
                style={{
                  background: 'rgba(226, 184, 107, 0.12)',
                  color: '#E2B86B',
                  border: '1px solid rgba(226, 184, 107, 0.30)',
                }}
              >
                <IconCrate size={11} />
                {mpMode ? '100% 确定性物资整备 · 0 随机' : '战备物资与技能中枢 · 稀缺积累制'}
              </span>
              <span
                className="tag"
                style={{
                  fontFamily: 'var(--font-mono)',
                  background: 'rgba(255, 255, 255, 0.04)',
                  border: '1px solid rgba(255, 255, 255, 0.09)',
                  color: '#9AA6B8',
                }}
              >
                星盾币 {coins.toLocaleString()}
              </span>
              <span
                className="tag"
                style={{
                  fontFamily: 'var(--font-mono)',
                  background: 'rgba(56, 189, 248, 0.09)',
                  border: '1px solid rgba(56, 189, 248, 0.26)',
                  color: '#7DD3FC',
                }}
              >
                <IconOrbCore size={11} /> 技能核心 {warehouse.skillCores}
              </span>
            </div>
            <h2
              style={{
                fontSize: 19,
                color: '#F4F6FA',
                marginTop: 5,
                marginBottom: 0,
                letterSpacing: '-0.01em',
              }}
            >
              {mpMode ? '星穹物资仓库 · 宝箱 / 道具 / 技能整备' : '战备仓库 · 宝箱金库与战术整备'}
            </h2>
          </div>

          <button
            id="btn-close-warehouse-modal"
            type="button"
            className="hud-icon-btn"
            style={{ minWidth: 42, minHeight: 42 }}
            onClick={() => {
              SFX.click();
              onClose();
            }}
            aria-label="关闭战备仓库"
          >
            <X size={16} />
          </button>
        </div>

        {/* Compact Top Asset & Key-Shard Craft Strip */}
        <div
          id="wh-asset-strip"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
            padding: '10px 4px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.07)',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', minWidth: 0 }}>
            <span
              id="wh-key-balance"
              className="tag"
              style={{
                fontFamily: 'var(--font-mono)',
                fontWeight: 800,
                fontSize: 12,
                background: 'rgba(226, 184, 107, 0.14)',
                border: '1px solid rgba(226, 184, 107, 0.36)',
                color: '#F0CF8E',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              <IconKey size={12} /> 星穹密匙 {gachaState.keys}
            </span>

            <div
              id="wh-key-shards-pill"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '4px 10px',
                borderRadius: 999,
                background: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(255, 255, 255, 0.10)',
                fontSize: 12,
                color: '#E2E8F0',
                fontFamily: 'var(--font-mono)',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              <IconStarlight size={12} color="#E2B86B" />
              <span>
                密匙碎片 {keyShards}/{GACHA_KEY_SHARDS_PER_KEY}
              </span>
              <span
                style={{
                  width: 44,
                  height: 5,
                  borderRadius: 999,
                  background: 'rgba(255, 255, 255, 0.10)',
                  overflow: 'hidden',
                  display: 'inline-block',
                }}
              >
                <span
                  style={{
                    width: `${keyShardPct}%`,
                    height: '100%',
                    display: 'block',
                    background: canCraftKey ? '#E2B86B' : '#38BDF8',
                    borderRadius: 999,
                  }}
                />
              </span>
            </div>

            <span
              id="wh-pending-chest-count"
              className="tag"
              style={{
                fontFamily: 'var(--font-mono)',
                fontVariantNumeric: 'tabular-nums',
                background:
                  pendingChests > 0 ? 'rgba(45, 212, 138, 0.12)' : 'rgba(255, 255, 255, 0.04)',
                border:
                  pendingChests > 0
                    ? '1px solid rgba(45, 212, 138, 0.34)'
                    : '1px solid rgba(255, 255, 255, 0.09)',
                color: pendingChests > 0 ? '#6EE7B7' : '#9AA6B8',
              }}
            >
              <IconCrate size={12} /> 待开宝箱 {pendingChests}
            </span>

            <span
              className="tag"
              style={{
                fontFamily: 'var(--font-mono)',
                fontVariantNumeric: 'tabular-nums',
                background: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(255, 255, 255, 0.09)',
                color: '#CBD5E1',
              }}
            >
              出战装配 道具 {warehouse.equippedGadgetIds.length}/{WAREHOUSE_MAX_EQUIPPED_GADGETS} · 技能{' '}
              {warehouse.equippedSkillIds.length}/{WAREHOUSE_MAX_EQUIPPED_SKILLS}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              id="btn-wh-craft-key"
              type="button"
              disabled={!canCraftKey}
              onClick={handleCraftKey}
              style={{
                minHeight: 38,
                padding: '6px 12px',
                borderRadius: 8,
                fontSize: 12.5,
                fontWeight: 800,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                cursor: canCraftKey ? 'pointer' : 'not-allowed',
                background: canCraftKey
                  ? 'linear-gradient(135deg, #E2B86B 0%, #C69848 100%)'
                  : 'rgba(255, 255, 255, 0.05)',
                color: canCraftKey ? '#11141A' : '#64748B',
                border: canCraftKey
                  ? '1px solid rgba(240, 207, 142, 0.65)'
                  : '1px solid rgba(255, 255, 255, 0.09)',
              }}
            >
              <IconKey size={13} />
              {canCraftKey ? '合成 1 把密匙' : `还差 ${GACHA_KEY_SHARDS_PER_KEY - keyShards} 碎片`}
            </button>

            {onOpenGacha && (
              <button
                id="btn-wh-open-gacha"
                type="button"
                onClick={() => {
                  SFX.click();
                  onClose();
                  onOpenGacha();
                }}
                style={{
                  minHeight: 38,
                  padding: '6px 12px',
                  borderRadius: 8,
                  fontSize: 12.5,
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  cursor: 'pointer',
                  background: 'rgba(255, 255, 255, 0.05)',
                  color: '#E2E8F0',
                  border: '1px solid rgba(255, 255, 255, 0.14)',
                }}
              >
                <IconCardDeck size={13} color="#E2B86B" />
                {mpMode ? '前往典藏铸造' : '前往星穹卡池'}
              </button>
            )}
          </div>
        </div>

        {/* 4 Frameless Underline Tabs */}
        <div
          className="v13-underline-tabs"
          role="tablist"
          aria-label="战备仓库分区"
          style={{ marginBottom: 0, flexShrink: 0, paddingTop: 4 }}
        >
          <button
            id="wh-tab-chests"
            type="button"
            role="tab"
            aria-selected={activeTab === 'chests'}
            className={`v13-underline-tab ${activeTab === 'chests' ? 'active' : ''}`}
            onClick={() => {
              SFX.click();
              setActiveTab('chests');
            }}
          >
            <IconCrate size={14} /> 宝箱金库 ({pendingChests})
          </button>
          <button
            id="wh-tab-gadgets"
            type="button"
            role="tab"
            aria-selected={activeTab === 'gadgets'}
            className={`v13-underline-tab ${activeTab === 'gadgets' ? 'active' : ''}`}
            onClick={() => {
              SFX.click();
              setActiveTab('gadgets');
            }}
          >
            <IconOrbCore size={14} /> {mpMode ? '星能道具' : '战术道具'} ({warehouse.equippedGadgetIds.length}/
            {WAREHOUSE_MAX_EQUIPPED_GADGETS})
          </button>
          <button
            id="wh-tab-skills"
            type="button"
            role="tab"
            aria-selected={activeTab === 'skills'}
            className={`v13-underline-tab ${activeTab === 'skills' ? 'active' : ''}`}
            onClick={() => {
              SFX.click();
              setActiveTab('skills');
            }}
          >
            <IconBolt size={14} /> 专属技能 ({warehouse.equippedSkillIds.length}/{WAREHOUSE_MAX_EQUIPPED_SKILLS})
          </button>
          <button
            id="wh-tab-guide"
            type="button"
            role="tab"
            aria-selected={activeTab === 'guide'}
            className={`v13-underline-tab ${activeTab === 'guide' ? 'active' : ''}`}
            onClick={() => {
              SFX.click();
              setActiveTab('guide');
            }}
          >
            <IconTrophy size={14} /> 稀缺获取指南
          </button>
        </div>

        {/* Scrollable Body */}
        <div
          style={{
            flex: '1 1 auto',
            overflowY: 'auto',
            overflowX: 'clip',
            padding: '14px 2px 6px',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            minHeight: 0,
          }}
        >
          {/* Status / Feedback Toast */}
          {notice && (
            <div
              id="wh-notice-banner"
              style={{
                padding: '9px 12px',
                borderRadius: 9,
                fontSize: 12.5,
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                background:
                  notice.tone === 'gold'
                    ? 'rgba(226, 184, 107, 0.13)'
                    : notice.tone === 'warn'
                      ? 'rgba(245, 158, 11, 0.12)'
                      : 'rgba(56, 189, 248, 0.10)',
                border:
                  notice.tone === 'gold'
                    ? '1px solid rgba(226, 184, 107, 0.42)'
                    : notice.tone === 'warn'
                      ? '1px solid rgba(245, 158, 11, 0.36)'
                      : '1px solid rgba(56, 189, 248, 0.30)',
                color:
                  notice.tone === 'gold'
                    ? '#F4D89E'
                    : notice.tone === 'warn'
                      ? '#FDE68A'
                      : '#BAE6FD',
              }}
            >
              <span>{notice.text}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                style={{
                  color: 'inherit',
                  opacity: 0.75,
                  fontSize: 12,
                  padding: '2px 6px',
                  cursor: 'pointer',
                }}
              >
                收起
              </button>
            </div>
          )}

          {/* ==================== TAB 1: CHEST VAULT ==================== */}
          {activeTab === 'chests' && (
            <>
              {/* Ritual Chest Opening Harvest Card */}
              {lastOpenResult && lastOpenResult.ok && (
                <div
                  id="wh-chest-result-card"
                  style={{
                    padding: '14px 16px',
                    borderRadius: 12,
                    background:
                      'linear-gradient(145deg, rgba(226, 184, 107, 0.14) 0%, rgba(18, 24, 34, 0.96) 65%)',
                    border: '1px solid rgba(226, 184, 107, 0.48)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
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
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <IconStarlight size={16} color="#E2B86B" />
                      <strong style={{ fontSize: 14.5, color: '#F4F6FA' }}>
                        {mpMode ? '物资清单领取成功' : '宝箱开启收获结算'}
                      </strong>
                      <span
                        className="tag"
                        style={{
                          fontSize: 11,
                          color: '#E2B86B',
                          background: 'rgba(226, 184, 107, 0.14)',
                          border: '1px solid rgba(226, 184, 107, 0.32)',
                        }}
                      >
                        {
                          WAREHOUSE_CHESTS.find((c) => c.tier === lastOpenResult.tier)?.[
                            mpMode ? 'mpName' : 'name'
                          ]
                        }
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLastOpenResult(null)}
                      style={{
                        fontSize: 12,
                        color: '#9AA6B8',
                        cursor: 'pointer',
                        padding: '4px 8px',
                      }}
                    >
                      收起战利品
                    </button>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {lastOpenResult.coinsGained > 0 && (
                      <span
                        className="tag"
                        style={{
                          fontFamily: 'var(--font-mono)',
                          background: 'rgba(226, 184, 107, 0.14)',
                          border: '1px solid rgba(226, 184, 107, 0.34)',
                          color: '#F0CF8E',
                          fontWeight: 700,
                        }}
                      >
                        +{lastOpenResult.coinsGained.toLocaleString()} 星盾币
                      </span>
                    )}
                    {lastOpenResult.gadgetsGained.map((g) => (
                      <span
                        key={g.id}
                        className="tag"
                        style={{
                          background: 'rgba(255, 255, 255, 0.06)',
                          border: '1px solid rgba(255, 255, 255, 0.14)',
                          color: '#F1F5F9',
                        }}
                      >
                        <GadgetGlyph id={g.id} size={12} color="#7DD3FC" /> {sanitize(g.name)} ×{g.count}
                      </span>
                    ))}
                    {lastOpenResult.skillCoresGained > 0 && (
                      <span
                        className="tag"
                        style={{
                          fontFamily: 'var(--font-mono)',
                          background: 'rgba(56, 189, 248, 0.14)',
                          border: '1px solid rgba(56, 189, 248, 0.36)',
                          color: '#7DD3FC',
                          fontWeight: 700,
                        }}
                      >
                        <IconOrbCore size={12} /> +{lastOpenResult.skillCoresGained} 技能核心
                      </span>
                    )}
                    {lastOpenResult.keyShardsGained > 0 && (
                      <span
                        className="tag"
                        style={{
                          fontFamily: 'var(--font-mono)',
                          background: 'rgba(192, 132, 252, 0.14)',
                          border: '1px solid rgba(192, 132, 252, 0.36)',
                          color: '#E9D5FF',
                          fontWeight: 700,
                        }}
                      >
                        <IconStarlight size={12} /> +{lastOpenResult.keyShardsGained} 密匙碎片
                      </span>
                    )}
                    {lastOpenResult.fullKeysGained > 0 && (
                      <span
                        className="tag"
                        style={{
                          fontFamily: 'var(--font-mono)',
                          background: 'rgba(226, 184, 107, 0.24)',
                          border: '1px solid rgba(240, 207, 142, 0.65)',
                          color: '#FEF08A',
                          fontWeight: 800,
                        }}
                      >
                        <IconKey size={12} /> +{lastOpenResult.fullKeysGained} 完整星穹密匙
                      </span>
                    )}
                  </div>

                  {(lastOpenResult.rareBonusLabel || lastOpenResult.unlockedSkillId) && (
                    <div
                      style={{
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: 'rgba(244, 63, 94, 0.12)',
                        border: '1px solid rgba(244, 63, 94, 0.34)',
                        color: '#FECDD3',
                        fontSize: 12.5,
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <IconCrown size={14} color="#FDA4AF" />
                      <span>
                        {sanitize(
                          lastOpenResult.rareBonusLabel ||
                            `已激活技能：${unlockedSkillName(lastOpenResult.unlockedSkillId) || ''}`
                        )}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* 4-Tier Scarcity Chest Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
                  gap: 10,
                }}
              >
                {WAREHOUSE_CHESTS.map((chest) => {
                  const count = warehouse.chests[chest.tier] || 0;
                  const rStyle = RARITY_STYLES[chest.rarity];
                  const hasStock = count > 0;
                  return (
                    <div
                      key={chest.tier}
                      id={`wh-chest-card-${chest.tier}`}
                      style={{
                        padding: '14px 14px 12px',
                        borderRadius: 12,
                        background: '#131922',
                        border: hasStock
                          ? `1px solid ${chest.accentHex}66`
                          : '1px solid rgba(255, 255, 255, 0.08)',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: 10,
                        minWidth: 0,
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                            <span
                              style={{
                                width: 34,
                                height: 34,
                                borderRadius: 9,
                                background: `${chest.accentHex}1A`,
                                border: `1px solid ${chest.accentHex}4D`,
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                              }}
                            >
                              <ChestGlyph tier={chest.tier} size={17} color={chest.accentHex} />
                            </span>
                            <div style={{ minWidth: 0 }}>
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 6,
                                  flexWrap: 'wrap',
                                }}
                              >
                                <strong style={{ fontSize: 14.5, color: '#F4F6FA' }}>
                                  {mpMode ? chest.mpName : chest.name}
                                </strong>
                                <span
                                  className="tag"
                                  style={{
                                    fontSize: 10.5,
                                    padding: '1px 6px',
                                    color: rStyle.color,
                                    background: rStyle.bg,
                                    border: `1px solid ${rStyle.border}`,
                                  }}
                                >
                                  {rStyle.label}
                                </span>
                              </div>
                            </div>
                          </div>

                          <span
                            style={{
                              fontFamily: 'var(--font-mono)',
                              fontVariantNumeric: 'tabular-nums',
                              fontSize: 14,
                              fontWeight: 800,
                              color: hasStock ? chest.accentHex : '#64748B',
                              flexShrink: 0,
                            }}
                          >
                            ×{count}
                          </span>
                        </div>

                        <div style={{ fontSize: 12, color: '#CBD5E1', lineHeight: 1.5 }}>
                          {sanitize(mpMode ? chest.mpContentsSummary : chest.contentsSummary)}
                        </div>
                        <div
                          style={{
                            fontSize: 11.5,
                            color: '#8B9BB4',
                            lineHeight: 1.45,
                            padding: '6px 8px',
                            borderRadius: 7,
                            background: 'rgba(255, 255, 255, 0.03)',
                            border: '1px solid rgba(255, 255, 255, 0.06)',
                          }}
                        >
                          获取门槛：{sanitize(mpMode ? chest.mpObtainRule : chest.obtainRule)}
                        </div>
                      </div>

                      <button
                        id={`btn-wh-open-${chest.tier}`}
                        type="button"
                        disabled={!hasStock}
                        onClick={() => handleOpenChest(chest.tier)}
                        style={{
                          minHeight: 42,
                          width: '100%',
                          borderRadius: 9,
                          fontSize: 13,
                          fontWeight: 800,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 6,
                          cursor: hasStock ? 'pointer' : 'not-allowed',
                          background: hasStock
                            ? 'linear-gradient(135deg, #E2B86B 0%, #C69848 100%)'
                            : 'rgba(255, 255, 255, 0.04)',
                          color: hasStock ? '#10141B' : '#64748B',
                          border: hasStock
                            ? '1px solid rgba(240, 207, 142, 0.65)'
                            : '1px solid rgba(255, 255, 255, 0.08)',
                        }}
                      >
                        {hasStock ? (
                          <>
                            <IconCrate size={14} />
                            {mpMode ? `领取物资（余 ${count}）` : `开启宝箱（余 ${count}）`}
                          </>
                        ) : (
                          <>
                            <IconLock size={13} /> 暂无库存 · 完成对应任务获取
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* ==================== TAB 2: TACTICAL GADGETS ==================== */}
          {activeTab === 'gadgets' && (
            <>
              {/* 3-Slot Equipped Loadout Bar */}
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: '#131922',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 8,
                }}
              >
                <span style={{ fontSize: 12.5, fontWeight: 700, color: '#E2E8F0' }}>
                  当前出战道具槽位（{warehouse.equippedGadgetIds.length}/{WAREHOUSE_MAX_EQUIPPED_GADGETS}）
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  {[0, 1, 2].map((slotIdx) => {
                    const eqId = warehouse.equippedGadgetIds[slotIdx];
                    const spec = eqId ? WAREHOUSE_GADGETS.find((g) => g.id === eqId) : null;
                    return (
                      <span
                        key={slotIdx}
                        className="tag"
                        style={{
                          fontSize: 11.5,
                          background: spec
                            ? 'rgba(226, 184, 107, 0.14)'
                            : 'rgba(255, 255, 255, 0.03)',
                          border: spec
                            ? '1px solid rgba(226, 184, 107, 0.36)'
                            : '1px dashed rgba(255, 255, 255, 0.16)',
                          color: spec ? '#F0CF8E' : '#64748B',
                        }}
                      >
                        {spec ? (
                          <>
                            <GadgetGlyph id={spec.id} size={11} color="#E2B86B" />
                            {mpMode ? spec.mpName : spec.name}
                          </>
                        ) : (
                          `空槽位 #${slotIdx + 1}`
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
                  gap: 10,
                }}
              >
                {WAREHOUSE_GADGETS.map((g) => {
                  const qty = warehouse.gadgets[g.id] || 0;
                  const equipped = warehouse.equippedGadgetIds.includes(g.id);
                  const rStyle = RARITY_STYLES[g.rarity];
                  const canEquip = equipped || qty > 0;
                  return (
                    <div
                      key={g.id}
                      id={`wh-gadget-card-${g.id}`}
                      style={{
                        padding: '13px 14px',
                        borderRadius: 12,
                        background: '#131922',
                        border: equipped
                          ? '1px solid rgba(226, 184, 107, 0.55)'
                          : '1px solid rgba(255, 255, 255, 0.08)',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: 10,
                        minWidth: 0,
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                            <GadgetGlyph id={g.id} size={16} color={rStyle.color} />
                            <strong style={{ fontSize: 14, color: '#F4F6FA' }}>
                              {mpMode ? g.mpName : g.name}
                            </strong>
                          </div>
                          <span
                            className="tag"
                            style={{
                              fontFamily: 'var(--font-mono)',
                              fontVariantNumeric: 'tabular-nums',
                              fontSize: 11.5,
                              color: qty > 0 ? '#F0CF8E' : '#64748B',
                              background: 'rgba(255, 255, 255, 0.04)',
                              border: '1px solid rgba(255, 255, 255, 0.10)',
                            }}
                          >
                            库存 {qty}/{g.maxStack}
                          </span>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span
                            className="tag"
                            style={{
                              fontSize: 10.5,
                              padding: '1px 6px',
                              color: rStyle.color,
                              background: rStyle.bg,
                              border: `1px solid ${rStyle.border}`,
                            }}
                          >
                            {rStyle.label}
                          </span>
                          <span style={{ fontSize: 11, color: '#8B9BB4', fontFamily: 'var(--font-mono)' }}>
                            冷却 {g.cooldownSec}s
                          </span>
                        </div>

                        <p style={{ margin: 0, fontSize: 12.5, color: '#CBD5E1', lineHeight: 1.5 }}>
                          {sanitize(mpMode ? g.mpDescription : g.description)}
                        </p>
                        <div style={{ fontSize: 11.5, color: '#8B9BB4' }}>
                          来源：{sanitize(g.obtainHint)}
                        </div>
                      </div>

                      <button
                        id={`btn-wh-equip-gadget-${g.id}`}
                        type="button"
                        disabled={!canEquip}
                        onClick={() => handleToggleGadget(g.id)}
                        style={{
                          minHeight: 40,
                          width: '100%',
                          borderRadius: 8,
                          fontSize: 12.5,
                          fontWeight: 700,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 6,
                          cursor: canEquip ? 'pointer' : 'not-allowed',
                          background: equipped
                            ? 'rgba(226, 184, 107, 0.16)'
                            : qty > 0
                              ? 'rgba(255, 255, 255, 0.07)'
                              : 'rgba(255, 255, 255, 0.03)',
                          color: equipped ? '#F0CF8E' : qty > 0 ? '#F1F5F9' : '#64748B',
                          border: equipped
                            ? '1px solid rgba(226, 184, 107, 0.55)'
                            : '1px solid rgba(255, 255, 255, 0.12)',
                        }}
                      >
                        {equipped ? (
                          <>
                            <IconCheck size={13} /> 已装配出战 · 点击卸下
                          </>
                        ) : qty > 0 ? (
                          '装配出战'
                        ) : (
                          '库存为 0 · 开启宝箱补充'
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* ==================== TAB 3: UPGRADABLE SKILLS ==================== */}
          {activeTab === 'skills' && (
            <>
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: '#131922',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 8,
                }}
              >
                <span style={{ fontSize: 12.5, fontWeight: 700, color: '#E2E8F0' }}>
                  出战技能槽位（{warehouse.equippedSkillIds.length}/{WAREHOUSE_MAX_EQUIPPED_SKILLS}）
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  {[0, 1, 2].map((slotIdx) => {
                    const eqId = warehouse.equippedSkillIds[slotIdx];
                    const spec = eqId ? WAREHOUSE_SKILLS.find((s) => s.id === eqId) : null;
                    const lv = eqId ? warehouse.skills[eqId]?.level || 1 : 0;
                    return (
                      <span
                        key={slotIdx}
                        className="tag"
                        style={{
                          fontSize: 11.5,
                          background: spec
                            ? 'rgba(226, 184, 107, 0.14)'
                            : 'rgba(255, 255, 255, 0.03)',
                          border: spec
                            ? '1px solid rgba(226, 184, 107, 0.36)'
                            : '1px dashed rgba(255, 255, 255, 0.16)',
                          color: spec ? '#F0CF8E' : '#64748B',
                        }}
                      >
                        {spec ? (
                          <>
                            <SkillGlyph id={spec.id} size={11} color="#E2B86B" />
                            {mpMode ? spec.mpName : spec.name} Lv.{lv}
                          </>
                        ) : (
                          `空技能槽 #${slotIdx + 1}`
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
                  gap: 10,
                }}
              >
                {WAREHOUSE_SKILLS.map((sk) => {
                  const prog = warehouse.skills[sk.id] || { unlocked: false, level: 1 };
                  const equipped = warehouse.equippedSkillIds.includes(sk.id);
                  const rStyle = RARITY_STYLES[sk.rarity];
                  const nextCost = prog.unlocked ? getSkillUpgradeCost(sk.id, prog.level) : null;
                  const canAffordUpgrade =
                    Boolean(nextCost) &&
                    warehouse.skillCores >= (nextCost?.cores || 0) &&
                    coins >= (nextCost?.coins || 0);

                  return (
                    <div
                      key={sk.id}
                      id={`wh-skill-card-${sk.id}`}
                      style={{
                        padding: '14px',
                        borderRadius: 12,
                        background: '#131922',
                        border: equipped
                          ? '1px solid rgba(226, 184, 107, 0.55)'
                          : '1px solid rgba(255, 255, 255, 0.08)',
                        opacity: prog.unlocked ? 1 : 0.86,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: 10,
                        minWidth: 0,
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                            <SkillGlyph
                              id={sk.id}
                              size={16}
                              color={prog.unlocked ? rStyle.color : '#64748B'}
                            />
                            <strong style={{ fontSize: 14, color: '#F4F6FA' }}>
                              {mpMode ? sk.mpName : sk.name}
                            </strong>
                          </div>
                          <span
                            className="tag"
                            style={{
                              fontFamily: 'var(--font-mono)',
                              fontVariantNumeric: 'tabular-nums',
                              fontSize: 11.5,
                              color: prog.unlocked ? '#F0CF8E' : '#94A3B8',
                              background: prog.unlocked
                                ? 'rgba(226, 184, 107, 0.14)'
                                : 'rgba(255, 255, 255, 0.04)',
                              border: prog.unlocked
                                ? '1px solid rgba(226, 184, 107, 0.34)'
                                : '1px solid rgba(255, 255, 255, 0.10)',
                            }}
                          >
                            {prog.unlocked ? `Lv.${prog.level} / ${sk.maxLevel}` : '未解锁'}
                          </span>
                        </div>

                        {/* 5-Segment Level Progress Bar */}
                        <div style={{ display: 'flex', gap: 4 }}>
                          {Array.from({ length: sk.maxLevel }, (_, i) => {
                            const filled = prog.unlocked && i < prog.level;
                            return (
                              <span
                                key={i}
                                style={{
                                  flex: 1,
                                  height: 5,
                                  borderRadius: 999,
                                  background: filled ? rStyle.color : 'rgba(255, 255, 255, 0.08)',
                                }}
                              />
                            );
                          })}
                        </div>

                        <p style={{ margin: 0, fontSize: 12.5, color: '#CBD5E1', lineHeight: 1.5 }}>
                          {sanitize(mpMode ? sk.mpDescription : sk.description)}
                        </p>

                        <div
                          style={{
                            fontSize: 11.5,
                            color: prog.unlocked ? '#93C5FD' : '#FDE68A',
                            padding: '6px 8px',
                            borderRadius: 7,
                            background: 'rgba(255, 255, 255, 0.03)',
                            border: '1px solid rgba(255, 255, 255, 0.06)',
                          }}
                        >
                          {prog.unlocked ? (
                            <>
                              当前效果：{sanitize(sk.levelBonusSummary[Math.max(0, prog.level - 1)])}
                              {prog.level < sk.maxLevel && (
                                <div style={{ color: '#8B9BB4', marginTop: 2 }}>
                                  下一级：{sanitize(sk.levelBonusSummary[prog.level])}
                                </div>
                              )}
                            </>
                          ) : (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                              <IconLock size={12} /> 解锁里程碑：{sanitize(sk.unlockMilestoneLabel)}
                            </span>
                          )}
                        </div>
                      </div>

                      {prog.unlocked ? (
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          <button
                            id={`btn-wh-equip-skill-${sk.id}`}
                            type="button"
                            onClick={() => handleToggleSkill(sk.id)}
                            style={{
                              flex: '1 1 120px',
                              minHeight: 40,
                              borderRadius: 8,
                              fontSize: 12.5,
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 5,
                              cursor: 'pointer',
                              background: equipped
                                ? 'rgba(226, 184, 107, 0.16)'
                                : 'rgba(255, 255, 255, 0.07)',
                              color: equipped ? '#F0CF8E' : '#F1F5F9',
                              border: equipped
                                ? '1px solid rgba(226, 184, 107, 0.55)'
                                : '1px solid rgba(255, 255, 255, 0.12)',
                            }}
                          >
                            {equipped ? (
                              <>
                                <IconCheck size={13} /> 已装配 · 卸下
                              </>
                            ) : (
                              '装配出战'
                            )}
                          </button>

                          <button
                            id={`btn-wh-upgrade-skill-${sk.id}`}
                            type="button"
                            disabled={!nextCost}
                            onClick={() => handleUpgradeSkill(sk.id)}
                            style={{
                              flex: '1.35 1 150px',
                              minHeight: 40,
                              borderRadius: 8,
                              fontSize: 12,
                              fontWeight: 800,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 5,
                              cursor: nextCost ? 'pointer' : 'default',
                              background: !nextCost
                                ? 'rgba(45, 212, 138, 0.12)'
                                : canAffordUpgrade
                                  ? 'linear-gradient(135deg, #E2B86B 0%, #C69848 100%)'
                                  : 'rgba(255, 255, 255, 0.04)',
                              color: !nextCost
                                ? '#6EE7B7'
                                : canAffordUpgrade
                                  ? '#10141B'
                                  : '#94A3B8',
                              border: !nextCost
                                ? '1px solid rgba(45, 212, 138, 0.34)'
                                : canAffordUpgrade
                                  ? '1px solid rgba(240, 207, 142, 0.65)'
                                  : '1px solid rgba(255, 255, 255, 0.10)',
                            }}
                          >
                            {nextCost ? (
                              <>
                                <ArrowUpCircle size={13} />
                                升级 Lv.{prog.level + 1}（{nextCost.cores}核 · {nextCost.coins.toLocaleString()}币）
                              </>
                            ) : (
                              <>
                                <IconCrown size={13} /> 已满级 Lv.{sk.maxLevel}
                              </>
                            )}
                          </button>
                        </div>
                      ) : (
                        <div
                          style={{
                            minHeight: 38,
                            borderRadius: 8,
                            background: 'rgba(255, 255, 255, 0.03)',
                            border: '1px dashed rgba(255, 255, 255, 0.12)',
                            color: '#64748B',
                            fontSize: 12,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 5,
                          }}
                        >
                          <IconLock size={12} /> 达成里程碑后自动解锁并可装配升级
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* ==================== TAB 4: SCARCITY & DROP GUIDE ==================== */}
          {activeTab === 'guide' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div
                style={{
                  padding: '14px 16px',
                  borderRadius: 12,
                  background: '#131922',
                  border: '1px solid rgba(226, 184, 107, 0.34)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <IconCrown size={16} color="#E2B86B" />
                  <strong style={{ fontSize: 14.5, color: '#F4F6FA' }}>
                    为什么星穹密匙与典藏装备如此稀缺？
                  </strong>
                </div>
                <p style={{ margin: 0, fontSize: 12.5, color: '#CBD5E1', lineHeight: 1.6 }}>
                  {mpMode
                    ? `每一把完整星穹密匙与高阶荣誉藏品都绑定硬核成长里程碑。日常训练稳定产出密匙碎片（满 ${GACHA_KEY_SHARDS_PER_KEY} 碎片合成 1 把完整密匙）与基础物资箱，每日整匙上限 ${DAILY_GACHA_KEY_CAP} 把；高阶典藏成就铸造按阶梯消耗密匙（R:${DETERMINISTIC_FORGE_COSTS.R} / SR:${DETERMINISTIC_FORGE_COSTS.SR} / SSR:${DETERMINISTIC_FORGE_COSTS.SSR} / UR:${DETERMINISTIC_FORGE_COSTS.UR} / EX:${DETERMINISTIC_FORGE_COSTS.EX}），让每一次突破都有真正的成就重量。`
                    : `每一把完整星穹密匙与赤金典藏都只奖励给真正扎实通关的干员：日常练习主要产出密匙碎片（攒满 ${GACHA_KEY_SHARDS_PER_KEY} 碎片合成 1 把完整密匙）与常规补给箱，每日整匙上限严格控制在 ${DAILY_GACHA_KEY_CAP} 把；卡池爆率严格稀缺（R 76.5% / SR 18.0% / SSR 4.3% / UR 1.0% / EX 0.2%），阶梯保底 ${GACHA_SR_PITY_THRESHOLD}/${GACHA_SSR_PITY_THRESHOLD}/${GACHA_UR_PITY_THRESHOLD}/${GACHA_EX_PITY_THRESHOLD} 抽，重复转换满 ${GACHA_SHARDS_PER_KEY} 星芒碎片才可换 1 密匙。`}
                </p>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
                  gap: 10,
                }}
              >
                {WAREHOUSE_SCARCITY_GUIDE.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      padding: '13px 14px',
                      borderRadius: 12,
                      background: '#131922',
                      border: `1px solid ${item.accentHex}3D`,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                      <span
                        className="tag"
                        style={{
                          fontSize: 11,
                          fontWeight: 800,
                          color: item.accentHex,
                          background: `${item.accentHex}1A`,
                          border: `1px solid ${item.accentHex}4D`,
                        }}
                      >
                        {item.tierLabel}
                      </span>
                      <strong style={{ fontSize: 13.5, color: '#F4F6FA' }}>
                        {sanitize(item.title)}
                      </strong>
                    </div>
                    <p style={{ margin: 0, fontSize: 12.5, color: '#CBD5E1', lineHeight: 1.55 }}>
                      {sanitize(item.requirement)}
                    </p>
                    <div
                      style={{
                        fontSize: 11.5,
                        color: '#E2B86B',
                        fontWeight: 700,
                        paddingTop: 2,
                      }}
                    >
                      产出：{sanitize(item.rewardSummary)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default TacticalWarehouseModal;
