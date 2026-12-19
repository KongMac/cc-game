import { RANK_LADDER } from './gameCatalog';
import {
  DEFAULT_REGION_PROFILE,
  computeDailyFullPlan,
  type StudentRegionStudyProfile,
} from './regionCurriculumMap';
import type { TacticalEcosystemSave } from './tacticalEcosystem';
import type { PlayerState } from '../types/game';
import { estimateExamScore, getTodayKey } from '../utils/storage';

// ============================================================================
// MINOR-SAFE, PARENT-CONTROLLED MONETIZATION & COMPLIANCE CATALOG
// Strictly adheres to China's Minor Protection & WeChat Mini-Program guidelines:
// - ZERO paywall prompts to minors
// - ZERO pay-to-win stats or learning-skip shortcuts
// - 100% Parent PIN gated & voluntary value-add only
// ============================================================================

export const BILLING_STORAGE_PREFIX = 'delta_lexicon_billing_v1_';

export const CORE_FREE_PLEDGE_STATEMENT =
  '核心全学段学习与战斗永久免费，绝不卖破坏公平的数值，绝不向未成年人弹窗催付';

export const SANDBOX_MODE_NOTICE =
  '沙箱体验模式 · 未接入真实扣款前可免费模拟体验完整流程';

export interface CoreFreePledgeSpec {
  statement: string;
  badge: string;
  freeForeverGuarantees: string[];
  minorProtectionCommitments: string[];
}

export const CORE_FREE_PLEDGE: CoreFreePledgeSpec = {
  statement: CORE_FREE_PLEDGE_STATEMENT,
  badge: '未成年人零诱导保护承诺 · 家长全权管控',
  freeForeverGuarantees: [
    '全学段 K1–K12 年级词库与语法（含全国 31 省市 6 大主流教材版本）永久免费',
    '5 大战术作战模式与全部主战枪械（8 大核心枪族 32 款战术武器）均靠真实学习里程碑免费解锁',
    '全套标准战术道具（手雷/烟雾弹/侦察箭/医疗针/EMP C4）通过三步学习免费补给',
    '每日 6 维全科打卡（词汇/语法/听力/完形/阅读/写作）与本地智能作文评分永久免费',
  ],
  minorProtectionCommitments: [
    '学生界面 0 付费入口、0 弹窗催付、0 抽卡赌博机制，完全隔绝未成年人误消费',
    '所有增值服务仅存在于家长 PIN 密码解锁后的「家长指挥官监控室」内',
    '绝不售卖任何跳过学习的捷径或破坏公平的战斗数值，任何心愿外观仍须孩子完成高难学习目标后领取',
    '严格遵循微信小程序 iOS 虚拟商品合规规范与《未成年人网络保护条例》',
  ],
};

export type ParentPlanId = 'free' | 'sprint_month' | 'semester_pass' | 'wish_voucher';
export type ActiveSubscriptionPlanId = 'free' | 'sprint_month' | 'semester_pass';
export type ParentPlanKind = 'subscription' | 'addon_voucher';

export interface ParentPlanSpec {
  id: ParentPlanId;
  name: string;
  shortName: string;
  priceCny: number;
  priceLabel: string;
  billingCycleLabel: string;
  kind: ParentPlanKind;
  durationDays: number;
  isRecommended: boolean;
  badge?: string;
  tagline: string;
  description: string;
  highlights: string[];
  complianceNote: string;
  bonusWishVouchers: number;
  accentColor: string;
}

