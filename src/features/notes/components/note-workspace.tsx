"use client";

import { ApiErrorMessage } from "@/components/ui/api-error-message";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { PageHeader } from "@/components/ui/page-header";
import { FilterChips } from "@/components/ui/toolbar";
import { useAdminSession } from "@/features/admin-auth/hooks/use-admin-session";
import { CardEditor } from "@/features/notes/components/card-editor";
import { ChangeList, CommentsTab, HistoryTab, QuestionsTab } from "@/features/notes/components/note-tabs";
import { PhonePreview } from "@/features/notes/components/phone-preview";
import { useNoteAction } from "@/features/notes/hooks/use-notes";
import { isSame, withoutDrawings, type NoteDraft } from "@/features/notes/lib/note-edit";
import { STAGE, formatWhen, stageOf } from "@/features/notes/lib/note-state";
import { buildCards, type NoteCard } from "@/features/notes/reader/note-cards";
import { useLeaveGuard, type UnsavedDraft } from "@/features/questions/hooks/use-leave-guard";
import { adminNotesApi, type NoteDetail } from "@/lib/api/admin-notes";
import { ApiError } from "@/lib/api/errors";
import { cn } from "@/lib/utils/cn";
import { ArrowLeft, Check } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

/**
 * One note: the phone preview beside the words on the card it shows, with its
 * past questions, the team's comments and its history in the other tabs.
 *
 * Any admin edits and marks it checked. Only a superadmin makes it live, and
 * an edit to a live note waits for one.
 */

type Tab = "preview" | "edit" | "questions" | "comments" | "history";

function showError(title: string, error: unknown) {
  const details = error instanceof ApiError ? (error.details as { problems?: unknown } | undefined) : undefined;
  const problems = Array.isArray(details?.problems) ? details.problems.filter((p): p is string => typeof p === "string") : [];
  toast.error(title, {
    description: problems.length ? (
      <ul className="list-disc space-y-0.5 pl-4">{problems.map((line) => <li key={line}>{line}</li>)}</ul>
    ) : (
      <ApiErrorMessage error={error} fallback="Please try again." />
    ),
  });
}

/** What a comment made on this card is about: "Fact 3". */
function placeOf(card: NoteCard): string {
  if (card.kind === "fact") return `Fact ${card.index + 1}`;
  if (card.kind === "slip") return `Mistake ${card.index + 1}`;
  return card.name;
}

const draftOf = (detail: NoteDetail): NoteDraft => ({ title: detail.note.title, content: detail.note.content });

