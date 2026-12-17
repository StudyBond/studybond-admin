import type { NoteCard } from "@/features/notes/reader/note-cards";
import type { NoteBlock, NoteContent } from "@/features/notes/reader/note-types";

/**
 * Which words on a card can be edited, and how to change them.
 *
 * The editor shows the fields of the card in the preview, so an admin edits
 * what they are looking at. Drawings, facts and the questions a fact answers
 * are not here: the backend refuses changes to those.
 */

export type Path = Array<string | number>;

export type EditField = {
  path: Path;
  label: string;
  /** line: one line. text: a paragraph. lines: a list, one box each. */
  kind: "line" | "text" | "lines";
  max: number;
  /** An empty box takes the part out. */
  optional?: boolean;
  hint?: string;
};

export type FieldGroup = { title?: string; fields: EditField[] };

/** What is being edited: the note's title and its content. */
export type NoteDraft = { title: string; content: NoteContent };

const line = (path: Path, label: string, extra: Partial<EditField> = {}): EditField => ({ path, label, kind: "line", max: 200, ...extra });
const text = (path: Path, label: string, extra: Partial<EditField> = {}): EditField => ({ path, label, kind: "text", max: 2000, ...extra });
const lines = (path: Path, label: string, extra: Partial<EditField> = {}): EditField => ({ path, label, kind: "lines", max: 200, ...extra });

const BLOCK_NAME: Record<NoteBlock["type"], string> = {
  text: "Paragraph",
  step: "Line of working",
  formula: "Formula",
  ladder: "Bars",
  loops: "String drawing",
  standingWave: "String drawing",
  figure: "Drawing",
  punnett: "Punnett square",
  flow: "Steps with arrows",
  molecule: "Molecule",
  examples: "List of examples",
  split: "New card",
};

function blockGroup(block: NoteBlock, at: Path): FieldGroup {
  const title = BLOCK_NAME[block.type] ?? "Part";
  const caption = line([...at, "caption"], "Caption", { optional: true });
  const alt = text([...at, "alt"], "The drawing in words", { hint: "Read out to students who can't see it" });
  const fields = ((): EditField[] => {
    switch (block.type) {
      case "text":
        return [text([...at, "text"], "Text")];
      case "step":
        return [
          line([...at, "label"], "Label", { max: 40 }),
          line([...at, "value"], "Working"),
          line([...at, "why"], "Why", { optional: true }),
        ];
      case "formula":
        return [line([...at, "latex"], "Formula (LaTeX)", { max: 300 })];
      case "ladder":
        return [line([...at, "label"], "Label", { max: 40 })];
      case "loops":
        return block.rows.map((row, i) => line([...at, "rows", i, "caption"], `Caption, ${row.side}`));
      case "figure":
        return [caption, alt];
      case "punnett":
        return [caption];
      case "flow":
        return [line([...at, "label"], "Label", { optional: true, max: 40 }), lines([...at, "steps"], "Steps"), caption];
      case "molecule":
        return [
          line([...at, "name"], "Name", { optional: block.name !== undefined ? false : true }),
          ...(block.why === undefined ? [] : [line([...at, "why"], "Why not from the other end")]),
          caption,
          alt,
        ];
      case "examples":
        return [line([...at, "label"], "Heading", { optional: true, max: 40 }), lines([...at, "items"], "Examples")];
      case "split":
        return [line([...at, "title"], "Card title")];
      default:
        return [];
    }
  })();
  return { title, fields };
}

const blockGroups = (blocks: NoteBlock[] | undefined, at: Path): FieldGroup[] =>
  (blocks ?? []).map((block, i) => blockGroup(block, [...at, i])).filter((group) => group.fields.length > 0);

/** The worked example's blocks on its nth card, with the split that names it. */
export function workedRange(blocks: NoteBlock[], part: number): { from: number; to: number } {
  const ranges: Array<{ from: number; to: number; drawn: number }> = [{ from: 0, to: 0, drawn: 0 }];
  blocks.forEach((block, i) => {
    if (block.type === "split") ranges.push({ from: i, to: i + 1, drawn: 0 });
    else {
      const last = ranges[ranges.length - 1];
      last.to = i + 1;
      last.drawn += 1;
    }
  });
  return ranges.filter((range) => range.drawn > 0)[part] ?? { from: 0, to: blocks.length };
}

