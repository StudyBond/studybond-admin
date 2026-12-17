"use client";

import { Button } from "@/components/ui/button";
import { CustomSelect } from "@/components/ui/custom-select";
import { CardBody } from "@/features/notes/reader/note-card-body";
import { cardTitle, type NoteCard } from "@/features/notes/reader/note-cards";
import { NoteScrollView } from "@/features/notes/reader/note-scroll-view";
import type { StudyNote } from "@/features/notes/reader/note-types";
import reader from "@/features/notes/reader/note.module.css";
import { cn } from "@/lib/utils/cn";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import s from "./phone-preview.module.css";

/**
 * The note on a 390 x 844 phone, drawn by the students' own reader. The card
 * area is the height it has there, so a card that scrolls here scrolls for
 * students too, and the line under the phone says so.
 */
export function PhonePreview({
  note,
  cards,
  index,
  onIndexChange,
  view,
  onQuestions,
}: {
  note: StudyNote;
  cards: NoteCard[];
  index: number;
  onIndexChange: (index: number) => void;
  view: "cards" | "scroll";
  onQuestions: (factIndex: number) => void;
}) {
  const card = cards[index];
  const last = cards.length - 1;
  const bodyRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [extra, setExtra] = useState(0);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [index]);

  /* How far the card runs past the phone's card area, as it is edited. Up to
     20px is only the empty space under its last line. */
  useEffect(() => {
    const body = bodyRef.current;
    const content = contentRef.current;
    if (!body || !content) return;
    const measure = () => setExtra(Math.max(0, body.scrollHeight - body.clientHeight));
    const observer = new ResizeObserver(measure);
    observer.observe(content);
    return () => observer.disconnect();
  }, [view, index]);

  const nothing = () => undefined;

  return (
    <div className="space-y-3 sm:mx-auto sm:w-full sm:max-w-[392px]">
      {view === "cards" ? (
        <div className="flex items-center gap-2">
          <Button type="button" variant="secondary" size="icon" aria-label="Card before" disabled={index === 0} onClick={() => onIndexChange(index - 1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-0 flex-1">
            <CustomSelect
              aria-label="Card"
              value={String(index)}
              onValueChange={(value) => onIndexChange(Number(value))}
              options={cards.map((c, i) => {
                const title = cardTitle(c, note.content);
                return { value: String(i), label: `${i + 1}. ${title === c.name ? c.name : `${c.name}: ${title}`}` };
              })}
            />
          </div>
          <Button type="button" variant="secondary" size="icon" aria-label="Next card" disabled={index === last} onClick={() => onIndexChange(index + 1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      ) : null}

      {/* Edge to edge on a phone, so a card is as wide here as it is for students. */}
      <div className={cn(s.phone, "-mx-4 sm:mx-0")}>
        <div className={cn("sb-ui", s.tokens, reader.root)} style={{ padding: "12px 16px" }}>
          {view === "cards" ? (
            <div className={reader.deck} style={{ height: 760, minHeight: 0, maxHeight: "none", paddingBottom: 0 }}>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 8 }}>
                  <span style={{ fontWeight: 600 }}>{card.name}</span>
                  <span className={reader.dim}>{index + 1} of {cards.length}</span>
                </div>
                <div className={reader.pg} aria-hidden="true">
                  {cards.map((_, k) => <i key={k} className={cn(k <= index && reader.pgOn)} />)}
                </div>
              </div>
              <div ref={bodyRef} className={cn(reader.card, reader.deckCard)}>
                <div key={index} ref={contentRef}>
                  <CardBody card={card} note={note} onQuestions={onQuestions} onCheck={nothing} checkStarting={false} />
                </div>
              </div>
              <div className={reader.nav}>
                <button type="button" className={cn(reader.btn, reader.btnS)} onClick={() => onIndexChange(index - 1)} disabled={index === 0}>Back</button>
                <button type="button" className={cn(reader.btn, reader.btnP)} onClick={() => onIndexChange(index + 1)} disabled={index === last}>
                  {index === last ? "Start" : "Next"}
                </button>
              </div>
            </div>
          ) : (
            <div className={s.page}>
              <NoteScrollView note={note} onQuestions={onQuestions} onCheck={nothing} checkStarting={false} />
            </div>
          )}
        </div>
      </div>

      {view === "cards" ? (
        <p
          role="status"
          className={cn(
            "min-h-8 text-center text-[length:var(--sb-text-xs)]",
            extra > 20 ? "text-[var(--sb-warning)]" : "text-[var(--sb-text-tertiary)]",
          )}
        >
          {extra > 20
            ? "This card is longer than a phone screen, so students have to scroll it. Shorten it if you can."
            : "Fits one phone screen."}
        </p>
      ) : null}
    </div>
  );
}
