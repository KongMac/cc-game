import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Crown,
  Eye,
  Gift,
  Info,
  Lock,
  Receipt,
  RotateCcw,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Ticket,
} from 'lucide-react';
import {
  getEditionMeta,
  getGradeLabel,
  loadCurriculumSettings,
  type CurriculumSettings,
} from '../data/k12Curriculum';
import {
  CORE_FREE_PLEDGE,
  DEFAULT_SUBSCRIPTION_STATE,
  EYE_CARE_OPTIONS,
  PARENT_PLANS,
  SANDBOX_MODE_NOTICE,
  activateSandboxOrder,
  buildParentPraiseTip,
  buildParentWeChatReportText,
  computeParentReportStats,
  createParentOrder,
  getParentEntitlements,
  getParentPlanById,
  loadSubscriptionState,
  saveSubscriptionState,
  updateEyeCareSettings,
  type ParentOrderRecord,
  type ParentPlanId,
  type ParentPlanSpec,
  type ParentSubscriptionState,
} from '../data/monetizationCatalog';
import {
  computeDailyFullPlan,
  loadRegionStudyProfile,
  type StudentRegionStudyProfile,
} from '../data/regionCurriculumMap';
import {
  loadEcosystemSave,
  type TacticalEcosystemSave,
} from '../data/tacticalEcosystem';
import {
  consumeMiniProgramPayCallback,
  detectPlatform,
  getPlatformBadgeLabel,
  isIOSDevice,
  navigateToMiniProgramPay,
  navigateToMiniProgramReport,
  triggerHaptic,
  type DailyShareReportPayload,
  type DailySkillDimensionSummary,
  type ParentCheckoutRequest,
} from '../platform/platformBridge';
import type { PlayerState } from '../types/game';
import { isWeChatMpFreeReviewMode } from '../utils/mpCompliance';
import { SFX } from '../utils/sound';
import { getActiveAccountId, getTodayKey } from '../utils/storage';

export interface ParentMembershipPanelProps {
  /** Strictly rendered inside PIN-unlocked ParentDashboard — never exposed to minor views */
  accountId?: string;
  state: PlayerState;
  eco?: TacticalEcosystemSave;
  curriculum?: CurriculumSettings;
  regionProfile?: StudentRegionStudyProfile;
  gradeLabel?: string;
  onSubscriptionChange?: (next: ParentSubscriptionState) => void;
}

function formatDateTime(ts: number): string {
  try {
    const d = new Date(ts);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
  } catch {
    return '--';
  }
}

function formatDateOnly(ts: number | null): string {
  if (!ts) return '永久有效';
  try {
    const d = new Date(ts);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  } catch {
    return '--';
  }
}

