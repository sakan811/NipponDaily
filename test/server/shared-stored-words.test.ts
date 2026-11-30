import { describe, expect, it } from "vitest";
import {
  posCodes,
  restoredEntry,
  restoredExample,
  restoredPos,
  storedExample,
  storedPos,
  type StoredEntry,
} from "~~/shared/stored-words";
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
    const stored = storedExample(ex, "手紙を書く");
    expect(stored).toBe(ex);
    expect(stored).toHaveProperty("ja", "手紙を読んだ。");
  });

  it("drops form where it is the entry's term, keeping the key order", () => {
    const ex = example({ ja: "手紙。" });
    const stored = storedExample(ex, "手紙");
    expect(stored).not.toHaveProperty("form");
    expect(Object.keys(stored)).toEqual(["id", "ja", "en", "enId"]);
  });

  it("keeps form where it differs from the term", () => {
    const ex = example({ ja: "手紙を書いた。", form: "書いた" });
    expect(storedExample(ex, "書く")).toBe(ex);
  });

  it("drops ja where the furigana spells the sentence", () => {
    const ex = example({
      ja: "手紙を書いた。",
      furigana: [["手紙", "てがみ"], ["を書いた。"]],
    });
    const stored = storedExample(ex, "手紙を書く");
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
    const ex = example({ ja: "手紙。", form: "手" });
    expect(storedExample(ex, "手紙")).toBe(ex);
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

  it("restores form from the term when the file left it out", () => {
    const restored = restoredExample(
      { id: 1, ja: "手紙。", en: "A letter.", enId: 2 },
      "手紙",
    );
    expect(restored.form).toBe("手紙");
    expect(Object.keys(restored)).toEqual(["id", "ja", "en", "enId", "form"]);
  });

  it("round-trips an example through the file", () => {
    const ex = example({
      ja: "手紙を書いた。",
      furigana: [["手紙", "てがみ"], ["を書いた。"]],
    });
    const back = restoredExample(storedExample(ex, "手紙"), "手紙");
    expect(JSON.stringify(back)).toBe(
      JSON.stringify({
        id: 1,
        ja: "手紙を書いた。",
        en: "A letter.",
        enId: 2,
        form: "手紙",
        furigana: [["手紙", "てがみ"], ["を書いた。"]],
      }),
    );
  });

  it("keeps ja the file stored", () => {
    const ex = example({ ja: "手紙を読んだ。" });
    expect(restoredExample(ex, "手紙")).toBe(ex);
  });

  it("throws when an example has neither ja nor furigana", () => {
    const bare = { id: 7, en: "A letter.", enId: 2, form: "手紙" };
    expect(() => restoredExample(bare, "手紙")).toThrow(
      "example 7 has neither ja nor furigana",
    );
  });
});

describe("part-of-speech codes", () => {
  const labels = {
    n: "noun (common) (futsuumeishi)",
    adv: "adverb (fukushi)",
  };

  it("stores each description as its code and reads it back", () => {
    const stored = storedPos(
      ["noun (common) (futsuumeishi)", "adverb (fukushi)"],
      posCodes(labels),
    );
    expect(stored).toEqual(["n", "adv"]);
    expect(restoredPos(stored, labels)).toEqual([
      "noun (common) (futsuumeishi)",
      "adverb (fukushi)",
    ]);
  });

  it("refuses a description with no code, and a code with no description", () => {
    expect(() => storedPos(["pronoun"], posCodes(labels))).toThrow(
      'no JMdict pos code for "pronoun"',
    );
    expect(() => restoredPos(["pn"], labels)).toThrow(
      'unknown JMdict pos code "pn"',
    );
  });

  it("refuses two codes with the same description", () => {
    expect(() => posCodes({ a: "noun", b: "noun" })).toThrow(
      'pos codes a and b share "noun"',
    );
  });

  it("restores an entry's tags in place, keeping its key order", () => {
    const entry = { date: "2005-05-11", term: "響き", pos: ["n"], level: "N2" };
    const restored = restoredEntry(entry as unknown as StoredEntry, labels);
    expect(restored.pos).toEqual(["noun (common) (futsuumeishi)"]);
    expect(Object.keys(restored)).toEqual(["date", "term", "pos", "level"]);
  });
});
