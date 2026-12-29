"use client";

import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { adminSparkApi } from "@/lib/api/admin-spark";
import type { AdminSparkTopic, AdminSparkTopicVersion } from "@/lib/api/types";
import { cn } from "@/lib/utils/cn";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { dayAndTime, isChangedError } from "../lib/knowledge";
import { SparkDialog, SparkNote } from "../spark-dialog";
import { CARD, failToast, MUTED, TOUCH } from "./shared";

export function TopicVersions({
  topic,
  isSuperadmin,
  dirty,
  disabled,
  onRestored,
  onChanged,
}: {
  topic: AdminSparkTopic;
  isSuperadmin: boolean;
  /** There are unsaved words that bringing one back would replace. */
  dirty: boolean;
  disabled: boolean;
  onRestored: (topic: AdminSparkTopic) => void;
  /** Someone else saved first. */
  onChanged: () => void;
}) {
  const queryClient = useQueryClient();
  const key = ["admin", "spark", "topic-versions", topic.id, topic.updatedAt];
  /* The old list stays up while it is read again after a save. */
  const versions = useQuery({
    queryKey: key,
    queryFn: () => adminSparkApi.topicVersions(topic.id),
    placeholderData: (previous) => previous,
  });
  const [viewing, setViewing] = useState<number | null>(null);
  const [asking, setAsking] = useState<AdminSparkTopicVersion | null>(null);

  const restore = useMutation({
    mutationFn: (versionId: number) => adminSparkApi.restoreTopic(topic.id, versionId, topic.updatedAt),
    onSuccess: (saved) => {
      setAsking(null);
      setViewing(null);
      onRestored(saved);
      toast.success("Brought back");
    },
    onError: (error) => {
      setAsking(null);
      if (isChangedError(error)) {
        onChanged();
        void queryClient.invalidateQueries({ queryKey: key });
      } else failToast("Could not bring it back", error);
    },
  });

  return (
    <section className={cn(CARD, "max-w-3xl space-y-3")}>
      <h2 data-focus-fallback tabIndex={-1} className="text-[length:var(--sb-text-lg)] font-semibold text-[var(--sb-text)] outline-none">
        Earlier versions
      </h2>
      {versions.isLoading ? (
        <Skeleton className="h-24 w-full" />
      ) : !versions.data ? (
        <ErrorState title="Could not load earlier versions" error={versions.error} onRetry={() => void versions.refetch()} />
      ) : versions.data.length === 0 ? (
        <p className={MUTED}>No earlier versions yet. One is kept each time the topic is changed.</p>
      ) : (
        <ul className="divide-y divide-[var(--sb-border)]">
          {versions.data.map((version) => {
            const shown = viewing === version.id;
            const when = dayAndTime(version.savedAt);
            return (
              <li key={version.id} className="space-y-2.5 py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[length:var(--sb-text-sm)] text-[var(--sb-text-secondary)]">
                    {when}
                    {version.savedBy ? ` by ${version.savedBy.name}` : ""}
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    className={TOUCH}
                    aria-expanded={shown}
                    aria-label={`${shown ? "Hide" : "View"} the words from ${when}`}
                    onClick={() => setViewing(shown ? null : version.id)}
                  >
                    {shown ? "Hide" : "View"}
                  </Button>
                </div>
                {shown ? (
                  <div className="space-y-2.5">
                    <div className="space-y-1.5 rounded-[var(--sb-radius)] border border-[var(--sb-border)] bg-[var(--sb-bg-inset)] p-3">
                      <p className="break-words text-[length:var(--sb-text-base)] font-medium text-[var(--sb-text)]">{version.title}</p>
                      <p className="whitespace-pre-wrap break-words text-[length:var(--sb-text-base)] leading-relaxed text-[var(--sb-text-secondary)]">
                        {version.body}
                      </p>
                    </div>
                    {isSuperadmin ? (
                      <Button type="button" variant="secondary" className={TOUCH} disabled={disabled} onClick={() => setAsking(version)}>
                        Bring this one back
                      </Button>
                    ) : (
                      <SparkNote tone="plain">Only a superadmin can bring an earlier version back.</SparkNote>
                    )}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <SparkDialog open={asking !== null} title="Bring this one back?" busy={restore.isPending} onClose={() => setAsking(null)}>
        <p className="text-[length:var(--sb-text-sm)] leading-relaxed text-[var(--sb-text-secondary)]">
          The words from {asking ? dayAndTime(asking.savedAt) : ""} replace the topic. Spark uses them from the next question.
        </p>
        {dirty ? <SparkNote tone="warning">The changes you have not saved will be lost.</SparkNote> : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="secondary" className={TOUCH} data-autofocus disabled={restore.isPending} onClick={() => setAsking(null)}>
            Cancel
          </Button>
          <Button type="button" className={TOUCH} isLoading={restore.isPending} onClick={() => asking && restore.mutate(asking.id)}>
            Yes, bring it back
          </Button>
        </div>
      </SparkDialog>
    </section>
  );
}