function computeStudyStreakDays(state: PlayerState): number {
  const activeDates = Object.values(state.dailyLogs)
    .filter(
      (log) =>
        log.activeSeconds > 0 ||
        log.raidsCompleted > 0 ||
        log.vocabPracticed > 0 ||
        log.grammarAnswered > 0 ||
        log.writingCompleted > 0
    )
    .map((log) => log.date);
  if (activeDates.length === 0) return 0;

  const dateSet = new Set(activeDates);
  const cursor = new Date();
  const toKey = (d: Date) => {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  if (!dateSet.has(toKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }

  let streak = 0;
  while (dateSet.has(toKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function getOrderChannelLabel(channel: ParentOrderRecord['channel']): string {
  switch (channel) {
    case 'wechat_miniprogram':
      return '微信小程序家长端';
    case 'ios_guidance':
      return 'iOS 合规指引';
    case 'web_sandbox':
    default:
      return 'Web 沙箱体验';
  }
}

function getOrderStatusMeta(order: ParentOrderRecord): { label: string; className: string } {
  if (order.status === 'sandbox_activated') {
    return { label: '沙箱体验已激活', className: 'tag tag-emerald' };
  }
  if (order.status === 'paid') {
    return { label: '已支付生效', className: 'tag tag-emerald' };
  }
  if (order.status === 'pending') {
    return { label: '待家长确认', className: 'tag tag-amber' };
  }
  return { label: '已取消', className: 'tag' };
}

function hydrateInitialSubscription(accountId: string): {
  value: ParentSubscriptionState;
  callbackToast: string | null;
} {
  const cb = consumeMiniProgramPayCallback();
  if (!cb || cb.status !== 'success') {
    return { value: loadSubscriptionState(accountId), callbackToast: null };
  }

  const validIds: ParentPlanId[] = ['free', 'sprint_month', 'semester_pass', 'wish_voucher'];
  const planId: ParentPlanId = validIds.includes(cb.planId as ParentPlanId)
    ? (cb.planId as ParentPlanId)
    : 'semester_pass';
  const plan = getParentPlanById(planId);
  const incomingOrder = createParentOrder(plan.id, {
    channel: 'wechat_miniprogram',
    isSandbox: cb.mode !== 'live',
    note:
      cb.mode === 'live'
        ? `微信小程序支付完成${cb.transactionId ? ` · 流水 ${cb.transactionId}` : ''}`
        : `${SANDBOX_MODE_NOTICE}（微信小程序回调确认）`,
  });
  incomingOrder.orderId = cb.orderId;

  const res = activateSandboxOrder(accountId, incomingOrder);
  if (cb.mode === 'live') {
    const liveOrders = res.state.orders.map((o) =>
      o.orderId === incomingOrder.orderId
        ? { ...o, status: 'paid' as const, isSandbox: false }
        : o
    );
    const liveState: ParentSubscriptionState = {
      ...res.state,
      orders: liveOrders,
    };
    saveSubscriptionState(accountId, liveState);
    return {
      value: liveState,
      callbackToast: `已同步微信小程序订单「${plan.name}」，权益立即生效！`,
    };
  }

  return {
    value: res.state,
    callbackToast: `已同步微信小程序体验订单「${plan.name}」，权益立即生效！`,
  };
}

export function ParentMembershipPanel({
  accountId,
  state,
  eco,
  curriculum,
  regionProfile,
  gradeLabel,
  onSubscriptionChange,
}: ParentMembershipPanelProps) {
  const resolvedAccountId = accountId || getActiveAccountId() || 'default';
  const runtime = useMemo(() => detectPlatform(), []);
  const mpFreeReview = useMemo(() => isWeChatMpFreeReviewMode(), []);
  const isIOS = useMemo(() => isIOSDevice(), []);
  const isIOSMiniProgram = runtime === 'wechat_mp' && isIOS;
  const platformBadge = useMemo(() => getPlatformBadgeLabel(runtime), [runtime]);

  const activeEco = useMemo(
    () => eco ?? loadEcosystemSave(resolvedAccountId),
    [eco, resolvedAccountId]
  );
  const activeCurriculum = useMemo(
    () => curriculum ?? loadCurriculumSettings(resolvedAccountId),
    [curriculum, resolvedAccountId]
  );
  const activeRegionProfile = useMemo(
    () => regionProfile ?? loadRegionStudyProfile(resolvedAccountId),
    [regionProfile, resolvedAccountId]
  );

  const resolvedGradeLabel = useMemo(() => {
    if (gradeLabel && gradeLabel.trim()) return gradeLabel.trim();
    const editionMeta = getEditionMeta(activeCurriculum.edition);
    return `${editionMeta.shortName} · ${getGradeLabel(activeCurriculum.currentGrade, activeCurriculum.currentSemester)}`;
  }, [gradeLabel, activeCurriculum]);

  const [initialHydration] = useState(() => hydrateInitialSubscription(resolvedAccountId));

  const [subEntry, setSubEntry] = useState<{
    accountId: string;
    value: ParentSubscriptionState;
  }>(() => ({
    accountId: resolvedAccountId,
    value: initialHydration.value,
  }));

  const subscription =
    subEntry.accountId === resolvedAccountId
      ? subEntry.value
      : loadSubscriptionState(resolvedAccountId);

  const [pendingPlan, setPendingPlan] = useState<ParentPlanSpec | null>(null);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [showPledgeDetails, setShowPledgeDetails] = useState(false);
  const [showReportPreview, setShowReportPreview] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  const [toast, setToast] = useState<{ kind: 'success' | 'info'; text: string } | null>(() =>
    initialHydration.callbackToast
      ? { kind: 'success', text: initialHydration.callbackToast }
      : null
  );

  const notify = (text: string, kind: 'success' | 'info' = 'success') => {
    setToast({ kind, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3600);
  };

  const commitSubscription = (next: ParentSubscriptionState) => {
    setSubEntry({ accountId: resolvedAccountId, value: next });
    onSubscriptionChange?.(next);
  };

  const entitlements = useMemo(() => getParentEntitlements(subscription), [subscription]);
  const currentPlanSpec = useMemo(
    () => getParentPlanById(entitlements.effectivePlanId),
    [entitlements.effectivePlanId]
  );

  const reportStats = useMemo(
    () => computeParentReportStats(state, activeEco, activeRegionProfile, resolvedGradeLabel),
    [state, activeEco, activeRegionProfile, resolvedGradeLabel]
  );

  const praiseTip = useMemo(() => buildParentPraiseTip(reportStats), [reportStats]);

  const wechatReportText = useMemo(
    () => buildParentWeChatReportText(state, activeEco, activeRegionProfile, resolvedGradeLabel),
    [state, activeEco, activeRegionProfile, resolvedGradeLabel]
  );

  const todayDailyPlan = useMemo(
    () => computeDailyFullPlan(state, activeRegionProfile, getTodayKey()),
    [state, activeRegionProfile]
  );

  const subscriptionTiers = useMemo(
    () => PARENT_PLANS.filter((p) => p.kind === 'subscription'),
    []
  );
  const wishVoucherPlan = useMemo(
    () => PARENT_PLANS.find((p) => p.id === 'wish_voucher') || getParentPlanById('wish_voucher'),
    []
  );

  const handleShareDailyReport = async () => {
    if (shareBusy) return;
    setShareBusy(true);
    SFX.click();
    triggerHaptic('light');

    const todayKey = getTodayKey();
    const todayLog = state.dailyLogs[todayKey];
    const editionMeta = getEditionMeta(activeCurriculum.edition);
    const dimSummaries: DailySkillDimensionSummary[] = todayDailyPlan.items.map((item) => ({
      id: item.id,
      label: item.label,
      score: reportStats.dimScores[item.id],
      completed: item.done,
      detail: `${item.current}/${item.target}`,
    }));

    const payload: DailyShareReportPayload = {
      studentName: state.callsign,
      dateKey: todayKey,
      gradeLabel: resolvedGradeLabel,
      regionLabel: reportStats.regionLabel,
      editionLabel: editionMeta.shortName,
      streakDays: computeStudyStreakDays(state),
      todayMasteredWords: todayLog?.vocabPracticed ?? 0,
      totalMasteredWords: reportStats.spelledCount,
      estimatedScore: reportStats.projectedScore,
      completedDimensionsCount: todayDailyPlan.completedCount,
      dimensions: dimSummaries,
      highlightText: praiseTip,
      formattedText: wechatReportText,
    };

    try {
      const result = await navigateToMiniProgramReport(payload);
      notify(result.message, result.dispatched ? 'success' : 'info');
      if (!result.dispatched) {
        setShowReportPreview(true);
      }
    } finally {
      setShareBusy(false);
    }
  };

  const handleSelectPlanAction = (plan: ParentPlanSpec) => {
    if (plan.id === 'free') return;
    SFX.click();
    triggerHaptic('light');

    if (isIOSMiniProgram) {
      setShowIosGuide(true);
      setPendingPlan(null);
      notify('iOS 微信小程序不支持直接虚拟商品支付，请查看下方合规指引。', 'info');
      return;
    }

    setPendingPlan(plan);
  };

  const handleConfirmParentCheckout = () => {
    if (!pendingPlan) return;
    const plan = pendingPlan;

    if (isIOSMiniProgram) {
      setPendingPlan(null);
      setShowIosGuide(true);
      return;
    }

    const isMp = runtime === 'wechat_mp';
    const order = createParentOrder(plan.id, {
      channel: isMp ? 'wechat_miniprogram' : 'web_sandbox',
      isSandbox: true,
      note: isMp
        ? '微信小程序家长端专属订单（沙箱验证模式 · 不产生真实扣款）'
        : `${SANDBOX_MODE_NOTICE}（演示体验·不产生真实扣费）`,
    });

    const checkoutReq: ParentCheckoutRequest = {
      orderId: order.orderId,
      planId: plan.id,
      planName: plan.name,
      amountYuan: plan.priceCny,
      accountId: resolvedAccountId,
      description: plan.tagline,
      mode: 'sandbox',
      returnTab: 'parent',
    };

    const result = navigateToMiniProgramPay(checkoutReq, () => {
      const activated = activateSandboxOrder(resolvedAccountId, order);
      commitSubscription(activated.state);
      SFX.craft();
      triggerHaptic('medium');
      notify(
        plan.id === 'wish_voucher'
          ? `演示体验开通成功（不产生真实扣费）：已到账 +${activated.grantedWishVouchers} 张家长心愿外观激励券！`
          : `演示体验开通成功（不产生真实扣费）：已体验「${plan.name}」全部家长权益，并附赠 ${activated.grantedWishVouchers} 张心愿外观激励券！`,
        'success'
      );
    });

    if (result.channel === 'wechat_mp_page' || result.channel === 'ios_notice') {
      notify(result.message, 'info');
    } else if (result.channel === 'native_app_bridge') {
      notify(result.message, 'info');
    }

    setPendingPlan(null);
  };

  const handleToggleEyeCare = () => {
    SFX.click();
    triggerHaptic('light');
    const nextEnabled = !(subscription.eyeCareEnabled ?? true);
    const next = updateEyeCareSettings(resolvedAccountId, { eyeCareEnabled: nextEnabled });
    commitSubscription(next);
    notify(
      nextEnabled
        ? `已开启护眼休息提醒（每 ${next.eyeCareMinutesLimit} 分钟柔和提醒）`
        : '已暂停护眼休息提醒，随时可重新开启',
      'info'
    );
  };

  const handleSelectEyeCareMinutes = (minutes: 20 | 30 | 45) => {
    SFX.click();
    triggerHaptic('light');
    const next = updateEyeCareSettings(resolvedAccountId, {
      eyeCareMinutesLimit: minutes,
      eyeCareEnabled: true,
    });
    commitSubscription(next);
    notify(`护眼节律已设定为每 ${minutes} 分钟提醒一次（单局间隙触发，不打断答题）`, 'success');
  };

  const handleResetSandboxDemo = () => {
    SFX.click();
    const next: ParentSubscriptionState = {
      ...DEFAULT_SUBSCRIPTION_STATE,
      eyeCareMinutesLimit: subscription.eyeCareMinutesLimit,
      eyeCareEnabled: subscription.eyeCareEnabled ?? true,
      orders: [],
      updatedAt: Date.now(),
    };
    saveSubscriptionState(resolvedAccountId, next);
    commitSubscription(next);
    setPendingPlan(null);
    notify('已恢复为免费标准版初始状态（孩子学习进度与存档不受任何影响）', 'info');
  };

  const eyeCareEnabled = subscription.eyeCareEnabled ?? true;

  return (
    <section
      id="parent-membership-panel"
      className="panel"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 18,
        borderColor: 'rgba(148, 163, 184, 0.22)',
      }}
    >
      {/* 1. Header + Runtime Badge + Minor-Safe Zero-Inducement Pledge Bar */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          padding: '16px 18px',
          borderRadius: 12,
          background:
            'linear-gradient(135deg, rgba(45, 212, 138, 0.13) 0%, rgba(19, 27, 41, 0.94) 55%, rgba(14, 18, 25, 0.98) 100%)',
          border: '1px solid rgba(45, 212, 138, 0.36)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="tag tag-emerald">
              <ShieldCheck size={12} /> {CORE_FREE_PLEDGE.badge}
            </span>
            <span id="parent-platform-badge" className="tag tag-cyan">
              <Smartphone size={12} /> {platformBadge}
            </span>
            <span className="tag">
              <Lock size={11} /> 仅 PIN 解锁家长可见
            </span>
          </div>

          <span className="tag" style={{ fontFamily: 'var(--font-mono)' }}>
            账户：{resolvedAccountId}
          </span>
        </div>

        <div>
          <h2 style={{ fontSize: 18, color: '#f1f5f9', lineHeight: 1.4 }}>
            {mpFreeReview
              ? '当前微信小程序工具版核心词汇记忆、6 维学习进度与典藏图鉴全部免费开放'
              : CORE_FREE_PLEDGE.statement}
          </h2>
          <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            {mpFreeReview
              ? '情景词汇记忆、6 维学习进度统计、24 张典藏图鉴成就铸造与护眼休息节律全部免费向家长与孩子开放，纯净专注无干扰。'
              : '所有 K1–K12 年级、全国 31 省市教材、5 大战术作战模式、主战枪械与标准战术道具均可零费用靠真实学习解锁；下方增值督学服务与护眼管理 100% 由家长自愿按需开启。'}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {mpFreeReview ? (
              <>
                <span className="tag tag-emerald">核心词汇永久免费</span>
                <span className="tag tag-emerald">6 维学习进度免费</span>
                <span className="tag tag-emerald">典藏图鉴成就免费铸造</span>
                <span className="tag tag-emerald">0 付费入口 · 0 广告</span>
              </>
            ) : (
              <>
                <span className="tag tag-emerald">K1–K12 永久免费</span>
                <span className="tag tag-emerald">0 数值售卖</span>
                <span className="tag tag-emerald">0 未成年人弹窗催付</span>
                <span className="tag tag-emerald">先达标后激励</span>
              </>
            )}
          </div>
          {!mpFreeReview && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setShowPledgeDetails((v) => !v)}
            >
              {showPledgeDetails ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              <span>{showPledgeDetails ? '收起合规细则' : '查看 8 项安全承诺'}</span>
            </button>
          )}
        </div>

        {!mpFreeReview && showPledgeDetails && (
          <div className="grid-2" style={{ gap: 12, marginTop: 4 }}>
            <div className="panel-inset">
              <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--accent-emerald)', marginBottom: 8 }}>
                永久免费核心底座
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
                {CORE_FREE_PLEDGE.freeForeverGuarantees.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="panel-inset">
              <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--accent-cyan)', marginBottom: 8 }}>
                未成年人防诱导与支付红线
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
                {CORE_FREE_PLEDGE.minorProtectionCommitments.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

      {/* 2. iOS WeChat Mini-Program Virtual Payment Compliance Notice (Hidden in Free Review Mode) */}
      {!mpFreeReview && (isIOSMiniProgram || showIosGuide) && (
        <div
          id="ios-mp-compliance-guidance"
          className="panel-inset"
          style={{
            borderColor: 'rgba(229, 169, 60, 0.45)',
            background: 'rgba(229, 169, 60, 0.08)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="tag tag-amber">
              <Info size={12} /> iOS 微信小程序合规提示
            </span>
            <strong style={{ fontSize: 14, color: '#fef3c7' }}>
              根据微信与 iOS 平台虚拟服务规范，当前 iOS 小程序端不提供直接虚拟商品结算
            </strong>
          </div>
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
            孩子在 iOS 微信小程序内仍可 100% 免费使用全部核心情景词汇记忆、6 维进度打卡与典藏图鉴解锁功能。当前系统暂不支持虚拟服务结算。
          </p>
        </div>
      )}

      {!mpFreeReview && !isIOSMiniProgram && isIOS && (
        <div
          className="panel-inset"
          style={{
            borderColor: 'rgba(56, 189, 248, 0.3)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 12.5,
            color: 'var(--text-secondary)',
          }}
        >
          <Info size={15} color="var(--accent-cyan)" style={{ flexShrink: 0 }} />
          <span>
            当前为 iOS 设备 {platformBadge}：若后续在 iOS 微信小程序内打开，系统会自动遵循微信 iOS 虚拟服务合规规范，屏蔽直接扣费并保持免费核心开放。
          </span>
        </div>
      )}

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="panel-inset"
          style={{
            borderColor:
              toast.kind === 'success'
                ? 'rgba(45, 212, 138, 0.5)'
                : 'rgba(56, 189, 248, 0.45)',
            background:
              toast.kind === 'success'
                ? 'rgba(45, 212, 138, 0.1)'
                : 'rgba(56, 189, 248, 0.1)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 13,
            color: '#f8fafc',
          }}
        >
          <CheckCircle2
            size={16}
            color={toast.kind === 'success' ? 'var(--accent-emerald)' : 'var(--accent-cyan)'}
            style={{ flexShrink: 0 }}
          />
          <span>{toast.text}</span>
        </div>
      )}

      {/* 3. One-Tap WeChat Share / Copy "Daily 6-Dimension Study Report" Card */}
      <div
        id="parent-wechat-report-card"
        className="panel-inset"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          borderColor: 'rgba(56, 189, 248, 0.32)',
          background:
            'linear-gradient(155deg, rgba(22, 33, 49, 0.92) 0%, rgba(14, 19, 27, 0.96) 100%)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="tag tag-cyan">
                <Share2 size={12} /> 每日 6 维全科战报卡片
              </span>
              <span className="tag">{resolvedGradeLabel}</span>
              <span className="tag">{reportStats.regionLabel}</span>
            </div>
            <h3 style={{ fontSize: 16.5, color: '#f8fafc' }}>
              一键分享 / 复制「今日 6 维全科战报」到微信家庭群
            </h3>
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
              {reportStats.summaryLine}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              id="btn-share-wechat-report"
              type="button"
              className="btn btn-emerald btn-sm"
              disabled={shareBusy}
              onClick={() => void handleShareDailyReport()}
            >
              {runtime === 'wechat_mp' ? <Share2 size={14} /> : <Copy size={14} />}
              <span>
                {runtime === 'wechat_mp'
                  ? '打开微信战报卡分享'
                  : '一键复制微信 6 维战报'}
              </span>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setShowReportPreview((v) => !v)}
            >
              <span>{showReportPreview ? '收起战报预览' : '预览文本'}</span>
            </button>
          </div>
        </div>

        {/* 6-Skill Status Chips */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(132px, 1fr))',
            gap: 8,
          }}
        >
          {todayDailyPlan.items.map((item) => (
            <div
              key={item.id}
              style={{
                padding: '9px 11px',
                borderRadius: 8,
                background: item.done ? 'rgba(45, 212, 138, 0.1)' : 'rgba(255, 255, 255, 0.03)',
                border: item.done
                  ? '1px solid rgba(45, 212, 138, 0.35)'
                  : '1px solid var(--border-hairline)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 6,
                fontSize: 12.5,
              }}
            >
              <span style={{ color: '#e2e8f0', fontWeight: 600 }}>{item.label}</span>
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 11.5,
                  color: item.done ? 'var(--accent-emerald)' : 'var(--text-muted)',
                }}
              >
                {item.current}/{item.target} · {reportStats.dimScores[item.id]}%
              </span>
            </div>
          ))}
        </div>

        {/* Growth-Mindset Praise Tip */}
        <div
          style={{
            padding: '10px 12px',
            borderRadius: 8,
            background: 'rgba(45, 212, 138, 0.07)',
            borderLeft: '3px solid var(--accent-emerald)',
            fontSize: 12.5,
            color: '#cbd5e1',
            lineHeight: 1.6,
          }}
        >
          <strong style={{ color: 'var(--accent-emerald)' }}>亲子正向夸奖建议：</strong>
          {praiseTip}
        </div>

        {showReportPreview && (
          <pre
            style={{
              margin: 0,
              padding: 12,
              borderRadius: 8,
              background: '#0a0f16',
              border: '1px solid var(--border-hairline)',
              color: '#cbd5e1',
              fontSize: 12,
              lineHeight: 1.6,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              fontFamily: 'var(--font-body)',
              maxHeight: 280,
              overflowY: 'auto',
            }}
          >
            {wechatReportText}
          </pre>
        )}
      </div>

      {/* 4. Free-Review Tool Status Card (MP) OR 3-Tier Transparent Plan Cards (Web) */}
      {mpFreeReview ? (
        <div
          id="mp-free-review-status-card"
          className="panel-inset"
          style={{
            borderColor: 'rgba(45, 212, 138, 0.48)',
            background:
              'linear-gradient(135deg, rgba(16, 84, 58, 0.28) 0%, rgba(15, 23, 36, 0.96) 72%)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="tag tag-emerald">
              <ShieldCheck size={12} /> 微信小程序免费工具版
            </span>
            <strong style={{ fontSize: 15, color: '#ecfdf5' }}>
              当前微信小程序工具版核心词汇记忆、6 维学习进度与典藏图鉴全部免费开放
            </strong>
          </div>
          <p style={{ margin: 0, fontSize: 12.5, color: '#cbd5e1', lineHeight: 1.65 }}>
            本版本为纯净免费英语学习辅助工具，全部核心词汇记忆、6 维学习进度卡、24 张典藏图鉴与护眼健康节律均已直接开放；家长可直接在上方一键生成学习进度卡，或在下方设置护眼休息时长。
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <div>
              <h3 style={{ fontSize: 17, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Crown size={17} color="var(--accent-amber)" />
                家长可选督学方案（透明无隐藏续费）
              </h3>
              <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
                {SANDBOX_MODE_NOTICE}
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span
                id="parent-active-plan-badge"
                className={entitlements.isPremiumActive ? 'tag tag-amber' : 'tag tag-emerald'}
              >
                当前生效：{currentPlanSpec.name}
                {entitlements.isPremiumActive && entitlements.remainingDays > 0
                  ? `（剩余 ${entitlements.remainingDays} 天 · 至 ${formatDateOnly(subscription.expiresAt)}）`
                  : ''}
              </span>
              <span id="parent-wish-voucher-count" className="tag tag-amber">
                <Ticket size={12} /> 心愿激励券余额：{subscription.wishVouchers} 张
              </span>
            </div>
          </div>

          {/* Inline Parent Confirmation / Web Sandbox Checkout Bar */}
          {pendingPlan && (
            <div
              id="parent-sandbox-confirm-box"
              className="panel-inset"
              style={{
                borderColor: 'rgba(229, 169, 60, 0.6)',
                background:
                  'linear-gradient(135deg, rgba(229, 169, 60, 0.14) 0%, rgba(16, 23, 34, 0.96) 100%)',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className="tag tag-amber">
                    <Sparkles size={12} />
                    {runtime === 'wechat_mp'
                      ? '微信小程序家长二次确认'
                      : '演示体验·不产生真实扣费'}
                  </span>
                  <strong style={{ fontSize: 15, color: '#fef3c7' }}>
                    即将{runtime === 'wechat_mp' ? '前往确认' : '沙箱体验开通'}：{pendingPlan.name}（
                    {pendingPlan.priceLabel}
                    {pendingPlan.billingCycleLabel}）
                  </strong>
                </div>
                <span className="tag tag-emerald">实付 ¥0（沙箱体验）</span>
              </div>

              <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                {runtime === 'wechat_mp'
                  ? '点击确认后将跳转微信小程序原生家长确认页（/pages/pay/index）。当前未绑定真实商户号前为沙箱验证模式，绝不产生真实扣费。'
                  : '当前处于 Web 沙箱体验模式（演示体验·不产生真实扣费）。确认后将立即激活该方案全部家长督学权益，并附赠至少 1 张「家长心愿外观激励券」供您完整实测奖励空投流程！'}
              </p>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  id="btn-confirm-sandbox-checkout"
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleConfirmParentCheckout}
                >
                  <Check size={14} />
                  <span>
                    {runtime === 'wechat_mp'
                      ? '确认前往微信家长收银台'
                      : '家长确认沙箱体验开通（演示体验·不产生真实扣费）'}
                  </span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setPendingPlan(null)}
                >
                  暂不需要
                </button>
              </div>
            </div>
          )}

          {/* 3 Transparent Subscription Cards */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: 14,
            }}
          >
            {subscriptionTiers.map((plan) => {
              const isCurrent = entitlements.effectivePlanId === plan.id;
              const isGold = plan.isRecommended;
              return (
                <div
                  key={plan.id}
                  id={`parent-plan-card-${plan.id}`}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 14,
                    padding: '18px 16px',
                    borderRadius: 12,
                    background: isGold
                      ? 'linear-gradient(165deg, rgba(38, 33, 22, 0.94) 0%, rgba(16, 21, 30, 0.98) 70%)'
                      : 'linear-gradient(165deg, rgba(21, 28, 39, 0.92) 0%, rgba(13, 18, 25, 0.96) 100%)',
                    border: isGold
                      ? '1.5px solid rgba(229, 169, 60, 0.62)'
                      : isCurrent
                        ? '1.5px solid rgba(45, 212, 138, 0.5)'
                        : '1px solid var(--border-strong)',
                    boxShadow: isGold
                      ? '0 10px 28px rgba(229, 169, 60, 0.12)'
                      : 'var(--shadow-card)',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
                      <span
                        className="tag"
                        style={{
                          background: `${plan.accentColor}22`,
                          color: plan.accentColor,
                          border: `1px solid ${plan.accentColor}48`,
                        }}
                      >
                        {plan.badge || plan.shortName}
                      </span>
                      {isCurrent && (
                        <span className="tag tag-emerald">
                          <CheckCircle2 size={11} /> 当前生效
                        </span>
                      )}
                    </div>

                    <div>
                      <h4 style={{ fontSize: 17, color: '#f8fafc' }}>{plan.name}</h4>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: 5, marginTop: 6 }}>
                        <span
                          style={{
                            fontFamily: 'var(--font-mono)',
                            fontSize: 28,
                            fontWeight: 700,
                            color: plan.accentColor,
                          }}
                        >
                          {plan.priceLabel}
                        </span>
                        <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                          {plan.billingCycleLabel}
                        </span>
                      </div>
                      <p style={{ margin: '6px 0 0', fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                        {plan.tagline}
                      </p>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 7,
                        paddingTop: 8,
                        borderTop: '1px solid var(--border-hairline)',
                      }}
                    >
                      {plan.highlights.map((feat) => (
                        <div
                          key={feat}
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: 7,
                            fontSize: 12.5,
                            color: '#dbe4ef',
                            lineHeight: 1.5,
                          }}
                        >
                          <Check
                            size={14}
                            color={plan.accentColor}
                            style={{ marginTop: 3, flexShrink: 0 }}
                          />
                          <span>{feat}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                      {plan.complianceNote}
                    </div>

                    {plan.id === 'free' ? (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled
                        style={{ width: '100%', opacity: 0.85 }}
                      >
                        <ShieldCheck size={14} /> 永久免费核心版 · 无需付费
                      </button>
                    ) : (
                      <button
                        id={`btn-select-plan-${plan.id}`}
                        type="button"
                        className={isGold ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
                        style={{ width: '100%' }}
                        onClick={() => handleSelectPlanAction(plan)}
                      >
                        {isIOSMiniProgram ? (
                          <span>查看 iOS 家长合规说明</span>
                        ) : runtime === 'wechat_mp' ? (
                          <span>{isCurrent ? '续期 / 再次体验' : '微信家长确认开通'}</span>
                        ) : (
                          <span>
                            {isCurrent
                              ? '继续沙箱体验（演示·¥0）'
                              : '家长确认沙箱体验开通（演示·¥0）'}
                          </span>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Optional Parent Wish Appearance Voucher Card (Non-Forced, Learning-Gated) */}
          <div
            id="parent-plan-card-wish_voucher"
            className="panel-inset"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 16,
              borderColor: 'rgba(245, 158, 11, 0.38)',
              background:
                'linear-gradient(135deg, rgba(245, 158, 11, 0.09) 0%, rgba(15, 21, 30, 0.96) 65%)',
            }}
          >
            <div style={{ flex: '1 1 320px', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span className="tag tag-amber">
                  <Gift size={12} /> 可选按次心愿激励
                </span>
                <span className="tag tag-emerald">激励而非白送 · 必须达标领取</span>
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontWeight: 700,
                    fontSize: 15,
                    color: '#fbbf24',
                  }}
                >
                  {wishVoucherPlan.priceLabel}
                  <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 400 }}>
                    {wishVoucherPlan.billingCycleLabel}
                  </span>
                </span>
              </div>
              <h4 style={{ fontSize: 16, color: '#f8fafc' }}>{wishVoucherPlan.name}</h4>
              <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                {wishVoucherPlan.description}
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
                <span className="tag">可用于「圣光剑影」典藏外观家长激励投放</span>
                <span className="tag">零数值加成 · 纯荣誉仪式感</span>
                <span className="tag tag-amber">当前可用：{subscription.wishVouchers} 张</span>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 210 }}>
              <button
                id="btn-select-plan-wish_voucher"
                type="button"
                className="btn btn-primary btn-sm"
                style={{ width: '100%' }}
                onClick={() => handleSelectPlanAction(wishVoucherPlan)}
              >
                <Ticket size={14} />
                <span>
                  {isIOSMiniProgram
                    ? '查看 iOS 合规说明'
                    : runtime === 'wechat_mp'
                      ? '微信家长确认购券'
                      : '沙箱体验领取 +1 张（演示·¥0）'}
                </span>
              </button>
              <span style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'center' }}>
                完全不强制 · 孩子端永不展示价格或推销
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 5. Eye-Care Healthy Cadence Controls + Transparent Order History */}
      <div className={mpFreeReview ? '' : 'grid-2'} style={{ gap: 16 }}>
        {/* Eye-Care Cadence */}
        <div
          id="parent-eyecare-panel"
          className="panel-inset"
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Eye size={17} color="var(--accent-emerald)" />
              <h3 style={{ fontSize: 15.5 }}>护眼健康节律设定</h3>
            </div>
            <button
              id="btn-toggle-eye-care"
              type="button"
              aria-pressed={eyeCareEnabled}
              className={eyeCareEnabled ? 'btn btn-emerald btn-sm' : 'btn btn-secondary btn-sm'}
              onClick={handleToggleEyeCare}
            >
              <Clock size={13} />
              <span>{eyeCareEnabled ? '护眼提醒：已开启' : '护眼提醒：已关闭'}</span>
            </button>
          </div>

          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            仅在单局结算或切屏间隙触发柔和远眺护眼提醒，绝不在孩子答题或练习中途强行弹窗打断心流。
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {EYE_CARE_OPTIONS.map((opt) => {
              const selected = subscription.eyeCareMinutesLimit === opt.minutes;
              return (
                <button
                  key={opt.minutes}
                  id={`btn-eyecare-${opt.minutes}`}
                  type="button"
                  onClick={() => handleSelectEyeCareMinutes(opt.minutes)}
                  style={{
                    textAlign: 'left',
                    padding: '10px 12px',
                    borderRadius: 9,
                    border: selected
                      ? '1.5px solid rgba(45, 212, 138, 0.58)'
                      : '1px solid var(--border-hairline)',
                    background: selected
                      ? 'rgba(45, 212, 138, 0.12)'
                      : 'rgba(255, 255, 255, 0.02)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 3,
                    opacity: eyeCareEnabled ? 1 : 0.65,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <strong style={{ fontSize: 13.5, color: selected ? 'var(--accent-emerald)' : '#e2e8f0' }}>
                      每 {opt.label} 护眼休息一次
                    </strong>
                    <span className={selected ? 'tag tag-emerald' : 'tag'}>
                      {selected ? '当前生效' : opt.tag}
                    </span>
                  </div>
                  <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{opt.desc}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Transparent Order History (Hidden in MP Free Review Mode) */}
        {!mpFreeReview && (
          <div
            id="parent-orders-panel"
            className="panel-inset"
            style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Receipt size={17} color="var(--accent-cyan)" />
              <h3 style={{ fontSize: 15.5 }}>透明家长订单与体验记录</h3>
            </div>
            {subscription.orders.length > 0 && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleResetSandboxDemo}
              >
                <RotateCcw size={12} /> 恢复免费版
              </button>
            )}
          </div>

          {subscription.orders.length === 0 ? (
            <div
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                gap: 8,
                padding: '18px 14px',
                borderRadius: 9,
                background: 'rgba(255, 255, 255, 0.02)',
                border: '1px dashed var(--border-strong)',
                color: 'var(--text-secondary)',
                fontSize: 12.5,
                lineHeight: 1.65,
              }}
            >
              <strong style={{ color: '#e2e8f0' }}>暂无增值服务订单记录</strong>
              <span>
                当前账户保持 100% 免费标准版运行。所有订单（含 0 元沙箱体验记录）都会在此公开留痕，透明可查，绝无任何自动扣费或隐藏订阅。
              </span>
            </div>
          ) : (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                maxHeight: 260,
                overflowY: 'auto',
              }}
            >
              {subscription.orders.map((order) => {
                const statusMeta = getOrderStatusMeta(order);
                return (
                  <div
                    key={order.orderId}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 9,
                      background: 'rgba(255, 255, 255, 0.03)',
                      border: '1px solid var(--border-hairline)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 5,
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
                      <strong style={{ fontSize: 13.5, color: '#f8fafc' }}>{order.planName}</strong>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5, color: 'var(--accent-amber)' }}>
                          {order.isSandbox
                            ? `标价 ¥${order.amountCny.toFixed(1)} · 实付 ¥0`
                            : `¥${order.amountCny.toFixed(1)}`}
                        </span>
                        <span className={statusMeta.className}>{statusMeta.label}</span>
                      </div>
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        flexWrap: 'wrap',
                        fontSize: 11.5,
                        color: 'var(--text-muted)',
                        fontFamily: 'var(--font-mono)',
                      }}
                    >
                      <span>{order.orderId}</span>
                      <span>
                        {getOrderChannelLabel(order.channel)} · {formatDateTime(order.activatedAt || order.createdAt)}
                      </span>
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>{order.note}</div>
                  </div>
                );
              })}
            </div>
          )}
          </div>
        )}
      </div>
    </section>
  );
}
