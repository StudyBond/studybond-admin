"use client";
/* COPIED from studybond-web/src/features/study/notes/note-card-body.tsx by `npm run notes:sync`. Do not edit it here. */

import { cn } from "@/lib/utils/cn";
import { NoteBlocks, NoteText } from "./note-blocks";
import type { NoteCard } from "./note-cards";
import { AboutPart, CheckPart, FactBody, KindsPart, SlipBox, StartPart, WordsPart } from "./note-parts";
import type { StudyNote } from "./note-types";
import s from "./note.module.css";

/** What one card of a note shows. */
export function CardBody({
  card,
  note,
  onQuestions,
  onCheck,
  checkStarting,
}: {
  card: NoteCard;
  note: StudyNote;
  onQuestions: (factIndex: number) => void;
  onCheck: () => void;
  checkStarting: boolean;
}) {
  const content = note.content;
  switch (card.kind) {
    case "about":
      return (
        <>
          <AboutPart note={note} />
          <p className={cn(s.muted, s.small)} style={{ marginTop: 18 }}>One idea per card. Tap Next, or swipe left, to move on.</p>
        </>
      );
    case "start":
      return (
        <>
          <p className={s.kick}>Start here</p>
          <div style={{ marginTop: 8 }}><StartPart content={content} /></div>
        </>
      );
    case "words":
      return (
        <>
          <p className={s.kick}>Words you need</p>
          <div style={{ marginTop: 8 }}><WordsPart words={content.start.words.slice(card.from, card.to)} /></div>
          {card.after ? <div style={{ marginTop: 8 }}><NoteBlocks blocks={card.after} /></div> : null}
        </>
      );
    case "after":
      return (
        <>
          <p className={s.kick}>{card.name}</p>
          <div style={{ marginTop: 8 }}><NoteBlocks blocks={card.blocks} /></div>
        </>
      );
    case "kinds":
      return (
        <>
          <p className={s.kick}>What JAMB keeps asking</p>
          <KindsPart content={content} />
        </>
      );
    case "fact":
      return (
        <>
          <p className={s.kick}>{card.part === "example" ? "Example" : "Fact"} {card.index + 1} of {content.facts.length}</p>
          <div style={{ marginTop: 8 }}>
            <FactBody content={content} index={card.index} onQuestions={onQuestions} large part={card.part} />
          </div>
        </>
      );
    case "worked":
      return (
        <>
          <p className={s.kick}>{card.first ? "Worked example" : card.name}</p>
          {card.first ? (
            <>
              <h2 className={s.h2} style={{ marginTop: 6 }}>{content.worked.title}</h2>
              <p className={cn(s.muted, s.small)} style={{ margin: "4px 0 10px" }}><NoteText text={content.worked.intro} /></p>
            </>
          ) : null}
          <NoteBlocks blocks={card.blocks} />
        </>
      );
    case "slip":
      return (
        <>
          <p className={s.kick}>Where students slip · {card.index + 1} of {content.slips.length}</p>
          <div style={{ marginTop: 10 }}><SlipBox slip={content.slips[card.index]} /></div>
        </>
      );
    case "check":
      return (
        <>
          <p className={s.kick}>Check yourself</p>
          <p style={{ marginTop: 8 }}>You have read the whole note. Now try the real past questions.</p>
          <CheckPart content={content} onStart={onCheck} starting={checkStarting} />
        </>
      );
  }
}
