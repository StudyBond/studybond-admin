import type { AdminVideo, WatchStretch } from "@/lib/api/admin-videos";

/** Below this many early stops, "most stop here" would be one or two people. */
export const ENOUGH_STOPS = 5;
/** Below this many students, a video's percentages say little. */
export const ENOUGH_STUDENTS = 10;

export function percent(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

/** Students who left before the end, and the stretch where most of them did.
    where is null while too few have left; the earliest wins a tie. */
export function earlyStops(stretches: WatchStretch[]): { total: number; where: number | null } {
  const total = stretches.reduce((sum, stretch) => sum + stretch.stopped, 0);
  if (total < ENOUGH_STOPS) return { total, where: null };
  return { total, where: stretches.reduce((most, stretch, i) => (stretch.stopped > stretches[most].stopped ? i : most), 0) };
}

type Counted = Pick<AdminVideo, "watch" | "card">;

export const finishRate = (v: Counted) => (v.watch.students ? v.watch.finished / v.watch.students : 0);
export const clickRate = (v: Counted) => (v.card.shownStudents ? v.card.clickedStudents / v.card.shownStudents : 0);

/** All the videos together. Rates count a student once for each video. */
export function overall(videos: Counted[]) {
  const sum = (read: (v: Counted) => number) => videos.reduce((total, v) => total + read(v), 0);
  const students = sum((v) => v.watch.students);
  const finished = sum((v) => v.watch.finished);
  const shown = sum((v) => v.card.shownStudents);
  const clicked = sum((v) => v.card.clickedStudents);
  return {
    students,
    finished,
    plays: sum((v) => v.watch.plays),
    shown,
    finish: students ? finished / students : 0,
    click: shown ? clicked / shown : 0,
  };
}

/** The videos that keep the most and the fewest people, once two have enough viewers. */
export function bestAndWorst<T extends Counted>(videos: T[]): { best: T; worst: T } | null {
  const judged = videos.filter((v) => v.watch.students >= ENOUGH_STUDENTS).sort((a, b) => finishRate(b) - finishRate(a));
  if (judged.length < 2 || finishRate(judged[0]) === finishRate(judged[judged.length - 1])) return null;
  return { best: judged[0], worst: judged[judged.length - 1] };
}

/** One sentence on what a video's numbers mean next to the others. */
export function whatItTells(video: Counted, all: { click: number; finish: number }): string {
  const { students } = video.watch;
  if (!students) return "No one has watched it in StudyBond yet.";
  if (students < ENOUGH_STUDENTS) return `Too early to judge: ${students} ${students === 1 ? "student" : "students"} so far.`;
  const stays = finishRate(video) >= all.finish;
  if (video.card.shownStudents < ENOUGH_STUDENTS) {
    return stays ? "More stay to the end than usual." : "Fewer stay to the end than usual. The moment below shows where they leave.";
  }
  const clicked = clickRate(video) >= all.click;
  if (clicked) return stays ? "Doing well: people click, and they stay to the end." : "Many click, then many leave. The moment below shows where.";
  return stays
    ? "People who start it stay, but fewer click than usual. A clearer title could help."
    : "Fewer click than usual, and fewer stay. Look at the title first, then the moment below.";
}
