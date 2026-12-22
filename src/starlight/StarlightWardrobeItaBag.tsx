import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CloudSun,
  MapPin,
  Pin,
  X,
} from 'lucide-react';
import {
  IconCheck,
  IconCouture,
  IconCrown,
  IconDiamond,
  IconGlobe,
  IconItaBag,
  IconLock,
  IconPaw,
  IconPostcard,
  IconStarlight,
} from '../components/UiIcons';
import type { TournamentProgressState } from '../data/examTournamentEngine';
import type { PlayerState } from '../types/game';
import {
  STARLIGHT_BRAND,
  STARLIGHT_CITIES,
  STARLIGHT_GOODS,
  STARLIGHT_GOODS_KINDS,
  STARLIGHT_OUTFITS,
  STARLIGHT_OUTFIT_CATEGORIES,
  STARLIGHT_PETS,
  STARLIGHT_RARITY_META,
  STARLIGHT_WEATHERS,
  getStarlightGoods,
  getStarlightOutfit,
  type StarlightCityId,
  type StarlightGoodsKind,
  type StarlightGoodsSpec,
  type StarlightOutfitCategory,
  type StarlightOutfitSpec,
  type StarlightPetSpec,
  type StarlightWeatherId,
} from './starlightCatalog';
import { STARLIGHT_SFX } from './starlightSound';
import {
  MAX_ITABAG_SLOTS,
  evaluateStarlightGoodsUnlock,
  evaluateStarlightOutfitUnlock,
  evaluateStarlightPetUnlock,
  getStarlightLearningMetrics,
  setStarlightEnvironment,
  togglePinStarlightGoods,
  unlockAndEquipStarlightOutfit,
  unlockAndEquipStarlightPet,
  unlockStarlightGoods,
  type StarlightAtelierState,
  type StarlightMilestoneProgress,
  type StarlightUnlockCheck,
} from './starlightState';

export type WardrobeItaBagTab = 'wardrobe' | 'itabag' | 'pet_scene';

export interface StarlightWardrobeItaBagProps {
  open: boolean;
  initialTab?: WardrobeItaBagTab;
  accountId: string;
  starlightState: StarlightAtelierState;
  playerState: PlayerState;
  tournamentState: TournamentProgressState;
  onStateChange: (nextState: StarlightAtelierState, celebrate?: boolean) => void;
  onClose: () => void;
}

const SLOT_INDICES: readonly number[] = [0, 1, 2, 3, 4, 5];

function formatDreamMilestoneLabel(m: StarlightMilestoneProgress): string {
  const cur = Math.min(m.current, m.target);
  if (m.key === 'words') return `星语收集 ${cur}/${m.target}`;
  if (m.key === 'phases') return `星途篇章 ${cur}/${m.target}`;
  if (m.key === 'cafe') return `特调出杯 ${cur}/${m.target}`;
  if (m.key === 'wrong') return `星尘校准 ${cur}/${m.target}`;
  return `${STARLIGHT_BRAND.currencyName} ${cur}/${m.target}`;
}

function softenAtelierToast(msg: string): string {
  return msg
    .replace(/掌握核心单词达/g, '星语收集达')
    .replace(/核心单词/g, '星语卡片')
    .replace(/掌握单词/g, '星语收集')
    .replace(/分战考/g, ' 分星途')
    .replace(/战考/g, '星途')
    .replace(/历史错题/g, '遗落星尘')
    .replace(/错题/g, '遗落星尘')
    .replace(/学习目标/g, '手账心愿')
    .replace(/学习里程碑/g, '星光心愿')
    .replace(/陪你学习/g, '陪你开启奇遇');
}

function getOutfitCardClass(outfit: StarlightOutfitSpec): string {
  const base = `starlight-couture-card starlight-tier-${outfit.tier}`;
  if (outfit.id === 'outfit-starlight-dawn') return `${base} starlight-couture-dawn`;
  if (outfit.id === 'outfit-starlight-rose') return `${base} starlight-couture-rose`;
  return base;
}

function getGoodsEmblemClass(kind: StarlightGoodsKind): string {
  return `starlight-goods-emblem goods-${kind}`;
}

/** Ensures pale/ivory catalog swatch colors stay crisp & legible against Warm Champagne Silk surfaces. */
function swatchIconColor(hex: string): string {
  const clean = (hex || '').replace('#', '');
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (0.299 * r + 0.587 * g + 0.114 * b > 195) {
      return 'var(--sl-gold, #B68236)';
    }
  }
  return hex || 'var(--sl-rose, #C86382)';
}

function isOutfitEquipped(state: StarlightAtelierState, outfit: StarlightOutfitSpec): boolean {
  if (outfit.category === 'hairstyle') return state.equippedHairstyleId === outfit.id;
  if (outfit.category === 'accessory') return state.equippedAccessoryId === outfit.id;
  return state.equippedOutfitId === outfit.id;
}

