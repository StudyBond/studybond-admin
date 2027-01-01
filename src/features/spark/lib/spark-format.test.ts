import { describe, expect, it } from "vitest";
import { lagosDayTimeYear, limitsNote, limitsTitle } from "./spark-format";

const side = (over: Record<string, unknown> = {}) => ({
  daily: 1,
  student: 0.15,
  nairaOverride: null,
  premiumDailyCredits: 5,
  ...over,
});

describe("Lagos times with a year", () => {
  it("adds the year only when it isn't this year in Lagos", () => {
    const now = new Date("2026-12-31T23:30:00.000Z"); // already 2027 in Lagos
    expect(lagosDayTimeYear("2026-12-31T23:10:00.000Z", now)).toBe("1 Jan, 12:10 am");
    expect(lagosDayTimeYear("2026-12-19T18:05:00.000Z", now)).toBe("19 Dec 2026, 7:05 pm");
  });
});

describe("the change log's limit lines", () => {
  it("names a daily credits change", () => {
    const limits = { before: side(), after: side({ premiumDailyCredits: 8 }) };
    expect(limitsNote(limits)).toBe("Daily credits 5 → 8");
    expect(limitsTitle(limits)).toBe("Daily credits changed");
  });

  it("keeps the general title when more than the credits changed", () => {
    expect(limitsTitle({ before: side(), after: side({ premiumDailyCredits: 8, daily: 2 }) })).toBeNull();
    expect(limitsTitle({ before: side(), after: side({ premiumDailyCredits: 8, nairaOverride: 1600 }) })).toBeNull();
    expect(limitsTitle({ before: side(), after: side({ nairaOverride: 1600 }) })).toBe("Naira rate changed");
  });

  it("shows no credits change on older rows", () => {
    for (const premiumDailyCredits of [null, undefined]) {
      const limits = {
        before: side({ premiumDailyCredits }),
        after: side({ premiumDailyCredits, daily: 2 }),
      } as Parameters<typeof limitsNote>[0];
      expect(limitsNote(limits)).toBe("Platform $1.00 → $2.00");
    }
  });
});
