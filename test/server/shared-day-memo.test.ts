import { describe, expect, it, vi } from "vitest";
import { memoByDay, memoByDayAndKey } from "~~/shared/day-memo";
import { KEYED_MEMO_MAX_KEYS } from "~~/shared/limits";
import { kanjiIndex } from "~~/shared/kanji";
import { partsIndex } from "~~/shared/parts";
import { patternsFor } from "~~/shared/patterns";
import { sitemapPaths } from "~~/shared/sitemap";
import { WORD_ENTRIES } from "~~/shared/words";

const dates = WORD_ENTRIES.map((e) => e.date);
const EARLY = dates[0]!;
const MID = dates[Math.floor(dates.length / 2)]!;
const LATE = dates[dates.length - 1]!;
const dayBefore = (date: string) =>
  new Date(Date.parse(`${date}T00:00:00Z`) - 864e5).toISOString().slice(0, 10);

describe("memoByDay", () => {
  it("answers a new day with a new result and reuses the same day's result", () => {
    const compute = vi.fn((today: string) => ({ today }));
    const memo = memoByDay(compute, () => "2030-01-01");

    const a = memo("2030-01-02");
    expect(a).toEqual({ today: "2030-01-02" });
    expect(memo("2030-01-03")).toEqual({ today: "2030-01-03" });
    expect(memo("2030-01-03")).toBe(memo("2030-01-03"));
    expect(compute).toHaveBeenCalledTimes(2);
  });

  it("keeps one slot: returning to an earlier day recomputes", () => {
    const compute = vi.fn((today: string) => ({ today }));
    const memo = memoByDay(compute, () => "2030-01-01");

    const first = memo("2030-01-02");
    expect(memo("2030-01-02")).toBe(first);
    memo("2030-01-03");
    expect(memo("2030-01-02")).not.toBe(first);
    expect(compute).toHaveBeenCalledTimes(3);
  });

  it("uses the current day when no day is given", () => {
    const memo = memoByDay(
      (today: string) => today,
      () => "2031-06-15",
    );
    expect(memo()).toBe("2031-06-15");
  });

  it("freezes results so a caller cannot corrupt the memo", () => {
    const memo = memoByDay(
      (today: string) => ({ rows: [{ n: 1 }], today }),
      () => "2030-01-01",
    );
    const value = memo("2030-01-02");
    expect(Object.isFrozen(value)).toBe(true);
    expect(Object.isFrozen(value.rows[0])).toBe(true);
    expect(() => {
      (value.rows[0] as { n: number }).n = 2;
    }).toThrow();
    expect(memo("2030-01-02").rows[0]!.n).toBe(1);
  });
});

describe.each([
  ["partsIndex", partsIndex],
  ["kanjiIndex", kanjiIndex],
  ["patternsFor", patternsFor],
  ["sitemapPaths", sitemapPaths],
] as const)("%s", (_name, memo) => {
  const fn = memo as unknown as {
    (today?: string): unknown;
    uncached: (today: string) => unknown;
  };

  it("equals the unmemoized computation on several days", () => {
    for (const day of [EARLY, MID, LATE]) {
      expect(fn(day)).toEqual(fn.uncached(day));
    }
  });

  it("gives different results for different days", () => {
    expect(fn(MID)).not.toEqual(fn(LATE));
  });

  it("returns the same object for the same day", () => {
    expect(fn(LATE)).toBe(fn(LATE));
  });

  it("never serves a later day's answer for an earlier day", () => {
    fn(LATE);
    expect(fn(EARLY)).toEqual(fn.uncached(EARLY));
    expect(fn(dayBefore(EARLY))).toEqual(fn.uncached(dayBefore(EARLY)));
  });
});

