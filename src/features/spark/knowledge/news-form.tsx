"use client";

import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field, TextArea } from "@/components/ui/field";
import type { UnsavedDraft } from "@/features/questions/hooks/use-leave-guard";
import { adminSparkApi } from "@/lib/api/admin-spark";
import type { AdminSparkBoard, AdminSparkNews } from "@/lib/api/types";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type RefObject, useEffect, useId, useState } from "react";
import { toast } from "sonner";
import {
  CHANGED_MESSAGE,
  emptyNewsForm,
  formButtons,
  isChangedError,
  LIMITS,
  longDay,
  newsFormFrom,
  newsPayload,
  newsProblems,
  newsState,
  sameNewsForm,
  type NewsForm,
  type NewsFormMode,
} from "../lib/knowledge";
import { SparkDialog, SparkNote } from "../spark-dialog";
import { Count, failToast, KNOWLEDGE_KEY, MUTED, Problem, TOUCH } from "./shared";

export type NewsFormTarget = { item: AdminSparkNews | null; mode: NewsFormMode };

const CHOICE = "flex min-h-11 cursor-pointer items-center gap-2.5 text-[length:var(--sb-text-base)] text-[var(--sb-text)] md:min-h-8";

export function NewsFormDialog({
  target,
  boards,
  today,
  isSuperadmin,
  draftRef,
  onClose,
}: {
  target: NewsFormTarget;
  boards: AdminSparkBoard[];
  today: string;
  isSuperadmin: boolean;
  draftRef: RefObject<UnsavedDraft | null>;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const ids = useId();
  const [initial, setInitial] = useState<NewsForm>(() => (target.item ? newsFormFrom(target.item, target.mode) : emptyNewsForm()));
  const [form, setForm] = useState<NewsForm>(initial);
  const [mode, setMode] = useState(target.mode);
  const [updatedAt, setUpdatedAt] = useState(target.item?.updatedAt);
  const [tried, setTried] = useState<boolean | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [conflict, setConflict] = useState<{ newest: AdminSparkNews | null | undefined } | null>(null);

  const dirty = !sameNewsForm(form, initial);
  const problems = tried === null ? {} : newsProblems(form, tried, today);
  const buttons = formButtons(mode, isSuperadmin);
  const set = <K extends keyof NewsForm>(key: K, value: NewsForm[K]) => setForm((now) => ({ ...now, [key]: value }));

  /* So closing or reloading the tab asks first. */
  useEffect(() => {
    draftRef.current = { isDirty: () => dirty, save: () => Promise.reject(new Error("Save from the form.")) };
    return () => {
      draftRef.current = null;
    };
  }, [dirty, draftRef]);

  const save = useMutation({
    mutationFn: (live: boolean) => {
      const payload = newsPayload(form, live, isSuperadmin);
      /* Using an old item again: a superadmin reuses it, an admin writes a new draft. */
      const reuse = target.item && updatedAt && (mode !== "again" || isSuperadmin);
      return reuse && target.item
        ? adminSparkApi.saveNews(target.item.id, { ...payload, updatedAt })
        : adminSparkApi.addNews(payload);
    },
    onSuccess: async (_data, live) => {
      await queryClient.invalidateQueries({ queryKey: KNOWLEDGE_KEY });
      toast.success(mode === "live" ? "Changes saved" : live ? "It is live" : "Saved as a draft");
      onClose();
    },
    onError: (error) => {
      if (isChangedError(error)) setConflict({ newest: undefined });
      else failToast("Could not save", error);
    },
  });

  const loadNewest = useMutation({
    mutationFn: () => queryClient.fetchQuery({ queryKey: KNOWLEDGE_KEY, queryFn: adminSparkApi.knowledge, staleTime: 0 }),
    onSuccess: (data) => setConflict({ newest: data.news.find((entry) => entry.id === target.item?.id) ?? null }),
    onError: (error) => failToast("Could not load the newest", error),
  });

  /* The newest version decides what can be done with it now. */
  const modeFor = (item: AdminSparkNews): NewsFormMode => {
    const state = newsState(item, today);
    return state === "off" ? "again" : state === "draft" ? "draft" : "live";
  };

  const keepMine = (newest: AdminSparkNews) => {
    setUpdatedAt(newest.updatedAt);
    setMode(modeFor(newest));
    setConflict(null);
  };

  const takeNewest = (newest: AdminSparkNews) => {
    const next = newsFormFrom(newest, modeFor(newest));
    setInitial(next);
    setForm(next);
    setTried(null);
    keepMine(newest);
  };

  const submit = (live: boolean) => {
    setTried(live);
    if (Object.keys(newsProblems(form, live, today)).length) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[role="dialog"] [aria-invalid="true"]')?.focus());
      return;
    }
    save.mutate(live);
  };

  const busy = save.isPending;
  const close = () => (dirty ? setLeaving(true) : onClose());
  const title = mode === "add" ? "Add news" : mode === "again" ? "Use this news again" : "Edit news";

  return (
    <SparkDialog open tall title={title} busy={busy} onClose={close}>
      <Field
        label="Title"
        className={TOUCH}
        data-autofocus
        maxLength={LIMITS.title}
        readOnly={busy}
        value={form.title}
        error={problems.title}
        onChange={(event) => set("title", event.target.value)}
      />
      <div className="space-y-1.5">
        <TextArea
          label="What Spark may say"
          rows={5}
          readOnly={busy}
          value={form.fact}
          error={problems.fact}
          onChange={(event) => set("fact", event.target.value)}
        />
        <p className={MUTED}>Write it as a plain fact, up to {LIMITS.fact} letters. Spark uses only what is here.</p>
        <Count length={form.fact.trim().length} limit={LIMITS.fact} />
      </div>
      <fieldset disabled={busy}>
        <legend className="text-[length:var(--sb-text-xs)] font-medium text-[var(--sb-text-secondary)]">Who is it for?</legend>
        <div className="flex flex-wrap gap-x-5">
          {[...boards.map((board) => ({ code: board.code as string | null, name: board.name })), { code: null, name: "Everyone" }].map(
            (option) => (
              <label key={option.code ?? "everyone"} className={CHOICE}>
                <input
                  type="radio"
                  name={`${ids}-board`}
                  className="h-4 w-4 accent-[var(--sb-accent)]"
                  checked={form.boardCode === option.code}
                  onChange={() => set("boardCode", option.code)}
                />
                {option.name}
              </label>
            ),
          )}
        </div>
      </fieldset>
      <div className="space-y-1.5">
        <Field
          label="Official link"
          type="url"
          inputMode="url"
          className={TOUCH}
          placeholder="https://"
          readOnly={busy}
          value={form.sourceUrl}
          error={problems.sourceUrl}
          onChange={(event) => set("sourceUrl", event.target.value)}
        />
        <p className={MUTED}>
          The page where you checked it. Students see this link under the answer. For StudyBond&apos;s own news you can leave it empty.
        </p>
      </div>
      <div className="space-y-1.5">
        <Field
          label="Last day to use it"
          type="date"
          className={`${TOUCH} [color-scheme:dark]`}
          min={today}
          readOnly={busy}
          value={form.lastDay}
          error={problems.lastDay}
          onChange={(event) => set("lastDay", event.target.value)}
        />
        <p className={MUTED}>
          Spark stops using it after this day, so old news never stays up.
          {form.lastDay ? ` You chose ${longDay(form.lastDay)}.` : ""}
        </p>
      </div>
      {isSuperadmin ? (
        <div>
          <label className={CHOICE}>
            <input
              type="checkbox"
              className="h-4 w-4 accent-[var(--sb-accent)]"
              disabled={busy}
              checked={form.checked}
              aria-invalid={Boolean(problems.checked) || undefined}
              aria-describedby={problems.checked ? `${ids}-checked` : undefined}
              onChange={(event) => set("checked", event.target.checked)}
            />
            I checked this today.
          </label>
          <Problem id={`${ids}-checked`}>{problems.checked}</Problem>
        </div>
      ) : (
        <SparkNote tone="plain">
          {mode === "live" ? "Only a superadmin can change news that is live." : "Only a superadmin can put news live. You can save a draft."}
        </SparkNote>
      )}

      {conflict ? (
        <div role="alert" className="space-y-2.5">
          <SparkNote tone="warning">{CHANGED_MESSAGE} Your words are still here.</SparkNote>
          {conflict.newest === undefined ? (
            <Button type="button" variant="secondary" className={TOUCH} autoFocus isLoading={loadNewest.isPending} onClick={() => loadNewest.mutate()}>
              See the newest
            </Button>
          ) : conflict.newest === null ? (
            <p className={MUTED}>It has since been deleted. Copy your words if you want to keep them, then close this.</p>
          ) : (
            <>
              <div className="space-y-1 rounded-[var(--sb-radius)] border border-[var(--sb-border)] bg-[var(--sb-bg-inset)] p-3 text-[length:var(--sb-text-sm)] text-[var(--sb-text-secondary)]">
                <p className="break-words font-medium text-[var(--sb-text)]">{conflict.newest.title}</p>
                <p className="whitespace-pre-line break-words">{conflict.newest.fact}</p>
                <p className="break-all">
                  {conflict.newest.boardCode ?? "Everyone"} · Last day {longDay(conflict.newest.lastDay)}
                  {conflict.newest.sourceUrl ? ` · ${conflict.newest.sourceUrl}` : ""}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="secondary" className={TOUCH} autoFocus onClick={() => conflict.newest && keepMine(conflict.newest)}>
                  Keep my words
                </Button>
                <ConfirmButton className={TOUCH} confirmLabel="Yes, replace" onConfirm={() => conflict.newest && takeNewest(conflict.newest)}>
                  Replace my words with these
                </ConfirmButton>
              </div>
              <p className={MUTED}>If you keep your words and save, they go over the newest.</p>
            </>
          )}
        </div>
      ) : null}

      <div className="sticky -bottom-[22px] -mx-[22px] -mb-[22px] flex flex-wrap justify-end gap-2 border-t border-[var(--sb-border)] bg-[var(--sb-surface-2)] px-[22px] py-3">
        {leaving ? (
          <>
            <p role="alert" className="w-full text-[length:var(--sb-text-sm)] text-[var(--sb-text)]">
              Close without saving? What you typed will be lost.
            </p>
            <Button type="button" variant="secondary" className={TOUCH} autoFocus onClick={() => setLeaving(false)}>
              Keep editing
            </Button>
            <Button type="button" variant="danger" className={TOUCH} onClick={onClose}>
              Close without saving
            </Button>
          </>
        ) : (
          <>
            <Button type="button" variant="ghost" className={TOUCH} disabled={busy} onClick={close}>
              Cancel
            </Button>
            {[...buttons].reverse().map((button) => (
              <Button
                key={button.label}
                type="button"
                variant={button.live || buttons.length === 1 ? "primary" : "secondary"}
                className={TOUCH}
                disabled={busy || conflict !== null}
                isLoading={busy && save.variables === button.live}
                onClick={() => submit(button.live)}
              >
                {button.label}
              </Button>
            ))}
          </>
        )}
      </div>
    </SparkDialog>
  );
}
