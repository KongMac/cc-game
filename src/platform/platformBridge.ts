/**
 * Cross-platform runtime bridge for APEX LEXICON (苍穹行动 · 战术词域 × 星穹手账)
 *
 * Supports:
 * 1. WeChat Mini-Program `<web-view>` (`wechat_mp`) via Weixin JS-SDK (`wx.miniProgram`)
 * 2. Future Native iOS / Android App wrapper (`native_app`) via Capacitor / JS bridge
 * 3. Standard Desktop / Mobile / iPad Web (`web`) with clipboard & sandbox fallbacks
 */

export type PlatformRuntime = 'wechat_mp' | 'native_app' | 'web';

export type HapticStyle = 'light' | 'medium' | 'heavy';

export type PlatformBadgeLabel = '微信小程序版' | 'App 原生版' | 'Web 跨端版';

export type ReportSkillDimensionId =
  | 'vocab'
  | 'grammar'
  | 'listening'
  | 'cloze'
  | 'reading'
  | 'writing';

export interface SafeAreaInsets {
  top: number;
  bottom: number;
  capsuleTop: number;
  capsuleRight: number;
  capsuleHeight: number;
  isWeChatCapsuleMode: boolean;
}

export interface ParentCheckoutRequest {
  orderId: string;
  planId: string;
  planName: string;
  amountYuan: number;
  amountFen?: number;
  accountId?: string;
  description?: string;
  mode?: 'live' | 'sandbox';
  returnTab?: string;
}

export interface ParentCheckoutResult {
  dispatched: boolean;
  channel: 'wechat_mp_page' | 'native_app_bridge' | 'web_sandbox' | 'ios_notice';
  orderId: string;
  message: string;
}

export interface DailySkillDimensionSummary {
  id: ReportSkillDimensionId;
  label: string;
  score?: number;
  completed?: boolean;
  detail?: string;
}

export interface DailyShareReportPayload {
  studentName?: string;
  dateKey: string;
  gradeLabel: string;
  regionLabel?: string;
  editionLabel?: string;
  streakDays: number;
  todayMasteredWords: number;
  totalMasteredWords?: number;
  estimatedScore?: number;
  completedDimensionsCount?: number;
  dimensions: DailySkillDimensionSummary[];
  highlightText?: string;
  praiseScript?: string;
  studyToBattleRatio?: string;
  recognitionToSpellingRate?: number;
  formattedText?: string;
}

export interface ShareReportResult {
  dispatched: boolean;
  channel: 'wechat_mp_page' | 'native_share' | 'web_clipboard' | 'fallback';
  copiedText: string;
  message: string;
}

export interface MiniProgramPayCallback {
  status: 'success' | 'cancel' | 'fail';
  orderId: string;
  planId: string;
  mode: 'live' | 'sandbox';
  transactionId?: string;
  timestamp: number;
}

export type MiniProgramMessagePayload =
  | {
      type: 'share_report';
      title?: string;
      report: DailyShareReportPayload;
    }
  | {
      type: 'sync_summary';
      studentName?: string;
      gradeLabel?: string;
      streakDays?: number;
      todayMasteredWords?: number;
      completedDimensionsCount?: number;
      estimatedScore?: number;
      shareTitle?: string;
    }
  | {
      type: 'pay_request';
      order: ParentCheckoutRequest;
    }
  | {
      type: 'haptic';
      style: HapticStyle;
    };

interface WxMiniProgramApi {
  navigateTo?: (options: {
    url: string;
    success?: () => void;
    fail?: (err: unknown) => void;
  }) => void;
  redirectTo?: (options: {
    url: string;
    success?: () => void;
    fail?: (err: unknown) => void;
  }) => void;
  navigateBack?: (options?: { delta?: number }) => void;
  postMessage?: (options: { data: Record<string, unknown> }) => void;
  getEnv?: (callback: (res: { miniprogram?: boolean }) => void) => void;
}

