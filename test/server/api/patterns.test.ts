import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { WORD_ENTRIES } from "~~/shared/words";

const SECOND = WORD_ENTRIES[1]!.date;

const getPatterns = async () =>
  (await import("~/server/api/patterns.get")).default;

/** Freezes "now". 12:00 UTC is 21:00 JST on the same date. */
const at = (isoUtc: string) => vi.setSystemTime(new Date(isoUtc));

describe("GET /api/patterns", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("counts the words that have opened", async () => {
    at(`${SECOND}T12:00:00Z`);
    const result = (await getPatterns())({} as any);

    expect(result.success).toBe(true);
    expect(result.data.total).toBe(2);
  });

  it("grows as days arrive", async () => {
    const handler = await getPatterns();
    at("2026-03-08T12:00:00Z");
    const march = handler({} as any).data.total;
    at("2026-03-09T12:00:00Z");
    expect(handler({} as any).data.total).toBe(march + 1);
  });
});
