"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CustomSelect } from "@/components/ui/custom-select";
import { Field, FieldShell, TextArea } from "@/components/ui/field";
import {
  checkChoices,
  fieldsFor,
  maybeUsedAsExample,
  valueAt,
  withValue,
  type EditField,
  type NoteDraft,
  type Path,
} from "@/features/notes/lib/note-edit";
import { QUESTION_STATE } from "@/features/notes/lib/note-state";
import type { NoteCard } from "@/features/notes/reader/note-cards";
import type { NoteQuestion } from "@/lib/api/admin-notes";
import { Plus, X } from "lucide-react";

/**
 * The words on the card in the preview. What can't be changed here (the
 * drawings, how many facts there are, the questions a fact answers) is asked
 * for with a comment.
 */

type Props = {
  card: NoteCard;
  cards: NoteCard[];
  draft: NoteDraft;
  questions: NoteQuestion[];
  onChange: (draft: NoteDraft) => void;
};

function rowsFor(text: string): number {
  return Math.min(10, Math.max(1, Math.ceil(text.length / 64) + (text.match(/\n/g)?.length ?? 0)));
}

function LinesField({ field, value, onChange }: { field: EditField; value: string[]; onChange: (value: string[] | undefined) => void }) {
  const set = (next: string[]) => onChange(next.length === 0 && field.optional ? undefined : next);
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1.5 text-[length:var(--sb-text-xs)] font-medium text-[var(--sb-text-secondary)]">{field.label}</legend>
      {value.map((line, i) => (
        <div key={i} className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <TextArea
              aria-label={`${field.label}, ${i + 1}`}
              rows={rowsFor(line)}
              className="!min-h-0"
              maxLength={field.max}
              value={line}
              onChange={(event) => set(value.map((old, k) => (k === i ? event.target.value : old)))}
            />
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Take out ${field.label.toLowerCase()} ${i + 1}`}
            disabled={value.length === 1 && !field.optional}
            onClick={() => set(value.filter((_, k) => k !== i))}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      ))}
      <Button type="button" variant="ghost" size="sm" onClick={() => onChange([...value, ""])}>
        <Plus className="h-3.5 w-3.5" />
        Add a line
      </Button>
    </fieldset>
  );
}

function FieldBox({ field, draft, onChange }: { field: EditField; draft: NoteDraft; onChange: (draft: NoteDraft) => void }) {
  const value = valueAt(draft, field.path);
  const set = (next: unknown) => onChange(withValue(draft, field.path, next));
  if (field.kind === "lines") return <LinesField field={field} value={(value as string[] | undefined) ?? []} onChange={set} />;

  const text = (value as string | undefined) ?? "";
  const setText = (next: string) => set(next === "" && field.optional ? undefined : next);
  const near = text.length > field.max * 0.85;
  const hint = near ? `${text.length} of ${field.max} characters` : (field.hint ?? (field.optional ? "Optional" : undefined));
  return field.kind === "line" && text.length < 70 ? (
    <Field label={field.label} hint={hint} maxLength={field.max} value={text} onChange={(event) => setText(event.target.value)} />
  ) : (
    <TextArea
      label={field.label}
      hint={hint}
      rows={rowsFor(text)}
      className="!min-h-0"
      maxLength={field.max}
      value={text}
      onChange={(event) => setText(field.kind === "line" ? event.target.value.replace(/\n/g, " ") : event.target.value)}
    />
  );
}

/** The check: choose each question from the ones this note already names. */
function CheckEditor({ draft, questions, onChange }: Pick<Props, "draft" | "questions" | "onChange">) {
  const { check } = draft.content;
  const stateOf = (ref: { year: number; q: number }) => questions.find((q) => q.year === ref.year && q.q === ref.q);
  const choices = checkChoices(draft.content);
  const at = (i: number): Path => ["content", "check", i];

  return (
    <div className="space-y-4">
      <p className="text-[length:var(--sb-text-sm)] leading-relaxed text-[var(--sb-text-secondary)]">
        Pick questions students can practise now. Don&apos;t pick one the note already works out: the check should test, not repeat.
      </p>
      {check.map((item, i) => {
        const question = stateOf(item);
        const state = question ? QUESTION_STATE[question.state] : null;
        const taken = new Set(check.filter((_, k) => k !== i).map((other) => `${other.year}-${other.q}`));
        const key = `${item.year}-${item.q}`;
        const options = choices
          .filter((choice) => !taken.has(`${choice.year}-${choice.q}`))
          .map((choice) => {
            const ready = stateOf(choice)?.state === "READY";
            return {
              value: `${choice.year}-${choice.q}`,
              label: `${choice.year} Q${choice.q}: ${choice.asks}`,
              hint: ready ? (maybeUsedAsExample(draft.content, choice) ? "In an example" : "Published") : "Not published",
              ready,
            };
          })
          .sort((a, b) => Number(b.ready) - Number(a.ready));
        if (!options.some((option) => option.value === key)) {
          options.unshift({ value: key, label: `${item.year} Q${item.q}: ${item.asks}`, hint: state?.label ?? "", ready: false });
        }
        return (
          <div key={i} className="space-y-3 rounded-[var(--sb-radius)] border border-[var(--sb-border)] p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[length:var(--sb-text-sm)] font-medium text-[var(--sb-text)]">Check question {i + 1}</p>
              {state ? <Badge tone={state.tone}>{state.label}</Badge> : null}
            </div>
            <FieldShell label="Past question">
              <CustomSelect
                aria-label={`Past question for check question ${i + 1}`}
                value={key}
                options={options}
                onValueChange={(value) => {
                  const choice = choices.find((c) => `${c.year}-${c.q}` === value);
                  if (choice) onChange(withValue(draft, at(i), { ...choice, inApp: stateOf(choice)?.state === "READY" }));
                }}
              />
            </FieldShell>
            <Field
              label="What students see"
              maxLength={200}
              value={item.label}
              onChange={(event) => onChange(withValue(draft, [...at(i), "label"], event.target.value))}
            />
            {question ? (
              <p className="text-[length:var(--sb-text-xs)] leading-relaxed text-[var(--sb-text-tertiary)]">The question starts: {question.stem}</p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

export function CardEditor({ card, cards, draft, questions, onChange }: Props) {
  if (card.kind === "check") return <CheckEditor draft={draft} questions={questions} onChange={onChange} />;
  const groups = fieldsFor(card, cards, draft.content);
  return (
    <div className="space-y-5">
      {groups.map((group, i) => (
        <div key={i} className="space-y-3 border-b border-[var(--sb-border)] pb-5 last:border-b-0 last:pb-0">
          {group.title ? <h3 className="text-[length:var(--sb-text-sm)] font-semibold text-[var(--sb-text)]">{group.title}</h3> : null}
          {group.fields.map((field) => (
            <FieldBox key={field.path.join(".")} field={field} draft={draft} onChange={onChange} />
          ))}
        </div>
      ))}
      <p className="text-[length:var(--sb-text-xs)] leading-relaxed text-[var(--sb-text-tertiary)]">
        Put **two stars** around words to make them bold, and $dollar signs$ around maths. To change a drawing, or add or
        remove a fact, leave a comment.
      </p>
    </div>
  );
}