interface NativeAppBridgeWindow extends Window {
  __wxjs_environment?: string;
  wx?: {
    miniProgram?: WxMiniProgramApi;
  };
  Capacitor?: {
    isNativePlatform?: () => boolean;
    getPlatform?: () => string;
  };
  ReactNativeWebView?: {
    postMessage?: (message: string) => void;
  };
  webkit?: {
    messageHandlers?: {
      apexLexicon?: {
        postMessage?: (payload: unknown) => void;
      };
      deltaLexicon?: {
        postMessage?: (payload: unknown) => void;
      };
    };
  };
  ApexLexiconNative?: {
    postMessage?: (json: string) => void;
    triggerHaptic?: (style: HapticStyle) => void;
    openCheckout?: (json: string) => void;
    shareReport?: (json: string) => void;
  };
  DeltaLexiconNative?: {
    postMessage?: (json: string) => void;
    triggerHaptic?: (style: HapticStyle) => void;
    openCheckout?: (json: string) => void;
    shareReport?: (json: string) => void;
  };
}

const WECHAT_JSSDK_SRC = 'https://res.wx.qq.com/open/js/jweixin-1.6.0.js';
const PLATFORM_CACHE_KEY = 'delta_lexicon_runtime_platform_v1';
let jssdkLoadStarted = false;

function getBridgeWindow(): NativeAppBridgeWindow | null {
  if (typeof window === 'undefined') {
    return null;
  }
  return window as NativeAppBridgeWindow;
}

function getQueryParam(key: string): string | null {
  const win = getBridgeWindow();
  if (!win || !win.location) {
    return null;
  }
  try {
    const params = new URLSearchParams(win.location.search);
    const value = params.get(key);
    if (value !== null) {
      return value;
    }
    // Also support query parameters attached after hash fragments
    const hash = win.location.hash;
    const hashQueryIdx = hash.indexOf('?');
    if (hashQueryIdx >= 0) {
      const hashParams = new URLSearchParams(hash.slice(hashQueryIdx + 1));
      return hashParams.get(key);
    }
  } catch {
    return null;
  }
  return null;
}

function readCachedPlatform(): PlatformRuntime | null {
  const win = getBridgeWindow();
  if (!win) {
    return null;
  }
  try {
    const raw = win.sessionStorage.getItem(PLATFORM_CACHE_KEY);
    if (raw === 'wechat_mp' || raw === 'native_app' || raw === 'web') {
      return raw;
    }
  } catch {
    // Ignore restricted storage contexts
  }
  return null;
}

function cachePlatform(runtime: PlatformRuntime): void {
  const win = getBridgeWindow();
  if (!win) {
    return;
  }
  try {
    win.sessionStorage.setItem(PLATFORM_CACHE_KEY, runtime);
  } catch {
    // Ignore restricted storage contexts
  }
}

/**
 * Lazily injects Weixin JS-SDK (`jweixin-1.6.0.js`) when running inside a
 * WeChat Mini-Program `<web-view>` so `wx.miniProgram.*` calls work seamlessly
 * without loading WeChat scripts on regular browsers.
 */
export function ensureWeChatJssdkLoaded(): void {
  const win = getBridgeWindow();
  if (!win || typeof document === 'undefined') {
    return;
  }
  if (win.wx?.miniProgram) {
    return;
  }
  if (jssdkLoadStarted) {
    return;
  }
  const existing = document.querySelector<HTMLScriptElement>(
    'script[data-delta-wx-jssdk="1"], script[src*="jweixin-"]',
  );
  if (existing) {
    jssdkLoadStarted = true;
    return;
  }
  jssdkLoadStarted = true;
  const script = document.createElement('script');
  script.src = WECHAT_JSSDK_SRC;
  script.async = true;
  script.dataset.deltaWxJssdk = '1';
  document.head.appendChild(script);
}

let cachedRuntimeMemory: PlatformRuntime | null = null;

/**
 * Detects the active runtime environment:
 * - `'wechat_mp'`: Inside WeChat Mini-Program `<web-view>`
 * - `'native_app'`: Inside Capacitor / ReactNative / WKWebView native wrapper
 * - `'web'`: Standard browser
 */
