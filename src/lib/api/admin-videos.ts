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
  watch: { students: number; plays: number; finished: number };
};

export type AdminVideo = {
  id: number;
  youtubeId: string;
  title: string;
  shape: VideoShape;
  durationSeconds: number | null;
  isLive: boolean;
  createdAt: string;
  updatedAt: string;
  links: VideoLink[];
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
};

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
