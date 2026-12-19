// ============================================================================
// OVERSEAS NATIVE iOS / ANDROID APP BILLING, CURRENCY & COPPA PARENTAL GATE
// - Strictly compliant with US COPPA, EU GDPR-K, Apple App Store Kids (4+/9+),
//   and Google Play Families Policy
// - Zero third-party ad SDKs · Zero behavioral tracking · Zero pay-to-win
// - Sandbox subscription verification under `apex_global_billing_v1_<accountId>`
// ============================================================================

export const GLOBAL_BILLING_STORAGE_PREFIX = 'apex_global_billing_v1_';

export type GlobalCurrency = 'USD' | 'JPY' | 'KRW' | 'GBP' | 'EUR' | 'SGD' | 'TWD';

export type GlobalPlanId = 'free_starter' | 'scholar_monthly' | 'family_annual';

export type GlobalStoreChannel =
  | 'apple_storekit_sandbox'
  | 'google_play_sandbox'
  | 'stripe_web_sandbox'
  | 'apple_storekit_live'
  | 'google_play_live';

export interface GlobalCurrencyMeta {
  code: GlobalCurrency;
  symbol: string;
  name: string;
  nativeLabel: string;
  zeroDecimal: boolean;
  /** Indicative FX multiplier from USD for transparent localized display */
  approxRateFromUsd: number;
}

export const GLOBAL_CURRENCIES: GlobalCurrencyMeta[] = [
  { code: 'USD', symbol: '$', name: 'US Dollar', nativeLabel: 'USD ($)', zeroDecimal: false, approxRateFromUsd: 1 },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', nativeLabel: 'JPY (¥)', zeroDecimal: true, approxRateFromUsd: 150 },
  { code: 'KRW', symbol: '₩', name: 'Korean Won', nativeLabel: 'KRW (₩)', zeroDecimal: true, approxRateFromUsd: 1380 },
  { code: 'GBP', symbol: '£', name: 'British Pound', nativeLabel: 'GBP (£)', zeroDecimal: false, approxRateFromUsd: 0.79 },
  { code: 'EUR', symbol: '€', name: 'Euro', nativeLabel: 'EUR (€)', zeroDecimal: false, approxRateFromUsd: 0.92 },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', nativeLabel: 'SGD (S$)', zeroDecimal: false, approxRateFromUsd: 1.34 },
  { code: 'TWD', symbol: 'NT$', name: 'New Taiwan Dollar', nativeLabel: 'TWD (NT$)', zeroDecimal: true, approxRateFromUsd: 32 },
];

export interface GlobalPlanSpec {
  id: GlobalPlanId;
  name: string;
  localizedNames: Record<'en-US' | 'ja-JP' | 'ko-KR' | 'zh-TW', string>;
  usdCents: number;
  billingPeriod: 'forever' | 'monthly' | 'annual';
  billingPeriodLabel: string;
  maxLearnerProfiles: number;
  durationDays: number;
  isBestValue: boolean;
  badge?: string;
  tagline: string;
  storeKitProductId: string;
  googlePlayProductId: string;
  stripePriceLookupKey: string;
  highlights: string[];
  complianceNote: string;
  accentHex: string;
}

export const GLOBAL_COMPLIANCE_PLEDGE = {
  headline: '100% Parent-Gated · Zero Ads · Zero Behavioral Tracking · Fair Forever-Free Core',
  badges: [
    'US COPPA Verified Gate',
    'EU GDPR-K Privacy-First',
    'Apple Kids 4+/9+ Compliant',
    'Google Play Families Safe',
  ],
  guarantees: [
    'All core tracks (Cambridge KET/PET/FCE, Common Core Math, US ELA, Mandarin & Spanish) remain playable at $0 forever.',
    'Zero third-party ad SDKs, zero behavioral profiling, and zero loot-box or pay-to-win shortcuts.',
    'Every subscription action, external link, and restore button is strictly locked behind a randomized Adult Parental Gate.',
    'Kid-Safe Sci-Fi Energy Mode replaces realistic weapons with non-violent prism energy casters for Apple Kids & school approval.',
  ],
} as const;

export const GLOBAL_SANDBOX_NOTICE =
  'Sandbox Verification Mode · Simulates Apple StoreKit 2 / Google Play Billing 8+ without charging any real payment method.';

