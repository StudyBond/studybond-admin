"use client";
/* COPIED from studybond-web/src/features/study/notes/note-parts.tsx by `npm run notes:sync`. Do not edit it here. */

import { motion, useReducedMotion } from "framer-motion";
import { AlertTriangle, ChevronRight } from "lucide-react";

import type { NoteBlock, NoteContent, StudyNote } from "./note-types";
import { cn } from "@/lib/utils/cn";
import { NoteBlocks, NoteBlockView, NoteText, Reveal } from "./note-blocks";
import s from "./note.module.css";

/** "1987 · 2009 (twice) · 2022" from a fact's references. */
export function yearsLine(refs: Array<{ year: number }>): string {
  const counts = new Map<number, number>();
  for (const r of refs) counts.set(r.year, (counts.get(r.year) ?? 0) + 1);
  return [...counts.entries()]
    .sort(([a], [b]) => a - b)
    .map(([y, n]) => (n > 1 ? `${y} (${n === 2 ? "twice" : `${n} times`})` : String(y)))
    .join(" · ");
}

export function YearGrid({ note }: { note: StudyNote }) {
  const still = useReducedMotion();
  const asked = new Set(note.askedYears);
  return (
    <>
      <div className={s.yg} role="img" aria-label={`Asked in ${note.askedYears.join(", ")}`}>
        {note.content.papers.map((y, i) => {
          const on = asked.has(y);
          return (
            <span key={y} className={cn(s.rc, on && s.rcOn)}>
              {on && !still ? (
                <motion.i
                  initial={{ backgroundColor: "rgba(0,0,0,0)", borderColor: "rgba(255,255,255,0.18)" }}
                  animate={{ backgroundColor: "#e09040", borderColor: "#e09040" }}
                  transition={{ delay: 0.2 + 0.025 * i, duration: 0.35 }}
                />
              ) : <i />}
              &apos;{String(y).slice(2)}
            </span>
          );
        })}
      </div>
      <div className={s.legend}>
        <span><i style={{ background: "#e09040" }} />Asked that year</span>
        <span><i style={{ border: "1px solid rgba(255,255,255,0.25)" }} />Not in our paper</span>
      </div>
    </>
  );
}

export function AboutPart({ note }: { note: StudyNote }) {
  return (
    <>
      <h1 className={s.head} style={{ fontSize: 26, fontWeight: 700, lineHeight: 1.15 }}>{note.title}</h1>
      <p className={cn(s.dim, s.tiny)} style={{ marginTop: 8 }}>JAMB syllabus: {note.content.syllabus}</p>
      <p style={{ marginTop: 16 }}>
        Asked in <b>{note.askedYears.length} of our {note.papersRead} past papers</b>. Last asked in {Math.max(...note.askedYears)}.
      </p>
      <YearGrid note={note} />
      <p className={cn(s.muted, s.small)} style={{ marginTop: 12 }}>
        JAMB sets many different papers each year, and we have only some of them. So a topic may come up more often
        than this shows: an empty box means it was not in our paper that year, not that JAMB never asked it.
      </p>
    </>
  );
}

export function StartPart({ content, afterBlocks }: { content: NoteContent; afterBlocks?: NoteBlock[] }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {content.start.paras.map((p, i) => <p key={i}><NoteText text={p} /></p>)}
      {content.start.picture ? <NoteBlockView block={content.start.picture} /> : null}
      {afterBlocks ? <NoteBlocks blocks={afterBlocks} /> : null}
    </div>
  );
}

export function WordsPart({ words }: { words: NoteContent["start"]["words"] }) {
  return (
    <div>
      {words.map((w, i) => (
        <Reveal key={w.term} i={i * 0.4} className={s.wd}>
          <span className={s.wdTerm}><NoteText text={w.term} /></span>
          <span><NoteText text={w.meaning} /></span>
          {w.unit ? <span className={s.wdUnit}><NoteText text={w.unit} /></span> : null}
        </Reveal>
      ))}
    </div>
  );
}

