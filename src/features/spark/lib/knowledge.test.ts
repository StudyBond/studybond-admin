import { createApiErrorFromResponse } from "@/lib/api/errors";
import type { AdminSparkKnowledge, AdminSparkNews, AdminSparkTopic } from "@/lib/api/types";
import { resolveAdminTrail } from "@/lib/navigation/admin-navigation";
import { describe, expect, it } from "vitest";
import {
  cardActions,
  changedLine,
  formButtons,
  isChangedError,
  isNewer,
  lagosToday,
  longDay,
  newsFormFrom,
  newsPayload,
  newsProblems,
  newsState,
  offReason,
  readTab,
  safeHttpsUrl,
  shortDay,
  sortNews,
  sortTopics,
  topicDirty,
  topicDraft,
  topicProblems,
  withTopic,
  type NewsForm,
} from "./knowledge";

const TODAY = "2026-12-29";

const item = (over: Partial<AdminSparkNews>): AdminSparkNews => ({
  id: 1,
  title: "JAMB form",
  fact: "Registration opens in January.",
  boardCode: "JAMB",
  sourceUrl: "https://jamb.gov.ng",
  lastDay: "2027-03-25",
  status: "LIVE",
  ended: false,
  needsCheck: false,
  checkedAt: "2026-12-29T09:00:00.000Z",
  updatedAt: "2026-12-29T09:00:00.000Z",
  updatedBy: null,
  ...over,
});

const topic = (over: Partial<AdminSparkTopic> = {}): AdminSparkTopic => ({
  id: 1,
  slug: "premium",
  title: "Premium",
  body: "It costs {{premium_price}}.",
  position: 1,
  hidden: false,
  updatedAt: "2026-12-29T09:00:00.000Z",
  updatedBy: { id: 2, name: "Ada Obi" },
  ...over,
});

const form = (over: Partial<NewsForm> = {}): NewsForm => ({
  title: "A title",
  fact: "A fact.",
  boardCode: null,
  sourceUrl: "",
  lastDay: TODAY,
  checked: true,
  ...over,
});

describe("dates in Lagos time", () => {
  it("turns the day over at Lagos midnight, an hour before UTC", () => {
    expect(lagosToday(new Date("2026-12-29T22:59:00Z"))).toBe("2026-12-29");
    expect(lagosToday(new Date("2026-12-29T23:00:00Z"))).toBe("2026-12-30");
  });

  it("writes the days as the card shows them", () => {
    expect(shortDay("2026-12-28T23:30:00Z")).toBe("29 Dec 2026");
    expect(longDay("2027-03-25")).toBe("25 March 2027");
  });

  it("says who changed something and when", () => {
    expect(changedLine("2026-12-29T17:05:00Z", { name: "Ada Obi" })).toBe("Changed by Ada Obi on 29 Dec 2026, 6:05 pm");
    expect(changedLine("2026-12-29T17:05:00Z", null)).toBe("Changed on 29 Dec 2026, 6:05 pm");
  });
});

describe("news states and order", () => {
  it("reads each state", () => {
    expect(newsState(item({}), TODAY)).toBe("live");
    expect(newsState(item({ needsCheck: true }), TODAY)).toBe("check");
    expect(newsState(item({ status: "DRAFT", lastDay: "2026-01-01", ended: true }), TODAY)).toBe("draft");
    expect(newsState(item({ status: "TAKEN_OFF" }), TODAY)).toBe("off");
    expect(newsState(item({ ended: true, needsCheck: true }), TODAY)).toBe("off");
  });

  it("keeps an item on through its last day, and off the day after", () => {
    expect(newsState(item({ lastDay: TODAY }), TODAY)).toBe("live");
    expect(newsState(item({ lastDay: "2026-12-28" }), TODAY)).toBe("off");
  });

  it("says why an item is off", () => {
    expect(offReason(item({ status: "TAKEN_OFF" }))).toBe("Taken off by the team");
    expect(offReason(item({ ended: true }))).toBe("Reached its last day");
  });

  it("puts needs checking first, then live, then drafts, with the rest apart", () => {
    const sorted = sortNews(
      [
        item({ id: 1, status: "DRAFT" }),
        item({ id: 2, lastDay: "2027-05-01" }),
        item({ id: 3, status: "TAKEN_OFF" }),
        item({ id: 4, lastDay: "2027-02-01" }),
        item({ id: 5, needsCheck: true }),
      ],
      TODAY,
    );
    expect(sorted.current.map((entry) => entry.id)).toEqual([5, 4, 2, 1]);
    expect(sorted.off.map((entry) => entry.id)).toEqual([3]);
  });
});

describe("what each role sees", () => {
  it("gives a superadmin every button", () => {
    expect(cardActions("live", true).actions).toEqual(["edit", "takeOff"]);
    expect(cardActions("check", true).actions).toEqual(["stillTrue", "edit", "takeOff"]);
    expect(cardActions("draft", true).actions).toEqual(["edit", "delete"]);
    expect(cardActions("off", true).actions).toEqual(["useAgain"]);
    expect(formButtons("add", true).map((button) => button.label)).toEqual(["Put it live", "Save as draft"]);
    expect(formButtons("live", true)).toEqual([{ label: "Save changes", live: true }]);
  });

  it("lets an admin work on drafts only, and says why", () => {
    expect(cardActions("live", false)).toEqual({ actions: [], note: "Only a superadmin can change news that is live." });
    expect(cardActions("check", false).actions).toEqual([]);
    expect(cardActions("draft", false).actions).toEqual(["edit", "delete"]);
    expect(cardActions("off", false).actions).toEqual(["useAgain"]);
    expect(formButtons("add", false)).toEqual([{ label: "Save as draft", live: false }]);
    expect(formButtons("again", false)).toEqual([{ label: "Save as draft", live: false }]);
    expect(formButtons("live", false)).toEqual([]);
  });
});

