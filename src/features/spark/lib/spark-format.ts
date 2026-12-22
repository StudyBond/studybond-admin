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
