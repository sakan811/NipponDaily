import { describe, expect, it } from "vitest";
import { addDays } from "~~/shared/jst";
import {
  PROGRESS_RECENT_DAYS,
  REVIEW_MAX_INTERVAL_DAYS,
  REVIEW_NEW_PER_DAY,
} from "~~/shared/limits";
import {
  newPerDay,
  schedule,
  type ReviewCard,
  type ReviewGrade,
} from "~~/shared/review";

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

  it("starts a new word known before it was shown on longer days", () => {
    const card = schedule(undefined, "good", TODAY, true);
    expect(card).toMatchObject({ dueOn: "2027-01-05", intervalDays: 6 });
    expect(schedule(card, "good", card.dueOn).intervalDays).toBe(15);
    // Saying so earns nothing on a miss, nor on a card already begun.
    expect(schedule(undefined, "again", TODAY, true)).toEqual(after("again"));
    expect(schedule(after("again"), "good", TODAY, true).intervalDays).toBe(1);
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

  it("lets the ease recover as a card is known again", () => {
    const missed = after("good", "again");
    const known = schedule(missed, "good", missed.dueOn);
    expect(known.ease).toBeGreaterThan(missed.ease);
    expect(after("good", "good").ease).toBe(2.5);
  });

  it("puts a card known in spite of coming late off further", () => {
    const card = after("good", "good");
    const late = addDays(card.dueOn, 10);
    expect(schedule(card, "good", late).intervalDays).toBeGreaterThan(
      schedule(card, "good", card.dueOn).intervalDays,
    );
  });

  it("keeps the ease and the interval within bounds", () => {
    const missed = after(...Array<ReviewGrade>(40).fill("again"));
    expect(missed.ease).toBe(1.3);
    const known = after(...Array<ReviewGrade>(40).fill("good"));
    expect(known.intervalDays).toBe(REVIEW_MAX_INTERVAL_DAYS);
  });
});

describe("the pace of new cards", () => {
  const pace = (answers: number, knew: number, ago = 0) =>
    newPerDay("word", [{ date: addDays(TODAY, -ago), answers, knew }], TODAY);
  const full = REVIEW_NEW_PER_DAY.word;

  it("slows down while many answers are misses, and never stops", () => {
    expect(pace(100, 95)).toBe(full);
    const half = pace(100, 75);
    const least = pace(100, 10);
    expect(half).toBeLessThan(full);
    expect(least).toBeLessThan(half);
    expect(least).toBeGreaterThan(0);
  });

  it("goes by enough answers, and by the last days alone", () => {
    expect(newPerDay("word", [], TODAY)).toBe(full);
    expect(pace(3, 0)).toBe(full);
    expect(pace(100, 0, PROGRESS_RECENT_DAYS)).toBe(full);
  });
});
