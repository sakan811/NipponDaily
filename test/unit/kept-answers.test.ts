import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { KEPT_ANSWERS, keepAnswer, keptAnswer } from "~/app/utils/kept-answers";

describe("the answers a tab keeps", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-05T12:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  it("gives an answer again the same day, and not once a new word is open", () => {
    keepAnswer("daily-word:today", { term: "水" }, "2026-10-05");
    expect(keptAnswer("daily-word:today")).toEqual({ term: "水" });
    vi.setSystemTime(new Date("2026-10-05T15:00:00Z"));
    expect(keptAnswer("daily-word:today")).toBeUndefined();
  });

  it("does not keep an answer that was asked for yesterday", () => {
    keepAnswer("late", 1, "2026-10-04");
    expect(keptAnswer("late")).toBeUndefined();
  });

  it("keeps no failure, and drops the one used longest ago", () => {
    keepAnswer("failed", null, "2026-10-05");
    expect(keptAnswer("failed")).toBeUndefined();
    for (let i = 0; i <= KEPT_ANSWERS; i++) {
      keepAnswer(`k${i}`, i, "2026-10-05");
      keptAnswer("k0");
    }
    expect(keptAnswer("k0")).toBe(0);
    expect(keptAnswer("k1")).toBeUndefined();
  });
});
