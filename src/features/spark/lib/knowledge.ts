/* The rules of the "What Spark knows" page. No React here, so they can be tested. */
import type {
  AdminSparkKnowledge,
  AdminSparkNews,
  AdminSparkNewsInput,
  AdminSparkTopic,
} from "@/lib/api/types";
import { lagosTime } from "./spark-format";

export const LIMITS = { title: 80, body: 3000, fact: 400, topics: 30 } as const;

export const CHANGED_MESSAGE = "Someone else changed this after you opened it.";

/** True when the save was refused because someone else saved first. */
export function isChangedError(error: unknown) {
  if (typeof error !== "object" || error === null) return false;
  const code = (error as { code?: unknown }).code;
  return code === "SPARK_GUIDE_CHANGED" || code === "SPARK_NEWS_CHANGED";
}

/* ── Tabs ─────────────────────────────────────────────── */

export type KnowledgeTab = "news" | "guide";

export function readTab(value: string | null | undefined): KnowledgeTab {
  return value === "guide" ? "guide" : "news";
}

/* ── Dates, in Lagos time ─────────────────────────────── */

const LAGOS = "Africa/Lagos";

/** Today in Lagos as YYYY-MM-DD. */
export function lagosToday(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: LAGOS,
  }).format(now);
}

/** "29 Dec 2026" */
export function shortDay(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: LAGOS });
}

