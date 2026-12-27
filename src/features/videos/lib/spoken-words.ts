export type Sentence = { at: number; end: number; text: string };

/** The video's words sentence by sentence. Stored lines run for several
    seconds, so a line's time is shared out by how long each sentence is. */
export function sentences(transcript: { at: number; text: string }[], length: number | null): Sentence[] {
  return transcript.flatMap((line, i) => {
    const end = Math.max(line.at, transcript[i + 1]?.at ?? length ?? line.at + 5);
    const parts = line.text.match(/[^.!?]+[.!?]+["”’']*|[^.!?]+$/g) ?? [line.text];
    const letters = parts.reduce((sum, part) => sum + part.length, 0) || 1;
    let at = line.at;
    return parts.map((part) => {
      const from = at;
      at += ((end - line.at) * part.length) / letters;
      return { at: from, end: at, text: part.trim() };
    });
  });
}

/** What is said between two seconds, or null when nothing is. */
export function saidBetween(words: Sentence[], from: number, to: number): string | null {
  const said = words.filter((w) => w.at < to - 0.5 && w.end > from + 0.5).map((w) => w.text);
  return said.length ? said.join(" ") : null;
}

export function firstWords(words: Sentence[], start: number): string | null {
  return words.find((w) => w.end > start + 0.5)?.text ?? null;
}

export function lastWords(words: Sentence[], end: number): string | null {
  return words.findLast((w) => w.at < end - 0.5)?.text ?? null;
}