export const PARENT_PLANS: ParentPlanSpec[] = [
  {
    id: 'free',
    name: '免费标准版',
    shortName: '标准版',
    priceCny: 0,
    priceLabel: '¥0',
    billingCycleLabel: '永久免费',
    kind: 'subscription',
    durationDays: 0,
    isRecommended: false,
    badge: '默认已启用',
    tagline: '全学段学习与核心战斗 100% 永久免费',
    description:
      '包含 K1–K12 全部教材、全国 31 省市考纲匹配、5 大作战模式、全部 32 款战术枪械学习解锁及每日 6 维全科打卡。',
    highlights: [
      '全学段 K1–K12 教材 + 6 大国内主流版本自由切换',
      '5 大战术模式 + 全部 32 款主战枪械学习解锁',
      '每日 6 维全科打卡 + 真实有效专注时长遥测',
      '基础错题悬赏清零 + 本地 15 分制英文作文评分',
      '支持家长基础心愿空投位（最多同时启用 3 个）',
    ],
    complianceNote: '无需任何费用即可完整使用全部学习与战斗核心功能',
    bonusWishVouchers: 0,
    accentColor: '#2dd48a',
  },
  {
    id: 'sprint_month',
    name: '考前冲刺督学月卡',
    shortName: '督学月卡',
    priceCny: 19.9,
    priceLabel: '¥19.9',
    billingCycleLabel: '/月（30天）',
    kind: 'subscription',
    durationDays: 30,
    isRecommended: false,
    badge: '期中/期末冲刺',
    tagline: '精准抓薄弱 · 家长轻量化督学增效',
    description:
      '面向考前 30 天提分冲刺场景，提供 AI 错题深度诊断周报、跨年级薄弱点自动定位与无限家长奖励空投位。',
    highlights: [
      'AI 错题深度诊断周报（自动归因语法/拼写/完形失分点）',
      '跨年级薄弱点自动诊断（精准追溯初一/小学遗留地基漏洞）',
      '无限家长自定义奖励空投位（自由编排阶段学习心愿）',
      '专属微信 6 维战报高清卡片（家庭群一键同步）',
      '考前冲刺模式智能排程与防假掌握拼写提醒',
    ],
    complianceNote: '仅提供家长督学数据与工具增效，不增加任何游戏数值或免学特权',
    bonusWishVouchers: 0,
    accentColor: '#38bdf8',
  },
  {
    id: 'semester_pass',
    name: '全学期提分季卡',
    shortName: '学期季卡',
    priceCny: 49.9,
    priceLabel: '¥49.9',
    billingCycleLabel: '/学期（150天）',
    kind: 'subscription',
    durationDays: 150,
    isRecommended: true,
    badge: '家长推荐 · 高性价比',
    tagline: '全学期系统提分 + 31 省市真题精讲 + 心愿激励券',
    description:
      '完整覆盖一个学期的日常稳步与考前突击双模式，含月卡全部权益、全国名校真题精讲包与每月 1 张家长心愿外观激励券。',
    highlights: [
      '包含「考前冲刺督学月卡」全部督学与 AI 诊断权益',
      '全国 31 省市近 3 年名校真题精讲包（分学段/分考区解析）',
      '每月解锁 1 张家长心愿典藏外观激励券（如「圣光剑影」家长激励投放资格）',
      '护眼学习周报（专注节律、20 分钟护眼达标率与作息建议）',
      '支持家庭多设备学情档案导出与全学期成长曲线追踪',
    ],
    complianceNote: '典藏外观激励券仅赋予家长投放资格，孩子仍须达成高难学习条件后方可解锁领取',
    bonusWishVouchers: 1,
    accentColor: '#e5a93c',
  },
  {
    id: 'wish_voucher',
    name: '家长心愿外观激励券',
    shortName: '心愿激励券',
    priceCny: 9.9,
    priceLabel: '¥9.9',
    billingCycleLabel: '/次 · 自愿不强制',
    kind: 'addon_voucher',
    durationDays: 0,
    isRecommended: false,
    badge: '按需激励 · 非白送',
    tagline: '把「零花钱奖励」变成看得见的学习大目标空投',
    description:
      '家长主动购买作为孩子完成学习大目标后的特别奖励空投（仅在孩子真正完成设定的高难学习条件后方可领取，激励而非白送！）。',
    highlights: [
      '获得 1 张家长心愿典藏外观激励券，可在家长奖励中心绑定高难学习目标',
      '支持投放「圣光剑影」典藏外观资格、星狼徽章挂件或定制流光涂装',
      '硬性学习防线：未达成设定的背词/通关/正确率指标前绝对无法领取',
      '零战斗属性加成，100% 荣誉仪式感激励，完全不强制购买',
    ],
    complianceNote: '严格遵循“先达标、后激励”原则，绝不向未成年人展示或推销',
    bonusWishVouchers: 1,
    accentColor: '#f59e0b',
  },
];