/** "25 March 2027" from a "2027-03-25" day. */
export function longDay(day: string) {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** "29 Dec 2026, 6:05 pm" */
export function dayAndTime(iso: string) {
  return `${shortDay(iso)}, ${lagosTime(iso)}`;
}

export function changedLine(at: string, by: { name: string } | null) {
  return by ? `Changed by ${by.name} on ${dayAndTime(at)}` : `Changed on ${dayAndTime(at)}`;
}

/* ── News states ──────────────────────────────────────── */

export type NewsState = "check" | "live" | "draft" | "off";

export function hasEnded(item: AdminSparkNews, today: string) {
  return item.ended || item.lastDay < today;
}

/** A draft was never on, so an old date does not move it to "Taken off". */
export function newsState(item: AdminSparkNews, today: string): NewsState {
  if (item.status === "DRAFT") return "draft";
  if (item.status === "TAKEN_OFF" || hasEnded(item, today)) return "off";
  return item.needsCheck ? "check" : "live";
}

export function offReason(item: AdminSparkNews) {
  return item.status === "TAKEN_OFF" ? "Taken off by the team" : "Reached its last day";
}

const ORDER: Record<NewsState, number> = { check: 0, live: 1, draft: 2, off: 3 };

/** Needs checking, then live (soonest to come off first), then drafts (newest first). */
export function sortNews(news: AdminSparkNews[], today: string) {
  const current: AdminSparkNews[] = [];
  const off: AdminSparkNews[] = [];
  for (const item of news) (newsState(item, today) === "off" ? off : current).push(item);
  const newest = (a: AdminSparkNews, b: AdminSparkNews) => b.updatedAt.localeCompare(a.updatedAt);
  current.sort((a, b) => {
    const first = newsState(a, today);
    const second = newsState(b, today);
    if (first !== second) return ORDER[first] - ORDER[second];
    return first === "draft" ? newest(a, b) : a.lastDay.localeCompare(b.lastDay) || newest(a, b);
  });
  off.sort(newest);
  return { current, off };
}

export type CardAction = "stillTrue" | "edit" | "takeOff" | "delete" | "useAgain";

export function cardActions(state: NewsState, isSuperadmin: boolean): { actions: CardAction[]; note: string | null } {
  if (state === "off") return { actions: ["useAgain"], note: null };
  if (state === "draft") return { actions: ["edit", "delete"], note: null };
  if (!isSuperadmin) return { actions: [], note: "Only a superadmin can change news that is live." };
  return { actions: state === "check" ? ["stillTrue", "edit", "takeOff"] : ["edit", "takeOff"], note: null };
}

export function safeHttpsUrl(value: string | null) {
  if (!value) return null;
  try {
    return new URL(value).protocol === "https:" ? value : null;
  } catch {
    return null;
  }
}

/* ── News form ────────────────────────────────────────── */

export type NewsForm = {
  title: string;
  fact: string;
  /** null is everyone */
  boardCode: string | null;
  sourceUrl: string;
  lastDay: string;
  checked: boolean;
};

export type NewsFormMode = "add" | "draft" | "live" | "again";

export function emptyNewsForm(): NewsForm {
  return { title: "", fact: "", boardCode: null, sourceUrl: "", lastDay: "", checked: false };
}

/** The box is never ticked for you: checking is something you did today. */
export function newsFormFrom(item: AdminSparkNews, mode: NewsFormMode): NewsForm {
  return {
    title: item.title,
    fact: item.fact,
    boardCode: item.boardCode,
    sourceUrl: item.sourceUrl ?? "",
    lastDay: mode === "again" ? "" : item.lastDay,
    checked: false,
  };
}

export function sameNewsForm(a: NewsForm, b: NewsForm) {
  return (Object.keys(a) as Array<keyof NewsForm>).every((key) => a[key] === b[key]);
}

export type NewsButton = { label: string; live: boolean };

export function formButtons(mode: NewsFormMode, isSuperadmin: boolean): NewsButton[] {
  if (mode === "live") return isSuperadmin ? [{ label: "Save changes", live: true }] : [];
  const draft = { label: "Save as draft", live: false };
  return isSuperadmin ? [{ label: "Put it live", live: true }, draft] : [draft];
}

export type NewsProblems = Partial<Record<keyof NewsForm, string>>;

export function newsProblems(form: NewsForm, live: boolean, today: string): NewsProblems {
  const problems: NewsProblems = {};
  const title = form.title.trim();
  const fact = form.fact.trim();
  if (!title) problems.title = "Write a title.";
  else if (title.length > LIMITS.title) problems.title = `Keep the title to ${LIMITS.title} letters or fewer.`;
  if (!fact) problems.fact = "Write what Spark may say.";
  else if (fact.length > LIMITS.fact) problems.fact = `Keep this to ${LIMITS.fact} letters or fewer.`;
  const url = form.sourceUrl.trim();
  if (url && !safeHttpsUrl(url)) problems.sourceUrl = "The link must be a full address that starts with https://";
  if (!form.lastDay) problems.lastDay = "Choose the last day to use it.";
  else if (live && form.lastDay < today) problems.lastDay = "The last day must be today or later.";
  if (live && !form.checked) problems.checked = "Tick this box to say you checked it today.";
  return problems;
}

export function newsPayload(form: NewsForm, live: boolean, isSuperadmin: boolean): AdminSparkNewsInput {
  return {
    title: form.title.trim(),
    fact: form.fact.trim(),
    boardCode: form.boardCode,
    sourceUrl: form.sourceUrl.trim() || null,
    lastDay: form.lastDay,
    live,
    checked: isSuperadmin && form.checked,
  };
}

/* ── Guide topics ─────────────────────────────────────── */

export type TopicDraft = { title: string; body: string; hidden: boolean };

export function topicDraft(topic: AdminSparkTopic | null): TopicDraft {
  return topic ? { title: topic.title, body: topic.body, hidden: topic.hidden } : { title: "", body: "", hidden: false };
}

export function topicDirty(draft: TopicDraft, base: AdminSparkTopic | null) {
  const saved = topicDraft(base);
  return draft.title !== saved.title || draft.body !== saved.body || draft.hidden !== saved.hidden;
}

/** What Spark fills in when it opens a topic. */
export const FILL_INS = ["premium_price", "premium_daily_credits"] as const;

export function topicProblems(draft: TopicDraft) {
  const problems: { title?: string; body?: string } = {};
  const title = draft.title.trim();
  const body = draft.body.trim();
  if (!title) problems.title = "Write a title.";
  else if (title.length > LIMITS.title) problems.title = `Keep the title to ${LIMITS.title} letters or fewer.`;
  const known: string[] = FILL_INS.map((name) => `{{${name}}}`);
  const unknown = (body.match(/\{\{[\s\S]*?\}\}/g) ?? []).find((token) => !known.includes(token));
  if (!body) problems.body = "Write what Spark should know.";
  else if (body.length > LIMITS.body) problems.body = `Keep this to ${LIMITS.body} letters or fewer.`;
  else if (unknown) problems.body = `Spark cannot fill in ${unknown}. Only ${known.join(" and ")} work.`;
  return problems;
}

export function sortTopics(topics: AdminSparkTopic[]) {
  return [...topics].sort((a, b) => a.position - b.position || a.id - b.id);
}

/** Puts a saved topic into the page's data at once, before it is read again. */
export function withTopic(data: AdminSparkKnowledge, topic: AdminSparkTopic): AdminSparkKnowledge {
  const known = data.topics.some((entry) => entry.id === topic.id);
  return {
    ...data,
    topics: known ? data.topics.map((entry) => (entry.id === topic.id ? topic : entry)) : [...data.topics, topic],
  };
}

/** True when the server has a later save than the one being edited. */
export function isNewer(latest: { updatedAt: string }, base: { updatedAt: string }) {
  return Date.parse(latest.updatedAt) > Date.parse(base.updatedAt);
}
