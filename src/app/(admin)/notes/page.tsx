"use client";

import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { SearchField } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { FilterChips } from "@/components/ui/toolbar";
import { useNotes } from "@/features/notes/hooks/use-notes";
import { STAGE, formatWhen, stageOf } from "@/features/notes/lib/note-state";
import type { NoteSummary } from "@/lib/api/admin-notes";
import { NotebookText } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

/**
 * Study notes: every note, how far it is on its way to students, and whether
 * the questions it sends them to are published.
 */

const SHOW = {
  all: { label: "All notes", keep: () => true },
  check: { label: "Needs checking", keep: (n: NoteSummary) => ["check", "recheck"].includes(stageOf(n)) },
  checked: { label: "Checked", keep: (n: NoteSummary) => stageOf(n) === "checked" },
  waiting: { label: "Changes waiting", keep: (n: NoteSummary) => stageOf(n) === "waiting" },
  live: { label: "Live", keep: (n: NoteSummary) => n.status === "READY" },
  questions: { label: "Check questions missing", keep: (n: NoteSummary) => n.checkReady < n.check },
  comments: { label: "Open comments", keep: (n: NoteSummary) => n.openComments > 0 },
};
type Show = keyof typeof SHOW;

export default function NotesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <NotesContent />
    </Suspense>
  );
}

function NotesContent() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [search, setSearch] = useState("");
  const query = useNotes();
  const notes = query.data?.notes ?? [];

  const subjects = [...new Set(notes.map((n) => n.subject))].sort();
  const subject = params.get("subject") ?? "all";
  const asked = params.get("show") ?? "all";
  const show: Show = asked in SHOW ? (asked as Show) : "all";
  const words = search.trim().toLowerCase();

  const shown = notes.filter(
    (n) =>
      (subject === "all" || n.subject === subject) &&
      SHOW[show].keep(n) &&
      (!words || `${n.title} ${n.topic} ${n.subTopic}`.toLowerCase().includes(words)),
  );

  /* Kept in the address, so Back from a note returns to the same list. */
  function setParam(key: "subject" | "show", value: string) {
    const next = new URLSearchParams(params);
    if (value === "all") next.delete(key);
    else next.set(key, value);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  const live = notes.filter((n) => n.status === "READY").length;
  const toCheck = notes.filter(SHOW.check.keep).length;
  const off = (query.data?.boards ?? []).filter((b) => !b.studyModeOn && notes.some((n) => n.board === b.code));

  return (
    <div className="sb-enter space-y-5 pb-2">
      <PageHeader
        title="Study notes"
        description={
          query.data && notes.length > 0
            ? `${live} of ${notes.length} ${notes.length === 1 ? "note is" : "notes are"} live. ${toCheck === 0 ? "None are waiting to be checked." : `${toCheck} ${toCheck === 1 ? "needs" : "need"} checking.`}`
            : "Read each note as students will see it, fix its words, and mark it checked."
        }
      />

      {off.length > 0 ? (
        <p className="rounded-[var(--sb-radius)] border border-[var(--sb-warning-ring)] bg-[var(--sb-warning-soft)] p-3 text-[length:var(--sb-text-sm)] text-[var(--sb-text)]">
          Study Mode is off for {off.map((b) => b.code).join(" and ")}, so students can&apos;t open these notes yet, even the live ones.
        </p>
      ) : null}

      {query.isError ? <ErrorState title="Could not load the notes" error={query.error} onRetry={() => query.refetch()} /> : null}

      <div className="space-y-3">
        <div className="max-w-md">
          <SearchField value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Find a note" aria-label="Find a note" />
        </div>
        {subjects.length > 1 ? (
          <FilterChips
            options={[{ value: "all", label: "All subjects" }, ...subjects.map((s) => ({ value: s, label: s }))]}
            value={subject}
            onChange={(value) => setParam("subject", value)}
          />
        ) : null}
        <FilterChips
          options={(Object.keys(SHOW) as Show[]).map((key) => ({
            value: key,
            label: key === "all" || !query.data ? SHOW[key].label : `${SHOW[key].label} (${notes.filter(SHOW[key].keep).length})`,
          }))}
          value={show}
          onChange={(value) => setParam("show", value)}
        />
      </div>

      {query.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}
        </div>
      ) : shown.length > 0 ? (
        subjects
          .filter((s) => shown.some((n) => n.subject === s))
          .map((s) => (
            <section key={s} className="space-y-2">
              <h2 className="text-[length:var(--sb-text-md)] font-semibold text-[var(--sb-text)]">{s}</h2>
              <ul className="divide-y divide-[var(--sb-border)] overflow-hidden rounded-[var(--sb-radius-lg)] border border-[var(--sb-border)] bg-[var(--sb-surface-1)]">
                {shown.filter((n) => n.subject === s).map((note) => <NoteRow key={note.id} note={note} />)}
              </ul>
            </section>
          ))
      ) : query.data ? (
        <EmptyState
          icon={<NotebookText className="h-4 w-4" />}
          title={notes.length === 0 ? "No notes yet" : "Nothing here"}
          description={notes.length === 0 ? "Notes show up here once they are loaded from the notes files." : "Try another filter, or clear the search."}
        />
      ) : null}
    </div>
  );
}

function NoteRow({ note }: { note: NoteSummary }) {
  const stage = STAGE[stageOf(note)];
  return (
    <li>
      <Link
        href={`/notes/${note.id}`}
        className="flex flex-col gap-2 px-4 py-3 transition-colors duration-[var(--sb-duration-fast)] hover:bg-[var(--sb-surface-2)] sm:flex-row sm:items-center sm:gap-4"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[length:var(--sb-text-base)] font-medium text-[var(--sb-text)]">{note.title}</span>
          <span className="mt-0.5 block text-[length:var(--sb-text-xs)] text-[var(--sb-text-tertiary)]">
            {note.topic}
            {note.checked ? ` · checked by ${note.checked.by}, ${formatWhen(note.checked.at)}` : ""}
          </span>
        </span>
        <span className="sb-nums text-[length:var(--sb-text-xs)] leading-relaxed text-[var(--sb-text-secondary)] sm:w-56">
          <span className={note.checkReady < note.check ? "text-[var(--sb-warning)]" : undefined}>
            {note.checkReady} of {note.check} check questions published
          </span>
          <span className="block text-[var(--sb-text-tertiary)]">
            {note.refsReady} of {note.refs} past questions
            {note.openComments > 0 ? ` · ${note.openComments} open ${note.openComments === 1 ? "comment" : "comments"}` : ""}
          </span>
        </span>
        <span className="flex sm:w-48 sm:justify-end"><Badge tone={stage.tone}>{stage.label}</Badge></span>
      </Link>
    </li>
  );
}
