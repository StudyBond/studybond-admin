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

export const QUESTION_STATE: Record<NoteQuestionState, { label: string; counted: string; tone: BadgeTone; help: string }> = {
  READY: { label: "Published", counted: "published", tone: "success", help: "Students can practise them." },
  NOT_PUBLISHED: { label: "Not published", counted: "not published", tone: "warning", help: "In the bank. Publish them to let students practise them." },
  NOT_FOUND: { label: "Not found", counted: "not found", tone: "danger", help: "Their years are in the bank, but no question there clearly matches." },
  NO_YEAR: { label: "Year not in the bank", counted: "from years not in the bank", tone: "neutral", help: "Students see these as text until the year is uploaded." },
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
