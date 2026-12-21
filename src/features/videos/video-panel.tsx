"use client";

import { ApiErrorMessage } from "@/components/ui/api-error-message";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field } from "@/components/ui/field";
import { FilterChips } from "@/components/ui/toolbar";
import { adminVideosApi, clock, youtubeAt, type AdminVideo, type VideoLink, type VideoLinkKind, type VideoShape } from "@/lib/api/admin-videos";
import { VideoPagePanel } from "@/features/videos/video-page-panel";
import { formatInteger } from "@/lib/utils/format";
import { ExternalLink, Eye, EyeOff, Link2, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

const SHAPES = [
  { value: "SHORT", label: "Short (upright)" },
  { value: "WIDE", label: "Long lesson (wide)" },
];

const KINDS = [
  { value: "WORKED", label: "Solves this question" },
  { value: "RELATED", label: "Same idea, other question" },
];

export function showVideoError(title: string, error: unknown) {
  toast.error(title, { description: <ApiErrorMessage error={error} fallback="Please try again." /> });
}

const box = "space-y-3 rounded-[var(--sb-radius-lg)] border border-[var(--sb-border)] bg-[var(--sb-surface-1)] p-4";
const small = "text-[length:var(--sb-text-xs)] text-[var(--sb-text-tertiary)]";

/** One video: its details, on/off, and the questions it works through. */
export function VideoPanel({
  video,
  onChanged,
  onDeleted,
}: {
  video: AdminVideo;
  onChanged: () => Promise<unknown>;
  onDeleted: () => Promise<unknown>;
}) {
  const savedLink = youtubeAt(video.youtubeId);
  const [link, setLink] = useState(savedLink);
  const [title, setTitle] = useState(video.title);
  const [shape, setShape] = useState<VideoShape>(video.shape);
  const [duration, setDuration] = useState(clock(video.durationSeconds));
  const [busy, setBusy] = useState<string | null>(null);

  const linkChanged = link.trim() !== savedLink;
  const changed = linkChanged || title.trim() !== video.title || shape !== video.shape || duration.trim() !== clock(video.durationSeconds);

  async function run(label: string, action: () => Promise<unknown>, done?: string) {
    setBusy(label);
    try {
      await action();
      await onChanged();
      if (done) toast.success(done);
    } catch (error) {
      showVideoError("That did not save", error);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      <section className={box}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[length:var(--sb-text-lg)] font-semibold tracking-tight text-[var(--sb-text)]">{video.title}</h2>
            <p className={small}>
              {video.shape === "SHORT" ? "Short" : "Long lesson"}
              {video.durationSeconds ? ` · ${clock(video.durationSeconds)}` : ""} · added{" "}
              {new Date(video.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {video.isLive ? <Badge tone="success">Students see it</Badge> : <Badge tone="neutral">Hidden from students</Badge>}
            <Button asChild variant="ghost" size="sm" href={youtubeAt(video.youtubeId)} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-3.5 w-3.5" />
              Open on YouTube
            </Button>
          </div>
        </div>

        <Field
          label="YouTube link"
          hint="Paste the right link to fix a wrong one. The questions stay linked."
          value={link}
          onChange={(e) => setLink(e.target.value)}
          maxLength={300}
        />
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_9rem]">
          <Field label="Title" hint="Students see it" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} />
          <Field label="Length" hint="Like 2:57" value={duration} onChange={(e) => setDuration(e.target.value)} />
        </div>
        <FilterChips options={SHAPES} value={shape} onChange={(value) => setShape(value as VideoShape)} />

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            disabled={!changed}
            isLoading={busy === "save"}
            onClick={() =>
              run(
                "save",
                async () => {
                  const saved = await adminVideosApi.update(video.id, {
                    ...(linkChanged ? { link: link.trim() } : {}),
                    title: title.trim(),
                    shape,
                    duration: duration.trim() || null,
                  });
                  setLink(youtubeAt(saved.youtubeId));
                },
                "Saved",
              )
            }
          >
            Save changes
          </Button>
          {video.isLive ? (
            <ConfirmButton
              variant="secondary"
              size="sm"
              confirmLabel="Yes, hide it"
              icon={<EyeOff className="h-3.5 w-3.5" />}
              isLoading={busy === "live"}
              onConfirm={() => run("live", () => adminVideosApi.update(video.id, { isLive: false }), "Hidden from students")}
            >
              Hide from students
            </ConfirmButton>
          ) : (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              isLoading={busy === "live"}
              onClick={() => run("live", () => adminVideosApi.update(video.id, { isLive: true }), "Students see it again")}
            >
              <Eye className="h-3.5 w-3.5" />
              Show to students
            </Button>
          )}
          <ConfirmButton
            size="sm"
            confirmLabel="Yes, delete"
            icon={<Trash2 className="h-3.5 w-3.5" />}
            isLoading={busy === "delete"}
            onConfirm={async () => {
              setBusy("delete");
              try {
                await adminVideosApi.remove(video.id);
                toast.success("Video deleted");
                await onDeleted();
              } catch (error) {
                showVideoError("Could not delete the video", error);
                setBusy(null);
              }
            }}
          >
            Delete
          </ConfirmButton>
        </div>
      </section>

      <section className={box}>
        <div>
          <h3 className="text-[length:var(--sb-text-base)] font-semibold text-[var(--sb-text)]">Questions in this video</h3>
          <p className={small}>
            &quot;Solves this question&quot;: the video works through it. &quot;Same idea, other question&quot;: the video
            doesn&apos;t solve it but explains the idea behind it, like a bonus question asked at the end. Students see that
            one with a note that it solves a similar question, until the question gets a video of its own.
          </p>
        </div>

        {video.links.length ? (
          <ul className="divide-y divide-[var(--sb-border)] rounded-[var(--sb-radius)] border border-[var(--sb-border)]">
            {video.links.map((link) => (
              <LinkRow key={link.questionId} video={video} link={link} onChanged={onChanged} />
            ))}
          </ul>
        ) : (
          <p className="text-[length:var(--sb-text-sm)] text-[var(--sb-text-secondary)]">No questions linked yet.</p>
        )}

        <AddLink video={video} onChanged={onChanged} />
      </section>

      <VideoPagePanel video={video} onChanged={onChanged} />
    </div>
  );
}

function LinkRow({ video, link, onChanged }: { video: AdminVideo; link: VideoLink; onChanged: () => Promise<unknown> }) {
  const [editing, setEditing] = useState(false);
  const [kind, setKind] = useState<VideoLinkKind>(link.kind);
  const [start, setStart] = useState(clock(link.startSeconds));
  const [end, setEnd] = useState(clock(link.endSeconds));
  const [busy, setBusy] = useState(false);
  const q = link.question;

  async function save() {
    setBusy(true);
    try {
      await adminVideosApi.link(video.id, link.questionId, { kind, start: start.trim() || "0", end: end.trim() || null });
      await onChanged();
      setEditing(false);
      toast.success("Saved");
    } catch (error) {
      showVideoError("Could not save the link", error);
    } finally {
      setBusy(false);
    }
  }

  async function unlink() {
    try {
      await adminVideosApi.unlink(video.id, link.questionId);
      await onChanged();
      toast.success(`Question #${link.questionId} unlinked`);
    } catch (error) {
      showVideoError("Could not unlink it", error);
    }
  }

  return (
    <li className="space-y-2 p-3">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[length:var(--sb-text-sm)]">
        <Link href={`/questions/${q.id}`} className="font-medium text-[var(--sb-text)] underline-offset-2 hover:underline">
          #{q.id}
        </Link>
        <span className="text-[var(--sb-text-secondary)]">
          {[q.board, q.subject, q.year].filter(Boolean).join(" ")}
        </span>
        {link.kind === "RELATED" ? <Badge tone="info">Same idea, other question</Badge> : null}
        {link.replaced ? <Badge tone="neutral">Replaced: the question has its own video now</Badge> : null}
        {q.reviewStatus !== "PUBLISHED" ? <Badge tone="warning">Not published: students can&apos;t see it yet</Badge> : null}
      </div>
      <p className="line-clamp-2 text-[length:var(--sb-text-sm)] text-[var(--sb-text-secondary)]">{q.excerpt}</p>

      {editing ? (
        <div className="space-y-2">
          <FilterChips options={KINDS} value={kind} onChange={(value) => setKind(value as VideoLinkKind)} />
          <div className="flex flex-wrap items-end gap-2">
            <div className="w-28">
              <Field label="Starts at" size="sm" value={start} onChange={(e) => setStart(e.target.value)} />
            </div>
            <div className="w-28">
              <Field label="Stops at" size="sm" value={end} onChange={(e) => setEnd(e.target.value)} placeholder="the end" />
            </div>
            <Button type="button" size="sm" isLoading={busy} onClick={save}>
              Save
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setKind(link.kind);
                setStart(clock(link.startSeconds));
                setEnd(clock(link.endSeconds));
                setEditing(false);
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="text-[length:var(--sb-text-sm)] tabular-nums text-[var(--sb-text)]">
            {clock(link.startSeconds)} to {link.endSeconds !== null ? clock(link.endSeconds) : "the end"}
          </span>
          <span className={small}>
            {link.watch.students
              ? `${formatInteger(link.watch.students)} ${link.watch.students === 1 ? "student" : "students"} · ${formatInteger(link.watch.plays)} plays · ${formatInteger(link.watch.finished)} watched to the end`
              : "Not watched yet"}
          </span>
          <span className="ml-auto flex flex-wrap gap-1.5">
            <Button asChild variant="ghost" size="sm" href={youtubeAt(video.youtubeId, link.startSeconds)} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-3.5 w-3.5" />
              Check the start
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(true)}>
              Edit
            </Button>
            <ConfirmButton size="sm" variant="secondary" confirmLabel="Yes, unlink" onConfirm={unlink}>
              Unlink
            </ConfirmButton>
          </span>
        </div>
      )}
    </li>
  );
}

function AddLink({ video, onChanged }: { video: AdminVideo; onChanged: () => Promise<unknown> }) {
  const [questionId, setQuestionId] = useState("");
  const [kind, setKind] = useState<VideoLinkKind>("WORKED");
  const [start, setStart] = useState("0:00");
  const [end, setEnd] = useState("");
  const [busy, setBusy] = useState(false);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    const id = Number.parseInt(questionId.replace(/^#/, ""), 10);
    if (!Number.isInteger(id) || id <= 0) {
      toast.error("Type the question number, like 4948");
      return;
    }
    setBusy(true);
    try {
      await adminVideosApi.link(video.id, id, { kind, start: start.trim() || "0", end: end.trim() || null });
      await onChanged();
      toast.success(`Question #${id} linked`);
      setQuestionId("");
      setKind("WORKED");
      setStart("0:00");
      setEnd("");
    } catch (error) {
      showVideoError("Could not link the question", error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={add} className="space-y-2 rounded-[var(--sb-radius)] border border-dashed border-[var(--sb-border)] p-3">
      <p className="text-[length:var(--sb-text-sm)] font-medium text-[var(--sb-text)]">Link a question</p>
      <FilterChips options={KINDS} value={kind} onChange={(value) => setKind(value as VideoLinkKind)} />
      <div className="flex flex-wrap items-end gap-2">
        <div className="w-32">
          <Field label="Question number" size="sm" value={questionId} onChange={(e) => setQuestionId(e.target.value)} placeholder="4948" inputMode="numeric" />
        </div>
        <div className="w-28">
          <Field label="Starts at" size="sm" value={start} onChange={(e) => setStart(e.target.value)} />
        </div>
        <div className="w-28">
          <Field label="Stops at" size="sm" value={end} onChange={(e) => setEnd(e.target.value)} placeholder="the end" />
        </div>
        <Button type="submit" size="sm" isLoading={busy}>
          <Link2 className="h-3.5 w-3.5" />
          Link
        </Button>
      </div>
      <p className={small}>
        Stop before the &quot;Start free on StudyBond&quot; ending, so students inside the app don&apos;t hear it. For a long
        lesson, stop where it moves on to the next question.
      </p>
    </form>
  );
}
