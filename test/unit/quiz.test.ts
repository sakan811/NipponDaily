import { describe, expect, it } from "vitest";
import { kanaCards, kanaLookAlikes } from "~/app/data/kana-guide";
import { LEARN_MODES } from "~/app/utils/learn";
import { moraeOf } from "~/app/utils/pitch";
import {
  mixedSide,
  isReading,
  isKanjiReading,
  isSound,
  kanaCardChoices,
  kanaSides,
  kanaTwin,
  kanjiReadingChoices,
  kanjiSides,
  kanjiChoices,
  lookAlikeChoices,
  lookAlikes,
  mixUpFor,
  readingTiles,
  wordChoices,
  withMixUp,
  wordSides,
} from "~/app/utils/quiz";
import { kanjiCard, kanjiIndex } from "~~/shared/kanji";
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

const kanji = (char: string, meanings: string[], grade?: number) => ({
  char,
  meanings,
  grade,
  count: 1,
  strokeCount: 4,
  on: [],
  kun: [],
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
        const said = pool.flatMap((o) => [o.meaning, o.term, o.kana]);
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
    // The suffix of the same spelling, and a word read as this one may be too.
    const inside = word({ term: "中", kana: "なか", alsoRead: ["ちゅう"] });
    const near = [
      word({ date: "5", term: "～中", kana: "じゅう", meaning: "throughout" }),
      word({ date: "6", term: "注", kana: "ちゅう", meaning: "note" }),
    ];
    expect(wordChoices(inside, "kana", near)).toEqual([]);
  });

  it("offer words written alike when the answer is a word", () => {
    const train = word({ term: "電車", kana: "でんしゃ", meaning: "train" });
    const like = [
      word({ date: "1", term: "電話", kana: "でんわ", meaning: "telephone" }),
      word({
        date: "2",
        term: "自転車",
        kana: "じてんしゃ",
        meaning: "bicycle",
        level: "N1",
      }),
    ];
    const same = word({ date: "3", term: "汽車", kana: "x", meaning: "train" });
    const all = [...pool, ...like, same];
    const wrong = wordChoices(train, "meaning", all)
      .filter((c) => !c.right)
      .map((c) => c.text);
    expect(wrong).toHaveLength(3);
    expect(wrong).toEqual(expect.arrayContaining(["電話", "自転車"]));
    expect(wrong).not.toContain("汽車");
    expect(lookAlikes(train, [like[1]!, like[0]!, same])).toEqual(like);
    expect(lookAlikes(word({ term: "これ" }), all)).toEqual([]);
  });

  it("end alike, so the kana after the kanji do not tell the answer", () => {
    const eat = word({ term: "食べる", kana: "たべる", meaning: "to eat" });
    const all = openWords("2012-10-09").slice(0, 600);
    for (const mode of ["kana", "meaning", "gap"] as const)
      for (const { text } of wordChoices(eat, mode, all))
        expect(text, mode).toMatch(/る$/);
  });

  it("say what a wrong one is the answer to", () => {
    for (const mode of ["term", "meaning"] as const)
      for (const { text, right, of } of wordChoices(pool[0]!, mode, pool)) {
        if (right) expect(of).toBeUndefined();
        else
          expect(
            pool.some((o) =>
              mode === "term"
                ? o.meaning === text && o.term === of
                : o.term === text && o.meaning === of,
            ),
          ).toBe(true);
      }
    const [a] = kanaCards("hiragana");
    for (const mode of ["kana", "sound"] as const)
      for (const c of kanaCardChoices(a!, mode, kanaCards()))
        if (!c.right)
          expect(
            isSound(
              mode === "kana" ? c.text : c.of!,
              mode === "kana" ? c.of! : c.text,
            ),
          ).toBe(true);
  });

  it("put the right one in every place, not always the same", () => {
    const places = pool.map((w) =>
      wordChoices(w, "term", pool).findIndex((c) => c.right),
    );
    expect(new Set(places).size).toBe(4);
  });

  it("offer four kana for a sound", () => {
    for (const card of kanaCards("hiragana")) {
      const choices = kanaCardChoices(card, "sound", kanaCards());
      expect(choices).toHaveLength(4);
      expect(choices.find((c) => c.right)!.text).toBe(card.kana);
      for (const { text } of choices)
        expect(kanaCards("hiragana").map((c) => c.kana)).toContain(text);
    }
  });

  it("never offer a kanji that shares a meaning, nor one without any", () => {
    const water = kanji("水", ["water"], 1);
    const pool = [
      water,
      kanji("氷", ["ice", "water (frozen)"], 3),
      kanji("々", []),
      kanji("火", ["fire", "flame", "blaze", "passion"], 1),
      kanji("訃", ["obituary"]),
    ];
    const choices = kanjiChoices(water, pool);
    expect(choices.map((c) => c.text).sort()).toEqual([
      "fire, flame, blaze",
      "obituary",
      "water",
    ]);
    expect(choices.filter((c) => c.right)).toHaveLength(1);
    expect(kanjiChoices(kanji("々", []), pool)).toEqual([]);
  });

  it("for a kanji among look-alikes, never offer one that is also right", () => {
    const shown = {
      ...kanji("未", ["un-", "not yet"]),
      words: [],
      isPart: false,
      lookAlikes: [
        { char: "味", meanings: ["flavor"] },
        { char: "否", meanings: ["not yet"] },
        { char: "々", meanings: [] },
        { char: "末", meanings: ["end", "close"] },
      ],
      shape: { text: "木", without: [{ char: "否", meanings: ["negate"] }] },
    };
    const texts = (mode: "alike" | "shape") =>
      lookAlikeChoices(shown, mode)
        .map((c) => `${c.text}${c.right ? "!" : ` ${c.of}`}`)
        .sort();
    expect(texts("alike")).toEqual(
      ["味 flavor", "末 end, close", "未!"].sort(),
    );
    expect(texts("shape")).toEqual(["否 negate", "未!"].sort());
    // With nothing to tell it from, or no meaning to ask by, nothing is asked.
    const alone = { ...shown, lookAlikes: undefined, shape: undefined };
    expect(lookAlikeChoices(alone, "alike")).toEqual([]);
    expect(lookAlikeChoices(alone, "shape")).toEqual([]);
    expect(lookAlikeChoices({ ...shown, meanings: [] }, "alike")).toEqual([]);
  });
});

