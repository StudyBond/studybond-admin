/* COPIED from studybond-web/src/features/study/notes/note-cards.ts by `npm run notes:sync`. Do not edit it here. */
import type { NoteBlock, NoteContent } from "./note-types";

/* A note as a deck of cards, one idea per card, in the order the approved
   design uses: about → start here → words (at most 5 a card) → the "after"
   card when it has a title → what JAMB keeps asking → one card per fact →
   the worked example (split where it says) → one card per slip → check.
   A fact marked exampleCard takes two cards: the rule, then its example.
   The scroll view shows the same parts as one page.

   Saved places are card numbers in this list, so changing this order or
   the 5-word limit moves students' places: the backend drops a place when
   the note's version changes, but not when this code changes. */

export type NoteCard =
  | { kind: "about"; name: string }
  | { kind: "start"; name: string }
  | { kind: "words"; name: string; from: number; to: number; after?: NoteBlock[] }
  | { kind: "after"; name: string; blocks: NoteBlock[] }
  | { kind: "kinds"; name: string }
  /** part: a fact with exampleCard is shown as two cards, the rule and then its example. */
  | { kind: "fact"; name: string; index: number; part?: "rule" | "example" }
  | { kind: "worked"; name: string; blocks: NoteBlock[]; first: boolean }
  | { kind: "slip"; name: string; index: number }
  | { kind: "check"; name: string };

export const WORDS_PER_CARD = 5;

/** Splits blocks at each "split" block; the split's title names the next part. */
export function splitBlocks(blocks: NoteBlock[]): Array<{ title?: string; blocks: NoteBlock[] }> {
  const parts: Array<{ title?: string; blocks: NoteBlock[] }> = [{ blocks: [] }];
  for (const block of blocks) {
    if (block.type === "split") parts.push({ title: block.title, blocks: [] });
    else parts[parts.length - 1].blocks.push(block);
  }
  return parts.filter((p) => p.blocks.length > 0);
}

export function buildCards(content: NoteContent): NoteCard[] {
  const cards: NoteCard[] = [
    { kind: "about", name: "About this note" },
    { kind: "start", name: "Start here" },
  ];

  const { words, after } = content.start;
  for (let from = 0; from < words.length; from += WORDS_PER_CARD) {
    const to = Math.min(words.length, from + WORDS_PER_CARD);
    const last = to === words.length;
    cards.push({
      kind: "words",
      name: "Words you need",
      from,
      to,
      ...(last && after && !after.title ? { after: after.blocks } : {}),
    });
  }
  if (after?.title) cards.push({ kind: "after", name: after.title, blocks: after.blocks });

  cards.push({ kind: "kinds", name: "What JAMB keeps asking" });
  content.facts.forEach((fact, index) => {
    const name = `Fact ${index + 1} of ${content.facts.length}`;
    if (fact.exampleCard && fact.example) {
      cards.push({ kind: "fact", name, index, part: "rule" });
      // Its own name, so the card does not read as a second "Fact 1".
      cards.push({ kind: "fact", name: `Example ${index + 1} of ${content.facts.length}`, index, part: "example" });
    } else {
      cards.push({ kind: "fact", name, index });
    }
  });
  splitBlocks(content.worked.blocks).forEach((part, i) => {
    cards.push({ kind: "worked", name: part.title ?? "Worked example", blocks: part.blocks, first: i === 0 });
  });
  content.slips.forEach((_, index) => {
    cards.push({ kind: "slip", name: `Where students slip, ${index + 1} of ${content.slips.length}`, index });
  });
  cards.push({ kind: "check", name: "Check yourself" });
  return cards;
}

/** A few words naming a card, for "You stopped at ...". */
export function cardLabel(card: NoteCard): string {
  return card.name;
}

/** The short title of what is on a card, when it has one. */
export function cardTitle(card: NoteCard, content: NoteContent): string {
  if (card.kind === "fact") return content.facts[card.index]?.title ?? card.name;
  if (card.kind === "worked" && card.first) return content.worked.title;
  if (card.kind === "slip") return content.slips[card.index]?.title ?? card.name;
  return card.name;
}