export interface EyeCareOption {
  minutes: 20 | 30 | 45;
  label: string;
  tag: string;
  desc: string;
}

export const EYE_CARE_OPTIONS: EyeCareOption[] = [
  {
    minutes: 20,
    label: '20 分钟',
    tag: '眼科推荐',
    desc: '遵循 20-20-20 护眼节律，每 20 分钟提醒远眺休息 2 分钟',
  },
  {
    minutes: 30,
    label: '30 分钟',
    tag: '均衡专注',
    desc: '兼顾完整一轮三步学习与战术演练，适合小学高段与初中生',
  },
  {
    minutes: 45,
    label: '45 分钟',
    tag: '课堂模考',
    desc: '对标单节课堂与全真套卷时长，适合考前冲刺整套演练',
  },
];

export type ParentOrderStatus = 'pending' | 'sandbox_activated' | 'paid' | 'cancelled';
export type ParentOrderChannel = 'wechat_miniprogram' | 'web_sandbox' | 'ios_guidance';

export interface ParentOrderRecord {
  orderId: string;
  planId: ParentPlanId;
  planName: string;
  amountCny: number;
  status: ParentOrderStatus;
  channel: ParentOrderChannel;
  isSandbox: boolean;
  createdAt: number;
  activatedAt?: number;
  note: string;
}

export interface ParentSubscriptionState {
  activePlanId: ActiveSubscriptionPlanId;
  expiresAt: number | null;
  wishVouchers: number;
  orders: ParentOrderRecord[];
  eyeCareMinutesLimit: number;
  eyeCareEnabled?: boolean;
  updatedAt?: number;
}

export interface ParentEntitlements {
  effectivePlanId: ActiveSubscriptionPlanId;
  isPremiumActive: boolean;
  hasAiWeeklyReport: boolean;
  hasCrossGradeDiagnosis: boolean;
  hasUnlimitedDrops: boolean;
  hasWeChatReportCard: boolean;
  hasPastExamPack: boolean;
  hasEyeCareWeeklyReport: boolean;
  maxCustomDropSlots: number;
  remainingDays: number;
}

const VALID_ACTIVE_PLAN_IDS: ActiveSubscriptionPlanId[] = [
  'free',
  'sprint_month',
  'semester_pass',
];
const VALID_PLAN_IDS: ParentPlanId[] = ['free', 'sprint_month', 'semester_pass', 'wish_voucher'];
const VALID_ORDER_STATUSES: ParentOrderStatus[] = [
  'pending',
  'sandbox_activated',
  'paid',
  'cancelled',
];
const VALID_CHANNELS: ParentOrderChannel[] = [
  'wechat_miniprogram',
  'web_sandbox',
  'ios_guidance',
];

export const DEFAULT_SUBSCRIPTION_STATE: ParentSubscriptionState = {
  activePlanId: 'free',
  expiresAt: null,
  wishVouchers: 0,
  orders: [],
  eyeCareMinutesLimit: 20,
  eyeCareEnabled: true,
  updatedAt: 0,
};

export function getParentPlanById(planId: ParentPlanId): ParentPlanSpec {
  return PARENT_PLANS.find((p) => p.id === planId) || PARENT_PLANS[0];
}

function normalizeEyeCareMinutes(val: unknown): number {
  const n = Number(val);
  if (n === 20 || n === 30 || n === 45) return n;
  return 20;
}

