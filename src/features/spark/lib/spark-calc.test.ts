import { describe, expect, it } from "vitest";
import { clockAt, paceText, premiumWeekNaira, readAmount, saveSummary, sparkCalc, type CalcInput } from "./spark-calc";

const JAMB = { code: "JAMB", name: "JAMB UTME", priceNaira: 4000, durationMonths: 6 };
const UI = { code: "UI", name: "UI Post-UTME", priceNaira: 5000, durationMonths: 5 };

/* The mockup's own numbers: $0.0013 an answer, ₦1,400, limits $1.00 and
   $0.15, $0.42 spent by 2:15 pm, a $5 balance. */
const mockup = (over: Partial<CalcInput> = {}): CalcInput => ({
  savedPlatform: 1,
  savedStudent: 0.15,
  platform: 1,
  student: 0.2,
  nairaPerUsd: 1400,
  balanceUsd: 5,
  costPerAnswerUsd: 0.0013,
  spentTodayUsd: 0.42,
  hoursToday: 14.25,
  premiumPlans: [JAMB, UI],
  ...over,
});

describe("Spark limits calculator", () => {
  it("reads typed amounts the way admins type them", () => {
    expect(readAmount("1,400")).toBe(1400);
    expect(readAmount("$1.50")).toBe(1.5);
    expect(readAmount("abc")).toBe(0);
  });

  it("gives a premium week as the mockup does: JAMB ₦153, UI ₦230", () => {
    expect(Math.round(premiumWeekNaira(JAMB))).toBe(153);
    expect(Math.round(premiumWeekNaira(UI))).toBe(230);
  });

  it("fills the One student table with Now and With your numbers", () => {
    const { one } = sparkCalc(mockup());
    expect(one.cap).toEqual({ now: "$0.15 · ₦210", next: "$0.20 · ₦280", changed: true });
    expect(one.answers).toEqual({ now: "About 115", next: "About 154", changed: true });
    expect(one.paid.now).toBe("₦863+");
    expect(one.week.now).toBe("₦1,470");
    expect(one.boards.map((board) => board.times.now)).toEqual(["9.6 times", "6.4 times"]);
  });

  it("fills the Whole platform table, and unchanged rows are not marked", () => {
    const { all } = sparkCalc(mockup());
    expect(all.limit).toEqual({ now: "$1.00 · ₦1,400", next: "$1.00 · ₦1,400", changed: false });
    expect(all.answers.now).toBe("About 769");
    expect(all.premium.now).toBe("About 256");
    expect(all.capped).toEqual({ now: "7", next: "5", changed: true });
    expect(all.month.now).toBe("₦42,000 · $30.00");
    expect(all.balance.now).toBe("5 days");
    expect(all.pace.now).toBe("Not today");
  });

  it("works out today's pace", () => {
    expect(paceText(0.5, 0.42, 14.25)).toBe("About 4:58 pm");
    expect(paceText(0.4, 0.42, 14.25)).toBe("At once");
    expect(paceText(0, 0.42, 14.25)).toBe("Stays off");
    expect(paceText(1, 0, 3)).toBe("Not today");
    expect(clockAt(18.7)).toBe("6:42 pm");
    expect(clockAt(0.5)).toBe("12:30 am");
  });

  it("warns the way the mockup does", () => {
    const tones = (input: Partial<CalcInput>) => sparkCalc(mockup(input)).warnings.map((warning) => warning.tone);
    expect(tones({ student: 1.2 })).toContain("danger");
    expect(tones({ platform: 0.5 })).toContain("warning");
    expect(sparkCalc(mockup({ platform: 0.4 })).warnings.some((w) => w.text.includes("already at or above $0.40"))).toBe(true);
    expect(tones({})).toContain("info");
    expect(sparkCalc(mockup({ platform: 0 })).warnings.some((w) => w.text === "A limit of $0 keeps Spark off for everyone.")).toBe(true);
    expect(tones({ balanceUsd: 100 })).toEqual([]);
  });

  it("says so before Spark has answered anyone", () => {
    const calc = sparkCalc(mockup({ costPerAnswerUsd: null }));
    expect(calc.one.answers.now).toBe("No answers yet");
    expect(calc.costEach).toBe("not known yet");
  });

  it("the save dialog shows before → after and warns when the new limit is already spent", () => {
    const summary = saveSummary({
      savedPlatform: 1,
      savedStudent: 0.15,
      platform: 0.4,
      student: 0.15,
      spentTodayUsd: 0.42,
      savedRate: { overridePerUsd: null, marketPerUsd: 1387 },
      nextOverride: 1600,
    });
    expect(summary.platform).toBe("$1.00 → $0.40");
    expect(summary.student).toBe("No change, $0.15");
    expect(summary.rate).toBe("Market rate → ₦1,600 (your own)");
    expect(summary.warning).toContain("$0.42");
    expect(saveSummary({ ...{ savedPlatform: 1, savedStudent: 0.15, platform: 2, student: 0.15, spentTodayUsd: 0.42 }, savedRate: { overridePerUsd: null, marketPerUsd: null }, nextOverride: null }).warning).toBeNull();
  });
});
