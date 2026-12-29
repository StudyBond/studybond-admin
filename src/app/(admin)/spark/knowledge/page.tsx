"use client";

import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { useAdminSession } from "@/features/admin-auth/hooks/use-admin-session";
import { type UnsavedDraft, useLeaveGuard } from "@/features/questions/hooks/use-leave-guard";
import { GuideTab, type OpenTopic } from "@/features/spark/knowledge/guide-tab";
import type { NewsFormTarget } from "@/features/spark/knowledge/news-form";
import { NewsTab } from "@/features/spark/knowledge/news-tab";
import { KNOWLEDGE_KEY, TOUCH } from "@/features/spark/knowledge/shared";
import { type KnowledgeTab, lagosToday, LIMITS, readTab } from "@/features/spark/lib/knowledge";
import { adminSparkApi } from "@/lib/api/admin-spark";
import { cn } from "@/lib/utils/cn";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { Suspense, useRef, useState } from "react";

const TITLE = "What Spark knows";

const TABS: Array<{ id: KnowledgeTab; label: string; line: string }> = [
  {
    id: "news",
    label: "Latest news",
    line: "Facts Spark may tell students, like exam dates and new features. Spark opens one only when a student asks about it.",
  },
  {
    id: "guide",
    label: "StudyBond guide",
    line: "Spark opens one topic only when a student asks about it. Your changes are used from the next question.",
  },
];

export default function SparkKnowledgePage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Knowledge />
    </Suspense>
  );
}

function Knowledge() {
  const tab = readTab(useSearchParams().get("tab"));
  const session = useAdminSession();
  const knowledge = useQuery({ queryKey: KNOWLEDGE_KEY, queryFn: adminSparkApi.knowledge });
  const [form, setForm] = useState<NewsFormTarget | null>(null);
  const [open, setOpen] = useState<OpenTopic>(null);
  const draftRef = useRef<UnsavedDraft | null>(null);
  const leave = useLeaveGuard(draftRef, "You have words you have not saved. If you carry on, they are lost.");

  const isSuperadmin = session.data?.user?.role === "SUPERADMIN";
  const active = TABS.find((entry) => entry.id === tab) ?? TABS[0];
  const data = knowledge.data;

  const showTab = (next: KnowledgeTab) => {
    if (next === tab) return;
    leave.guard(() => {
      setOpen(null);
      /* Next keeps useSearchParams in step with this, without a page load. */
      window.history.replaceState(null, "", `?tab=${next}`);
    });
  };

  const onTabKey = (event: React.KeyboardEvent) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next: KnowledgeTab = event.key === "Home" ? "news" : event.key === "End" ? "guide" : tab === "news" ? "guide" : "news";
    document.getElementById(`knowledge-tab-${next}`)?.focus();
    showTab(next);
  };

  let action = null;
  if (data && tab === "news") {
    action = (
      <Button type="button" className={TOUCH} onClick={() => setForm({ item: null, mode: "add" })}>
        Add news
      </Button>
    );
  } else if (data && isSuperadmin && open === null) {
    action = (
      <Button type="button" className={TOUCH} disabled={data.topics.length >= LIMITS.topics} onClick={() => setOpen("new")}>
        Add topic
      </Button>
    );
  }

  return (
    <div className="sb-enter space-y-6 pb-2">
      <PageHeader title={TITLE} description={active.line} action={action} />

      <div role="tablist" aria-label="What Spark knows" className="flex gap-1 border-b border-[var(--sb-border)]">
        {TABS.map((entry) => {
          const selected = entry.id === tab;
          return (
            <button
              key={entry.id}
              type="button"
              role="tab"
              id={`knowledge-tab-${entry.id}`}
              aria-selected={selected}
              aria-controls="knowledge-panel"
              tabIndex={selected ? 0 : -1}
              data-focus-fallback={selected && open === null ? "" : undefined}
              onClick={() => showTab(entry.id)}
              onKeyDown={onTabKey}
              className={cn(
                "-mb-px h-11 border-b-2 px-3 text-[length:var(--sb-text-base)] font-medium",
                selected
                  ? "border-[var(--sb-accent)] text-[var(--sb-text)]"
                  : "border-transparent text-[var(--sb-text-secondary)] hover:text-[var(--sb-text)]",
              )}
            >
              {entry.label}
            </button>
          );
        })}
      </div>

      <div role="tabpanel" id="knowledge-panel" aria-labelledby={`knowledge-tab-${tab}`}>
        {knowledge.isLoading || session.isLoading ? (
          <div className="space-y-3" role="status" aria-label="Loading">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
          </div>
        ) : !data ? (
          <ErrorState title="Could not load what Spark knows" error={knowledge.error} onRetry={() => void knowledge.refetch()} />
        ) : tab === "news" ? (
          <NewsTab
            news={data.news}
            boards={data.boards}
            today={lagosToday()}
            isSuperadmin={isSuperadmin}
            form={form}
            onForm={setForm}
            draftRef={draftRef}
          />
        ) : (
          <GuideTab
            topics={data.topics}
            fillIns={data.fillIns}
            isSuperadmin={isSuperadmin}
            open={open}
            onOpen={setOpen}
            onLeave={() => leave.guard(() => setOpen(null))}
            draftRef={draftRef}
          />
        )}
      </div>

      {leave.dialog}
    </div>
  );
}