function sanitizeOrder(raw: unknown): ParentOrderRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Partial<ParentOrderRecord>;
  const planId: ParentPlanId =
    typeof o.planId === 'string' && VALID_PLAN_IDS.includes(o.planId as ParentPlanId)
      ? (o.planId as ParentPlanId)
      : 'sprint_month';
  const plan = getParentPlanById(planId);
  const status: ParentOrderStatus =
    typeof o.status === 'string' && VALID_ORDER_STATUSES.includes(o.status as ParentOrderStatus)
      ? (o.status as ParentOrderStatus)
      : 'sandbox_activated';
  const channel: ParentOrderChannel =
    typeof o.channel === 'string' && VALID_CHANNELS.includes(o.channel as ParentOrderChannel)
      ? (o.channel as ParentOrderChannel)
      : 'web_sandbox';

  return {
    orderId:
      typeof o.orderId === 'string' && o.orderId.trim()
        ? o.orderId.trim()
        : `DL-PAR-${Date.now()}`,
    planId,
    planName: typeof o.planName === 'string' && o.planName.trim() ? o.planName : plan.name,
    amountCny:
      typeof o.amountCny === 'number' && Number.isFinite(o.amountCny) && o.amountCny >= 0
        ? o.amountCny
        : plan.priceCny,
    status,
    channel,
    isSandbox: typeof o.isSandbox === 'boolean' ? o.isSandbox : status === 'sandbox_activated',
    createdAt:
      typeof o.createdAt === 'number' && Number.isFinite(o.createdAt) ? o.createdAt : Date.now(),
    activatedAt:
      typeof o.activatedAt === 'number' && Number.isFinite(o.activatedAt)
        ? o.activatedAt
        : undefined,
    note: typeof o.note === 'string' ? o.note : SANDBOX_MODE_NOTICE,
  };
}

function sanitizeSubscriptionState(raw: unknown): ParentSubscriptionState {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SUBSCRIPTION_STATE, orders: [] };
  }
  const obj = raw as Partial<ParentSubscriptionState>;
  const activePlanId: ActiveSubscriptionPlanId =
    typeof obj.activePlanId === 'string' &&
    VALID_ACTIVE_PLAN_IDS.includes(obj.activePlanId as ActiveSubscriptionPlanId)
      ? (obj.activePlanId as ActiveSubscriptionPlanId)
      : 'free';

  const expiresAt =
    typeof obj.expiresAt === 'number' && Number.isFinite(obj.expiresAt) && obj.expiresAt > 0
      ? obj.expiresAt
      : null;

  const wishVouchers =
    typeof obj.wishVouchers === 'number' && Number.isFinite(obj.wishVouchers)
      ? Math.max(0, Math.floor(obj.wishVouchers))
      : 0;

  const orders = Array.isArray(obj.orders)
    ? obj.orders
        .map(sanitizeOrder)
        .filter((item): item is ParentOrderRecord => item !== null)
        .slice(0, 50)
    : [];

  return {
    activePlanId,
    expiresAt: activePlanId === 'free' ? null : expiresAt,
    wishVouchers,
    orders,
    eyeCareMinutesLimit: normalizeEyeCareMinutes(obj.eyeCareMinutesLimit),
    eyeCareEnabled: typeof obj.eyeCareEnabled === 'boolean' ? obj.eyeCareEnabled : true,
    updatedAt:
      typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : 0,
  };
}

export function getBillingStorageKey(accountId: string): string {
  const safeId = (accountId || 'default').trim() || 'default';
  return `${BILLING_STORAGE_PREFIX}${safeId}`;
}

export function loadSubscriptionState(accountId: string): ParentSubscriptionState {
  try {
    const raw = localStorage.getItem(getBillingStorageKey(accountId));
    if (!raw) {
      return { ...DEFAULT_SUBSCRIPTION_STATE, orders: [] };
    }
    return sanitizeSubscriptionState(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SUBSCRIPTION_STATE, orders: [] };
  }
}

export function saveSubscriptionState(accountId: string, state: ParentSubscriptionState): void {
  try {
    const sanitized = sanitizeSubscriptionState({
      ...state,
      updatedAt: Date.now(),
    });
    localStorage.setItem(getBillingStorageKey(accountId), JSON.stringify(sanitized));
  } catch {
    // Ignore storage quota or SSR/privacy mode errors cleanly
  }
}

