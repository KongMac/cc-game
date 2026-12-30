/**
 * Cross-browser Fullscreen API utility with graceful CSS pseudo-fullscreen fallback.
 *
 * Supports standard Fullscreen API + legacy webkit/ms vendor prefixes,
 * automatically synchronizes `is-app-fullscreen` / `is-stage-fullscreen` classes,
 * and falls back cleanly when native fullscreen is unavailable or blocked
 * (e.g. iOS Safari, WeChat Mini-Program webviews, or sandboxed iframes).
 */

interface VendorDocument extends Document {
  webkitFullscreenEnabled?: boolean;
  msFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
  msFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  msExitFullscreen?: () => Promise<void> | void;
}

interface VendorHTMLElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
  msRequestFullscreen?: () => Promise<void> | void;
}

export type FullscreenChangeListener = (isFullscreen: boolean) => void;

export const APP_FULLSCREEN_CLASS = 'is-app-fullscreen';
export const STAGE_FULLSCREEN_CLASS = 'is-stage-fullscreen';

let fallbackActive = false;
let fallbackTargetEl: HTMLElement | null = null;
let activeStageEl: HTMLElement | null = null;
const fallbackListeners = new Set<FullscreenChangeListener>();
let escapeBound = false;

function hasDom(): boolean {
  return typeof document !== 'undefined' && typeof window !== 'undefined';
}

function getVendorDocument(): VendorDocument | null {
  if (!hasDom()) return null;
  return document as VendorDocument;
}

/**
 * Returns the currently active native fullscreen element, if any.
 */
export function getFullscreenElement(): Element | null {
  const doc = getVendorDocument();
  if (!doc) return null;
  return (
    doc.fullscreenElement ??
    doc.webkitFullscreenElement ??
    doc.msFullscreenElement ??
    null
  );
}

/**
 * Checks whether the browser supports the native Fullscreen API for the given element
 * (defaults to `document.documentElement`).
 */
export function isFullscreenSupported(el?: HTMLElement | null): boolean {
  const doc = getVendorDocument();
  if (!doc) return false;

  const target = (el ?? doc.documentElement) as VendorHTMLElement | null;
  if (!target) return false;

  const hasRequestMethod =
    typeof target.requestFullscreen === 'function' ||
    typeof target.webkitRequestFullscreen === 'function' ||
    typeof target.msRequestFullscreen === 'function';

  if (!hasRequestMethod) return false;

  const enabled =
    doc.fullscreenEnabled ??
    doc.webkitFullscreenEnabled ??
    doc.msFullscreenEnabled;

  // Some browsers omit *FullscreenEnabled even when requestFullscreen works
  return enabled !== false;
}

/**
 * Returns true if either native fullscreen OR graceful CSS fallback fullscreen is active.
 */
export function isInFullscreen(): boolean {
  return Boolean(getFullscreenElement()) || fallbackActive;
}

function syncFullscreenClasses(active: boolean, targetEl?: HTMLElement | null): void {
  if (!hasDom()) return;
  const root = document.documentElement;
  root.classList.toggle(APP_FULLSCREEN_CLASS, active);

  if (!active) {
    if (activeStageEl) {
      activeStageEl.classList.remove(STAGE_FULLSCREEN_CLASS);
      activeStageEl = null;
    }
    if (fallbackTargetEl) {
      fallbackTargetEl.classList.remove(STAGE_FULLSCREEN_CLASS);
      fallbackTargetEl = null;
    }
    return;
  }

  if (targetEl && targetEl !== root) {
    if (activeStageEl && activeStageEl !== targetEl) {
      activeStageEl.classList.remove(STAGE_FULLSCREEN_CLASS);
    }
    targetEl.classList.add(STAGE_FULLSCREEN_CLASS);
    activeStageEl = targetEl;
  }
}

function notifyFallbackListeners(active: boolean): void {
  fallbackListeners.forEach((listener) => {
    try {
      listener(active);
    } catch {
      // Isolate listener errors
    }
  });
}

function handleFallbackEscape(event: KeyboardEvent): void {
  if (event.key === 'Escape' && fallbackActive) {
    void exitFullscreen();
  }
}

function bindFallbackEscape(): void {
  if (!hasDom() || escapeBound) return;
  window.addEventListener('keydown', handleFallbackEscape);
  escapeBound = true;
}

function unbindFallbackEscape(): void {
  if (!hasDom() || !escapeBound) return;
  window.removeEventListener('keydown', handleFallbackEscape);
  escapeBound = false;
}

