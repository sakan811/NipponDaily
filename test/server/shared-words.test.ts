import { describe, it, expect } from "vitest";
import { JLPT_LEVELS } from "~~/shared/jlpt";
import {
  WORD_ENTRIES,
  lapEntryForDate,
  latestEntryOnOrBefore,
  levelEntryForDate,
  openWords,
  otherReadings,
  payloadFor,
} from "~~/shared/words";

const FIRST = WORD_ENTRIES[0]!;
const LAST = WORD_ENTRIES[WORD_ENTRIES.length - 1]!;
const addDays = (date: string, n: number) =>
  new Date(Date.parse(date) + n * 86_400_000).toISOString().slice(0, 10);

describe("lapEntryForDate", () => {
  it("is the newest open word on lap 1 up to the last written day", () => {
    expect(lapEntryForDate(FIRST.date)).toEqual({ entry: FIRST, lap: 1 });
    expect(lapEntryForDate("2026-03-08")).toEqual({
      entry: latestEntryOnOrBefore("2026-03-08"),
      lap: 1,
    });
    expect(lapEntryForDate(LAST.date)).toEqual({ entry: LAST, lap: 1 });
  });

  it("has nothing before the first word", () => {
    expect(lapEntryForDate(addDays(FIRST.date, -1))).toBeUndefined();
  });

  it("starts again from the first word the day after the last", () => {
    expect(lapEntryForDate(addDays(LAST.date, 1))).toEqual({
      entry: FIRST,
      lap: 2,
    });
    expect(lapEntryForDate(addDays(LAST.date, 2))).toEqual({
      entry: WORD_ENTRIES[1],
      lap: 2,
    });
  });

  it("ends lap 2 on the last word and begins lap 3", () => {
    const n = WORD_ENTRIES.length;
    expect(lapEntryForDate(addDays(LAST.date, n))).toEqual({
      entry: LAST,
      lap: 2,
    });
    expect(lapEntryForDate(addDays(LAST.date, n + 1))).toEqual({
      entry: FIRST,
      lap: 3,
    });
  });

  it("only ever shows a word whose own day has already passed", () => {
    for (const offset of [1, 100, 669, 670, 2000]) {
      const date = addDays(LAST.date, offset);
      expect(lapEntryForDate(date)!.entry.date <= date).toBe(true);
    }
  });
});

describe("payloadFor", () => {
  it("carries the entry", () => {
    expect(payloadFor(FIRST)).toEqual({ entry: FIRST });
  });
});

describe("levelEntryForDate", () => {
  it("draws from the level's open words and depends only on the date", () => {
    const day = "2015-06-01";
    for (const level of JLPT_LEVELS) {
      const entry = levelEntryForDate(level, day)!;
      expect(entry.level).toBe(level);
      expect(entry.date <= day).toBe(true);
      expect(levelEntryForDate(level, day)).toBe(entry);
    }
  });

  it("steps through the level's words from one day to the next", () => {
    const a = levelEntryForDate("N3", "2015-06-01")!;
    const b = levelEntryForDate("N3", "2015-06-02")!;
    expect(b.term).not.toBe(a.term);
  });

  it("has no word before the first day", () => {
    expect(levelEntryForDate("N5", "2000-01-01")).toBeUndefined();
  });
});

describe("the other readings of a spelling", () => {
  it("are those of open words alone", () => {
    const today = WORD_ENTRIES.at(-1)!.date;
    const open = openWords(today);
    const twin = open.find((w) => otherReadings(w, today).alsoRead)!;
    for (const kana of otherReadings(twin, today).alsoRead!) {
      expect(kana).not.toBe(twin.kana);
      expect(open.some((w) => w.term === twin.term && w.kana === kana)).toBe(
        true,
      );
    }
    expect(otherReadings(twin, twin.date).alsoRead ?? []).toEqual(
      open
        .filter(
          (w) =>
            w.term === twin.term && w.kana !== twin.kana && w.date <= twin.date,
        )
        .map((w) => w.kana),
    );
  });
});
