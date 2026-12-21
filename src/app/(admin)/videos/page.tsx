"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Field } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { FilterChips } from "@/components/ui/toolbar";
import { VideoPanel, showVideoError } from "@/features/videos/video-panel";
import { adminVideosApi, clock, type AdminVideo, type VideoShape } from "@/lib/api/admin-videos";
import { cn } from "@/lib/utils/cn";
import { formatInteger } from "@/lib/utils/format";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Clapperboard, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

/**
 * Videos: our YouTube videos and the questions each one works through.
 *
 * Students see a video under the written explanation of every question
 * linked here, playing only that question's part (start to stop). A video
 * switched off disappears for students everywhere; its links stay.
 */

const SHAPE_OPTIONS = [
  { value: "SHORT", label: "Short (upright)" },
  { value: "WIDE", label: "Long lesson (wide)" },
];

export default function VideosPage() {
  const queryClient = useQueryClient();
  const listQuery = useQuery({
    queryKey: ["admin", "videos"],
    queryFn: () => adminVideosApi.list(),
    staleTime: 15_000,
  });
  const videos = listQuery.data?.videos ?? [];
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selected = videos.find((v) => v.id === selectedId) ?? videos[0];

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin", "videos"] });

  const linkedCount = new Set(videos.flatMap((v) => v.links.map((l) => l.questionId))).size;

  return (
    <div className="sb-enter space-y-5 pb-2">
      <PageHeader
        title="Videos"
        description={
          videos.length
            ? `${formatInteger(videos.length)} ${videos.length === 1 ? "video explains" : "videos explain"} ${formatInteger(linkedCount)} ${linkedCount === 1 ? "question" : "questions"}. Students see a video under the explanation of each linked question, playing only that question's part.`
            : "Our YouTube videos and the questions each one works through. Students see a video under the explanation of each linked question."
        }
      />

      {listQuery.isError ? (
        <ErrorState title="Could not load the videos" error={listQuery.error} onRetry={() => listQuery.refetch()} />
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
        <section aria-label="Videos" className="min-w-0 space-y-3">
          <AddVideo
            onAdded={async (video) => {
              await refresh();
              setSelectedId(video.id);
            }}
          />

          <div className="overflow-hidden rounded-[var(--sb-radius-lg)] border border-[var(--sb-border)] bg-[var(--sb-surface-1)]">
            {listQuery.isLoading ? (
              <div className="space-y-2 p-3">
                {Array.from({ length: 4 }).map((_, index) => (
                  <Skeleton key={index} className="h-16 w-full" />
                ))}
              </div>
            ) : videos.length ? (
              <ul className="divide-y divide-[var(--sb-border)]">
                {videos.map((video) => (
                  <VideoRow
                    key={video.id}
                    video={video}
                    selected={video.id === selected?.id}
                    onOpen={() => setSelectedId(video.id)}
                  />
                ))}
              </ul>
            ) : (
              <EmptyState
                icon={<Clapperboard className="h-4 w-4" />}
                title="No videos yet"
                description="Add a video above, then link the questions it works through."
              />
            )}
          </div>
        </section>

        <div className="min-w-0">
          {selected ? (
            <VideoPanel
              key={selected.id}
              video={selected}
              onChanged={refresh}
              onDeleted={async () => {
                setSelectedId(null);
                await refresh();
              }}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}

function VideoRow({ video, selected, onOpen }: { video: AdminVideo; selected: boolean; onOpen: () => void }) {
  const students = video.links.reduce((sum, l) => sum + l.watch.students, 0);
  return (
    <li className="relative">
      <button
        type="button"
        aria-pressed={selected}
        onClick={onOpen}
        className={cn(
          "flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors duration-[var(--sb-duration-fast)]",
          selected ? "bg-[var(--sb-accent-soft)]" : "hover:bg-[var(--sb-surface-2)]",
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "absolute inset-y-0 left-0 w-[2px] bg-[var(--sb-accent)] transition-opacity",
            selected ? "opacity-100" : "opacity-0",
          )}
        />
        {/* eslint-disable-next-line @next/next/no-img-element -- small YouTube still */}
        <img
          src={`https://i.ytimg.com/vi/${video.youtubeId}/mqdefault.jpg`}
          alt=""
          loading="lazy"
          className="h-[45px] w-[80px] flex-none rounded-[var(--sb-radius-sm)] bg-black object-cover"
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[length:var(--sb-text-base)] font-medium text-[var(--sb-text)]">
            {video.title}
          </span>
          <span className="mt-0.5 block truncate text-[length:var(--sb-text-xs)] text-[var(--sb-text-tertiary)]">
            {video.shape === "SHORT" ? "Short" : "Long lesson"}
            {video.durationSeconds ? ` · ${clock(video.durationSeconds)}` : ""}
            {` · ${video.links.length} ${video.links.length === 1 ? "question" : "questions"}`}
            {students ? ` · ${formatInteger(students)} watched` : ""}
            {video.page ? (video.page.showing ? " · page on the site" : " · page not on the site") : ""}
          </span>
        </span>
        {video.isLive ? <Badge tone="success">Live</Badge> : <Badge tone="neutral">Off</Badge>}
      </button>
    </li>
  );
}

function AddVideo({ onAdded }: { onAdded: (video: AdminVideo) => Promise<void> }) {
  const [link, setLink] = useState("");
  const [title, setTitle] = useState("");
  const [shape, setShape] = useState<VideoShape>("SHORT");
  const [duration, setDuration] = useState("");
  const [busy, setBusy] = useState(false);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    if (!link.trim() || title.trim().length < 2) {
      toast.error("Paste the YouTube link and give it a title");
      return;
    }
    setBusy(true);
    try {
      const video = await adminVideosApi.create({
        link: link.trim(),
        title: title.trim(),
        shape,
        duration: duration.trim() || null,
      });
      toast.success("Video added. Now link the questions it works through.");
      setLink("");
      setTitle("");
      setDuration("");
      await onAdded(video);
    } catch (error) {
      showVideoError("Could not add the video", error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={add}
      className="space-y-3 rounded-[var(--sb-radius-lg)] border border-[var(--sb-border)] bg-[var(--sb-surface-1)] p-3.5"
    >
      <h2 className="text-[length:var(--sb-text-base)] font-semibold text-[var(--sb-text)]">Add a video</h2>
      <Field
        label="YouTube link"
        hint="Shorts, watch or youtu.be link"
        value={link}
        onChange={(event) => setLink(event.target.value)}
        placeholder="https://youtube.com/shorts/..."
      />
      <Field
        label="Title"
        hint="Students see it on the card"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="Genotype: two AS parents"
        maxLength={160}
      />
      <FilterChips options={SHAPE_OPTIONS} value={shape} onChange={(value) => setShape(value as VideoShape)} />
      <Field
        label="Length"
        hint="Like 2:57. Optional; times are checked against it"
        value={duration}
        onChange={(event) => setDuration(event.target.value)}
        placeholder="2:57"
        inputMode="numeric"
      />
      <Button type="submit" size="sm" isLoading={busy}>
        <Plus className="h-3.5 w-3.5" />
        Add video
      </Button>
    </form>
  );
}