export function getEffectivePlanId(
  sub: ParentSubscriptionState,
  now = Date.now()
): ActiveSubscriptionPlanId {
  if (sub.activePlanId === 'free') return 'free';
  if (sub.expiresAt !== null && sub.expiresAt < now) return 'free';
  return sub.activePlanId;
}

export function getParentEntitlements(
  sub: ParentSubscriptionState,
  now = Date.now()
): ParentEntitlements {
  const effectivePlanId = getEffectivePlanId(sub, now);
  const isMonthOrAbove = effectivePlanId === 'sprint_month' || effectivePlanId === 'semester_pass';
  const isSemester = effectivePlanId === 'semester_pass';
  const remainingDays =
    effectivePlanId !== 'free' && sub.expiresAt !== null && sub.expiresAt > now
      ? Math.max(1, Math.ceil((sub.expiresAt - now) / (24 * 3600 * 1000)))
      : 0;

  return {
    effectivePlanId,
    isPremiumActive: isMonthOrAbove,
    hasAiWeeklyReport: isMonthOrAbove,
    hasCrossGradeDiagnosis: isMonthOrAbove,
    hasUnlimitedDrops: isMonthOrAbove,
    hasWeChatReportCard: isMonthOrAbove,
    hasPastExamPack: isSemester,
    hasEyeCareWeeklyReport: isSemester,
    maxCustomDropSlots: isMonthOrAbove ? 999 : 3,
    remainingDays,
  };
}

function generateOrderId(planId: ParentPlanId, now = Date.now()): string {
  const d = new Date(now);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  const code =
    planId === 'semester_pass'
      ? 'SEM'
      : planId === 'sprint_month'
        ? 'MON'
        : planId === 'wish_voucher'
          ? 'WSH'
          : 'FRE';
  return `DL-${code}-${yyyy}${mm}${dd}-${rand}`;
}

export interface CreateParentOrderOptions {
  channel?: ParentOrderChannel;
  isSandbox?: boolean;
  note?: string;
}

/**
 * Creates a transparent parent-initiated order record (never auto-charged).
 * Defaults to sandbox experience mode before production WeChat Pay merchant keys are bound.
 */
export function createParentOrder(
  planId: ParentPlanId,
  options: CreateParentOrderOptions = {}
): ParentOrderRecord {
  const plan = getParentPlanById(planId);
  const now = Date.now();
  const isSandbox = options.isSandbox ?? true;
  const channel: ParentOrderChannel = options.channel ?? 'web_sandbox';

  return {
    orderId: generateOrderId(plan.id, now),
    planId: plan.id,
    planName: plan.name,
    amountCny: plan.priceCny,
    status: 'pending',
    channel,
    isSandbox,
    createdAt: now,
    note:
      options.note ||
      (isSandbox
        ? SANDBOX_MODE_NOTICE
        : '微信小程序家长端专属订单 · 确认后跳转微信官方收银台'),
  };
}

export interface ActivateSandboxOrderResult {
  state: ParentSubscriptionState;
  order: ParentOrderRecord;
  grantedWishVouchers: number;
}

/**
 * 沙箱体验模式 · 未接入真实扣款前可免费模拟体验完整流程
 * Activates a parent order locally for safe full-flow verification without any real payment charge.
 */