export function detectPlatform(): PlatformRuntime {
  const win = getBridgeWindow();
  if (!win) {
    return 'web';
  }

  const queryPlatform = (getQueryParam('platform') || '').toLowerCase();

  // Explicit URL query parameter ALWAYS takes precedence over memory/sessionStorage cache
  // so switching between `?platform=wechat_mp` and `?platform=web` never leaves sticky state.
  if (queryPlatform === 'web' || queryPlatform === 'browser') {
    cachedRuntimeMemory = 'web';
    cachePlatform('web');
    return 'web';
  }
  if (queryPlatform === 'wechat_mp' || queryPlatform === 'miniprogram') {
    cachedRuntimeMemory = 'wechat_mp';
    cachePlatform('wechat_mp');
    ensureWeChatJssdkLoaded();
    return 'wechat_mp';
  }
  if (queryPlatform === 'native_app' || queryPlatform === 'app') {
    cachedRuntimeMemory = 'native_app';
    cachePlatform('native_app');
    return 'native_app';
  }

  if (cachedRuntimeMemory !== null) {
    return cachedRuntimeMemory;
  }

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';

  if (win.__wxjs_environment === 'miniprogram' || /miniProgram/i.test(ua)) {
    cachedRuntimeMemory = 'wechat_mp';
    cachePlatform('wechat_mp');
    ensureWeChatJssdkLoaded();
    return 'wechat_mp';
  }

  if (
    Boolean(win.Capacitor?.isNativePlatform?.()) ||
    Boolean(win.ReactNativeWebView) ||
    Boolean(win.webkit?.messageHandlers?.apexLexicon) ||
    Boolean(win.webkit?.messageHandlers?.deltaLexicon) ||
    Boolean(win.ApexLexiconNative) ||
    Boolean(win.DeltaLexiconNative) ||
    /ApexLexiconApp|DeltaLexiconApp/i.test(ua)
  ) {
    cachedRuntimeMemory = 'native_app';
    cachePlatform('native_app');
    return 'native_app';
  }

  const cached = readCachedPlatform();
  if (cached === 'wechat_mp') {
    cachedRuntimeMemory = 'wechat_mp';
    ensureWeChatJssdkLoaded();
    return 'wechat_mp';
  }
  if (cached === 'native_app') {
    cachedRuntimeMemory = 'native_app';
    return 'native_app';
  }

  cachedRuntimeMemory = 'web';
  return 'web';
}

export function isWeChatMiniProgram(): boolean {
  return detectPlatform() === 'wechat_mp';
}

export function isNativeApp(): boolean {
  return detectPlatform() === 'native_app';
}

/**
 * Detects iOS / iPadOS devices.
 * Crucial for WeChat Mini-Program iOS virtual payment compliance
 * (Apple App Store & WeChat Mini-Program iOS virtual goods policy).
 */
export function isIOSDevice(): boolean {
  const queryOs = (getQueryParam('os') || '').toLowerCase();
  if (queryOs === 'ios') {
    return true;
  }
  if (queryOs === 'android') {
    return false;
  }

  const win = getBridgeWindow();
  if (win?.Capacitor?.getPlatform) {
    const capPlatform = win.Capacitor.getPlatform();
    if (capPlatform === 'ios') {
      return true;
    }
    if (capPlatform === 'android') {
      return false;
    }
  }

  if (typeof navigator === 'undefined') {
    return false;
  }
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) {
    return true;
  }
  // iPadOS 13+ reports Macintosh UA with multi-touch points
  const platform = navigator.platform || '';
  const maxTouchPoints = navigator.maxTouchPoints || 0;
  return platform === 'MacIntel' && maxTouchPoints > 1;
}

export function isIOSWeChatMiniProgram(): boolean {
  return isWeChatMiniProgram() && isIOSDevice();
}

/**
 * Returns safe-area & WeChat capsule geometry hints so top HUD bars never collide
 * with the WeChat top-right menu capsule or iOS home indicator.
 */
export function getSafeAreaInsets(): SafeAreaInsets {
  const inWeChat = isWeChatMiniProgram();
  const isIOS = isIOSDevice();
  const querySafeTop = Number(getQueryParam('safeTop') || '0');
  const safeTop = Number.isFinite(querySafeTop) && querySafeTop > 0 ? querySafeTop : 0;

  if (inWeChat) {
    const top = safeTop > 0 ? safeTop : isIOS ? 44 : 28;
    const queryCapsuleTop = Number(getQueryParam('capsuleTop') || '0');
    const queryCapsuleRight = Number(getQueryParam('capsuleRight') || '0');
    const queryCapsuleHeight = Number(getQueryParam('capsuleHeight') || '0');

    return {
      top,
      bottom: isIOS ? 34 : 12,
      capsuleTop:
        Number.isFinite(queryCapsuleTop) && queryCapsuleTop > 0 ? queryCapsuleTop : top + 4,
      capsuleRight:
        Number.isFinite(queryCapsuleRight) && queryCapsuleRight > 0 ? queryCapsuleRight : 100,
      capsuleHeight:
        Number.isFinite(queryCapsuleHeight) && queryCapsuleHeight > 0 ? queryCapsuleHeight : 32,
      isWeChatCapsuleMode: true,
    };
  }

  return {
    top: safeTop,
    bottom: isIOS ? 24 : 0,
    capsuleTop: 0,
    capsuleRight: 0,
    capsuleHeight: 0,
    isWeChatCapsuleMode: false,
  };
}

