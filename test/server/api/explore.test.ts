import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { EXPLORE_PAGE_SIZE, MAX_EXPLORE_LIMIT } from "~~/shared/limits";
import { WORD_ENTRIES } from "~~/shared/words";

const SECOND = WORD_ENTRIES[1]!.date;

const getExplore = async () =>
  (await import("~/server/api/explore.get")).default;

const thrownBy = (fn: () => unknown): any => {
  try {
    fn();
  } catch (e) {
    return e;
  }
  return undefined;
};

/** Freezes "now". 12:00 UTC is 21:00 JST on the same date. */
const at = (isoUtc: string) => vi.setSystemTime(new Date(isoUtc));

describe("GET /api/explore", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    at("2026-03-08T12:00:00Z");
    (global as any).getQuery.mockReturnValue({});
  });
  afterEach(() => vi.useRealTimers());

  it("counts every open word when nothing is filtered", async () => {
    const result = (await getExplore())({} as any);

    expect(result.success).toBe(true);
    expect(result.data.words[0].date).toBe("2026-03-08");
    expect(result.data.count).toBe(result.data.total);
    expect(result.data.filters).toEqual({});
  });

  it("lists one page of the newest words and still counts every match", async () => {
    const result = (await getExplore())({} as any);

    expect(result.data.words).toHaveLength(EXPLORE_PAGE_SIZE);
    expect(result.data.count).toBeGreaterThan(EXPLORE_PAGE_SIZE);
    expect(result.data.words[0].date).toBe("2026-03-08");
  });

  it("lists as many as limit asks for, and 400s a limit that is not a count", async () => {
    const handler = await getExplore();
    (global as any).getQuery.mockReturnValue({ limit: "250" });
    expect(handler({} as any).data.words).toHaveLength(250);

    (global as any).getQuery.mockReturnValue({ limit: "" });
    expect(handler({} as any).data.words).toHaveLength(EXPLORE_PAGE_SIZE);

    for (const limit of ["0", "-5", "1.5", "many"]) {
      (global as any).getQuery.mockReturnValue({ limit });
      expect(thrownBy(() => handler({} as any))?.statusCode).toBe(400);
    }
  });

  it("lists at most MAX_EXPLORE_LIMIT, and 400s a limit above it", async () => {
    const handler = await getExplore();
    (global as any).getQuery.mockReturnValue({
      limit: String(MAX_EXPLORE_LIMIT),
    });
    const atMax = handler({} as any);
    expect(atMax.data.words).toHaveLength(
      Math.min(MAX_EXPLORE_LIMIT, atMax.data.count),
    );

    (global as any).getQuery.mockReturnValue({
      limit: String(MAX_EXPLORE_LIMIT + 1),
    });
    expect(thrownBy(() => handler({} as any))?.statusCode).toBe(400);

    (global as any).getQuery.mockReturnValue({ limit: "100000" });
    expect(thrownBy(() => handler({} as any))?.statusCode).toBe(400);
  });

  it("skips the first offset matches, in the sort order, and still counts every match", async () => {
    const handler = await getExplore();
    const dates = (query: Record<string, string>) => {
      (global as any).getQuery.mockReturnValue(query);
      return handler({} as any).data.words.map((w: any) => w.date);
    };
    (global as any).getQuery.mockReturnValue({ limit: "5" });
    const first = handler({} as any).data;
    const shifted = dates({ limit: "5", offset: "3" });
    expect(shifted).toEqual(dates({ limit: "8" }).slice(3, 8));

    (global as any).getQuery.mockReturnValue({ limit: "5", offset: "3" });
    const data = handler({} as any).data;
    expect(data.count).toBe(first.count);
    expect(data.filters).toEqual({});

    // An empty offset and a zero are the first page.
    for (const offset of ["", "0"]) {
      (global as any).getQuery.mockReturnValue({ limit: "5", offset });
      expect(handler({} as any).data.words).toEqual(first.words);
    }
  });

  it("lists nothing past the end, with the count intact, and 400s an offset that is not a count", async () => {
    const handler = await getExplore();
    const count = handler({} as any).data.count;

    (global as any).getQuery.mockReturnValue({ offset: String(count) });
    const past = handler({} as any).data;
    expect(past.words).toEqual([]);
    expect(past.count).toBe(count);

    for (const offset of ["-1", "1.5", "many", "1e"]) {
      (global as any).getQuery.mockReturnValue({ offset });
      expect(thrownBy(() => handler({} as any))?.statusCode).toBe(400);
    }
  });

  it("applies the filters it is given", async () => {
    (global as any).getQuery.mockReturnValue({
      level: "N5",
      stratum: "wago",
      process: "compound",
      q: "",
    });
    const result = (await getExplore())({} as any);

    expect(result.data.filters).toEqual({
      level: ["N5"],
      stratum: ["wago"],
      process: ["compound"],
    });
    expect(
      result.data.words.every(
        (w: any) =>
          w.level === "N5" &&
          w.stratum === "wago" &&
          w.processes.includes("compound"),
      ),
    ).toBe(true);
  });

  it("400s a value that is not a level, layer or process", async () => {
    const handler = await getExplore();
    for (const query of [
      { level: "N6" },
      { stratum: "kun" },
      { process: "magic" },
      { pitch: "low" },
      { q: "x".repeat(51) },
      { part: "x".repeat(13) },
    ]) {
      (global as any).getQuery.mockReturnValue(query);
      expect(thrownBy(() => handler({} as any)).statusCode).toBe(400);
    }
  });

  it("only searches days that have opened", async () => {
    const handler = await getExplore();
    const total = () => handler({} as any).data.total;

    at(`${SECOND}T12:00:00Z`);
    expect(total()).toBe(2);
    // 15:00 UTC the day before is already the next day in Tokyo.
    at(`${SECOND}T15:00:00Z`);
    expect(total()).toBe(3);
  });
});

