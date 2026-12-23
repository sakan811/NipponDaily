import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { API_ENDPOINTS } from "~~/shared/endpoints";
import { API_PREFIX } from "~~/shared/routes";
import { WORD_ENTRIES } from "~~/shared/words";

/** Every JSON endpoint, as its handler module. */
const JSON_ROUTES = API_ENDPOINTS.filter((e) => e.method === "GET")
  .map((e) => e.path)
  .filter((p) => p.startsWith(API_PREFIX));

/** Query values a hostile client sends to any parameter. */
const HOSTILE: Record<string, unknown>[] = [
  { date: "%00", text: "%00", char: "%00" },
  { date: "\0", text: "\0", char: "\0", q: "\0" },
  { date: "../../etc/passwd", text: "..%2f..%2f", char: "..%2f" },
  JSON.parse('{"__proto__":{"polluted":"1"},"date":"__proto__"}'),
  { constructor: "x", prototype: "x", toString: "x", date: "constructor" },
  { date: ["2010-02-12", "2010-02-13"], level: ["N5", "N4"], text: ["a", "b"] },
  { limit: "99999999999999999999", offset: "99999999999999999999" },
  { limit: "-1", offset: "-1", page: "1e309" },
  { date: "9999-12-31", level: "N5" },
  { date: "2099-01-01", char: "日".repeat(5000), text: "日".repeat(5000) },
  { date: "2010-02-30", q: "a".repeat(100_000) },
];

const thrownBy = (fn: () => unknown): any => {
  try {
    return { value: fn() };
  } catch (e) {
    return { error: e };
  }
};

/** Every GET endpoint by its file, those in a folder too. */
const HANDLERS = import.meta.glob<{ default: (event: any) => unknown }>(
  "../../../server/api/**/*.get.ts",
);

describe("hostile query input on every JSON endpoint", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("setResponseHeader", vi.fn());
  });
  afterEach(() => vi.useRealTimers());

  it.each(JSON_ROUTES)(
    "%s answers below 500 in the documented shape",
    async (path) => {
      vi.setSystemTime(new Date("2010-02-12T12:00:00Z"));
      const handler = (
        await HANDLERS[
          `../../../server/api/${path.slice(API_PREFIX.length)}.get.ts`
        ]!()
      ).default;
      for (const query of HOSTILE) {
        (global as any).getQuery.mockReturnValue(query);
        const { value, error } = await (async () => {
          try {
            return { value: await handler({} as any), error: undefined };
          } catch (e) {
            return { value: undefined, error: e as any };
          }
        })();
        if (error) {
          expect(
            error.statusCode,
            JSON.stringify(query),
          ).toBeGreaterThanOrEqual(400);
          expect(error.statusCode, JSON.stringify(query)).toBeLessThan(500);
          expect(typeof error.data?.error).toBe("string");
        } else {
          expect(value.success).toBe(true);
          expect(value).toHaveProperty("data");
        }
      }
      expect(({} as any).polluted).toBeUndefined();
    },
  );
});

describe("an upcoming word is not reachable by a future date", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("is a 400 on the daily word and related endpoints, and absent from a search", async () => {
    vi.setSystemTime(new Date("2010-02-12T12:00:00Z"));
    const upcoming = WORD_ENTRIES.filter((e) => e.date > "2010-02-12");
    expect(upcoming.length).toBeGreaterThan(0);
    const daily = (await import("~/server/api/daily-word.get")).default;
    const related = (await import("~/server/api/related.get")).default;
    const explore = (await import("~/server/api/explore.get")).default;
    for (const { date } of upcoming.slice(0, 50)) {
      (global as any).getQuery.mockReturnValue({ date });
      expect(thrownBy(() => daily({} as any)).error?.statusCode).toBe(400);
      expect(thrownBy(() => related({} as any)).error?.statusCode).toBe(400);
    }
    (global as any).getQuery.mockReturnValue({ limit: "100" });
    const found = JSON.stringify(explore({} as any));
    for (const e of upcoming) expect(found).not.toContain(`"${e.date}"`);
  });
});
