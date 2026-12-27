"use client";

import { firstWords, lastWords, type Sentence } from "@/features/videos/lib/spoken-words";
import type { Part } from "@/features/videos/video-editor";
import { clock } from "@/lib/api/admin-videos";
import s from "./part-trimmer.module.css";

const UNLIT = "#3a3a42";

/** The part of the video a question plays, as two handles on its length. */
export function PartTrimmer({
  name,
  part,
  length,
  words,
  onChange,
}: {
  name: string;
  part: Part;
  length: number | null;
  words: Sentence[];
  onChange: (change: Partial<Part>) => void;
}) {
  const first = firstWords(words, part.start);
  const last = lastWords(words, part.end ?? length ?? Infinity);
  const ends = part.end === null || part.end === length;

  if (!length) {
    return (
      <p className="mt-3 tabular-nums text-[var(--sb-text)]">
        {clock(part.start)} to {part.end === null ? "the end" : clock(part.end)}
      </p>
    );
  }
  const end = part.end ?? length;
  const lit = (from: number, to: number) => (from + to) / 2 >= part.start && (from + to) / 2 <= end;

  return (
    <>
      <div className="relative mt-3 h-11">
        <div aria-hidden="true" className="absolute inset-0 flex items-center gap-0.5 overflow-hidden rounded-lg bg-[#1f1f25]">
          {words.length ? (
            words.map((w, i) => (
              <span
                key={i}
                className="h-7 min-w-0 rounded"
                style={{ flex: `${Math.max(0.5, w.end - w.at)} 1 0`, background: lit(w.at, w.end) ? "var(--sb-chart-1)" : UNLIT }}
              />
            ))
          ) : (
            <span
              className="absolute inset-y-2 rounded bg-[var(--sb-chart-1)]"
              style={{ left: `${(part.start / length) * 100}%`, right: `${100 - (end / length) * 100}%` }}
            />
          )}
        </div>
        <input
          type="range"
          className={s.cut}
          min={0}
          max={length}
          value={part.start}
          aria-label={`${name} starts at`}
          aria-valuetext={clock(part.start)}
          onChange={(e) => onChange({ start: Math.min(Number(e.target.value), end - 1) })}
        />
        <input
          type="range"
          className={s.cut}
          min={0}
          max={length}
          value={end}
          aria-label={`${name} stops at`}
          aria-valuetext={clock(end)}
          onChange={(e) => {
            const to = Math.max(Number(e.target.value), part.start + 1);
            onChange({ end: to >= length ? null : to });
          }}
        />
      </div>
      <div className="mt-4 grid gap-x-7 gap-y-3 sm:grid-cols-2">
        <Cut label={`Starts at ${clock(part.start)}`} words={first ? `First words: “${first}”` : null} />
        <Cut label={ends ? `Plays to the end, ${clock(length)}` : `Stops at ${clock(end)}`} words={last ? `Last words: “${last}”` : null} />
      </div>
    </>
  );
}

function Cut({ label, words }: { label: string; words: string | null }) {
  return (
    <p className="min-w-0">
      <span className="block font-semibold tabular-nums text-[var(--sb-text)]">{label}</span>
      {words ? <span className="text-[length:var(--sb-text-base)] text-[var(--sb-text-secondary)]">{words}</span> : null}
    </p>
  );
}
