import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Gem,
  Layers,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import {
  GEM_EXCHANGE_CATALOG,
  GEM_MATRIX_IMAGE,
  GEM_ORDER,
  GEM_SPECS,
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
                {mpLearning ? '星辉钛金晶体库' : '精工钛金宝石库'}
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
                CNC TITANIUM · PRISM SPEC
              </span>
            </div>
            <div style={{ fontSize: 12, color: '#94A3B8', marginTop: 4 }}>
              {mpLearning
                ? '单词赚星币星能 · 非单词项目专属掉落钛金磨砂宝石 · 兑换顶级星能装备'
                : '单词赚星币实弹 · 非单词项目专属掉落钛金磨砂宝石 · 兑换顶级战术装备'}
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
                gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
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
                <div style={{ fontSize: 11, color: '#94A3B8' }}>当前持有</div>
                <strong
                  style={{
                    fontSize: 18,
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
                  border: '1px solid rgba(186, 210, 238, 0.14)',
                }}
              >
                <div style={{ fontSize: 11, color: '#94A3B8' }}>累计斩获</div>
                <strong
                  style={{
                    fontSize: 18,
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
                <div style={{ fontSize: 11, color: '#94A3B8' }}>已兑装备</div>
                <strong
                  style={{
                    fontSize: 18,
                    fontFamily: 'var(--font-mono)',
                    color: '#E2B86B',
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
                1 翠绿 + 1 靛蓝 + 1 琥珀 + 1 珊瑚 → +1 天枢核心冰晶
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

        {/* ==================== 5-GEM SPECIMEN GRID ==================== */}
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
            <span>五维钛金磨砂棱晶标本（仅限非单词项目掉落）</span>
          </div>

          <div id="gem-specimen-grid">
            {GEM_ORDER.map((gemId: GemTypeId) => {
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

        {/* ==================== 7-ITEM EQUIPMENT EXCHANGE BAY ==================== */}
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
                ? '高阶星能装备直兑工坊（7 项顶级典藏）'
                : '高阶战术装备直兑工坊（7 项顶级装备）'}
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
              }));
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
                      }}
                    >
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
                      {costEntries.map(({ gid, need, have, spec }) => {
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
                                  : 'rgba(248, 113, 113, 0.35)'
                              }`,
                              fontSize: 11.5,
                              fontFamily: 'var(--font-mono)',
                              fontWeight: 700,
                            }}
                          >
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
                            <span style={{ color: enough ? '#E2E8F0' : '#FDA4AF' }}>
                              {have}/{need}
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