export function NoteWorkspace({ detail }: { detail: NoteDetail }) {
  const { id } = detail;
  const isSuperadmin = useAdminSession().data?.user?.role === "SUPERADMIN";

  /* The copy the edits started from. It follows the server until something is
     typed, so another admin's save never replaces words on this screen. */
  const [base, setBase] = useState(() => ({ hash: detail.baseHash, draft: draftOf(detail) }));
  const [draft, setDraft] = useState(base.draft);
  const isDirty = !isSame(draft, base.draft);
  const isStale = detail.baseHash !== base.hash;
  if (isStale && !isDirty) {
    const next = draftOf(detail);
    setBase({ hash: detail.baseHash, draft: next });
    setDraft(next);
  }

  const [tab, setTab] = useState<Tab>("preview");
  const [view, setView] = useState<"cards" | "scroll">("cards");
  const [index, setIndex] = useState(0);
  const [questionsOf, setQuestionsOf] = useState("all");

  const note = useMemo(() => ({ ...detail.note, title: draft.title, content: draft.content }), [detail.note, draft]);
  const cards = useMemo(() => buildCards(draft.content), [draft.content]);
  const at = Math.min(index, cards.length - 1);
  const card = cards[at];

  const edit = useNoteAction(id, () =>
    adminNotesApi.edit(id, { baseHash: base.hash, title: draft.title, content: withoutDrawings(draft.content) }));
  const check = useNoteAction(id, (checked: boolean) => adminNotesApi.setChecked(id, detail.baseHash, checked));
  const status = useNoteAction(id, (next: "READY" | "DRAFT") => adminNotesApi.setStatus(id, detail.baseHash, next));
  const discard = useNoteAction(id, () => adminNotesApi.discard(id, detail.baseHash));
  const restore = useNoteAction(id, (revisionId: number) => adminNotesApi.restore(id, detail.baseHash, revisionId));
  const relink = useNoteAction(id, () => adminNotesApi.relink(id));
  const comment = useNoteAction(id, (input: { body: string; place?: string }) => adminNotesApi.comment(id, input.body, input.place));
  const resolve = useNoteAction(id, (input: { commentId: number; resolved: boolean }) =>
    adminNotesApi.resolveComment(id, input.commentId, input.resolved));
  const isBusy = [edit, check, status, discard, restore].some((action) => action.isPending);

  async function save() {
    try {
      const saved = await edit.mutateAsync(undefined);
      const next = draftOf(saved);
      setBase({ hash: saved.baseHash, draft: next });
      setDraft(next);
      toast.success(saved.status === "READY" ? "Saved. Students see it once a superadmin makes it live." : "Saved");
    } catch (error) {
      showError("Could not save your changes", error);
      throw error;
    }
  }

  function act<T>(action: { mutate: (input: T, options: { onSuccess: () => void; onError: (error: unknown) => void }) => void }, input: T, done: string, failed: string) {
    action.mutate(input, { onSuccess: () => toast.success(done), onError: (error) => showError(failed, error) });
  }

  const draftRef = useRef<UnsavedDraft | null>(null);
  useEffect(() => {
    draftRef.current = { isDirty: () => isDirty, save };
  });
  const { dialog } = useLeaveGuard(draftRef, "You changed this note and have not saved it. If you carry on, those changes are lost.");

  function openQuestions(of: string) {
    setQuestionsOf(of);
    setTab("questions");
  }

  const stage = STAGE[stageOf({ ...detail, hasPending: detail.pending !== null })];
  const isLive = detail.status === "READY";
  const openComments = detail.comments.filter((c) => !c.resolved).length;
  const tabs = [
    { value: "edit", label: "Edit" },
    { value: "questions", label: `Past questions (${detail.questions.length})` },
    { value: "comments", label: openComments > 0 ? `Comments (${openComments})` : "Comments" },
    { value: "history", label: "History" },
  ];
  /* Beside the phone there is always a panel, so "preview" means Edit there. */
  const panel = tab === "preview" ? "edit" : tab;

  return (
    <div className="sb-enter space-y-5 pb-2">
      <Link href="/notes" className="inline-flex items-center gap-1.5 text-[length:var(--sb-text-sm)] text-[var(--sb-text-secondary)] hover:text-[var(--sb-text)]">
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Study notes
      </Link>

      <PageHeader
        title={detail.note.title}
        description={`${detail.note.subject}, ${detail.note.topic}`}
        meta={
          <>
            <Badge tone={stage.tone}>{stage.label}</Badge>
            {detail.checked ? (
              <span className="text-[length:var(--sb-text-xs)] text-[var(--sb-text-tertiary)]">
                {detail.checked.current ? "Checked" : "Last checked"} by {detail.checked.by}, {formatWhen(detail.checked.at)}
              </span>
            ) : null}
          </>
        }
        action={
          <>
            {detail.checked?.current ? (
              <Button type="button" variant="secondary" disabled={isBusy || isDirty} isLoading={check.isPending} onClick={() => act(check, false, "Check taken off", "Could not take the check off")}>
                Take off the check
              </Button>
            ) : (
              <Button type="button" variant={isSuperadmin ? "secondary" : "primary"} disabled={isBusy || isDirty} isLoading={check.isPending} onClick={() => act(check, true, "Marked as checked", "Could not mark it checked")}>
                <Check className="h-4 w-4" aria-hidden="true" />
                Mark as checked
              </Button>
            )}
            {isSuperadmin && isLive ? (
              <ConfirmButton variant="secondary" confirmLabel="Yes, hide it" disabled={isBusy || isDirty} isLoading={status.isPending && status.variables === "DRAFT"} onConfirm={() => act(status, "DRAFT" as const, "Students no longer see this note", "Could not take it down")}>
                Take down
              </ConfirmButton>
            ) : null}
            {isSuperadmin && (!isLive || detail.pending) ? (
              <ConfirmButton variant="primary" confirmLabel="Yes, make it live" disabled={isBusy || isDirty || detail.blockers.length > 0} isLoading={status.isPending && status.variables === "READY"} onConfirm={() => act(status, "READY" as const, detail.studyModeOn ? "Students can see it now" : "It is live. Students see it once Study Mode is on.", "Could not make it live")}>
                {detail.pending ? "Make changes live" : "Make live"}
              </ConfirmButton>
            ) : null}
          </>
        }
      />

      {isStale && isDirty ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--sb-radius)] border border-[var(--sb-danger-ring)] bg-[var(--sb-danger-soft)] p-3">
          <p className="text-[length:var(--sb-text-sm)] text-[var(--sb-text)]">
            Someone else saved this note while you were editing, so yours can&apos;t be saved over it. Copy what you need, then load theirs.
          </p>
          <ConfirmButton size="sm" variant="secondary" confirmLabel="Yes, drop mine" onConfirm={() => setDraft(base.draft)}>Load the new copy</ConfirmButton>
        </div>
      ) : null}

      {!isLive || detail.pending || detail.blockers.length > 0 ? (
        <section aria-label="Before it goes live" className="space-y-3 rounded-[var(--sb-radius-lg)] border border-[var(--sb-border)] bg-[var(--sb-surface-1)] p-4">
          {detail.pending ? (
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-[length:var(--sb-text-base)] font-medium text-[var(--sb-text)]">
                  Changes by {detail.pending.by} are waiting. Students still see the copy before them.
                </p>
                <details className="mt-1">
                  <summary className="cursor-pointer text-[length:var(--sb-text-sm)] text-[var(--sb-accent-text)]">
                    See {detail.pending.changes.length === 1 ? "the change" : `the ${detail.pending.changes.length} changes`}
                  </summary>
                  <div className="mt-3"><ChangeList changes={detail.pending.changes} /></div>
                </details>
              </div>
              {isSuperadmin ? (
                <ConfirmButton size="sm" variant="secondary" confirmLabel="Yes, drop them" disabled={isBusy || isDirty} isLoading={discard.isPending} onConfirm={() => act(discard, undefined, "The waiting changes are gone", "Could not drop the changes")}>
                  Drop changes
                </ConfirmButton>
              ) : null}
            </div>
          ) : null}
          {detail.blockers.length + detail.warnings.length > 0 ? (
            <div>
              <h2 className="text-[length:var(--sb-text-base)] font-medium text-[var(--sb-text)]">Before it goes live</h2>
              <ul className="mt-1.5 space-y-1 text-[length:var(--sb-text-sm)] leading-relaxed">
                {detail.blockers.map((line) => <li key={line} className="text-[var(--sb-danger)]">{line}</li>)}
                {detail.warnings.map((line) => <li key={line} className="text-[var(--sb-text-secondary)]">{line}</li>)}
              </ul>
            </div>
          ) : (
            <p className="text-[length:var(--sb-text-sm)] text-[var(--sb-text-secondary)]">
              Nothing is left to fix. {isSuperadmin ? "You can make it live." : "A superadmin can make it live."}
            </p>
          )}
        </section>
      ) : null}

      <div className="xl:hidden">
        <FilterChips options={[{ value: "preview", label: "Preview" }, ...tabs]} value={tab} onChange={(value) => setTab(value as Tab)} />
      </div>

      <div className="grid gap-8 xl:grid-cols-[392px_minmax(0,1fr)]">
        <section aria-label="Preview" className={cn("min-w-0", tab !== "preview" && "hidden xl:block")}>
          {/* Taller than most laptop screens: it sticks by its lower edge there, so the whole phone can be reached. */}
          <div className="space-y-3 xl:sticky xl:top-[min(5rem,calc(100dvh-59.25rem))]">
            <FilterChips
              className="justify-center"
              options={[{ value: "cards", label: "Cards" }, { value: "scroll", label: "Scroll" }]}
              value={view}
              onChange={(value) => setView(value as "cards" | "scroll")}
            />
            <PhonePreview note={note} cards={cards} index={at} onIndexChange={setIndex} view={view} onQuestions={(fact) => openQuestions(String(fact))} />
          </div>
        </section>

        <section aria-label="Details" className={cn("min-w-0 space-y-5", tab === "preview" && "hidden xl:block")}>
          <div className="hidden xl:block">
            <FilterChips options={tabs} value={panel} onChange={(value) => setTab(value as Tab)} />
          </div>

          {panel === "edit" ? (
            <div className="max-w-2xl space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-[length:var(--sb-text-lg)] font-semibold text-[var(--sb-text)]">{card.name}</h2>
                <div className="flex gap-2 xl:hidden">
                  <Button type="button" size="sm" variant="secondary" disabled={at === 0} onClick={() => setIndex(at - 1)}>Card before</Button>
                  <Button type="button" size="sm" variant="secondary" disabled={at === cards.length - 1} onClick={() => setIndex(at + 1)}>Next card</Button>
                </div>
              </div>
              <CardEditor key={at} card={card} cards={cards} draft={draft} questions={detail.questions} onChange={setDraft} />
            </div>
          ) : null}
          {panel === "questions" ? (
            <QuestionsTab
              detail={detail}
              fact={questionsOf}
              onFactChange={setQuestionsOf}
              isRelinking={relink.isPending}
              onRelink={() => act(relink, undefined, "Linked", "Could not link the questions")}
            />
          ) : null}
          {panel === "comments" ? (
            <CommentsTab
              detail={detail}
              place={placeOf(card)}
              isSaving={comment.isPending || resolve.isPending}
              onSend={(body, place) =>
                comment.mutateAsync({ body, place }).catch((error: unknown) => {
                  showError("Could not add your comment", error);
                  throw error;
                })}
              onResolve={(commentId, resolved) =>
                resolve.mutate({ commentId, resolved }, { onError: (error) => showError("Could not change the comment", error) })}
            />
          ) : null}
          {panel === "history" ? (
            <HistoryTab
              detail={detail}
              isDirty={isDirty}
              isSaving={isBusy}
              onRestore={(revisionId) => act(restore, revisionId, "The older copy is back", "Could not bring it back")}
            />
          ) : null}
        </section>
      </div>

      {isDirty ? (
        <div className="sticky bottom-[calc(var(--sb-bottom-nav-height)+8px)] z-20 flex items-center justify-between gap-3 rounded-[var(--sb-radius-lg)] border border-[var(--sb-border-hover)] bg-[var(--sb-surface-3)] px-4 py-3 shadow-[var(--sb-shadow-lg)] lg:bottom-4 xl:ml-[424px]">
          <p className="text-[length:var(--sb-text-sm)] text-[var(--sb-text)]">You have changes that are not saved.</p>
          <div className="flex gap-2">
            <ConfirmButton size="sm" variant="secondary" confirmLabel="Yes, undo" disabled={edit.isPending} onConfirm={() => setDraft(base.draft)}>Undo all</ConfirmButton>
            <Button type="button" size="sm" isLoading={edit.isPending} disabled={isStale} onClick={() => void save().catch(() => undefined)}>Save</Button>
          </div>
        </div>
      ) : null}
      {dialog}
    </div>
  );
}
