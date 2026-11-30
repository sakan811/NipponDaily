import { describe, it, expect } from "vitest";
import { countWord, wordNoun } from "~~/shared/count";

describe("wordNoun", () => {
  it.each([
    [0, "words"],
    [1, "word"],
    [2, "words"],
    [13, "words"],
  ])("%i is counted with %j", (n, noun) => {
    expect(wordNoun(n)).toBe(noun);
  });

  it("agrees with the count it follows", () => {
    expect(`${countWord(1)} ${wordNoun(1)}`).toBe("one word");
  });
});
