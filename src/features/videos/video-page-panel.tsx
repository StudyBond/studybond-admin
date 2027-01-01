"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { Field, FieldShell, TextArea } from "@/components/ui/field";
import { FilterChips } from "@/components/ui/toolbar";
import { showVideoError } from "@/features/videos/show-video-error";
import {
  adminVideosApi,
  slugFrom,
  transcriptText,
  type AdminVideo,
  type TypedQuestion,
  type VideoLink,
  type VideoPage,
} from "@/lib/api/admin-videos";
import { ExternalLink, FileText, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

/**
 * The video's public page on the student site, /videos/<slug>: one page per
 * video, so Google can show the video as its own search result.
 *
 * The question, its options and the answer come from the linked question, so
 * fixing the question fixes the page. Everything else is written here. The
 * site picks up a change within about an hour.
 */

const SITE = (process.env.NEXT_PUBLIC_WEB_URL || "https://studybond.app").replace(/\/$/, "");

const STATES = [
  { value: "draft", label: "Draft" },
  { value: "published", label: "Published" },
];

const NONE = "none";
const TYPED = "typed";

const box = "space-y-3 rounded-[var(--sb-radius-lg)] border border-[var(--sb-border)] bg-[var(--sb-surface-1)] p-4";
const small = "text-[length:var(--sb-text-xs)] text-[var(--sb-text-tertiary)]";

/** "2026-12-21T18:00:00Z" -> "2026-12-21T19:00" in the laptop's own time, for the date box. */
function localInput(iso: string | null): string {
  const date = iso ? new Date(iso) : new Date();
  const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return shifted.toISOString().slice(0, 16);
}

const lines = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

function questionLabel(link: VideoLink): string {
  const q = link.question;
  const where = [q.board, q.subject, q.year].filter(Boolean).join(" ");
  const excerpt = q.excerpt.length > 70 ? `${q.excerpt.slice(0, 67)}...` : q.excerpt;
  return `#${q.id} ${where}: ${excerpt}`;
}

function typedLabel(typed: Partial<TypedQuestion> | null): string {
  const text = typed?.question ?? "";
  const where = [typed?.board, typed?.subject, typed?.year].filter(Boolean).join(" ");
  return `Typed on the page (not in the bank)${where ? `: ${where}` : ""}${text ? `, "${text.slice(0, 50)}${text.length > 50 ? "..." : ""}"` : ""}`;
}

/** Picks the question the video works through, and the bonus one. */
function pickedValue(id: number | null, typed: Partial<TypedQuestion> | null | undefined): string {
  if (id !== null) return String(id);
  return typed ? TYPED : NONE;
}

export function VideoPagePanel({ video, onChanged }: { video: AdminVideo; onChanged: () => Promise<unknown> }) {
  const page = video.page;
  const [open, setOpen] = useState(Boolean(page));

  if (!open) {
    return (
      <section className={box}>
        <h3 className="text-[length:var(--sb-text-base)] font-semibold text-[var(--sb-text)]">Page on the site</h3>
        <p className="text-[length:var(--sb-text-sm)] text-[var(--sb-text-secondary)]">
          Give the video its own page on studybond.app, with the question, the working and the video&apos;s words, so it
          can show up on Google.
        </p>
        <Button type="button" size="sm" onClick={() => setOpen(true)}>
          <FileText className="h-3.5 w-3.5" />
          Write its page
        </Button>
      </section>
    );
  }
  return <PageForm key={page?.updatedAt ?? "new"} video={video} page={page} onChanged={onChanged} onCancel={() => setOpen(false)} />;
}

function PageForm({
  video,
  page,
  onChanged,
  onCancel,
}: {
  video: AdminVideo;
  page: VideoPage | null;
  onChanged: () => Promise<unknown>;
  onCancel: () => void;
}) {
  const worked = video.links.find((l) => l.kind === "WORKED");
  const related = video.links.find((l) => l.kind === "RELATED");

  const [heading, setHeading] = useState(page?.heading ?? "");
  const [slug, setSlug] = useState(page?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(page));
  const [day, setDay] = useState(page?.day ? String(page.day) : "");
  const [title, setTitle] = useState(page?.title ?? "");
  const [summary, setSummary] = useState(page?.summary ?? "");
  const [also, setAlso] = useState(page?.also ?? "");
  const [question, setQuestion] = useState(page ? pickedValue(page.questionId, page.typedQuestion) : worked ? String(worked.questionId) : NONE);
  const [next, setNext] = useState(page ? pickedValue(page.nextQuestionId, page.typedNext) : related ? String(related.questionId) : NONE);
  const [working, setWorking] = useState((page?.working ?? []).join("\n"));
  const [traps, setTraps] = useState((page?.traps ?? []).join("\n"));
  const [words, setWords] = useState(transcriptText(page?.transcript ?? []));
  const [published, setPublished] = useState(localInput(page?.publishedAt ?? null));
  const [state, setState] = useState(page?.isPublished ? "published" : "draft");
  const [busy, setBusy] = useState<string | null>(null);

  const options = (withTyped: Partial<TypedQuestion> | null | undefined, noneLabel: string) => [
    { value: NONE, label: noneLabel },
    ...(withTyped ? [{ value: TYPED, label: typedLabel(withTyped) }] : []),
    ...video.links.map((link) => ({ value: String(link.questionId), label: questionLabel(link) })),
  ];

  const idOf = (value: string) => (value === NONE || value === TYPED ? null : Number(value));
  const address = `${SITE}/videos/${slug || "..."}`;

  async function save() {
    const dayNumber = day.trim() ? Number.parseInt(day, 10) : null;
    if (dayNumber !== null && (!Number.isInteger(dayNumber) || dayNumber < 1)) {
      toast.error("The day is a number, like 17");
      return;
    }
    const when = new Date(published);
    if (Number.isNaN(when.getTime())) {
      toast.error("Put the date and time it went up on YouTube");
      return;
    }
    if (question === NONE && state === "published") {
      toast.error("Pick the question the video works through");
      return;
    }
    setBusy("save");
    try {
      await adminVideosApi.savePage(video.id, {
        slug: slug.trim(),
        day: dayNumber,
        heading: heading.trim(),
        title: title.trim(),
        summary: summary.trim(),
        also: also.trim() || null,
        working: lines(working),
        traps: lines(traps),
        transcript: words,
        published: when.toISOString(),
        questionId: idOf(question),
        nextQuestionId: idOf(next),
        isPublished: state === "published",
      });
      await onChanged();
      toast.success(state === "published" ? "Saved. The site shows it within about an hour." : "Saved as a draft");
    } catch (error) {
      showVideoError("The page did not save", error);
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    setBusy("delete");
    try {
      await adminVideosApi.removePage(video.id);
      await onChanged();
      toast.success("Page deleted");
      onCancel();
    } catch (error) {
      showVideoError("Could not delete the page", error);
      setBusy(null);
    }
  }

  return (
    <section className={box}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-[length:var(--sb-text-base)] font-semibold text-[var(--sb-text)]">Page on the site</h3>
          <p className={small}>
            The question, its options and the answer come from the question you pick, so fixing the question fixes the
            page. The site picks up changes within about an hour.
          </p>
        </div>
        {page ? (
          page.showing ? (
            <Badge tone="success">On the site</Badge>
          ) : (
            <Badge tone="neutral">Not on the site</Badge>
          )
        ) : null}
      </div>

      {page && !page.showing ? (
        <ul className="list-disc space-y-0.5 pl-5 text-[length:var(--sb-text-sm)] text-[var(--sb-text-secondary)]">
          {page.problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      ) : null}

      <Field
        label="Heading"
        hint="The thing the video explains, as a student would ask it"
        value={heading}
        onChange={(e) => {
          setHeading(e.target.value);
          if (!slugTouched) setSlug(slugFrom(e.target.value));
        }}
        placeholder="You hear thunder 2 seconds after the lightning. How far is the storm?"
        maxLength={200}
      />
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_7rem]">
        <Field
          label="Page address"
          hint={page?.showing ? "Changing it breaks links people already have" : address}
          value={slug}
          onChange={(e) => {
            setSlug(e.target.value.toLowerCase());
            setSlugTouched(true);
          }}
          placeholder="distance-of-thunder"
          maxLength={100}
        />
        <Field label="Day" hint="Of 100" value={day} onChange={(e) => setDay(e.target.value)} placeholder="17" inputMode="numeric" />
      </div>
      <Field
        label="Search title"
        hint={`What Google shows. ${title.length}/120, best under 60`}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="How Far Away Is the Thunder? JAMB Physics Question Solved"
        maxLength={120}
      />
      <TextArea
        label="Summary"
        hint={`One or two sentences under the heading; also the Google description. ${summary.length}/400`}
        value={summary}
        onChange={(e) => setSummary(e.target.value)}
        maxLength={400}
        rows={2}
      />

      <div className="grid gap-3 lg:grid-cols-2">
        <FieldShell label="The question it works through">
          <CustomSelect
            aria-label="The question it works through"
            value={question}
            onValueChange={setQuestion}
            options={options(page?.questionId === null ? page?.typedQuestion : null, "Pick a linked question")}
          />
        </FieldShell>
        <FieldShell label="Bonus question at the end">
          <CustomSelect
            aria-label="Bonus question at the end"
            value={next}
            onValueChange={setNext}
            options={options(page?.nextQuestionId === null ? page?.typedNext : null, "None")}
          />
        </FieldShell>
      </div>
      {video.links.length === 0 ? (
        <p className={small}>Link the video&apos;s questions above first. The bonus question is usually linked as &quot;Same idea, other question&quot;.</p>
      ) : null}

      <Field
        label="Also asked"
        hint="Optional. Other papers that asked it, or the same idea"
        value={also}
        onChange={(e) => setAlso(e.target.value)}
        placeholder="JAMB set it again in 2025 with new numbers."
        maxLength={400}
      />
      <TextArea
        label="The answer, step by step"
        hint="One step a line"
        value={working}
        onChange={(e) => setWorking(e.target.value)}
        rows={5}
      />
      <TextArea
        label="Where people slip"
        hint="Why the tempting wrong options are wrong, one a line"
        value={traps}
        onChange={(e) => setTraps(e.target.value)}
        rows={4}
      />
      <TextArea
        label="What the video says"
        hint='A line each, starting with the time: "0:05 One... two..."'
        value={words}
        onChange={(e) => setWords(e.target.value)}
        rows={6}
        className="font-mono text-[length:var(--sb-text-sm)]"
      />

      <div className="grid gap-3 sm:grid-cols-[14rem_minmax(0,1fr)] sm:items-end">
        <Field label="Went up on YouTube" type="datetime-local" value={published} onChange={(e) => setPublished(e.target.value)} />
        <FilterChips options={STATES} value={state} onChange={setState} />
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" isLoading={busy === "save"} onClick={save}>
          Save page
        </Button>
        {page?.showing ? (
          <Button asChild variant="ghost" size="sm" href={`${SITE}/videos/${page.slug}`} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="h-3.5 w-3.5" />
            Open the page
          </Button>
        ) : null}
        {page ? (
          <ConfirmButton
            size="sm"
            variant="secondary"
            confirmLabel="Yes, delete the page"
            icon={<Trash2 className="h-3.5 w-3.5" />}
            isLoading={busy === "delete"}
            onConfirm={remove}
          >
            Delete page
          </ConfirmButton>
        ) : (
          <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
      {page ? <p className={small}>To take it off the site for a while, set it to Draft and save. The video stays under its questions.</p> : null}
    </section>
  );
}
