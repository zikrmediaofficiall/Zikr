/**
 * Occasion dates.
 *
 * An occasion is either a one-off Gregorian date or a recurring Hijri month/day. Both need
 * to resolve to the next Gregorian date so a reminder can be scheduled. The conversion uses
 * the runtime's own Umm al-Qura calendar (`islamic-umalqura` in Intl) rather than a table of
 * month lengths, so the Hijri side follows the same calendar the rest of the platform shows.
 */

const HIJRI_FORMATTER = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {
  timeZone: "UTC",
  day: "numeric",
  month: "numeric",
  year: "numeric",
});

export type OccasionDate =
  | { kind: "gregorian"; date: string }
  | { kind: "hijri"; hijriMonth: number; hijriDay: number | null };

export type ResolvedOccasionDate = {
  /** ISO calendar date (YYYY-MM-DD) of the next occurrence, or null when it cannot be resolved. */
  date: string | null;
  /** Whole days from `from` to that date. 0 means today. */
  daysAway: number | null;
};

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function startOfUtcDay(value: Date): Date {
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
}

function hijriParts(date: Date): { year: number; month: number; day: number } | null {
  const parts = HIJRI_FORMATTER.formatToParts(date);
  const pick = (type: string) => {
    const found = parts.find((part) => part.type === type);
    return found ? Number.parseInt(found.value, 10) : Number.NaN;
  };
  const year = pick("year");
  const month = pick("month");
  const day = pick("day");
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null;
  return { year, month, day };
}

/**
 * Next occurrence of a Hijri month/day on or after `from`. Scans at most 400 days, which
 * covers a full Hijri year plus the drift between calendars. A month with no day (for
 * example "Ramadan" without a day) resolves to the first day of that month.
 */
function nextHijriOccurrence(hijriMonth: number, hijriDay: number | null, from: Date): string | null {
  const targetDay = hijriDay ?? 1;
  const start = startOfUtcDay(from);
  for (let offset = 0; offset <= 400; offset += 1) {
    const candidate = new Date(start.getTime() + offset * 86_400_000);
    const parts = hijriParts(candidate);
    if (!parts) return null;
    if (parts.month === hijriMonth && parts.day === targetDay) return toIsoDate(candidate);
  }
  return null;
}

export function resolveOccasionDate(occasion: OccasionDate, from: Date = new Date()): ResolvedOccasionDate {
  const today = startOfUtcDay(from);

  if (occasion.kind === "gregorian") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(occasion.date)) return { date: null, daysAway: null };
    const target = new Date(`${occasion.date}T00:00:00Z`);
    if (Number.isNaN(target.getTime())) return { date: null, daysAway: null };
    const daysAway = Math.round((startOfUtcDay(target).getTime() - today.getTime()) / 86_400_000);
    // A one-off date in the past is not upcoming; report it with a negative distance so the
    // caller can filter rather than showing a stale occasion as if it were ahead.
    return { date: toIsoDate(target), daysAway };
  }

  const date = nextHijriOccurrence(occasion.hijriMonth, occasion.hijriDay, today);
  if (!date) return { date: null, daysAway: null };
  const daysAway = Math.round((new Date(`${date}T00:00:00Z`).getTime() - today.getTime()) / 86_400_000);
  return { date, daysAway };
}
