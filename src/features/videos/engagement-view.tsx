"use client";

import { VideoCover } from "@/features/videos/video-cover";
import { saidBetween, sentences } from "@/features/videos/lib/spoken-words";
import { bestAndWorst, clickRate, earlyStops, finishRate, overall, percent, whatItTells } from "@/features/videos/lib/watch-stats";
import { clock, youtubeAt, type AdminVideo, type VideoLink } from "@/lib/api/admin-videos";
import { cn } from "@/lib/utils/cn";
import { formatInteger } from "@/lib/utils/format";
import { Play } from "lucide-react";
import { useMemo, useState } from "react";

/** How the videos are doing: who sees them, who clicks, who stays, and what
    is being said at the moment most people leave. */

type Sort = "watched" | "clicked" | "finished" | "newest";
const SORTS: { value: Sort; label: string }[] = [
  { value: "watched", label: "Watched" },
  { value: "clicked", label: "Click rate" },
  { value: "finished", label: "Finished" },
  { value: "newest", label: "Newest" },
];

const muted = "text-[length:var(--sb-text-sm)] text-[var(--sb-text-secondary)]";
const share = (rate: number) => `${Math.round(rate * 100)}%`;
const people = (n: number) => `${formatInteger(n)} ${n === 1 ? "student" : "students"}`;

function postedOn(video: AdminVideo): number {
  return new Date(video.page?.publishedAt ?? video.createdAt).getTime();
}

