import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Gem,
  Layers,
  Lock,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import {
  BASE_GEM_ORDER,
  GEM_EXCHANGE_CATALOG,
  GEM_MATRIX_IMAGE,
  GEM_ORDER,
  GEM_SPECS,
  SECRET_GEM_ORDER,
  canAffordGemCost,
  getGemSummary,
  type GemExchangeItemSpec,
  type GemTypeId,
} from '../data/gemRewardEngine';
import { isWeChatMpLearningMode } from '../utils/mpCompliance';
import { SFX } from '../utils/sound';

export interface GemVaultModalProps {
  open: boolean;
  accountId: string;
  gemTick: number;
  onClose: () => void;
  onRedeemItem: (item: GemExchangeItemSpec) => { ok: boolean; message: string };
  onSynthesizeCore: () => { ok: boolean; message: string };
  onNavigateNonVocab: (
    route: 'grammar' | 'listening' | 'reading' | 'writing' | 'unit_exam'
  ) => void;
}

type AccentStyle = CSSProperties & { '--gem-accent'?: string };

/** Minimal CAD blueprint wireframe silhouette for sealed/classified secret gems (0 image leak) */
function ClassifiedPrismSilhouette({ accentHex }: { accentHex: string }) {
  return (
    <div
      style={{
        width: '100%',
        aspectRatio: '1 / 1',
        borderRadius: 9,
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        background:
          'linear-gradient(rgba(148,175,212,0.04) 1px, transparent 1px) 0 0 / 12px 12px, linear-gradient(90deg, rgba(148,175,212,0.04) 1px, transparent 1px) 0 0 / 12px 12px, radial-gradient(circle at 50% 45%, rgba(15,23,42,0.88), rgba(6,10,18,0.98) 76%)',
        border: '1px dashed rgba(148, 163, 184, 0.28)',
        overflow: 'hidden',
      }}
    >
      <svg
        width="64"
        height="64"
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        style={{ opacity: 0.72 }}
      >
        <polygon
          points="32,6 54,22 46,54 18,54 10,22"
          stroke={accentHex}
          strokeWidth="1.2"
          strokeDasharray="3 2.5"
          strokeOpacity="0.65"
        />
        <polygon
          points="32,14 46,26 32,48 18,26"
          stroke="#94A3B8"
          strokeWidth="1"
          strokeOpacity="0.45"
        />
        <line x1="32" y1="6" x2="32" y2="54" stroke="#64748B" strokeWidth="0.75" strokeDasharray="2 2" />
        <line x1="10" y1="22" x2="54" y2="22" stroke="#64748B" strokeWidth="0.75" strokeDasharray="2 2" />
      </svg>
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          fontFamily: 'var(--font-mono)',
          fontSize: 9.5,
          fontWeight: 800,
          letterSpacing: '0.08em',
          color: '#94A3B8',
          padding: '2px 7px',
          borderRadius: 999,
          background: 'rgba(15, 23, 42, 0.92)',
          border: '1px solid rgba(148, 163, 184, 0.26)',
        }}
      >
        <Lock size={9} />
        <span>SEALED</span>
      </span>
    </div>
  );
}

