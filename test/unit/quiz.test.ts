import { describe, expect, it } from "vitest";
import { kanaCards } from "~/app/data/kana-guide";
import { LEARN_MODES } from "~/app/utils/learn";
import { isReading, isSound, kanaChoices, wordChoices } from "~/app/utils/quiz";
import { openWords } from "~~/shared/words";
import type { ReviewWord } from "~~/types/index";

const word = (over: Partial<ReviewWord>): ReviewWord => ({
  date: "2010-01-01",
  term: "水",
  kana: "みず",
  meaning: "water",
  level: "N5",
  ...over,
});

describe("a card's choices", () => {
  const pool = openWords("2012-10-09").slice(0, 120);

  it("hold the right answer once, among others of the deck, the same each time", () => {
    for (const { id: mode } of LEARN_MODES)
      for (const w of pool) {
        const choices = wordChoices(w, mode, pool);
        const texts = choices.map((c) => c.text);
        expect(choices.filter((c) => c.right)).toHaveLength(1);
        expect(texts).toHaveLength(4);
        expect(new Set(texts).size).toBe(4);
        expect(wordChoices(w, mode, pool)).toEqual(choices);
        const said = pool.flatMap((o) => [o.meaning, o.term]);
        for (const text of texts) expect(said).toContain(text);
      }
  });

  it("never offer another right answer", () => {
    const same = [
      word({ date: "1", term: "ウォーター", kana: "うぉーたー" }),
      word({ date: "2", term: "見ず", meaning: "not seeing" }),
      word({
        date: "3",
        term: "お冷",
        kana: "おひや",
        meaning: "cold (drink); Water",
      }),
    ];
    const other = word({ date: "4", term: "火", kana: "ひ", meaning: "fire" });
    expect(
      wordChoices(word({}), "term", [...same, other]).map((c) => c.text),
    ).toEqual(expect.arrayContaining(["water", "fire"]));
    expect(wordChoices(word({}), "term", [...same, other])).toHaveLength(2);
    expect(wordChoices(word({}), "term", same)).toEqual([]);
  });

  it("put the right one in every place, not always the same", () => {
    const places = pool.map((w) =>
      wordChoices(w, "term", pool).findIndex((c) => c.right),
    );
    expect(new Set(places).size).toBe(4);
  });

  it("offer four kana for a sound", () => {
    const kana = kanaCards("hiragana").map((c) => c.kana);
    for (const k of kana) expect(kanaChoices(k, kana)).toHaveLength(4);
  });
});

describe("a typed answer", () => {
  it("is the reading in kana of either script, or in romaji", () => {
    for (const typed of ["みず", "ミズ", "mizu", " Mizu "])
      expect(isReading(typed, "みず"), typed).toBe(true);
    for (const typed of ["", " ", "みす", "water", "水"])
      expect(isReading(typed, "みず"), typed).toBe(false);
    expect(isReading("sen'en", "せんえん")).toBe(true);
    expect(isReading("rajio", "ラジオ")).toBe(true);
  });

  it("is every open word's own reading", () => {
    for (const { kana } of openWords("2012-10-09"))
      expect(isReading(kana, kana), kana).toBe(true);
  });

  it("is a kana's sound in letters, by the chart's own romaji", () => {
    for (const { kana, romaji } of kanaCards())
      expect(isSound(romaji, kana), `${kana} ${romaji}`).toBe(true);
    expect(isSound("si", "し")).toBe(true);
    expect(isSound("o", "を")).toBe(true);
    expect(isSound("o", "あ")).toBe(false);
    // The kana itself is the question, not its sound.
    expect(isSound("し", "し")).toBe(false);
  });
});
