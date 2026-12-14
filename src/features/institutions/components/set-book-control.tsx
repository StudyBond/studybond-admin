"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import {
  adminInstitutionsApi,
  type AdminPaperSection,
  type AdminSetBookSubject,
} from "@/lib/api/admin-institutions";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

/**
 * The set book (JAMB's prescribed novel), and a check of whether the live
 * pool can fill a paper in printed order.
 *
 * Only questions on the set book enter a paper. Questions on other books stay
 * in the bank for year and topic practice. With no set book, or one with too
 * few questions, the set-book places go to grammar.
 *
 * Shown only for subjects the backend serves in paper order
 * (exams/paper-layout.ts), so on most boards it renders nothing.
 */

type Props = {
  institutionId: number;
  canEdit: boolean;
  disabledReason?: string;
  stepUpToken: string | null;
};

/** Plain names for the paper's sections, in the order the paper prints them. */
const SECTION_NAMES: Record<string, string> = {
  comprehension: "Comprehension passage",
  cloze: "Cloze passage",
  setBook: "Set book",
  meaning: "Sentence meaning",
  antonyms: "Opposites (antonyms)",
  synonyms: "Nearest in meaning (synonyms)",
  grammar: "Grammar gap-fill",
  vowels: "Vowels",
  consonants: "Consonants",
  rhymes: "Rhymes",
  wordStress: "Word stress",
  emphaticStress: "Emphatic stress",
};

/** Papers a student can sit before this section starts repeating questions. */
function papersBeforeRepeats(section: AdminPaperSection): number {
  if (section.needed <= 0) return Infinity;
  if (section.passages !== null) {
    // One passage per paper (two if they are short).
    return section.passages;
  }
  return Math.floor(section.questions / section.needed);
}

function sectionTone(section: AdminPaperSection): "danger" | "warning" | "neutral" {
  if (section.questions < section.needed) return "danger";
  return papersBeforeRepeats(section) < 10 ? "warning" : "neutral";
}

export function SetBookControl({ institutionId, canEdit, disabledReason, stepUpToken }: Props) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["admin", "institution", institutionId, "set-book"],
    queryFn: () => adminInstitutionsApi.getSetBook(institutionId),
    staleTime: 60_000,
  });

  if (query.isLoading || query.isError || !query.data || query.data.subjects.length === 0) {
    return null;
  }

  return (
    <>
      {query.data.subjects.map((subject) => (
        <SetBookCard
          /* Remount after a save so the box shows what was stored. */
          key={`${subject.subjectId}:${subject.setBookTitle ?? ""}`}
          institutionId={institutionId}
          code={query.data!.institution.code}
          subject={subject}
          canEdit={canEdit}
          disabledReason={disabledReason}
          stepUpToken={stepUpToken}
          onSaved={() =>
            queryClient.invalidateQueries({ queryKey: ["admin", "institution", institutionId, "set-book"] })
          }
        />
      ))}
    </>
  );
}

