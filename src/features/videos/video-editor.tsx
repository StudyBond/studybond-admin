"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field } from "@/components/ui/field";
import { FilterChips } from "@/components/ui/toolbar";
import { videoLine } from "@/features/videos/engagement-view";
import { sentences } from "@/features/videos/lib/spoken-words";
import { PartTrimmer } from "@/features/videos/part-trimmer";
import { showVideoError } from "@/features/videos/show-video-error";
import { VideoCover } from "@/features/videos/video-cover";
import { VideoPagePanel } from "@/features/videos/video-page-panel";
import { adminVideosApi, clock, youtubeAt, type AdminVideo, type VideoLink, type VideoLinkKind, type VideoShape } from "@/lib/api/admin-videos";
import { cn } from "@/lib/utils/cn";
import { ArrowLeft, ChevronRight, ExternalLink, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";

const KINDS = [
  { value: "WORKED", label: "Solves this question" },
  { value: "RELATED", label: "Same idea, other question" },
];
const SHAPES = [
  { value: "SHORT", label: "Short (upright)" },
  { value: "WIDE", label: "Long lesson (wide)" },
];

/** end null = plays to the end of the video. */
export type Part = { kind: VideoLinkKind; start: number; end: number | null };
type Details = { title: string; link: string; shape: VideoShape; duration: string };

const muted = "text-[length:var(--sb-text-base)] text-[var(--sb-text-secondary)]";
const partOf = (link: VideoLink): Part => ({ kind: link.kind, start: link.startSeconds, end: link.endSeconds });
const samePart = (a: Part, b: Part) => a.kind === b.kind && a.start === b.start && a.end === b.end;
const detailsOf = (video: AdminVideo): Details => ({
  title: video.title,
  link: youtubeAt(video.youtubeId),
  shape: video.shape,
  duration: clock(video.durationSeconds),
});

/** One video: its title, the part that plays for each question, and its page.
    Title, link, length and parts wait for Save; the rest happens at once. */
export function VideoEditor({ video, onBack, onChanged }: { video: AdminVideo; onBack: () => void; onChanged: () => Promise<unknown> }) {
  const saved = detailsOf(video);
  const [draft, setDraft] = useState<Partial<Details>>({});
  const [parts, setParts] = useState<Record<number, Part>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const words = useMemo(() => sentences(video.page?.transcript ?? [], video.durationSeconds), [video]);

  const details = { ...saved, ...draft };
  const changedDetails = (Object.keys(draft) as (keyof Details)[]).filter((key) => details[key].trim() !== saved[key]);
  const changedParts = video.links.filter((l) => parts[l.questionId] && !samePart(parts[l.questionId], partOf(l)));
  const dirty = changedDetails.length > 0 || changedParts.length > 0;

  const edit = (change: Partial<Details>) => setDraft((d) => ({ ...d, ...change }));
  const undo = () => {
    setDraft({});
    setParts({});
  };

  async function run(label: string, failed: string, action: () => Promise<unknown>, done?: string) {
    setBusy(label);
    try {
      await action();
      await onChanged();
      if (done) toast.success(done);
      return true;
    } catch (error) {
      showVideoError(failed, error);
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    const ok = await run(
      "save",
      "Not everything saved",
      async () => {
        const patch = Object.fromEntries(changedDetails.map((key) => [key, details[key].trim() || null]));
        const saveDetails = () => (changedDetails.length ? adminVideosApi.update(video.id, patch) : Promise.resolve());
        const saveParts = async () => {
          for (const l of changedParts) {
            const part = parts[l.questionId];
            await adminVideosApi.link(video.id, l.questionId, {
              kind: part.kind,
              start: String(part.start),
              end: part.end === null ? null : String(part.end),
            });
          }
        };
        // The server checks parts against the length, whichever it has: a
        // longer length must go first, a shorter one last.
        const shorter = changedDetails.includes("duration") && changedParts.length > 0 && secondsIn(details.duration) < (video.durationSeconds ?? 0);
        if (shorter) {
          await saveParts();
          await saveDetails();
        } else {
          await saveDetails();
          await saveParts();
        }
      },
      "Saved",
    );
    if (ok) undo();
  }

  return (
    <div>
      {dirty ? (
        <ConfirmButton size="sm" variant="secondary" confirmLabel="Leave without saving" icon={<ArrowLeft className="h-3.5 w-3.5" />} onConfirm={onBack}>
          All videos
        </ConfirmButton>
      ) : (
        <Button type="button" size="sm" variant="ghost" className="-ml-3" onClick={onBack}>
          <ArrowLeft className="h-3.5 w-3.5" />
          All videos
        </Button>
      )}

      <div className="mt-4 grid items-start gap-[clamp(1.25rem,3.4vw,3rem)] lg:grid-cols-[15rem_minmax(0,1fr)]">
        <div className="max-w-60">
          <VideoCover youtubeId={video.youtubeId} className={cn("aspect-[9/16] w-32 rounded-2xl lg:w-full", !video.isLive && "opacity-35")} />
          <a
            href={youtubeAt(video.youtubeId)}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(muted, "mt-2 flex min-h-11 items-center gap-2 hover:text-[var(--sb-text)]")}
          >
            <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
            Open on YouTube
          </a>
          <button
            type="button"
            role="switch"
            aria-checked={video.isLive}
            disabled={busy !== null}
            onClick={() =>
              run(
                "live",
                "That did not save",
                () => adminVideosApi.update(video.id, { isLive: !video.isLive }),
                video.isLive ? "Hidden from students" : "Students see it again",
              )
            }
            className="flex min-h-11 w-full items-center justify-between gap-3 text-left text-[length:var(--sb-text-base)] text-[var(--sb-text)] disabled:opacity-50"
          >
            {video.isLive ? "Students see it" : "Hidden from students"}
            <span
              aria-hidden="true"
              className={cn("flex h-6 w-[2.625rem] flex-none rounded-full p-[3px] transition-colors", video.isLive ? "justify-end bg-[var(--sb-accent)]" : "bg-[#3a3a42]")}
            >
              <span className="h-[1.125rem] w-[1.125rem] rounded-full bg-[var(--sb-text)]" />
            </span>
          </button>
        </div>

        <div className="min-w-0">
          <p className={cn(muted, "mb-2")}>{videoLine(video)}</p>
          <Field label="Title students see" size="lg" value={details.title} maxLength={160} onChange={(e) => edit({ title: e.target.value })} />

          <details className="group mt-3">
            <summary className={cn(muted, "inline-flex min-h-9 cursor-pointer items-center gap-1.5 hover:text-[var(--sb-text)]")}>
              <ChevronRight aria-hidden="true" className="h-4 w-4 transition-transform group-open:rotate-90" />
              Link, length and shape
            </summary>
            <div className="mt-2 space-y-3">
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_8rem]">
                <Field label="YouTube link" hint="Questions stay linked" value={details.link} maxLength={300} onChange={(e) => edit({ link: e.target.value })} />
                <Field label="Length" hint="Like 2:57" value={details.duration} onChange={(e) => edit({ duration: e.target.value })} />
              </div>
              <FilterChips options={SHAPES} value={details.shape} onChange={(value) => edit({ shape: value as VideoShape })} />
            </div>
          </details>

          <h2 className="mt-8 text-[length:var(--sb-text-xl)] font-semibold tracking-[-0.02em] text-[var(--sb-text)]">Which part plays for each question</h2>
          <p className={cn(muted, "mt-1 max-w-[62ch]")}>
            {!video.durationSeconds
              ? "Add the video's length above to get the handles."
              : words.length
                ? "Drag the white handles. Each block is one sentence, and students see only the lit ones."
                : "Drag the white handles. Students see only the lit part."}
          </p>

          <ul>
            {video.links.map((l) => {
              const part = parts[l.questionId] ?? partOf(l);
              const change = (next: Partial<Part>) => setParts((all) => ({ ...all, [l.questionId]: { ...part, ...next } }));
              const q = l.question;
              return (
                <li key={l.questionId} className="mt-4 rounded-[var(--sb-radius-lg)] bg-[var(--sb-surface-1)] px-[clamp(0.875rem,2vw,1.375rem)] py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <Link href={`/questions/${q.id}`} className="font-semibold text-[var(--sb-text)] underline-offset-4 hover:underline">
                          Question {q.id}
                        </Link>
                        <span className={muted}>{[q.board, q.subject, q.year].filter(Boolean).join(" ")}</span>
                        {l.replaced ? <Badge tone="neutral">Replaced: the question has its own video now</Badge> : null}
                        {q.reviewStatus !== "PUBLISHED" ? <Badge tone="warning">Not published: students can&apos;t see it yet</Badge> : null}
                      </p>
                      <p className={cn(muted, "mt-1 line-clamp-2 max-w-[70ch]")}>{q.excerpt}</p>
                    </div>
                    <ConfirmButton
                      size="sm"
                      variant="secondary"
                      confirmLabel="Yes, unlink"
                      isLoading={busy === `unlink-${q.id}`}
                      onConfirm={() => run(`unlink-${q.id}`, "Could not unlink it", () => adminVideosApi.unlink(video.id, q.id), `Question ${q.id} unlinked`)}
                    >
                      Unlink
                    </ConfirmButton>
                  </div>
                  <PartTrimmer name={`Question ${q.id}`} part={part} length={video.durationSeconds} words={words} onChange={change} />
                  <FilterChips className="mt-4 flex-wrap" options={KINDS} value={part.kind} onChange={(value) => change({ kind: value as VideoLinkKind })} />
                </li>
              );
            })}
          </ul>
          <LinkQuestion video={video} onChanged={onChanged} />

          {dirty ? (
            <div className="sticky bottom-20 z-20 mt-6 flex items-center gap-2 rounded-[var(--sb-radius-lg)] bg-[#26262c] py-3 pl-[1.125rem] pr-3 shadow-[var(--sb-shadow-lg)] lg:bottom-4">
              <span role="status" className="flex-1 font-medium text-[var(--sb-text)]">
                Not saved yet
              </span>
              <Button type="button" variant="ghost" size="lg" disabled={busy !== null} onClick={undo}>
                Undo
              </Button>
              <Button type="button" size="lg" isLoading={busy === "save"} onClick={save}>
                Save
              </Button>
            </div>
          ) : null}

          <div className="mt-9">
            <VideoPagePanel video={video} onChanged={onChanged} />
          </div>

          <div className="mt-6">
            <ConfirmButton
              size="sm"
              confirmLabel="Yes, delete it and its numbers"
              icon={<Trash2 className="h-3.5 w-3.5" />}
              isLoading={busy === "delete"}
              onConfirm={async () => {
                if (await run("delete", "Could not delete the video", () => adminVideosApi.remove(video.id), "Video deleted")) onBack();
              }}
            >
              Delete video
            </ConfirmButton>
          </div>
        </div>
      </div>
    </div>
  );
}

