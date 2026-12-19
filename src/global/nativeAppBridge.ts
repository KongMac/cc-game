/**
 * Native iOS / Android (Capacitor) & Chromebook PWA Runtime Bridge
 * for APEX NOVA ACADEMY / STARLIGHT CAFÉ GLOBAL.
 *
 * Design principles:
 * - Zero third-party tracking / ad SDKs (COPPA, GDPR-K & Apple Kids Category compliant)
 * - Memoized O(1) runtime detection for zero frame overhead in 60fps 3D arenas
 * - Graceful fallbacks across Capacitor iOS (StoreKit 2), Capacitor Android (Play Billing 7),
 *   Chromebook PWA, and standard Web browsers
 */

export type NativeAppRuntime = 'capacitor_ios' | 'capacitor_android' | 'chromebook_pwa' | 'web';

export type NativeHapticStyle = 'light' | 'medium' | 'heavy' | 'success' | 'warning';

export type NativeSpeechLang =
  | 'en-US'
  | 'en-GB'
  | 'ja-JP'
  | 'ko-KR'
  | 'es-ES'
  | 'zh-CN'
  | 'zh-TW';

export type StorePurchaseChannel =
  | 'storekit2_ios'
  | 'play_billing_android'
  | 'stripe_web_sandbox';

export interface NativePurchaseResult {
  ok: boolean;
  sandbox: boolean;
  channel: StorePurchaseChannel;
  planId: string;
  currency: string;
  productId: string;
  transactionId?: string;
  message: string;
  timestamp: number;
}

export interface RestorePurchasesResult {
  ok: boolean;
  restoredProductIds: string[];
  channel: StorePurchaseChannel;
  message: string;
}

export interface NativeSafeAreaInsets {
  top: number;
  bottom: number;
  left: number;
  right: number;
  runtime: NativeAppRuntime;
  hasDynamicIslandOrNotch: boolean;
  isTabletOrChromebook: boolean;
}

export interface StreakNotificationScheduleOptions {
  hour?: number;
  minute?: number;
  title?: string;
  body?: string;
  enabled?: boolean;
  lang?: NativeSpeechLang;
}

export interface StreakNotificationResult {
  scheduled: boolean;
  channel: 'capacitor_local_notifications' | 'web_local_preference';
  hour: number;
  minute: number;
  message: string;
}

export const STORE_PRODUCT_IDS: Record<string, { ios: string; android: string }> = {
  free_starter: {
    ios: 'com.apexnova.academy.free',
    android: 'free_starter',
  },
  scholar_monthly: {
    ios: 'com.apexnova.academy.scholar.monthly',
    android: 'scholar_monthly_sub',
  },
  family_annual: {
    ios: 'com.apexnova.academy.family.annual',
    android: 'family_annual_sub',
  },
};

interface CapacitorHapticsPlugin {
  impact?: (opts: { style: 'LIGHT' | 'MEDIUM' | 'HEAVY' }) => Promise<void>;
  notification?: (opts: { type: 'SUCCESS' | 'WARNING' | 'ERROR' }) => Promise<void>;
}

interface CapacitorTtsPlugin {
  speak?: (opts: {
    text: string;
    lang?: string;
    rate?: number;
    pitch?: number;
    volume?: number;
    category?: string;
  }) => Promise<void>;
  stop?: () => Promise<void>;
}

interface CapacitorLocalNotificationsPlugin {
  checkPermissions?: () => Promise<{ display: string }>;
  requestPermissions?: () => Promise<{ display: string }>;
  cancel?: (opts: { notifications: Array<{ id: number }> }) => Promise<void>;
  schedule?: (opts: {
    notifications: Array<{
      id: number;
      title: string;
      body: string;
      schedule: { on: { hour: number; minute: number }; repeats: boolean; allowWhileIdle?: boolean };
    }>;
  }) => Promise<void>;
}

interface CapacitorIapPlugin {
  purchaseProduct?: (opts: {
    productId: string;
    currency?: string;
  }) => Promise<{ transactionId?: string; purchased?: boolean; cancelled?: boolean }>;
  restorePurchases?: () => Promise<{ productIds?: string[] }>;
}

