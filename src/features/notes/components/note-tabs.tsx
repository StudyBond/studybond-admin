"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { EmptyState } from "@/components/ui/empty-state";
import { TextArea } from "@/components/ui/field";
import { QUESTION_STATE, REVISION_LABEL, formatWhen } from "@/features/notes/lib/note-state";
import type { NoteChange, NoteDetail, NoteQuestion, NoteQuestionState } from "@/lib/api/admin-notes";
import { ExternalLink, History, MessageSquare } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

/** The other tabs on a note's page: its past questions, the team's comments, its history. */

/* ── What changed ────────────────────────────────────────────── */

export function ChangeList({ changes }: { changes: NoteChange[] }) {
  return (
    <ul className="space-y-3">
      {changes.map((change, i) => (
        <li key={i} className="text-[length:var(--sb-text-sm)] leading-relaxed">
          <p className="font-medium text-[var(--sb-text)]">{change.place}</p>
          {change.before !== null ? (
            <p className="mt-0.5 break-words text-[var(--sb-text-tertiary)] line-through decoration-[var(--sb-text-tertiary)]">{change.before}</p>
          ) : null}
          <p className="mt-0.5 break-words text-[var(--sb-text-secondary)]">{change.after ?? "Taken out"}</p>
        </li>
      ))}
    </ul>
  );
}

/* ── Past questions ──────────────────────────────────────────── */

const ORDER: NoteQuestionState[] = ["READY", "NOT_PUBLISHED", "NOT_FOUND", "NO_YEAR"];

function QuestionRow({ question }: { question: NoteQuestion }) {
  const state = QUESTION_STATE[question.state];
  return (
    <li className="flex items-start gap-3 py-2.5">
      <span className="sb-nums w-20 shrink-0 text-[length:var(--sb-text-sm)] font-medium text-[var(--sb-text)]">
        {question.year} Q{question.q}
      </span>
      <span className="min-w-0 flex-1 text-[length:var(--sb-text-sm)] text-[var(--sb-text-secondary)]">
        {question.asks}
        {question.questionId ? (
          <Link
            href={`/questions/${question.questionId}`}
            target="_blank"
            className="ml-2 inline-flex items-center gap-1 whitespace-nowrap text-[var(--sb-accent-text)] hover:underline"
          >
            Open question
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </Link>
        ) : null}
      </span>
      <Badge tone={state.tone} className="shrink-0">{state.label}</Badge>
    </li>
  );
}

export function QuestionsTab({
  detail,
  fact,
  onFactChange,
  onRelink,
  isRelinking,
}: {
  detail: NoteDetail;
  /** "all", "check", or a fact's place from 0. */
  fact: string;
  onFactChange: (fact: string) => void;
  onRelink: () => void;
  isRelinking: boolean;
}) {
  const { content } = detail.note;
  const of = (refs: Array<{ year: number; q: number }>) =>
    refs.flatMap((ref) => detail.questions.find((q) => q.year === ref.year && q.q === ref.q) ?? []);
  const shown = fact === "all" ? detail.questions : of(fact === "check" ? content.check : (content.facts[Number(fact)]?.refs ?? []));
  const count = (state: NoteQuestionState) => shown.filter((q) => q.state === state).length;
  const newInBank = detail.counts.newInBank;

  return (
    <div className="space-y-4">
      {newInBank > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--sb-radius)] border border-[var(--sb-info-ring)] bg-[var(--sb-info-soft)] p-3">
          <p className="text-[length:var(--sb-text-sm)] text-[var(--sb-text)]">
            {newInBank} {newInBank === 1 ? "question has" : "questions have"} reached the bank since this note was saved.
          </p>
          <Button type="button" size="sm" variant="secondary" onClick={onRelink} isLoading={isRelinking}>Link {newInBank === 1 ? "it" : "them"}</Button>
        </div>
      ) : null}

      <CustomSelect
        aria-label="Which past questions"
        value={fact}
        onValueChange={onFactChange}
        options={[
          { value: "all", label: "Every past question in this note" },
          { value: "check", label: "The check questions" },
          ...content.facts.map((f, i) => ({ value: String(i), label: `Fact ${i + 1}: ${f.title}` })),
        ]}
      />

      <dl className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
        {ORDER.filter((state) => count(state) > 0).map((state) => (
          <div key={state} className="flex items-baseline gap-2 text-[length:var(--sb-text-sm)]">
            <dt className="sb-nums shrink-0 font-medium text-[var(--sb-text)]">{count(state)} {QUESTION_STATE[state].counted}.</dt>
            <dd className="text-[var(--sb-text-tertiary)]">{QUESTION_STATE[state].help}</dd>
          </div>
        ))}
      </dl>

      <ul className="divide-y divide-[var(--sb-border)] border-y border-[var(--sb-border)]">
        {shown.map((question) => <QuestionRow key={`${question.year}-${question.q}`} question={question} />)}
      </ul>
    </div>
  );
}

/* ── Comments ────────────────────────────────────────────────── */