/** The fields for one card, in the order the card shows them. */
export function fieldsFor(card: NoteCard, cards: NoteCard[], content: NoteContent): FieldGroup[] {
  switch (card.kind) {
    case "about":
      return [{ fields: [line(["title"], "Note title")] }];
    case "start":
      return [
        { fields: [lines(["content", "start", "paras"], "Paragraphs", { max: 2000 })] },
        ...(content.start.picture ? [blockGroup(content.start.picture, ["content", "start", "picture"])] : []),
      ];
    case "words":
      return [
        ...content.start.words.slice(card.from, card.to).map((word, i) => {
          const at: Path = ["content", "start", "words", card.from + i];
          return {
            title: `Word ${card.from + i + 1}`,
            fields: [
              line([...at, "term"], "Word"),
              text([...at, "meaning"], "Meaning"),
              ...(word.unit === undefined ? [] : [line([...at, "unit"], "Unit", { optional: true })]),
            ],
          };
        }),
        ...(card.after ? blockGroups(content.start.after?.blocks, ["content", "start", "after", "blocks"]) : []),
      ];
    case "after":
      return [
        { fields: [line(["content", "start", "after", "title"], "Card title")] },
        ...blockGroups(content.start.after?.blocks, ["content", "start", "after", "blocks"]),
      ];
    case "kinds":
      return content.kinds.map((_, i) => ({
        title: `Kind ${i + 1}`,
        fields: [line(["content", "kinds", i, "name"], "Name"), line(["content", "kinds", i, "desc"], "Description")],
      }));
    case "fact": {
      const fact = content.facts[card.index];
      const at: Path = ["content", "facts", card.index];
      const rule: FieldGroup[] = [
        { fields: [line([...at, "title"], "Short title", { hint: "Used when a student is offered this card again" }), text([...at, "text"], "The fact")] },
        ...blockGroups(fact.blocks, [...at, "blocks"]),
      ];
      const example: FieldGroup[] = fact.example
        ? [{
            title: "Example",
            fields: [
              line([...at, "example", "from"], "From which paper", { hint: "Years only, such as 1993 and 2018" }),
              text([...at, "example", "question"], "Question"),
              lines([...at, "example", "steps"], "Steps"),
            ],
          }]
        : [];
      if (card.part === "rule") return rule;
      return card.part === "example" ? example : [...rule, ...example];
    }
    case "worked": {
      const part = cards.filter((c) => c.kind === "worked").indexOf(card);
      const { from, to } = workedRange(content.worked.blocks, part);
      return [
        ...(card.first
          ? [{ fields: [line(["content", "worked", "title"], "Title"), text(["content", "worked", "intro"], "Intro")] }]
          : []),
        ...content.worked.blocks.slice(from, to)
          .map((block, i) => blockGroup(block, ["content", "worked", "blocks", from + i]))
          .filter((group) => group.fields.length > 0),
      ];
    }
    case "slip": {
      const at: Path = ["content", "slips", card.index];
      return [{
        fields: [
          line([...at, "title"], "The mistake, as a rule"),
          text([...at, "text"], "Why, and the right move"),
          lines([...at, "examples"], "Examples", { optional: true }),
          line([...at, "asked"], "Where JAMB set the trap", { optional: true }),
        ],
      }];
    }
    case "check":
      return [];
  }
}

/* ── Reading and changing a draft ─────────────────────────────── */

export function valueAt(draft: NoteDraft, path: Path): unknown {
  return path.reduce<unknown>((value, key) => (value as Record<string | number, unknown> | undefined)?.[key], draft);
}

/** A copy of the draft with one part changed. undefined takes the part out. */
export function withValue<T>(target: T, path: Path, value: unknown): T {
  if (path.length === 0) return value as T;
  const [key, ...rest] = path;
  if (Array.isArray(target)) {
    const next = [...target];
    next[key as number] = withValue(next[key as number], rest, value);
    return next as T;
  }
  const next = { ...(target as Record<string, unknown>) };
  const inner = withValue(next[key], rest, value);
  if (inner === undefined) delete next[key];
  else next[key] = inner;
  return next as T;
}

/** The draft without its drawings: the server has them and never takes them from here. */
export function withoutDrawings<T>(value: T): T {
  if (Array.isArray(value)) return value.map(withoutDrawings) as T;
  if (value && typeof value === "object") {
    const entries = Object.entries(value).filter(([key]) => !(key === "svg" && (value as { type?: string }).type === "figure"));
    return Object.fromEntries(entries.map(([key, inner]) => [key, withoutDrawings(inner)])) as T;
  }
  return value;
}

export function isSame(a: NoteDraft, b: NoteDraft): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}

/** Every past question the facts name, once each, for choosing a check question. */
export function checkChoices(content: NoteContent): Array<NoteContent["check"][number]> {
  const seen = new Map<string, NoteContent["check"][number]>();
  content.facts.forEach((fact) => fact.refs.forEach((ref) => {
    const key = `${ref.year}-${ref.q}`;
    if (!seen.has(key)) seen.set(key, { ...ref, label: ref.asks });
  }));
  return [...seen.values()].sort((a, b) => b.year - a.year || a.q - b.q);
}

/**
 * True when a fact's example already uses this past question, so it would
 * give the answer away. The example names only its years, so this is a hint.
 */
export function maybeUsedAsExample(content: NoteContent, ref: { year: number; q: number }): boolean {
  return content.facts.some(
    (fact) => fact.example?.from.includes(String(ref.year)) && fact.refs.some((r) => r.year === ref.year && r.q === ref.q),
  );
}