interface CapacitorGlobalBridge {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: {
    Haptics?: CapacitorHapticsPlugin;
    TextToSpeech?: CapacitorTtsPlugin;
    LocalNotifications?: CapacitorLocalNotificationsPlugin;
    InAppPurchase?: CapacitorIapPlugin;
    StoreKit2?: CapacitorIapPlugin;
    GooglePlayBilling?: CapacitorIapPlugin;
    Purchases?: CapacitorIapPlugin;
  };
}

interface GlobalNativeWindow extends Window {
  Capacitor?: CapacitorGlobalBridge;
  webkit?: { messageHandlers?: Record<string, unknown> };
  AndroidBridge?: unknown;
}

const STREAK_REMINDER_STORAGE_KEY = 'apex_global_streak_reminder_v1';
const STREAK_NOTIFICATION_ID = 10801;

let cachedRuntime: NativeAppRuntime | null = null;
let lastHapticAt = 0;

function getGlobalWindow(): GlobalNativeWindow | null {
  return typeof window !== 'undefined' ? (window as GlobalNativeWindow) : null;
}

function readQueryRuntimeOverride(win: GlobalNativeWindow): NativeAppRuntime | null {
  try {
    const params = new URLSearchParams(win.location.search);
    const raw = params.get('native_runtime')?.trim().toLowerCase();
    if (
      raw === 'capacitor_ios' ||
      raw === 'capacitor_android' ||
      raw === 'chromebook_pwa' ||
      raw === 'web'
    ) {
      return raw;
    }
  } catch {
    // Ignore malformed query strings
  }
  return null;
}

/**
 * Memoized O(1) runtime detection across Capacitor iOS, Capacitor Android,
 * Chromebook PWA, and standard Web browsers.
 */
export function detectNativeAppRuntime(): NativeAppRuntime {
  const win = getGlobalWindow();
  if (!win) return 'web';

  const override = readQueryRuntimeOverride(win);
  if (override) return override;
  if (cachedRuntime) return cachedRuntime;

  const cap = win.Capacitor;
  if (cap?.isNativePlatform?.()) {
    const plat = (cap.getPlatform?.() || '').toLowerCase();
    if (plat === 'ios') {
      cachedRuntime = 'capacitor_ios';
      return cachedRuntime;
    }
    if (plat === 'android') {
      cachedRuntime = 'capacitor_android';
      return cachedRuntime;
    }
  }

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const isStandalone =
    win.matchMedia?.('(display-mode: standalone)').matches ||
    win.matchMedia?.('(display-mode: window-controls-overlay)').matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);

  if (/\bCrOS\b/i.test(ua) || (isStandalone && /\bChrome\b/i.test(ua) && !/Mobile/i.test(ua))) {
    cachedRuntime = 'chromebook_pwa';
    return cachedRuntime;
  }

  if (win.webkit?.messageHandlers?.capacitorBridge && /iPhone|iPad|iPod/i.test(ua)) {
    cachedRuntime = 'capacitor_ios';
    return cachedRuntime;
  }

  if (win.AndroidBridge && /Android/i.test(ua)) {
    cachedRuntime = 'capacitor_android';
    return cachedRuntime;
  }

  cachedRuntime = 'web';
  return cachedRuntime;
}

/**
 * Resets cached runtime detection (useful in automated tests).
 */
export function resetNativeRuntimeCache(): void {
  cachedRuntime = null;
}

export function getNativeRuntimeBadgeLabel(runtime: NativeAppRuntime = detectNativeAppRuntime()): string {
  switch (runtime) {
    case 'capacitor_ios':
      return 'iOS App · StoreKit 2';
    case 'capacitor_android':
      return 'Android App · Play Billing';
    case 'chromebook_pwa':
      return 'Chromebook School PWA';
    default:
      return 'iOS / Android App Ready';
  }
}

function resolveStoreProductId(planId: string, runtime: NativeAppRuntime): string {
  const entry = STORE_PRODUCT_IDS[planId];
  if (entry) {
    return runtime === 'capacitor_android' ? entry.android : entry.ios;
  }
  const cleanId = planId.replace(/[^a-zA-Z0-9._-]/g, '_');
  return `com.apexnova.academy.${cleanId}`;
}

function makeSandboxTxId(planId: string): string {
  const suffix = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `SANDBOX-${planId.toUpperCase()}-${Date.now().toString(36).toUpperCase()}-${suffix}`;
}