export function videoLine(video: AdminVideo): string {
  const date = new Date(postedOn(video)).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return [
    video.page?.day ? `Day ${video.page.day}` : video.shape === "WIDE" ? "Long lesson" : null,
    video.durationSeconds ? clock(video.durationSeconds) : null,
    `${video.page ? "posted" : "added"} ${date}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function EngagementView({ videos, onEdit }: { videos: AdminVideo[]; onEdit: (id: number) => void }) {
  const [sort, setSort] = useState<Sort>("watched");
  const [openId, setOpenId] = useState<number | null>(null);
  const all = useMemo(() => overall(videos), [videos]);
  const ends = useMemo(() => bestAndWorst(videos), [videos]);
  const sorted = useMemo(() => {
    const by: Record<Sort, (a: AdminVideo, b: AdminVideo) => number> = {
      watched: (a, b) => b.watch.students - a.watch.students,
      clicked: (a, b) => clickRate(b) - clickRate(a),
      finished: (a, b) => finishRate(b) - finishRate(a),
      newest: (a, b) => postedOn(b) - postedOn(a),
    };
    return [...videos].sort((a, b) => by[sort](a, b) || postedOn(b) - postedOn(a));
  }, [videos, sort]);
  const [first] = useMemo(() => [...videos].sort((a, b) => b.watch.students - a.watch.students || postedOn(b) - postedOn(a)), [videos]);
  const open = videos.find((v) => v.id === openId) ?? first;

  const link = (video: AdminVideo) => (
    <button
      type="button"
      onClick={() => setOpenId(video.id)}
      className="text-left text-[var(--sb-text)] underline decoration-[var(--sb-border-active)] underline-offset-4 hover:decoration-[var(--sb-accent)]"
    >
      {video.title}
    </button>
  );

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-end justify-between gap-x-14 gap-y-6">
        <div className="min-w-0 flex-[1_1_26rem]">
          <h2 className="max-w-[20ch] text-balance text-[clamp(1.75rem,3.4vw,2.75rem)] font-semibold leading-[1.1] tracking-[-0.03em] text-[var(--sb-text)]">
            {all.students
              ? `${share(all.finish)} of students who start a video watch it to the end.`
              : "No one has watched a video in StudyBond yet."}
          </h2>
          {ends ? (
            <p className="mt-3.5 max-w-[62ch] text-[length:var(--sb-text-md)] leading-relaxed text-[var(--sb-text-secondary)]">
              Best at keeping people: {link(ends.best)} ({share(finishRate(ends.best))}). Loses the most: {link(ends.worst)} (
              {share(finishRate(ends.worst))}).
            </p>
          ) : null}
        </div>
        <dl className="flex gap-10">
          <Total label="Click rate" value={all.shown ? share(all.click) : "–"} />
          <Total label="Plays" value={formatInteger(all.plays)} />
          <Total label="Finished" value={formatInteger(all.finished)} />
        </dl>
      </section>

      <div className="grid gap-8 xl:grid-cols-[20rem_minmax(0,1fr)]">
        <aside aria-label="All videos" className="min-w-0">
          <div role="group" aria-label="Sort by" className="mb-1.5 flex gap-5 px-2.5">
            {SORTS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={sort === option.value}
                onClick={() => setSort(option.value)}
                className={cn(
                  "min-h-10 text-[length:var(--sb-text-sm)] transition-colors",
                  sort === option.value ? "font-semibold text-[var(--sb-text)]" : "text-[var(--sb-text-secondary)] hover:text-[var(--sb-text)]",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
          <ul className="max-h-[21.5rem] overflow-y-auto xl:max-h-[54rem]">
            {sorted.map((video) => (
              <li key={video.id}>
                <Row video={video} selected={video.id === open?.id} onOpen={() => setOpenId(video.id)} />
              </li>
            ))}
          </ul>
          <p className={cn(muted, "mt-2.5 px-2.5")}>% and bar = finished the video</p>
        </aside>
        {open ? <VideoStory key={open.id} video={open} all={all} onEdit={() => onEdit(open.id)} /> : null}
      </div>
    </div>
  );
}

function Total({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className={muted}>{label}</dt>
      <dd className="text-[1.75rem] font-semibold leading-tight tracking-[-0.02em] tabular-nums text-[var(--sb-text)]">{value}</dd>
    </div>
  );
}

function Row({ video, selected, onOpen }: { video: AdminVideo; selected: boolean; onOpen: () => void }) {
  const { students, finished } = video.watch;
  const sub = !video.links.length
    ? "Not linked yet"
    : [video.card.shownStudents ? `${share(clickRate(video))} click` : null, students ? `${formatInteger(students)} watched` : "Not watched yet"]
        .filter(Boolean)
        .join(" · ");
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onOpen}
      className={cn(
        "flex w-full items-center gap-3.5 rounded-xl p-2.5 text-left transition-colors",
        selected ? "bg-[var(--sb-surface-3)]" : "hover:bg-[var(--sb-surface-2)]",
      )}
    >
      <VideoCover youtubeId={video.youtubeId} className="h-16 w-9 flex-none rounded-md" />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-[length:var(--sb-text-base)] font-medium leading-snug text-[var(--sb-text)]">{video.title}</span>
        <span className={cn(muted, "mt-0.5 block")}>{sub}</span>
      </span>
      <span className="w-14 flex-none text-right">
        <span className="block text-base font-semibold tabular-nums text-[var(--sb-text)]">{students ? `${percent(finished, students)}%` : "–"}</span>
        <span aria-hidden="true" className="mt-1.5 block h-1 overflow-hidden rounded-sm bg-[var(--sb-border)]">
          <span className="block h-full bg-[var(--sb-chart-1)]" style={{ width: `${percent(finished, students)}%` }} />
        </span>
      </span>
    </button>
  );
}

function VideoStory({ video, all, onEdit }: { video: AdminVideo; all: { click: number; finish: number }; onEdit: () => void }) {
  const watched = video.links.filter((l) => l.watch.students > 0);
  const [partId, setPartId] = useState<number | null>(null);
  const part = watched.find((l) => l.questionId === partId) ?? watched[0];

  return (
    <div className="min-w-0 space-y-7">
      <div className="flex items-end gap-[clamp(1rem,2.4vw,1.75rem)]">
        <VideoCover youtubeId={video.youtubeId} alt="" className="aspect-[9/16] w-[clamp(5.75rem,12vw,9rem)] flex-none rounded-xl" />
        <div className="min-w-0 flex-1 space-y-3">
          <p className={muted}>{videoLine(video)}</p>
          <h2 className="text-balance text-[clamp(1.2rem,2.2vw,1.625rem)] font-semibold leading-tight tracking-[-0.02em] text-[var(--sb-text)]">{video.title}</h2>
          <p className="max-w-[52ch] text-[length:var(--sb-text-md)] text-[var(--sb-text)]">
            {video.links.length ? whatItTells(video, all) : "It isn't linked to a question yet, so students can't watch it in StudyBond."}
          </p>
          <button type="button" onClick={onEdit} className={cn(muted, "min-h-8 underline decoration-[var(--sb-border-active)] underline-offset-4 hover:text-[var(--sb-text)]")}>
            Edit this video
          </button>
        </div>
      </div>

      {video.links.length ? <Funnel video={video} /> : null}

      {part ? (
        <StillWatching key={part.questionId} video={video} part={part} parts={watched} onPart={setPartId} />
      ) : null}

      <p className={cn(muted, "max-w-[80ch]")}>
        Logged-in students inside StudyBond only; YouTube&apos;s own views are in YouTube Studio. Shown means the card was in
        view for a second. Shown and clicked count from 27 December 2026.
      </p>
    </div>
  );
}

function Funnel({ video }: { video: AdminVideo }) {
  const { shownStudents, clickedStudents } = video.card;
  const { students, finished } = video.watch;
  const click = clickRate(video);
  const steps = [
    { label: "Shown to", value: formatInteger(shownStudents), note: shownStudents === 1 ? "student" : "students" },
    { label: "Clicked", value: shownStudents ? share(click) : "–", note: people(clickedStudents) },
    { label: "Finished", value: students ? `${percent(finished, students)}%` : "–", note: `${formatInteger(finished)} of ${formatInteger(students)} who watched` },
  ];
  /* Heights are shares of everyone shown; the slopes between them are the people lost. */
  const second = 100 - click * 100;
  const third = 100 - click * finishRate(video) * 100;
  return (
    <section aria-label="From seen to finished" className="overflow-hidden rounded-[var(--sb-radius-lg)] bg-[var(--sb-surface-1)]">
      <dl className="grid grid-cols-3 divide-x divide-[var(--sb-border)]">
        {steps.map((step) => (
          <div key={step.label} className="min-w-0 px-[clamp(0.625rem,2vw,1.5rem)] pb-3.5 pt-[clamp(0.875rem,2vw,1.375rem)]">
            <dt className={muted}>{step.label}</dt>
            <dd className="mt-0.5 text-[clamp(1.5rem,3vw,2.125rem)] font-semibold leading-tight tracking-[-0.03em] tabular-nums text-[var(--sb-text)]">{step.value}</dd>
            <dd className={cn(muted, "mt-1")}>{step.note}</dd>
          </div>
        ))}
      </dl>
      {shownStudents ? (
        <svg aria-hidden="true" viewBox="0 0 300 100" preserveAspectRatio="none" className="block h-[5.75rem] w-full fill-[var(--sb-chart-1)]">
          <path fillOpacity="0.3" d={`M0 0 L80 0 C92 0 94 ${second} 100 ${second} L100 100 L0 100 Z`} />
          <path fillOpacity="0.6" d={`M100 ${second} L180 ${second} C192 ${second} 194 ${third} 200 ${third} L200 100 L100 100 Z`} />
          <path d={`M200 ${third} L300 ${third} L300 100 L200 100 Z`} />
        </svg>
      ) : null}
    </section>
  );
}

function StillWatching({
  video,
  part,
  parts,
  onPart,
}: {
  video: AdminVideo;
  part: VideoLink;
  parts: VideoLink[];
  onPart: (questionId: number) => void;
}) {
  const { students, finished, stretches } = part.watch;
  const { total, where } = earlyStops(stretches);
  const [picked, setPicked] = useState<number | null>(null);
  const words = useMemo(() => sentences(video.page?.transcript ?? [], video.durationSeconds), [video]);
  if (!stretches.length) return null;

  const at = Math.min(picked ?? where ?? 0, stretches.length - 1);
  const now = stretches[at];
  const start = stretches[0].from;
  const end = stretches[stretches.length - 1].to;
  const x = (second: number) => ((second - start) / (end - start)) * 1000;
  const y = (count: number) => 100 - (count / students) * 100;
  const line = `M${[...stretches.map((s) => `${x(s.from)} ${y(s.reached)}`), `1000 ${y(finished)}`].join(" L")}`;
  const after = stretches[at + 1]?.reached ?? finished;
  const said = saidBetween(words, now.from, now.to);

  return (
    <section aria-label="Who is still watching" className="rounded-[var(--sb-radius-lg)] bg-[var(--sb-surface-1)] p-[clamp(1rem,2.2vw,1.625rem)]">
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2.5">
        <h3 className="text-base font-semibold text-[var(--sb-text)]">Who is still watching</h3>
        {parts.length > 1 ? (
          <div role="group" aria-label="Under which question" className="flex flex-wrap gap-1 rounded-[var(--sb-radius)] bg-[var(--sb-surface-3)] p-[3px]">
            {parts.map((l) => (
              <button
                key={l.questionId}
                type="button"
                aria-pressed={l === part}
                onClick={() => onPart(l.questionId)}
                className={cn(
                  "min-h-9 rounded-lg px-3.5 text-[length:var(--sb-text-sm)] font-medium transition-colors",
                  l === part ? "bg-[#2c2c33] text-[var(--sb-text)]" : "text-[var(--sb-text-secondary)] hover:text-[var(--sb-text)]",
                )}
              >
                {parts.length === 2 && parts[0].kind !== parts[1].kind ? (l.kind === "WORKED" ? "Its question" : "Bonus question") : `#${l.questionId}`} (
                {formatInteger(l.watch.students)})
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="mt-7 flex">
        <div aria-hidden="true" className="relative h-52 w-11 flex-none text-xs tabular-nums text-[var(--sb-text-secondary)]">
          <span className="absolute -top-2">100%</span>
          <span className="absolute top-1/2 -translate-y-1/2">50%</span>
          <span className="absolute -bottom-2">0</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-52 border-b border-[var(--sb-border-active)]">
            <div aria-hidden="true" className="absolute inset-x-0 top-0 border-t border-[var(--sb-border)]" />
            <div aria-hidden="true" className="absolute inset-x-0 top-1/2 border-t border-[var(--sb-border)]" />
            <svg aria-hidden="true" viewBox="0 0 1000 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
              <path d={`${line} L1000 100 L0 100 Z`} fill="var(--sb-chart-1)" fillOpacity="0.16" />
              <path
                d={`M${x(now.from)} ${y(now.reached)} L${x(now.to)} ${y(after)} L${x(now.to)} 100 L${x(now.from)} 100 Z`}
                fill="var(--sb-chart-1)"
                fillOpacity="0.5"
              />
              <path d={line} fill="none" stroke="var(--sb-accent-hover)" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            </svg>
            <div className="absolute inset-0 flex">
              {stretches.map((s, i) => (
                <button
                  key={s.from}
                  type="button"
                  aria-pressed={i === at}
                  aria-label={`${clock(s.from)} to ${clock(s.to)}: ${s.reached} of ${students} still watching, ${s.stopped} stopped here`}
                  onClick={() => setPicked(i)}
                  onMouseEnter={() => setPicked(i)}
                  onFocus={() => setPicked(i)}
                  className="h-full min-w-0"
                  style={{ flex: `${s.to - s.from} 1 0` }}
                />
              ))}
            </div>
          </div>
          <div aria-hidden="true" className="mt-2 flex text-xs tabular-nums">
            {stretches.map((s, i) => (
              <span
                key={s.from}
                className={cn("min-w-0 whitespace-nowrap", i === at ? "font-semibold text-[var(--sb-text)]" : "text-[var(--sb-text-secondary)]")}
                style={{ flex: `${s.to - s.from} 1 0` }}
              >
                {/* A short last piece has no room for its time. */}
                {(s.to - s.from) / (stretches[0].to - stretches[0].from) >= 0.6 ? (
                  <span className={stretches.length > 8 && i % 2 && i !== at ? "max-sm:hidden" : undefined}>{clock(s.from)}</span>
                ) : null}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div aria-live="polite" className="mt-6 flex min-h-36 flex-wrap gap-x-10 gap-y-4 border-t border-[var(--sb-border)] pt-5">
        <div className="flex-[0_1_12rem]">
          <p className={muted}>{at === where ? "Most people leave here" : total && where === null ? "Too few have left to see a pattern" : total ? "This moment" : "Everyone stayed to the end"}</p>
          <p className="mt-1 text-2xl font-semibold leading-tight tracking-[-0.02em] tabular-nums text-[var(--sb-text)]">
            {clock(now.from)} to {clock(now.to)}
          </p>
          <p className="mt-1.5 text-[length:var(--sb-text-md)] text-[var(--sb-text)]">
            {formatInteger(now.stopped)} of {formatInteger(now.reached)} stopped
          </p>
        </div>
        <div className="min-w-0 flex-[1_1_18rem]">
          <p className={muted}>What the video says there</p>
          <p className="mt-1 max-w-[58ch] text-base leading-relaxed text-[var(--sb-text)]">
            {said ? `“${said}”` : words.length ? "Nothing is said here." : "Add the video's words to its page to see them here."}
          </p>
          <a
            href={youtubeAt(video.youtubeId, now.from)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-flex min-h-11 items-center gap-2 font-semibold text-[var(--sb-text)] hover:text-[var(--sb-accent-text)]"
          >
            <Play aria-hidden="true" className="h-3.5 w-3.5 fill-current" />
            Play from {clock(now.from)}
          </a>
        </div>
      </div>
    </section>
  );
}
