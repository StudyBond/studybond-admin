import { describe, expect, it } from "vitest";
import { bestAndWorst, earlyStops, overall, percent, whatItTells } from "./watch-stats";

const stretch = (from: number, stopped: number) => ({ from, to: from + 15, reached: 10, stopped });
const video = (shown: number, clicked: number, students: number, finished: number) => ({
  card: { shownStudents: shown, shows: shown, clickedStudents: clicked, clicks: clicked },
  watch: { students, plays: students, finished },
});

describe("earlyStops", () => {
  it("names the stretch where most left, the earliest on a tie", () => {
    expect(earlyStops([stretch(0, 1), stretch(15, 3), stretch(30, 3)])).toEqual({ total: 7, where: 1 });
  });

  it("names nothing while too few have left", () => {
    expect(earlyStops([stretch(0, 4), stretch(15, 0)])).toEqual({ total: 4, where: null });
    expect(earlyStops([])).toEqual({ total: 0, where: null });
  });
});

describe("all the videos together", () => {
  it("adds up, and is 0 with nothing to count", () => {
    expect(overall([video(20, 10, 10, 5), video(20, 5, 10, 10)])).toMatchObject({ students: 20, finished: 15, finish: 0.75, click: 0.375 });
    expect(overall([])).toMatchObject({ finish: 0, click: 0 });
    expect(percent(0, 0)).toBe(0);
  });

  it("judges only videos with enough viewers, and never the same one twice", () => {
    const good = video(20, 10, 10, 9);
    const poor = video(20, 10, 10, 2);
    expect(bestAndWorst([poor, video(3, 1, 1, 0), good])).toEqual({ best: good, worst: poor });
    expect(bestAndWorst([good])).toBeNull();
    expect(bestAndWorst([good, good])).toBeNull();
  });
});

describe("whatItTells", () => {
  const usual = { click: 0.4, finish: 0.6 };
  it("reads clicks and finishing against the others", () => {
    expect(whatItTells(video(20, 10, 10, 9), usual)).toMatch(/Doing well/);
    expect(whatItTells(video(20, 10, 10, 2), usual)).toMatch(/Many click/);
    expect(whatItTells(video(50, 10, 10, 9), usual)).toMatch(/clearer title/);
    expect(whatItTells(video(50, 10, 10, 2), usual)).toMatch(/Fewer click/);
  });

  it("does not judge on a few people, or on clicks before they were counted", () => {
    expect(whatItTells(video(0, 0, 0, 0), usual)).toMatch(/No one/);
    expect(whatItTells(video(5, 1, 1, 0), usual)).toMatch(/1 student so far/);
    expect(whatItTells(video(2, 1, 12, 12), usual)).not.toMatch(/click/);
  });
});
