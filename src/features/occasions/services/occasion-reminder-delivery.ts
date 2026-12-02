import { resolveOccasionDate } from "@/lib/occasions/dates";

/** A reminder that is due on a specific Cairo day, ready to become a push delivery. */
export type DueOccasionReminder = {
  occasionSlug: string;
  daysBefore: number;
  titleAr: string;
  bodyAr: string | null;
  remindOn: string;
  scheduledAt: string;
};

export type OccasionDeliverySource = {
  slug: string;
  title_ar: string;
  hijri_month: number | null;
  hijri_day: number | null;
  gregorian_date: string | null;
  occasion_reminders: Array<{
    days_before: number;
    title_ar: string;
    body_ar: string | null;
    is_enabled: boolean;
  }>;
};

const OCCASION_TIME_ZONE = "Africa/Cairo";
const DELIVERY_HOUR_CAIRO = 9;

/** The Cairo calendar day, which is the day every other reminder surface uses. */
export function cairoDay(now: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: OCCASION_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

/**
 * Reminders whose own day is today in Cairo, with the fixed 09:00 Cairo delivery slot.
 * The slot is a stable timestamp so the queue's unique key can dedupe a second planning
 * pass on the same day, and so a late planning pass does not move an already-queued push.
 */
export function resolveDueOccasionReminders(
  occasions: OccasionDeliverySource[],
  now: Date,
): DueOccasionReminder[] {
  const today = cairoDay(now);
  const due: DueOccasionReminder[] = [];
  for (const occasion of occasions) {
    const resolved = resolveOccasionDate(
      occasion.gregorian_date
        ? { kind: "gregorian", date: occasion.gregorian_date }
        : occasion.hijri_month
          ? { kind: "hijri", hijriMonth: occasion.hijri_month, hijriDay: occasion.hijri_day }
          : { kind: "hijri", hijriMonth: 0, hijriDay: null },
      now,
    );
    if (!resolved.date) continue;
    const occasionDay = new Date(`${resolved.date}T00:00:00Z`).getTime();
    for (const reminder of occasion.occasion_reminders ?? []) {
      if (reminder.is_enabled !== true) continue;
      const daysBefore = Number(reminder.days_before);
      if (!Number.isInteger(daysBefore) || daysBefore < 0 || daysBefore > 30) continue;
      const remindOn = new Date(occasionDay - daysBefore * 86_400_000).toISOString().slice(0, 10);
      if (remindOn !== today) continue;
      due.push({
        occasionSlug: occasion.slug,
        daysBefore,
        titleAr: reminder.title_ar,
        bodyAr: reminder.body_ar,
        remindOn,
        scheduledAt: cairoDeliverySlot(remindOn),
      });
    }
  }
  return due.sort((left, right) => left.occasionSlug.localeCompare(right.occasionSlug));
}

/**
 * 09:00 Cairo on the reminder's own day, as an absolute timestamp.
 * Cairo has observed DST again since 2023, so the offset is derived, never assumed.
 */
export function cairoDeliverySlot(remindOn: string): string {
  const utcGuess = Date.parse(`${remindOn}T${String(DELIVERY_HOUR_CAIRO).padStart(2, "0")}:00:00Z`);
  const offsetMinutes = cairoOffsetMinutes(new Date(utcGuess));
  return new Date(utcGuess - offsetMinutes * 60_000).toISOString();
}

function cairoOffsetMinutes(at: Date): number {
  const formatted = new Intl.DateTimeFormat("en-US", {
    timeZone: OCCASION_TIME_ZONE,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(at);
  const value = (type: string) => Number(formatted.find((part) => part.type === type)?.value ?? 0);
  const asUtc = Date.UTC(value("year"), value("month") - 1, value("day"), value("hour") % 24, value("minute"));
  return Math.round((asUtc - at.getTime()) / 60_000);
}
