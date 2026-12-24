import { describe, expect, it } from "vitest";
import { JLPT_LEVELS } from "~~/shared/jlpt";
import { loadReference } from "./reference";

/**
 * A meaning is plain text, so an HTML entity in one shows as it is typed.
 * The word lists carry a few; the parser takes them out when a snapshot is
 * built.
 */

describe("the meanings of the word lists", () => {
  it("hold no HTML entity", () => {
    const marked = JLPT_LEVELS.flatMap((level) =>
      loadReference(level)
        .vocab.filter((v) => /&#?\w+;/.test(v.meaning))
        .map((v) => v.term),
    );
    expect(marked).toEqual([]);
  });
});