describe("day gating through the memo", () => {
  it("does not list a part whose first open word is a later day", () => {
    // The newest word that shows a part no earlier word shows.
    const found = WORD_ENTRIES.filter((e) => e.morphemes.length > 0)
      .map((e) => ({
        date: e.date,
        only: e.morphemes
          .map((m) => m.text)
          .filter((text) =>
            WORD_ENTRIES.every(
              (o) =>
                o.date >= e.date || !o.morphemes.some((m) => m.text === text),
            ),
          ),
      }))
      .filter((c) => c.only.length > 0)
      .at(-1)!;
    expect(found).toBeDefined();

    partsIndex(found.date);
    const before = partsIndex(dayBefore(found.date));
    for (const text of found.only) {
      expect(before.some((p) => p.text === text)).toBe(false);
    }
  });

  it("answers before the first word with nothing", () => {
    patternsFor(LATE);
    expect(partsIndex(dayBefore(EARLY))).toEqual([]);
    expect(kanjiIndex(dayBefore(EARLY))).toEqual([]);
    expect(patternsFor(dayBefore(EARLY)).total).toBe(0);
  });
});

describe("memoByDayAndKey", () => {
  const D1 = "2030-01-02";
  const D2 = "2030-01-03";

  it("answers a repeated key for the same day from the memo", () => {
    const compute = vi.fn((key: string, today: string) => ({ key, today }));
    const memo = memoByDayAndKey(compute, () => D1);

    expect(memo("a", D1)).toEqual({ key: "a", today: D1 });
    expect(memo("a", D1)).toBe(memo("a", D1));
    expect(memo("b", D1)).toEqual({ key: "b", today: D1 });
    expect(compute).toHaveBeenCalledTimes(2);
  });

  it("clears every key when the day changes", () => {
    const compute = vi.fn((key: string, today: string) => ({ key, today }));
    const memo = memoByDayAndKey(compute, () => D1);

    const first = memo("a", D1);
    memo("b", D1);
    expect(memo("a", D2)).toEqual({ key: "a", today: D2 });
    expect(memo("a", D1)).not.toBe(first);
    expect(memo("a", D1)).toEqual(first);
    expect(compute).toHaveBeenCalledTimes(4);
  });

  it("uses the current day when no day is given", () => {
    const memo = memoByDayAndKey(
      (key: string, today: string) => `${key}@${today}`,
      () => D2,
    );
    expect(memo("x")).toBe("x@" + D2);
  });

  it("drops the oldest key once the cap is reached", () => {
    const compute = vi.fn((key: string) => ({ key }));
    const memo = memoByDayAndKey(compute, () => D1);

    for (let i = 0; i < KEYED_MEMO_MAX_KEYS; i++) memo(`k${i}`, D1);
    expect(compute).toHaveBeenCalledTimes(KEYED_MEMO_MAX_KEYS);

    memo("newest", D1); // evicts k0, the oldest inserted
    expect(compute).toHaveBeenCalledTimes(KEYED_MEMO_MAX_KEYS + 1);
    memo("k1", D1); // still kept
    expect(compute).toHaveBeenCalledTimes(KEYED_MEMO_MAX_KEYS + 1);
    memo("k0", D1); // was evicted, so it is computed again
    expect(compute).toHaveBeenCalledTimes(KEYED_MEMO_MAX_KEYS + 2);
  });

  it("freezes results so a caller cannot corrupt the memo", () => {
    const memo = memoByDayAndKey(
      (key: string, today: string) => ({ rows: [{ n: 1 }], key, today }),
      () => D1,
    );
    const value = memo("a", D1);
    expect(Object.isFrozen(value)).toBe(true);
    expect(Object.isFrozen(value.rows[0])).toBe(true);
    expect(() => {
      (value.rows[0] as { n: number }).n = 2;
    }).toThrow();
    expect(memo("a", D1).rows[0]!.n).toBe(1);
  });

  it("undefined is not kept: compute is called again for the same key", () => {
    const compute = vi.fn((_key: string, _today: string) => undefined);
    const memo = memoByDayAndKey(compute, () => D1);

    expect(memo("none", D1)).toBeUndefined();
    expect(memo("none", D1)).toBeUndefined();
    expect(compute).toHaveBeenCalledTimes(2);
  });

  it("equals the uncached computation", () => {
    const compute = (key: string, today: string) => ({
      key,
      n: key.length + today.length,
    });
    const memo = memoByDayAndKey(compute, () => D1);
    expect(memo("abc", D1)).toEqual(memo.uncached("abc", D1));
  });
});