describe("the reviews' own ways to ask", () => {
  const pool = openWords("2012-10-09").slice(0, 120);

  it("ask a word's meaning among those of words written like it", () => {
    const train = word({ term: "電車", kana: "でんしゃ", meaning: "train" });
    const phone = word({
      date: "1",
      term: "電話",
      kana: "でんわ",
      meaning: "telephone",
      level: "N1",
    });
    const choices = wordChoices(train, "alike", [...pool, phone]);
    expect(choices.find((c) => c.right)!.text).toBe("train");
    expect(choices).toContainEqual({
      text: "telephone",
      of: "電話",
      right: false,
    });
  });

  it("give the tiles of every reading, and some that are not in it", () => {
    for (const w of openWords("2012-10-09")) {
      if (!wordSides(w, { sentence: false, alike: false }).includes("tiles"))
        continue;
      const tiles = readingTiles(w, pool);
      // The longest first: りょ before り.
      const rest = [...tiles].sort((a, b) => b.length - a.length);
      let built = "";
      const said = w.kana.replace(/[(（].*?[)）]|[～〜\s・]/g, "");
      while (built.length < said.length) {
        const at = rest.findIndex((t) => said.startsWith(built + t));
        expect(at, `${w.kana}: ${tiles.join(" ")}`).toBeGreaterThanOrEqual(0);
        built += rest.splice(at, 1)[0];
      }
      expect(isReading(built, w.kana), w.kana).toBe(true);
      expect(rest, w.kana).toHaveLength(3);
      for (const t of rest) expect(moraeOf(said)).not.toContain(t);
      expect(readingTiles(w, pool)).toEqual(tiles);
    }
  });

  it("offer one reading of a kanji, and none of its own as wrong", () => {
    const today = "2012-10-09";
    const cards = kanjiIndex(today)
      .slice(0, 90)
      .map((k) => kanjiCard(k.char, today)!);
    for (const card of cards)
      for (const seed of ["", "1", "2"]) {
        const choices = kanjiReadingChoices(card, cards, seed);
        expect(choices, card.char).toHaveLength(4);
        for (const { text, right } of choices)
          expect(
            isKanjiReading(text.replace(".", ""), card),
            `${card.char} ${text}`,
          ).toBe(right);
      }
    expect(kanjiReadingChoices(kanji("々", []), cards)).toEqual([]);
  });

  it("ask a kanji only in the ways it has", () => {
    const bare = kanji("水", ["water"]);
    expect(kanjiSides(bare)).toEqual(["kanji"]);
    const ice = [{ char: "氷", meanings: ["ice"] }];
    expect(
      kanjiSides({
        ...bare,
        on: ["スイ"],
        lookAlikes: ice,
        gap: { word: word({ term: "水車" }), without: ice },
      }),
    ).toEqual(["kanji", "alike", "reading", "gap"]);
  });

  it("offer the kana that look alike, and the same sound in the other script", () => {
    const cards = kanaCards();
    const of = (kana: string) => cards.find((c) => c.kana === kana)!;
    const texts = (kana: string, mode: "alike" | "pair") =>
      kanaCardChoices(of(kana), mode, cards).map((c) => c.text);
    expect(texts("ソ", "alike")).toEqual(expect.arrayContaining(["ソ", "ン"]));
    expect(texts("し", "pair")).toEqual(expect.arrayContaining(["シ", "ツ"]));
    for (const card of cards) {
      expect(kanaTwin(card, cards)!.script).not.toBe(card.script);
      expect(kanaSides(card)).toContain("pair");
      for (const other of kanaLookAlikes(card.kana)) {
        expect(of(other)?.script, other).toBe(card.script);
        expect(kanaLookAlikes(other)).toContain(card.kana);
      }
    }
  });
});