export const GLOBAL_PLANS: GlobalPlanSpec[] = [
  {
    id: 'free_starter',
    name: 'Free Starter',
    localizedNames: {
      'en-US': 'Free Starter',
      'ja-JP': '無料スターター',
      'ko-KR': '무료 스타터',
      'zh-TW': '免費標準版',
    },
    usdCents: 0,
    billingPeriod: 'forever',
    billingPeriodLabel: 'Forever Free',
    maxLearnerProfiles: 1,
    durationDays: 0,
    isBestValue: false,
    badge: 'Always Free Core',
    tagline: 'Full core learning gameplay across both Nova Sci-Fi & Starlight Café worlds.',
    storeKitProductId: 'com.apexnova.academy.free',
    googlePlayProductId: 'free_starter',
    stripePriceLookupKey: 'apex_free_starter',
    highlights: [
      'Full access to Cambridge ESL, Common Core Math, US ELA & Mandarin/Spanish core missions',
      'All 16 Kid-Safe Nova Energy Casters & 5 Orbital Arenas earned via study milestones',
      'Full Starlight Cozy Café, Pet Postcards & Ita-Bag collectibles unlocked by learning',
      '90-point Mastery Gate, calm Trajectory Calibration & zero third-party ads',
    ],
    complianceNote: 'No credit card required · Never paywalls core grades or exam progress.',
    accentHex: '#2dd48a',
  },
  {
    id: 'scholar_monthly',
    name: 'Scholar Monthly',
    localizedNames: {
      'en-US': 'Scholar Monthly',
      'ja-JP': 'スカラー月額プラン',
      'ko-KR': '스칼라 월간 패스',
      'zh-TW': '學霸督學月卡',
    },
    usdCents: 999,
    billingPeriod: 'monthly',
    billingPeriodLabel: '/ month',
    maxLearnerProfiles: 1,
    durationDays: 30,
    isBestValue: false,
    badge: 'Flexible Monthly',
    tagline: 'Deep parent mastery analytics, cross-grade gap diagnostics & unlimited custom goals.',
    storeKitProductId: 'com.apexnova.academy.scholar.monthly',
    googlePlayProductId: 'scholar_monthly_sub',
    stripePriceLookupKey: 'apex_scholar_monthly_usd',
    highlights: [
      'Weekly Parent Mastery Report across all 4 global exam subjects (export & share)',
      'Cross-grade diagnostic remediation for Math, Grammar & Academic Vocabulary gaps',
      'Unlimited parent-created celebration reward milestones (learning-earned, never pay-to-win)',
      'Full offline audio & study-pack sync across iOS, Android, iPad & Chromebook Web',
    ],
    complianceNote: 'Cancel anytime in Apple ID / Google Play Settings · Zero combat power boosts.',
    accentHex: '#38bdf8',
  },
  {
    id: 'family_annual',
    name: 'Family Annual Pass',
    localizedNames: {
      'en-US': 'Family Annual Pass',
      'ja-JP': 'ファミリー年額パス (最大3名)',
      'ko-KR': '패밀리 연간 패스 (최대 3명)',
      'zh-TW': '家庭年度尊享卡 (最多3位孩子)',
    },
    usdCents: 6999,
    billingPeriod: 'annual',
    billingPeriodLabel: '/ year',
    maxLearnerProfiles: 3,
    durationDays: 365,
    isBestValue: true,
    badge: 'Best Value · Save 42% · Up to 3 Kids',
    tagline: 'Complete household pass covering up to 3 learners with full exam prep & parent coaching.',
    storeKitProductId: 'com.apexnova.academy.family.annual',
    googlePlayProductId: 'family_annual_sub',
    stripePriceLookupKey: 'apex_family_annual_usd',
    highlights: [
      'Covers up to 3 child profiles under one parent-controlled family account',
      'Includes every Scholar Monthly feature plus full AMC 8 / KET-FCE / SSAT deep explanations',
      'Monthly parent celebration cosmetic tokens (only unlockable after child meets 90-pt target)',
      'Eye-care screen rhythm reports + bilingual family praise tips for every completed week',
    ],
    complianceNote: 'Billed annually via App Store / Google Play / Stripe Web · Strict Parental Gate required.',
    accentHex: '#e5a93c',
  },
];

export interface ParentalGateChallenge {
  question: string;
  answer: number;
  hint: string;
  localizedPrompt: Record<'en-US' | 'ja-JP' | 'ko-KR' | 'zh-TW', string>;
}

