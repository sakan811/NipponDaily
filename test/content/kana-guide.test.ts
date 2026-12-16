import { describe, it, expect } from "vitest";
import { toHiragana, toRomaji } from "wanakana";
import {
  DAKUTEN_GROUPS,
  DIGRAPH_GROUPS,
  KANA_ROWS,
  KATAKANA_EXAMPLE,
  kanaCards,
} from "~/app/data/kana-guide";
import { WORD_ENTRIES } from "~~/shared/words";

// The kana guide copies a few facts into the app, which may not import the
// catalogue. Each copy must match its source (data-integrity chapter).
describe("the kana guide's facts", () => {
  const examples = [
    ...[...DAKUTEN_GROUPS, ...DIGRAPH_GROUPS].map((g) => g.example.word),
    KATAKANA_EXAMPLE,
  ];

  it.each(examples)("shows $term as its entry has it", (word) => {
    const entry = WORD_ENTRIES.find((e) => e.date === word.date);
    expect(entry).toMatchObject(word);
  });

  const entries = KANA_ROWS.flatMap((row) => row.entries);

  it("shows the pitch accent only as its entry has it", () => {
    const withPitch = examples.filter((w) => w.pitch);
    expect(withPitch.length).toBeGreaterThan(0);
    for (const w of withPitch) {
      expect(WORD_ENTRIES.find((e) => e.date === w.date)?.pitch).toEqual(
        w.pitch,
      );
    }
  });

  it.each(entries)("pairs and romanizes $hiragana and $katakana", (e) => {
    expect(toRomaji(e.hiragana)).toBe(e.romaji);
    expect(toHiragana(e.katakana)).toBe(e.hiragana);
  });

  // Every Japanese word a mnemonic glosses, and the entry field it repeats.
  it.each([
    ["い", "いい", "いい", "good"],
    ["て", "手", "て", "hand"],
    ["に", "二", "に", "two"],
    ["ね", "ねこ", "ねこ", "cat"],
    ["め", "目", "め", "eye"],
    ["ゆ", "湯", "ゆ", "hot water"],
    ["ろ", "口", "くち", "mouth"],
  ])("glosses the word in %s as an entry does", (kana, shown, reading, en) => {
    const e = entries.find((x) => x.hiragana === kana)!;
    expect(e.hiraganaMnemonic + e.katakanaMnemonic).toContain(shown);
    expect(
      WORD_ENTRIES.some(
        (w) =>
          (w.term === shown || w.kana === shown) &&
          w.kana === reading &&
          w.meaning.startsWith(en),
      ),
    ).toBe(true);
  });

  it("glosses no kanji the list above does not check", () => {
    const text = entries
      .map((e) => e.hiraganaMnemonic + e.katakanaMnemonic)
      .join("");
    expect([...new Set(text.match(/\p{Script=Han}/gu))].sort()).toEqual(
      ["手", "二", "目", "湯", "口"].sort(),
    );
  });

  it("deals one card a kana, a script or both", () => {
    expect(kanaCards("hiragana")).toHaveLength(entries.length);
    expect(kanaCards()).toHaveLength(entries.length * 2);
    expect(kanaCards("katakana")[0]).toMatchObject({ kana: "ア", romaji: "a" });
  });
});