function enterCssFallback(target: HTMLElement): boolean {
  fallbackActive = true;
  fallbackTargetEl = target !== document.documentElement ? target : null;
  syncFullscreenClasses(true, target);
  bindFallbackEscape();
  notifyFallbackListeners(true);
  // Trigger a resize tick so WebGL / canvas stages refit immediately
  window.dispatchEvent(new Event('resize'));
  return true;
}

function exitCssFallback(): void {
  if (!fallbackActive) return;
  fallbackActive = false;
  unbindFallbackEscape();
  syncFullscreenClasses(false);
  notifyFallbackListeners(false);
  window.dispatchEvent(new Event('resize'));
}

function dispatchFullscreenResize(): void {
  if (!hasDom()) return;
  window.dispatchEvent(new Event('resize'));
  window.requestAnimationFrame(() => {
    window.dispatchEvent(new Event('resize'));
  });
}

/**
 * Requests fullscreen for `el` (or `document.documentElement` when omitted).
 * Gracefully falls back to CSS viewport fullscreen if the native API is unavailable or blocked.
 * Resolves to the resulting fullscreen state (`true` when active).
 */
export async function enterFullscreen(el?: HTMLElement | null): Promise<boolean> {
  const doc = getVendorDocument();
  if (!doc) return false;

  const target = (el ?? doc.documentElement) as VendorHTMLElement | null;
  if (!target) return false;

  if (isFullscreenSupported(target)) {
    try {
      if (typeof target.requestFullscreen === 'function') {
        await target.requestFullscreen();
      } else if (typeof target.webkitRequestFullscreen === 'function') {
        await target.webkitRequestFullscreen();
      } else if (typeof target.msRequestFullscreen === 'function') {
        await target.msRequestFullscreen();
      }
      fallbackActive = false;
      syncFullscreenClasses(true, target);
      dispatchFullscreenResize();
      return true;
    } catch {
      // Blocked by browser policy / sandboxed iframe / iOS WebView -> graceful CSS fallback
      return enterCssFallback(target);
    }
  }

  return enterCssFallback(target);
}

/**
 * Exits native fullscreen and/or CSS fallback fullscreen.
 * Resolves to the resulting fullscreen state (`false` when exited).
 */
export async function exitFullscreen(): Promise<boolean> {
  const doc = getVendorDocument();
  if (!doc) return false;

  const nativeEl = getFullscreenElement();
  if (nativeEl) {
    try {
      if (typeof doc.exitFullscreen === 'function') {
        await doc.exitFullscreen();
      } else if (typeof doc.webkitExitFullscreen === 'function') {
        await doc.webkitExitFullscreen();
      } else if (typeof doc.msExitFullscreen === 'function') {
        await doc.msExitFullscreen();
      }
    } catch {
      // Ignore exit errors and still clear classes
    }
  }

  if (fallbackActive) {
    exitCssFallback();
  } else {
    syncFullscreenClasses(false);
    dispatchFullscreenResize();
  }

  return isInFullscreen();
}

/**
 * Toggles fullscreen on `el` (defaults to `document.documentElement`).
 * Resolves to `true` if now in fullscreen, `false` otherwise.
 */
export async function toggleFullscreen(el?: HTMLElement | null): Promise<boolean> {
  if (isInFullscreen()) {
    return exitFullscreen();
  }
  return enterFullscreen(el);
}

/**
 * Subscribes to fullscreen state changes (both native browser events and CSS fallback transitions).
 * Returns an unsubscribe cleanup function.
 */
export function subscribeFullscreenChange(cb: FullscreenChangeListener): () => void {
  if (!hasDom()) {
    return () => {};
  }

  const handleNativeChange = (): void => {
    const active = isInFullscreen();
    const nativeEl = getFullscreenElement();
    if (!active) {
      fallbackActive = false;
      unbindFallbackEscape();
      syncFullscreenClasses(false);
    } else {
      syncFullscreenClasses(
        true,
        nativeEl instanceof HTMLElement ? nativeEl : fallbackTargetEl
      );
    }
    dispatchFullscreenResize();
    cb(active);
  };

  fallbackListeners.add(cb);
  document.addEventListener('fullscreenchange', handleNativeChange);
  document.addEventListener('webkitfullscreenchange', handleNativeChange);
  document.addEventListener('msfullscreenchange', handleNativeChange);

  return () => {
    fallbackListeners.delete(cb);
    document.removeEventListener('fullscreenchange', handleNativeChange);
    document.removeEventListener('webkitfullscreenchange', handleNativeChange);
    document.removeEventListener('msfullscreenchange', handleNativeChange);
  };
}
