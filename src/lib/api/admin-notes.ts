import type { NoteContent, StudyNote } from "@/features/notes/reader/note-types";
import { apiClient } from "@/lib/api/client";
import type { SuccessEnvelope } from "@/lib/api/types";

/**
 * Study notes, admin side: /api/admin/study-notes. Types follow the
 * backend's src/modules/study/notes/notes-admin.ts.
 */

export type NoteStatus = "DRAFT" | "READY";

/** current is false once the note was changed after the check. */
export type NoteCheckMark = { by: string; at: string; current: boolean };

export type NoteSummary = {
  id: number;
  slug: string;
  title: string;
  subject: string;
  topic: string;
  subTopic: string;
  board: string;
  status: NoteStatus;
  hasPending: boolean;
  checked: NoteCheckMark | null;
  askedCount: number;
  papersRead: number;
  /** Past questions its facts answer, and how many can be practised now. */
  refs: number;
  refsReady: number;
  check: number;
  checkReady: number;
  openComments: number;
  liveAt: string | null;
  updatedAt: string;
};

export type NoteList = { notes: NoteSummary[]; boards: Array<{ code: string; studyModeOn: boolean }> };

/**
 * READY: students can practise it. NOT_PUBLISHED: in the bank, not published.
 * NOT_FOUND: its year is in the bank, but no question clearly matches.
 * NO_YEAR: that year is not in the bank.
 */
export type NoteQuestionState = "READY" | "NOT_PUBLISHED" | "NOT_FOUND" | "NO_YEAR";

export type NoteQuestion = {
  year: number;
  q: number;
  asks: string;
  stem: string;
  state: NoteQuestionState;
  questionId: number | null;
  reviewStatus: string | null;
};

export type NoteChange = { place: string; before: string | null; after: string | null };

export type NoteRevision = {
  id: number;
  number: number;
  kind: "LOADED" | "EDITED" | "RESTORED" | "WENT_LIVE";
  changes: NoteChange[];
  by: string;
  at: string;
  isCurrent: boolean;
};

export type NoteComment = {
  id: number;
  place: string | null;
  body: string;
  by: string;
  at: string;
  resolved: { by: string; at: string } | null;
};

export type NoteDetail = {
  id: number;
  slug: string;
  board: string | null;
  status: NoteStatus;
  studyModeOn: boolean;
  liveAt: string | null;
  updatedAt: string;
  /** Names this exact copy. Sent back with every change. */
  baseHash: string;
  /** The copy being worked on, with any edits still waiting to go live. */
  note: StudyNote;
  pending: { by: string; at: string | null; changes: NoteChange[] } | null;
  checked: NoteCheckMark | null;
  questions: NoteQuestion[];
  counts: { refs: number; refsReady: number; check: number; checkReady: number; newInBank: number };
  blockers: string[];
  warnings: string[];
  revisions: NoteRevision[];
  comments: NoteComment[];
};

const BASE = "/api/admin/study-notes";

async function send<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await apiClient<SuccessEnvelope<T>>(`${BASE}${path}`, {
    method,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return response.data;
}

export const adminNotesApi = {
  list: () => send<NoteList>(""),
  get: (id: number) => send<NoteDetail>(`/${id}`),
  edit: (id: number, body: { baseHash: string; title: string; content: NoteContent }) =>
    send<NoteDetail>(`/${id}`, "PATCH", body),
  setChecked: (id: number, baseHash: string, checked: boolean) =>
    send<NoteDetail>(`/${id}/check`, "POST", { baseHash, checked }),
  setStatus: (id: number, baseHash: string, status: NoteStatus) =>
    send<NoteDetail>(`/${id}/status`, "POST", { baseHash, status }),
  discard: (id: number, baseHash: string) => send<NoteDetail>(`/${id}/discard`, "POST", { baseHash }),
  restore: (id: number, baseHash: string, revisionId: number) =>
    send<NoteDetail>(`/${id}/restore`, "POST", { baseHash, revisionId }),
  relink: (id: number) => send<NoteDetail>(`/${id}/relink`, "POST", {}),
  comment: (id: number, body: string, place?: string) =>
    send<NoteDetail>(`/${id}/comments`, "POST", { body, ...(place ? { place } : {}) }),
  resolveComment: (id: number, commentId: number, resolved: boolean) =>
    send<NoteDetail>(`/${id}/comments/${commentId}/resolve`, "POST", { resolved }),
};