export interface GlobalOrderRecord {
  orderId: string;
  planId: GlobalPlanId;
  planName: string;
  currency: GlobalCurrency;
  displayPrice: string;
  usdCents: number;
  storeChannel: GlobalStoreChannel;
  isSandbox: boolean;
  status: 'sandbox_activated' | 'active' | 'restored' | 'cancelled';
  createdAt: number;
  note: string;
}

export interface GlobalBillingState {
  accountId: string;
  activePlanId: GlobalPlanId;
  currency: GlobalCurrency;
  expiresAt: number | null;
  kidSafeSciFiMode: boolean;
  parentalConsentVerifiedAt: number | null;
  orders: GlobalOrderRecord[];
  updatedAt: number;
}

export interface GlobalEntitlements {
  effectivePlanId: GlobalPlanId;
  isSubscribed: boolean;
  maxLearnerProfiles: number;
  hasWeeklyParentAnalytics: boolean;
  hasCrossGradeDiagnostics: boolean;
  hasUnlimitedParentGoals: boolean;
  hasFullExamPrepBank: boolean;
  remainingDays: number;
}

const VALID_CURRENCIES = new Set<string>(GLOBAL_CURRENCIES.map((c) => c.code));
const VALID_PLAN_IDS = new Set<string>(GLOBAL_PLANS.map((p) => p.id));

export function getGlobalCurrencyMeta(currency: GlobalCurrency): GlobalCurrencyMeta {
  return GLOBAL_CURRENCIES.find((c) => c.code === currency) ?? GLOBAL_CURRENCIES[0];
}

export function getDefaultCurrencyForLocale(locale?: string): GlobalCurrency {
  const norm = (locale || 'en-US').toLowerCase();
  if (norm.startsWith('ja')) return 'JPY';
  if (norm.startsWith('ko')) return 'KRW';
  if (norm === 'zh-tw' || norm === 'zh-hant') return 'TWD';
  if (norm === 'en-gb') return 'GBP';
  if (norm === 'en-sg') return 'SGD';
  if (norm.startsWith('de') || norm.startsWith('fr') || norm.startsWith('es')) return 'EUR';
  return 'USD';
}

export function getGlobalPlanById(planId: GlobalPlanId | string): GlobalPlanSpec {
  return GLOBAL_PLANS.find((p) => p.id === planId) ?? GLOBAL_PLANS[0];
}

/**
 * Formats USD cents into clean, App-Store-aligned localized currency display strings.
 */
export function formatGlobalPrice(usdCents: number, currency: GlobalCurrency): string {
  const meta = getGlobalCurrencyMeta(currency);
  const safeCents = Math.max(0, Math.round(usdCents));
  if (safeCents === 0) {
    return `${meta.symbol}0`;
  }

  const usdAmount = safeCents / 100;
  if (currency === 'USD') {
    return `$${usdAmount.toFixed(2)}`;
  }

  const converted = usdAmount * meta.approxRateFromUsd;

  if (currency === 'JPY') {
    const rounded = Math.max(100, Math.round(converted / 100) * 100);
    return `¥${rounded.toLocaleString('en-US')}`;
  }
  if (currency === 'KRW') {
    const rounded = Math.max(1000, Math.round(converted / 100) * 100);
    return `₩${rounded.toLocaleString('en-US')}`;
  }
  if (currency === 'TWD') {
    const rounded = Math.max(30, Math.round(converted / 10) * 10);
    return `NT$${rounded.toLocaleString('en-US')}`;
  }

  // Psychological .99 store price tiers for GBP / EUR / SGD
  const whole = Math.max(1, Math.floor(converted));
  const storePrice = whole + 0.99;
  return `${meta.symbol}${storePrice.toFixed(2)}`;
}

// ============================================================================
// APPLE KIDS / US COPPA RANDOMIZED ADULT PARENTAL GATE
// ============================================================================

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Generates a randomized adult-level arithmetic challenge compliant with
 * Apple App Store Kids Category & US COPPA parental gate requirements.
 */
