import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

import { WORD_ENTRIES } from "~~/shared/words";

const FIRST = WORD_ENTRIES[0]!;
const LAST = WORD_ENTRIES[WORD_ENTRIES.length - 1]!;

/** `n` days after (or before) a YYYY-MM-DD date. */
const addDays = (date: string, n: number) =>
  new Date(Date.parse(date) + n * 86_400_000).toISOString().slice(0, 10);

const getHandler = async () =>
  (await import("~/server/api/daily-word.get")).default;

/** Runs the handler and returns whatever it throws (the mocked createError
 *  throws a plain object, not an Error). */
const thrownBy = (fn: () => unknown): unknown => {
  try {
    fn();
  } catch (e) {
    return e;
  }
  return undefined;
};

/** Freezes "now" so the JST day is known. 12:00 UTC is 21:00 JST. */
const at = (isoUtc: string) => vi.setSystemTime(new Date(isoUtc));

describe("GET /api/daily-word", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    (global as any).getQuery.mockReturnValue({});
  });
  afterEach(() => vi.useRealTimers());

  it("serves today's word", async () => {
    at("2010-02-12T12:00:00Z");
    const handler = await getHandler();
    const result = handler({} as any);

    expect(result.success).toBe(true);
    expect(result.data.entry.date).toBe("2010-02-12");
    expect(result.data.entry.term).toBe("時計");
    expect(result.data).not.toHaveProperty("lap");
    expect(result.data).not.toHaveProperty("next");
  });

  it("flips to the next day at midnight in Japan, not UTC", async () => {
    // 15:00 UTC on the 5th is already 00:00 on the 6th in Tokyo.
    at("2010-02-12T15:00:00Z");
    const handler = await getHandler();
    expect(handler({} as any).data.entry.date).toBe("2010-02-13");
  });

  it("serves a past word by ?date=", async () => {
    at("2010-02-27T12:00:00Z");
    (global as any).getQuery.mockReturnValue({ date: "2009-05-11" });
    const handler = await getHandler();
    const result = handler({} as any);

    expect(result.data.entry.term).toBe("今年");
    expect(result.data).not.toHaveProperty("lap");
  });

  it("serves the first word of the catalogue", async () => {
    at("2010-02-27T12:00:00Z");
    (global as any).getQuery.mockReturnValue({ date: FIRST.date });
    const handler = await getHandler();
    const result = handler({} as any);

    expect(result.data.entry.term).toBe(FIRST.term);
  });

  it("carries the origin evidence a page needs", async () => {
    at("2010-02-27T12:00:00Z");
    (global as any).getQuery.mockReturnValue({ date: "2010-02-20" });
    const handler = await getHandler();
    const { entry } = handler({} as any).data;

    expect(entry.term).toBe("ありがとう");
    // The generator gives no breakdown when the source offers no clean split.
    expect(Array.isArray(entry.morphemes)).toBe(true);
    expect(entry.pos.length).toBeGreaterThan(0);
    expect(entry.sources.length).toBeGreaterThan(0);
    expect(entry).not.toHaveProperty("story");
    expect(entry.wiktionaryDump).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it.each([
    ["a future date", "2010-03-04"],
    ["an impossible calendar date", "2026-02-30"],
    ["an out-of-range month", "2026-13-01"],
    ["not a date at all", "yesterday"],
  ])("returns 400 for %s", async (_label, date) => {
    at("2010-02-27T12:00:00Z");
    (global as any).getQuery.mockReturnValue({ date });
    const handler = await getHandler();
    expect(thrownBy(() => handler({} as any))).toMatchObject({
      statusCode: 400,
    });
  });

  it("never serves a future word, even when asked by exact date", async () => {
    at("2010-02-08T12:00:00Z");
    (global as any).getQuery.mockReturnValue({ date: "2010-02-09" });
    const handler = await getHandler();
    const err = thrownBy(() => handler({} as any));
    expect(err).toMatchObject({ statusCode: 400 });
    expect(JSON.stringify(err)).not.toContain("友達");
  });

  it("returns 404 for a past date the catalogue does not cover", async () => {
    at("2010-02-27T12:00:00Z");
    (global as any).getQuery.mockReturnValue({ date: "2005-05-10" });
    const handler = await getHandler();
    expect(thrownBy(() => handler({} as any))).toMatchObject({
      statusCode: 404,
    });
  });

  it("serves the last word on its own day", async () => {
    at(`${LAST.date}T12:00:00Z`);
    const handler = await getHandler();
    const { data } = handler({} as any);
    expect(data.entry.date).toBe(LAST.date);
  });

  it("starts again from the first word once the catalogue has run out", async () => {
    const handler = await getHandler();

    at(`${addDays(LAST.date, 1)}T12:00:00Z`);
    expect(handler({} as any).data).toMatchObject({
      entry: { date: FIRST.date },
      repeated: true,
    });
    at(`${LAST.date}T12:00:00Z`);
    expect(handler({} as any).data).not.toHaveProperty("repeated");

    // 70 days after the last word: the 70th word.
    at(`${addDays(LAST.date, 70)}T12:00:00Z`);
    expect(handler({} as any).data).toMatchObject({
      entry: { date: WORD_ENTRIES[69]!.date },
    });
  });

  it("answers an explicit date with that day's word", async () => {
    at(`${addDays(LAST.date, 70)}T12:00:00Z`);
    (global as any).getQuery.mockReturnValue({ date: "2009-09-18" });
    const handler = await getHandler();
    expect(handler({} as any).data.entry.date).toBe("2009-09-18");
  });

  it("returns 404 before the first word has opened", async () => {
    at("2005-04-28T12:00:00Z");
    const handler = await getHandler();
    expect(thrownBy(() => handler({} as any))).toMatchObject({
      statusCode: 404,
    });
  });

  describe("empty parameters", () => {
    it("treats ?date= as no date, so today's word", async () => {
      at("2010-02-12T12:00:00Z");
      (global as any).getQuery.mockReturnValue({ date: "" });
      const handler = await getHandler();
      expect(handler({} as any).data.entry.date).toBe("2010-02-12");
    });

    it("treats ?date=&level=N5 as today's N5 word", async () => {
      at("2010-02-12T12:00:00Z");
      (global as any).getQuery.mockReturnValue({ date: "", level: "N5" });
      const handler = await getHandler();
      expect(handler({} as any).data.entry.level).toBe("N5");
    });

    it("treats ?level= as no level", async () => {
      at("2010-02-12T12:00:00Z");
      (global as any).getQuery.mockReturnValue({ level: "" });
      const handler = await getHandler();
      expect(handler({} as any).data.entry.date).toBe("2010-02-12");
    });
  });

  describe("?level=", () => {
    it("serves today's word from that level, the same for every call", async () => {
      at("2010-02-12T12:00:00Z");
      (global as any).getQuery.mockReturnValue({ level: "N5" });
      const handler = await getHandler();
      const first = handler({} as any).data.entry;
      expect(first.level).toBe("N5");
      expect(first.date <= "2010-02-12").toBe(true);
      expect(handler({} as any).data.entry.date).toBe(first.date);
    });

    it("rejects an unknown level", async () => {
      at("2010-02-12T12:00:00Z");
      (global as any).getQuery.mockReturnValue({ level: "N6" });
      const handler = await getHandler();
      expect((thrownBy(() => handler({} as any)) as any).statusCode).toBe(400);
    });

    it("rejects a level combined with a date", async () => {
      at("2010-02-12T12:00:00Z");
      (global as any).getQuery.mockReturnValue({
        level: "N5",
        date: "2009-05-11",
      });
      const handler = await getHandler();
      expect((thrownBy(() => handler({} as any)) as any).statusCode).toBe(400);
    });
  });
});
