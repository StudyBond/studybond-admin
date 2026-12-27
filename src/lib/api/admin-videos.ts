import { apiClient } from "@/lib/api/client";
import type { SuccessEnvelope } from "@/lib/api/types";

/**
 * Explanation videos, admin side: /api/admin/videos.
 *
 * Types written by hand from the backend's videos.schema.ts, like
 * admin-words.ts (the generated OpenAPI file here is older than these routes).
 */

export type VideoShape = "SHORT" | "WIDE";
/** WORKED = the video solves this question. RELATED = it solves a similar
    question and explains the same idea (a bonus question, say). */
export type VideoLinkKind = "WORKED" | "RELATED";

export type WatchCounts = { students: number; plays: number; finished: number };

/** The card under the explanation: who it was shown to (in view for a second)
    and who tapped it. Counted from 27 December 2026. */
export type CardCounts = { shownStudents: number; shows: number; clickedStudents: number; clicks: number };

/** An equal piece of a question's part. reached = students who got as far as
    "from"; stopped = students who went no further than this piece. */
export type WatchStretch = { from: number; to: number; reached: number; stopped: number };

export type VideoLink = {
  questionId: number;
  kind: VideoLinkKind;
  /** RELATED only: the question now has a live video of its own, so
      students no longer see this one. */
  replaced: boolean;
  startSeconds: number;
  endSeconds: number | null;
  question: {
    id: number;
    subject: string;
    year: number | null;
    board: string | null;
    reviewStatus: string;
    excerpt: string;
  };
  /** stretches is [] when nobody has watched. */
  watch: WatchCounts & { stretches: WatchStretch[] };
  card: CardCounts;
};

export type AdminVideo = {
  id: number;
  youtubeId: string;
  title: string;
  shape: VideoShape;
  durationSeconds: number | null;
  isLive: boolean;
  /** The whole video, each student counted once. Includes questions since unlinked. */
  watch: WatchCounts;
  card: CardCounts;
  createdAt: string;
  updatedAt: string;
  links: VideoLink[];
  /** Its public page on the student site, /videos/<slug>, or null. */
  page: VideoPage | null;
};

/** A question typed on the page because it is not in the bank. key: 0 = A. */
export type TypedQuestion = { board: string; year: number; subject: string; question: string; options: string[]; key: number };

export type VideoPage = {
  slug: string;
  day: number | null;
  heading: string;
  title: string;
  summary: string;
  also: string | null;
  working: string[];
  traps: string[];
  transcript: { at: number; text: string }[];
  /** When it went up on YouTube. */
  publishedAt: string;
  questionId: number | null;
  nextQuestionId: number | null;
  typedQuestion: Partial<TypedQuestion> | null;
  typedNext: Partial<TypedQuestion> | null;
  isPublished: boolean;
  /** Students can open it now. */
  showing: boolean;
  /** Why it is not showing. [] when it is. */
  problems: string[];
  updatedAt: string;
};

/** What the page form sends. transcript: a line each, "0:05 One... two...".
    typedQuestion/typedNext left out keep what is stored. */
export type VideoPageBody = {
  slug: string;
  day: number | null;
  heading: string;
  title: string;
  summary: string;
  also: string | null;
  working: string[];
  traps: string[];
  transcript: string;
  published: string;
  questionId: number | null;
  nextQuestionId: number | null;
  isPublished: boolean;
};

/** Times go as typed ("1:25" or "85"); the server reads them. */
export type NewVideo = { link: string; title: string; shape: VideoShape; duration?: string | null };
/** link swaps the YouTube video (to fix a wrong one); questions stay linked. */
export type VideoPatch = { link?: string; title?: string; shape?: VideoShape; duration?: string | null; isLive?: boolean };
/** Always send kind: left out, the server takes WORKED. */
export type LinkBody = { kind: VideoLinkKind; start: string; end?: string | null };

const BASE = "/api/admin/videos";

async function call<T>(input: string, init?: RequestInit): Promise<T> {
  const envelope = await apiClient<SuccessEnvelope<T>>(input, init);
  return envelope.data;
}

/** The title and length YouTube has for a video; null for what it won't say. */
export async function youtubeDetails(youtubeId: string): Promise<{ title: string | null; seconds: number | null }> {
  const response = await fetch(`/api/youtube/${youtubeId}`);
  if (!response.ok) return { title: null, seconds: null };
  return response.json();
}

export const adminVideosApi = {
  list(questionId?: number) {
    return call<{ videos: AdminVideo[] }>(questionId ? `${BASE}?questionId=${questionId}` : BASE);
  },
  create(video: NewVideo) {
    return call<AdminVideo>(BASE, { method: "POST", body: JSON.stringify(video) });
  },
  update(id: number, patch: VideoPatch) {
    return call<AdminVideo>(`${BASE}/${id}`, { method: "PATCH", body: JSON.stringify(patch) });
  },
  remove(id: number) {
    return call<{ deleted: boolean }>(`${BASE}/${id}`, { method: "DELETE" });
  },
  link(id: number, questionId: number, body: LinkBody) {
    return call<AdminVideo>(`${BASE}/${id}/questions/${questionId}`, { method: "PUT", body: JSON.stringify(body) });
  },
  unlink(id: number, questionId: number) {
    return call<AdminVideo>(`${BASE}/${id}/questions/${questionId}`, { method: "DELETE" });
  },
  savePage(id: number, body: VideoPageBody) {
    return call<AdminVideo>(`${BASE}/${id}/page`, { method: "PUT", body: JSON.stringify(body) });
  },
  removePage(id: number) {
    return call<AdminVideo>(`${BASE}/${id}/page`, { method: "DELETE" });
  },
};

/** The video's words as the form shows them: "0:05 One... two...", a line each. */
export function transcriptText(parts: { at: number; text: string }[]): string {
  return parts.map((part) => `${clock(part.at)} ${part.text}`).join("\n");
}

/** A page address from a heading: "Why is a white roof cooler?" -> "why-is-a-white-roof-cooler". */
export function slugFrom(text: string): string {
  const words = text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/[\s-]+/)
    .filter(Boolean);
  const kept: string[] = [];
  for (const word of words) {
    if ([...kept, word].join("-").length > 60) break;
    kept.push(word);
  }
  return kept.join("-");
}

/** 83 -> "1:23". */
export function clock(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined) return "";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** The YouTube page at a given second, for checking a part by eye. */
export function youtubeAt(youtubeId: string, seconds = 0): string {
  return `https://www.youtube.com/watch?v=${youtubeId}${seconds > 0 ? `&t=${seconds}s` : ""}`;
}
