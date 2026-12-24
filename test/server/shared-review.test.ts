import { describe, expect, it } from "vitest";
import { REVIEW_MAX_INTERVAL_DAYS } from "~~/shared/limits";
import { schedule, type ReviewCard, type ReviewGrade } from "~~/shared/review";

const TODAY = "2026-12-30";
const after = (...grades: ReviewGrade[]) =>
  grades.reduce<ReviewCard | undefined>(
    // Each answer is given on the day the card comes back.
    (card, grade) => schedule(card, grade, card?.dueOn ?? TODAY),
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
    expect(after("good", "good").dueOn).toBe("2027-01-06");
  });

  it("asks a forgotten word again the same day and starts its days over", () => {
    const card = after("good", "good", "again");
    expect(card).toMatchObject({ dueOn: "2027-01-06", reps: 0, lapses: 1 });
    expect(schedule(card, "good", card.dueOn).intervalDays).toBe(1);
  });

  it("does not put a card off further when it is known before its day", () => {
    const card = after("good", "good");
    expect(schedule(card, "good", TODAY)).toEqual(card);
    expect(schedule(card, "good", card.dueOn).intervalDays).toBe(15);
    // A miss counts on any day.
    expect(schedule(card, "again", TODAY)).toMatchObject({
      dueOn: TODAY,
      reps: 0,
    });
  });

  it("does not count a miss on a word never known as forgetting it", () => {
    expect(after("again", "again").lapses).toBe(0);
  });

  it("puts a known word off further each time, however low its ease", () => {
    let card = after("again", "again", "again", "again", "again", "again");
    expect(card.ease).toBe(1.3);
    for (let i = 0; i < 8; i++) {
      const next = schedule(card, "good", card.dueOn);
      expect(next.intervalDays).toBeGreaterThan(card.intervalDays);
      card = next;
    }
  });

  it("keeps the ease and the interval within bounds", () => {
    const missed = after(...Array<ReviewGrade>(40).fill("again"));
    expect(missed.ease).toBe(1.3);
    const known = after(...Array<ReviewGrade>(40).fill("good"));
    expect(known.intervalDays).toBe(REVIEW_MAX_INTERVAL_DAYS);
  });
});