export function createParentalGateChallenge(): ParentalGateChallenge {
  const variant = randomInt(0, 2);

  if (variant === 0) {
    const a = randomInt(6, 12);
    const b = randomInt(4, 9);
    const c = randomInt(11, 29);
    const answer = a * b + c;
    const expr = `${a} × ${b} + ${c}`;
    return {
      question: `What is ${expr}?`,
      answer,
      hint: 'Multiply first, then add.',
      localizedPrompt: {
        'en-US': `Parent Verification: What is ${expr}?`,
        'ja-JP': `保護者確認：${expr} の答えはいくつですか？`,
        'ko-KR': `보호자 확인: ${expr}의 정답을 입력해 주세요.`,
        'zh-TW': `家長驗證：請問 ${expr} 等於多少？`,
      },
    };
  }

  if (variant === 1) {
    const a = randomInt(7, 13);
    const b = randomInt(5, 9);
    const c = randomInt(10, 24);
    const answer = a * b - c;
    const expr = `${a} × ${b} − ${c}`;
    return {
      question: `What is ${expr}?`,
      answer,
      hint: 'Multiply first, then subtract.',
      localizedPrompt: {
        'en-US': `Parent Verification: What is ${expr}?`,
        'ja-JP': `保護者確認：${expr} の答えはいくつですか？`,
        'ko-KR': `보호자 확인: ${expr}의 정답을 입력해 주세요.`,
        'zh-TW': `家長驗證：請問 ${expr} 等於多少？`,
      },
    };
  }

  const a = randomInt(13, 19);
  const b = randomInt(3, 6);
  const c = randomInt(8, 19);
  const answer = a * b + c;
  const expr = `${a} × ${b} + ${c}`;
  return {
    question: `What is ${expr}?`,
    answer,
    hint: 'Compute the product first, then add the final number.',
    localizedPrompt: {
      'en-US': `Parent Verification: What is ${expr}?`,
      'ja-JP': `保護者確認：${expr} の答えはいくつですか？`,
      'ko-KR': `보호자 확인: ${expr}의 정답을 입력해 주세요.`,
      'zh-TW': `家長驗證：請問 ${expr} 等於多少？`,
    },
  };
}

export function verifyParentalGateAnswer(
  challenge: Pick<ParentalGateChallenge, 'answer'>,
  userInput: string | number
): boolean {
  const parsed = typeof userInput === 'number' ? userInput : Number(String(userInput).trim());
  return Number.isFinite(parsed) && Math.round(parsed) === challenge.answer;
}

// ============================================================================
// PER-ACCOUNT SANDBOX BILLING PERSISTENCE (`apex_global_billing_v1_<accountId>`)
// ============================================================================

export function getGlobalBillingStorageKey(accountId: string): string {
  const safeId = (accountId || 'default').trim() || 'default';
  return `${GLOBAL_BILLING_STORAGE_PREFIX}${safeId}`;
}

export function createInitialGlobalBillingState(accountId = 'default'): GlobalBillingState {
  const safeId = (accountId || 'default').trim() || 'default';
  return {
    accountId: safeId,
    activePlanId: 'free_starter',
    currency: 'USD',
    expiresAt: null,
    kidSafeSciFiMode: true,
    parentalConsentVerifiedAt: null,
    orders: [],
    updatedAt: 0,
  };
}

function sanitizeGlobalOrder(raw: unknown): GlobalOrderRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Partial<GlobalOrderRecord>;
  const planId: GlobalPlanId =
    typeof o.planId === 'string' && VALID_PLAN_IDS.has(o.planId)
      ? (o.planId as GlobalPlanId)
      : 'scholar_monthly';
  const plan = getGlobalPlanById(planId);
  const currency: GlobalCurrency =
    typeof o.currency === 'string' && VALID_CURRENCIES.has(o.currency)
      ? (o.currency as GlobalCurrency)
      : 'USD';

  return {
    orderId:
      typeof o.orderId === 'string' && o.orderId.trim()
        ? o.orderId.trim()
        : `APX-GLB-${Date.now()}`,
    planId,
    planName: typeof o.planName === 'string' && o.planName.trim() ? o.planName : plan.name,
    currency,
    displayPrice:
      typeof o.displayPrice === 'string' && o.displayPrice.trim()
        ? o.displayPrice
        : formatGlobalPrice(plan.usdCents, currency),
    usdCents:
      typeof o.usdCents === 'number' && Number.isFinite(o.usdCents) && o.usdCents >= 0
        ? Math.round(o.usdCents)
        : plan.usdCents,
    storeChannel:
      o.storeChannel === 'apple_storekit_sandbox' ||
      o.storeChannel === 'google_play_sandbox' ||
      o.storeChannel === 'stripe_web_sandbox' ||
      o.storeChannel === 'apple_storekit_live' ||
      o.storeChannel === 'google_play_live'
        ? o.storeChannel
        : 'stripe_web_sandbox',
    isSandbox: typeof o.isSandbox === 'boolean' ? o.isSandbox : true,
    status:
      o.status === 'sandbox_activated' ||
      o.status === 'active' ||
      o.status === 'restored' ||
      o.status === 'cancelled'
        ? o.status
        : 'sandbox_activated',
    createdAt:
      typeof o.createdAt === 'number' && Number.isFinite(o.createdAt) ? o.createdAt : Date.now(),
    note: typeof o.note === 'string' ? o.note : GLOBAL_SANDBOX_NOTICE,
  };
}

