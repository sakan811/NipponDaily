/**
 * The streak, the points, the rank and the stamps: what makes the owner's
 * study a game. All of it is worked out from the answers already saved, so
 * nothing of it is stored. Pure and data-free, so the server, the pages and
 * the tests share it.
 */
import { addDays, daysBetween } from "./jst.ts";
import {
  ANSWER_POINTS,
  RANK_POINTS,
  STREAK_HISTORY_DAYS,
  STREAK_REST_DAYS,
} from "./limits.ts";

interface Answers {
  answers: number;
  knew: number;
}
type Day = Answers & { date: string };

/** Where the owner's streak stands. */
export interface Streak {
  /** Days studied in a row, today included once it has an answer. */
  days: number;
  longest: number;
  today: Answers;
  points: number;
  /** The last days up to today; `rest` is a missed day the streak forgave. */
  week: { date: string; answers: number; rest: boolean }[];
}

export const pointsOf = ({ answers, knew }: Answers): number =>
  knew * ANSWER_POINTS.knew + (answers - knew) * ANSWER_POINTS.missed;

/** The streak on `today` from the days with answers, the lists of every deck
 *  together. A missed day is forgiven once in `STREAK_REST_DAYS`; it does not
 *  add to the count. Today never counts as missed. */
export function streakOf(
  lists: readonly (readonly Day[])[],
  today: string,
): Streak {
  const studied = new Map<string, Answers>();
  for (const { date, answers, knew } of lists.flat()) {
    if (!answers || date > today) continue;
    const day = studied.get(date) ?? { answers: 0, knew: 0 };
    studied.set(date, {
      answers: day.answers + answers,
      knew: day.knew + knew,
    });
  }
  const first = [...studied.keys()].sort()[0] ?? today;
  const rests = new Set<string>();
  let days = 0;
  let longest = 0;
  let rested: string | undefined;
  const span = Math.min(daysBetween(first, today), STREAK_HISTORY_DAYS);
  for (let back = span; back >= 0; back--) {
    const date = addDays(today, -back);
    if (studied.has(date)) longest = Math.max(longest, ++days);
    else if (date !== today && days) {
      if (rested && daysBetween(rested, date) < STREAK_REST_DAYS) {
        days = 0;
        rested = undefined;
        rests.clear();
      } else {
        rested = date;
        rests.add(date);
      }
    }
  }
  return {
    days,
    longest,
    today: studied.get(today) ?? { answers: 0, knew: 0 },
    points: [...studied.values()].reduce((n, day) => n + pointsOf(day), 0),
    week: Array.from({ length: STREAK_REST_DAYS }, (_, i) => {
      const date = addDays(today, i - STREAK_REST_DAYS + 1);
      return {
        date,
        answers: studied.get(date)?.answers ?? 0,
        rest: rests.has(date),
      };
    }),
  };
}

/** The streak once one more answer was given today. */
export function withAnswer(streak: Streak, knew: boolean): Streak {
  const answer = { answers: 1, knew: Number(knew) };
  const days = streak.days + (streak.today.answers ? 0 : 1);
  return {
    days,
    longest: Math.max(streak.longest, days),
    today: {
      answers: streak.today.answers + 1,
      knew: streak.today.knew + answer.knew,
    },
    points: streak.points + pointsOf(answer),
    week: streak.week.map((day, i) =>
      i === streak.week.length - 1 ? { ...day, answers: day.answers + 1 } : day,
    ),
  };
}

/** The points a rank begins at. */
const rankFrom = (rank: number) => (RANK_POINTS * rank * (rank - 1)) / 2;

/** The rank some points reach, how far into it they are, and its length. */
export function rankOf(points: number) {
  let rank = 1;
  while (points >= rankFrom(rank + 1)) rank++;
  return {
    rank,
    into: points - rankFrom(rank),
    of: rankFrom(rank + 1) - rankFrom(rank),
  };
}

/** What earns a stamp, and at how many. */
export const STAMPS = [
  { id: "streak", unit: "days in a row", at: [3, 7, 30, 100, 365] },
  { id: "answers", unit: "answers", at: [100, 500, 2000, 10000] },
  { id: "word", unit: "words well known", at: [10, 50, 200, 1000] },
  { id: "kanji", unit: "kanji well known", at: [10, 50, 200, 500] },
  { id: "kana", unit: "kana well known", at: [10, 46, 92] },
] as const;
export type StampId = (typeof STAMPS)[number]["id"];

/** Each kind of stamp: those earned, and the next with how far it is. */
export const stampsOf = (counts: Record<StampId, number>) =>
  STAMPS.map(({ id, unit, at }) => ({
    id,
    unit,
    count: counts[id],
    earned: at.filter((n) => counts[id] >= n) as number[],
    next: at.find((n) => counts[id] < n) as number | undefined,
  }));
