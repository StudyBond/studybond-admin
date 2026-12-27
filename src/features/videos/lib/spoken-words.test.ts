import { describe, expect, it } from "vitest";
import { firstWords, lastWords, saidBetween, sentences } from "./spoken-words";

const words = sentences([{ at: 0, text: "One. Two!" }, { at: 10, text: "“Why?” Because it is" }], 20);

describe("sentences", () => {
  it("shares a line's time out between its sentences", () => {
    expect(words.map((w) => w.text)).toEqual(["One.", "Two!", "“Why?”", "Because it is"]);
    expect(words[0].at).toBe(0);
    expect(words[1].end).toBeCloseTo(10);
    expect(words[3].end).toBeCloseTo(20);
  });

  it("copes with no words and an unknown length", () => {
    expect(sentences([], null)).toEqual([]);
    expect(sentences([{ at: 3, text: "Hi" }], null)).toEqual([{ at: 3, end: 8, text: "Hi" }]);
  });
});

describe("the words around a cut", () => {
  it("finds what is said there", () => {
    expect(saidBetween(words, 10, 20)).toBe("“Why?” Because it is");
    expect(saidBetween(words, 30, 40)).toBeNull();
    expect(firstWords(words, 10)).toBe("“Why?”");
    expect(lastWords(words, 10)).toBe("Two!");
  });
});