function sanitizeGlobalBillingState(accountId: string, raw: unknown): GlobalBillingState {
  const base = createInitialGlobalBillingState(accountId);
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<GlobalBillingState>;

  const activePlanId: GlobalPlanId =
    typeof obj.activePlanId === 'string' && VALID_PLAN_IDS.has(obj.activePlanId)
      ? (obj.activePlanId as GlobalPlanId)
      : 'free_starter';

  const currency: GlobalCurrency =
    typeof obj.currency === 'string' && VALID_CURRENCIES.has(obj.currency)
      ? (obj.currency as GlobalCurrency)
      : 'USD';

  const expiresAt =
    activePlanId === 'free_starter'
      ? null
      : typeof obj.expiresAt === 'number' && Number.isFinite(obj.expiresAt) && obj.expiresAt > 0
        ? obj.expiresAt
        : null;

  const orders = Array.isArray(obj.orders)
    ? obj.orders
        .map(sanitizeGlobalOrder)
        .filter((item): item is GlobalOrderRecord => item !== null)
        .slice(0, 40)
    : [];

  return {
    accountId: base.accountId,
    activePlanId,
    currency,
    expiresAt,
    kidSafeSciFiMode: typeof obj.kidSafeSciFiMode === 'boolean' ? obj.kidSafeSciFiMode : true,
    parentalConsentVerifiedAt:
      typeof obj.parentalConsentVerifiedAt === 'number' &&
      Number.isFinite(obj.parentalConsentVerifiedAt)
        ? obj.parentalConsentVerifiedAt
        : null,
    orders,
    updatedAt:
      typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : 0,
  };
}

export function loadGlobalBillingState(accountId: string): GlobalBillingState {
  try {
    const raw = localStorage.getItem(getGlobalBillingStorageKey(accountId));
    if (!raw) return createInitialGlobalBillingState(accountId);
    return sanitizeGlobalBillingState(accountId, JSON.parse(raw));
  } catch {
    return createInitialGlobalBillingState(accountId);
  }
}

export function saveGlobalBillingState(accountId: string, state: GlobalBillingState): void {
  try {
    const sanitized = sanitizeGlobalBillingState(accountId, {
      ...state,
      updatedAt: Date.now(),
    });
    localStorage.setItem(getGlobalBillingStorageKey(accountId), JSON.stringify(sanitized));
  } catch {
    // Ignore storage quota / private-browsing errors cleanly
  }
}

export function updateGlobalBillingPrefs(
  accountId: string,
  patch: {
    currency?: GlobalCurrency;
    kidSafeSciFiMode?: boolean;
    parentalConsentVerifiedAt?: number | null;
  }
): GlobalBillingState {
  const current = loadGlobalBillingState(accountId);
  const next: GlobalBillingState = {
    ...current,
    currency:
      patch.currency && VALID_CURRENCIES.has(patch.currency) ? patch.currency : current.currency,
    kidSafeSciFiMode:
      patch.kidSafeSciFiMode !== undefined ? patch.kidSafeSciFiMode : current.kidSafeSciFiMode,
    parentalConsentVerifiedAt:
      patch.parentalConsentVerifiedAt !== undefined
        ? patch.parentalConsentVerifiedAt
        : current.parentalConsentVerifiedAt,
    updatedAt: Date.now(),
  };
  saveGlobalBillingState(accountId, next);
  return next;
}

function generateGlobalOrderId(planId: GlobalPlanId, now = Date.now()): string {
  const d = new Date(now);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  const tag = planId === 'family_annual' ? 'FAM' : planId === 'scholar_monthly' ? 'SCH' : 'FRE';
  return `APX-${tag}-${yyyy}${mm}${dd}-${rand}`;
}

export interface ActivateGlobalSandboxOptions {
  currency?: GlobalCurrency;
  storeChannel?: GlobalStoreChannel;
  note?: string;
}

/**
 * Activates a global subscription plan locally in Sandbox Verification Mode
 * (zero real charge) for full end-to-end App Store / Play / Web parent flow testing.
 */