export function activateSandboxOrder(
  accountId: string,
  orderOrPlanId: ParentOrderRecord | ParentPlanId
): ActivateSandboxOrderResult {
  const current = loadSubscriptionState(accountId);
  const now = Date.now();

  const baseOrder =
    typeof orderOrPlanId === 'string'
      ? createParentOrder(orderOrPlanId, {
          channel: 'web_sandbox',
          isSandbox: true,
          note: `${SANDBOX_MODE_NOTICE}（演示体验·不产生真实扣费）`,
        })
      : orderOrPlanId;

  const plan = getParentPlanById(baseOrder.planId);
  const activatedOrder: ParentOrderRecord = {
    ...baseOrder,
    status: 'sandbox_activated',
    isSandbox: true,
    activatedAt: now,
    note: baseOrder.note.includes('沙箱')
      ? baseOrder.note
      : `${SANDBOX_MODE_NOTICE}（演示体验·不产生真实扣费）`,
  };

  let nextActivePlanId: ActiveSubscriptionPlanId = current.activePlanId;
  let nextExpiresAt: number | null = current.expiresAt;
  let grantedWishVouchers = 0;

  if (plan.id === 'sprint_month' || plan.id === 'semester_pass') {
    const durationMs = plan.durationDays * 24 * 3600 * 1000;
    const baseStart =
      current.activePlanId === plan.id && current.expiresAt !== null && current.expiresAt > now
        ? current.expiresAt
        : now;

    // Upgrade from sprint_month -> semester_pass retains unexpired days gracefully
    const bonusCarryMs =
      plan.id === 'semester_pass' &&
      current.activePlanId === 'sprint_month' &&
      current.expiresAt !== null &&
      current.expiresAt > now
        ? current.expiresAt - now
        : 0;

    nextActivePlanId = plan.id;
    nextExpiresAt = baseStart + durationMs + bonusCarryMs;
    // In sandbox demo mode, grant at least 1 wish voucher so parents can test the full reward-airdrop flow immediately
    grantedWishVouchers = Math.max(1, plan.bonusWishVouchers);
  } else if (plan.id === 'wish_voucher') {
    grantedWishVouchers = Math.max(1, plan.bonusWishVouchers);
  }

  const dedupedOrders = current.orders.filter((o) => o.orderId !== activatedOrder.orderId);
  const nextState: ParentSubscriptionState = {
    ...current,
    activePlanId: nextActivePlanId,
    expiresAt: nextExpiresAt,
    wishVouchers: current.wishVouchers + grantedWishVouchers,
    orders: [activatedOrder, ...dedupedOrders].slice(0, 50),
    updatedAt: now,
  };

  saveSubscriptionState(accountId, nextState);
  return {
    state: nextState,
    order: activatedOrder,
    grantedWishVouchers,
  };
}

export function updateEyeCareSettings(
  accountId: string,
  patch: { eyeCareMinutesLimit?: number; eyeCareEnabled?: boolean }
): ParentSubscriptionState {
  const current = loadSubscriptionState(accountId);
  const nextState: ParentSubscriptionState = {
    ...current,
    eyeCareMinutesLimit:
      patch.eyeCareMinutesLimit !== undefined
        ? normalizeEyeCareMinutes(patch.eyeCareMinutesLimit)
        : current.eyeCareMinutesLimit,
    eyeCareEnabled:
      patch.eyeCareEnabled !== undefined
        ? patch.eyeCareEnabled
        : (current.eyeCareEnabled ?? true),
    updatedAt: Date.now(),
  };
  saveSubscriptionState(accountId, nextState);
  return nextState;
}

export function consumeWishVoucher(accountId: string): ParentSubscriptionState | null {
  const current = loadSubscriptionState(accountId);
  if (current.wishVouchers <= 0) return null;
  const nextState: ParentSubscriptionState = {
    ...current,
    wishVouchers: current.wishVouchers - 1,
    updatedAt: Date.now(),
  };
  saveSubscriptionState(accountId, nextState);
  return nextState;
}

export interface ParentWeChatReportStats {
  dateKey: string;
  studentCallsign: string;
  rankName: string;
  gradeLabel: string;
  regionLabel: string;
  studyModeLabel: string;
  todayFocusMinutes: number;
  totalFocusMinutes: number;
  projectedScore: number;
  spelledCount: number;
  recognizedCount: number;
  fakeMasteryGap: number;
  dailyCompletedCount: number;
  dailyTotalCount: number;
  studyCyclesCompleted: number;
  pendingBountiesCount: number;
  claimedParentDropsCount: number;
  activeParentDropsCount: number;
  dimScores: {
    listening: number;
    vocab: number;
    grammar: number;
    cloze: number;
    reading: number;
    writing: number;
  };
  summaryLine: string;
}

