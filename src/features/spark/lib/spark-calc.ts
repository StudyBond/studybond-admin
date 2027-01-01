/**
 * The sums behind the Spending limits tables. Copied from the approved
 * mockup's script (Spark admin page canvas, board Main) so the page shows
 * the same figures the founder signed off.
 *
 * Every figure comes in a Now / With your numbers pair. A pair whose two
 * sides read the same is "same"; one that differs is "changed" and shows
 * amber.
 */

/** What a student pays per credit in the cheapest pack (160 for ₦1,200).
    Used only until the real packs load, or when they can't. */
export const CHEAPEST_PACK_CREDIT_NAIRA = 7.5;
/** The dearest pack (20 for ₦200), used the same way. */
export const DEAREST_PACK_CREDIT_NAIRA = 10;

const DAYS_PER_MONTH = 30.4375;

export const DAILY_CREDITS_MIN = 1;
export const DAILY_CREDITS_MAX = 20;
/** A server too old to send the number always gives this many. */
export const OLD_SERVER_DAILY_CREDITS = 3;

export type Pair = { now: string; next: string; changed: boolean };

export type PremiumPlan = { code: string; name: string; priceNaira: number; durationMonths: number };

export type CalcInput = {
  /** Saved limits, US$ per Lagos day. */
  savedPlatform: number;
  savedStudent: number;
  /** What the admin typed. */
  platform: number;
  student: number;
  /** Premium's free credits a day: the saved number, and the typed one (null when it can't be saved). */
  savedDaily: number;
  daily: number | null;
  nairaPerUsd: number;
  /** Claude Console balance, US$. 0 when not typed. */
  balanceUsd: number;
  /** Real 7-day average; null before Spark has answered anyone. */
  costPerAnswerUsd: number | null;
  spentTodayUsd: number;
  /** Hours since Lagos midnight, for today's pace. */
  hoursToday: number;
  premiumPlans: PremiumPlan[];
  /** What a bought credit costs in the cheapest pack. */
  cheapestCreditNaira?: number;
};

/** Reads a typed amount. "1,400" and "$1.50" both work; nonsense is 0. */
export function readAmount(text: string): number {
  const value = Number.parseFloat(String(text).replace(/[^0-9.]/g, ""));
  return Number.isFinite(value) ? value : 0;
}

/** A whole number from 1 to 20, or null. */
export function readDailyCredits(text: string): number | null {
  if (!/^\s*\d+\s*$/.test(text)) return null;
  const value = Number(text);
  return value >= DAILY_CREDITS_MIN && value <= DAILY_CREDITS_MAX ? value : null;
}

export const dollars = (usd: number) => `$${usd.toFixed(2)}`;
export const wholeNumber = (value: number) => Math.round(value).toLocaleString("en-US");
export const naira = (amount: number) => `₦${wholeNumber(amount)}`;

/** Small sums like the cost of one answer keep their kobo. */
export const nairaExact = (amount: number) => `₦${amount.toFixed(2)}`;

/** A premium plan's price for one week. */
export function premiumWeekNaira(plan: Pick<PremiumPlan, "priceNaira" | "durationMonths">) {
  return plan.priceNaira / ((plan.durationMonths * DAYS_PER_MONTH) / 7);
}

/** "6:42 pm" for a number of hours after midnight. */
export function clockAt(hours: number) {
  let hh = Math.floor(hours);
  let mm = Math.round((hours - hh) * 60);
  if (mm === 60) {
    hh += 1;
    mm = 0;
  }
  const suffix = hh >= 12 && hh < 24 ? "pm" : "am";
  return `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, "0")} ${suffix}`;
}

/** When the platform limit would be reached at today's rate of spending. */
export function paceText(limit: number, spent: number, hoursToday: number) {
  if (limit <= 0) return "Stays off";
  if (spent >= limit) return "At once";
  if (spent <= 0 || hoursToday <= 0) return "Not today";
  const hit = limit / (spent / hoursToday);
  return hit >= 24 ? "Not today" : `About ${clockAt(hit)}`;
}

function pair(format: (value: number) => string, now: number, next: number): Pair {
  const a = format(now);
  const b = format(next);
  return { now: a, next: b, changed: a !== b };
}

function textPair(now: string, next: string): Pair {
  return { now, next, changed: now !== next };
}

export type Warning = { tone: "danger" | "warning" | "info"; text: string };

