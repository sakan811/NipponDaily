import { describe, expect, it } from "vitest";
import { addDays } from "~~/shared/jst";
import { ANSWER_POINTS, RANK_POINTS, STREAK_REST_DAYS } from "~~/shared/limits";
import {
  pointsOf,
  rankOf,
  stampsOf,
  streakOf,
  withAnswer,
} from "~~/shared/streak";

const TODAY = "2027-01-03";
/** Days with an answer, told by how many days ago each was. */
const studied = (...ago: number[]) =>
  ago.map((n) => ({ date: addDays(TODAY, -n), answers: 1, knew: 1 }));
const days = (...ago: number[]) => streakOf([studied(...ago)], TODAY).days;

describe("the streak", () => {
  it("counts the days in a row, over a new year and any deck", () => {
    expect(days()).toBe(0);
    expect(days(0)).toBe(1);
    expect(days(4, 3, 2, 1, 0)).toBe(5);
    const mixed = streakOf([studied(2, 0), studied(1, 0)], TODAY);
    expect(mixed).toMatchObject({ days: 3, today: { answers: 2, knew: 2 } });
  });

  it("does not take today for a missed day before it is over", () => {
    expect(days(2, 1)).toBe(2);
  });

  it("forgives one missed day in seven, and no more", () => {
    expect(days(3, 2, 0)).toBe(3);
    expect(days(4, 2, 0)).toBe(1);
    expect(days(3, 0)).toBe(1);
    // The next rest is ready a week after the last.
    const week = Array.from({ length: STREAK_REST_DAYS - 1 }, (_, i) => i + 2);
    expect(days(STREAK_REST_DAYS + 2, ...week, 0)).toBe(8);
  });

  it("shows a rest only while the streak it saved goes on", () => {
    const rests = (...ago: number[]) =>
      streakOf([studied(...ago)], TODAY).week.filter((d) => d.rest).length;
    expect(rests(3, 2, 0)).toBe(1);
    expect(rests(6, 4, 1, 0)).toBe(0);
  });

  it("remembers the longest, and leaves out days to come", () => {
    const streak = streakOf([studied(30, 29, 28, 27, 0, -1)], TODAY);
    expect(streak).toMatchObject({ days: 1, longest: 4 });
    expect(streak.week).toHaveLength(STREAK_REST_DAYS);
    expect(streak.week.at(-1)).toEqual({
      date: TODAY,
      answers: 1,
      rest: false,
    });
  });

  it("adds an answer as the server would count it", () => {
    for (const ago of [[], [1], [1, 0], [2]]) {
      const now = { date: TODAY, answers: 1, knew: 0 };
      expect(withAnswer(streakOf([studied(...ago)], TODAY), false)).toEqual(
        streakOf([studied(...ago), [now]], TODAY),
      );
    }
  });
});

describe("points, ranks and stamps", () => {
  it("earns something for a miss, and more for a right answer", () => {
    expect(pointsOf({ answers: 3, knew: 2 })).toBe(
      2 * ANSWER_POINTS.knew + ANSWER_POINTS.missed,
    );
    expect(ANSWER_POINTS.missed).toBeGreaterThan(0);
  });

  it("asks a little more for each rank", () => {
    expect(rankOf(0)).toEqual({ rank: 1, into: 0, of: RANK_POINTS });
    expect(rankOf(RANK_POINTS)).toEqual({
      rank: 2,
      into: 0,
      of: 2 * RANK_POINTS,
    });
    expect(rankOf(3 * RANK_POINTS - 1).rank).toBe(2);
    expect(rankOf(3 * RANK_POINTS).rank).toBe(3);
  });

  it("gives the stamps reached, and names the next", () => {
    const counts = { streak: 7, answers: 0, word: 9999, kanji: 0, kana: 0 };
    const [streak, answers, word] = stampsOf(counts);
    expect(streak).toMatchObject({ earned: [3, 7], next: 30 });
    expect(answers).toMatchObject({ earned: [], next: 100 });
    expect(word!.next).toBeUndefined();
  });
});