export function computeParentReportStats(
  state: PlayerState,
  eco: TacticalEcosystemSave,
  regionProfile?: StudentRegionStudyProfile | null,
  gradeLabel?: string
): ParentWeChatReportStats {
  const today = getTodayKey();
  const profile = regionProfile ?? DEFAULT_REGION_PROFILE;
  const est = estimateExamScore(state);
  const dailyPlan = computeDailyFullPlan(state, profile, today);
  const rank = RANK_LADDER[state.rankIndex] || RANK_LADDER[0];

  const todayFocusMinutes = Math.round((state.dailyLogs[today]?.activeSeconds || 0) / 60);
  const totalFocusMinutes = Math.round(
    Object.values(state.dailyLogs).reduce((acc, log) => acc + log.activeSeconds, 0) / 60
  );
  const pendingBountiesCount = state.wrongBounties.filter((b) => !b.defeated).length;
  const fakeMasteryGap = Math.max(0, est.recognizedCount - est.spelledCount);
  const claimedParentDropsCount = eco.parentDrops.filter((d) => Boolean(d.claimedAt)).length;
  const activeParentDropsCount = eco.parentDrops.filter((d) => d.enabled && !d.claimedAt).length;

  const regionParts = [profile.province, profile.cityName, profile.districtName].filter(Boolean);
  const dedupedRegionParts = regionParts.filter((part, idx) => idx === 0 || part !== regionParts[idx - 1]);
  const regionLabel = dedupedRegionParts.join(' · ') || '全国通用考区';
  const studyModeLabel =
    profile.studyMode === 'sprint'
      ? `考前突击（距目标 ${profile.sprintDaysLeft} 天）`
      : '日常稳步节奏';
  const resolvedGradeLabel = (gradeLabel || '').trim() || 'K12 同步英语';

  const summaryLine = `今日真实专注 ${todayFocusMinutes} 分钟 · 6维全科完成 ${dailyPlan.completedCount}/${dailyPlan.totalCount} 项 · 实拼掌握 ${est.spelledCount} 词 · 预估分 ${est.projected}/100`;

  return {
    dateKey: today,
    studentCallsign: state.callsign,
    rankName: `${rank.name} ${state.rankStars}★`,
    gradeLabel: resolvedGradeLabel,
    regionLabel,
    studyModeLabel,
    todayFocusMinutes,
    totalFocusMinutes,
    projectedScore: est.projected,
    spelledCount: est.spelledCount,
    recognizedCount: est.recognizedCount,
    fakeMasteryGap,
    dailyCompletedCount: dailyPlan.completedCount,
    dailyTotalCount: dailyPlan.totalCount,
    studyCyclesCompleted: eco.studyCyclesCompleted,
    pendingBountiesCount,
    claimedParentDropsCount,
    activeParentDropsCount,
    dimScores: { ...est.dims },
    summaryLine,
  };
}

export function buildParentPraiseTip(stats: ParentWeChatReportStats): string {
  if (stats.spelledCount >= 20) {
    return `孩子已实拼掌握 ${stats.spelledCount} 个核心词，今晚可以直接肯定他“把难词拆开真正记牢了，不是蒙过去的”。`;
  }
  if (stats.dailyCompletedCount >= 4) {
    return `今日已完成 ${stats.dailyCompletedCount}/${stats.dailyTotalCount} 项 6 维训练，建议肯定他“自己安排节奏把多模块任务坚持下来了”。`;
  }
  if (stats.studyCyclesCompleted > 0) {
    return `已完成 ${stats.studyCyclesCompleted} 轮三步学习闭环（复习+预习+总结），可以夸一句“先复习再预习的学习习惯很专业”。`;
  }
  if (stats.todayFocusMinutes > 0) {
    return `今日已有效专注 ${stats.todayFocusMinutes} 分钟，起步状态很好，给予一句具体鼓励比催促更有动力。`;
  }
  return '建议今晚和孩子约定 15 分钟微目标，完成第一轮三步学习后顺手给予口头肯定。';
}

