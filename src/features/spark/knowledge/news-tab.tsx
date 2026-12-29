"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { UnsavedDraft } from "@/features/questions/hooks/use-leave-guard";
import { adminSparkApi } from "@/lib/api/admin-spark";
import type { AdminSparkBoard, AdminSparkNews } from "@/lib/api/types";
import { cn } from "@/lib/utils/cn";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type RefObject, useState } from "react";
import { toast } from "sonner";
import {
  cardActions,
  isChangedError,
  CHANGED_MESSAGE,
  longDay,
  newsState,
  offReason,
  safeHttpsUrl,
  shortDay,
  sortNews,
  type CardAction,
  type NewsState,
} from "../lib/knowledge";
import { SparkDialog } from "../spark-dialog";
import { NewsFormDialog, type NewsFormTarget } from "./news-form";
import { CARD, failToast, KNOWLEDGE_KEY, LINK, MUTED, TOUCH } from "./shared";

const STATE_BADGE = {
  live: { tone: "success", label: "Live" },
  check: { tone: "warning", label: "Check it again" },
  draft: { tone: "neutral", label: "Draft" },
} as const;

const ACTION_LABEL: Record<CardAction, string> = {
  stillTrue: "Still true",
  edit: "Edit",
  takeOff: "Take off",
  delete: "Delete",
  useAgain: "Use again",
};

type ConfirmKind = "stillTrue" | "takeOff" | "delete";

const CONFIRM: Record<ConfirmKind, { title: string; body: string; yes: string; done: string; failed: string }> = {
  stillTrue: {
    title: "Is this still true?",
    body: "Open the official page and check it before you press yes.",
    yes: "Yes, still true",
    done: "Marked as checked today",
    failed: "Could not mark it as checked",
  },
  takeOff: {
    title: "Take this off?",
    body: "Spark stops using it from the next question.",
    yes: "Yes, take it off",
    done: "Taken off",
    failed: "Could not take it off",
  },
  delete: {
    title: "Delete this draft?",
    body: "It is gone for good. You cannot bring it back.",
    yes: "Yes, delete it",
    done: "Draft deleted",
    failed: "Could not delete the draft",
  },
};

function SourceLink({ url }: { url: string }) {
  const safe = safeHttpsUrl(url);
  return safe ? (
    <a href={safe} target="_blank" rel="noopener noreferrer" className={cn(LINK, "min-w-0 break-all max-md:inline-flex max-md:min-h-11 max-md:items-center")}>
      {safe}
    </a>
  ) : (
    <span className="break-all">{url}</span>
  );
}

function NewsCard({
  item,
  state,
  isSuperadmin,
  onAction,
}: {
  item: AdminSparkNews;
  state: NewsState;
  isSuperadmin: boolean;
  onAction: (action: CardAction, item: AdminSparkNews) => void;
}) {
  const { actions, note } = cardActions(state, isSuperadmin);
  const badge = state === "off" ? null : STATE_BADGE[state];
  return (
    <li className={cn(CARD, "flex flex-col gap-3 md:flex-row md:items-start md:justify-between md:gap-5")}>
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="min-w-0 break-words text-[length:var(--sb-text-md)] font-semibold text-[var(--sb-text)]">{item.title}</h3>
          {badge ? <Badge tone={badge.tone}>{badge.label}</Badge> : null}
          <Badge>{item.boardCode ?? "Everyone"}</Badge>
        </div>
        <p className="max-w-3xl whitespace-pre-line break-words text-[length:var(--sb-text-base)] leading-relaxed text-[var(--sb-text-secondary)]">
          {item.fact}
        </p>
        {item.sourceUrl ? (
          <p className={cn(MUTED, "max-md:flex max-md:items-center max-md:gap-1.5")}>
            <span>Source:</span> <SourceLink url={item.sourceUrl} />
          </p>
        ) : null}
        <p className={MUTED}>
          {state === "off"
            ? `${offReason(item)}.`
            : `${item.checkedAt ? `Checked ${shortDay(item.checkedAt)}.` : "Not checked yet."} Comes off on ${longDay(item.lastDay)}.`}
        </p>
        {state === "draft" ? <p className={MUTED}>Spark can&apos;t see this one until you put it live.</p> : null}
        {note ? <p className={MUTED}>{note}</p> : null}
      </div>
      {actions.length ? (
        <div className="flex shrink-0 flex-wrap gap-2">
          {actions.map((action) => (
            <Button
              key={action}
              type="button"
              variant={action === "delete" || action === "takeOff" ? "danger" : "secondary"}
              className={TOUCH}
              aria-label={`${ACTION_LABEL[action]}: ${item.title}`}
              onClick={() => onAction(action, item)}
            >
              {ACTION_LABEL[action]}
            </Button>
          ))}
        </div>
      ) : null}
    </li>
  );
}