function SetBookCard({
  institutionId,
  code,
  subject,
  canEdit,
  disabledReason,
  stepUpToken,
  onSaved,
}: {
  institutionId: number;
  code: string;
  subject: AdminSetBookSubject;
  canEdit: boolean;
  disabledReason?: string;
  stepUpToken: string | null;
  onSaved: () => void | Promise<void>;
}) {
  const saved = subject.setBookTitle ?? "";
  const [title, setTitle] = useState(saved);

  const mutation = useMutation({
    mutationFn: (next: string | null) =>
      adminInstitutionsApi.setSetBook(institutionId, { subjectId: subject.subjectId, title: next }, { stepUpToken }),
    onSuccess: async (result) => {
      toast.success(result.message ?? "Saved.");
      await onSaved();
    },
    onError: (error: unknown) => {
      toast.error(error instanceof Error ? error.message : "Could not save.");
    },
  });

  const trimmed = title.replace(/\s+/g, " ").trim();
  const hasChanged = trimmed !== saved;
  const titleError = trimmed.length === 1 ? "Type the whole title." : undefined;
  const known = subject.books.find((book) => book.title.toLowerCase() === trimmed.toLowerCase());
  const inPapers = Boolean(subject.setBookTitle) && subject.setBookPublished >= subject.setBookMinimum;
  const listId = `set-books-${subject.subjectId}`;
  const otherBooks = subject.books.filter(
    (book) => book.title && book.title.toLowerCase() !== (subject.setBookTitle ?? "").toLowerCase(),
  );
  const counts = subject.setBookCounts.slice().sort((a, b) => b - a).join(", ");

  return (
    <section className="rounded-[var(--sb-radius-lg)] border border-[var(--sb-border)] bg-[var(--sb-surface-1)] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[length:var(--sb-text-md)] font-medium text-[var(--sb-text)]">
            {subject.subject} set book
          </h2>
          <p className="mt-1 max-w-[62ch] text-[length:var(--sb-text-base)] text-[var(--sb-text-secondary)]">
            {code} {subject.subject} is served in the real paper&apos;s order. Only questions on the set
            book go into a paper: {counts} of them, most often {subject.setBookCounts[0]}. Questions on other
            books stay in the bank. When there is no set book, grammar takes its places.
          </p>
        </div>
        <Badge tone={!subject.setBookTitle ? "neutral" : inPapers ? "success" : "warning"}>
          {!subject.setBookTitle ? "No set book" : inPapers ? "In papers" : "Not in papers yet"}
        </Badge>
      </div>

      {subject.setBookTitle ? (
        <p className="mt-3 text-[length:var(--sb-text-base)] text-[var(--sb-text)]">
          <b className="font-medium">{subject.setBookTitle}</b>: {subject.setBookPublished} published{" "}
          {subject.setBookPublished === 1 ? "question" : "questions"}.
          {!inPapers ? (
            <span className="text-[var(--sb-text-secondary)]">
              {" "}
              Papers include it once {subject.setBookMinimum} are published. Until then grammar takes its
              places and students don&apos;t see the tickbox.
            </span>
          ) : null}
        </p>
      ) : null}

      <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <Field
          label="Set book title"
          hint="Must match the subtopic on its questions"
          value={title}
          list={listId}
          placeholder="e.g. Wounds to Wings"
          maxLength={120}
          disabled={!canEdit || mutation.isPending}
          error={titleError}
          onChange={(event) => setTitle(event.target.value)}
        />
        <datalist id={listId}>
          {subject.books.filter((book) => book.title).map((book) => (
            <option key={book.title} value={book.title} />
          ))}
        </datalist>
        {canEdit ? (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              disabled={!hasChanged || trimmed.length < 2 || mutation.isPending}
              onClick={() => mutation.mutate(trimmed)}
            >
              {mutation.isPending ? "Saving…" : "Save"}
            </Button>
            {subject.setBookTitle ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={mutation.isPending}
                onClick={() => mutation.mutate(null)}
              >
                Clear
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      {hasChanged && trimmed.length >= 2 ? (
        <p className="mt-3 flex items-start gap-2 text-[length:var(--sb-text-base)] text-[var(--sb-text)]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sb-warning)]" />
          <span>
            {known
              ? `After you save, papers use the ${known.published} published questions on ${known.title}${
                  known.published < subject.setBookMinimum ? " once there are " + subject.setBookMinimum : ""
                }.`
              : `No ${subject.subject} question names "${trimmed}" yet. Check the spelling against the subtopic you will upload with. Until questions exist, grammar takes the set-book places.`}
            {subject.setBookTitle ? ` ${subject.setBookTitle} questions stop going into papers.` : ""}
          </span>
        </p>
      ) : null}

      {!canEdit && disabledReason ? (
        <p className="mt-3 text-[length:var(--sb-text-base)] text-[var(--sb-text-tertiary)]">{disabledReason}</p>
      ) : null}

      {otherBooks.length > 0 || subject.setBookTitle ? (
        <div className="mt-5">
          <h3 className="text-[length:var(--sb-text-sm)] font-medium text-[var(--sb-text-secondary)]">
            Books on {subject.subject} questions
          </h3>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[460px] text-left text-[length:var(--sb-text-sm)]">
              <thead className="text-[var(--sb-text-tertiary)]">
                <tr>
                  <th className="py-1.5 pr-3 font-medium">Book</th>
                  <th className="py-1.5 pr-3 text-right font-medium">Published</th>
                  <th className="py-1.5 pr-3 text-right font-medium">Not published</th>
                  <th className="py-1.5 pr-3 text-right font-medium">Real</th>
                  <th className="py-1.5 text-right font-medium">Ours</th>
                </tr>
              </thead>
              <tbody className="text-[var(--sb-text)]">
                {subject.books.map((book) => (
                  <tr key={book.title || "(none)"} className="border-t border-[var(--sb-border)]">
                    <td className="py-1.5 pr-3">
                      {book.title || <span className="text-[var(--sb-danger)]">No book named</span>}
                      {book.title.toLowerCase() === (subject.setBookTitle ?? "").toLowerCase() ? (
                        <span className="ml-2 text-[var(--sb-text-tertiary)]">set book</span>
                      ) : null}
                    </td>
                    <td className="py-1.5 pr-3 text-right tabular-nums">{book.published}</td>
                    <td className="py-1.5 pr-3 text-right tabular-nums">{book.notPublished}</td>
                    <td className="py-1.5 pr-3 text-right tabular-nums">{book.real}</td>
                    <td className="py-1.5 text-right tabular-nums">{book.studyBond}</td>
                  </tr>
                ))}
                {subject.setBookTitle && !subject.books.some((b) => b.title.toLowerCase() === subject.setBookTitle!.toLowerCase()) ? (
                  <tr className="border-t border-[var(--sb-border)]">
                    <td className="py-1.5 pr-3">
                      {subject.setBookTitle}
                      <span className="ml-2 text-[var(--sb-text-tertiary)]">set book</span>
                    </td>
                    <td className="py-1.5 pr-3 text-right tabular-nums">0</td>
                    <td className="py-1.5 pr-3 text-right tabular-nums">0</td>
                    <td className="py-1.5 pr-3 text-right tabular-nums">0</td>
                    <td className="py-1.5 text-right tabular-nums">0</td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      <div className="mt-5">
        <h3 className="text-[length:var(--sb-text-sm)] font-medium text-[var(--sb-text-secondary)]">
          Can the live questions fill a paper?
        </h3>
        <p className="mt-1 text-[length:var(--sb-text-sm)] text-[var(--sb-text-tertiary)]">
          {subject.paper.livePool} live past questions, counted by the section of the paper they sit in. A section
          that runs short borrows from grammar and the other word sections, so papers still fill.
        </p>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[460px] text-left text-[length:var(--sb-text-sm)]">
            <thead className="text-[var(--sb-text-tertiary)]">
              <tr>
                <th className="py-1.5 pr-3 font-medium">Section</th>
                <th className="py-1.5 pr-3 text-right font-medium">A paper takes</th>
                <th className="py-1.5 pr-3 text-right font-medium">Live</th>
                <th className="py-1.5 text-right font-medium">Papers before repeats</th>
              </tr>
            </thead>
            <tbody className="text-[var(--sb-text)]">
              {subject.paper.sections.map((section) => {
                const tone = sectionTone(section);
                const papers = papersBeforeRepeats(section);
                return (
                  <tr key={section.section} className="border-t border-[var(--sb-border)]">
                    <td className="py-1.5 pr-3">{SECTION_NAMES[section.section] ?? section.section}</td>
                    <td className="py-1.5 pr-3 text-right tabular-nums">
                      {section.section === "setBook" ? `up to ${section.needed}` : section.needed}
                    </td>
                    <td className="py-1.5 pr-3 text-right tabular-nums">
                      {section.questions}
                      {section.passages !== null ? (
                        <span className="text-[var(--sb-text-tertiary)]">
                          {" "}
                          in {section.passages} {section.passages === 1 ? "passage" : "passages"}
                        </span>
                      ) : null}
                    </td>
                    <td
                      className={
                        "py-1.5 text-right tabular-nums " +
                        (tone === "danger"
                          ? "text-[var(--sb-danger)]"
                          : tone === "warning"
                            ? "text-[var(--sb-warning)]"
                            : "")
                      }
                    >
                      {section.questions < section.needed
                        ? "Short"
                        : Number.isFinite(papers)
                          ? papers
                          : "–"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {subject.unplacedCount > 0 ? (
        <details className="mt-4">
          <summary className="cursor-pointer text-[length:var(--sb-text-sm)] text-[var(--sb-text-secondary)]">
            {subject.unplacedCount} live {subject.unplacedCount === 1 ? "question fits" : "questions fit"} no
            section, so {subject.unplacedCount === 1 ? "it is" : "they are"} only used to fill gaps
          </summary>
          <p className="mt-2 text-[length:var(--sb-text-sm)] text-[var(--sb-text-tertiary)]">
            The section comes from the question&apos;s first line (its instruction). A new wording needs adding to
            the paper rules before these can be placed.
          </p>
          <ul className="mt-2 space-y-1 text-[length:var(--sb-text-sm)] text-[var(--sb-text)]">
            {subject.unplaced.map((question) => (
              <li key={question.id}>
                <span className="tabular-nums text-[var(--sb-text-tertiary)]">#{question.id}</span>{" "}
                {question.firstLine || "(blank first line)"}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}