export function activateGlobalSandboxPlan(
  accountId: string,
  planId: GlobalPlanId,
  options: ActivateGlobalSandboxOptions = {}
): { state: GlobalBillingState; order: GlobalOrderRecord } {
  const current = loadGlobalBillingState(accountId);
  const now = Date.now();
  const plan = getGlobalPlanById(planId);
  const currency =
    options.currency && VALID_CURRENCIES.has(options.currency) ? options.currency : current.currency;
  const storeChannel: GlobalStoreChannel = options.storeChannel ?? 'stripe_web_sandbox';
  const displayPrice = formatGlobalPrice(plan.usdCents, currency);

  const order: GlobalOrderRecord = {
    orderId: generateGlobalOrderId(plan.id, now),
    planId: plan.id,
    planName: plan.name,
    currency,
    displayPrice,
    usdCents: plan.usdCents,
    storeChannel,
    isSandbox: true,
    status: 'sandbox_activated',
    createdAt: now,
    note: options.note || GLOBAL_SANDBOX_NOTICE,
  };

  let expiresAt: number | null = null;
  if (plan.id !== 'free_starter' && plan.durationDays > 0) {
    const durationMs = plan.durationDays * 24 * 3600 * 1000;
    const baseStart =
      current.activePlanId === plan.id && current.expiresAt !== null && current.expiresAt > now
        ? current.expiresAt
        : now;
    const carryMs =
      plan.id === 'family_annual' &&
      current.activePlanId === 'scholar_monthly' &&
      current.expiresAt !== null &&
      current.expiresAt > now
        ? current.expiresAt - now
        : 0;
    expiresAt = baseStart + durationMs + carryMs;
  }

  const next: GlobalBillingState = {
    ...current,
    activePlanId: plan.id,
    currency,
    expiresAt,
    parentalConsentVerifiedAt: current.parentalConsentVerifiedAt ?? now,
    orders: [order, ...current.orders].slice(0, 40),
    updatedAt: now,
  };

  saveGlobalBillingState(accountId, next);
  return { state: next, order };
}

export function restoreGlobalSandboxPurchases(accountId: string): {
  state: GlobalBillingState;
  restored: boolean;
  message: string;
} {
  const current = loadGlobalBillingState(accountId);
  const lastPaid = current.orders.find(
    (o) => o.planId !== 'free_starter' && o.status !== 'cancelled'
  );
  if (!lastPaid) {
    return {
      state: current,
      restored: false,
      message: 'No previous subscription found on this device. Free Starter remains active.',
    };
  }

  const plan = getGlobalPlanById(lastPaid.planId);
  const now = Date.now();
  const expiresAt =
    current.expiresAt && current.expiresAt > now
      ? current.expiresAt
      : now + plan.durationDays * 24 * 3600 * 1000;

  const next: GlobalBillingState = {
    ...current,
    activePlanId: plan.id,
    expiresAt,
    updatedAt: now,
  };
  saveGlobalBillingState(accountId, next);
  return {
    state: next,
    restored: true,
    message: `Restored "${plan.name}" sandbox entitlement cleanly.`,
  };
}

export function resetGlobalBillingToFree(accountId: string): GlobalBillingState {
  const current = loadGlobalBillingState(accountId);
  const next: GlobalBillingState = {
    ...current,
    activePlanId: 'free_starter',
    expiresAt: null,
    orders: [],
    updatedAt: Date.now(),
  };
  saveGlobalBillingState(accountId, next);
  return next;
}

export function getGlobalEntitlements(
  state: GlobalBillingState,
  now = Date.now()
): GlobalEntitlements {
  const expired =
    state.activePlanId !== 'free_starter' && state.expiresAt !== null && state.expiresAt < now;
  const effectivePlanId: GlobalPlanId = expired ? 'free_starter' : state.activePlanId;
  const plan = getGlobalPlanById(effectivePlanId);
  const isSubscribed = effectivePlanId !== 'free_starter';
  const remainingDays =
    isSubscribed && state.expiresAt !== null && state.expiresAt > now
      ? Math.max(1, Math.ceil((state.expiresAt - now) / (24 * 3600 * 1000)))
      : 0;

  return {
    effectivePlanId,
    isSubscribed,
    maxLearnerProfiles: plan.maxLearnerProfiles,
    hasWeeklyParentAnalytics: isSubscribed,
    hasCrossGradeDiagnostics: isSubscribed,
    hasUnlimitedParentGoals: isSubscribed,
    hasFullExamPrepBank: effectivePlanId === 'family_annual',
    remainingDays,
  };
}
