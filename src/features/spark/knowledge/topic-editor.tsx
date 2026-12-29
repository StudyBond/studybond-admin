"use client";

import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field, TextArea } from "@/components/ui/field";
import type { UnsavedDraft } from "@/features/questions/hooks/use-leave-guard";
import { adminSparkApi } from "@/lib/api/admin-spark";
import type { AdminSparkFillIn, AdminSparkKnowledge, AdminSparkTopic } from "@/lib/api/types";
import { cn } from "@/lib/utils/cn";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type RefObject, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  CHANGED_MESSAGE,
  changedLine,
  isChangedError,
  isNewer,
  LIMITS,
  topicDirty,
  topicDraft,
  topicProblems,
  withTopic,
  type TopicDraft,
} from "../lib/knowledge";
import { SparkNote } from "../spark-dialog";
import { CARD, Count, failToast, KNOWLEDGE_KEY, MUTED, TOUCH } from "./shared";
import { TopicVersions } from "./topic-versions";

export function TopicEditor({
  topic,
  fillIns,
  isSuperadmin,
  draftRef,
  onCreated,
  onBack,
}: {
  /** The saved topic as last read; null while writing a new one. */
  topic: AdminSparkTopic | null;
  fillIns: AdminSparkFillIn[];
  isSuperadmin: boolean;
  draftRef: RefObject<UnsavedDraft | null>;
  onCreated: (id: number) => void;
  onBack: () => void;
}) {
  const queryClient = useQueryClient();
  const headingRef = useRef<HTMLHeadingElement>(null);
  /* The save the words on screen started from. */
  const [base, setBase] = useState(topic);
  const [draft, setDraft] = useState<TopicDraft>(() => topicDraft(topic));
  const [tried, setTried] = useState(false);
  const [conflict, setConflict] = useState<{ newest: AdminSparkTopic | undefined } | null>(null);

  const dirty = isSuperadmin && topicDirty(draft, base);
  const problems = topicProblems(draft);
  const set = <K extends keyof TopicDraft>(key: K, value: TopicDraft[K]) => setDraft((now) => ({ ...now, [key]: value }));

  const load = (next: AdminSparkTopic) => {
    setBase(next);
    setDraft(topicDraft(next));
    setTried(false);
    setConflict(null);
  };

  /* With nothing typed, a later save by someone else is simply shown. */
  if (topic && base && !dirty && !conflict && isNewer(topic, base)) load(topic);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const apply = (saved: AdminSparkTopic) => {
    queryClient.setQueryData<AdminSparkKnowledge>(KNOWLEDGE_KEY, (data) => (data ? withTopic(data, saved) : data));
    void queryClient.invalidateQueries({ queryKey: KNOWLEDGE_KEY });
  };

  const save = useMutation({
    mutationFn: () => {
      const words = { title: draft.title.trim(), body: draft.body.trim() };
      return base
        ? adminSparkApi.saveTopic(base.id, { ...words, hidden: draft.hidden, updatedAt: base.updatedAt })
        : adminSparkApi.addTopic(words);
    },
    onSuccess: (saved) => {
      apply(saved);
      load(saved);
      if (!base) onCreated(saved.id);
      toast.success(base ? "Saved" : "Topic added");
    },
    onError: (error) => {
      if (isChangedError(error)) setConflict({ newest: undefined });
      else failToast("Could not save the topic", error);
    },
  });

  /* Throws when nothing was saved, so "Save and continue" stays put. */
  const submit = async () => {
    setTried(true);
    if (conflict) {
      toast.error(CHANGED_MESSAGE);
      throw new Error(CHANGED_MESSAGE);
    }
    const problem = problems.title ?? problems.body;
    if (problem) {
      toast.error(problem);
      throw new Error(problem);
    }
    await save.mutateAsync();
  };

  useEffect(() => {
    draftRef.current = { isDirty: () => dirty, save: submit };
    return () => {
      draftRef.current = null;
    };
  });

  const loadNewest = useMutation({
    mutationFn: () => queryClient.fetchQuery({ queryKey: KNOWLEDGE_KEY, queryFn: adminSparkApi.knowledge, staleTime: 0 }),
    onSuccess: (data) => {
      const newest = data.topics.find((entry) => entry.id === base?.id);
      if (newest) setConflict({ newest });
      else toast.error("This topic is no longer there.");
    },
    onError: (error) => failToast("Could not load the newest", error),
  });

  const busy = save.isPending;
  const price = fillIns.find((fill) => fill.name === "premium_price");

  return (
    <div className="space-y-4">
      <Button type="button" variant="secondary" className={TOUCH} disabled={busy} onClick={onBack}>
        Back to topics
      </Button>

      <form
        className={cn(CARD, "flex max-w-3xl flex-col gap-4")}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy) void submit().catch(() => {});
        }}
      >
        <div>
          <h2 ref={headingRef} tabIndex={-1} className="text-[length:var(--sb-text-lg)] font-semibold text-[var(--sb-text)] outline-none">
            {base ? (isSuperadmin ? "Edit topic" : "Topic") : "New topic"}
          </h2>
          {base ? <p className={MUTED}>{changedLine(base.updatedAt, base.updatedBy)}</p> : null}
        </div>
        {!isSuperadmin ? <SparkNote tone="plain">Only a superadmin can change the guide.</SparkNote> : null}

        <Field
          label="Title"
          className={TOUCH}
          maxLength={LIMITS.title}
          readOnly={!isSuperadmin || busy}
          value={draft.title}
          error={tried ? problems.title : undefined}
          onChange={(event) => set("title", event.target.value)}
        />
        <div className="space-y-1.5">
          <TextArea
            label="What Spark should know"
            rows={14}
            className="text-[length:var(--sb-text-md)]"
            readOnly={!isSuperadmin || busy}
            value={draft.body}
            /* A wrong fill-in is pointed out while typing; the rest after a try. */
            error={tried || problems.body?.startsWith("Spark cannot") ? problems.body : undefined}
            onChange={(event) => set("body", event.target.value)}
          />
          <Count length={draft.body.trim().length} limit={LIMITS.body} />
          {price && draft.body.includes("{{premium_price}}") ? (
            <p className={cn(MUTED, "break-words")}>
              Spark swaps {"{{premium_price}}"} for: {price.now}
            </p>
          ) : null}
        </div>

        {base ? (
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[length:var(--sb-text-base)] text-[var(--sb-text)]">
            <input
              type="checkbox"
              role="switch"
              className="peer sr-only"
              checked={!draft.hidden}
              disabled={!isSuperadmin || busy}
              onChange={(event) => set("hidden", !event.target.checked)}
            />
            <span
              aria-hidden="true"
              className="relative h-6 w-11 shrink-0 rounded-full border border-[var(--sb-border-active)] bg-[var(--sb-surface-3)] after:absolute after:left-0.5 after:top-0.5 after:h-[18px] after:w-[18px] after:rounded-full after:bg-[var(--sb-text-secondary)] after:transition-transform peer-checked:border-[var(--sb-accent)] peer-checked:bg-[var(--sb-accent)] peer-checked:after:translate-x-5 peer-checked:after:bg-[#0a0a0a] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--sb-accent)] peer-disabled:opacity-50"
            />
            Spark can use this topic
          </label>
        ) : null}

        {conflict ? (
          <div role="alert" className="space-y-2.5">
            <SparkNote tone="warning">{CHANGED_MESSAGE} Your words are still here.</SparkNote>
            {conflict.newest ? (
              <>
                <div className="space-y-1.5 rounded-[var(--sb-radius)] border border-[var(--sb-border)] bg-[var(--sb-bg-inset)] p-3">
                  <p className="break-words text-[length:var(--sb-text-base)] font-medium text-[var(--sb-text)]">{conflict.newest.title}</p>
                  <p className="max-h-60 overflow-y-auto whitespace-pre-wrap break-words text-[length:var(--sb-text-sm)] text-[var(--sb-text-secondary)]">
                    {conflict.newest.body}
                  </p>
                  <p className={MUTED}>
                    {conflict.newest.hidden ? "Hidden from Spark. " : ""}
                    {changedLine(conflict.newest.updatedAt, conflict.newest.updatedBy)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    className={TOUCH}
                    autoFocus
                    onClick={() => {
                      setBase(conflict.newest ?? base);
                      setConflict(null);
                    }}
                  >
                    Keep my words
                  </Button>
                  <ConfirmButton className={TOUCH} confirmLabel="Yes, replace" onConfirm={() => conflict.newest && load(conflict.newest)}>
                    Replace my words with these
                  </ConfirmButton>
                </div>
                <p className={MUTED}>If you keep your words and save, they go over the newest.</p>
              </>
            ) : (
              <Button type="button" variant="secondary" className={TOUCH} autoFocus isLoading={loadNewest.isPending} onClick={() => loadNewest.mutate()}>
                See the newest
              </Button>
            )}
          </div>
        ) : null}

        {isSuperadmin ? (
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" className={TOUCH} isLoading={busy} disabled={!dirty || conflict !== null}>
              Save
            </Button>
            {dirty ? <p className={MUTED}>Not saved yet.</p> : null}
          </div>
        ) : null}
      </form>

      {base ? (
        <TopicVersions
          topic={base}
          isSuperadmin={isSuperadmin}
          dirty={dirty}
          disabled={busy || conflict !== null}
          onRestored={(saved) => {
            apply(saved);
            load(saved);
          }}
          onChanged={() => setConflict({ newest: undefined })}
        />
      ) : null}
    </div>
  );
}
