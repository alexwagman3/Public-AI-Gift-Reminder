import type { Occasion } from "./db";

export const LEAD_DAYS = [7, 3, 1] as const;

/**
 * For a YYYY-MM-DD anniversary or birthday, return how many whole days from
 * `today` until the next occurrence (handles year rollover and Feb 29).
 */
export function daysUntilNextAnnual(
  isoDate: string,
  today: Date = new Date(),
): number {
  const [, monthStr, dayStr] = isoDate.split("-");
  const month = Number(monthStr);
  const day = Number(dayStr);

  const start = new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()),
  );
  let next = new Date(Date.UTC(start.getUTCFullYear(), month - 1, day));
  if (Number.isNaN(next.getTime())) {
    // Feb 29 on a non-leap year — bump to Mar 1.
    next = new Date(Date.UTC(start.getUTCFullYear(), 2, 1));
  }
  if (next < start) {
    next = new Date(Date.UTC(start.getUTCFullYear() + 1, month - 1, day));
    if (Number.isNaN(next.getTime())) {
      next = new Date(Date.UTC(start.getUTCFullYear() + 1, 2, 1));
    }
  }
  const ms = next.getTime() - start.getTime();
  return Math.round(ms / (24 * 60 * 60 * 1000));
}

export function occasionLabel(o: Occasion): string {
  switch (o.kind) {
    case "birthday":
      return "birthday";
    case "anniversary":
      return "anniversary";
    case "just_because":
      return "weekly nudge";
  }
}

/**
 * Decide whether to send today. Returns `null` if not, otherwise the lead time
 * in days (0 for "just_because"). Idempotent: the same occasion only fires
 * once per day, controlled by `last_notified_at`.
 */
export function shouldNotify(
  o: Occasion,
  today: Date = new Date(),
): number | null {
  const todayIso = today.toISOString().slice(0, 10);
  if (o.last_notified_at && o.last_notified_at.slice(0, 10) === todayIso) {
    return null;
  }

  if (o.kind === "just_because") {
    if (o.weekday == null) return null;
    return today.getUTCDay() === o.weekday ? 0 : null;
  }

  if (!o.date) return null;
  const days = daysUntilNextAnnual(o.date, today);
  return (LEAD_DAYS as readonly number[]).includes(days) ? days : null;
}