export function CommentsTab({
  detail,
  place,
  onSend,
  onResolve,
  isSaving,
}: {
  detail: NoteDetail;
  /** The card in the preview: "Fact 3". */
  place: string;
  onSend: (body: string, place: string | undefined) => Promise<unknown>;
  onResolve: (commentId: number, resolved: boolean) => void;
  isSaving: boolean;
}) {
  const [body, setBody] = useState("");
  const [about, setAbout] = useState<"card" | "note">("card");

  async function submit() {
    try {
      await onSend(body.trim(), about === "card" ? place : undefined);
      setBody("");
    } catch {
      /* The page shows what went wrong; the words stay in the box. */
    }
  }

  const open = detail.comments.filter((c) => !c.resolved);
  const closed = detail.comments.filter((c) => c.resolved);

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <TextArea
          label="Your comment"
          hint="Only the team sees this"
          rows={3}
          maxLength={2000}
          value={body}
          onChange={(event) => setBody(event.target.value)}
        />
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-48 flex-1">
            <CustomSelect
              aria-label="What the comment is about"
              value={about}
              onValueChange={(value) => setAbout(value as "card" | "note")}
              options={[{ value: "card", label: `About: ${place}` }, { value: "note", label: "About: the whole note" }]}
            />
          </div>
          <Button type="button" onClick={() => void submit()} disabled={!body.trim()} isLoading={isSaving}>Add comment</Button>
        </div>
      </div>

      {detail.comments.length === 0 ? (
        <EmptyState icon={<MessageSquare className="h-4 w-4" />} title="No comments yet" description="Use a comment to ask for a new drawing, a new fact, or a second opinion." />
      ) : (
        <ul className="divide-y divide-[var(--sb-border)] border-t border-[var(--sb-border)]">
          {[...open, ...closed].map((comment) => (
            <li key={comment.id} className="flex items-start justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="text-[length:var(--sb-text-xs)] text-[var(--sb-text-tertiary)]">
                  {comment.by} · {formatWhen(comment.at)}{comment.place ? ` · ${comment.place}` : ""}
                </p>
                <p className={`mt-1 whitespace-pre-line break-words text-[length:var(--sb-text-base)] leading-relaxed ${comment.resolved ? "text-[var(--sb-text-tertiary)]" : "text-[var(--sb-text)]"}`}>
                  {comment.body}
                </p>
                {comment.resolved ? (
                  <p className="mt-1 text-[length:var(--sb-text-xs)] text-[var(--sb-text-tertiary)]">Done, {comment.resolved.by}</p>
                ) : null}
              </div>
              <Button type="button" size="sm" variant="ghost" disabled={isSaving} onClick={() => onResolve(comment.id, !comment.resolved)}>
                {comment.resolved ? "Reopen" : "Mark done"}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ── History ─────────────────────────────────────────────────── */

export function HistoryTab({
  detail,
  onRestore,
  isSaving,
  isDirty,
}: {
  detail: NoteDetail;
  onRestore: (revisionId: number) => void;
  isSaving: boolean;
  isDirty: boolean;
}) {
  if (detail.revisions.length === 0) {
    return <EmptyState icon={<History className="h-4 w-4" />} title="No history yet" description="Every saved copy of this note will be listed here." />;
  }
  return (
    <div className="space-y-3">
      <p className="text-[length:var(--sb-text-sm)] text-[var(--sb-text-secondary)]">
        {detail.status === "READY"
          ? "Bringing back an older copy waits for a superadmin, like any other edit."
          : "Bringing back an older copy is saved as a new edit, so nothing here is lost."}
      </p>
      <ol className="divide-y divide-[var(--sb-border)] border-t border-[var(--sb-border)]">
        {detail.revisions.map((revision, i) => (
          <li key={revision.id} className="space-y-2 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[length:var(--sb-text-base)] font-medium text-[var(--sb-text)]">{REVISION_LABEL[revision.kind]}</p>
                <p className="text-[length:var(--sb-text-xs)] text-[var(--sb-text-tertiary)]">{revision.by} · {formatWhen(revision.at)}</p>
              </div>
              {revision.isCurrent ? (
                <Badge tone={i === 0 ? "info" : "neutral"}>{i === 0 ? "This copy" : "Same as this copy"}</Badge>
              ) : (
                <ConfirmButton size="sm" variant="secondary" confirmLabel="Yes, bring it back" disabled={isSaving || isDirty} onConfirm={() => onRestore(revision.id)}>
                  Bring back
                </ConfirmButton>
              )}
            </div>
            {revision.changes.length > 0 ? (
              <details>
                <summary className="cursor-pointer text-[length:var(--sb-text-sm)] text-[var(--sb-accent-text)]">
                  {revision.changes.length} {revision.changes.length === 1 ? "change" : "changes"}
                </summary>
                <div className="mt-3"><ChangeList changes={revision.changes} /></div>
              </details>
            ) : null}
          </li>
        ))}
      </ol>
      {isDirty ? <p className="text-[length:var(--sb-text-xs)] text-[var(--sb-warning)]">Save or undo your changes before bringing back an older copy.</p> : null}
    </div>
  );
}