export function sparkCalc(input: CalcInput) {
  const rate = input.nairaPerUsd > 0 ? input.nairaPerUsd : 1400;
  const cpa = input.costPerAnswerUsd && input.costPerAnswerUsd > 0 ? input.costPerAnswerUsd : null;
  const N = (usd: number) => naira(usd * rate);
  const answers = (usd: number) => (cpa ? `About ${wholeNumber(usd / cpa)}` : "No answers yet");
  const { savedPlatform: sp, savedStudent: ss, platform, student, spentTodayUsd: spent, hoursToday, balanceUsd: bal } = input;
  const { savedDaily, daily, cheapestCreditNaira: creditNaira = CHEAPEST_PACK_CREDIT_NAIRA } = input;
  const dailyPair = (format: (credits: number) => string): Pair =>
    textPair(format(savedDaily), daily === null ? `Type ${DAILY_CREDITS_MIN} to ${DAILY_CREDITS_MAX}` : format(daily));

  const one = {
    cap: pair((x) => `${dollars(x)} · ${N(x)}`, ss, student),
    answers: pair(answers, ss, student),
    paid: pair((x) => (cpa ? `₦${wholeNumber(Math.floor(x / cpa) * creditNaira)}+` : "Not known yet"), ss, student),
    week: pair((x) => N(x * 7), ss, student),
    free: dailyPair((credits) => (cpa ? `${nairaExact(credits * cpa * rate)} a day` : "No answers yet")),
    boards: input.premiumPlans.map((plan) => {
      const week = premiumWeekNaira(plan);
      return {
        code: plan.code,
        name: plan.name,
        weekNaira: week,
        times: pair((x) => `${((x * 7 * rate) / week).toFixed(1)} times`, ss, student),
      };
    }),
  };

  const days = (limit: number) =>
    limit > 0 ? `${(bal / limit).toFixed(1).replace(/\.0$/, "")} days` : "No limit";

  const all = {
    limit: pair((x) => `${dollars(x)} · ${N(x)}`, sp, platform),
    answers: pair(answers, sp, platform),
    premium: textPair(
      cpa ? `About ${wholeNumber(sp / cpa / savedDaily)}` : "No answers yet",
      daily === null ? `Type ${DAILY_CREDITS_MIN} to ${DAILY_CREDITS_MAX}` : cpa ? `About ${wholeNumber(platform / cpa / daily)}` : "No answers yet",
    ),
    capped: textPair(ss > 0 ? String(Math.ceil(sp / ss)) : "No cap", student > 0 ? String(Math.ceil(platform / student)) : "No cap"),
    month: pair((x) => `${N(x * 30)} · ${dollars(x * 30)}`, sp, platform),
    balance: textPair(bal > 0 ? days(sp) : "Type your balance", bal > 0 ? days(platform) : "Type your balance"),
    pace: pair((x) => paceText(x, spent, hoursToday), sp, platform),
  };

  const warnings: Warning[] = [];
  const freeOverCap = cpa !== null && daily !== null && daily * cpa > student;
  if (cpa && daily !== null && freeOverCap) {
    warnings.push({
      tone: "warning",
      text: `Using ${daily} free ${daily === 1 ? "credit" : "credits"} costs about $${(daily * cpa).toFixed(4)}, more than the $${student.toFixed(4)} daily cap for each student, so students would be stopped before using what they were promised.`,
    });
  }
  if (platform > 0 && student >= platform) {
    warnings.push({
      tone: "danger",
      text: "One student could use up the whole platform limit by themselves. Keep the student cap well below the platform limit.",
    });
  }
  if (platform > 0 && spent > 0 && spent < platform && hoursToday > 0 && platform / (spent / hoursToday) < 24) {
    warnings.push({
      tone: "warning",
      text: `At today's pace Spark would switch itself off ${paceText(platform, spent, hoursToday).toLowerCase()} and stay off for everyone until midnight, unless a superadmin switches it back on.`,
    });
  }
  if (platform > 0 && spent >= platform) {
    warnings.push({
      tone: "warning",
      text: `Today's spend (${dollars(spent)}) is already at or above ${dollars(platform)}, so Spark would switch off on the next answer.`,
    });
  }
  if (platform > 0 && bal > 0 && bal / platform < 7) {
    warnings.push({
      tone: "info",
      text: `If the limit is reached every day, your ${dollars(bal)} runs out in ${days(platform)}. When the balance is empty every answer fails and students see "Spark is resting", so top up before then.`,
    });
  }
  if (platform === 0) {
    warnings.push({ tone: "info", text: "A limit of $0 keeps Spark off for everyone." });
  }

  return {
    one,
    all,
    warnings,
    costEach: cpa ? `$${cpa.toFixed(4)} (${nairaExact(cpa * rate)})` : "not known yet",
    costEachNaira: cpa ? nairaExact(cpa * rate) : null,
    /* For the sentence under the table: the typed number, or the saved one while the field can't be saved. */
    dailyCredits: daily ?? savedDaily,
    freeOverCap,
    dailyCreditsCost: cpa ? nairaExact((daily ?? savedDaily) * cpa * rate) : null,
    dailyCreditsWeekCost: cpa ? naira((daily ?? savedDaily) * 7 * cpa * rate) : null,
  };
}

/** The save dialog's lines and its warning. */
export function saveSummary(input: {
  savedPlatform: number;
  savedStudent: number;
  platform: number;
  student: number;
  /** Null when the server has no such setting. */
  savedDaily: number | null;
  daily: number | null;
  spentTodayUsd: number;
  savedRate: { overridePerUsd: number | null; marketPerUsd: number | null };
  nextOverride: number | null;
}) {
  const line = (before: number, after: number) => (before === after ? `No change, ${dollars(before)}` : `${dollars(before)} → ${dollars(after)}`);
  const rateText = (override: number | null) => (override ? `₦${wholeNumber(override)} (your own)` : "Market rate");
  const rateChanged = input.savedRate.overridePerUsd !== input.nextOverride;
  const { savedDaily, daily } = input;
  return {
    daily:
      savedDaily === null || daily === null ? null : savedDaily === daily ? `No change, ${savedDaily}` : `${savedDaily} → ${daily}`,
    platform: line(input.savedPlatform, input.platform),
    student: line(input.savedStudent, input.student),
    rate: rateChanged
      ? `${rateText(input.savedRate.overridePerUsd)} → ${rateText(input.nextOverride)}`
      : `No change, ${rateText(input.nextOverride)}`,
    warning:
      input.platform <= input.spentTodayUsd && input.platform !== input.savedPlatform
        ? `Today's spend is already ${dollars(input.spentTodayUsd)}, so Spark switches off for everyone on the next answer.`
        : null,
  };
}