/**
 * Generates a warm, parent-friendly, WeChat-ready plain-text Daily 6-Skill Study Report.
 */
export function buildParentWeChatReportText(
  state: PlayerState,
  eco: TacticalEcosystemSave,
  regionProfile?: StudentRegionStudyProfile | null,
  gradeLabel?: string
): string {
  const stats = computeParentReportStats(state, eco, regionProfile, gradeLabel);
  const today = stats.dateKey;
  const profile = regionProfile ?? DEFAULT_REGION_PROFILE;
  const dailyPlan = computeDailyFullPlan(state, profile, today);
  const pendingBounties = state.wrongBounties.filter((b) => !b.defeated);
  const praiseTip = buildParentPraiseTip(stats);

  const skillStatusLines = dailyPlan.items.map((item) => {
    const mark = item.done ? '✅' : '⏳';
    return `  ${mark} ${item.label}：${item.current}/${item.target}（${item.done ? '已达标' : '进行中'}）`;
  });

  const adviceLines: string[] = [];
  if (stats.fakeMasteryGap > 5) {
    adviceLines.push(
      `• 拼写转真掌握：当前有 ${stats.fakeMasteryGap} 个词停留在浅层认读，建议明晚安排 10 分钟词汇实拼校准。`
    );
  }
  if (pendingBounties.length > 0) {
    const topWeak = pendingBounties
      .slice(0, 2)
      .map((b) => `「${b.correctAnswer}」(${b.sector})`)
      .join('、');
    adviceLines.push(
      `• 错题清零建议：尚有 ${pendingBounties.length} 道待清零高危错题（如 ${topWeak}），睡前口头抽查 2 分钟效果最佳。`
    );
  }
  adviceLines.push(`• 亲子正向鼓励建议：${praiseTip}`);

  return [
    `【苍穹行动 · 战术词域】今日 6 维全科学习战报（${stats.dateKey}）`,
    `━━━━━━━━━━━━━━━━━━`,
    `特战学员：${stats.studentCallsign}（${stats.rankName}）`,
    `教材考区：${stats.gradeLabel} ｜ ${stats.regionLabel}`,
    `学习节奏：${stats.studyModeLabel}`,
    ``,
    `📊 核心学习遥测（无操作 45 秒自动暂停，非挂机时长）`,
    `• 今日真实有效专注：${stats.todayFocusMinutes} 分钟（累计 ${stats.totalFocusMinutes} 分钟）`,
    `• 6 维全科打卡进度：${stats.dailyCompletedCount} / ${stats.dailyTotalCount} 项`,
    `• 期末能力预估分：${stats.projectedScore} / 100 分`,
    `• 单词“真掌握”实拼：${stats.spelledCount} 词（认读 ${stats.recognizedCount} 词）`,
    `• 三步学习闭环（复习+预习+总结）：累计完成 ${stats.studyCyclesCompleted} 轮`,
    `• 家长心愿空投：已达标领取 ${stats.claimedParentDropsCount} 项 / 进行中 ${stats.activeParentDropsCount} 项`,
    ``,
    `🎯 今日 6 维全科明细`,
    ...skillStatusLines,
    ``,
    `📈 六维战力评估`,
    `  听力 ${stats.dimScores.listening}% ｜ 词汇 ${stats.dimScores.vocab}% ｜ 语法 ${stats.dimScores.grammar}%`,
    `  完形 ${stats.dimScores.cloze}% ｜ 阅读 ${stats.dimScores.reading}% ｜ 写作 ${stats.dimScores.writing}%`,
    ``,
    `💡 家长督学与正向夸奖建议`,
    ...adviceLines,
    `━━━━━━━━━━━━━━━━━━`,
    `安全护航：全学段学习永久免费 · 家长端一键生成战报`,
  ].join('\n');
}