export function NewsTab({
  news,
  boards,
  today,
  isSuperadmin,
  form,
  onForm,
  draftRef,
}: {
  news: AdminSparkNews[];
  boards: AdminSparkBoard[];
  today: string;
  isSuperadmin: boolean;
  form: NewsFormTarget | null;
  onForm: (target: NewsFormTarget | null) => void;
  draftRef: RefObject<UnsavedDraft | null>;
}) {
  const queryClient = useQueryClient();
  const [asking, setAsking] = useState<{ kind: ConfirmKind; item: AdminSparkNews } | null>(null);
  const { current, off } = sortNews(news, today);
  const refresh = () => queryClient.invalidateQueries({ queryKey: KNOWLEDGE_KEY });

  const act = useMutation({
    mutationFn: ({ kind, item }: { kind: ConfirmKind; item: AdminSparkNews }) =>
      kind === "stillTrue"
        ? adminSparkApi.newsStillTrue(item.id)
        : kind === "takeOff"
          ? adminSparkApi.takeNewsOff(item.id)
          : adminSparkApi.deleteNews(item.id),
    /* The list is read again before the dialog closes, so focus lands on what is really there. */
    onSuccess: async (_data, { kind }) => {
      await refresh();
      setAsking(null);
      toast.success(CONFIRM[kind].done);
    },
    onError: async (error, { kind }) => {
      await refresh();
      setAsking(null);
      failToast(isChangedError(error) ? CHANGED_MESSAGE : CONFIRM[kind].failed, error);
    },
  });

  const onAction = (action: CardAction, item: AdminSparkNews) => {
    if (action === "edit") onForm({ item, mode: newsState(item, today) === "draft" ? "draft" : "live" });
    else if (action === "useAgain") onForm({ item, mode: "again" });
    else setAsking({ kind: action, item });
  };

  const card = (item: AdminSparkNews) => (
    <NewsCard key={item.id} item={item} state={newsState(item, today)} isSuperadmin={isSuperadmin} onAction={onAction} />
  );
  const confirm = asking ? CONFIRM[asking.kind] : null;

  return (
    <div className="space-y-8">
      {current.length ? (
        <ul className="space-y-3">{current.map(card)}</ul>
      ) : (
        <div className={CARD}>
          <EmptyState title="No news yet" description="Press Add news to write the first fact Spark may tell students." />
        </div>
      )}

      {off.length ? (
        <section className="space-y-3">
          <h2 className="text-[length:var(--sb-text-lg)] font-semibold text-[var(--sb-text)]">Taken off</h2>
          <ul className="space-y-3">{off.map(card)}</ul>
        </section>
      ) : null}

      <SparkDialog open={asking !== null} title={confirm?.title ?? ""} busy={act.isPending} onClose={() => setAsking(null)}>
        <p className="break-words text-[length:var(--sb-text-base)] font-medium text-[var(--sb-text)]">{asking?.item.title}</p>
        <p className="text-[length:var(--sb-text-sm)] leading-relaxed text-[var(--sb-text-secondary)]">{confirm?.body}</p>
        {asking?.kind === "stillTrue" ? (
          <p className="text-[length:var(--sb-text-sm)] text-[var(--sb-text-secondary)]">
            {asking.item.sourceUrl ? <SourceLink url={asking.item.sourceUrl} /> : "This one has no official link."}
          </p>
        ) : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="secondary" className={TOUCH} data-autofocus disabled={act.isPending} onClick={() => setAsking(null)}>
            Cancel
          </Button>
          <Button
            type="button"
            variant={asking?.kind === "stillTrue" ? "primary" : "danger"}
            className={TOUCH}
            isLoading={act.isPending}
            onClick={() => asking && act.mutate(asking)}
          >
            {confirm?.yes}
          </Button>
        </div>
      </SparkDialog>

      {form ? (
        <NewsFormDialog
          target={form}
          boards={boards}
          today={today}
          isSuperadmin={isSuperadmin}
          draftRef={draftRef}
          onClose={() => onForm(null)}
        />
      ) : null}
    </div>
  );
}