/**
 * Syncs `data-platform` and WeChat capsule CSS variables onto `document.documentElement`
 * (`--wx-capsule-top`, `--wx-capsule-right`, `--wx-capsule-height`, `--safe-area-top`, `--safe-area-bottom`)
 * so `[data-platform="wechat_mp"]` styles avoid the native WeChat capsule automatically.
 */
export function applyPlatformDocumentAttributes(): SafeAreaInsets {
  const runtime = detectPlatform();
  const insets = getSafeAreaInsets();
  if (typeof document !== 'undefined' && document.documentElement) {
    const root = document.documentElement;
    root.dataset.platform = runtime;
    root.style.setProperty('--wx-capsule-top', `${insets.capsuleTop}px`);
    root.style.setProperty('--wx-capsule-right', `${insets.capsuleRight}px`);
    root.style.setProperty('--wx-capsule-height', `${insets.capsuleHeight}px`);
    root.style.setProperty('--safe-area-top', `${insets.top}px`);
    root.style.setProperty('--safe-area-bottom', `${insets.bottom}px`);
  }
  return insets;
}

export function getPlatformBadgeLabel(runtime?: PlatformRuntime): PlatformBadgeLabel {
  const resolved = runtime ?? detectPlatform();
  if (resolved === 'wechat_mp') {
    return '微信小程序版';
  }
  if (resolved === 'native_app') {
    return 'App 原生版';
  }
  return 'Web 跨端版';
}

/**
 * Safely posts structured messages from WebView to the host WeChat Mini-Program
 * (`wx.miniProgram.postMessage`) or native App shell. No-op with debug log on Web.
 */
export function postToMiniProgram(payload: MiniProgramMessagePayload): boolean {
  const runtime = detectPlatform();
  const win = getBridgeWindow();

  if (runtime === 'wechat_mp') {
    const mp = win?.wx?.miniProgram;
    if (mp?.postMessage) {
      try {
        mp.postMessage({ data: payload as unknown as Record<string, unknown> });
        return true;
      } catch (err) {
        console.warn('[platformBridge] wx.miniProgram.postMessage failed:', err);
        return false;
      }
    }
    ensureWeChatJssdkLoaded();
    console.info('[platformBridge] WeChat JS-SDK initializing; message queued/skipped:', payload.type);
    return false;
  }

  if (runtime === 'native_app') {
    const serialized = JSON.stringify(payload);
    const nativeBridge = win?.ApexLexiconNative ?? win?.DeltaLexiconNative;
    if (nativeBridge?.postMessage) {
      nativeBridge.postMessage(serialized);
      return true;
    }
    if (win?.ReactNativeWebView?.postMessage) {
      win.ReactNativeWebView.postMessage(serialized);
      return true;
    }
    const wkHandler =
      win?.webkit?.messageHandlers?.apexLexicon ??
      win?.webkit?.messageHandlers?.deltaLexicon;
    if (wkHandler?.postMessage) {
      wkHandler.postMessage(payload);
      return true;
    }
    return false;
  }

  if (typeof console !== 'undefined' && console.debug) {
    console.debug('[platformBridge][web] postToMiniProgram (no-op on Web):', payload);
  }
  return false;
}

function buildQueryString(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, val] of Object.entries(params)) {
    if (val !== undefined && val !== '') {
      search.set(key, String(val));
    }
  }
  return search.toString();
}

