/**
 * Staggered idle-time chunk prefetcher (v22 Fast-Boot Architecture).
 * Silently pre-warms lazy route & modal chunks 600ms apart during browser idle slices
 * so tapping tabs/modals feels instantaneous without competing with active user interaction.
 */

export type ChunkPrefetchStage = 'login' | 'lobby';

interface PrefetchEntry {
  key: string;
  load: () => Promise<unknown>;
}

const PREFETCH_QUEUES: Record<ChunkPrefetchStage, PrefetchEntry[]> = {
  login: [
    // Warm only the lightweight lobby shell during idle time on login; 3D engine loads cleanly on entry.
    { key: 'WordBreakthrough', load: () => import('../components/WordBreakthrough') },
  ],
  lobby: [
    // Keep all non-lobby routes (WritingStudio/exam-banks ~486KB, parametricGrammarEngine ~193KB, Roam3D ~160KB,
    // ParentDashboard ~168KB) strictly on-demand via React.lazy so 3D Range boot has 0 JS parse or bandwidth contention!
  ],
};

const INITIAL_DELAY_MS: Record<ChunkPrefetchStage, number> = {
  login: 2200,
  lobby: 5200,
};

const STAGGER_MS = 1600;
const prefetchedKeys = new Set<string>();
const scheduledStages = new Set<ChunkPrefetchStage>();

function shouldSkipForDataSaver(): boolean {
  try {
    if (typeof navigator === 'undefined') return false;
    const nav = navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    };
    if (nav.connection?.saveData) return true;
    const eff = nav.connection?.effectiveType;
    if (eff === 'slow-2g' || eff === '2g') return true;
  } catch {
    // Ignore unsupported Network Information API
  }
  return false;
}

function runOnIdle(fn: () => void): void {
  if (typeof window === 'undefined') return;
  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  if (typeof win.requestIdleCallback === 'function') {
    win.requestIdleCallback(fn, { timeout: 2500 });
  } else {
    window.setTimeout(fn, 180);
  }
}

/**
 * Schedules deduplicated, idle-time staggered chunk prefetching for the given stage.
 * Safe to call repeatedly inside `useEffect`; each stage and chunk key runs at most once.
 */
export function scheduleSmartChunkPrefetch(stage: ChunkPrefetchStage): void {
  if (typeof window === 'undefined') return;
  if (scheduledStages.has(stage)) return;
  if (shouldSkipForDataSaver()) return;
  scheduledStages.add(stage);

  const queue = PREFETCH_QUEUES[stage] || [];
  let delayOffset = INITIAL_DELAY_MS[stage] ?? 2000;

  for (const item of queue) {
    if (prefetchedKeys.has(item.key)) continue;
    const scheduledDelay = delayOffset;
    delayOffset += STAGGER_MS;

    window.setTimeout(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (prefetchedKeys.has(item.key)) return;
      runOnIdle(() => {
        if (prefetchedKeys.has(item.key)) return;
        prefetchedKeys.add(item.key);
        item.load().catch(() => {
          // Allow retry if transient offline error occurred
          prefetchedKeys.delete(item.key);
        });
      });
    }, scheduledDelay);
  }
}

/** Resets deduplication sets (test-only helper). */
export function resetSmartChunkPrefetchForTests(): void {
  prefetchedKeys.clear();
  scheduledStages.clear();
}
