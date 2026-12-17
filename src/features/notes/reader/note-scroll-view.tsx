"use client";
/* COPIED from studybond-web/src/features/study/notes/note-scroll-view.tsx by `npm run notes:sync`. Do not edit it here. */

import type { StudyNote } from "./note-types";
import { cn } from "@/lib/utils/cn";
import { NoteBlocks, NoteText } from "./note-blocks";
import { CheckPart, FactBody, KindsPart, SlipBox, StartPart, WordsPart, YearGrid } from "./note-parts";
import s from "./note.module.css";

/* The whole note as one page, for students who picked Scroll. Same parts and
   order as the cards. No saved place: the user thinks scroll does not need it. */
export function NoteScrollView({
  note,
  onQuestions,
  onCheck,
  checkStarting,
}: {
  note: StudyNote;
  onQuestions: (factIndex: number) => void;
  onCheck: () => void;
  checkStarting: boolean;
}) {
  const content = note.content;
  const factRefs = content.facts.reduce((a, f) => a + f.refs.length, 0);
  const total = content.kinds.reduce((a, k) => a + k.count, 0);
  const after = content.start.after;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22, paddingTop: 14 }}>
      <header style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <h1 className={s.head} style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.15, letterSpacing: "-0.01em" }}>{note.title}</h1>
        <p className={cn(s.dim, s.tiny)}>JAMB syllabus: {content.syllabus}</p>
        <p className={cn(s.muted, s.small)}>{content.readMinutes} min read · {total} past questions</p>
      </header>

      <section className={s.card} style={{ padding: 18 }}>
        <h2 className={s.h2}>How often JAMB asks it</h2>
        <p style={{ marginTop: 6 }}>
          Asked in <b>{note.askedYears.length} of our {note.papersRead} past papers</b>. Last asked in {Math.max(...note.askedYears)}.
        </p>
        <YearGrid note={note} />
      </section>

      <section className={s.card} style={{ padding: 18, display: "flex", flexDirection: "column", gap: 10 }}>
        <div>
          <h2 className={s.h2}>Start here</h2>
          <p className={cn(s.muted, s.small)} style={{ marginTop: 2 }}>New to this topic? Read this part first.</p>
        </div>
        <StartPart content={content} />
        <h3 className={s.head} style={{ fontSize: 16, fontWeight: 600, marginTop: 6 }}>Words you need</h3>
        <WordsPart words={content.start.words} />
        {after ? (
          <div style={{ marginTop: 6 }}>
            {after.title ? <h3 className={s.head} style={{ fontSize: 16, fontWeight: 600, marginBottom: 6 }}>{after.title}</h3> : null}
            <NoteBlocks blocks={after.blocks} />
          </div>
        ) : null}
      </section>

      <section>
        <h2 className={s.h2}>What JAMB keeps asking</h2>
        <KindsPart content={content} />
      </section>

      <section>
        <h2 className={s.h2}>{content.facts.length} facts that answer {factRefs === total ? "all of them" : "most of them"}</h2>
        <p className={cn(s.muted, s.small)} style={{ margin: "4px 0 6px" }}>
          {factRefs === total ? `Learn these and you can answer all ${total}.` : `Learn these and you can answer ${factRefs} of the ${total}.`}
        </p>
        {content.facts.map((_, i) => (
          <div key={i} className={s.fact} style={i === content.facts.length - 1 ? { borderBottom: "1px solid rgba(255,255,255,.06)" } : undefined}>
            <span className={s.factNum}>{i + 1}</span>
            <FactBody content={content} index={i} onQuestions={onQuestions} />
          </div>
        ))}
      </section>

      <section className={s.card} style={{ padding: 18 }}>
        <h2 className={s.h2}>{content.worked.title}</h2>
        <p className={cn(s.muted, s.small)} style={{ margin: "4px 0 10px" }}><NoteText text={content.worked.intro} /></p>
        <NoteBlocks blocks={content.worked.blocks} />
      </section>

      <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <h2 className={s.h2}>Where students slip</h2>
        {content.slips.map((slip, i) => <SlipBox key={i} slip={slip} />)}
      </section>

      <section className={s.card} style={{ padding: "16px 18px" }}>
        <h2 className={s.h2}>Check yourself</h2>
        <CheckPart content={content} onStart={onCheck} starting={checkStarting} />
      </section>
    </div>
  );
}
