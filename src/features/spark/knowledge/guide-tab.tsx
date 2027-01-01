"use client";

import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import type { UnsavedDraft } from "@/features/questions/hooks/use-leave-guard";
import type { AdminSparkFillIn, AdminSparkTopic } from "@/lib/api/types";
import { cn } from "@/lib/utils/cn";
import { type RefObject, useEffect, useRef } from "react";
import { changedLine, LIMITS, sortTopics } from "../lib/knowledge";
import { SparkNote } from "../spark-dialog";
import { CARD, MUTED } from "./shared";
import { TopicEditor } from "./topic-editor";

export type OpenTopic = number | "new" | null;

export function GuideTab({
  topics,
  fillIns,
  isSuperadmin,
  open,
  onOpen,
  onLeave,
  draftRef,
}: {
  topics: AdminSparkTopic[];
  fillIns: AdminSparkFillIn[];
  isSuperadmin: boolean;
  open: OpenTopic;
  onOpen: (open: OpenTopic) => void;
  /** Closes the editor, asking first if there are unsaved words. */
  onLeave: () => void;
  draftRef: RefObject<UnsavedDraft | null>;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const lastOpen = useRef<OpenTopic>(null);

  /* Back on the list, focus goes to the topic that was open. */
  useEffect(() => {
    const last = lastOpen.current;
    lastOpen.current = open;
    if (open === null && last !== null) {
      const row = listRef.current?.querySelector<HTMLElement>(`[data-topic="${last}"]`);
      (row ?? document.querySelector<HTMLElement>("[data-focus-fallback]"))?.focus();
    }
  }, [open]);

  if (open !== null) {
    const topic = open === "new" ? null : (topics.find((entry) => entry.id === open) ?? null);
    return (
      <TopicEditor topic={topic} fillIns={fillIns} isSuperadmin={isSuperadmin} draftRef={draftRef} onCreated={onOpen} onBack={onLeave} />
    );
  }

  return (
    <div ref={listRef} className="space-y-3">
      {!isSuperadmin ? <SparkNote tone="plain">Only a superadmin can change the guide. You can read all of it.</SparkNote> : null}
      {isSuperadmin && topics.length >= LIMITS.topics ? (
        <SparkNote tone="plain">The guide has {LIMITS.topics} topics, which is the most it can hold.</SparkNote>
      ) : null}
      {topics.length ? (
        <ul className="space-y-3">
          {sortTopics(topics).map((topic) => (
            <li key={topic.id}>
              <button
                type="button"
                data-topic={topic.id}
                onClick={() => onOpen(topic.id)}
                className={cn(CARD, "flex w-full flex-col gap-1.5 text-left hover:border-[var(--sb-border-hover)]")}
              >
                <span className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 break-words text-[length:var(--sb-text-md)] font-semibold text-[var(--sb-text)]">{topic.title}</span>
                  {topic.hidden ? <Badge tone="warning">Hidden from Spark</Badge> : null}
                </span>
                <span className="line-clamp-2 break-words text-[length:var(--sb-text-base)] leading-relaxed text-[var(--sb-text-secondary)]">
                  {topic.body}
                </span>
                <span className={MUTED}>{changedLine(topic.updatedAt, topic.updatedBy)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className={CARD}>
          <EmptyState
            title="No topics yet"
            description={isSuperadmin ? "Press Add topic to write the first one." : "A superadmin has not written any yet."}
          />
        </div>
      )}
    </div>
  );
}