describe("GET /api/explore with several choices", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-08T12:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  it("accepts comma-joined lists, a part of speech and match=all", async () => {
    (global as any).getQuery.mockReturnValue({
      level: "N5,N4",
      process: "compound,rendaku",
      pos: "noun",
      stratum: "unstated",
      match: "all",
    });
    const result = (await getExplore())({} as any);

    expect(result.data.filters).toEqual({
      level: ["N5", "N4"],
      process: ["compound", "rendaku"],
      pos: ["noun"],
      stratum: ["unstated"],
      match: "all",
    });
    expect(result.data.facets.pos.map((f: any) => f.value)).toContain("verb");
  });

  it("treats match=any as the default and leaves it out", async () => {
    (global as any).getQuery.mockReturnValue({ match: "any" });
    expect((await getExplore())({} as any).data.filters).toEqual({});
  });

  it("400s one bad value inside a list and a bad match", async () => {
    const handler = await getExplore();
    for (const query of [
      { level: "N5,N6" },
      { pos: "verb,noun-ish" },
      { match: "some" },
    ]) {
      (global as any).getQuery.mockReturnValue(query);
      expect(thrownBy(() => handler({} as any)).statusCode).toBe(400);
    }
  });
});

describe("GET /api/explore with a sort", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-08T12:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  it("lists the words in the order sort asks for", async () => {
    const handler = await getExplore();
    const open = WORD_ENTRIES.filter((e) => e.date <= "2026-03-08").map(
      (e) => e.date,
    );

    (global as any).getQuery.mockReturnValue({ sort: "oldest" });
    const oldest = handler({} as any);
    expect(oldest.data.filters).toEqual({ sort: "oldest" });
    expect(oldest.data.words[0].date).toBe([...open].sort()[0]);

    (global as any).getQuery.mockReturnValue({ sort: "easiest", limit: "250" });
    const easiest = handler({} as any);
    expect(easiest.data.words).toHaveLength(250);
    expect(easiest.data.words[0].level).toBe("N5");
    expect(easiest.data.count).toBe(easiest.data.total);
  });

  it("treats sort=newest as the default and leaves it out", async () => {
    (global as any).getQuery.mockReturnValue({ sort: "newest" });
    const result = (await getExplore())({} as any);

    expect(result.data.filters).toEqual({});
    expect(result.data.words[0].date).toBe("2026-03-08");
  });

  it("makes best match the default for a search and drops it from the echoed filters", async () => {
    (global as any).getQuery.mockReturnValue({ q: "水", sort: "relevance" });
    const ranked = (await getExplore())({} as any);
    expect(ranked.data.filters).toEqual({ q: "水" });
    expect(ranked.data.words[0].term).toBe("水");

    (global as any).getQuery.mockReturnValue({ q: "水", sort: "newest" });
    const newest = (await getExplore())({} as any);
    expect(newest.data.filters).toEqual({ q: "水", sort: "newest" });
    expect(newest.data.words[0].term).not.toBe("水");

    // No text, nothing to rank: the sort reads as the default.
    (global as any).getQuery.mockReturnValue({ sort: "relevance" });
    const none = (await getExplore())({} as any);
    expect(none.data.filters).toEqual({});
  });

  it("400s a sort that is not one of the orders", async () => {
    const handler = await getExplore();
    for (const sort of ["alphabetical", "Oldest", "oldest,reading"]) {
      (global as any).getQuery.mockReturnValue({ sort });
      expect(thrownBy(() => handler({} as any))?.statusCode).toBe(400);
    }
  });
});