function resolvePraiseScript(report: DailyShareReportPayload, completedCount: number): string {
  if (report.praiseScript && report.praiseScript.trim().length > 0) {
    return report.praiseScript.trim();
  }
  if (report.todayMasteredWords >= 15) {
    return `今天把 ${report.todayMasteredWords} 个词汇拆成音节攻克下来，6 维达标 ${completedCount}/6，这种专注稳扎稳打的节奏特别值得点赞！`;
  }
  return `今天坚持打卡第 ${Math.max(1, report.streakDays)} 天、完成 ${completedCount}/6 维训练，遇到生词没有跳过而是耐心校准，这个学习习惯非常棒！`;
}

/**
 * Formats a Daily 6-Dimension Study Report into clean WeChat-ready Chinese text
 * for clipboard sharing or native Mini-Program card display.
 */
export function formatDailyShareReportText(report: DailyShareReportPayload): string {
  if (report.formattedText && report.formattedText.trim().length > 0) {
    return report.formattedText;
  }

  const completedCount =
    report.completedDimensionsCount ??
    report.dimensions.filter((item) => item.completed || (item.score ?? 0) >= 60).length;
  const studentTag = report.studentName ? `【${report.studentName}】` : '';
  const regionLine = [report.regionLabel, report.editionLabel, report.gradeLabel]
    .filter(Boolean)
    .join(' · ');

  const lines: string[] = [
    `🎯 苍穹行动 · 战术词域 · 每日 6 维全科战报`,
    `📅 日期：${report.dateKey}${studentTag ? `  ${studentTag}` : ''}`,
    regionLine ? `📚 考纲：${regionLine}` : `📚 学段：${report.gradeLabel}`,
    `🔥 连续打卡：${report.streakDays} 天 ｜ 今日攻克词汇：${report.todayMasteredWords} 词`,
  ];

  if (typeof report.estimatedScore === 'number') {
    lines.push(`🏅 模拟考场估分：${report.estimatedScore} 分 ｜ 6 维达标：${completedCount}/6`);
  } else {
    lines.push(`✅ 今日 6 维达标：${completedCount}/6`);
  }

  if (report.studyToBattleRatio || typeof report.recognitionToSpellingRate === 'number') {
    const extras: string[] = [];
    if (report.studyToBattleRatio) {
      extras.push(`学战比 ${report.studyToBattleRatio}`);
    }
    if (typeof report.recognitionToSpellingRate === 'number') {
      extras.push(`认读→实拼转化 ${Math.round(report.recognitionToSpellingRate)}%`);
    }
    lines.push(`📊 过程透明：${extras.join(' ｜ ')}`);
  }

  if (report.dimensions.length > 0) {
    lines.push('──────────');
    for (const dim of report.dimensions) {
      const statusIcon = dim.completed ? '✅' : '⏳';
      const scorePart = typeof dim.score === 'number' ? ` ${dim.score}%` : '';
      const detailPart = dim.detail ? `（${dim.detail}）` : '';
      lines.push(`${statusIcon} ${dim.label}${scorePart}${detailPart}`);
    }
  }

  if (report.highlightText) {
    lines.push('──────────');
    lines.push(`💬 亮点点评：${report.highlightText}`);
  }

  const praise = resolvePraiseScript(report, completedCount);
  lines.push(`🌿 亲子夸奖建议：“${praise}”`);
  lines.push('🛡️ 家长伴学监督 · 核心全学段学习永久免费');
  return lines.join('\n');
}

/**
 * Navigates to native WeChat Mini-Program Parent-Only Checkout (`/pages/pay/index`)
 * when running inside WeChat Mini-Program, OR invokes in-app Web Parent Sandbox Checkout cleanly on Web.
 */