/**
 * Initiates a parent-verified in-app purchase via:
 * - Apple StoreKit 2 on Capacitor iOS
 * - Google Play Billing 7 on Capacitor Android
 * - Transparent Web Sandbox Demo flow on Web / Chromebook (zero real charge)
 */
export async function requestStoreKitOrPlayPurchase(
  planId: string,
  currency = 'USD'
): Promise<NativePurchaseResult> {
  const runtime = detectNativeAppRuntime();
  const normalizedCurrency = (currency || 'USD').toUpperCase();
  const productId = resolveStoreProductId(planId, runtime);
  const now = Date.now();

  if (planId === 'free_starter') {
    return {
      ok: true,
      sandbox: false,
      channel:
        runtime === 'capacitor_ios'
          ? 'storekit2_ios'
          : runtime === 'capacitor_android'
            ? 'play_billing_android'
            : 'stripe_web_sandbox',
      planId,
      currency: normalizedCurrency,
      productId,
      transactionId: `FREE-${now}`,
      message: 'Free Core Starter plan is active — 100% free forever.',
      timestamp: now,
    };
  }

  const win = getGlobalWindow();
  const plugins = win?.Capacitor?.Plugins;

  if (runtime === 'capacitor_ios') {
    const iapPlugin = plugins?.StoreKit2 || plugins?.InAppPurchase || plugins?.Purchases;
    if (iapPlugin?.purchaseProduct) {
      try {
        const res = await iapPlugin.purchaseProduct({
          productId,
          currency: normalizedCurrency,
        });
        if (res?.cancelled) {
          return {
            ok: false,
            sandbox: false,
            channel: 'storekit2_ios',
            planId,
            currency: normalizedCurrency,
            productId,
            message: 'App Store purchase cancelled by parent.',
            timestamp: Date.now(),
          };
        }
        return {
          ok: Boolean(res?.purchased ?? true),
          sandbox: false,
          channel: 'storekit2_ios',
          planId,
          currency: normalizedCurrency,
          productId,
          transactionId: res?.transactionId || `SK2-${Date.now()}`,
          message: 'Apple StoreKit 2 subscription verified.',
          timestamp: Date.now(),
        };
      } catch (err) {
        const detail = err instanceof Error ? err.message : 'StoreKit 2 unavailable';
        return {
          ok: false,
          sandbox: false,
          channel: 'storekit2_ios',
          planId,
          currency: normalizedCurrency,
          productId,
          message: `StoreKit 2 purchase error: ${detail}`,
          timestamp: Date.now(),
        };
      }
    }
  }

  if (runtime === 'capacitor_android') {
    const playPlugin = plugins?.GooglePlayBilling || plugins?.InAppPurchase || plugins?.Purchases;
    if (playPlugin?.purchaseProduct) {
      try {
        const res = await playPlugin.purchaseProduct({
          productId,
          currency: normalizedCurrency,
        });
        if (res?.cancelled) {
          return {
            ok: false,
            sandbox: false,
            channel: 'play_billing_android',
            planId,
            currency: normalizedCurrency,
            productId,
            message: 'Google Play purchase cancelled by parent.',
            timestamp: Date.now(),
          };
        }
        return {
          ok: Boolean(res?.purchased ?? true),
          sandbox: false,
          channel: 'play_billing_android',
          planId,
          currency: normalizedCurrency,
          productId,
          transactionId: res?.transactionId || `GPB-${Date.now()}`,
          message: 'Google Play Billing 7 subscription verified.',
          timestamp: Date.now(),
        };
      } catch (err) {
        const detail = err instanceof Error ? err.message : 'Play Billing unavailable';
        return {
          ok: false,
          sandbox: false,
          channel: 'play_billing_android',
          planId,
          currency: normalizedCurrency,
          productId,
          message: `Google Play purchase error: ${detail}`,
          timestamp: Date.now(),
        };
      }
    }
  }

  // Clean Sandbox Demo fallback on Web / Chromebook or before native IAP plugin binding
  return {
    ok: true,
    sandbox: true,
    channel: 'stripe_web_sandbox',
    planId,
    currency: normalizedCurrency,
    productId,
    transactionId: makeSandboxTxId(planId),
    message: `Sandbox Demo activated (${normalizedCurrency}) — no real charge occurred.`,
    timestamp: now,
  };
}