export function GemVaultModal({
  open,
  accountId,
  gemTick,
  onClose,
  onRedeemItem,
  onSynthesizeCore,
  onNavigateNonVocab,
}: GemVaultModalProps) {
  const mpLearning = isWeChatMpLearningMode();
  const [localTick, setLocalTick] = useState(0);
  const [feedback, setFeedback] = useState<null | { ok: boolean; message: string }>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setFeedback(null);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const summary = useMemo(() => {
    void gemTick;
    void localTick;
    return getGemSummary(accountId);
  }, [accountId, gemTick, localTick]);

  if (!open) return null;

  const unlockedSecretSet = new Set<GemTypeId>(summary.unlockedSecretGemIds);

  const handleClose = () => {
    setFeedback(null);
    onClose();
  };

  const handleSynthesize = () => {
    SFX.click();
    const res = onSynthesizeCore();
    setFeedback(res);
    setLocalTick((t) => t + 1);
  };

  const handleRedeem = (item: GemExchangeItemSpec) => {
    SFX.click();
    const res = onRedeemItem(item);
    setFeedback(res);
    setLocalTick((t) => t + 1);
  };

  const handleGoEarn = (route: 'grammar' | 'listening' | 'reading' | 'writing' | 'unit_exam') => {
    SFX.click();
    setFeedback(null);
    onClose();
    onNavigateNonVocab(route);
  };

  return (
    <div className="ops-prep-backdrop" onClick={handleClose}>
      <div
        id="gem-vault-modal"
        className="gem-vault-modal"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 12,
            paddingBottom: 10,
            borderBottom: '1px solid rgba(186, 210, 238, 0.14)',
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Gem size={16} style={{ color: '#67E8F9', flexShrink: 0 }} />
              <strong style={{ fontSize: 16.5, color: '#F8FAFC', letterSpacing: '0.01em' }}>
                {mpLearning ? '星辉钛金晶体库（12 枚全图鉴）' : '精工钛金宝石库（12 枚全图鉴）'}
              </strong>
              <span
                className="tag"
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 10.5,
                  color: '#94A3B8',
                  background: 'rgba(148, 163, 184, 0.12)',
                  border: '1px solid rgba(148, 163, 184, 0.24)',
                }}
              >
                CNC TITANIUM · 5 BASE + 7 CLASSIFIED
              </span>
            </div>
            <div style={{ fontSize: 12, color: '#94A3B8', marginTop: 4 }}>
              {mpLearning
                ? '单词赚星币星能 · 非单词项目专属掉落钛金磨砂宝石 · 攻克单元六幕总攻解密 7 枚绝密棱晶'
                : '单词赚星币实弹 · 非单词项目专属掉落钛金磨砂宝石 · 攻克单元六幕总攻解密 7 枚绝密棱晶'}
            </div>
          </div>
          <button
            id="btn-close-gem-vault"
            type="button"
            className="hud-icon-btn"
            onClick={handleClose}
            aria-label="关闭钛金宝石库"
          >
            <X size={16} />
          </button>
        </div>

        {/* ==================== HERO TITANIUM MATRIX ==================== */}
        <div id="gem-vault-hero">
          <div
            style={{
              width: 118,
              height: 118,
              borderRadius: 12,
              padding: 6,
              background:
                'radial-gradient(circle at 50% 48%, rgba(103, 232, 249, 0.14), rgba(8, 13, 22, 0.96) 72%)',
              border: '1px solid rgba(186, 210, 238, 0.20)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <img
              src={GEM_MATRIX_IMAGE}
              alt="钛金磨砂宝石矩阵"
              width={104}
              height={104}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'contain',
                borderRadius: 8,
                display: 'block',
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '4px 10px',
                borderRadius: 8,
                background: 'rgba(103, 232, 249, 0.08)',
                border: '1px solid rgba(103, 232, 249, 0.24)',
                color: '#E0F2FE',
                fontSize: 12,
                fontWeight: 700,
                width: 'fit-content',
                maxWidth: '100%',
              }}
            >
              <Shield size={12} style={{ color: '#67E8F9', flexShrink: 0 }} />
              <span>
                {mpLearning
                  ? '单词赚星币星能 · 非单词项目专属掉落钛金磨砂宝石'
                  : '单词赚星币实弹 · 非单词项目专属掉落钛金磨砂宝石'}
              </span>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                gap: 8,
              }}
            >
              <div
                style={{
                  padding: '7px 10px',
                  borderRadius: 9,
                  background: 'rgba(9, 14, 23, 0.85)',
                  border: '1px solid rgba(186, 210, 238, 0.14)',
                }}
              >
                <div style={{ fontSize: 10.5, color: '#94A3B8' }}>当前持有</div>
                <strong
                  style={{
                    fontSize: 17,
                    fontFamily: 'var(--font-mono)',
                    color: '#67E8F9',
                    lineHeight: 1.2,
                  }}
                >
                  {summary.totalCount}
                </strong>
              </div>
              <div
                style={{
                  padding: '7px 10px',
                  borderRadius: 9,
                  background: 'rgba(9, 14, 23, 0.85)',
                  border: '1px solid rgba(167, 139, 250, 0.26)',
                }}
              >
                <div style={{ fontSize: 10.5, color: '#C4B5FD' }}>绝密解密</div>
                <strong
                  style={{
                    fontSize: 17,
                    fontFamily: 'var(--font-mono)',
                    color: '#E2B86B',
                    lineHeight: 1.2,
                  }}
                >
                  {summary.unlockedSecretCount}/{summary.totalSecretCount}
                </strong>
              </div>
              <div
                style={{
                  padding: '7px 10px',
                  borderRadius: 9,
                  background: 'rgba(9, 14, 23, 0.85)',
                  border: '1px solid rgba(186, 210, 238, 0.14)',
                }}
              >
                <div style={{ fontSize: 10.5, color: '#94A3B8' }}>累计斩获</div>
                <strong
                  style={{
                    fontSize: 17,
                    fontFamily: 'var(--font-mono)',
                    color: '#F8FAFC',
                    lineHeight: 1.2,
                  }}
                >
                  {summary.totalEarned}
                </strong>
              </div>
              <div
                style={{
                  padding: '7px 10px',
                  borderRadius: 9,
                  background: 'rgba(9, 14, 23, 0.85)',
                  border: '1px solid rgba(186, 210, 238, 0.14)',
                }}
              >
                <div style={{ fontSize: 10.5, color: '#94A3B8' }}>已兑装备</div>
                <strong
                  style={{
                    fontSize: 17,
                    fontFamily: 'var(--font-mono)',
                    color: '#34D399',
                    lineHeight: 1.2,
                  }}
                >
                  {summary.totalRedeemedCount}
                </strong>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <button
                id="btn-gem-synthesize-core"
                type="button"
                disabled={!summary.canSynthesizeCore}
                className={`btn btn-sm ${
                  summary.canSynthesizeCore ? 'btn-primary' : 'btn-secondary'
                }`}
                onClick={handleSynthesize}
                title="消耗翠绿/靛蓝/琥珀/珊瑚棱晶各 1 枚，精密共鸣合成 1 枚天枢核心冰晶"
              >
                <Sparkles size={13} />
                <span>四晶共鸣 · 合成天枢核心冰晶</span>
              </button>
              <span style={{ fontSize: 11.5, color: '#94A3B8' }}>
                {summary.nextLockedSecret
                  ? `下一绝密解密：已收复 ${summary.nextLockedSecret.currentClears}/${summary.nextLockedSecret.neededClears} 个战区`
                  : '全部 7 枚绝密总攻棱晶已解密'}
              </span>
            </div>
          </div>
        </div>

        {/* Inline Redemption / Synthesis Feedback Banner */}
        {feedback && (
          <div
            id="gem-vault-feedback"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '9px 12px',
              borderRadius: 10,
              background: feedback.ok
                ? 'rgba(52, 211, 153, 0.12)'
                : 'rgba(244, 63, 94, 0.12)',
              border: feedback.ok
                ? '1px solid rgba(52, 211, 153, 0.42)'
                : '1px solid rgba(244, 63, 94, 0.42)',
              color: feedback.ok ? '#A7F3D0' : '#FECDD3',
              fontSize: 12.5,
              fontWeight: 700,
            }}
          >
            <CheckCircle2 size={14} style={{ flexShrink: 0 }} />
            <span>{feedback.message}</span>
          </div>
        )}

        {/* ==================== SECTION A: 5 BASE NON-VOCAB GEMS ==================== */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12.5,
              fontWeight: 800,
              color: '#CBD5E1',
            }}
          >
            <Layers size={13} style={{ color: '#67E8F9' }} />
            <span>常规五维钛金磨砂棱晶（仅限非单词项目掉落）</span>
          </div>

          <div id="gem-specimen-grid">
            {BASE_GEM_ORDER.map((gemId: GemTypeId) => {
              const spec = GEM_SPECS[gemId];
              const count = summary.balances[gemId] || 0;
              const displayName = mpLearning ? spec.mpName : spec.name;
              const sourceName = mpLearning ? spec.mpSourceLabel : spec.sourceLabel;
              const cardStyle: AccentStyle = { '--gem-accent': spec.accentHex };
              return (
                <div
                  key={gemId}
                  id={`gem-specimen-${gemId}`}
                  className="gem-specimen-card"
                  style={cardStyle}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 4,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 9.5,
                        fontFamily: 'var(--font-mono)',
                        fontWeight: 700,
                        color: spec.accentHex,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {spec.enSubtitle}
                    </span>
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontWeight: 900,
                        fontSize: 12,
                        padding: '1px 6px',
                        borderRadius: 6,
                        background: 'rgba(9, 14, 23, 0.85)',
                        color: count > 0 ? spec.accentHex : '#64748B',
                        border: `1px solid ${
                          count > 0 ? `${spec.accentHex}55` : 'rgba(148, 163, 184, 0.22)'
                        }`,
                        flexShrink: 0,
                      }}
                    >
                      ×{count}
                    </span>
                  </div>

                  <img
                    src={spec.image}
                    alt={displayName}
                    width={128}
                    height={128}
                    loading="lazy"
                  />

                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 12.5,
                        fontWeight: 800,
                        color: '#F8FAFC',
                        lineHeight: 1.3,
                      }}
                    >
                      {displayName}
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        color: '#94A3B8',
                        marginTop: 2,
                        lineHeight: 1.3,
                      }}
                    >
                      {sourceName}
                    </div>
                  </div>

                  <button
                    id={`btn-gem-go-${gemId}`}
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ width: '100%', justifyContent: 'center', fontSize: 11.5, minHeight: 32 }}
                    onClick={() => handleGoEarn(spec.sourceRoute)}
                  >
                    <span>去赚此宝石</span>
                    <ArrowRight size={12} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* ==================== SECTION B: 7 HIDDEN / SEALED SECRET UNIT-ASSAULT GEMS ==================== */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              flexWrap: 'wrap',
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 12.5,
                fontWeight: 800,
                color: '#E2B86B',
              }}
            >
              <Lock size={13} style={{ color: '#E2B86B' }} />
              <span>
                绝密档案 · 7 枚总攻隐藏钛金棱晶（已解密 {summary.unlockedSecretCount}/
                {summary.totalSecretCount}）
              </span>
            </div>
            <span
              style={{
                fontSize: 11,
                fontFamily: 'var(--font-mono)',
                color: '#94A3B8',
              }}
            >
              UNIT ASSAULT CLEARANCE · {summary.clearedUnitCount} SECTORS
            </span>
          </div>

          <div
            id="gem-secret-grid"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(146px, 1fr))',
              gap: 10,
              width: '100%',
              boxSizing: 'border-box',
            }}
          >
            {SECRET_GEM_ORDER.map((gemId: GemTypeId) => {
              const spec = GEM_SPECS[gemId];
              const unlocked = unlockedSecretSet.has(gemId);
              const count = summary.balances[gemId] || 0;
              const displayName = mpLearning ? spec.mpName : spec.name;
              const teaserText = mpLearning ? spec.mpUnlockHint : spec.unlockHint;
              const cardStyle: AccentStyle = {
                '--gem-accent': unlocked ? spec.accentHex : '#475569',
              };

              if (!unlocked) {
                return (
                  <div
                    key={gemId}
                    id={`gem-secret-${gemId}`}
                    className="gem-specimen-card gem-card--classified"
                    style={cardStyle}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 4,
                      }}
                    >
                      <span
                        style={{
                          fontSize: 9.5,
                          fontFamily: 'var(--font-mono)',
                          fontWeight: 800,
                          color: '#94A3B8',
                          letterSpacing: '0.04em',
                        }}
                      >
                        {spec.rarityLabel}
                      </span>
                      <span
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontWeight: 800,
                          fontSize: 10.5,
                          padding: '1px 6px',
                          borderRadius: 6,
                          background: 'rgba(15, 23, 42, 0.9)',
                          color: '#94A3B8',
                          border: '1px solid rgba(148, 163, 184, 0.22)',
                        }}
                      >
                        {Math.min(summary.clearedUnitCount, spec.requiredUnitClears)}/
                        {spec.requiredUnitClears}
                      </span>
                    </div>

                    <ClassifiedPrismSilhouette accentHex={spec.accentHex} />

                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 12.5,
                          fontWeight: 800,
                          color: '#CBD5E1',
                          fontFamily: 'var(--font-mono)',
                        }}
                      >
                        ??? · 密档封存
                      </div>
                      <div
                        style={{
                          fontSize: 10.5,
                          color: '#94A3B8',
                          marginTop: 3,
                          lineHeight: 1.35,
                        }}
                      >
                        {teaserText}
                      </div>
                    </div>

                    <button
                      id={`btn-gem-unlock-secret-${gemId}`}
                      type="button"
                      className="btn btn-outline-gold btn-sm"
                      style={{ width: '100%', justifyContent: 'center', fontSize: 11.5, minHeight: 32 }}
                      onClick={() => handleGoEarn('unit_exam')}
                    >
                      <span>出征总攻解密</span>
                      <ArrowRight size={12} />
                    </button>
                  </div>
                );
              }

              return (
                <div
                  key={gemId}
                  id={`gem-secret-${gemId}`}
                  className="gem-specimen-card gem-card--secret-unlocked"
                  style={cardStyle}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 4,
                    }}
                  >
                    <span
                      className="tag"
                      style={{
                        fontSize: 9.5,
                        padding: '1px 5px',
                        color: spec.accentHex,
                        background: 'rgba(255, 255, 255, 0.06)',
                        border: `1px solid ${spec.accentHex}55`,
                      }}
                    >
                      {spec.rarityLabel}
                    </span>
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontWeight: 900,
                        fontSize: 12,
                        padding: '1px 6px',
                        borderRadius: 6,
                        background: 'rgba(9, 14, 23, 0.85)',
                        color: count > 0 ? spec.accentHex : '#94A3B8',
                        border: `1px solid ${spec.accentHex}55`,
                      }}
                    >
                      ×{count}
                    </span>
                  </div>

                  <img
                    src={spec.image}
                    alt={displayName}
                    width={128}
                    height={128}
                    loading="lazy"
                  />

                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 12.5,
                        fontWeight: 800,
                        color: '#F8FAFC',
                        lineHeight: 1.3,
                      }}
                    >
                      {displayName}
                    </div>
                    <div
                      style={{
                        fontSize: 10.5,
                        color: '#94A3B8',
                        marginTop: 2,
                        fontFamily: 'var(--font-mono)',
                      }}
                    >
                      {spec.enSubtitle}
                    </div>
                  </div>

                  <button
                    id={`btn-gem-go-${gemId}`}
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ width: '100%', justifyContent: 'center', fontSize: 11.5, minHeight: 32 }}
                    onClick={() => handleGoEarn('unit_exam')}
                  >
                    <span>再征总攻获取</span>
                    <ArrowRight size={12} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* ==================== SECTION C: 11-ITEM EQUIPMENT EXCHANGE BAY ==================== */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12.5,
              fontWeight: 800,
              color: '#CBD5E1',
            }}
          >
            <Compass size={13} style={{ color: '#E2B86B' }} />
            <span>
              {mpLearning
                ? `高阶星能装备直兑工坊（${GEM_EXCHANGE_CATALOG.length} 项典藏与绝密神话）`
                : `高阶战术装备直兑工坊（${GEM_EXCHANGE_CATALOG.length} 项顶级与绝密神话装备）`}
            </span>
          </div>

          <div id="gem-exchange-grid">
            {GEM_EXCHANGE_CATALOG.map((item) => {
              const alreadyOwned =
                !item.repeatable && summary.redeemedItemIds.includes(item.id);
              const affordable =
                !alreadyOwned && canAffordGemCost(summary.balances, item.cost);
              const itemName = mpLearning ? item.mpName : item.name;
              const itemSub = mpLearning ? item.mpSubtitle : item.subtitle;
              const costEntries = GEM_ORDER.filter(
                (gid) => (item.cost[gid] || 0) > 0
              ).map((gid) => ({
                gid,
                need: item.cost[gid] || 0,
                have: summary.balances[gid] || 0,
                spec: GEM_SPECS[gid],
                isSecretLocked:
                  GEM_SPECS[gid].tier === 'secret' && !unlockedSecretSet.has(gid),
              }));
              const usesSecretGem = costEntries.some((c) => c.spec.tier === 'secret');
              const cardStyle: AccentStyle = { '--gem-accent': item.accentHex };

              return (
                <div
                  key={item.id}
                  className="gem-exchange-card"
                  style={cardStyle}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 6,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <span
                          className="tag"
                          style={{
                            fontSize: 10.5,
                            color: item.accentHex,
                            background: 'rgba(255, 255, 255, 0.05)',
                            border: `1px solid ${item.accentHex}45`,
                          }}
                        >
                          {item.badge}
                        </span>
                        {usesSecretGem && (
                          <span
                            className="tag"
                            style={{
                              fontSize: 10,
                              color: '#E2B86B',
                              background: 'rgba(226, 184, 107, 0.12)',
                              border: '1px solid rgba(226, 184, 107, 0.35)',
                            }}
                          >
                            绝密棱晶专属
                          </span>
                        )}
                      </div>
                      {item.repeatable && (
                        <span
                          style={{
                            fontSize: 10,
                            color: '#64748B',
                            fontFamily: 'var(--font-mono)',
                          }}
                        >
                          REPEATABLE
                        </span>
                      )}
                    </div>

                    <div style={{ fontSize: 14, fontWeight: 800, color: '#F8FAFC' }}>
                      {itemName}
                    </div>
                    <div style={{ fontSize: 12, color: '#94A3B8', lineHeight: 1.4 }}>
                      {itemSub}
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                      {costEntries.map(({ gid, need, have, spec, isSecretLocked }) => {
                        const enough = have >= need;
                        return (
                          <span
                            key={gid}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              padding: '2px 7px',
                              borderRadius: 6,
                              background: 'rgba(9, 14, 23, 0.88)',
                              border: `1px solid ${
                                enough
                                  ? `${spec.accentHex}55`
                                  : isSecretLocked
                                    ? 'rgba(148, 163, 184, 0.32)'
                                    : 'rgba(248, 113, 113, 0.35)'
                              }`,
                              fontSize: 11.5,
                              fontFamily: 'var(--font-mono)',
                              fontWeight: 700,
                            }}
                            title={
                              isSecretLocked
                                ? mpLearning
                                  ? spec.mpUnlockHint
                                  : spec.unlockHint
                                : mpLearning
                                  ? spec.mpName
                                  : spec.name
                            }
                          >
                            {isSecretLocked ? (
                              <Lock size={11} style={{ color: '#94A3B8' }} />
                            ) : (
                              <img
                                src={spec.image}
                                alt={spec.name}
                                width={15}
                                height={15}
                                loading="lazy"
                                style={{
                                  width: 15,
                                  height: 15,
                                  objectFit: 'contain',
                                  borderRadius: 3,
                                  display: 'block',
                                }}
                              />
                            )}
                            <span style={{ color: enough ? '#E2E8F0' : '#FDA4AF' }}>
                              {isSecretLocked ? `??? ${have}/${need}` : `${have}/${need}`}
                            </span>
                          </span>
                        );
                      })}
                    </div>

                    <button
                      id={`btn-gem-redeem-${item.id}`}
                      type="button"
                      disabled={!affordable}
                      className={`btn btn-sm ${
                        alreadyOwned
                          ? 'btn-emerald'
                          : affordable
                            ? 'btn-primary'
                            : 'btn-secondary'
                      }`}
                      style={{ minHeight: 34, padding: '0 12px' }}
                      onClick={() => handleRedeem(item)}
                    >
                      {alreadyOwned ? '已拥有' : affordable ? '立即兑换' : '宝石不足'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Compact Recent Activity Strip */}
        {summary.recentLog.length > 0 && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              flexWrap: 'wrap',
              paddingTop: 8,
              borderTop: '1px solid rgba(186, 210, 238, 0.10)',
            }}
          >
            <span
              style={{
                color: '#64748B',
                fontFamily: 'var(--font-mono)',
                fontSize: 10.5,
                fontWeight: 700,
              }}
            >
              RECENT LOG
            </span>
            {summary.recentLog.slice(0, 3).map((entry, i) => (
              <span
                key={`${entry.at}-${i}`}
                style={{
                  fontSize: 11,
                  color: '#94A3B8',
                  padding: '2px 8px',
                  borderRadius: 6,
                  background: 'rgba(15, 23, 36, 0.85)',
                  border: '1px solid rgba(148, 163, 184, 0.16)',
                }}
              >
                {entry.label}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default GemVaultModal;
