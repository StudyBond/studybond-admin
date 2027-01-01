import type { AdminSparkHistoryItem } from "@/lib/api/types";
import { formatInteger } from "@/lib/utils/format";

/* Times on this page are Lagos times: the limits reset at Lagos midnight. */

const LAGOS = "Africa/Lagos";

/** "6:42 pm" */
export function lagosTime(iso: string) {
  return new Date(iso)
    .toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: LAGOS })
    .toLowerCase();
}

/** "19 Dec, 7:05 pm" */
export function lagosDayTime(iso: string) {
  const day = new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: LAGOS });
  return `${day}, ${lagosTime(iso)}`;
}

/** The same, with the year once it isn't this year: payments are kept for good. */
export function lagosDayTimeYear(iso: string, now = new Date()) {
  const year = (date: Date) => date.toLocaleDateString("en-GB", { year: "numeric", timeZone: LAGOS });
  const then = new Date(iso);
  if (year(then) === year(now)) return lagosDayTime(iso);
  const day = then.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: LAGOS });
  return `${day}, ${lagosTime(iso)}`;
}

/** "Mon 21 Dec" from a "2026-12-21" day key. */
export function dayKeyLabel(key: string) {
  return new Date(`${key}T12:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

/** Hours since Lagos midnight, for today's pace. */
export function hoursSinceLagosMidnight(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
    timeZone: LAGOS,
  }).formatToParts(now);
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? 0);
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? 0);
  return hour + minute / 60;
}

/** "Adaeze N." */
export function shortName(fullName: string | null | undefined) {
  const parts = (fullName ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "An admin";
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.` : parts[0];
}

/** "CO" */
export function initials(fullName: string) {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}

export const usd = (value: number, places = 2) => `$${value.toFixed(places)}`;

type Limits = NonNullable<AdminSparkHistoryItem["limits"]>;

const money = (value: number | null) => (value === null ? "no limit" : usd(value));
const nairaRate = (value: number | null) => (value === null ? "market rate" : `₦${formatInteger(value)}`);

/* Older log rows, and older servers, have no daily credits number. */
const creditsChanged = ({ before, after }: Limits) =>
  typeof before.premiumDailyCredits === "number" &&
  typeof after.premiumDailyCredits === "number" &&
  before.premiumDailyCredits !== after.premiumDailyCredits;

export function limitsNote(limits: Limits) {
  const { before, after } = limits;
  const parts: string[] = [];
  if (creditsChanged(limits)) parts.push(`Daily credits ${before.premiumDailyCredits} → ${after.premiumDailyCredits}`);
  if (before.daily !== after.daily) parts.push(`Platform ${money(before.daily)} → ${money(after.daily)}`);
  if (before.student !== after.student) parts.push(`Student ${money(before.student)} → ${money(after.student)}`);
  if (before.nairaOverride !== after.nairaOverride) parts.push(`Naira rate ${nairaRate(before.nairaOverride)} → ${nairaRate(after.nairaOverride)}`);
  return parts.length ? parts.join(" · ") : "No change";
}

/** A title of its own when only one of these changed, else null. */
export function limitsTitle(limits: Limits) {
  const { before, after } = limits;
  if (before.daily !== after.daily || before.student !== after.student) return null;
  const rate = before.nairaOverride !== after.nairaOverride;
  const credits = creditsChanged(limits);
  if (rate && !credits) return "Naira rate changed";
  if (credits && !rate) return "Daily credits changed";
  return null;
}