export function KindsPart({ content }: { content: NoteContent }) {
  const still = useReducedMotion();
  const total = content.kinds.reduce((a, k) => a + k.count, 0);
  const max = Math.max(...content.kinds.map((k) => k.count));
  const names = ["", "one kind", "two kinds", "three kinds", "four kinds", "five kinds", "six kinds"];
  return (
    <>
      <p className={cn(s.muted, s.small)} style={{ margin: "6px 0" }}>
        All {total} past questions fall into {names[content.kinds.length] ?? `${content.kinds.length} kinds`}.
      </p>
      {content.kinds.map((k, i) => (
        <motion.div
          key={k.name}
          className={s.pat}
          initial={still ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 + 0.15 * i, duration: 0.4 }}
          style={i === content.kinds.length - 1 ? { borderBottom: "1px solid rgba(255,255,255,.06)" } : undefined}
        >
          <span style={{ fontWeight: 600 }}><NoteText text={k.name} /></span>
          <span className={s.head} style={{ fontWeight: 600, color: "#f5c890" }}>{k.count}</span>
          <span className={cn(s.muted, s.small)}><NoteText text={k.desc} /></span>
          <span className={cn(s.dim, s.tiny)}>{k.years} {k.years === 1 ? "year" : "years"}</span>
          <span className={s.bar}>
            <motion.span
              style={{ width: `${Math.round((100 * k.count) / max)}%` }}
              initial={still ? false : { scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ delay: 0.45 + 0.15 * i, duration: 0.9, ease: [0.2, 0.7, 0.2, 1] }}
            />
          </span>
        </motion.div>
      ))}
    </>
  );
}

export function questionsLabel(count: number) {
  return count === 1 ? "See the past question it answers" : `See the ${count} past questions it answers`;
}

export function FactBody({
  content,
  index,
  onQuestions,
  large,
  part,
}: {
  content: NoteContent;
  index: number;
  onQuestions: (index: number) => void;
  large?: boolean;
  /** Only the rule (text and pictures), or only the example and the questions. Both when left out. */
  part?: "rule" | "example";
}) {
  const fact = content.facts[index];
  if (part === "rule") {
    return (
      <div>
        <p style={large ? { fontSize: "calc(16px * var(--ts))" } : undefined}><NoteText text={fact.text} /></p>
        {fact.blocks ? <div style={{ marginTop: 12 }}><NoteBlocks blocks={fact.blocks} /></div> : null}
      </div>
    );
  }
  return (
    <div>
      {part === "example" ? null : (
        <>
          <p style={large ? { fontSize: "calc(16px * var(--ts))" } : undefined}><NoteText text={fact.text} /></p>
          {fact.blocks ? <div style={{ marginTop: 12 }}><NoteBlocks blocks={fact.blocks} /></div> : null}
        </>
      )}
      {fact.example ? (
        <div className={s.ex}>
          <p className={s.exLabel}>{part === "example" ? `JAMB ${fact.example.from}` : `Example · ${fact.example.from}`}</p>
          <p className={s.exQ}><NoteText text={fact.example.question} /></p>
          <ol>
            {fact.example.steps.map((step, i) => (
              <Reveal key={i} i={i + 1}><li><NoteText text={step} /></li></Reveal>
            ))}
          </ol>
        </div>
      ) : null}
      <button type="button" className={s.qbtn} onClick={() => onQuestions(index)}>
        {questionsLabel(fact.refs.length)}
        <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
      </button>
      <span className={s.yrs}>{yearsLine(fact.refs)}</span>
    </div>
  );
}

export function SlipBox({ slip }: { slip: { title: string; text: string; examples?: string[]; asked?: string } }) {
  return (
    <div className={s.trap}>
      <p className={s.trapT}><AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" /><NoteText text={slip.title} /></p>
      <p className={s.small}><NoteText text={slip.text} /></p>
      {slip.examples ? (
        <ul className={cn(s.egsList, s.egsSlip)}>
          {slip.examples.map((item, k) => <li key={k}><NoteText text={item} /></li>)}
        </ul>
      ) : null}
      {slip.asked ? <p className={cn(s.muted, s.tiny)} style={{ marginTop: 8 }}><NoteText text={slip.asked} /></p> : null}
    </div>
  );
}

export function CheckPart({
  content,
  onStart,
  starting,
}: {
  content: NoteContent;
  onStart: () => void;
  starting: boolean;
}) {
  const inApp = content.check.filter((c) => c.inApp).length;
  return (
    <>
      <p style={{ marginTop: 6 }}>
        {inApp === content.check.length
          ? `${inApp} real past questions. Get ${Math.ceil(inApp * 0.8)} right and this note moves up to Learning.`
          : inApp > 0
            ? `${inApp} of these real past questions ${inApp === 1 ? "is" : "are"} in the app. Get ${Math.ceil(inApp * 0.8)} right and this note moves up to Learning.`
            : "These real past questions are not in the app yet."}
      </p>
      <div style={{ marginTop: 10 }}>
        {content.check.map((c, i) => (
          <div key={i} className={s.cq}>
            <span className={s.cqY}>{c.year}</span>
            <span className={s.muted}><NoteText text={c.label} /></span>
          </div>
        ))}
      </div>
      {inApp > 0 ? (
        <button type="button" className={cn(s.btn, s.btnP)} style={{ marginTop: 14 }} onClick={onStart} disabled={starting}>
          {starting ? "Starting…" : `Start · ${inApp} ${inApp === 1 ? "question" : "questions"}`}
        </button>
      ) : null}
    </>
  );
}
