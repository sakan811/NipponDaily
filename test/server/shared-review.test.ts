import { describe, expect, it } from "vitest";
import { addDays } from "~~/shared/jst";
import {
  PROGRESS_RECENT_DAYS,
  REVIEW_MAX_INTERVAL_DAYS,
  REVIEW_NEW_PER_DAY,
  REVIEW_PACE_LEAST_ANSWERS,
  REVIEW_RECALL_PACE,
} from "~~/shared/limits";
import {
  fadingFirst,
  newPerDay,
  recallOf,
  recallPace,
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

describe("days that fit the reader's memory", () => {
  const { least, most } = REVIEW_RECALL_PACE;

  it("stretches the days of a good memory and cuts those of a poor one", () => {
    expect(recallPace({ answers: 100, knew: 90 })).toBe(1);
    expect(recallPace({ answers: 100, knew: 92 })).toBeGreaterThan(1);
    expect(recallPace({ answers: 100, knew: 88 })).toBeLessThan(1);
    expect(recallPace({ answers: 200, knew: 200 })).toBe(most);
    expect(recallPace({ answers: 200, knew: 0 })).toBe(least);
  });

  it("is moved less by a few answers than by many", () => {
    const some = recallPace({ answers: 34, knew: 32 });
    expect(some).toBeGreaterThan(1);
    expect(some).toBeLessThan(recallPace({ answers: 170, knew: 160 }));
    expect(some).toBeLessThan(most);
  });

  it("says nothing by a few answers", () => {
    const few = REVIEW_PACE_LEAST_ANSWERS - 1;
    expect(recallPace({ answers: few, knew: 0 })).toBe(1);
    expect(recallPace({ answers: 0, knew: 0 })).toBe(1);
  });

  it("counts only answers given on their day, or a little after", () => {
    const asked = (on: string, knew = false) => ({
      knew,
      on,
      dueOn: TODAY,
      intervalDays: 20,
    });
    expect(
      recallOf([
        asked(TODAY, true),
        asked(addDays(TODAY, 5)),
        // From a revision, and after a long break.
        asked(addDays(TODAY, -1)),
        asked(addDays(TODAY, 6)),
      ]),
    ).toEqual({ answers: 2, knew: 1 });
  });

  it("moves the days away, but not the first one nor a miss", () => {
    const paced = (card: ReviewCard | undefined, pace: number) =>
      schedule(card, "good", card?.dueOn ?? TODAY, false, pace).intervalDays;
    const settled = after("good", "good");
    expect(paced(undefined, most)).toBe(1);
    expect(paced(settled, most)).toBeGreaterThan(paced(settled, 1));
    expect(paced(settled, least)).toBeLessThan(paced(settled, 1));
    // However poor the memory, a card known goes further each time.
    let card = after("again", "again", "again", "again", "again", "again");
    for (let i = 0; i < 8; i++) {
      const next = schedule(card, "good", card.dueOn, false, least);
      expect(next.intervalDays).toBeGreaterThan(card.intervalDays);
      card = next;
    }
    expect(schedule(settled, "again", TODAY, false, most).intervalDays).toBe(0);
  });
});

describe("the order of a day with too many cards", () => {
  it("puts what fades most by tomorrow first, and what is long gone last", () => {
    const card = (id: string, intervalDays: number, late: number) => ({
      id,
      intervalDays,
      dueOn: addDays(TODAY, -late),
    });
    const cards = [
      card("long gone", 1, 60),
      card("settled", 60, 3),
      card("young", 6, 1),
      card("missed today", 0, 0),
    ];
    expect(fadingFirst(cards, TODAY).map((c) => c.id)).toEqual([
      "missed today",
      "young",
      "settled",
      "long gone",
    ]);
    expect(cards[0]!.id).toBe("long gone");
  });
});