describe("a typed answer", () => {
  it("is any reading of a kanji, with its okurigana or without", () => {
    const life = { on: ["セイ", "ショウ"], kun: ["い.きる", "なま-"] };
    for (const typed of ["sei", "せい", "ショウ", "ikiru", "い", "nama"])
      expect(isKanjiReading(typed, life), typed).toBe(true);
    for (const typed of ["", "iki", "life", "ka"])
      expect(isKanjiReading(typed, life), typed).toBe(false);
  });

  it("is the reading in kana of either script, or in romaji", () => {
    for (const typed of ["みず", "ミズ", "mizu", " Mizu "])
      expect(isReading(typed, "みず"), typed).toBe(true);
    for (const typed of ["", " ", "みす", "water", "水"])
      expect(isReading(typed, "みず"), typed).toBe(false);
    expect(isReading("sen'en", "せんえん")).toBe(true);
    expect(isReading("rajio", "ラジオ")).toBe(true);
    // Romaji cannot tell づ from ず, nor how a long vowel is written.
    for (const typed of ["tsuzuku", "tsuduku", "つづく"])
      expect(isReading(typed, "つづく"), typed).toBe(true);
    expect(isReading("つずく", "つづく")).toBe(false);
    for (const typed of ["koohii", "ko-hi-"])
      expect(isReading(typed, "コーヒー"), typed).toBe(true);
    expect(isReading("kohi", "コーヒー")).toBe(false);
    expect(isReading("kotchi", "こっち")).toBe(true);
    // A long vowel may carry its mark, and a long o is おう or おお.
    for (const [typed, kana] of [
      ["kōhī", "コーヒー"],
      ["Kôhî", "コーヒー"],
      ["ko\u0304hi\u0304", "コーヒー"],
      ["tōkyō", "とうきょう"],
      ["ōkii", "おおきい"],
      ["ōdōri", "おおどおり"],
      ["kūki", "くうき"],
      ["onēsan", "おねえさん"],
    ] as const)
      expect(isReading(typed, kana), typed).toBe(true);
    for (const [typed, kana] of [
      ["kōhi", "コーヒー"],
      ["tōkyo", "とうきょう"],
      ["kū", "こう"],
      ["ō", "お"],
    ] as const)
      expect(isReading(typed, kana), typed).toBe(false);
    // `du` and `di` name づ and ぢ, never ず and じ.
    expect(isReading("midu", "みず")).toBe(false);
    expect(isSound("di", "じ")).toBe(false);
    expect(isSound("du", "づ")).toBe(true);
    expect(isSound("zu", "づ")).toBe(true);
  });

  it("may leave out the marks of a reading that are not said", () => {
    for (const typed of ["かい", "kai", "～かい", "~kai", "カイ"])
      expect(isReading(typed, "～かい"), typed).toBe(true);
    for (const typed of [
      "けっこん",
      "kekkon",
      "けっこんする",
      "kekkonsuru",
      "けっこん (する)",
      "けっこん（する）",
    ])
      expect(isReading(typed, "けっこん (する)"), typed).toBe(true);
    for (const typed of ["", "～", "()", "する", "けっこ"])
      expect(isReading(typed, "けっこん (する)"), typed).toBe(false);
  });

  it("is every open word's own reading, with its marks or without", () => {
    for (const { kana } of openWords("2026-12-24")) {
      expect(isReading(kana, kana), kana).toBe(true);
      const said = kana.replace(/ ?\(.*\)|～/g, "");
      expect(said, kana).toMatch(/^[\p{sc=Kana}\p{sc=Hira}ー・]+$/u);
      expect(isReading(said, kana), kana).toBe(true);
    }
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

describe("how “Mixed” asks a word", () => {
  const days = Array.from({ length: 60 }, (_, i) =>
    new Date(Date.UTC(2012, 0, 1 + i)).toISOString().slice(0, 10),
  );
  const all = { sentence: true, alike: true };
  const none = { sentence: false, alike: false };
  const sides = (over: Partial<ReviewWord>, has = all) =>
    [...new Set(days.map((day) => mixedSide(word(over), day, has)))].sort();

  it("changes with the day, and stays the same within it", () => {
    expect(sides({})).toEqual([
      "alike",
      "gap",
      "kana",
      "meaning",
      "reading",
      "term",
      "tiles",
    ]);
    expect(mixedSide(word({}), days[0]!, all)).toBe(
      mixedSide(word({}), days[0]!, all),
    );
  });

  it("asks only what the word and its level have", () => {
    expect(sides({}, none)).toEqual([
      "kana",
      "meaning",
      "reading",
      "term",
      "tiles",
    ]);
    // The hardest level does not ask how a word is written.
    expect(sides({ level: "N1" })).toEqual([
      "alike",
      "gap",
      "kana",
      "meaning",
      "term",
      "tiles",
    ]);
    // A reading of one beat has nothing to put together.
    expect(sides({ kana: "み" }, none)).toEqual([
      "kana",
      "meaning",
      "reading",
      "term",
    ]);
    expect(sides({ term: "これ", kana: "これ" }, none)).toEqual([
      "meaning",
      "term",
    ]);
  });
});

describe("a choice the card was mixed up with", () => {
  const choices = [
    { text: "a", right: false },
    { text: "b", right: true },
    { text: "c", right: false },
  ];
  const wrong = { text: "x", right: false, of: "y" };

  it("is found by the right answer asked for, the newest first", () => {
    const mine = { right: "b", wrong };
    const other = { right: "z", wrong };
    expect(mixUpFor(choices, [other, mine, { ...mine }])).toBe(mine);
    expect(mixUpFor(choices, [other])).toBeUndefined();
    expect(mixUpFor(choices)).toBeUndefined();
  });

  it("is offered in place of another wrong one, unless it is there", () => {
    const dealt = withMixUp(choices, { right: "b", wrong });
    expect(dealt).toHaveLength(choices.length);
    expect(dealt).toContain(wrong);
    expect(dealt.filter((c) => c.right)).toEqual([choices[1]]);
    expect(withMixUp(choices)).toBe(choices);
    expect(withMixUp(choices, { right: "b", wrong: choices[0]! })).toBe(
      choices,
    );
  });
});