export function navigateToMiniProgramPay(
  order: ParentCheckoutRequest,
  onWebSandboxCheckout?: (order: ParentCheckoutRequest) => void,
): ParentCheckoutResult {
  const runtime = detectPlatform();
  const win = getBridgeWindow();
  const amountFen =
    typeof order.amountFen === 'number'
      ? Math.round(order.amountFen)
      : Math.round(order.amountYuan * 100);

  const normalizedOrder: ParentCheckoutRequest = {
    ...order,
    amountFen,
    mode: order.mode ?? 'sandbox',
  };

  if (runtime === 'wechat_mp') {
    const mp = win?.wx?.miniProgram;
    const query = buildQueryString({
      orderId: normalizedOrder.orderId,
      planId: normalizedOrder.planId,
      planName: normalizedOrder.planName,
      amountYuan: normalizedOrder.amountYuan.toFixed(2),
      amountFen,
      accountId: normalizedOrder.accountId ?? 'default',
      description: normalizedOrder.description ?? '',
      mode: normalizedOrder.mode,
      returnTab: normalizedOrder.returnTab ?? 'parent',
    });

    if (mp?.navigateTo) {
      postToMiniProgram({ type: 'pay_request', order: normalizedOrder });
      mp.navigateTo({
        url: `/pages/pay/index?${query}`,
        fail: (err) => {
          console.warn('[platformBridge] navigateTo /pages/pay/index failed:', err);
          onWebSandboxCheckout?.(normalizedOrder);
        },
      });
      return {
        dispatched: true,
        channel: isIOSDevice() ? 'ios_notice' : 'wechat_mp_page',
        orderId: normalizedOrder.orderId,
        message: isIOSDevice()
          ? '已跳转微信家长确认页（iOS 端将展示合规指引）'
          : '已跳转微信小程序家长专属收银台',
      };
    }
  }

  const nativeCheckoutBridge = win?.ApexLexiconNative ?? win?.DeltaLexiconNative;
  if (runtime === 'native_app' && nativeCheckoutBridge?.openCheckout) {
    nativeCheckoutBridge.openCheckout(JSON.stringify(normalizedOrder));
    return {
      dispatched: true,
      channel: 'native_app_bridge',
      orderId: normalizedOrder.orderId,
      message: '已调用 App 原生家长支付通道',
    };
  }

  // Web / fallback: cleanly trigger in-app Parent Sandbox Checkout
  onWebSandboxCheckout?.(normalizedOrder);
  if (win && typeof win.dispatchEvent === 'function' && typeof CustomEvent !== 'undefined') {
    win.dispatchEvent(
      new CustomEvent('delta-lexicon:parent-checkout', {
        detail: normalizedOrder,
      }),
    );
  }

  return {
    dispatched: true,
    channel: 'web_sandbox',
    orderId: normalizedOrder.orderId,
    message: '已开启 Web 端家长沙箱体验开通流程（不产生真实扣款）',
  };
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback to execCommand copy below
    }
  }

  if (typeof document === 'undefined') {
    return false;
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', 'true');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Opens the native WeChat Mini-Program Daily 6-Dimension Share Card (`/pages/report/index`)
 * inside WeChat Mini-Program, OR copies a rich formatted WeChat-ready text report on Web.
 */
export async function navigateToMiniProgramReport(
  report: DailyShareReportPayload,
): Promise<ShareReportResult> {
  const runtime = detectPlatform();
  const win = getBridgeWindow();
  const formatted = formatDailyShareReportText(report);

  const completedCount =
    report.completedDimensionsCount ??
    report.dimensions.filter((d) => d.completed || (d.score ?? 0) >= 60).length;

  const shareTitle = `${report.studentName ? `${report.studentName}` : '今日'}词境突围战报：连续打卡${report.streakDays}天，攻克${report.todayMasteredWords}词（6维达标${completedCount}/6）`;

  const praiseScript = resolvePraiseScript(report, completedCount);

  if (runtime === 'wechat_mp') {
    postToMiniProgram({
      type: 'share_report',
      title: shareTitle,
      report: {
        ...report,
        completedDimensionsCount: completedCount,
        praiseScript,
        formattedText: formatted,
      },
    });

    const mp = win?.wx?.miniProgram;
    if (mp?.navigateTo) {
      const compactDimensions = report.dimensions.slice(0, 6).map((d) => ({
        id: d.id,
        label: d.label,
        score: typeof d.score === 'number' ? Math.round(d.score) : undefined,
        completed: Boolean(d.completed),
        detail: d.detail ? d.detail.slice(0, 24) : undefined,
      }));

      const query = buildQueryString({
        studentName: report.studentName ?? '特战学员',
        dateKey: report.dateKey,
        gradeLabel: report.gradeLabel,
        regionLabel: report.regionLabel ?? '',
        editionLabel: report.editionLabel ?? '',
        streakDays: report.streakDays,
        todayMasteredWords: report.todayMasteredWords,
        totalMasteredWords: report.totalMasteredWords ?? report.todayMasteredWords,
        estimatedScore: report.estimatedScore ?? 0,
        completedDimensionsCount: completedCount,
        highlightText: report.highlightText ? report.highlightText.slice(0, 60) : '',
        praiseScript: praiseScript.slice(0, 80),
        dims: JSON.stringify(compactDimensions),
      });

      mp.navigateTo({
        url: `/pages/report/index?${query}`,
        fail: (err) => {
          console.warn('[platformBridge] navigateTo /pages/report/index failed:', err);
        },
      });

      return {
        dispatched: true,
        channel: 'wechat_mp_page',
        copiedText: formatted,
        message: '已打开微信小程序「每日 6 维全科战报」原生分享卡',
      };
    }
  }

  const nativeShareBridge = win?.ApexLexiconNative ?? win?.DeltaLexiconNative;
  if (runtime === 'native_app' && nativeShareBridge?.shareReport) {
    nativeShareBridge.shareReport(
      JSON.stringify({
        title: shareTitle,
        text: formatted,
        report,
      }),
    );
    return {
      dispatched: true,
      channel: 'native_share',
      copiedText: formatted,
      message: '已调起 App 原生分享面板',
    };
  }

  const copied = await copyTextToClipboard(formatted);
  return {
    dispatched: copied,
    channel: copied ? 'web_clipboard' : 'fallback',
    copiedText: formatted,
    message: copied
      ? '战报已复制到剪贴板，可直接粘贴发送给微信家庭群'
      : '请手动复制下方战报内容发送至微信',
  };
}

/**
 * Triggers light / medium / heavy tactile feedback across Web, WeChat Mini-Program,
 * and future Native App wrappers safely without throwing in unsupported environments.
 */
export function triggerHaptic(style: HapticStyle = 'light'): boolean {
  const runtime = detectPlatform();
  const win = getBridgeWindow();

  const nativeHapticBridge = win?.ApexLexiconNative ?? win?.DeltaLexiconNative;
  if (runtime === 'native_app' && nativeHapticBridge?.triggerHaptic) {
    try {
      nativeHapticBridge.triggerHaptic(style);
      return true;
    } catch {
      return false;
    }
  }

  if (runtime === 'wechat_mp') {
    postToMiniProgram({ type: 'haptic', style });
  }

  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    const duration = style === 'heavy' ? 35 : style === 'medium' ? 20 : 10;
    try {
      return navigator.vibrate(duration);
    } catch {
      return false;
    }
  }

  return false;
}

