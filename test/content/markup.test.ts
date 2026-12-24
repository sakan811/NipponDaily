import { describe, expect, it } from "vitest";
import { JLPT_LEVELS } from "~~/shared/jlpt";
import { loadReference } from "./reference";

/**
 * A meaning is plain text, so an HTML entity in one shows as it is typed.
 * The word lists carry a few; the parser takes them out when a snapshot is
 * built. The words named here are in snapshots built before it did, and go
 * when those are built again (the test fails then, so the list cannot go stale).
 */
const BUILT_BEFORE: string[] = ["庇う"];

describe("the meanings of the word lists", () => {
  it("hold no HTML entity", () => {
    const marked = JLPT_LEVELS.flatMap((level) =>
      loadReference(level)
        .vocab.filter((v) => /&#?\w+;/.test(v.meaning))
        .map((v) => v.term),
    );
    expect(marked).toEqual(BUILT_BEFORE);
  });
});
