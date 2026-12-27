"use client";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { videoLine } from "@/features/videos/engagement-view";
import { showVideoError } from "@/features/videos/show-video-error";
import { VideoCover } from "@/features/videos/video-cover";
import { adminVideosApi, clock, youtubeDetails, type AdminVideo } from "@/lib/api/admin-videos";
import { cn } from "@/lib/utils/cn";
import { useState } from "react";
import { toast } from "sonner";

/** Every video as its cover, and the box to add one. */

type Show = "all" | "unlinked" | "hidden";
const FILTERS: { value: Show; label: string; keep: (v: AdminVideo) => boolean }[] = [
  { value: "all", label: "All", keep: () => true },
  { value: "unlinked", label: "Not linked", keep: (v) => !v.links.length },
  { value: "hidden", label: "Hidden", keep: (v) => !v.isLive },
];

export function LibraryView({
  videos,
  onOpen,
  onAdded,
}: {
  videos: AdminVideo[];
  onOpen: (id: number) => void;
  onAdded: (video: AdminVideo) => Promise<unknown>;
}) {
  const [show, setShow] = useState<Show>("all");
  const shown = videos.filter(FILTERS.find((f) => f.value === show)!.keep);

  return (
    <div>
      <AddVideo onAdded={onAdded} />

      <div role="group" aria-label="Show" className="mb-3 mt-8 flex flex-wrap gap-x-5">
        {FILTERS.map((filter) => (
          <button
            key={filter.value}
            type="button"
            aria-pressed={show === filter.value}
            onClick={() => setShow(filter.value)}
            className={cn(
              "min-h-10 text-[length:var(--sb-text-base)] transition-colors",
              show === filter.value ? "font-semibold text-[var(--sb-text)]" : "text-[var(--sb-text-secondary)] hover:text-[var(--sb-text)]",
            )}
          >
            {filter.label} {videos.filter(filter.keep).length}
          </button>
        ))}
      </div>

      {shown.length ? (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(9.25rem,1fr))] gap-x-[1.125rem] gap-y-7">
          {shown.map((video) => {
            const flag = !video.isLive ? "Hidden" : !video.links.length ? "Not linked" : null;
            return (
              <li key={video.id} className="min-w-0">
                <button type="button" onClick={() => onOpen(video.id)} className="group block w-full text-left">
                  <span className="relative block aspect-[9/16] overflow-hidden rounded-[var(--sb-radius-lg)] bg-[var(--sb-surface-3)]">
                    <VideoCover
                      youtubeId={video.youtubeId}
                      className={cn(
                        "h-full w-full transition-transform duration-[var(--sb-duration-slow)] ease-[var(--sb-ease)] group-hover:scale-[1.03] motion-reduce:transform-none motion-reduce:transition-none",
                        !video.isLive && "opacity-35",
                      )}
                    />
                    {flag ? (
                      <span className="absolute bottom-2 left-2 rounded-md bg-[var(--sb-bg)] px-2 py-1 text-xs font-semibold text-[var(--sb-text)]">{flag}</span>
                    ) : null}
                  </span>
                  <span className="mt-2.5 line-clamp-2 text-[length:var(--sb-text-base)] font-medium leading-snug text-[var(--sb-text)]">{video.title}</span>
                  <span className="mt-0.5 block text-[length:var(--sb-text-sm)] text-[var(--sb-text-secondary)]">
                    {videoLine(video).split(" · ")[0]}
                    {video.links.length ? ` · ${video.links.length} ${video.links.length === 1 ? "question" : "questions"}` : ""}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="py-10 text-[length:var(--sb-text-md)] text-[var(--sb-text-secondary)]">
          {show === "all" ? "No videos yet. Paste the first link above." : show === "hidden" ? "No hidden videos." : "Every video is linked to a question."}
        </p>
      )}
    </div>
  );
}

function idIn(link: string): string | null {
  return link.match(/(?:youtu\.be\/|\/shorts\/|\/embed\/|[?&]v=)([\w-]{11})(?![\w-])/)?.[1] ?? null;
}

/** Paste a link; the title and length come from YouTube, and can be changed
    before it is added. */
function AddVideo({ onAdded }: { onAdded: (video: AdminVideo) => Promise<unknown> }) {
  const [link, setLink] = useState("");
  const [found, setFound] = useState<{ youtubeId: string; title: string; duration: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function look(event: React.FormEvent) {
    event.preventDefault();
    const youtubeId = idIn(link);
    if (!youtubeId) {
      setProblem("That isn't a YouTube video link. Copy it from the Share button on YouTube.");
      return;
    }
    setBusy(true);
    const details = await youtubeDetails(youtubeId).catch(() => ({ title: null, seconds: null }));
    setFound({ youtubeId, title: details.title ?? "", duration: clock(details.seconds) });
    setBusy(false);
  }

  async function add(event: React.FormEvent) {
    event.preventDefault();
    if (!found) return;
    if (found.title.trim().length < 2) {
      toast.error("Give it a title");
      return;
    }
    setBusy(true);
    try {
      const video = await adminVideosApi.create({
        link: link.trim(),
        title: found.title.trim(),
        shape: /\/shorts\//.test(link) || shortLength(found.duration) ? "SHORT" : "WIDE",
        duration: found.duration.trim() || null,
      });
      toast.success("Video added. Now link its questions.");
      await onAdded(video);
    } catch (error) {
      showVideoError("Could not add the video", error);
      setBusy(false);
    }
  }

  if (found) {
    return (
      <form onSubmit={add} className="flex max-w-3xl gap-5 rounded-[var(--sb-radius-lg)] bg-[var(--sb-surface-1)] p-5">
        <VideoCover youtubeId={found.youtubeId} className="aspect-[9/16] w-24 flex-none self-start rounded-[var(--sb-radius)]" />
        <div className="min-w-0 flex-1 space-y-3">
          <Field label="Title students see" size="lg" value={found.title} maxLength={160} onChange={(e) => setFound({ ...found, title: e.target.value })} />
          <div className="w-32">
            <Field label="Length" hint="Like 2:57" value={found.duration} onChange={(e) => setFound({ ...found, duration: e.target.value })} />
          </div>
          <div className="flex gap-2">
            <Button type="submit" size="lg" isLoading={busy}>
              Add video
            </Button>
            <Button type="button" size="lg" variant="ghost" disabled={busy} onClick={() => setFound(null)}>
              Cancel
            </Button>
          </div>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={look} className="max-w-3xl">
      <label htmlFor="new-video" className="block text-[clamp(1.5rem,3vw,2.25rem)] font-semibold leading-tight tracking-[-0.03em] text-[var(--sb-text)]">
        Paste a YouTube link to add a video
      </label>
      <div className="mt-4 flex flex-wrap gap-2.5">
        <div className="min-w-0 flex-[1_1_18rem]">
          <Field
            id="new-video"
            size="lg"
            value={link}
            onChange={(e) => {
              setLink(e.target.value);
              setProblem(null);
            }}
            placeholder="https://youtube.com/shorts/..."
          />
        </div>
        <Button type="submit" size="lg" isLoading={busy}>
          Add video
        </Button>
      </div>
      <p aria-live="polite" className="mt-2 min-h-5 text-[length:var(--sb-text-base)] text-[var(--sb-danger)]">
        {problem}
      </p>
    </form>
  );
}

/** Shorts run to three minutes; a youtu.be link doesn't say which it is. */
function shortLength(duration: string): boolean {
  const [minutes, seconds] = duration.split(":").map(Number);
  return minutes * 60 + (seconds || 0) <= 180;
}
