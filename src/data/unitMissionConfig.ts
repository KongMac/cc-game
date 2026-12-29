/**
 * Ultra-lightweight (<2 KB) Unit Mission time-limit & draft-status reader.
 * Intentionally has ZERO runtime imports from `unitFullMissionEngine.ts` or any exam bank
 * so `App.tsx`, `ParentDashboard.tsx`, and lobby banners stay completely out of `exam-banks`!
 */

import type { SectorId } from '../types/game';

export const UNIT_MISSION_TIME_LIMIT_OPTIONS = [45, 60, 90] as const;
export type UnitMissionTimeLimitMin = (typeof UNIT_MISSION_TIME_LIMIT_OPTIONS)[number];

export const UNIT_MISSION_TIME_LIMIT_KEY_PREFIX = 'apex_unit_mission_time_min_v1_';
export const UNIT_MISSION_DRAFT_KEY_PREFIX = 'apex_unit_mission_draft_v1_';

const LEGACY_SHARED_TIME_LIMIT_KEY = 'apex_unit_mission_time_min_v1';
const DEFAULT_TIME_LIMIT_MIN: UnitMissionTimeLimitMin = 60;
const VALID_SECTORS: readonly SectorId[] = ['G7', 'U1', 'U2', 'U3', 'U4', 'U5', 'U6', 'U7', 'U8'];

export interface UnitMissionDraftStatus {
  hasDraft: boolean;
  answeredCount: number;
  totalCount: number;
  remainingSec: number;
  currentSectionIndex: number;
}

function sanitizeAccountId(accountId?: string): string {
  return (accountId || 'default').trim().toLowerCase() || 'default';
}

function normalizeSectorId(sectorId?: string | SectorId): SectorId {
  const upper = String(sectorId || 'U1')
    .trim()
    .toUpperCase();
  return (VALID_SECTORS as readonly string[]).includes(upper) ? (upper as SectorId) : 'U1';
}

function normalizeTimeLimitMin(min: number): UnitMissionTimeLimitMin {
  if (min === 45 || min === 60 || min === 90) return min;
  if (!Number.isFinite(min)) return DEFAULT_TIME_LIMIT_MIN;
  if (min <= 52) return 45;
  if (min <= 75) return 60;
  return 90;
}

export function loadUnitMissionTimeLimitMin(accountId?: string): number {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_TIME_LIMIT_MIN;
    if (accountId) {
      const perAccountRaw = localStorage.getItem(
        `${UNIT_MISSION_TIME_LIMIT_KEY_PREFIX}${sanitizeAccountId(accountId)}`
      );
      if (perAccountRaw) return normalizeTimeLimitMin(Number(perAccountRaw));
    }
    const sharedRaw = localStorage.getItem(LEGACY_SHARED_TIME_LIMIT_KEY);
    if (sharedRaw) return normalizeTimeLimitMin(Number(sharedRaw));
    return DEFAULT_TIME_LIMIT_MIN;
  } catch {
    return DEFAULT_TIME_LIMIT_MIN;
  }
}

export function saveUnitMissionTimeLimitMin(accountId: string, minutes: number): void;
export function saveUnitMissionTimeLimitMin(minutes: number): void;
export function saveUnitMissionTimeLimitMin(
  accountIdOrMinutes: string | number,
  minutes?: number
): void {
  const isLegacySingleArg = typeof accountIdOrMinutes === 'number';
  const safeMin = normalizeTimeLimitMin(
    isLegacySingleArg ? accountIdOrMinutes : (minutes ?? DEFAULT_TIME_LIMIT_MIN)
  );
  try {
    if (typeof localStorage === 'undefined') return;
    if (!isLegacySingleArg && accountIdOrMinutes) {
      localStorage.setItem(
        `${UNIT_MISSION_TIME_LIMIT_KEY_PREFIX}${sanitizeAccountId(accountIdOrMinutes)}`,
        String(safeMin)
      );
    }
    // Keep legacy shared key synced so unitFullMissionEngine.ts reads the exact same limit
    localStorage.setItem(LEGACY_SHARED_TIME_LIMIT_KEY, String(safeMin));
  } catch {
    // Ignore storage quota / private mode restrictions
  }
}

export function getUnitMissionDraftStatus(
  accountId: string,
  sectorId: SectorId
): UnitMissionDraftStatus | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const key = `${UNIT_MISSION_DRAFT_KEY_PREFIX}${sanitizeAccountId(accountId)}_${normalizeSectorId(sectorId)}`;
    const raw = localStorage.getItem(key);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as {
      paper?: {
        timeLimitSec?: number;
        sections?: Array<{ items?: unknown[] }>;
      };
      answers?: Record<string, unknown>;
      currentSectionIdx?: number;
      elapsedSec?: number;
    } | null;

    if (!parsed || !parsed.paper || !Array.isArray(parsed.paper.sections) || parsed.paper.sections.length !== 6) {
      return null;
    }

    const totalFromPaper = parsed.paper.sections.reduce(
      (sum, sec) => sum + (Array.isArray(sec?.items) ? sec.items.length : 0),
      0
    );
    const totalCount = totalFromPaper > 0 ? totalFromPaper : 41;
    const answeredCount =
      parsed.answers && typeof parsed.answers === 'object'
        ? Object.keys(parsed.answers).length
        : 0;
    const timeLimitSec =
      typeof parsed.paper.timeLimitSec === 'number' && Number.isFinite(parsed.paper.timeLimitSec)
        ? parsed.paper.timeLimitSec
        : loadUnitMissionTimeLimitMin(accountId) * 60;
    const elapsedSec =
      typeof parsed.elapsedSec === 'number' && Number.isFinite(parsed.elapsedSec)
        ? Math.max(0, Math.floor(parsed.elapsedSec))
        : 0;
    const currentSectionIndex =
      typeof parsed.currentSectionIdx === 'number' && Number.isFinite(parsed.currentSectionIdx)
        ? Math.max(0, Math.min(5, Math.floor(parsed.currentSectionIdx)))
        : 0;

    return {
      hasDraft: true,
      answeredCount: Math.min(totalCount, answeredCount),
      totalCount,
      remainingSec: Math.max(0, Math.round(timeLimitSec - elapsedSec)),
      currentSectionIndex,
    };
  } catch {
    return null;
  }
}