/**
 * Reads and clears a payment confirmation returned by WeChat Mini-Program `/pages/pay/index`
 * via URL parameters (`?payStatus=success&payOrderId=...&payPlanId=...&payMode=sandbox`).
 */
export function consumeMiniProgramPayCallback(): MiniProgramPayCallback | null {
  const status = getQueryParam('payStatus');
  const orderId = getQueryParam('payOrderId');
  const planId = getQueryParam('payPlanId');

  if (
    (status !== 'success' && status !== 'cancel' && status !== 'fail') ||
    !orderId ||
    !planId
  ) {
    return null;
  }

  const modeRaw = getQueryParam('payMode');
  const mode: 'live' | 'sandbox' = modeRaw === 'live' ? 'live' : 'sandbox';
  const transactionId = getQueryParam('payTxId') ?? undefined;
  const tsRaw = Number(getQueryParam('payTs') || Date.now());
  const timestamp = Number.isFinite(tsRaw) && tsRaw > 0 ? tsRaw : Date.now();

  const win = getBridgeWindow();
  if (win?.history?.replaceState && win.location) {
    try {
      const url = new URL(win.location.href);
      url.searchParams.delete('payStatus');
      url.searchParams.delete('payOrderId');
      url.searchParams.delete('payPlanId');
      url.searchParams.delete('payMode');
      url.searchParams.delete('payTxId');
      url.searchParams.delete('payTs');
      win.history.replaceState({}, '', url.toString());
    } catch {
      // Non-fatal if URL rewrite is restricted
    }
  }

  return {
    status,
    orderId,
    planId,
    mode,
    transactionId,
    timestamp,
  };
}

// Automatically expose `data-platform` and WeChat capsule safe-area CSS vars on browser load.
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  applyPlatformDocumentAttributes();
}