function secondsIn(text: string): number {
  return text.split(":").reduce((total, piece) => total * 60 + (Number(piece) || 0), 0);
}

function LinkQuestion({ video, onChanged }: { video: AdminVideo; onChanged: () => Promise<unknown> }) {
  const [number, setNumber] = useState("");
  const [busy, setBusy] = useState(false);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    const id = Number(number.trim().replace(/^#/, ""));
    if (!Number.isInteger(id) || id <= 0) {
      toast.error("Type the question number, like 4948");
      return;
    }
    if (video.links.some((l) => l.questionId === id)) {
      toast.error(`Question ${id} is linked already`);
      return;
    }
    setBusy(true);
    try {
      // The first question is the one the video solves; later ones are usually the bonus.
      const kind = video.links.some((l) => l.kind === "WORKED") ? "RELATED" : "WORKED";
      await adminVideosApi.link(video.id, id, { kind, start: "0", end: null });
      await onChanged();
      setNumber("");
      toast.success(`Question ${id} linked. Stop it before the "Start free" ending.`);
    } catch (error) {
      showVideoError("Could not link the question", error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={add} className="mt-4 flex flex-wrap gap-2.5">
      <div className="w-64">
        <Field aria-label="Question number to link" size="lg" inputMode="numeric" value={number} onChange={(e) => setNumber(e.target.value)} placeholder="Question number, like 4948" />
      </div>
      <Button type="submit" size="lg" variant="secondary" isLoading={busy}>
        Link question
      </Button>
    </form>
  );
}
