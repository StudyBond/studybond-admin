"use client";

import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { EngagementView } from "@/features/videos/engagement-view";
import { LibraryView } from "@/features/videos/library-view";
import { VideoEditor } from "@/features/videos/video-editor";
import { adminVideosApi } from "@/lib/api/admin-videos";
import { cn } from "@/lib/utils/cn";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

/**
 * Videos: how our YouTube videos are doing with students, and the videos
 * themselves with the questions each one works through.
 *
 * Students see a video under the written explanation of every question
 * linked here, playing only that question's part. A video switched off
 * disappears for students everywhere; its links and numbers stay.
 */

const TABS = [
  { value: "engagement", label: "Engagement" },
  { value: "library", label: "Add and edit" },
] as const;

export default function VideosPage() {
  const queryClient = useQueryClient();
  const listQuery = useQuery({
    queryKey: ["admin", "videos"],
    queryFn: () => adminVideosApi.list(),
    staleTime: 15_000,
  });
  const videos = listQuery.data?.videos ?? [];
  const [tab, setTab] = useState<(typeof TABS)[number]["value"]>("engagement");
  const [editId, setEditId] = useState<number | null>(null);
  const editing = videos.find((v) => v.id === editId);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin", "videos"] });
  const edit = (id: number | null) => {
    setTab("library");
    setEditId(id);
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  return (
    <div className="sb-enter space-y-8 pb-6">
      <header className="flex flex-wrap items-end gap-x-7 border-b border-[var(--sb-border)]">
        <h1 className="py-2 text-[length:var(--sb-text-xl)] font-semibold tracking-tight text-[var(--sb-text)]">Videos</h1>
        <nav aria-label="Videos" className="flex gap-6">
          {TABS.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-current={tab === item.value ? "page" : undefined}
              onClick={() => {
                setTab(item.value);
                setEditId(null);
              }}
              className={cn(
                "-mb-px min-h-11 border-b-2 text-[length:var(--sb-text-md)] transition-colors",
                tab === item.value
                  ? "border-[var(--sb-accent-hover)] font-semibold text-[var(--sb-text)]"
                  : "border-transparent text-[var(--sb-text-secondary)] hover:text-[var(--sb-text)]",
              )}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      {listQuery.isError ? (
        <ErrorState title="Could not load the videos" error={listQuery.error} onRetry={() => listQuery.refetch()} />
      ) : listQuery.isLoading ? (
        <div className="space-y-6">
          <Skeleton className="h-24 w-full max-w-xl" />
          <Skeleton className="h-96 w-full" />
        </div>
      ) : tab === "engagement" ? (
        <EngagementView videos={videos} onEdit={edit} />
      ) : editing ? (
        <VideoEditor key={editing.id} video={editing} onBack={() => edit(null)} onChanged={refresh} />
      ) : (
        <LibraryView
          videos={videos}
          onOpen={edit}
          onAdded={async (video) => {
            await refresh();
            edit(video.id);
          }}
        />
      )}
    </div>
  );
}
