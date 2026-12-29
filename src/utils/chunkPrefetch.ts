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
    { key: 'WordBreakthrough', load: () => import('../components/WordBreakthrough') },
    { key: 'TacticalRange3D', load: () => import('../game3d/TacticalRange3D') },
  ],
  lobby: [
    { key: 'UnitFullMissionModal', load: () => import('../components/UnitFullMissionModal') },
    { key: 'GrammarEngineLab', load: () => import('../components/GrammarEngineLab') },
    { key: 'HaidianOpsLab', load: () => import('../components/HaidianOpsLab') },
    { key: 'WritingStudio', load: () => import('../components/WritingStudio') },
    { key: 'TacticalRoamArena3D', load: () => import('../game3d/TacticalRoamArena3D') },
    { key: 'ParentDashboard', load: () => import('../components/ParentDashboard') },
  ],
};

const STAGGER_MS = 600;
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
  let delayOffset = 0;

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
