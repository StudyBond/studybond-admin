import { describe, expect, it } from "vitest";
import { clockAt, paceText, premiumWeekNaira, readAmount, readDailyCredits, saveSummary, sparkCalc, type CalcInput } from "./spark-calc";

const JAMB = { code: "JAMB", name: "JAMB UTME", priceNaira: 4000, durationMonths: 6 };
const UI = { code: "UI", name: "UI Post-UTME", priceNaira: 5000, durationMonths: 5 };

/* The mockup's own numbers: $0.0013 an answer, ₦1,400, limits $1.00 and
   $0.15, $0.42 spent by 2:15 pm, a $5 balance. */
const mockup = (over: Partial<CalcInput> = {}): CalcInput => ({
  savedPlatform: 1,
  savedStudent: 0.15,
  platform: 1,
  student: 0.2,
  savedDaily: 5,
  daily: 5,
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

  it("prices bought credits from the cheapest pack it is given", () => {
    expect(sparkCalc(mockup({ cheapestCreditNaira: 10 })).one.paid.now).toBe("₦1,150+");
  });

  it("fills the Whole platform table, and unchanged rows are not marked", () => {
    const { all } = sparkCalc(mockup());
    expect(all.limit).toEqual({ now: "$1.00 · ₦1,400", next: "$1.00 · ₦1,400", changed: false });
    expect(all.answers.now).toBe("About 769");
    expect(all.premium.now).toBe("About 154");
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
      savedDaily: 5,
      daily: 8,
      spentTodayUsd: 0.42,
      savedRate: { overridePerUsd: null, marketPerUsd: 1387 },
      nextOverride: 1600,
    });
    expect(summary.platform).toBe("$1.00 → $0.40");
    expect(summary.student).toBe("No change, $0.15");
    expect(summary.daily).toBe("5 → 8");
    expect(summary.rate).toBe("Market rate → ₦1,600 (your own)");
    expect(summary.warning).toContain("$0.42");
    expect(saveSummary({ ...{ savedPlatform: 1, savedStudent: 0.15, platform: 2, student: 0.15, savedDaily: 5, daily: 5, spentTodayUsd: 0.42 }, savedRate: { overridePerUsd: null, marketPerUsd: null }, nextOverride: null }).warning).toBeNull();
  });

  it("reads daily credits only as a whole number from 1 to 20", () => {
    expect(["1", " 8 ", "20"].map(readDailyCredits)).toEqual([1, 8, 20]);
    for (const bad of ["", "0", "21", "2.5", "-5", "1e1", "five"]) expect(readDailyCredits(bad), bad).toBeNull();
  });

  it("uses the saved credits for Now and the typed ones for With your numbers", () => {
    const calc = sparkCalc(mockup({ savedDaily: 5, daily: 10 }));
    expect(calc.one.free).toEqual({ now: "₦9.10 a day", next: "₦18.20 a day", changed: true });
    expect(calc.all.premium).toEqual({ now: "About 154", next: "About 77", changed: true });
    expect(calc.dailyCredits).toBe(10);
    expect(calc.dailyCreditsCost).toBe("₦18.20");
    expect(calc.dailyCreditsWeekCost).toBe("₦127");
  });

  it("never shows NaN or Infinity for wrong or empty credits", () => {
    for (const costPerAnswerUsd of [0.0013, null]) {
      const calc = sparkCalc(mockup({ daily: null, costPerAnswerUsd }));
      expect(calc.one.free.next).toBe("Type 1 to 20");
      expect(calc.all.premium.next).toBe("Type 1 to 20");
      expect(JSON.stringify(calc)).not.toMatch(/NaN|Infinity/);
    }
  });

  it("warns when the free credits cost more than a student's daily cap", () => {
    const warned = (input: Partial<CalcInput>) => sparkCalc(mockup(input)).warnings.some((w) => w.text.includes("promised"));
    expect(warned({ daily: 20, student: 0.02 })).toBe(true);
    expect(warned({ daily: 20, student: 0.026 })).toBe(false);
    expect(warned({ daily: null, student: 0.001 })).toBe(false);
    expect(sparkCalc(mockup({ daily: 20, student: 0.02 })).freeOverCap).toBe(true);
    expect(sparkCalc(mockup()).freeOverCap).toBe(false);
  });
});
