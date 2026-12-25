import { describe, expect, it } from "vitest";
import { mixIn, retrySoon } from "~/app/utils/session";
import { REVIEW_RETRY_GAP } from "~~/shared/limits";

describe("the order of a set", () => {
  it("spreads the new cards among the due ones, a due one first", () => {
    expect(mixIn([1, 2, 3, 4], ["a", "b"])).toEqual([1, 2, "a", 3, 4, "b"]);
    expect(mixIn([1], ["a", "b"])).toEqual([1, "a", "b"]);
    expect(mixIn([], ["a", "b"])).toEqual(["a", "b"]);
    expect(mixIn([1, 2], [])).toEqual([1, 2]);
  });

  it("brings a missed card back after a few others", () => {
    const queue = Array.from({ length: 10 }, (_, i) => i);
    expect(retrySoon(queue).indexOf(0)).toBe(REVIEW_RETRY_GAP);
    expect(retrySoon(queue)).toHaveLength(10);
    expect(retrySoon([0, 1])).toEqual([1, 0]);
    expect(retrySoon([])).toEqual([]);
  });
});
