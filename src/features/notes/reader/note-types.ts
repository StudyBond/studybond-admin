/* COPIED from studybond-web/src/features/study/notes/note-types.ts by `npm run notes:sync`. Do not edit it here. */
/* The shape of a study note. Follows the backend's
   src/modules/study/notes/note-content.ts.

   This file and the ones that draw a note (note-blocks, note-molecule,
   note-parts, note-cards, note-card-body, note-scroll-view and
   note.module.css) are copied into studybond-admin, which shows the same
   note to the team: run `npm run notes:sync` there after changing one. */

export type NoteRef = {
  year: number;
  /** The question number in that year's paper. */
  q: number;
  /** What it asks, in a few words. */
  asks: string;
  stem: string;
  /** True when this question can be practised in the app now. */
  inApp: boolean;
};

export type NoteBlock =
  | { type: "text"; text: string; muted?: boolean; rule?: boolean }
  | { type: "step"; label: string; value: string; why?: string }
  | { type: "formula"; latex: string }
  | { type: "ladder"; label: string; bars: Array<{ value: number; label: string }> }
  | { type: "loops"; rows: Array<{ loops: number; side: string; caption: string }> }
  | { type: "standingWave" }
  /** A labelled drawing. The backend stores the SVG in the note, so it comes with it. */
  | { type: "figure"; name: string; alt: string; caption?: string; svg?: string }
  | {
      type: "punnett";
      topName: string;
      sideName: string;
      top: string[];
      side: string[];
      shade?: string[];
      caption?: string;
    }
  | { type: "flow"; label?: string; steps: string[]; loop?: boolean; caption?: string }
  /** A molecule drawn from its atoms; see note-molecule.tsx. */
  | {
      type: "molecule";
      atoms: Array<{ t: string; x: number; y: number; mark?: "chain" | "branch" | "group" }>;
      /** [from, to] or [from, to, 2 | 3], by place in atoms. */
      bonds: number[][];
      /** The main chain in the right order, carbon 1 first. */
      number?: number[];
      /** The same chain counted from the wrong end, shown with why. */
      other?: number[];
      tap?: boolean;
      name?: string;
      why?: string;
      alt: string;
      caption?: string;
    }
  /** Made-up examples of a rule, one per line, drawn as a list. */
  | { type: "examples"; label?: string; items: string[] }
  | { type: "split"; title: string };

export type NoteFact = {
  title: string;
  text: string;
  /** Pictures drawn under the text (a life cycle, a labelled drawing). */
  blocks?: NoteBlock[];
  example?: { from: string; question: string; steps: string[] };
  /** In the card view, the example (and the past-questions button) gets a card of its own. */
  exampleCard?: boolean;
  refs: NoteRef[];
};

export type NoteContent = {
  schema: 1;
  readMinutes: number;
  syllabus: string;
  papers: number[];
  kinds: Array<{ name: string; desc: string; count: number; years: number }>;
  start: {
    paras: string[];
    picture?: NoteBlock;
    words: Array<{ term: string; meaning: string; unit?: string }>;
    after?: { title?: string; blocks: NoteBlock[] };
  };
  facts: NoteFact[];
  worked: { title: string; intro: string; blocks: NoteBlock[] };
  /** examples: made-up sentences, drawn as a list under the text. asked: where JAMB set the trap, shown last. */
  slips: Array<{ title: string; text: string; examples?: string[]; asked?: string }>;
  check: Array<NoteRef & { label: string }>;
};

export type StudyNote = {
  slug: string;
  title: string;
  subject: string;
  topic: string;
  subTopic: string;
  version: number;
  askedYears: number[];
  papersRead: number;
  content: NoteContent;
};