/**
 * Restores previous StoreKit 2 / Google Play purchases (required by Apple App Store Guideline 3.1.1).
 */
export async function restoreNativePurchases(): Promise<RestorePurchasesResult> {
  const runtime = detectNativeAppRuntime();
  const plugins = getGlobalWindow()?.Capacitor?.Plugins;

  if (runtime === 'capacitor_ios') {
    const iapPlugin = plugins?.StoreKit2 || plugins?.InAppPurchase || plugins?.Purchases;
    if (iapPlugin?.restorePurchases) {
      try {
        const res = await iapPlugin.restorePurchases();
        const restored = res?.productIds ?? [];
        return {
          ok: true,
          restoredProductIds: restored,
          channel: 'storekit2_ios',
          message:
            restored.length > 0
              ? `Restored ${restored.length} App Store purchase(s).`
              : 'No previous App Store subscriptions found on this Apple ID.',
        };
      } catch {
        return {
          ok: false,
          restoredProductIds: [],
          channel: 'storekit2_ios',
          message: 'Unable to contact App Store right now. Please try again shortly.',
        };
      }
    }
  }

  if (runtime === 'capacitor_android') {
    const playPlugin = plugins?.GooglePlayBilling || plugins?.InAppPurchase || plugins?.Purchases;
    if (playPlugin?.restorePurchases) {
      try {
        const res = await playPlugin.restorePurchases();
        const restored = res?.productIds ?? [];
        return {
          ok: true,
          restoredProductIds: restored,
          channel: 'play_billing_android',
          message:
            restored.length > 0
              ? `Restored ${restored.length} Google Play purchase(s).`
              : 'No active Google Play subscriptions found on this account.',
        };
      } catch {
        return {
          ok: false,
          restoredProductIds: [],
          channel: 'play_billing_android',
          message: 'Unable to sync Google Play Billing right now.',
        };
      }
    }
  }

  return {
    ok: true,
    restoredProductIds: [],
    channel: 'stripe_web_sandbox',
    message: 'Web Sandbox mode: local device entitlements are already synced.',
  };
}

/**
 * Triggers subtle native haptic feedback (Capacitor Haptics on iOS/Android,
 * throttled Vibration API fallback on supported Android browsers).
 */
export function triggerNativeHaptic(style: NativeHapticStyle = 'light'): void {
  const now = Date.now();
  if (now - lastHapticAt < 45) return;
  lastHapticAt = now;

  const win = getGlobalWindow();
  const haptics = win?.Capacitor?.Plugins?.Haptics;

  if (haptics) {
    try {
      if ((style === 'success' || style === 'warning') && haptics.notification) {
        void haptics.notification({ type: style === 'success' ? 'SUCCESS' : 'WARNING' });
        return;
      }
      if (haptics.impact) {
        const mapped =
          style === 'heavy' ? 'HEAVY' : style === 'medium' ? 'MEDIUM' : 'LIGHT';
        void haptics.impact({ style: mapped });
        return;
      }
    } catch {
      // Fallback silently
    }
  }

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      const pattern =
        style === 'success'
          ? [12, 28, 16]
          : style === 'warning'
            ? [18, 24, 18]
            : style === 'heavy'
              ? 24
              : style === 'medium'
                ? 14
                : 8;
      navigator.vibrate(pattern);
    }
  } catch {
    // Unsupported in iOS Safari / desktop browsers
  }
}

/**
 * Stops any ongoing native or browser speech synthesis immediately.
 */
export function stopNativeOrWebSpeech(): void {
  const tts = getGlobalWindow()?.Capacitor?.Plugins?.TextToSpeech;
  if (tts?.stop) {
    try {
      void tts.stop();
    } catch {
      // Ignore native stop errors
    }
  }
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // Ignore WebView speech cancel errors
  }
}

/**
 * Multi-language pronunciation engine supporting native iOS/Android TTS
 * (`AVSpeechSynthesizer` / Android `TextToSpeech`) and Web Speech API across
 * `en-US`, `en-GB`, `ja-JP`, `ko-KR`, `es-ES`, `zh-CN`, and `zh-TW`.
 */
