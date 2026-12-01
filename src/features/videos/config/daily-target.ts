/**
 * Single source of truth for the daily video target. The template worker never plans more than
 * MAX_VIDEO_DAILY_TARGET videos per day (raised from 2 to 4 on 2026-12-01 by the owner, Telegram 44995136), so Admin must not accept or show a larger target.
 * Raising it is an explicit decision: change this constant, the workflow DAILY_VIDEO_TARGET and the docs together.
 */
export const MAX_VIDEO_DAILY_TARGET = 4;
export const DEFAULT_VIDEO_DAILY_TARGET = 4;

export function effectiveVideoDailyTarget(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return DEFAULT_VIDEO_DAILY_TARGET;
  return Math.max(1, Math.min(MAX_VIDEO_DAILY_TARGET, Math.trunc(n)));
}