export function StarlightWardrobeItaBag({
  open,
  initialTab = 'wardrobe',
  accountId,
  starlightState,
  playerState,
  tournamentState,
  onStateChange,
  onClose,
}: StarlightWardrobeItaBagProps) {
  const [activeTab, setActiveTab] = useState<WardrobeItaBagTab>(initialTab);
  const [prevOpen, setPrevOpen] = useState<boolean>(open);
  const [outfitFilter, setOutfitFilter] = useState<'all' | StarlightOutfitCategory>('all');
  const [goodsFilter, setGoodsFilter] = useState<'all' | StarlightGoodsKind>('all');
  const [toast, setToast] = useState<{ text: string; tone: 'sparkle' | 'calm' } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setActiveTab(initialTab);
      setToast(null);
    }
  }

  const showToast = useCallback((text: string, tone: 'sparkle' | 'calm' = 'sparkle') => {
    setToast({ text: softenAtelierToast(text), tone });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        STARLIGHT_SFX.softTap();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const metrics = useMemo(
    () => getStarlightLearningMetrics(starlightState, playerState, tournamentState),
    [starlightState, playerState, tournamentState]
  );

  const equippedDress = useMemo(
    () => getStarlightOutfit(starlightState.equippedOutfitId),
    [starlightState.equippedOutfitId]
  );
  const equippedHair = useMemo(
    () => getStarlightOutfit(starlightState.equippedHairstyleId),
    [starlightState.equippedHairstyleId]
  );
  const equippedAcc = useMemo(
    () => getStarlightOutfit(starlightState.equippedAccessoryId),
    [starlightState.equippedAccessoryId]
  );

  const outfitEntries = useMemo(() => {
    const filtered =
      outfitFilter === 'all'
        ? STARLIGHT_OUTFITS
        : STARLIGHT_OUTFITS.filter((o) => o.category === outfitFilter);
    return filtered.map((outfit) => ({
      outfit,
      equipped: isOutfitEquipped(starlightState, outfit),
      check: evaluateStarlightOutfitUnlock(outfit, starlightState, playerState, tournamentState),
    }));
  }, [outfitFilter, starlightState, playerState, tournamentState]);

  const pinnedGoodsList = useMemo(
    () =>
      starlightState.pinnedGoodsIds
        .map((id) => getStarlightGoods(id))
        .filter((g): g is StarlightGoodsSpec => Boolean(g)),
    [starlightState.pinnedGoodsIds]
  );

  const goodsEntries = useMemo(() => {
    const filtered =
      goodsFilter === 'all'
        ? STARLIGHT_GOODS
        : STARLIGHT_GOODS.filter((g) => g.kind === goodsFilter);
    return filtered.map((goods) => ({
      goods,
      pinned: starlightState.pinnedGoodsIds.includes(goods.id),
      check: evaluateStarlightGoodsUnlock(goods, starlightState, playerState, tournamentState),
    }));
  }, [goodsFilter, starlightState, playerState, tournamentState]);

  const petEntries = useMemo(
    () =>
      STARLIGHT_PETS.map((pet) => ({
        pet,
        equipped: starlightState.equippedPetId === pet.id,
        hearts: starlightState.petHearts[pet.id] ?? 0,
        postcardClaimed: starlightState.claimedPostcardIds.includes(pet.postcardId),
        check: evaluateStarlightPetUnlock(pet, starlightState, playerState, tournamentState),
      })),
    [starlightState, playerState, tournamentState]
  );

  const handleTabChange = useCallback((next: WardrobeItaBagTab) => {
    STARLIGHT_SFX.softTap();
    setActiveTab(next);
  }, []);

  const handleOutfitClick = useCallback(
    (outfit: StarlightOutfitSpec, check: StarlightUnlockCheck) => {
      const wasOwned = check.owned;
      const result = unlockAndEquipStarlightOutfit(
        accountId,
        starlightState,
        outfit.id,
        playerState,
        tournamentState
      );

      if (!result.ok) {
        STARLIGHT_SFX.gentleCalibrate();
        showToast(result.message, 'calm');
        return;
      }

      if (!wasOwned || outfit.tier >= 6 || outfit.isTier7Signature) {
        STARLIGHT_SFX.coutureSparkle();
        onStateChange(result.state, true);
      } else {
        STARLIGHT_SFX.softTap();
        onStateChange(result.state, outfit.tier >= 5);
      }
      showToast(result.message, 'sparkle');
    },
    [accountId, starlightState, playerState, tournamentState, onStateChange, showToast]
  );

  const handleGoodsClick = useCallback(
    (goods: StarlightGoodsSpec, check: StarlightUnlockCheck) => {
      if (!check.owned) {
        const unlocked = unlockStarlightGoods(
          accountId,
          starlightState,
          goods.id,
          playerState,
          tournamentState
        );
        if (!unlocked.ok) {
          STARLIGHT_SFX.gentleCalibrate();
          showToast(unlocked.message, 'calm');
          return;
        }
        STARLIGHT_SFX.badgePinClick();
        onStateChange(unlocked.state, true);
        showToast(unlocked.message, 'sparkle');
        return;
      }

      const toggled = togglePinStarlightGoods(accountId, starlightState, goods.id);
      if (!toggled.ok) {
        STARLIGHT_SFX.gentleCalibrate();
        showToast(toggled.message, 'calm');
        return;
      }
      STARLIGHT_SFX.badgePinClick();
      onStateChange(toggled.state, toggled.pinned);
      showToast(toggled.message, 'sparkle');
    },
    [accountId, starlightState, playerState, tournamentState, onStateChange, showToast]
  );

  const handleUnpinSlot = useCallback(
    (goodsId: string) => {
      const toggled = togglePinStarlightGoods(accountId, starlightState, goodsId);
      if (toggled.ok) {
        STARLIGHT_SFX.badgePinClick();
        onStateChange(toggled.state, false);
        showToast(toggled.message, 'sparkle');
      }
    },
    [accountId, starlightState, onStateChange, showToast]
  );

  const handlePetClick = useCallback(
    (pet: StarlightPetSpec, check: StarlightUnlockCheck) => {
      const wasOwned = check.owned;
      const result = unlockAndEquipStarlightPet(
        accountId,
        starlightState,
        pet.id,
        playerState,
        tournamentState
      );
      if (!result.ok) {
        STARLIGHT_SFX.gentleCalibrate();
        showToast(result.message, 'calm');
        return;
      }
      STARLIGHT_SFX.petChirp();
      if (!wasOwned) {
        STARLIGHT_SFX.coutureSparkle();
      }
      onStateChange(result.state, true);
      showToast(result.message, 'sparkle');
    },
    [accountId, starlightState, playerState, tournamentState, onStateChange, showToast]
  );

  const handleCitySelect = useCallback(
    (cityId: StarlightCityId) => {
      STARLIGHT_SFX.softTap();
      const next = setStarlightEnvironment(accountId, starlightState, { cityId });
      onStateChange(next, false);
      const city = STARLIGHT_CITIES.find((c) => c.id === cityId);
      if (city) {
        showToast(`已切换至「${city.name}」 · ${city.subtitle}`, 'sparkle');
      }
    },
    [accountId, starlightState, onStateChange, showToast]
  );

  const handleWeatherSelect = useCallback(
    (weatherId: StarlightWeatherId) => {
      STARLIGHT_SFX.softTap();
      const next = setStarlightEnvironment(accountId, starlightState, { weatherId });
      onStateChange(next, false);
      const weather = STARLIGHT_WEATHERS.find((w) => w.id === weatherId);
      if (weather) {
        showToast(`窗外天色切换为「${weather.name}」`, 'sparkle');
      }
    },
    [accountId, starlightState, onStateChange, showToast]
  );

  if (!open) return null;

  return (
    <>
      {/* Transparent upper scrim preserves live unobstructed 3D preview above the drawer */}
      <div
        role="presentation"
        onClick={() => {
          STARLIGHT_SFX.softTap();
          onClose();
        }}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 75,
          background: 'rgba(43, 30, 52, 0.22)',
        }}
      />

      <section
        id="starlight-wardrobe-drawer"
        className="starlight-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="星穹衣橱与痛包展示柜"
      >
        <div className="starlight-drawer-handle" aria-hidden="true" />

        {/* Compact Header Row */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '14.5px',
                fontWeight: 800,
                color: 'var(--sl-text-primary, #2B1E34)',
              }}
            >
              <IconStarlight size={15} color="var(--sl-gold, #B68236)" />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                星穹高定衣橱与痛包手账
              </span>
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '8px',
                fontSize: '11.5px',
                color: 'var(--sl-text-secondary, #6E5978)',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                <IconStarlight size={11} color="var(--sl-gold, #B68236)" />
                <span>{STARLIGHT_BRAND.currencyName}</span>
                <strong style={{ color: 'var(--sl-gold, #B68236)' }}>
                  {metrics.starCoins.toLocaleString()}
                </strong>
              </span>
              <span>·</span>
              <span>星语收集 {metrics.wordsMastered}</span>
              <span>·</span>
              <span>{metrics.passScoreThreshold} 星途 {metrics.phasesPassed}/5 章</span>
            </div>
          </div>

          <button
            type="button"
            id="btn-close-starlight-wardrobe"
            className="starlight-pill-btn"
            aria-label="关闭星穹衣橱抽屉"
            onClick={() => {
              STARLIGHT_SFX.softTap();
              onClose();
            }}
            style={{ minWidth: '42px', minHeight: '42px', padding: '0 10px', flexShrink: 0 }}
          >
            <X size={16} />
          </button>
        </div>

        {/* 3 Crisp Editorial Sub-Tabs */}
        <div className="starlight-subtabs" role="tablist" aria-label="衣橱功能切换">
          <button
            type="button"
            id="starlight-tab-wardrobe"
            role="tab"
            aria-selected={activeTab === 'wardrobe'}
            className={`starlight-subtab-btn ${activeTab === 'wardrobe' ? 'active' : ''}`}
            onClick={() => handleTabChange('wardrobe')}
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '5px' }}
          >
            <IconCouture size={14} color={activeTab === 'wardrobe' ? 'var(--sl-rose, #C86382)' : 'currentColor'} />
            <span>高定换装 ({STARLIGHT_OUTFITS.length})</span>
          </button>
          <button
            type="button"
            id="starlight-tab-itabag"
            role="tab"
            aria-selected={activeTab === 'itabag'}
            className={`starlight-subtab-btn ${activeTab === 'itabag' ? 'active' : ''}`}
            onClick={() => handleTabChange('itabag')}
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '5px' }}
          >
            <IconItaBag size={14} color={activeTab === 'itabag' ? 'var(--sl-rose, #C86382)' : 'currentColor'} />
            <span>痛包与谷子 ({starlightState.pinnedGoodsIds.length}/{MAX_ITABAG_SLOTS})</span>
          </button>
          <button
            type="button"
            id="starlight-tab-pet-scene"
            role="tab"
            aria-selected={activeTab === 'pet_scene'}
            className={`starlight-subtab-btn ${activeTab === 'pet_scene' ? 'active' : ''}`}
            onClick={() => handleTabChange('pet_scene')}
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '5px' }}
          >
            <IconPaw size={14} color={activeTab === 'pet_scene' ? 'var(--sl-rose, #C86382)' : 'currentColor'} />
            <span>萌宠与场景</span>
          </button>
        </div>

        {/* Warm Inline Feedback Pill */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            style={{
              flexShrink: 0,
              padding: '7px 11px',
              borderRadius: '11px',
              fontSize: '12px',
              fontWeight: 700,
              lineHeight: 1.4,
              background:
                toast.tone === 'sparkle'
                  ? 'linear-gradient(135deg, rgba(251, 240, 228, 0.96), rgba(252, 235, 241, 0.96))'
                  : 'rgba(251, 243, 231, 0.96)',
              border:
                toast.tone === 'sparkle'
                  ? '1px solid rgba(200, 130, 145, 0.45)'
                  : '1px solid rgba(202, 152, 78, 0.48)',
              color: 'var(--sl-text-primary, #2B1E34)',
            }}
          >
            {toast.text}
          </div>
        )}

        {/* Scrollable Tab Content Area */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            overscrollBehavior: 'contain',
            paddingRight: '2px',
            display: 'flex',
            flexDirection: 'column',
            gap: '11px',
          }}
        >
          {/* ==================== TAB 1: 高定换装 (24 Outfits, 7 Rarity Tiers) ==================== */}
          {activeTab === 'wardrobe' && (
            <>
              {/* Compact Active Outfit Summary + Category Filter Strip */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '7px',
                  flexShrink: 0,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '6px',
                    fontSize: '11.5px',
                    color: 'var(--sl-text-secondary, #6E5978)',
                    padding: '7px 11px',
                    borderRadius: '10px',
                    background: 'var(--sl-bg-inset, #F3EAE4)',
                    border: '1px solid var(--sl-border-hairline, rgba(186, 138, 152, 0.22))',
                    flexShrink: 0,
                  }}
                >
                  <span style={{ color: 'var(--sl-rose, #C86382)', fontWeight: 800 }}>当前穿搭：</span>
                  <span style={{ color: 'var(--sl-text-primary, #2B1E34)', fontWeight: 700 }}>
                    {equippedDress.name}
                  </span>
                  <span>·</span>
                  <span>{equippedHair.name}</span>
                  <span>·</span>
                  <span>{equippedAcc.name}</span>
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    overflowX: 'auto',
                    flexShrink: 0,
                    minHeight: '44px',
                    paddingBottom: '2px',
                  }}
                >
                  <button
                    type="button"
                    className="starlight-pill-btn"
                    onClick={() => {
                      STARLIGHT_SFX.softTap();
                      setOutfitFilter('all');
                    }}
                    style={{
                      minHeight: '40px',
                      flexShrink: 0,
                      fontSize: '12px',
                      borderColor:
                        outfitFilter === 'all' ? 'var(--sl-rose, #C86382)' : undefined,
                      background:
                        outfitFilter === 'all' ? 'rgba(200, 99, 130, 0.12)' : undefined,
                    }}
                  >
                    <IconStarlight size={12} color="var(--sl-gold, #B68236)" />
                    <span>全部 ({STARLIGHT_OUTFITS.length})</span>
                  </button>
                  {STARLIGHT_OUTFIT_CATEGORIES.map((cat) => {
                    const count = STARLIGHT_OUTFITS.filter((o) => o.category === cat.id).length;
                    const active = outfitFilter === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        className="starlight-pill-btn"
                        onClick={() => {
                          STARLIGHT_SFX.softTap();
                          setOutfitFilter(cat.id);
                        }}
                        style={{
                          minHeight: '40px',
                          flexShrink: 0,
                          fontSize: '12px',
                          borderColor: active ? 'var(--sl-rose, #C86382)' : undefined,
                          background: active ? 'rgba(200, 99, 130, 0.12)' : undefined,
                        }}
                      >
                        {cat.label} ({count})
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 7-Tier Couture Grid */}
              <div className="starlight-couture-grid" style={{ flexShrink: 0, paddingBottom: '6px' }}>
                {outfitEntries.map(({ outfit, equipped, check }) => {
                  const rarity = STARLIGHT_RARITY_META[outfit.tier];
                  return (
                    <button
                      key={outfit.id}
                      type="button"
                      className={getOutfitCardClass(outfit)}
                      onClick={() => handleOutfitClick(outfit, check)}
                      style={{
                        opacity: !check.owned && !check.canUnlock ? 0.92 : 1,
                        outline: equipped ? '2px solid var(--sl-gold, #B68236)' : undefined,
                        outlineOffset: equipped ? '1px' : undefined,
                      }}
                    >
                      {/* Rarity + Ownership Row */}
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '4px',
                          width: '100%',
                        }}
                      >
                        <span
                          style={{
                            fontSize: '10.5px',
                            fontWeight: 800,
                            color: 'var(--sl-text-primary, #2B1E34)',
                            padding: '2px 7px',
                            borderRadius: '99px',
                            background: 'var(--sl-bg-inset, #F3EAE4)',
                            border: `1px solid ${rarity.color}77`,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {rarity.shortLabel}
                          {outfit.tier === 7 ? ' · 典藏' : ''}
                        </span>

                        {equipped ? (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px',
                              fontSize: '10.5px',
                              fontWeight: 800,
                              color: 'var(--sl-gold, #B68236)',
                            }}
                          >
                            <IconCheck size={12} color="var(--sl-gold, #B68236)" /> 穿戴中
                          </span>
                        ) : check.owned ? (
                          <span
                            style={{
                              fontSize: '10.5px',
                              fontWeight: 700,
                              color: 'var(--sl-mint, #0F9D8A)',
                            }}
                          >
                            已拥有
                          </span>
                        ) : check.canUnlock ? (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px',
                              fontSize: '10.5px',
                              fontWeight: 800,
                              color: 'var(--sl-rose, #C86382)',
                            }}
                          >
                            <IconStarlight size={11} color="var(--sl-gold, #B68236)" /> 可解锁
                          </span>
                        ) : (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px',
                              fontSize: '10.5px',
                              color: 'var(--sl-text-muted, #9883A3)',
                            }}
                          >
                            <IconLock size={11} /> 闯关解锁
                          </span>
                        )}
                      </div>

                      {/* Emblem Swatch + Name */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span
                          aria-hidden="true"
                          style={{
                            width: '38px',
                            height: '38px',
                            borderRadius: '12px',
                            flexShrink: 0,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            background: outfit.dualGlowHex
                              ? `linear-gradient(135deg, ${outfit.dualGlowHex[0]}30, ${outfit.dualGlowHex[1]}30)`
                              : `linear-gradient(145deg, ${outfit.accentHex}26, ${outfit.secondaryHex}20)`,
                            border: `1.5px solid ${outfit.accentHex}99`,
                            boxShadow: outfit.isTier7Signature
                              ? `0 2px 10px ${outfit.accentHex}44`
                              : undefined,
                          }}
                        >
                          {outfit.tier >= 6 ? (
                            <IconCrown size={18} color={swatchIconColor(outfit.accentHex)} />
                          ) : (
                            <IconCouture size={18} color={swatchIconColor(outfit.accentHex)} />
                          )}
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: '12.5px',
                              fontWeight: 800,
                              color: 'var(--sl-text-primary, #2B1E34)',
                              lineHeight: 1.25,
                            }}
                          >
                            {outfit.name}
                          </div>
                          <div
                            style={{
                              fontSize: '10.5px',
                              color: 'var(--sl-text-muted, #9883A3)',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {outfit.enName}
                          </div>
                        </div>
                      </div>

                      {/* Description or Starlight Milestones */}
                      {check.owned ? (
                        <div
                          style={{
                            fontSize: '11px',
                            lineHeight: 1.4,
                            color: 'var(--sl-text-secondary, #6E5978)',
                          }}
                        >
                          {outfit.description}
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '2px' }}>
                          {/* Progress Bar */}
                          <div
                            style={{
                              height: '5px',
                              borderRadius: '99px',
                              background: 'rgba(186, 138, 152, 0.22)',
                              overflow: 'hidden',
                            }}
                          >
                            <div
                              style={{
                                width: `${check.progressPct}%`,
                                height: '100%',
                                borderRadius: '99px',
                                background: check.canUnlock
                                  ? 'linear-gradient(90deg, #B68236, #C86382)'
                                  : `linear-gradient(90deg, ${rarity.color}, #E598AE)`,
                              }}
                            />
                          </div>
                          <div
                            style={{
                              display: 'flex',
                              flexWrap: 'wrap',
                              gap: '4px',
                            }}
                          >
                            {check.milestoneItems.map((m) => (
                              <span
                                key={m.key}
                                style={{
                                  fontSize: '10px',
                                  fontWeight: 700,
                                  padding: '1px 5px',
                                  borderRadius: '6px',
                                  background: m.met
                                    ? 'rgba(15, 157, 138, 0.12)'
                                    : 'var(--sl-bg-inset, #F3EAE4)',
                                  color: m.met ? 'var(--sl-mint, #0F9D8A)' : 'var(--sl-text-secondary, #6E5978)',
                                  border: m.met
                                    ? '1px solid rgba(15, 157, 138, 0.34)'
                                    : '1px solid var(--sl-border-hairline, rgba(186, 138, 152, 0.22))',
                                }}
                              >
                                {m.met ? '✓ ' : ''}
                                {formatDreamMilestoneLabel(m)}
                              </span>
                            ))}
                          </div>
                          {check.canUnlock && (
                            <div
                              style={{
                                marginTop: '2px',
                                fontSize: '11px',
                                fontWeight: 800,
                                color: 'var(--sl-gold, #B68236)',
                              }}
                            >
                              {check.starCoinsCost > 0
                                ? `点击消耗 ${check.starCoinsCost.toLocaleString()} ${STARLIGHT_BRAND.currencyName}解锁换装`
                                : '已达成星光心愿 · 点击免费领取'}
                            </div>
                          )}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* ==================== TAB 2: 痛包与谷子展示柜 (6-Slot Ita-Bag + 18 Goods) ==================== */}
          {activeTab === 'itabag' && (
            <>
              {/* 6-Slot Transparent PVC Ita-Bag Showcase Window */}
              <div className="starlight-itabag-frame" style={{ flexShrink: 0 }}>
                <div className="starlight-itabag-header">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: 'var(--sl-text-primary, #2B1E34)' }}>
                    <IconItaBag size={14} color="var(--sl-rose, #C86382)" />
                    <span>星穹痛包 · 透明展示窗</span>
                  </span>
                  <span
                    style={{
                      fontSize: '11.5px',
                      fontWeight: 800,
                      color: 'var(--sl-gold, #B68236)',
                      padding: '2px 9px',
                      borderRadius: '99px',
                      background: 'rgba(255, 253, 251, 0.92)',
                      border: '1px solid rgba(202, 152, 78, 0.42)',
                    }}
                  >
                    {pinnedGoodsList.length} / {MAX_ITABAG_SLOTS} 枚已别上
                  </span>
                </div>

                <div className="starlight-itabag-window">
                  <div className="starlight-itabag-grid">
                    {SLOT_INDICES.map((slotIdx) => {
                      const pinnedItem = pinnedGoodsList[slotIdx];
                      if (!pinnedItem) {
                        return (
                          <div
                            key={`empty-slot-${slotIdx}`}
                            className="starlight-pin-slot"
                            aria-label={`空徽章位 ${slotIdx + 1}`}
                          >
                            <Pin size={15} style={{ opacity: 0.45 }} />
                            <span>空位 #{slotIdx + 1}</span>
                            <span style={{ fontSize: '10px', opacity: 0.72 }}>点下方谷子别上</span>
                          </div>
                        );
                      }

                      return (
                        <button
                          key={`pin-slot-${pinnedItem.id}`}
                          type="button"
                          className="starlight-pin-slot filled"
                          onClick={() => handleUnpinSlot(pinnedItem.id)}
                          aria-label={`从痛包取下 ${pinnedItem.name}`}
                          title="点击取下该谷子"
                        >
                          <span
                            style={{
                              position: 'absolute',
                              top: '5px',
                              right: '6px',
                              fontSize: '11px',
                              fontWeight: 700,
                              color: 'var(--sl-rose, #C86382)',
                              opacity: 0.85,
                            }}
                          >
                            ×
                          </span>
                          <span
                            className={getGoodsEmblemClass(pinnedItem.kind)}
                            style={{ borderColor: pinnedItem.accentHex }}
                          >
                            <IconDiamond size={17} color={swatchIconColor(pinnedItem.accentHex)} />
                          </span>
                          <span
                            style={{
                              fontSize: '11px',
                              fontWeight: 800,
                              color: 'var(--sl-text-primary, #2B1E34)',
                              textAlign: 'center',
                              lineHeight: 1.25,
                              maxWidth: '100%',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {pinnedItem.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Goods Kind Filter Strip */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  overflowX: 'auto',
                  flexShrink: 0,
                  minHeight: '44px',
                  paddingBottom: '2px',
                }}
              >
                <button
                  type="button"
                  className="starlight-pill-btn"
                  onClick={() => {
                    STARLIGHT_SFX.softTap();
                    setGoodsFilter('all');
                  }}
                  style={{
                    minHeight: '40px',
                    flexShrink: 0,
                    fontSize: '12px',
                    borderColor:
                      goodsFilter === 'all' ? 'var(--sl-rose, #C86382)' : undefined,
                    background:
                      goodsFilter === 'all' ? 'rgba(200, 99, 130, 0.12)' : undefined,
                  }}
                >
                  <IconDiamond size={12} color="var(--sl-rose, #C86382)" />
                  <span>全部谷子 ({STARLIGHT_GOODS.length})</span>
                </button>
                {STARLIGHT_GOODS_KINDS.map((kindMeta) => {
                  const count = STARLIGHT_GOODS.filter((g) => g.kind === kindMeta.id).length;
                  const active = goodsFilter === kindMeta.id;
                  return (
                    <button
                      key={kindMeta.id}
                      type="button"
                      className="starlight-pill-btn"
                      onClick={() => {
                        STARLIGHT_SFX.softTap();
                        setGoodsFilter(kindMeta.id);
                      }}
                      style={{
                        minHeight: '40px',
                        flexShrink: 0,
                        fontSize: '12px',
                        borderColor: active ? 'var(--sl-rose, #C86382)' : undefined,
                        background: active ? 'rgba(200, 99, 130, 0.12)' : undefined,
                      }}
                    >
                      {kindMeta.label} ({count})
                    </button>
                  );
                })}
              </div>

              {/* Original Goods Collector Shelf */}
              <div className="starlight-couture-grid" style={{ flexShrink: 0, paddingBottom: '6px' }}>
                {goodsEntries.map(({ goods, pinned, check }) => {
                  const rarity = STARLIGHT_RARITY_META[goods.tier];
                  const kindMeta = STARLIGHT_GOODS_KINDS.find((k) => k.id === goods.kind);
                  return (
                    <button
                      key={goods.id}
                      type="button"
                      className={`starlight-couture-card starlight-tier-${goods.tier}`}
                      onClick={() => handleGoodsClick(goods, check)}
                      style={{
                        outline: pinned ? '2px solid var(--sl-rose, #C86382)' : undefined,
                        outlineOffset: pinned ? '1px' : undefined,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '4px',
                        }}
                      >
                        <span
                          style={{
                            fontSize: '10px',
                            fontWeight: 800,
                            color: 'var(--sl-text-secondary, #6E5978)',
                          }}
                        >
                          {kindMeta?.label ?? '原创谷子'} · {rarity.shortLabel}
                        </span>
                        {pinned ? (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px',
                              fontSize: '10.5px',
                              fontWeight: 800,
                              color: 'var(--sl-rose, #C86382)',
                            }}
                          >
                            <Pin size={10} /> 已别上
                          </span>
                        ) : check.owned ? (
                          <span style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--sl-mint, #0F9D8A)' }}>
                            点击别上
                          </span>
                        ) : check.canUnlock ? (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '2px',
                              fontSize: '10.5px',
                              fontWeight: 800,
                              color: 'var(--sl-gold, #B68236)',
                            }}
                          >
                            <IconStarlight size={10} color="var(--sl-gold, #B68236)" /> 可收藏
                          </span>
                        ) : (
                          <IconLock size={11} color="var(--sl-text-muted, #9883A3)" />
                        )}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span
                          className={getGoodsEmblemClass(goods.kind)}
                          style={{ borderColor: goods.accentHex }}
                        >
                          <IconDiamond size={17} color={swatchIconColor(goods.accentHex)} />
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: '12px',
                              fontWeight: 800,
                              color: 'var(--sl-text-primary, #2B1E34)',
                              lineHeight: 1.25,
                            }}
                          >
                            {goods.name}
                          </div>
                          <div
                            style={{
                              fontSize: '10px',
                              color: 'var(--sl-text-muted, #9883A3)',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {goods.enName}
                          </div>
                        </div>
                      </div>

                      {check.owned ? (
                        <div
                          style={{
                            fontSize: '10.8px',
                            lineHeight: 1.38,
                            color: 'var(--sl-text-secondary, #6E5978)',
                          }}
                        >
                          {goods.tagline}
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '2px' }}>
                          {check.milestoneItems.map((m) => (
                            <span
                              key={m.key}
                              style={{
                                fontSize: '10px',
                                fontWeight: 700,
                                padding: '1px 5px',
                                borderRadius: '6px',
                                background: m.met
                                  ? 'rgba(15, 157, 138, 0.12)'
                                  : 'var(--sl-bg-inset, #F3EAE4)',
                                color: m.met ? 'var(--sl-mint, #0F9D8A)' : 'var(--sl-text-secondary, #6E5978)',
                              }}
                            >
                              {m.met ? '✓ ' : ''}
                              {formatDreamMilestoneLabel(m)}
                            </span>
                          ))}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* ==================== TAB 3: 萌宠伙伴与场景天气 (8 Pets + 5 Cities + 5 Weathers) ==================== */}
          {activeTab === 'pet_scene' && (
            <>
              {/* 5 World-City Dream Cafés */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flexShrink: 0 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '12.5px',
                    fontWeight: 800,
                    color: 'var(--sl-rose, #C86382)',
                  }}
                >
                  <MapPin size={14} /> 世界梦幻咖啡馆（5 座实景窗景）
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
                    gap: '7px',
                  }}
                >
                  {STARLIGHT_CITIES.map((city) => {
                    const active = starlightState.activeCityId === city.id;
                    return (
                      <button
                        key={city.id}
                        type="button"
                        onClick={() => handleCitySelect(city.id)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          minHeight: '48px',
                          padding: '8px 10px',
                          borderRadius: '13px',
                          textAlign: 'left',
                          cursor: 'pointer',
                          touchAction: 'manipulation',
                          background: active
                            ? 'linear-gradient(145deg, #FBF0E4, #FCEBF1)'
                            : 'var(--sl-bg-surface, #FFFDFB)',
                          border: active
                            ? '1.5px solid var(--sl-rose, #C86382)'
                            : '1px solid var(--sl-border-hairline, rgba(186, 138, 152, 0.24))',
                          color: 'var(--sl-text-primary, #2B1E34)',
                          boxShadow: '0 2px 8px rgba(74, 42, 66, 0.05)',
                        }}
                      >
                        <span
                          style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '10px',
                            flexShrink: 0,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            background: 'var(--sl-bg-inset, #F3EAE4)',
                            border: `1px solid ${city.accentHex}66`,
                          }}
                        >
                          <IconGlobe size={16} color={city.accentHex} />
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: '12px', fontWeight: 800, lineHeight: 1.25 }}>
                            {city.name}
                          </div>
                          <div
                            style={{
                              fontSize: '10px',
                              color: 'var(--sl-text-muted, #9883A3)',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {city.landmarkTag}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 5 Healing Weathers */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flexShrink: 0 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '12.5px',
                    fontWeight: 800,
                    color: 'var(--sl-gold, #B68236)',
                  }}
                >
                  <CloudSun size={14} /> 治愈窗外天色（5 种动态光影天气）
                </div>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '7px',
                  }}
                >
                  {STARLIGHT_WEATHERS.map((weather) => {
                    const active = starlightState.activeWeatherId === weather.id;
                    return (
                      <button
                        key={weather.id}
                        type="button"
                        className="starlight-pill-btn"
                        onClick={() => handleWeatherSelect(weather.id)}
                        style={{
                          minHeight: '40px',
                          borderColor: active ? 'var(--sl-gold, #B68236)' : undefined,
                          background: active ? 'rgba(202, 152, 78, 0.14)' : undefined,
                          color: 'var(--sl-text-primary, #2B1E34)',
                        }}
                      >
                        <span
                          aria-hidden="true"
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: 999,
                            background: weather.particleHex,
                            border: '1px solid rgba(43, 30, 52, 0.2)',
                            flexShrink: 0,
                          }}
                        />
                        <span>{weather.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 8 Adorable Original Pets */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flexShrink: 0, paddingBottom: '6px' }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '12.5px',
                    fontWeight: 800,
                    color: 'var(--sl-mint, #0F9D8A)',
                  }}
                >
                  <IconPaw size={14} color="var(--sl-mint, #0F9D8A)" /> 萌宠伙伴与环游明信片（{starlightState.ownedPetIds.length}/{STARLIGHT_PETS.length}）
                </div>
                <div className="starlight-couture-grid">
                  {petEntries.map(({ pet, equipped, hearts, postcardClaimed, check }) => (
                    <button
                      key={pet.id}
                      type="button"
                      className={`starlight-couture-card ${equipped ? 'starlight-tier-5' : check.owned ? 'starlight-tier-3' : 'starlight-tier-1'}`}
                      onClick={() => handlePetClick(pet, check)}
                      style={{
                        outline: equipped ? '2px solid var(--sl-gold, #B68236)' : undefined,
                        outlineOffset: equipped ? '1px' : undefined,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '4px',
                        }}
                      >
                        <span
                          style={{
                            fontSize: '10.5px',
                            fontWeight: 700,
                            color: 'var(--sl-text-secondary, #6E5978)',
                          }}
                        >
                          {pet.speciesLabel}
                        </span>
                        {equipped ? (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px',
                              fontSize: '10.5px',
                              fontWeight: 800,
                              color: 'var(--sl-rose, #C86382)',
                            }}
                          >
                            <IconCheck size={11} color="var(--sl-rose, #C86382)" /> 陪伴中
                          </span>
                        ) : check.owned ? (
                          <span style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--sl-mint, #0F9D8A)' }}>
                            点击切换
                          </span>
                        ) : check.canUnlock ? (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '2px',
                              fontSize: '10.5px',
                              fontWeight: 800,
                              color: 'var(--sl-gold, #B68236)',
                            }}
                          >
                            <IconStarlight size={10} color="var(--sl-gold, #B68236)" /> 可领养
                          </span>
                        ) : (
                          <IconLock size={11} color="var(--sl-text-muted, #9883A3)" />
                        )}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span
                          aria-hidden="true"
                          style={{
                            width: '38px',
                            height: '38px',
                            borderRadius: '50%',
                            flexShrink: 0,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            background: `radial-gradient(circle at 32% 28%, ${pet.bodyHex}40, ${pet.accentHex}24)`,
                            border: `1.5px solid ${pet.accentHex}`,
                          }}
                        >
                          <IconPaw size={17} color={swatchIconColor(pet.accentHex)} />
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: '12.5px', fontWeight: 800, color: 'var(--sl-text-primary, #2B1E34)' }}>
                            {pet.name}
                          </div>
                          <div
                            style={{
                              fontSize: '10.5px',
                              color: 'var(--sl-text-muted, #9883A3)',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {pet.personalityTag}
                          </div>
                        </div>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '4px',
                          fontSize: '10.5px',
                          color: 'var(--sl-text-secondary, #6E5978)',
                        }}
                      >
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '3px',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          <IconPostcard size={11} color="var(--sl-rose, #C86382)" />
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {pet.postcardDestination}
                          </span>
                        </span>
                        {check.owned && (
                          <span style={{ flexShrink: 0, color: 'var(--sl-rose, #C86382)', fontWeight: 700 }}>
                            ♥ {hearts}
                            {postcardClaimed ? ' · 邮戳✓' : ''}
                          </span>
                        )}
                      </div>

                      {!check.owned && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '2px' }}>
                          {check.milestoneItems.map((m) => (
                            <span
                              key={m.key}
                              style={{
                                fontSize: '10px',
                                fontWeight: 700,
                                padding: '1px 5px',
                                borderRadius: '6px',
                                background: m.met
                                  ? 'rgba(15, 157, 138, 0.12)'
                                  : 'var(--sl-bg-inset, #F3EAE4)',
                                color: m.met ? 'var(--sl-mint, #0F9D8A)' : 'var(--sl-text-secondary, #6E5978)',
                              }}
                            >
                              {m.met ? '✓ ' : ''}
                              {formatDreamMilestoneLabel(m)}
                            </span>
                          ))}
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </section>
    </>
  );
}
