import { describe, expect, it } from "vitest";
import { REVIEW_MAX_INTERVAL_DAYS } from "~~/shared/limits";
import {
  REVIEW_GRADE_IDS,
  schedule,
  type ReviewCard,
  type ReviewGrade,
} from "~~/shared/review";

const TODAY = "2026-12-30";
const after = (...grades: ReviewGrade[]) =>
  grades.reduce<ReviewCard | undefined>(
    (card, grade) => schedule(card, grade, TODAY),
    undefined,
  )!;

describe("the review schedule", () => {
  it("brings a new word back tomorrow, then after six days, then by its ease", () => {
    expect(after("good")).toMatchObject({
      intervalDays: 1,
      dueOn: "2026-12-31",
    });
    expect(after("good", "good").intervalDays).toBe(6);
    expect(after("good", "good", "good").intervalDays).toBe(15);
  });

  it("crosses the end of a year", () => {
    expect(after("good", "good").dueOn).toBe("2027-01-05");
  });

  it("asks a forgotten word again the same day and starts its days over", () => {
    const card = after("good", "good", "again");
    expect(card).toMatchObject({ dueOn: TODAY, reps: 0, lapses: 1 });
    expect(schedule(card, "good", TODAY).intervalDays).toBe(1);
  });

  it("does not count a miss on a word never known as forgetting it", () => {
    expect(after("again", "again").lapses).toBe(0);
  });

  it("puts a word off further the better it was known", () => {
    for (const card of [after("good", "good"), after("hard", "hard", "hard")]) {
      const days = REVIEW_GRADE_IDS.map(
        (g) => schedule(card, g, TODAY).intervalDays,
      );
      expect(days).toEqual([...new Set(days)].sort((a, b) => a - b));
      expect(days[1]).toBeGreaterThan(card.intervalDays);
    }
  });

  it("keeps the ease and the interval within bounds", () => {
    const hard = after(...Array<ReviewGrade>(40).fill("again"));
    expect(hard.ease).toBe(1.3);
    const easy = after(...Array<ReviewGrade>(40).fill("easy"));
    expect(easy.intervalDays).toBe(REVIEW_MAX_INTERVAL_DAYS);
  });
});