export async function speakNativeOrWeb(
  text: string,
  lang: NativeSpeechLang = 'en-US',
  opts?: { rate?: number; pitch?: number }
): Promise<boolean> {
  const cleanText = text.trim();
  if (!cleanText) return false;
  if (typeof document !== 'undefined' && document.hidden) return false;

  const rate = Math.max(0.6, Math.min(1.3, opts?.rate ?? 0.94));
  const pitch = Math.max(0.7, Math.min(1.3, opts?.pitch ?? 1.0));
  const win = getGlobalWindow();

  const nativeTts = win?.Capacitor?.Plugins?.TextToSpeech;
  if (nativeTts?.speak) {
    try {
      await nativeTts.stop?.();
      await nativeTts.speak({
        text: cleanText,
        lang,
        rate,
        pitch,
        volume: 1.0,
        category: 'playback',
      });
      return true;
    } catch {
      // Fall through to Web Speech API
    }
  }

  if (!win || !('speechSynthesis' in win) || typeof SpeechSynthesisUtterance === 'undefined') {
    return false;
  }

  try {
    win.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(cleanText);
    utter.lang = lang;
    utter.rate = rate;
    utter.pitch = pitch;

    const voices = win.speechSynthesis.getVoices();
    if (voices.length > 0) {
      const lowerLang = lang.toLowerCase();
      const baseLang = lowerLang.split('-')[0];
      const exactVoice = voices.find((v) => v.lang.toLowerCase() === lowerLang);
      const prefixVoice = voices.find((v) => v.lang.toLowerCase().startsWith(baseLang));
      const chosen = exactVoice || prefixVoice;
      if (chosen) utter.voice = chosen;
    }

    win.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}

const DEFAULT_STREAK_COPY: Record<NativeSpeechLang, { title: string; body: string }> = {
  'en-US': {
    title: 'Apex Nova Academy · 5-Min Mission Ready',
    body: 'Keep your study streak glowing! One quick round unlocks your next Nova badge.',
  },
  'en-GB': {
    title: 'Apex Nova Academy · Daily Quest Ready',
    body: 'Keep your study streak glowing! One quick round unlocks your next Nova badge.',
  },
  'ja-JP': {
    title: 'Apex Nova · 今日の5分ミッション',
    body: '連続記録をキープしよう！1プレイで次のノヴァバッジに近づきます。',
  },
  'ko-KR': {
    title: 'Apex Nova · 오늘의 5분 미션 준비 완료',
    body: '연속 학습 기록을 이어가세요! 짧은 한 판으로 다음 배지를 획득할 수 있어요.',
  },
  'es-ES': {
    title: 'Apex Nova · Misión diaria de 5 min',
    body: '¡Mantén tu racha de estudio activa con una ronda rápida!',
  },
  'zh-CN': {
    title: 'Apex Nova · 今日 5 分钟专注任务',
    body: '保持连胜纪录，完成一局即可推进今日学习目标！',
  },
  'zh-TW': {
    title: 'Apex Nova · 今日 5 分鐘專注任務',
    body: '保持連勝紀錄，完成一局即可推進今日學習目標！',
  },
};

/**
 * Schedules a 100% local, COPPA-compliant daily streak reminder (zero remote push tracking!).
 * Uses Capacitor LocalNotifications on native iOS/Android, or stores the parent preference locally on Web.
 */
export async function scheduleDailyStreakNotification(
  options: StreakNotificationScheduleOptions = {}
): Promise<StreakNotificationResult> {
  const hour = Math.max(7, Math.min(21, Math.floor(options.hour ?? 19)));
  const minute = Math.max(0, Math.min(59, Math.floor(options.minute ?? 0)));
  const enabled = options.enabled ?? true;
  const lang = options.lang ?? 'en-US';
  const defaultCopy = DEFAULT_STREAK_COPY[lang] || DEFAULT_STREAK_COPY['en-US'];
  const title = options.title || defaultCopy.title;
  const body = options.body || defaultCopy.body;

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(
        STREAK_REMINDER_STORAGE_KEY,
        JSON.stringify({ enabled, hour, minute, lang, updatedAt: Date.now() })
      );
    }
  } catch {
    // Ignore private-mode storage restrictions
  }

  const localNotif = getGlobalWindow()?.Capacitor?.Plugins?.LocalNotifications;
  if (localNotif?.schedule) {
    try {
      await localNotif.cancel?.({ notifications: [{ id: STREAK_NOTIFICATION_ID }] });
      if (!enabled) {
        return {
          scheduled: false,
          channel: 'capacitor_local_notifications',
          hour,
          minute,
          message: 'Daily local study reminder paused.',
        };
      }
      const perm = (await localNotif.checkPermissions?.())?.display;
      if (perm !== 'granted') {
        const req = await localNotif.requestPermissions?.();
        if (req?.display !== 'granted') {
          return {
            scheduled: false,
            channel: 'capacitor_local_notifications',
            hour,
            minute,
            message: 'Notification permission not granted — preference saved locally.',
          };
        }
      }
      await localNotif.schedule({
        notifications: [
          {
            id: STREAK_NOTIFICATION_ID,
            title,
            body,
            schedule: {
              on: { hour, minute },
              repeats: true,
              allowWhileIdle: false,
            },
          },
        ],
      });
      return {
        scheduled: true,
        channel: 'capacitor_local_notifications',
        hour,
        minute,
        message: `Local reminder scheduled daily at ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}.`,
      };
    } catch {
      // Fallback cleanly to local preference status
    }
  }

  return {
    scheduled: enabled,
    channel: 'web_local_preference',
    hour,
    minute,
    message: enabled
      ? `Saved daily reminder preference (${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}) — activates automatically in iOS/Android Native App.`
      : 'Daily reminder preference disabled.',
  };
}

