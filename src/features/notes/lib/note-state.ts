import type { BadgeTone } from "@/components/ui/badge";
import type { NoteCheckMark, NoteQuestionState, NoteRevision, NoteStatus } from "@/lib/api/admin-notes";

/** Where a note is on its way to students, in one word for the list and the note's page. */

export type NoteStage = "check" | "recheck" | "checked" | "waiting" | "live";

export function stageOf(note: { status: NoteStatus; hasPending: boolean; checked: NoteCheckMark | null }): NoteStage {
  if (note.status === "READY") return note.hasPending ? "waiting" : "live";
  if (!note.checked) return "check";
  return note.checked.current ? "checked" : "recheck";
}

export const STAGE: Record<NoteStage, { label: string; tone: BadgeTone }> = {
  check: { label: "Needs checking", tone: "neutral" },
  recheck: { label: "Changed since its check", tone: "warning" },
  checked: { label: "Checked", tone: "info" },
  waiting: { label: "Live, changes waiting", tone: "warning" },
  live: { label: "Live", tone: "success" },
};

export const QUESTION_STATE: Record<NoteQuestionState, { label: string; tone: BadgeTone; help: string }> = {
  READY: { label: "Published", tone: "success", help: "Students can practise it." },
  NOT_PUBLISHED: { label: "Not published", tone: "warning", help: "It is in the bank. Publish it to let students practise it." },
  NOT_FOUND: { label: "Not found", tone: "danger", help: "Its year is in the bank, but no question there clearly matches." },
  NO_YEAR: { label: "Year not in the bank", tone: "neutral", help: "Students see it as text until that year is uploaded." },
};

export const REVISION_LABEL: Record<NoteRevision["kind"], string> = {
  LOADED: "Loaded from the notes files",
  EDITED: "Edited",
  RESTORED: "Older copy brought back",
  WENT_LIVE: "Went live",
};

const WHEN = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Africa/Lagos",
});

/** "17 Dec, 1:05 pm", Lagos time. */
export function formatWhen(iso: string): string {
  return WHEN.format(new Date(iso)).replace(/\s?(am|pm)$/i, (part) => part.toLowerCase());
}