describe("news form", () => {
  it("never carries the checked tick over, and empties the day to use it again", () => {
    expect(newsFormFrom(item({}), "live")).toMatchObject({ checked: false, lastDay: "2027-03-25" });
    expect(newsFormFrom(item({ status: "TAKEN_OFF" }), "again")).toMatchObject({ checked: false, lastDay: "" });
  });

  it("needs the tick and a day from today to go live", () => {
    expect(newsProblems(form(), true, TODAY)).toEqual({});
    expect(newsProblems(form({ checked: false }), true, TODAY).checked).toBeDefined();
    expect(newsProblems(form({ lastDay: "2026-12-28" }), true, TODAY).lastDay).toBeDefined();
    expect(newsProblems(form({ checked: false, lastDay: "2026-12-28" }), false, TODAY)).toEqual({});
  });

  it("needs a title, a fact and a day, within the limits", () => {
    const empty = newsProblems(form({ title: " ", fact: "", lastDay: "" }), false, TODAY);
    expect(Object.keys(empty).sort()).toEqual(["fact", "lastDay", "title"]);
    expect(newsProblems(form({ title: "a".repeat(80), fact: "a".repeat(400) }), true, TODAY)).toEqual({});
    const long = newsProblems(form({ title: "a".repeat(81), fact: "a".repeat(401) }), true, TODAY);
    expect(Object.keys(long).sort()).toEqual(["fact", "title"]);
  });

  it("takes https links only, or none", () => {
    expect(newsProblems(form({ sourceUrl: "https://ui.edu.ng/a" }), true, TODAY)).toEqual({});
    expect(newsProblems(form({ sourceUrl: "http://ui.edu.ng" }), true, TODAY).sourceUrl).toBeDefined();
    expect(newsProblems(form({ sourceUrl: "ui.edu.ng" }), true, TODAY).sourceUrl).toBeDefined();
    expect(safeHttpsUrl("javascript:alert(1)")).toBeNull();
  });

  it("sends clean values, and no checked mark from an admin", () => {
    expect(newsPayload(form({ title: " A ", sourceUrl: "  " }), false, false)).toEqual({
      title: "A",
      fact: "A fact.",
      boardCode: null,
      sourceUrl: null,
      lastDay: TODAY,
      live: false,
      checked: false,
    });
    expect(newsPayload(form(), true, true)).toMatchObject({ live: true, checked: true });
  });
});

describe("guide topics", () => {
  it("allows only the fill-ins Spark knows", () => {
    expect(topicProblems(topicDraft(topic()))).toEqual({});
    expect(topicProblems({ title: "T", body: "Premium gets {{premium_daily_credits}} a day.", hidden: false })).toEqual({});
    expect(topicProblems({ title: "T", body: "Pay {{price}}", hidden: false }).body).toContain("{{price}}");
    expect(topicProblems({ title: "T", body: "{{ premium_price }}", hidden: false }).body).toBeDefined();
  });

  it("holds the title and body to their limits", () => {
    expect(topicProblems({ title: "", body: "", hidden: false })).toHaveProperty("title");
    expect(topicProblems({ title: "T", body: "a".repeat(3000), hidden: false })).toEqual({});
    expect(topicProblems({ title: "T", body: "a".repeat(3001), hidden: false }).body).toBeDefined();
  });

  it("knows when there are unsaved words", () => {
    expect(topicDirty(topicDraft(topic()), topic())).toBe(false);
    expect(topicDirty({ ...topicDraft(topic()), hidden: true }, topic())).toBe(true);
    expect(topicDirty(topicDraft(null), null)).toBe(false);
    expect(topicDirty({ title: "New", body: "", hidden: false }, null)).toBe(true);
  });

  it("orders by position and puts a saved topic into the list", () => {
    const data: AdminSparkKnowledge = { topics: [topic({ id: 2, position: 2 }), topic()], news: [], boards: [], fillIns: [] };
    expect(sortTopics(data.topics).map((entry) => entry.id)).toEqual([1, 2]);
    expect(withTopic(data, topic({ title: "New words" })).topics).toHaveLength(2);
    expect(withTopic(data, topic({ id: 3 })).topics).toHaveLength(3);
  });
});

describe("when someone else saved first", () => {
  const refused = (code: string) => createApiErrorFromResponse(409, { success: false, error: { code, message: "Changed." } });

  it("spots both codes and nothing else", () => {
    expect(isChangedError(refused("SPARK_GUIDE_CHANGED"))).toBe(true);
    expect(isChangedError(refused("SPARK_NEWS_CHANGED"))).toBe(true);
    expect(isChangedError(refused("SOMETHING_ELSE"))).toBe(false);
    expect(isChangedError(new Error("offline"))).toBe(false);
    expect(isChangedError(null)).toBe(false);
  });

  it("keeps the typed words dirty against the newer save", () => {
    const opened = topic();
    const newest = topic({ body: "Their words.", updatedAt: "2026-12-29T10:00:00.000Z" });
    expect(isNewer(newest, opened)).toBe(true);
    expect(isNewer(opened, newest)).toBe(false);
    expect(topicDirty({ ...topicDraft(opened), body: "My words." }, newest)).toBe(true);
  });
});

describe("tabs and navigation", () => {
  it("opens on the news unless the address asks for the guide", () => {
    expect(readTab(null)).toBe("news");
    expect(readTab("other")).toBe("news");
    expect(readTab("guide")).toBe("guide");
  });

  it("sits under Spark", () => {
    expect(resolveAdminTrail("/spark/knowledge").map((entry) => entry.label)).toEqual(["Spark", "What Spark knows"]);
  });
});