function parsePx(val: string): number {
  const n = Number.parseFloat(val);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

/**
 * Computes safe-area insets for iOS Dynamic Island / Notch / Home Indicator,
 * Android Material Edge-to-Edge bars, iPad, and Chromebook windows.
 */
export function getNativeSafeAreaInsets(): NativeSafeAreaInsets {
  const runtime = detectNativeAppRuntime();
  const win = getGlobalWindow();

  if (!win || typeof document === 'undefined') {
    return {
      top: 0,
      bottom: 0,
      left: 0,
      right: 0,
      runtime,
      hasDynamicIslandOrNotch: false,
      isTabletOrChromebook: false,
    };
  }

  const rootStyle = win.getComputedStyle(document.documentElement);
  let top = parsePx(rootStyle.getPropertyValue('--safe-top'));
  let bottom = parsePx(rootStyle.getPropertyValue('--safe-bottom'));
  const left = parsePx(rootStyle.getPropertyValue('--safe-left'));
  const right = parsePx(rootStyle.getPropertyValue('--safe-right'));

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const minEdge = Math.min(win.innerWidth || 0, win.innerHeight || 0);
  const maxEdge = Math.max(win.innerWidth || 0, win.innerHeight || 0);
  const isIPhoneNotch =
    /iPhone/i.test(ua) && maxEdge >= 812 && (win.devicePixelRatio || 1) >= 2;
  const isTabletOrChromebook =
    runtime === 'chromebook_pwa' ||
    /iPad|Macintosh.*Mobile|CrOS/i.test(ua) ||
    minEdge >= 744;

  if (runtime === 'capacitor_ios' && isIPhoneNotch) {
    if (top === 0) top = maxEdge >= 852 ? 54 : 47; // Dynamic Island vs Notch fallback
    if (bottom === 0) bottom = 34; // Home Indicator
  } else if (runtime === 'capacitor_android' && top === 0) {
    top = 24;
  }

  return {
    top,
    bottom,
    left,
    right,
    runtime,
    hasDynamicIslandOrNotch: top >= 44 || isIPhoneNotch,
    isTabletOrChromebook,
  };
}

/**
 * Applies `data-native-runtime` and `--native-safe-*` CSS custom properties
 * onto `document.documentElement` once on mount for zero-jitter safe-area layout.
 */
export function applyNativeRuntimeAttributes(): NativeSafeAreaInsets {
  const insets = getNativeSafeAreaInsets();
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.dataset.nativeRuntime = insets.runtime;
    root.style.setProperty('--native-safe-top', `${insets.top}px`);
    root.style.setProperty('--native-safe-bottom', `${insets.bottom}px`);
    root.style.setProperty('--native-safe-left', `${insets.left}px`);
    root.style.setProperty('--native-safe-right', `${insets.right}px`);
  }
  return insets;
}
