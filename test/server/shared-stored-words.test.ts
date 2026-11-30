import { describe, expect, it } from "vitest";
import { restoredExample, storedExample } from "~~/shared/stored-words";
import type { WordExample } from "~~/types/index";

/** An example with only the fields the stored-word rules read. */
const example = (over: Partial<WordExample>): WordExample =>
  ({ id: 1, en: "A letter.", enId: 2, form: "手紙", ...over }) as WordExample;

describe("storedExample", () => {
  it("keeps ja where the furigana does not spell the sentence", () => {
    // The parts spell 手紙を書いた。, not the sentence stored as ja.
    const ex = example({
      ja: "手紙を読んだ。",
      furigana: [["手紙", "てがみ"], ["を書いた。"]],
    });
    expect(storedExample(ex)).toBe(ex);
    expect(storedExample(ex)).toHaveProperty("ja", "手紙を読んだ。");
  });

  it("drops ja where the furigana spells the sentence", () => {
    const ex = example({
      ja: "手紙を書いた。",
      furigana: [["手紙", "てがみ"], ["を書いた。"]],
    });
    const stored = storedExample(ex);
    expect(stored).not.toHaveProperty("ja");
    expect(stored).toEqual({
      id: 1,
      en: "A letter.",
      enId: 2,
      form: "手紙",
      furigana: [["手紙", "てがみ"], ["を書いた。"]],
    });
  });

  it("keeps an example without furigana as it is", () => {
    const ex = example({ ja: "手紙。" });
    expect(storedExample(ex)).toBe(ex);
  });
});

describe("restoredExample", () => {
  it("restores ja from the furigana when the file left it out", () => {
    const restored = restoredExample({
      id: 1,
      en: "A letter.",
      enId: 2,
      form: "手紙",
      furigana: [["手紙", "てがみ"], ["を書いた。"]],
    });
    expect(restored.ja).toBe("手紙を書いた。");
    expect(Object.keys(restored)[0]).toBe("id");
  });

  it("keeps ja the file stored", () => {
    const ex = example({ ja: "手紙を読んだ。" });
    expect(restoredExample(ex)).toBe(ex);
  });

  it("throws when an example has neither ja nor furigana", () => {
    const bare = { id: 7, en: "A letter.", enId: 2, form: "手紙" };
    expect(() => restoredExample(bare)).toThrow(
      "example 7 has neither ja nor furigana",
    );
  });
});
